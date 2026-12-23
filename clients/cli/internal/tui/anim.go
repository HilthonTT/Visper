package tui

import (
	"strings"
	"time"

	tea "charm.land/bubbletea/v2"
)

// animState drives every animation in the UI: the blinking logo cursor and
// the spinners. One ticker serves them all; it runs fast only while something
// is actually spinning, so an idle client doesn't redraw several times a second.
type animState struct {
	cursorVisible bool
	frame         int
	// gen identifies the live tick chain. Restarting the ticker (to spin
	// right away) bumps it, so the chain it replaces stops at its next tick
	// instead of running alongside it forever.
	gen int
}

type animTickMsg struct{ gen int }

const (
	animFastInterval = 90 * time.Millisecond
	animIdleInterval = 600 * time.Millisecond
	blinkPeriod      = 600 * time.Millisecond
)

var spinnerFrames = []string{"⠋", "⠙", "⠹", "⠸", "⠼", "⠴", "⠦", "⠧", "⠇", "⠏"}

// wordmarkLines spells "visper" in half-block letters.
var wordmarkLines = []string{
	"█ █ █ █▀▀ █▀█ █▀▀ █▀█",
	"▀▄▀ █ ▄▄█ █▀▀ ██▄ █▀▄",
}

// animTick schedules the next frame of tick chain gen.
func animTick(gen int, d time.Duration) tea.Cmd {
	return tea.Tick(d, func(time.Time) tea.Msg { return animTickMsg{gen: gen} })
}

// restartAnim replaces the running tick chain with a fast one. Call it when
// starting something that shows a spinner, so it spins right away.
func (m *model) restartAnim() tea.Cmd {
	m.state.anim.gen++
	return animTick(m.state.anim.gen, animFastInterval)
}

// animating reports whether a spinner is on screen.
func (m model) animating() bool {
	switch {
	case m.page == splashPage && m.error == nil:
		return true
	case m.page == newRoomPage && m.state.newRoom.creating,
		m.page == joinRoomPage && m.state.joinRoom.joining:
		// Only on their own page: a result that arrives on another one doesn't
		// reach it, which would leave the fast ticker running.
		return true
	case m.state.chat.aiEnhancing, m.state.chat.uploading:
		return true
	}
	return false
}

func (m model) animUpdate(msg animTickMsg) (model, tea.Cmd) {
	if msg.gen != m.state.anim.gen {
		return m, nil // a replaced chain
	}
	m.state.anim.frame++
	m.state.anim.cursorVisible = time.Now().UnixMilli()/blinkPeriod.Milliseconds()%2 == 0
	if m.animating() {
		return m, animTick(m.state.anim.gen, animFastInterval)
	}
	return m, animTick(m.state.anim.gen, animIdleInterval)
}

// spinner returns the current spinner glyph in the brand colour.
func (m model) spinner() string {
	f := spinnerFrames[m.state.anim.frame%len(spinnerFrames)]
	return m.theme.TextBrand().Bold(true).Render(f)
}

func (m model) cursorView() string {
	if m.state.anim.cursorVisible {
		return m.theme.Base().Background(m.theme.Secondary()).Render(" ")
	}
	return m.theme.Base().Render(" ")
}

// logoView is the compact, single-line logo: the name and a blinking cursor.
func (m model) logoView() string {
	return m.theme.Gradient("visper", true) + m.cursorView()
}

// wordmarkView is the large two-line logo used on the splash screen.
func (m model) wordmarkView() string {
	return m.theme.Gradient(strings.Join(wordmarkLines, "\n"), false)
}
