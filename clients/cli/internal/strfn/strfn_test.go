package strfn

import (
	"strings"
	"testing"

	charmansi "github.com/charmbracelet/x/ansi"
)

func TestFormatFileSize(t *testing.T) {
	tests := []struct {
		in   int64
		want string
	}{
		{0, "0B"},
		{-5, "0B"},
		{1, "1.00 B"},
		{512, "512.00 B"},
		{999, "999.00 B"},
		{1000, "1.00 kB"},
		{1536, "1.54 kB"},
		{2_500_000, "2.50 MB"},
		{7_429_000_000, "7.43 GB"},
		{1 << 62, "4.61 EB"},
	}
	for _, tt := range tests {
		if got := FormatFileSize(tt.in); got != tt.want {
			t.Errorf("FormatFileSize(%d) = %q, want %q", tt.in, got, tt.want)
		}
	}
}

func TestPlaceOverlay(t *testing.T) {
	bg := strings.Join([]string{
		"..........",
		"..........",
		"..........",
	}, "\n")

	tests := []struct {
		name string
		x, y int
		fg   string
		want string
	}{
		{
			name: "middle",
			x:    2, y: 1, fg: "ab\ncd",
			want: "..........\n..ab......\n..cd......",
		},
		{
			name: "clamped to bottom right",
			x:    20, y: 20, fg: "xy",
			want: "..........\n..........\n........xy",
		},
		{
			name: "taller fg keeps its top",
			x:    2, y: 0, fg: "1\n2\n3\n4\n5",
			want: "..1.......\n..2.......\n..3.......",
		},
		{
			name: "wider fg is cut to bg",
			x:    3, y: 1, fg: strings.Repeat("#", 14),
			want: "..........\n##########\n..........",
		},
		{
			name: "fg larger than bg",
			x:    0, y: 0, fg: strings.Repeat("#", 12) + "\n#\n#\n#",
			want: strings.Repeat("#", 12) + "\n#\n#\n#",
		},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			got := charmansi.Strip(PlaceOverlay(tt.x, tt.y, tt.fg, bg))
			if got != tt.want {
				t.Fatalf("got\n%s\nwant\n%s", got, tt.want)
			}
		})
	}
}

func TestWhitespaceRenderWidth(t *testing.T) {
	tests := []struct {
		chars string
		width int
	}{
		{"", 5},
		{" ", 3},
		{"ab", 7},
		{"世", 4}, // double-width rune
		{"a世", 5},
	}
	for _, tt := range tests {
		w := whitespace{chars: tt.chars}
		got := charmansi.StringWidth(charmansi.Strip(w.render(tt.width)))
		if got != tt.width {
			t.Errorf("render(%q, %d) has width %d", tt.chars, tt.width, got)
		}
	}
}

func TestCleanText(t *testing.T) {
	tests := []struct{ in, text, line string }{
		{"hello", "hello", "hello"},
		{"a\nb\tc", "a\nb\tc", "a b c"},
		{"\x1b[2J\x1b]52;c;aGk=\x07hi", "[2J]52;c;aGk=hi", "[2J]52;c;aGk=hi"},
		{"x\u009b31my\r\x7f", "x31my", "x31my"},
		{"bad\x9bbyte", "bad�byte", "bad�byte"},
		{"émoji 👍", "émoji 👍", "émoji 👍"},
	}
	for _, tt := range tests {
		if got := CleanText(tt.in); got != tt.text {
			t.Errorf("CleanText(%q) = %q, want %q", tt.in, got, tt.text)
		}
		if got := CleanLine(tt.in); got != tt.line {
			t.Errorf("CleanLine(%q) = %q, want %q", tt.in, got, tt.line)
		}
	}
}
