package tui

import (
	"errors"
	"net/http"
	"strings"
	"testing"
	"time"

	tea "charm.land/bubbletea/v2"
	"charm.land/lipgloss/v2"
	"github.com/charmbracelet/x/ansi"
	"github.com/hilthontt/visper/clients/cli/internal/settings"
	"github.com/hilthontt/visper/clients/cli/internal/tui/theme"
	apisdk "github.com/hilthontt/visper/sdk/go"
)

// checkFits fails if a rendered screen is larger than the window.
func checkFits(t *testing.T, name, out string, w, h int) {
	t.Helper()
	if got := lipgloss.Height(out); got > h {
		t.Errorf("%s at %dx%d is %d lines tall", name, w, h, got)
	}
	for line := range strings.SplitSeq(out, "\n") {
		if got := lipgloss.Width(line); got > w {
			t.Errorf("%s at %dx%d has a line %d cells wide: %q", name, w, h, got, ansi.Strip(line))
			return
		}
	}
}

// chatModelAt is a room we own, in a window of the given size.
func chatModelAt(t *testing.T, w, h int) model {
	t.Helper()
	m := newChatModel(t)
	m.state.chat.isRoomOwner = true
	room := *m.state.chat.room
	room.QRCodeURL = "https://visper.example.com/?joinCode=ABC&secureCode=0123456789abcdef0123456789abcdef"
	m.state.chat.room = &room
	tm, _ := m.Update(tea.WindowSizeMsg{Width: w, Height: h})
	return tm.(model)
}

func TestChatOverlaysFitTheWindow(t *testing.T) {
	for _, sz := range [][2]int{{140, 45}, {100, 30}, {80, 24}, {45, 20}, {32, 16}} {
		m := chatModelAt(t, sz[0], sz[1])
		long := strings.Repeat("long-name-", 12) + ".png"

		help := m
		help.state.menu.help = true

		explorer := m.openFileExplorer()
		explorer.state.chat.fileExplorer = fileExplorerState{dir: "/home/" + long, err: "Cannot read " + long}
		for range 40 {
			explorer.state.chat.fileExplorer.entries = append(explorer.state.chat.fileExplorer.entries, fileExplorerEntry{name: long})
		}

		files := m.openDialog(dialogState{kind: dialogRoomFiles})
		for range 40 {
			files.state.chat.files.files = append(files.state.chat.files.files, apisdk.FileResponse{ID: "f", Size: 123456, CreatedAt: time.Now()})
		}

		for name, mm := range map[string]model{
			"empty room": m, "help": help, "QR code": m.openQRCodeDialog(),
			"file explorer": explorer, "room files": files, "leave": m.openLeaveRoomDialog(),
		} {
			checkFits(t, name, mm.render(), sz[0], sz[1])
		}

		// Every overlay says how to close it, however little room it has.
		for name, view := range map[string]string{
			"help": help.helpView(), "file explorer": explorer.fileExplorerView(), "room files": files.roomFilesView(),
		} {
			if plain := ansi.Strip(view); !strings.Contains(plain, "esc") && !strings.Contains(plain, "any key") {
				t.Errorf("%s at %dx%d doesn't say how to close it:\n%s", name, sz[0], sz[1], plain)
			}
		}
	}
}

// A QR code that is wrapped or cut can't be scanned.
func TestQRCodeIsShownWholeOrNotAtAll(t *testing.T) {
	if out := ansi.Strip(chatModelAt(t, 80, 20).openQRCodeDialog().dialogView()); strings.Contains(out, "▀") || !strings.Contains(out, "ABC.") {
		t.Fatalf("small window: want the invite code without a QR code:\n%s", out)
	}
	// Too short for the roomy dialog, but not for the QR code itself.
	if out := ansi.Strip(chatModelAt(t, 122, 34).openQRCodeDialog().dialogView()); !strings.Contains(out, "▀") || !strings.Contains(out, "ABC.") || lipgloss.Height(out) > 34 {
		t.Fatalf("medium window: want the QR code and the invite code within 34 lines:\n%s", out)
	}
	if out := ansi.Strip(chatModelAt(t, 140, 50).openQRCodeDialog().dialogView()); !strings.Contains(out, "▀") || !strings.Contains(out, "ABC.") {
		t.Fatalf("large window: want the QR code and the invite code:\n%s", out)
	}
}

// The text used to be wider than the column: off centre and cut.
func TestEmptyRoomTextIsNotCut(t *testing.T) {
	out := strings.Join(strings.Fields(ansi.Strip(chatModelAt(t, 45, 24).state.chat.viewport.View())), " ")
	for _, want := range []string{"share them only with people you invite.", "before they leave this terminal."} {
		if !strings.Contains(out, want) {
			t.Errorf("%q missing from %q", want, out)
		}
	}
}

// On short windows the parts that matter must survive.
func TestPagesKeepTheirControlsOnShortWindows(t *testing.T) {
	m := sized(t, 45, 18)
	m, _ = m.gotoNewRoom()
	m.state.newRoom.error = "Couldn't create the room. Is the server running? Press enter to try again."
	if out := strings.Join(strings.Fields(ansi.Strip(m.render())), " "); !strings.Contains(out, "Create room") || !strings.Contains(out, "enter to try again.") {
		t.Errorf("new room:\n%s", out)
	}

	m, _ = m.gotoJoinRoom()
	for _, code := range []string{"AAA111", "BBB222", "CCC333", "DDD444", "EEE555"} {
		m.state.joinRoom.rooms = append(m.state.joinRoom.rooms, settings.StoredRoom{ID: code, JoinCode: code})
	}
	m.state.joinRoom.error = strings.Repeat("something went wrong ", 5)
	for i, r := range m.state.joinRoom.rooms {
		m.state.joinRoom.cursor = i
		if out := ansi.Strip(m.render()); !strings.Contains(out, "▌ #"+r.JoinCode) {
			t.Errorf("highlighted room %s is not visible:\n%s", r.JoinCode, out)
		}
	}

	m, _ = m.gotoSettings()
	if out := ansi.Strip(m.render()); !strings.Contains(out, "c copy") {
		t.Errorf("settings:\n%s", out)
	}
}

func TestKeyHintsKeepTheWayOut(t *testing.T) {
	m := sized(t, 120, 40)
	hints := []keyHint{{"a", "first"}, {"b", "second"}, {"esc", "close"}}
	if got := ansi.Strip(m.keyHints(hints, 20)); got != "a first · esc close" {
		t.Errorf("width 20: %q", got)
	}
	if got := ansi.Strip(m.keyHints(hints, 10)); got != "esc close" {
		t.Errorf("width 10: %q", got)
	}
	if got := ansi.Strip(m.keyHints(hints, 0)); got != "a first · b second · esc close" {
		t.Errorf("unlimited: %q", got)
	}
}

func TestLongToastsWrap(t *testing.T) {
	m := sized(t, 60, 24)
	m, _ = m.toast(theme.ToneSuccess, "Invite code copied. It unlocks the room: share it only with people you invite.")
	out := m.toastView(40)
	if lipgloss.Width(out) > 40 {
		t.Errorf("toast is %d cells wide", lipgloss.Width(out))
	}
	if !strings.Contains(ansi.Strip(out), "invite.") {
		t.Errorf("toast is cut:\n%s", ansi.Strip(out))
	}
}

// The counter used to include the encryption envelope: "113/2895" for an
// empty draft.
func TestEmptyDraftHasLengthZero(t *testing.T) {
	m := newChatModel(t)
	if n, _ := m.messageLength(); n != 0 {
		t.Fatalf("empty draft is %d long", n)
	}
	m.state.chat.messageInput.SetValue("hello")
	if n, limit := m.messageLength(); n != 5 || limit <= 0 {
		t.Fatalf("length = %d/%d, want 5", n, limit)
	}
}

// Read receipts and reactions add lines under the last message; that used to
// leave the list scrolled up, so new messages counted as unread.
func TestListStaysAtTheEndWhenAMessageGrows(t *testing.T) {
	m := chatModelAt(t, 100, 24)
	m.state.chat.members.list = []apisdk.UserResponse{{ID: "u2", Username: "bob"}}
	for i := range 30 {
		m, _ = m.chatUpdate(messageReceivedMsg{message: apisdk.MessageResponse{
			ID: string(rune('A' + i)), UserID: "u" + string(rune('A'+i)), Username: "x", Content: "hi", CreatedAt: time.Now().Add(time.Duration(i) * time.Second),
		}})
	}
	last := string(rune('A' + 29))
	atEnd := func(after string) {
		t.Helper()
		if !m.state.chat.viewport.AtBottom() {
			t.Fatalf("not at the end after %s", after)
		}
	}
	atEnd("receiving messages")
	m, _ = m.chatUpdate(readUpdateMsg{userID: "u2", messageID: last})
	atEnd("a read receipt")
	m, _ = m.chatUpdate(messageReactionsMsg{messageID: last, reactions: []apisdk.Reaction{{UserID: "u2", Emoji: "👍"}}})
	atEnd("a reaction")
	tm, _ := m.Update(tea.WindowSizeMsg{Width: 100, Height: 18})
	m = tm.(model)
	atEnd("a smaller window")

	// Someone reading the history is left where they are.
	m.state.chat.viewport.SetYOffset(3)
	m, _ = m.chatUpdate(readUpdateMsg{userID: "u2", messageID: "A"})
	if got := m.state.chat.viewport.YOffset(); got != 3 {
		t.Fatalf("scrolled from 3 to %d while reading the history", got)
	}
}

// A room that was joined but can't be opened used to leave the join page
// "joining" for good, ignoring every key.
func TestJoinPageWorksAfterARoomThatCannotBeOpened(t *testing.T) {
	m := sized(t, 100, 30)
	m, _ = m.gotoJoinRoom()
	m.state.joinRoom.joining = true
	tm, _ := m.Update(roomJoinedMsg{room: &apisdk.RoomResponse{ID: "r", JoinCode: "ABC"}, roomKey: "not a key"})
	m = tm.(model)
	if m.page != joinRoomPage || m.state.joinRoom.joining {
		t.Fatalf("page %d, joining %v", m.page, m.state.joinRoom.joining)
	}
}

// An error of an earlier page used to stay set in the chat, where it isn't
// shown and swallowed the first esc.
func TestPageErrorsDoNotFollowIntoTheChat(t *testing.T) {
	m := sized(t, 100, 30)
	m, _ = m.gotoNewRoom()
	m.error = &visibleError{message: "boom"}
	m, _ = m.enterChat(&apisdk.RoomResponse{ID: "r", JoinCode: "ABC"}, testRoomKey(t))
	t.Cleanup(func() { m.clearChat() })
	if m.error != nil {
		t.Fatal("the error is still set in the chat")
	}
	tm, _ := m.Update(visibleError{message: "late failure"})
	if mm := tm.(model); mm.error != nil || !strings.Contains(mm.state.toast.text, "late failure") {
		t.Fatalf("error = %v, toast = %q; want a toast", mm.error, mm.state.toast.text)
	}
}

func TestJoinErrorsNameTheirCause(t *testing.T) {
	for _, tt := range []struct {
		err  error
		want string
	}{
		{errors.New("connection refused"), "reach the server"},
		{&apisdk.Error{StatusCode: http.StatusNotFound}, "No room matches"},
		{&apisdk.Error{StatusCode: http.StatusTooManyRequests}, "Too many attempts"},
		{&apisdk.Error{StatusCode: http.StatusInternalServerError}, "server couldn't"},
	} {
		if got := joinErrorText(tt.err); !strings.Contains(got, tt.want) {
			t.Errorf("joinErrorText(%T) = %q, want %q", tt.err, got, tt.want)
		}
	}
}
