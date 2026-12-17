package main

import (
	"encoding/json"
	"errors"
	"fmt"
	"strconv"
	"strings"
)

const (
	yktvAppID     = "YKTVLaunch.YKTV"
	tvStoreAppID  = "A2STVStore.Store"
	yktvInstalled = "YKTV is installed."
)

type installRequest struct {
	TV, Widget, Version string
	WithStore           bool
	Call                func(args ...string) ([]byte, error)
	Progress            func(string)
}

type tvApp struct {
	AppID   string `json:"appId"`
	Version string `json:"version"`
}

type storeCheck struct {
	Key   string `json:"key"`
	Level string `json:"level"`
}

type installReply struct {
	OK            bool         `json:"ok"`
	TV            string       `json:"tv"`
	Apps          []tvApp      `json:"apps"`
	AppID         string       `json:"appId"`
	PackageID     string       `json:"packageId"`
	Via           string       `json:"via"`
	State         string       `json:"state"`
	Installed     string       `json:"installed"`
	Ready         *bool        `json:"ready"`
	HostPCIPMeans string       `json:"hostPcIpMeans"`
	Checks        []storeCheck `json:"checks"`
	TVStoreAppID  string       `json:"tvStoreAppId"`
	Armed         bool         `json:"armed"`
	OwnIP         string       `json:"ownIp"`
}

func install(req installRequest) (string, error) {
	want, valid := parseInstallVersion(req.Version)
	if !valid {
		return "", errors.New("Could not confirm the YKTV installer version. Use a verified copy of the installer.")
	}

	req.report("Checking which apps are on the TV.")
	apps, ok := req.callTV("installed")
	if !ok || apps.Apps == nil {
		return "", errors.New("Could not check which apps are on the TV. Check the TV connection and rerun setup.")
	}
	version, present := findYKTV(apps.Apps)
	current, known := parseInstallVersion(version)
	if present && !known {
		return "", errors.New("YKTV is on the TV, but its version is unverified. Check its version before rerunning setup.")
	}
	if !present || !versionAtLeast(current, want) {
		if present {
			req.report("Updating YKTV in place.")
		} else {
			req.report("Installing YKTV.")
		}
		if err := req.installApp("YKTV", yktvAppID, "YKTVLaunch", req.Widget); err != nil {
			return "", err
		}
		req.report("Checking the installed YKTV version.")
		readback, ok := req.callTV("installed")
		version, _ := findYKTV(readback.Apps)
		current, known := parseInstallVersion(version)
		if !ok || !known || current != want {
			return "", errors.New("Could not verify the YKTV installation. Check the TV and rerun setup.")
		}
		apps = readback
	}
	if !req.WithStore {
		return yktvInstalled, nil
	}

	result, err := req.installTVStore(apps.Apps)
	if err != nil {
		return "", fmt.Errorf("%s %w", yktvInstalled, err)
	}
	return yktvInstalled + " " + result, nil
}

func (req installRequest) installTVStore(apps []tvApp) (string, error) {
	req.report("Checking TV-Store setup.")
	status, ok := req.callTV("tvstore", "status")
	if !ok {
		return "", errors.New("Could not check TV-Store setup. Check the TV connection and rerun setup.")
	}
	listed, related := false, false
	for _, app := range apps {
		if app.AppID == tvStoreAppID {
			listed = true
		} else if strings.HasPrefix(app.AppID, "A2STVStore.") {
			related = true
		}
	}
	missing := status.Installed == "NotInstalled"
	if (missing && (listed || related)) || (status.Installed == "Installed" && !listed) {
		return "", errors.New("The TV reports conflicting TV-Store information. Check the existing TV-Store before rerunning setup.")
	}
	if missing {
		if status.AppID != "" && status.AppID != tvStoreAppID {
			return "", errors.New("Could not confirm which TV-Store app is on the TV. Check its setup before rerunning.")
		}
		if status.HostPCIPMeans != "ThisDevice" || !status.storeChecksPass(true) {
			return "", errors.New("TV-Store reports a setup problem. Check Developer Mode and the TV connection, then rerun setup.")
		}
		req.report("Installing the official TV-Store.")
		if err := req.installApp("TV-Store", tvStoreAppID, "A2STVStore", "TV-Store", "--from", "official", "--file", "TV-Store.wgt"); err != nil {
			return "", err
		}
		req.report("Checking the TV-Store installation.")
		status, ok = req.callTV("tvstore", "status")
		if !ok || !status.usableTVStore() {
			return "", errors.New("Could not verify the TV-Store installation. Check the TV and rerun setup.")
		}
	} else if !status.usableTVStore() {
		return "", errors.New("Could not verify the existing TV-Store. Check its version and setup before rerunning.")
	}

	if status.HostPCIPMeans != "ThisDevice" {
		if !missing && (status.HostPCIPMeans == "TvItself" || status.HostPCIPMeans == "Relay") {
			return "TV-Store is already installed. Open it on the TV to check signing. Its settings were left unchanged.", nil
		}
		return "", errors.New("TV-Store is installed. To finish signing setup, set Developer Mode's Host PC IP to this computer's address. Restart the TV and rerun setup.")
	}

	req.report("Authorizing TV-Store to sign apps on this TV.")
	approval, ok := req.callTV("tvstore")
	if !ok || approval.TVStoreAppID != tvStoreAppID || !approval.Armed || (approval.OwnIP != "" && approval.OwnIP != req.TV) {
		return "", errors.New("TV-Store is installed. Could not confirm its signing approval. Check the TV and rerun setup.")
	}
	req.report("Checking TV-Store after signing approval.")
	status, ok = req.callTV("tvstore", "status")
	if ok && status.usableTVStore() {
		switch status.HostPCIPMeans {
		case "ThisDevice":
			return fmt.Sprintf("TV-Store is installed and signing is approved.\n\nFinish on your TV\n1. In Developer Mode, set Host PC IP to %s (the TV's address).\n2. Restart the TV. Open YKTV and choose Get apps.", req.TV), nil
		case "TvItself", "Relay":
			return "TV-Store is installed and signing is approved. Open YKTV and choose Get apps to try it.", nil
		}
	}
	return "", errors.New("Signing is approved. Could not verify TV-Store settings. Check Developer Mode on the TV before retrying.")
}

func (req installRequest) report(message string) {
	if req.Progress != nil {
		req.Progress(message)
	}
}

func (req installRequest) callTV(args ...string) (installReply, bool) {
	data, err := req.Call(append(args, "--tv", req.TV)...)
	var reply installReply
	if err != nil || json.Unmarshal(data, &reply) != nil {
		return installReply{}, false
	}
	return reply, reply.OK && reply.TV == req.TV
}

func (req installRequest) installApp(name, appID, packageID string, args ...string) error {
	reply, ok := req.callTV(append([]string{"install"}, args...)...)
	if ok && reply.Via == "tvstore" && reply.State == "waiting" &&
		(reply.AppID == "" || reply.AppID == appID) && (reply.PackageID == "" || reply.PackageID == packageID) {
		return fmt.Errorf("Finish the %s install on the TV, then rerun setup.", name)
	}
	if !ok || reply.Via != "" || reply.State != "" || reply.AppID != appID || reply.PackageID != packageID {
		return fmt.Errorf("Could not confirm the %s installation. Check the TV and rerun setup.", name)
	}
	return nil
}

func (reply installReply) usableTVStore() bool {
	return reply.Installed == "Installed" && reply.AppID == tvStoreAppID && reply.storeChecksPass(false)
}

func (reply installReply) storeChecksPass(allowMissing bool) bool {
	if reply.Ready == nil || len(reply.Checks) == 0 {
		return false
	}
	missingCheck := false
	for _, check := range reply.Checks {
		if allowMissing && check.Key == "tvStoreCheckNotInstalled" && check.Level == "Bad" {
			missingCheck = true
		} else if check.Level != "Ok" && check.Level != "Warn" {
			return false
		}
	}
	if allowMissing {
		return missingCheck && !*reply.Ready
	}
	return *reply.Ready
}

func findYKTV(apps []tvApp) (version string, present bool) {
	for _, app := range apps {
		if app.AppID == yktvAppID {
			if present {
				return "", true
			}
			version, present = app.Version, true
		}
	}
	return version, present
}

func parseInstallVersion(version string) ([3]uint64, bool) {
	var numbers [3]uint64
	parts := strings.Split(version, ".")
	if len(parts) != len(numbers) {
		return numbers, false
	}
	for i, part := range parts {
		number, err := strconv.ParseUint(part, 10, 64)
		if err != nil {
			return numbers, false
		}
		numbers[i] = number
	}
	return numbers, true
}

func versionAtLeast(current, want [3]uint64) bool {
	for i := range want {
		if current[i] != want[i] {
			return current[i] > want[i]
		}
	}
	return true
}
