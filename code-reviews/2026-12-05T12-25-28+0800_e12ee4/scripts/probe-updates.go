//go:build ignore

// Review probe for the 2026-12-05 review of HEAD e12ee42.
// It exercises the update pipeline through the exported launcher Store API.
//
// The probe imports an internal package, so it must be copied into the
// gitignored selfcheck/ directory before it can run from the repository root:
//
//   New-Item -ItemType Directory -Force selfcheck/probe | Out-Null
//   Copy-Item code-reviews/2026-12-05T12-25-28+0800_e12ee4/scripts/probe-updates.go selfcheck/probe/main.go
//   (Get-Content selfcheck/probe/main.go | Select-Object -Skip 1) | Set-Content selfcheck/probe/main.go
//   go run ./selfcheck/probe
//
// Results are recorded in REVIEW.md (F1, F2, F8, F9).

package main

import (
	"archive/zip"
	"fmt"
	"os"
	"path/filepath"

	launcher "app-runner/internal/launcher"
)

func writeZip(path string, files map[string]string, dirs []string) error {
	file, err := os.Create(path)
	if err != nil {
		return err
	}
	writer := zip.NewWriter(file)
	for _, dir := range dirs {
		header := &zip.FileHeader{Name: dir, Method: zip.Store}
		header.SetMode(os.ModeDir | 0755)
		if _, err = writer.CreateHeader(header); err != nil {
			return err
		}
	}
	for name, text := range files {
		header := &zip.FileHeader{Name: name, Method: zip.Store}
		header.SetMode(0644)
		entry, err := writer.CreateHeader(header)
		if err != nil {
			return err
		}
		if _, err = entry.Write([]byte(text)); err != nil {
			return err
		}
	}
	if err = writer.Close(); err != nil {
		return err
	}
	return file.Close()
}

func fixture(profile string) (string, string) {
	root, err := os.MkdirTemp("", "review-probe-")
	if err != nil {
		panic(err)
	}
	dir := filepath.Join(root, "app")
	if err = os.MkdirAll(filepath.Join(dir, "content"), 0755); err != nil {
		panic(err)
	}
	if err = os.WriteFile(filepath.Join(dir, "content", "app.exe"), []byte("original"), 0644); err != nil {
		panic(err)
	}
	if err = os.WriteFile(filepath.Join(dir, "app.toml"), []byte(profile), 0644); err != nil {
		panic(err)
	}
	return root, dir
}

func update(root, pkg string) (launcher.UpdateResult, error) {
	store := launcher.NewStore(root)
	snapshot, err := store.Scan()
	if err != nil {
		return launcher.UpdateResult{}, err
	}
	return store.Update(snapshot.Apps[0].UUID, pkg, nil)
}

func names(dir string) []string {
	result := []string{}
	entries, _ := os.ReadDir(dir)
	for _, entry := range entries {
		suffix := ""
		if entry.IsDir() {
			suffix = "/"
		}
		result = append(result, entry.Name()+suffix)
	}
	return result
}

func read(path string) string {
	raw, _ := os.ReadFile(path)
	return string(raw)
}

func main() {
	// F8: a wrapping directory entry is kept as an empty directory in content.
	rootA, dirA := fixture("title='Wrapped'\ntype='GUI'\nentry='app.exe'\nupdater=['RMC','UNPKG']\n")
	pkgA := filepath.Join(os.TempDir(), "review-wrapper.zip")
	if err := writeZip(pkgA, map[string]string{"Release/app.exe": "new"}, []string{"Release/"}); err != nil {
		panic(err)
	}
	_, errA := update(rootA, pkgA)
	fmt.Printf("F8 err=%v content=%v\n", errA, names(filepath.Join(dirA, "content")))

	// F1: an overlay update cannot replace a read-only content file.
	rootB, dirB := fixture("title='Readonly'\ntype='GUI'\nentry='app.exe'\nupdater=['UNPKG']\n")
	if err := os.Chmod(filepath.Join(dirB, "content", "app.exe"), 0444); err != nil {
		panic(err)
	}
	pkgB := filepath.Join(os.TempDir(), "review-readonly.zip")
	if err := writeZip(pkgB, map[string]string{"app.exe": "new"}, nil); err != nil {
		panic(err)
	}
	_, errB := update(rootB, pkgB)
	fmt.Printf("F1 err=%v content=%q\n", errB, read(filepath.Join(dirB, "content", "app.exe")))

	// F2: RMC declared after UNPKG wipes what was just installed, without an error.
	rootC, dirC := fixture("title='Order'\ntype='GUI'\nentry='app.exe'\nupdater=['UNPKG','RMC']\n")
	pkgC := filepath.Join(os.TempDir(), "review-order.zip")
	if err := writeZip(pkgC, map[string]string{"app.exe": "installed"}, nil); err != nil {
		panic(err)
	}
	_, errC := update(rootC, pkgC)
	fmt.Printf("F2 err=%v content=%v backup=%q\n", errC, names(filepath.Join(dirC, "content")), read(filepath.Join(dirC, "content.bak", "app.exe")))

	// F9: a nested last_update_at key is overwritten instead of the top-level field.
	rootD, dirD := fixture("title='Nested'\ntype='GUI'\nentry='app.exe'\nupdater=['UNPKG']\n\n[nested]\nlast_update_at = 'other tool value'\n")
	pkgD := filepath.Join(os.TempDir(), "review-nested.zip")
	if err := writeZip(pkgD, map[string]string{"app.exe": "installed"}, nil); err != nil {
		panic(err)
	}
	_, errD := update(rootD, pkgD)
	after, _ := launcher.NewStore(rootD).Scan()
	fmt.Printf("F9 err=%v rescan.LastUpdateAt=%q\n", errD, after.Apps[0].LastUpdateAt)
	fmt.Printf("F9 profile after:\n%s\n", read(filepath.Join(dirD, "app.toml")))

	os.RemoveAll(rootA)
	os.RemoveAll(rootB)
	os.RemoveAll(rootC)
	os.RemoveAll(rootD)
	for _, path := range []string{pkgA, pkgB, pkgC, pkgD} {
		os.Remove(path)
	}
}
