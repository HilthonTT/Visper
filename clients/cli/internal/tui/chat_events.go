package tui

import (
	"fmt"
	"slices"
	"time"

	tea "charm.land/bubbletea/v2"
	"github.com/hilthontt/visper/clients/cli/internal/strfn"
	"github.com/hilthontt/visper/clients/cli/internal/tui/theme"
)

// roomDeletedDelay and kickedDelay are how long the dialog saying so stays up
// before returning to the start page.
const (
	roomDeletedDelay = 2 * time.Second
	kickedDelay      = 3 * time.Second
)

var sentMoods = []string{
	"nice one~",
	"they'll love that ♡",
	"keep it up!",
	"ooh, spicy",
	"so eloquent ✧",
}

// chatEventUpdate handles room events and the results of background work;
// handled is false for any other message.
func (m model) chatEventUpdate(msg tea.Msg) (_ model, _ tea.Cmd, handled bool) {
	var cmd tea.Cmd
	switch msg := msg.(type) {
	// Connection
	case roomConnectedMsg:
		if msg.session != m.state.chat.session || msg.session.Err() != nil {
			// We left the room while the connection was being established.
			msg.conn.Close()
			return m, nil, true
		}
		m.state.chat.ws = msg.conn
		return m, listenRoom(msg.session, msg.conn, m.state.chat.crypto), true
	case roomConnectFailedMsg:
		if msg.session != m.state.chat.session || msg.session.Err() != nil {
			return m, nil, true // we already left this room
		}
		// Messages only arrive over the WebSocket, so without it the room
		// would just look silent.
		return m.alert(theme.ToneDanger, "Couldn't connect",
			"Live updates for this room are unavailable, so new messages won't show up. Press ctrl+b to leave and try again."), nil, true
	case roomListeningMsg:
		if msg.session != m.state.chat.session {
			return m, nil, true // listener of a room we already left
		}
		m.state.chat.events = msg.events
		return m, waitForRoomEvent(msg.events), true
	case roomDisconnectedMsg:
		return m.alert(theme.ToneDanger, "Disconnected", "Lost the connection to this room. Press ctrl+b to leave."), nil, true
	case roomErrorMsg:
		m, cmd = m.roomErrorUpdate(msg)

	// Keys
	case cryptoSyncedMsg:
		m, cmd = m.cryptoSyncedUpdate(msg)
	case rekeyAppliedMsg:
		m, cmd = m.rekeyAppliedUpdate()
	case rekeyExcludedMsg:
		m, cmd = m.rekeyExcludedUpdate()
	case rekeyRejectedMsg:
		m, cmd = m.toast(theme.ToneDanger, "Ignored a new room key that wasn't signed by the room's owner.")
		cmd = tea.Batch(cmd, m.waitForRoomEvent())
	case keyRotatedMsg:
		m, cmd = m.keyRotatedUpdate(msg)
	case keyChangedMsg:
		m, cmd = m.keyChangedUpdate(msg)

	// Messages
	case messageReceivedMsg:
		m, cmd = m.messageReceivedUpdate(msg)
	case messageUpdatedMsg:
		for i := range m.state.chat.messages {
			if message := &m.state.chat.messages[i]; message.ID == msg.messageID {
				// Only the message's (verified) author can have signed the edit.
				opened := decryptContent(m.state.chat.crypto, msg.content, msg.encrypted,
					sealedAs{edit: true, from: message.UserID, messageID: message.ID, at: msg.at})
				message.Content, message.FileHash = opened.text, opened.fileHash
				break
			}
		}
		m = m.refreshMessages()
		cmd = m.waitForRoomEvent()
	case messageDeletedMsg:
		m = m.removeMessage(msg.messageID).refreshMessages()
		cmd = m.waitForRoomEvent()

	// Members
	case memberJoinedMsg:
		m, cmd = m.memberJoinedUpdate(msg)
	case memberLeftMsg:
		name := msg.username
		if name == "" {
			name = m.state.chat.members.name(msg.userID)
		}
		m.state.chat.members.remove(msg.userID)
		if name != "" {
			m.state.chat.companion.mood = "bye bye~"
			m, cmd = m.toast(theme.ToneInfo, name+" left")
		}
		var rotateCmd tea.Cmd
		m, rotateCmd = m.memberDeparted(msg.userID)
		cmd = tea.Batch(cmd, rotateCmd, m.waitForRoomEvent())
	case memberListMsg:
		s := &m.state.chat.members
		s.list = msg.members
		s.resetFilter()
		// Keep an active member search applied to the new list.
		if q := s.search.Value(); s.searching && q != "" {
			cmd = m.searchMembers(q)
		}
		cmd = tea.Batch(cmd, m.waitForRoomEvent())
	case memberSearchResultMsg:
		s := &m.state.chat.members
		if !s.searching || msg.query != s.search.Value() {
			// Superseded by later typing, or the search was closed meanwhile;
			// applying it would leave the list filtered by an old query.
			return m, nil, true
		}
		if msg.query == "" {
			s.resetFilter()
		} else {
			s.applySearchResult(msg.ids)
		}
		s.cursor = 0
	case kickedMsg:
		m, cmd = m.kickedUpdate(msg)

	// Room
	case roomUpdatedMsg:
		changed := m.state.chat.roomCode != "" && m.state.chat.roomCode != msg.joinCode
		m.state.chat.roomCode = msg.joinCode
		m = m.withJoinCodeInQRURL(msg.joinCode)
		m.rememberRoom()
		if changed {
			m, cmd = m.toast(theme.ToneSuccess, "New join code: "+msg.joinCode+". Press ctrl+p for the new invite.")
		}
		cmd = tea.Batch(cmd, m.waitForRoomEvent())
	case roomDeletedMsg:
		m.forgetCurrentRoom()
		m = m.alert(theme.ToneDanger, "Room deleted", "The owner deleted this room. Taking you back to the start…")
		cmd = m.closeRoomAfter(roomDeletedDelay)
	case expiryTickMsg:
		m, cmd = m.expiryTickUpdate(msg)
	case roomExpiredMsg:
		m, cmd = m.roomExpiredUpdate(msg)
	case roomClosedMsg:
		m, cmd = m.closeRoom(msg.session)

	// Background work
	case requestFailedMsg:
		m, cmd = m.toast(theme.ToneDanger, fmt.Sprintf("Couldn't %s: %v", msg.action, msg.err))
	case aiRewriteResultMsg:
		if msg.session != m.state.chat.session {
			return m, nil, true // started in a room we already left
		}
		m.state.chat.aiEnhancing = false
		if msg.err != nil {
			m, cmd = m.toast(theme.ToneDanger, "AI rewrite failed. Your draft is unchanged.")
			break
		}
		if m.state.chat.messageInput.Value() != msg.draft {
			// Sent or edited in the meantime: leave what is there now alone.
			m, cmd = m.toast(theme.ToneInfo, "AI rewrite dropped: the draft changed.")
			break
		}
		m.state.chat.messageInput.SetValue(strfn.CleanLine(msg.rewritten))
		m.state.chat.messageInput.CursorEnd()
		m.state.chat.companion.mood = "fancy words ✧"
	case imageFileSelectedMsg:
		m, cmd = m.uploadImage(msg.path)
	case uploadResultMsg:
		m, cmd = m.uploadResultUpdate(msg)
	case imageFetchedMsg:
		m = m.imageFetchedUpdate(msg)
	case roomFilesLoadedMsg:
		m, cmd = m.roomFilesLoadedUpdate(msg)
	case roomFileDeletedMsg:
		m, cmd = m.roomFileDeletedUpdate(msg)

	default:
		return m.socialEventUpdate(msg)
	}
	return m, cmd, true
}

func (m model) roomErrorUpdate(msg roomErrorMsg) (model, tea.Cmd) {
	switch msg.code {
	case "AUTH_FAILED", "JOIN_FAILED":
		return m.alert(theme.ToneDanger, "Connection error", msg.message), nil
	case "RATE_LIMITED":
		m, cmd := m.toast(theme.ToneWarning, "Slow down a little: you're sending too fast")
		return m, tea.Batch(cmd, m.waitForRoomEvent())
	}
	return m, m.waitForRoomEvent()
}

func (m model) messageReceivedUpdate(msg messageReceivedMsg) (model, tea.Cmd) {
	c := &m.state.chat
	// The server replays history while live messages are already flowing, so
	// a message can arrive twice, and newer ones before older history.
	for _, existing := range c.messages {
		if existing.ID == msg.message.ID {
			return m, m.waitForRoomEvent()
		}
	}
	atBottom := c.viewport.AtBottom()
	i := len(c.messages)
	for i > 0 && c.messages[i-1].CreatedAt.After(msg.message.CreatedAt) {
		i--
	}
	c.messages = slices.Insert(c.messages, i, msg.message)
	if c.edit.selected >= i {
		c.edit.selected++ // keep the selection on the same message
	}
	// A message ends its author's "typing…".
	delete(c.social.typing, msg.message.UserID)

	m, fetchCmd := m.fetchImageFor(msg.message.ID, msg.message.Content, msg.message.FileHash)

	own := m.isCurrentUser(msg.message.UserID)
	if own {
		m.state.chat.companion.mood = sentMoods[len(m.state.chat.messages)%len(sentMoods)]
	}

	m = m.refreshMessages()
	// Follow the conversation unless the user scrolled up to read history.
	c = &m.state.chat
	var readCmd tea.Cmd
	if atBottom || own || c.edit.active {
		if !c.edit.active {
			c.viewport.GotoBottom()
		}
		c.unread = 0
		m, readCmd = m.markReadSoon()
	} else {
		c.unread++
	}
	if m.state.chat.social.search.active {
		m = m.findMessages()
	}
	return m, tea.Batch(fetchCmd, readCmd, m.waitForRoomEvent())
}

// removeMessage drops a message, keeping the edit-mode selection on the same
// message.
func (m model) removeMessage(messageID string) model {
	c := &m.state.chat
	for i, message := range c.messages {
		if message.ID != messageID {
			continue
		}
		c.messages = append(c.messages[:i], c.messages[i+1:]...)
		// Indices after i shift down by one.
		switch sel := c.edit.selected; {
		case sel > i:
			c.edit.selected--
		case sel == i:
			c.edit.selected = -1
			if c.edit.active {
				c.edit.selected = min(i, len(c.messages)-1)
				// Nothing is left to select.
				c.edit.active = c.edit.selected >= 0
			}
		}
		if c.social.replyTo == messageID {
			c.social.replyTo = ""
		}
		if c.social.search.active {
			m = m.findMessages()
		}
		break
	}
	return m
}

func (m model) memberJoinedUpdate(msg memberJoinedMsg) (model, tea.Cmd) {
	// Only members can connect, so someone who departed and is back must be
	// included in rekeys again.
	if rc := m.state.chat.crypto; rc != nil {
		rc.ClearDeparted(msg.member.ID)
	}
	if !m.state.chat.members.add(msg.member) || m.isCurrentUser(msg.member.ID) {
		return m, m.waitForRoomEvent()
	}
	m.state.chat.companion.mood = "a new friend!"
	m, cmd := m.toast(theme.ToneSuccess, msg.member.Username+" joined")
	return m, tea.Batch(cmd, m.waitForRoomEvent())
}

func (m model) kickedUpdate(msg kickedMsg) (model, tea.Cmd) {
	if m.isCurrentUser(msg.userID) {
		m.forgetCurrentRoom()
		content := "The room owner removed you."
		if msg.reason != "" {
			content += "\nReason: " + msg.reason
		}
		return m.alert(theme.ToneDanger, "You were kicked", content), m.closeRoomAfter(kickedDelay)
	}

	name := m.state.chat.members.name(msg.userID)
	m.state.chat.members.remove(msg.userID)
	m, rotateCmd := m.memberDeparted(msg.userID)
	if name == "" {
		return m, tea.Batch(rotateCmd, m.waitForRoomEvent())
	}
	m, cmd := m.toast(theme.ToneWarning, name+" was kicked")
	return m, tea.Batch(cmd, rotateCmd, m.waitForRoomEvent())
}

func (m model) uploadResultUpdate(msg uploadResultMsg) (model, tea.Cmd) {
	if msg.session != m.state.chat.session {
		return m, nil // started in a room we already left
	}
	m.state.chat.uploading = false
	if msg.err != nil {
		return m.toast(theme.ToneDanger, fmt.Sprintf("Upload failed: %v", msg.err))
	}
	if m.state.chat.room == nil {
		return m, nil
	}
	m.state.chat.companion.mood = "cute pic!"
	return m, m.sendContent("send image message", msg.fileURL, "", msg.fileHash)
}
