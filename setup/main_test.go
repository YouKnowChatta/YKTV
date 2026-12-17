package main

import (
	"bufio"
	"bytes"
	"encoding/json"
	"fmt"
	"os"
	"path/filepath"
	"slices"
	"strings"
	"testing"
)

func TestAddressAndDeviceChecks(t *testing.T) {
	for _, ip := range []string{"192.168.0.12", "10.1.2.3", "172.31.10.100"} {
		if !address(ip) {
			t.Errorf("rejected local address %q", ip)
		}
	}
	for _, ip := range []string{"", "0.0.0.0", "127.0.0.1", "203.0.113.4", "https://example.com", "192.168.0.12:80", "::1", "--yes"} {
		if address(ip) {
			t.Errorf("accepted %q", ip)
		}
	}
	for _, reply := range []string{
		`{"ok":true,"tv":{"ip":"192.168.1.21","ready":true},"duid":"private-value"}`,
		`{"ok":true,"tv":{"ip":"192.168.1.20","ready":false},"localIp":"192.168.1.10"}`,
		`{"ok":true,"tv":{"ip":"192.168.1.20","ready":true}}`,
		`{"ok":true,"tv":{"ip":"192.168.1.20","ready":true},"duid":"private-value","tizenVersion":"8.0"}`,
		`{"ok":false,"error":"private-value"}`,
	} {
		call := func(_ string, args ...string) ([]byte, error) {
			if args[0] != "tv" {
				t.Fatalf("unexpected action %v", args)
			}
			return []byte(reply), nil
		}
		var out bytes.Buffer
		err := setup(bufio.NewScanner(strings.NewReader("1\n")), &out, call, t.TempDir(), t.TempDir(), "192.168.1.20")
		if err == nil || strings.Contains(out.String()+err.Error(), "private-value") {
			t.Fatalf("unexpected result %q %v", out.String(), err)
		}
	}
}

func TestSetupWithSimulatedTV(t *testing.T) {
	for _, tc := range []struct {
		name, choice string
		changeTV     bool
		want         []string
	}{
		{"cancel", "\n", false, nil},
		{"no answer", "", false, nil},
		{"invalid choice", "yes\n", false, nil},
		{"launcher only", "2\n", false, []string{"YKTV"}},
		{"both", "1\n", false, []string{"YKTV", "TV-Store", "authorize"}},
		{"different TV before signing", "1\n", true, []string{"YKTV", "TV-Store"}},
	} {
		t.Run(tc.name, func(t *testing.T) {
			const ip = "192.168.1.20"
			work, config := t.TempDir(), t.TempDir()
			var actions []string
			var out bytes.Buffer
			installed := []map[string]string{}
			call := func(folder string, args ...string) ([]byte, error) {
				if args[0] == "tv" {
					if len(args) != 2 || args[1] != ip {
						t.Fatalf("incorrect probe %q", args)
					}
					uid := "private-value"
					if tc.changeTV && len(actions) == 2 {
						uid = "different"
					}
					return []byte(fmt.Sprintf(`{"ok":true,"tv":{"ip":"%s","ready":true,"name":"Living room","model":"U8000F"},"duid":"%s","tizenVersion":"9.0"}`, ip, uid)), nil
				}
				if !strings.Contains(out.String(), "Let this TV sign") || !strings.Contains(out.String(), "Living room") || !strings.Contains(out.String(), ip) {
					t.Fatal("the viewer must see the signing choice and the TV first")
				}
				if folder != filepath.Join(config, "YKTV", "TVs", digest([]byte("private-value"))) {
					t.Fatalf("wrong profile folder %q", folder)
				}
				at := slices.Index(args, "--tv")
				if at < 0 || args[at+1] != ip {
					t.Fatalf("wrong target %v", args)
				}
				reply := map[string]any{"ok": true, "tv": ip}
				switch args[0] {
				case "installed":
					reply["apps"] = installed
				case "install":
					app, appID, pkg, v := "YKTV", "YKTVLaunch.YKTV", "YKTVLaunch", version
					if args[1] == "TV-Store" {
						app, appID, pkg, v = "TV-Store", "A2STVStore.Store", "A2STVStore", "0.3.54"
						if !strings.Contains(strings.Join(args, " "), "--from official") {
							t.Fatal("expected official TV-Store")
						}
					} else if file, err := os.ReadFile(args[1]); err != nil || !bytes.Equal(file, widget) {
						t.Fatal("different widget sent to installer")
					}
					actions = append(actions, app)
					installed = append(installed, map[string]string{"appId": appID, "version": v})
					reply["appId"], reply["packageId"] = appID, pkg
				case "tvstore":
					if args[1] == "status" {
						key, level := "tvStoreCheckNotInstalled", "Bad"
						reply["installed"], reply["ready"] = "NotInstalled", false
						if slices.Contains(actions, "TV-Store") {
							key, level = "tvStoreCheckInstalled", "Ok"
							reply["installed"], reply["ready"], reply["appId"] = "Installed", true, "A2STVStore.Store"
						}
						reply["hostPcIpMeans"] = "ThisDevice"
						reply["checks"] = []map[string]string{{"key": key, "level": level}, {"key": "tvStoreCheckHostThisDevice", "level": "Warn"}}
					} else {
						actions = append(actions, "authorize")
						reply["tvStoreAppId"], reply["armed"], reply["ownIp"] = "A2STVStore.Store", true, ip
					}
				default:
					t.Fatalf("unexpected operation %q", args)
				}
				return json.Marshal(reply)
			}
			err := setup(bufio.NewScanner(strings.NewReader(tc.choice)), &out, call, work, config, ip)
			if !slices.Equal(actions, tc.want) {
				t.Fatalf("got %v, want %v: %s %v", actions, tc.want, out.String(), err)
			}
			if (err == nil) != (len(tc.want) > 0 && !tc.changeTV) {
				t.Fatalf("wrong result: %s %v", out.String(), err)
			}
			message := out.String() + fmt.Sprint(err)
			if strings.Contains(message, "private-value") {
				t.Fatal("device identifier leaked")
			}
			if tc.name == "both" && (!strings.Contains(message, "Host PC IP") || strings.Count(message, ip) < 2) {
				t.Fatalf("missing final TV step: %s", message)
			}
		})
	}
}
