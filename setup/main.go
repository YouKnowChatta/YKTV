package main

import (
	"bufio"
	"context"
	_ "embed"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/netip"
	"os"
	"os/exec"
	"path/filepath"
	"strconv"
	"strings"
	"time"
	"unicode"
)

//go:embed YKTV.wgt
var widget []byte

var version, widgetHash string

type device struct {
	OK                          bool
	LocalIP, DUID, TizenVersion string
	TV                          struct {
		IP, Name, Model, Problem string
		Ready                    bool
	}
}

type invoke func(folder string, args ...string) ([]byte, error)

func address(input string) bool {
	ip, err := netip.ParseAddr(input)
	return err == nil && ip.Is4() && ip.IsPrivate()
}

func identify(call invoke, folder, ip string) (device, error) {
	raw, err := call(folder, "tv", ip)
	var d device
	if err != nil || json.Unmarshal(raw, &d) != nil || !d.OK || d.TV.IP != ip {
		return d, errors.New("Could not confirm that TV. Check the address and make sure the TV and computer are on the same network.")
	}
	if !d.TV.Ready {
		if d.TV.Problem == "RelayDown" {
			return d, errors.New("Open TV-Store on the TV and enable Connect from Apps2Samsung in Settings. Then try again.")
		}
		host := "this computer's address"
		if address(d.LocalIP) {
			host = d.LocalIP
		}
		return d, fmt.Errorf("On the TV, enable Developer Mode and set Host PC IP to %s for setup. Restart the TV, then run YKTV Setup again.", host)
	}
	if strings.TrimSpace(d.DUID) == "" {
		return d, errors.New("The TV did not confirm its device identity. Check Developer Mode and restart the TV before retrying.")
	}
	major, _, _ := strings.Cut(d.TizenVersion, ".")
	if n, err := strconv.Atoi(major); err == nil && n < 9 {
		return d, errors.New("YKTV requires Tizen 9 or later. This TV reports an older version.")
	}
	return d, nil
}

func tvLabel(d device) string {
	label := strings.TrimSpace(d.TV.Name + " " + d.TV.Model)
	label = strings.Map(func(r rune) rune {
		if unicode.IsPrint(r) {
			return r
		}
		return -1
	}, label)
	if label == "" {
		label = "Samsung TV"
	}
	return fmt.Sprintf("%.65s (%s)", label, d.TV.IP)
}

func changesTV(args []string) bool {
	return args[0] == "install" || (args[0] == "tvstore" && args[1] == "--tv")
}

func setup(input *bufio.Scanner, out io.Writer, call invoke, work, config, ip string) error {
	progress := func(line string) { fmt.Fprintln(out, line) }
	progress("Checking the TV…")
	tv, err := identify(call, filepath.Join(work, "check"), ip)
	if err != nil {
		return err
	}
	fmt.Fprintf(out, "\nYour TV   %s\n\n", tvLabel(tv))
	progress("1   Install YKTV + TV-Store")
	progress("    Let this TV sign future apps. Apps2Samsung will copy the signing")
	progress("    profile created for this TV to TV-Store during setup.")
	progress("2   Install YKTV only")
	progress("    Keep signing on this computer. Leave TV-Store alone.")
	progress("")
	fmt.Fprint(out, "Choose 1 or 2, or press Enter to cancel   ")
	if !input.Scan() {
		return errors.New("Setup canceled. No apps were installed.")
	}
	choice := strings.TrimSpace(input.Text())
	if choice != "1" && choice != "2" {
		return errors.New("Setup canceled. No apps were installed.")
	}
	folder := filepath.Join(config, "YKTV", "TVs", digest([]byte(tv.DUID)))
	if err := os.MkdirAll(folder, 0700); err != nil {
		return errors.New("Could not create the private setup folder for this TV.")
	}
	path := filepath.Join(work, "YKTV.wgt")
	if err := os.WriteFile(path, widget, 0600); err != nil {
		return errors.New("Could not prepare the YKTV file. Check available space.")
	}
	progress("\nIf Samsung sign-in opens in your browser, finish there and return here.")
	run := func(args ...string) ([]byte, error) {
		if changesTV(args) {
			current, err := identify(call, folder, ip)
			if err != nil || current.DUID != tv.DUID {
				return nil, errors.New("could not confirm the selected TV")
			}
		}
		return call(folder, args...)
	}
	message, err := install(installRequest{TV: ip, Widget: path, Version: version, WithStore: choice == "1", Call: run, Progress: progress})
	if message != "" {
		progress(message)
	}
	return err
}

func command(bin string) invoke {
	return func(folder string, args ...string) ([]byte, error) {
		timeout := 90 * time.Second
		if changesTV(args) {
			timeout = 12 * time.Minute
		}
		ctx, cancel := context.WithTimeout(context.Background(), timeout)
		defer cancel()
		cmd := exec.CommandContext(ctx, bin, append(args, "--json", "--data-dir", folder)...)
		cmd.Dir = filepath.Dir(bin)
		cmd.Stderr = io.Discard
		return cmd.Output()
	}
}

func run(input *bufio.Scanner, args []string) error {
	fmt.Println("YKTV Setup  ·  " + version)
	if len(args) > 0 && (len(args) != 1 || args[0] != "--check") {
		fmt.Println("Run YKTV Setup without arguments to install. Use --check to verify the helper without contacting a TV.")
		if len(args) == 1 && (args[0] == "--help" || args[0] == "-h") {
			return nil
		}
		return errors.New("Unknown option.")
	}
	if digest(widget) != widgetHash {
		return errors.New("The bundled YKTV widget failed verification. Download a new copy of YKTV Setup.")
	}
	var ip string
	if len(args) == 0 {
		fmt.Println("\nKeep your Samsung TV on and connected to the same network.")
		fmt.Println("Find its IP address under Settings > Network > Network Status.")
		fmt.Println("This will download and verify Apps2Samsung. You choose what to install next.")
		for {
			fmt.Print("\nTV IP address   ")
			if !input.Scan() || strings.TrimSpace(input.Text()) == "" {
				return errors.New("Setup canceled.")
			}
			ip = strings.TrimSpace(input.Text())
			if address(ip) {
				break
			}
			fmt.Println("Enter the TV's local address, for example 192.168.1.32.")
		}
	}
	dir, err := os.MkdirTemp("", "yktv-setup-*")
	if err != nil {
		return errors.New("Could not create a temporary folder.")
	}
	defer os.RemoveAll(dir)
	fmt.Println("Getting Apps2Samsung " + helperVersion + "…")
	data, err := helperArchive(platform())
	if err != nil {
		return err
	}
	bin, err := unpackHelper(data, dir, platform())
	if err != nil {
		return errors.New("Could not unpack Apps2Samsung. Check available space and try again.")
	}
	ctx, cancel := context.WithTimeout(context.Background(), 30*time.Second)
	defer cancel()
	info, err := exec.CommandContext(ctx, bin, "--version").Output()
	v, _, _ := strings.Cut(strings.TrimSpace(string(info)), "+")
	if err != nil || v != helperVersion {
		return errors.New("Could not start the verified Apps2Samsung helper on this computer.")
	}
	if len(args) > 0 {
		fmt.Printf("Verified Apps2Samsung %s and the bundled YKTV widget (%d bytes). No TV contacted.\n", v, len(widget))
		return nil
	}
	root, err := os.UserConfigDir()
	if err != nil {
		return errors.New("Could not find this computer's settings folder.")
	}
	return setup(input, os.Stdout, command(bin), dir, root, ip)
}

func main() {
	input := bufio.NewScanner(os.Stdin)
	err := run(input, os.Args[1:])
	if err != nil {
		fmt.Fprintln(os.Stderr, "\n"+err.Error())
	}
	if len(os.Args) == 1 {
		fmt.Print("\nPress Enter to close. ")
		input.Scan()
	}
	if err != nil {
		os.Exit(1)
	}
}
