// ====================== overplace these is from the lipgloss PR ==============

// These code is from the https://github.com/charmbracelet/lipgloss/pull/102
// Thanks a lot!!!!!

// Edit - cutLeft has been replaced with charmansi.TruncateLeft.
// See https://github.com/charmbracelet/lipgloss/pull/102#issuecomment-2900110821

// =============================================================================
package strfn

import (
	"strings"

	charmansi "github.com/charmbracelet/x/ansi"
	"github.com/muesli/termenv"
)

// whitespace is a whitespace renderer.
type whitespace struct {
	style termenv.Style
	chars string
}

type WhitespaceOption func(*whitespace)

// Render whitespaces.
func (w whitespace) render(width int) string {
	if w.chars == "" {
		w.chars = " "
	}

	r := []rune(w.chars)
	j := 0
	b := strings.Builder{}

	// Cycle through runes and print them into the whitespace.
	for i := 0; i < width; {
		w := max(charmansi.StringWidth(string(r[j])), 1)
		if i+w > width {
			break // a wide rune would overflow; pad the gap with spaces below
		}
		b.WriteRune(r[j])
		i += w
		j++
		if j >= len(r) {
			j = 0
		}
	}

	// Fill any extra gaps white spaces. This might be necessary if any runes
	// are more than one cell wide, which could leave a one-rune gap.
	short := width - charmansi.StringWidth(b.String())
	if short > 0 {
		b.WriteString(strings.Repeat(" ", short))
	}

	return w.style.Styled(b.String())
}

// PlaceOverlay places fg on top of bg.
func PlaceOverlay(x, y int, fg, bg string, opts ...WhitespaceOption) string {
	fgLines, fgWidth := getLines(fg)
	bgLines, bgWidth := getLines(bg)
	bgHeight := len(bgLines)
	fgHeight := len(fgLines)

	if fgWidth >= bgWidth && fgHeight >= bgHeight {
		// FIXME: return fg or bg?
		return fg
	}
	// An fg taller (or wider) than bg keeps its top left corner in view and is
	// cut at the other edges, so the result is never larger than bg.
	x = clamp(x, 0, max(bgWidth-fgWidth, 0))
	y = clamp(y, 0, max(bgHeight-fgHeight, 0))

	ws := &whitespace{}
	for _, opt := range opts {
		opt(ws)
	}

	var b strings.Builder
	for i, bgLine := range bgLines {
		if i > 0 {
			b.WriteByte('\n')
		}
		if i < y || i >= y+fgHeight {
			b.WriteString(bgLine)
			continue
		}

		// One width function throughout: mixing two that disagree on emoji
		// shifts everything to the right of fg.
		pos := 0
		if x > 0 {
			left := charmansi.Truncate(bgLine, x, "")
			pos = charmansi.StringWidth(left)
			b.WriteString(left)
			if pos < x {
				b.WriteString(ws.render(x - pos))
				pos = x
			}
		}

		fgLine := fgLines[i-y]
		if fgWidth > bgWidth {
			fgLine = charmansi.Truncate(fgLine, bgWidth, "")
		}
		b.WriteString(fgLine)
		pos += charmansi.StringWidth(fgLine)

		right := charmansi.TruncateLeft(bgLine, pos, "")
		lineWidth := charmansi.StringWidth(bgLine)
		rightWidth := charmansi.StringWidth(right)
		if rightWidth <= lineWidth-pos {
			b.WriteString(ws.render(lineWidth - rightWidth - pos))
		}

		b.WriteString(right)
	}

	return b.String()
}

func clamp(v, lower, upper int) int {
	return min(max(v, lower), upper)
}

// Split a string into lines, additionally returning the size of the widest
// line.
func getLines(s string) ([]string, int) {
	lines := strings.Split(s, "\n")
	widest := 0
	for _, l := range lines {
		w := charmansi.StringWidth(l)
		if widest < w {
			widest = w
		}
	}

	return lines, widest
}
