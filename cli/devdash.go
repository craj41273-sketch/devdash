// Go implementation of the DevDash CLI, with an independent repo scanner.
package main

import (
	"encoding/json"
	"flag"
	"fmt"
	"os"
	"os/exec"
	"path/filepath"
	"sort"
	"strings"
	"time"
)

type Repo struct {
	Name       string `json:"name"`
	Path       string `json:"path"`
	Branch     string `json:"branch"`
	Dirty      bool   `json:"dirty"`
	Changes    int    `json:"changes"`
	LastCommit string `json:"lastCommit"`
	Remote     string `json:"remote"`
}

type Data struct {
	GeneratedAt string `json:"generatedAt"`
	Root        string `json:"root"`
	Count       int    `json:"count"`
	Repos       []Repo `json:"repos"`
}

func git(repo string, args ...string) string {
	all := append([]string{"-C", repo}, args...)
	out, err := exec.Command("git", all...).Output()
	if err != nil {
		return ""
	}
	return strings.TrimSpace(string(out))
}

func env(key, fallback string) string {
	if value := os.Getenv(key); value != "" {
		return value
	}
	return fallback
}

func defaultDataFile() string {
	if value := os.Getenv("DEVDASH_DATA"); value != "" {
		return value
	}
	if exe, err := os.Executable(); err == nil {
		candidate := filepath.Join(filepath.Dir(exe), "..", "data", "repos.json")
		if _, err := os.Stat(candidate); err == nil {
			return candidate
		}
	}
	home, _ := os.UserHomeDir()
	return filepath.Join(home, "devdash", "data", "repos.json")
}

func scan(root string, depth int) Data {
	rootAbs, err := filepath.Abs(root)
	if err != nil {
		rootAbs = root
	}
	found := []Repo{}

	var walk func(dir string, level int)
	walk = func(dir string, level int) {
		if level >= depth {
			return
		}
		entries, err := os.ReadDir(dir)
		if err != nil {
			return
		}
		for _, entry := range entries {
			if !entry.IsDir() {
				continue
			}
			full := filepath.Join(dir, entry.Name())
			if entry.Name() == ".git" {
				repo := filepath.Dir(full)
				if git(repo, "rev-parse", "--is-inside-work-tree") != "true" {
					continue
				}
				status := git(repo, "status", "--porcelain")
				changes := 0
				if status != "" {
					changes = len(strings.Split(status, "\n"))
				}
				found = append(found, Repo{
					Name:       filepath.Base(repo),
					Path:       repo,
					Branch:     orDefault(git(repo, "rev-parse", "--abbrev-ref", "HEAD"), "?"),
					Dirty:      status != "",
					Changes:    changes,
					LastCommit: git(repo, "log", "-1", "--format=%cI"),
					Remote:     git(repo, "remote", "get-url", "origin"),
				})
				continue
			}
			if strings.HasPrefix(entry.Name(), ".") || entry.Name() == "node_modules" {
				continue
			}
			walk(full, level+1)
		}
	}
	walk(rootAbs, 0)

	sort.Slice(found, func(i, j int) bool { return found[i].Path < found[j].Path })
	return Data{
		GeneratedAt: time.Now().UTC().Format(time.RFC3339),
		Root:        rootAbs,
		Count:       len(found),
		Repos:       found,
	}
}

func orDefault(value, fallback string) string {
	if value == "" {
		return fallback
	}
	return value
}

func load(dataFile string, root string, depth int) Data {
	if contents, err := os.ReadFile(dataFile); err == nil {
		var data Data
		if json.Unmarshal(contents, &data) == nil {
			return data
		}
	}
	data := scan(root, depth)
	os.MkdirAll(filepath.Dir(dataFile), 0755)
	contents, _ := json.MarshalIndent(data, "", "  ")
	os.WriteFile(dataFile, append(contents, '\n'), 0644)
	return data
}

func usage() {
	fmt.Println(`Usage: devdash.go <scan|list|stats> [options]
  scan  [--root DIR] [--depth N] [--out FILE]
  list  [--data FILE]
  stats [--data FILE]`)
}

func main() {
	if len(os.Args) < 2 {
		usage()
		return
	}

	home, _ := os.UserHomeDir()
	rootDefault := env("DEVDASH_ROOT", home)
	depthDefault := 2
	if value := os.Getenv("DEVDASH_DEPTH"); value != "" {
		fmt.Sscanf(value, "%d", &depthDefault)
	}
	dataDefault := defaultDataFile()

	command := os.Args[1]
	flags := flag.NewFlagSet(command, flag.ExitOnError)

	switch command {
	case "scan":
		root := flags.String("root", rootDefault, "directory to scan")
		depth := flags.Int("depth", depthDefault, "maximum depth")
		out := flags.String("out", "", "output file (default: stdout)")
		flags.Parse(os.Args[2:])
		data := scan(*root, *depth)
		contents, _ := json.MarshalIndent(data, "", "  ")
		contents = append(contents, '\n')
		if *out != "" {
			os.MkdirAll(filepath.Dir(*out), 0755)
			os.WriteFile(*out, contents, 0644)
			fmt.Printf("Wrote %d repos to %s\n", data.Count, *out)
		} else {
			os.Stdout.Write(contents)
		}
	case "list":
		dataFile := flags.String("data", dataDefault, "JSON data file")
		flags.Parse(os.Args[2:])
		data := load(*dataFile, rootDefault, depthDefault)
		fmt.Printf("%-24s %-12s %-8s %s\n", "NAME", "BRANCH", "STATE", "PATH")
		for _, repo := range data.Repos {
			state := "clean"
			if repo.Dirty {
				state = "dirty"
			}
			name, branch := repo.Name, repo.Branch
			if len(name) > 24 {
				name = name[:24]
			}
			if len(branch) > 12 {
				branch = branch[:12]
			}
			fmt.Printf("%-24s %-12s %-8s %s\n", name, branch, state, repo.Path)
		}
	case "stats":
		dataFile := flags.String("data", dataDefault, "JSON data file")
		flags.Parse(os.Args[2:])
		repos := load(*dataFile, rootDefault, depthDefault).Repos
		dirty := 0
		for _, repo := range repos {
			if repo.Dirty {
				dirty++
			}
		}
		fmt.Printf("repositories: %d\ndirty:         %d\nclean:         %d\n", len(repos), dirty, len(repos)-dirty)
	default:
		usage()
		os.Exit(2)
	}
}
