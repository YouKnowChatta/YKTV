package main

import (
	"archive/tar"
	"archive/zip"
	"bytes"
	"compress/gzip"
	"crypto/sha256"
	"encoding/hex"
	"errors"
	"fmt"
	"io"
	"net/http"
	"os"
	"path/filepath"
	"runtime"
	"strings"
	"time"
)

const helperVersion = "3.3.1"

var releases = map[string]string{
	"linux-x64.tar.gz":   "385cffe090e76ae956160fc20bef339608e7564dd404e793b4f95616ae448375",
	"linux-arm64.tar.gz": "377de9d64156d1fed7ed71327983db5d2932710f3d28121d01360eef0474702b",
	"osx-x64.tar.gz":     "80fb2a81a7ea8b6e577582aaf2cbaee82e8719dc8dd2ffa88cb679ddf45b5c8d",
	"osx-arm64.tar.gz":   "f3a63efb340a66791108ca7ff5f968cbd28c24608c0b891f73fa853ab34d3a81",
	"win-x64.zip":        "286fc1fcd3c82a3f39a0cff90c5699818300add981bbc44b77e2d1a04289b351",
	"win-arm64.zip":      "e65374d6982d42c78c9fd2e06fe117e09c20b3c40b18b67c6ba2b81148368911",
}

func platform() string {
	osName := map[string]string{"darwin": "osx", "linux": "linux", "windows": "win"}[runtime.GOOS]
	arch := map[string]string{"amd64": "x64", "arm64": "arm64"}[runtime.GOARCH]
	ext := ".tar.gz"
	if runtime.GOOS == "windows" {
		ext = ".zip"
	}
	return osName + "-" + arch + ext
}

func digest(data []byte) string {
	hash := sha256.Sum256(data)
	return hex.EncodeToString(hash[:])
}

func helperArchive(target string) ([]byte, error) {
	want, ok := releases[target]
	if !ok {
		return nil, errors.New("This computer needs a different YKTV Setup download.")
	}
	filename := "Apps2Samsung.Cli-v" + helperVersion + "-" + target
	var cache string
	if root, err := os.UserCacheDir(); err == nil {
		cache = filepath.Join(root, "YKTV", filename)
		if data, err := os.ReadFile(cache); err == nil && digest(data) == want {
			return data, nil
		}
	}
	client := http.Client{Timeout: 3 * time.Minute}
	resp, err := client.Get("https://github.com/Apps2Samsung/Apps2Samsung/releases/download/v" + helperVersion + "/" + filename)
	if err != nil {
		return nil, errors.New("Could not reach the Apps2Samsung download. Check your internet connection and try again.")
	}
	defer resp.Body.Close()
	if resp.StatusCode != http.StatusOK {
		return nil, fmt.Errorf("Apps2Samsung download returned HTTP %d. Try again later.", resp.StatusCode)
	}
	data, err := io.ReadAll(io.LimitReader(resp.Body, 48<<20))
	if err != nil || digest(data) != want {
		return nil, errors.New("The Apps2Samsung download failed verification. Nothing was run. Please retry.")
	}
	cacheArchive(cache, data)
	return data, nil
}

func cacheArchive(path string, data []byte) {
	if path == "" || os.MkdirAll(filepath.Dir(path), 0700) != nil {
		return
	}
	tmp, err := os.CreateTemp(filepath.Dir(path), ".download-*")
	if err != nil {
		return
	}
	defer os.Remove(tmp.Name())
	_, err = tmp.Write(data)
	if tmp.Close() == nil && err == nil {
		os.Rename(tmp.Name(), path)
	}
}

func unpackHelper(data []byte, dir, target string) (string, error) {
	name := "apps2samsung-cli"
	var src io.Reader
	if strings.HasSuffix(target, ".zip") {
		name += ".exe"
		z, err := zip.NewReader(bytes.NewReader(data), int64(len(data)))
		if err != nil {
			return "", err
		}
		f, err := z.Open(name)
		if err != nil {
			return "", err
		}
		defer f.Close()
		src = f
	} else {
		gz, err := gzip.NewReader(bytes.NewReader(data))
		if err != nil {
			return "", err
		}
		defer gz.Close()
		tr := tar.NewReader(gz)
		for {
			h, err := tr.Next()
			if err != nil {
				return "", err
			}
			if h.Typeflag == tar.TypeReg && strings.TrimPrefix(h.Name, "./") == name {
				src = tr
				break
			}
		}
	}
	path := filepath.Join(dir, name)
	file, err := os.OpenFile(path, os.O_CREATE|os.O_EXCL|os.O_WRONLY, 0700)
	if err != nil {
		return "", err
	}
	_, err = io.Copy(file, src)
	return path, errors.Join(err, file.Close())
}
