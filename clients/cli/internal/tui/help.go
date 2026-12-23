package tui

import (
	"slices"
	"strings"

	"charm.land/lipgloss/v2"
)

// The help screen is an overlay listing the shortcuts that work on the current
// page (all of them outside a room); any key closes it.

type helpSection struct {
	title string
	keys  []keyHint
}

var helpSections = []helpSection{
	{"Anywhere", []keyHint{
		{"tab / ←→", "switch page"},
		{"n j f s", "new · join · faq · settings"},
		{"m / ?", "menu / this help"},
		{"ctrl+c", "quit"},
	}},
	{"In a room", []keyHint{
		{"enter", "send message"},
		{"pgup/pgdn", "scroll history"},
		{"ctrl+e", "select a message: reply, react, edit"},
		{"ctrl+f", "search messages"},
		{"ctrl+u", "share an image"},
		{"ctrl+o", "files shared in the room"},
		{"ctrl+a", "rewrite draft with AI (not encrypted)"},
		{"ctrl+s", "search members"},
		{"  ctrl+k", "compare and verify a member's key"},
		{"ctrl+p", "QR invite"},
		{"ctrl+n", "new join code (owner)"},
		{"ctrl+w", "show / hide companion"},
		{"ctrl+b", "leave room"},
	}},
}

func (m model) helpView() string {
	width := min(58, m.viewportWidth-4)
	inner := width - 4

	sections := helpSections
	if m.page == chatPage {
		// Letters and tab go to the message box in a room.
		room := sections[1]
		room.keys = append(slices.Clone(room.keys), keyHint{"ctrl+c", "quit"})
		sections = []helpSection{room}
	}

	keyWidth := 0
	for _, s := range sections {
		for _, k := range s.keys {
			keyWidth = max(keyWidth, lipgloss.Width(k.key))
		}
	}

	var parts []string
	for i, s := range sections {
		if i > 0 {
			parts = append(parts, "")
		}
		parts = append(parts, m.theme.TextSecondary().Bold(true).Render(s.title))
		for _, k := range s.keys {
			parts = append(parts,
				m.theme.Key().Width(keyWidth+2).Render(k.key)+m.theme.TextBody().Render(truncate(k.desc, inner-keyWidth-2)))
		}
	}
	closing := []string{"", m.theme.TextSubtle().Render("press any key to close")}

	// On short terminals give up the padding first, then the last shortcuts,
	// but always say how to close it.
	pad := 1
	if len(parts)+len(closing)+4 > m.viewportHeight {
		pad = 0
	}
	if maxLines := max(m.viewportHeight-2-2*pad-len(closing), 1); len(parts) > maxLines {
		parts = parts[:maxLines]
	}
	parts = append(parts, closing...)

	return m.theme.Base().
		Border(lipgloss.RoundedBorder()).
		BorderForeground(m.theme.Brand()).
		Padding(pad, 1).
		Width(width).
		Render(m.theme.Base().Width(inner).Render(strings.Join(parts, "\n")))
}
