package tui

import (
	"fmt"
	"os"
	"path/filepath"
	"slices"
	"strings"

	tea "charm.land/bubbletea/v2"
	"charm.land/lipgloss/v2"
	"github.com/charmbracelet/x/ansi"
	"github.com/hilthontt/visper/clients/cli/internal/strfn"
)

// The file explorer is the dialog that picks an image to share (ctrl+u).

const (
	feWidth      = 60
	feListHeight = 15
	// feChromeLines is the most lines around the list: border, title, path,
	// two separators around the summary, error, scroll position, separator
	// and key hints.
	feChromeLines = 11
)

type fileExplorerEntry struct {
	name  string
	isDir bool
}

type fileExplorerState struct {
	dir     string
	entries []fileExplorerEntry
	cursor  int
	err     string
}

// imageFileSelectedMsg reports the image picked in the file explorer.
type imageFileSelectedMsg struct {
	path string
}

// cd lists dir and makes it the current directory. On error the explorer
// stays where it was and shows the error.
func (fe *fileExplorerState) cd(dir string) error {
	entries, err := listImageDir(dir)
	if err != nil {
		fe.err = fmt.Sprintf("Cannot read %s: %v", dir, err)
		return err
	}
	*fe = fileExplorerState{dir: dir, entries: entries}
	return nil
}

func (m model) openFileExplorer() model {
	fe := fileExplorerState{dir: homeDir()}
	_ = fe.cd(fe.dir)
	m.state.chat.fileExplorer = fe
	return m.openDialog(dialogState{kind: dialogFileExplorer, title: "Select Image"})
}

func (m model) fileExplorerUpdate(msg tea.KeyPressMsg) (model, tea.Cmd) {
	fe := &m.state.chat.fileExplorer

	switch msg.String() {
	case "esc":
		return m.closeDialog(), nil
	case "~":
		_ = fe.cd(homeDir())
	case "up", "k":
		fe.cursor = max(fe.cursor-1, 0)
	case "down", "j":
		fe.cursor = max(min(fe.cursor+1, len(fe.entries)-1), 0)
	case "enter", "right", "l":
		if len(fe.entries) == 0 {
			break
		}
		selected := fe.entries[fe.cursor]
		switch {
		case selected.name == "..":
			m = m.fileExplorerUp()
		case selected.isDir:
			_ = fe.cd(filepath.Join(fe.dir, selected.name))
		default:
			path := filepath.Join(fe.dir, selected.name)
			return m.closeDialog(), func() tea.Msg { return imageFileSelectedMsg{path: path} }
		}
	case "left", "h", "backspace":
		m = m.fileExplorerUp()
	}
	return m, nil
}

// fileExplorerUp goes to the parent directory, with the one we came from
// highlighted.
func (m model) fileExplorerUp() model {
	fe := &m.state.chat.fileExplorer
	parent := filepath.Dir(fe.dir)
	if parent == fe.dir {
		return m // already at the root
	}
	from := filepath.Base(fe.dir)
	if fe.cd(parent) == nil {
		fe.cursor = max(slices.IndexFunc(fe.entries, func(e fileExplorerEntry) bool { return e.name == from }), 0)
	}
	return m
}

// listImageDir lists the subdirectories and image files of dir, directories
// first, with ".." on top unless dir is the root. Hidden entries are skipped.
func listImageDir(dir string) ([]fileExplorerEntry, error) {
	raw, err := os.ReadDir(dir)
	if err != nil {
		return nil, err
	}

	var dirs, imgs []fileExplorerEntry
	for _, e := range raw {
		switch {
		case strings.HasPrefix(e.Name(), "."):
		case e.IsDir():
			dirs = append(dirs, fileExplorerEntry{name: e.Name(), isDir: true})
		case isImageFile(e.Name()):
			imgs = append(imgs, fileExplorerEntry{name: e.Name()})
		}
	}

	var entries []fileExplorerEntry
	if filepath.Dir(dir) != dir {
		entries = append(entries, fileExplorerEntry{name: "..", isDir: true})
	}
	return append(append(entries, dirs...), imgs...), nil
}

func isImageFile(name string) bool {
	return slices.Contains(imageExtensions, strings.ToLower(filepath.Ext(name)))
}

func homeDir() string {
	if h, err := os.UserHomeDir(); err == nil {
		return h
	}
	if cwd, err := os.Getwd(); err == nil {
		return cwd
	}
	return "/"
}

// fileSummary describes a file in one line: its size and modification time (a
// directory only has the latter), or the target of a symlink. It is "" if the file can't be
// read.
func fileSummary(path string) string {
	info, err := os.Lstat(path)
	if err != nil {
		return ""
	}
	if info.Mode()&os.ModeSymlink != 0 {
		target, err := filepath.EvalSymlinks(path)
		if err != nil {
			return ""
		}
		return "→ " + target
	}
	if info.IsDir() {
		return "modified " + info.ModTime().Format("Jan 2, 2006 15:04")
	}
	return strings.Join([]string{
		strfn.FormatFileSize(info.Size()),
		"modified " + info.ModTime().Format("Jan 2, 2006 15:04"),
	}, " · ")
}

// truncateLeft keeps the end of s, so a long path still shows its last part.
func truncateLeft(s string, width int) string {
	w := lipgloss.Width(s)
	if w <= width {
		return s
	}
	return ansi.TruncateLeft(s, w-width+1, "…")
}

func (m model) fileExplorerView() string {
	fe := m.state.chat.fileExplorer
	dim := m.theme.TextSubtle()
	width := min(feWidth, max(m.viewportWidth-2, 28))
	inner := width - 4 // border and padding
	separator := m.rule(inner)

	var sb strings.Builder
	line := func(s string) {
		sb.WriteString(s)
		sb.WriteString("\n")
	}

	// Header
	line(m.theme.TextBrand().Render("◆  ") + m.theme.TextAccent().Bold(true).Render("Share an image"))
	line(dim.Render(truncateLeft(fe.dir, inner)))
	line(separator)

	if len(fe.entries) > 0 {
		selected := fe.entries[fe.cursor]
		path := filepath.Join(fe.dir, selected.name)
		if selected.name == ".." {
			path = filepath.Dir(fe.dir)
		}
		if summary := fileSummary(path); summary != "" {
			line(dim.Render(truncate(summary, inner)))
			line(separator)
		}
	}

	if fe.err != "" {
		line(m.theme.TextError().Render(truncate("✕ "+fe.err, inner)))
	}

	// Entries, in a window that keeps the cursor centred.
	listHeight := max(min(feListHeight, m.viewportHeight-feChromeLines), 1)
	total := len(fe.entries)
	start := max(fe.cursor-listHeight/2, 0)
	if start+listHeight > total {
		start = max(0, total-listHeight)
	}
	end := min(start+listHeight, total)

	if total == 0 {
		line(dim.Render("no images or folders here"))
	}
	for i := start; i < end; i++ {
		row := m.fileExplorerEntryView(fe.entries[i], inner-2)
		if i == fe.cursor {
			row = m.theme.TextSecondary().Bold(true).Render("▌ ") + m.highlightRow(row, inner-2)
		} else {
			row = "  " + row
		}
		line(row)
	}

	if total > listHeight {
		line(dim.Render(fmt.Sprintf("%d–%d of %d", start+1, end, total)))
	}

	line(separator)
	sb.WriteString(m.keyHints([]keyHint{{"↑↓", "move"}, {"←→", "folders"}, {"enter", "send"}, {"~", "home"}, {"esc", "cancel"}}, inner))

	return m.theme.Base().
		Width(width).
		Border(lipgloss.RoundedBorder()).
		BorderForeground(m.theme.Brand()).
		Padding(0, 1).
		Render(sb.String())
}

// fileExplorerEntryView is an entry's row. The marks are one cell wide in
// every terminal; emoji such as 🖼 are not, and shifted the border.
func (m model) fileExplorerEntryView(e fileExplorerEntry, width int) string {
	name := strfn.CleanLine(e.name)
	if e.isDir {
		return m.theme.TextSubtle().Render("▸ ") + m.theme.TextBrand().Bold(true).Render(truncate(name+"/", width-2))
	}
	return "  " + m.theme.TextAccent().Render(truncate(name, width-2))
}
