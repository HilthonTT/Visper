package tui

import (
	"errors"
	"log"
	"net/http"
	"slices"
	"strings"
	"time"

	"charm.land/bubbles/v2/key"
	"charm.land/bubbles/v2/textinput"
	tea "charm.land/bubbletea/v2"
	"charm.land/lipgloss/v2"
	"github.com/hilthontt/visper/clients/cli/internal/settings"
	"github.com/hilthontt/visper/clients/cli/internal/strfn"
	apisdk "github.com/hilthontt/visper/sdk/go"
)

const joinRoomMaxWidth = 52

type joinRoomState struct {
	input   textinput.Model
	error   string
	joining bool
	// rooms are the remembered rooms to reopen (see identity.go); cursor
	// is the highlighted one, or -1 for the invite code field.
	rooms  []settings.StoredRoom
	cursor int
}

// maxListedRooms is how many remembered rooms the join page shows.
const maxListedRooms = 5

type joinRoomFailedMsg struct {
	err error
}

func (m model) gotoJoinRoom() (model, tea.Cmd) {
	m = m.switchPage(joinRoomPage)

	input := m.newTextInput("invite code")
	input.CharLimit = 96
	input.SetWidth(max(min(m.widthContainer-4, joinRoomMaxWidth)-6, 10))
	styles := input.Styles()
	styles.Focused.Text = styles.Focused.Text.Bold(true)
	styles.Blurred.Text = styles.Blurred.Text.Bold(true)
	input.SetStyles(styles)
	input.Focus()

	rooms := m.rememberedRooms()
	if len(rooms) > maxListedRooms {
		rooms = rooms[:maxListedRooms]
	}
	m.state.joinRoom = joinRoomState{input: input, rooms: rooms, cursor: -1}
	if len(rooms) > 0 {
		m = m.setFooterHints(keyHint{"enter", "join"}, keyHint{"↑↓", "your rooms"}, keyHint{"esc", "back"})
	} else {
		m = m.setFooterHints(keyHint{"enter", "join"}, keyHint{"esc", "back"})
	}
	return m, textinput.Blink
}

func (m model) joinRoomUpdate(msg tea.Msg) (model, tea.Cmd) {
	s := &m.state.joinRoom

	switch msg := msg.(type) {
	case tea.KeyPressMsg:
		if s.joining {
			return m, nil
		}
		switch {
		case msg.String() == "up" && len(s.rooms) > 0:
			s.cursor = max(s.cursor-1, -1)
			return m, nil
		case msg.String() == "down" && len(s.rooms) > 0:
			s.cursor = min(s.cursor+1, len(s.rooms)-1)
			return m, nil
		case key.Matches(msg, keys.Enter) && s.cursor >= 0:
			s.error = ""
			s.joining = true
			reopen := m.reopenRoom(s.rooms[s.cursor])
			anim := m.restartAnim()
			return m, tea.Batch(anim, reopen)
		case key.Matches(msg, keys.Back) && s.cursor >= 0:
			s.cursor = -1
			return m, nil
		case key.Matches(msg, keys.Back):
			// Clear the field first; a second esc goes back.
			if s.input.Value() != "" || s.error != "" {
				s.input.SetValue("")
				s.error = ""
				return m, nil
			}
			return m.gotoNewRoom()
		case key.Matches(msg, keys.Enter):
			return m.joinRoom()
		}
	case joinRoomFailedMsg:
		s.error = joinErrorText(msg.err)
		s.joining = false
		return m, nil
	case roomReopenFailedMsg:
		s.joining = false
		if !msg.gone {
			log.Printf("Failed to reopen room %s: %v", msg.roomID, msg.err)
			s.error = "Couldn't reach the server to reopen that room. Try again in a moment."
			return m, nil
		}
		m.forgetRoom(msg.roomID)
		s.rooms = slices.DeleteFunc(s.rooms, func(r settings.StoredRoom) bool { return r.ID == msg.roomID })
		s.cursor = min(s.cursor, len(s.rooms)-1)
		s.error = "That room is gone: it expired, was deleted, or you were removed. It was forgotten."
		return m, nil
	}

	before := s.input.Value()
	var cmd tea.Cmd
	s.input, cmd = s.input.Update(msg)
	if s.input.Value() != before {
		s.error = ""
		s.cursor = -1 // typing goes back to the invite code
	}
	return m, cmd
}

// joinErrorText explains a failed join: only an answer from the API says
// something about the code.
func joinErrorText(err error) string {
	apiErr, ok := errors.AsType[*apisdk.Error](err)
	switch {
	case !ok:
		return "Couldn't reach the server to join that room. Try again in a moment."
	case apiErr.StatusCode == http.StatusTooManyRequests:
		return "Too many attempts. Wait a moment, then try again."
	case apiErr.StatusCode >= http.StatusInternalServerError:
		return "The server couldn't open that room. Try again in a moment."
	}
	return "No room matches that invite code. It may have expired, or the code changed."
}

func (m model) joinRoom() (model, tea.Cmd) {
	input := strings.TrimSpace(m.state.joinRoom.input.Value())
	if input == "" {
		m.state.joinRoom.error = "Paste an invite code first."
		return m, nil
	}
	code, key, err := apisdk.ParseInviteCode(input)
	switch {
	case errors.Is(err, apisdk.ErrMissingRoomKey):
		m.state.joinRoom.error = "That's only the join code. Ask for the full invite code (ctrl+p in their room): it carries the room's key."
		return m, nil
	case err != nil:
		m.state.joinRoom.error = "That invite code is incomplete or mistyped. Copy it again."
		return m, nil
	}
	m.state.joinRoom.error = ""
	m.state.joinRoom.joining = true

	client, ctx, opts := m.client, m.ctx, m.requestOpts()
	anim := m.restartAnim()
	return m, tea.Batch(anim, func() tea.Msg {
		room, err := client.Room.GetByJoinCode(ctx, apisdk.JoinByCodeParams{JoinCode: code}, opts...)
		if err != nil {
			log.Printf("Failed to join room: %v", err)
			return joinRoomFailedMsg{err: err}
		}
		return roomJoinedMsg{room: room, roomKey: key}
	})
}

func (m model) joinRoomView(height int) string {
	s := m.state.joinRoom
	width := min(m.widthContainer-4, joinRoomMaxWidth)

	title := m.theme.TextAccent().Bold(true).Render("Join a room")
	lead := m.theme.TextBody().Width(width).Render("Paste the invite code someone shared with you. It carries the room's key, which the server never sees.")

	borderColor := m.theme.Brand()
	if s.error != "" {
		borderColor = m.theme.Error()
	}
	field := m.theme.Base().
		Border(lipgloss.RoundedBorder()).
		BorderForeground(borderColor).
		Padding(0, 1).
		Width(width).
		Render(s.input.View())

	var status string
	switch {
	case s.joining:
		status = m.spinner() + " " + m.theme.TextBrand().Render("Joining…")
	case s.error != "":
		status = m.theme.TextError().Width(width).Render("✕ " + s.error)
	default:
		status = m.theme.TextSubtle().Render("press enter to join")
	}

	full := []string{title, "", lead, "", field, status}
	noLead := []string{title, "", field, status}
	if len(s.rooms) == 0 {
		return m.pageContent(height, firstFitting(height, m.pageColumn(width, full...), m.pageColumn(width, noLead...)))
	}

	roomsTitle := m.theme.TextSecondary().Bold(true).Render("Your rooms")
	roomsLead := m.theme.TextSubtle().Width(width).Render("Rooms you're still in. Reopen one without an invite: ↑↓ then enter.")
	rows := make([]string, len(s.rooms))
	for i, r := range s.rooms {
		rows[i] = m.rememberedRoomRow(r, i == s.cursor, width)
	}

	// On short terminals the explanations go first, then all rooms but the
	// ones around the highlighted one.
	layouts := []string{
		m.pageColumn(width, slices.Concat(full, []string{"", roomsTitle, roomsLead}, rows)...),
		m.pageColumn(width, slices.Concat(full, []string{"", roomsTitle}, rows)...),
		m.pageColumn(width, slices.Concat(noLead, []string{"", roomsTitle}, rows)...),
	}
	for n := len(rows) - 1; n > 0; n-- {
		start := min(max(s.cursor-n+1, 0), len(rows)-n)
		layouts = append(layouts, m.pageColumn(width, slices.Concat([]string{field, status}, rows[start:start+n])...))
	}
	return m.pageContent(height, firstFitting(height, layouts...))
}

// rememberedRoomRow is one remembered room: its join code, who owns it and
// when it expires.
func (m model) rememberedRoomRow(r settings.StoredRoom, selected bool, width int) string {
	owner := strfn.CleanLine(r.OwnerName)
	switch {
	case m.isCurrentUser(r.OwnerID):
		owner = "you"
	case owner == "":
		owner = "someone"
	}
	left := "#" + strfn.CleanLine(r.JoinCode)
	if r.JoinCode == "" {
		left = "room " + truncate(r.ID, 8)
	}
	meta := "owner " + owner
	if !r.ExpiresAt.IsZero() {
		meta += " · " + formatDuration(time.Until(r.ExpiresAt)) + " left"
	}
	row := spread(width-2, m.theme.TextAccent().Bold(true).Render(left), m.theme.TextSubtle().Render(truncate(meta, max(width-14, 8))))
	if selected {
		return m.theme.TextSecondary().Bold(true).Render("▌ ") + m.highlightRow(row, width-2)
	}
	return "  " + row
}
