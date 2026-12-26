package main

import (
	"errors"
	"reflect"
	"strings"
	"testing"
)

const (
	testTV         = "192.168.10.21"
	testWidget     = "/mock/widgets/YKTV with spaces.wgt"
	launcher       = `{"appId":"YKTVLaunch.YKTV","version":"2.2.1"}`
	store          = `{"appId":"A2STVStore.Store","version":"0.3.54"}`
	pending        = `"via":"tvstore","state":"waiting"`
	installedYKTV  = `"appId":"YKTVLaunch.YKTV","packageId":"YKTVLaunch","version":null`
	installedStore = `"appId":"A2STVStore.Store","packageId":"A2STVStore","version":null`
	armedStore     = `"tvStoreAppId":"A2STVStore.Store","armed":true,"ownIp":"192.168.10.21"`
	missingStore   = `"ready":false,"installed":"NotInstalled","appId":null,"hostPcIpMeans":"ThisDevice","checks":[{"key":"tvStoreCheckNotInstalled","level":"Bad"}]`
)

type flowStep struct {
	args   []string
	fields string
	err    error
	tv     string
}

func appList(apps ...string) flowStep {
	return flowStep{args: []string{"installed"}, fields: `"apps":[` + strings.Join(apps, ",") + `]`}
}

func yktvInstall(fields string) flowStep {
	return flowStep{args: []string{"install", testWidget}, fields: fields}
}

func storeInstall(fields string) flowStep {
	return flowStep{args: []string{"install", "TV-Store", "--from", "official", "--file", "TV-Store.wgt"}, fields: fields}
}

func storeStatus(fields string) flowStep {
	return flowStep{args: []string{"tvstore", "status"}, fields: fields}
}

func readyStore(host string) flowStep {
	return storeStatus(`"ready":true,"installed":"Installed","appId":"A2STVStore.Store","hostPcIpMeans":"` + host + `","checks":[{"key":"tvStoreCheckHostThisDevice","level":"Warn","text":"PRIVATE diagnostic"}]`)
}

func armStore(fields string) flowStep {
	return flowStep{args: []string{"tvstore"}, fields: fields}
}

func runInstall(t *testing.T, withStore bool, steps []flowStep, want string, wantErr bool) {
	t.Helper()
	var progress []string
	calls := 0
	result, err := install(installRequest{
		TV: testTV, Widget: testWidget, Version: "2.2.1", WithStore: withStore,
		Progress: func(message string) { progress = append(progress, message) },
		Call: func(args ...string) ([]byte, error) {
			if calls == len(steps) {
				t.Fatalf("unexpected call %q", args)
			}
			step := steps[calls]
			calls++
			wantArgs := append(append([]string{}, step.args...), "--tv", testTV)
			if !reflect.DeepEqual(args, wantArgs) {
				t.Fatalf("call %d got %q, want %q", calls, args, wantArgs)
			}
			tv := step.tv
			if tv == "" {
				tv = testTV
			}
			return []byte(`{"ok":true,"tv":"` + tv + `",` + step.fields + `}`), step.err
		},
	})
	if calls != len(steps) {
		t.Errorf("made %d calls, want %d", calls, len(steps))
	}
	if (err != nil) != wantErr {
		t.Fatalf("result %q, error %v, want error %t", result, err, wantErr)
	}
	if err != nil {
		if result != "" {
			t.Errorf("got a success result with an error: %q", result)
		}
		result = err.Error()
	}
	if !strings.Contains(result, want) {
		t.Errorf("got %q, want message containing %q", result, want)
	}
	if withStore && !strings.HasPrefix(result, "YKTV is installed.") {
		t.Errorf("result omits confirmed YKTV install: %q", result)
	}
	if len(progress) == 0 {
		t.Error("missing progress messages")
	}
	userMessages := result + strings.Join(progress, "\n")
	for _, detail := range []string{"PRIVATE", testWidget, "YKTVLaunch.YKTV", "A2STVStore.Store"} {
		if strings.Contains(userMessages, detail) {
			t.Errorf("user messages expose %q", detail)
		}
	}
}

func TestInstallYKTV(t *testing.T) {
	wrongTV := appList(launcher)
	wrongTV.tv = "192.168.10.22"
	wrongInstallTV := yktvInstall(installedYKTV)
	wrongInstallTV.tv = wrongTV.tv
	for _, tc := range []struct {
		name    string
		steps   []flowStep
		want    string
		wantErr bool
	}{
		{"fresh install", []flowStep{appList(), yktvInstall(installedYKTV), appList(launcher)}, "YKTV is installed.", false},
		{"exact identity", []flowStep{appList(`{"appId":"Other.YKTV","version":"2.2.1"}`), yktvInstall(installedYKTV), appList(launcher)}, "YKTV is installed.", false},
		{"same version", []flowStep{appList(launcher, store)}, "YKTV is installed.", false},
		{"newer version", []flowStep{appList(`{"appId":"YKTVLaunch.YKTV","version":"2.10.0"}`)}, "YKTV is installed.", false},
		{"upgrade", []flowStep{appList(`{"appId":"YKTVLaunch.YKTV","version":"2.1.9"}`), yktvInstall(installedYKTV), appList(launcher)}, "YKTV is installed.", false},
		{"patch upgrade", []flowStep{appList(`{"appId":"YKTVLaunch.YKTV","version":"2.2.0"}`), yktvInstall(installedYKTV), appList(launcher)}, "YKTV is installed.", false},
		{"unknown version", []flowStep{appList(`{"appId":"YKTVLaunch.YKTV","version":"2.1.local"}`)}, "its version is unverified", true},
		{"missing app list", []flowStep{{args: []string{"installed"}, fields: `"count":0`}}, "Could not check which apps", true},
		{"wrong listing address", []flowStep{wrongTV}, "Could not check which apps", true},
		{"wrong install address", []flowStep{appList(), wrongInstallTV}, "Could not confirm the YKTV installation", true},
		{"wrong installed app", []flowStep{appList(), yktvInstall(installedStore)}, "Could not confirm the YKTV installation", true},
		{"pending approval", []flowStep{appList(), yktvInstall(pending)}, "Finish the YKTV install on the TV, then rerun setup.", true},
		{"missing package ID", []flowStep{appList(), yktvInstall(`"appId":"YKTVLaunch.YKTV"`)}, "Could not confirm", true},
		{"wrong package", []flowStep{appList(), yktvInstall(`"appId":"YKTVLaunch.YKTV","packageId":"Other"`)}, "Could not confirm", true},
		{"unexpected version after install", []flowStep{appList(), yktvInstall(installedYKTV), appList(`{"appId":"YKTVLaunch.YKTV","version":"3.0.0"}`)}, "Could not verify", true},
		{"missing readback", []flowStep{appList(), yktvInstall(installedYKTV), appList()}, "Could not verify the YKTV installation", true},
		{"wrong readback address", []flowStep{appList(), yktvInstall(installedYKTV), wrongTV}, "Could not verify the YKTV installation", true},
	} {
		t.Run(tc.name, func(t *testing.T) {
			runInstall(t, false, tc.steps, tc.want, tc.wantErr)
		})
	}
}

func TestInstallTVStore(t *testing.T) {
	for _, tc := range []struct {
		name    string
		steps   []flowStep
		want    string
		wantErr bool
	}{
		{
			"install then hand off to TV", []flowStep{appList(), yktvInstall(installedYKTV), appList(launcher),
				storeStatus(missingStore), storeInstall(installedStore), readyStore("ThisDevice"), armStore(armedStore), readyStore("ThisDevice")},
			"Host PC IP to 192.168.10.21", false,
		},
		{
			"reuse TV host", []flowStep{appList(launcher, store), readyStore("TvItself")},
			"Its settings were left unchanged.", false,
		},
		{
			"reuse relay host", []flowStep{appList(launcher, store), readyStore("Relay")},
			"Its settings were left unchanged.", false,
		},
		{
			"host unknown", []flowStep{appList(launcher, store), readyStore("Unknown")},
			"set Developer Mode's Host PC IP to this computer's address", true,
		},
		{
			"other blocker", []flowStep{appList(launcher), storeStatus(strings.Replace(missingStore, `}]`, `},{"key":"tvStoreCheckHostThisDevice","level":"Bad"}]`, 1))},
			"TV-Store reports a setup problem", true,
		},
		{
			"outdated store", []flowStep{appList(launcher, store), storeStatus(`"ready":false,"installed":"Outdated","appId":"A2STVStore.Store","hostPcIpMeans":"ThisDevice"`)},
			"Could not verify the existing TV-Store", true,
		},
		{
			"store absent from listing", []flowStep{appList(launcher), readyStore("ThisDevice")},
			"conflicting TV-Store information", true,
		},
		{
			"renamed store", []flowStep{appList(launcher, `{"appId":"A2STVStore.Other","version":"0.3.54"}`), storeStatus(missingStore)},
			"conflicting TV-Store information", true,
		},
		{
			"unknown state", []flowStep{appList(launcher), storeStatus(`"ready":true,"installed":null,"appId":null,"hostPcIpMeans":"ThisDevice"`)},
			"Could not verify the existing TV-Store", true,
		},
		{
			"pending store install", []flowStep{appList(launcher), storeStatus(missingStore), storeInstall(pending)},
			"Finish the TV-Store install on the TV, then rerun setup.", true,
		},
		{
			"wrong store installer", []flowStep{appList(launcher), storeStatus(missingStore), storeInstall(installedYKTV)},
			"Could not confirm the TV-Store installation", true,
		},
		{
			"wrong store readback ID", []flowStep{appList(launcher), storeStatus(missingStore), storeInstall(installedStore),
				storeStatus(`"ready":true,"installed":"Installed","appId":"A2STVStore.Other","hostPcIpMeans":"ThisDevice"`)},
			"Could not verify the TV-Store installation", true,
		},
	} {
		t.Run(tc.name, func(t *testing.T) {
			runInstall(t, true, tc.steps, tc.want, tc.wantErr)
		})
	}
}

func TestResumeTVStoreSigning(t *testing.T) {
	wrongStatusTV := readyStore("ThisDevice")
	wrongStatusTV.tv = "192.168.10.22"
	wrongArmTV := armStore(armedStore)
	wrongArmTV.tv = wrongStatusTV.tv
	failedArm := armStore(armedStore)
	failedArm.err = errors.New("PRIVATE CLI failure")
	for _, tc := range []struct {
		name    string
		steps   []flowStep
		want    string
		wantErr bool
	}{
		{"resume after install", []flowStep{armStore(armedStore), readyStore("ThisDevice")}, "Finish on your TV", false},
		{"viewer already changed host", []flowStep{armStore(armedStore), readyStore("TvItself")}, "signing is approved.", false},
		{"unconfirmed signing", []flowStep{armStore(`"tvStoreAppId":"A2STVStore.Store","armed":false`)}, "Could not confirm its signing approval", true},
		{"wrong signing app", []flowStep{armStore(`"tvStoreAppId":"A2STVStore.Other","armed":true`)}, "Could not confirm its signing approval", true},
		{"wrong store address", []flowStep{armStore(strings.Replace(armedStore, testTV, "192.168.10.55", 1))}, "Could not confirm its signing approval", true},
		{"wrong signing address", []flowStep{wrongArmTV}, "Could not confirm its signing approval", true},
		{"failed signing process", []flowStep{failedArm}, "Could not confirm its signing approval", true},
		{"failed handoff check", []flowStep{armStore(armedStore), wrongStatusTV}, "Signing is approved. Could not verify TV-Store settings", true},
	} {
		t.Run(tc.name, func(t *testing.T) {
			steps := append([]flowStep{appList(launcher, store), readyStore("ThisDevice")}, tc.steps...)
			runInstall(t, true, steps, tc.want, tc.wantErr)
		})
	}
}
