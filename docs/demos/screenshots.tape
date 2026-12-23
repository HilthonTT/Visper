# The TUI's still images, docs/assets/screenshots/tui-*.png. A scripted friend
# (examples/demo-bot) owns the room. Rendered by docs/demos/record.sh.
Output docs/demos/.work/screenshots.gif

Set Shell bash
Set FontSize 24
Set Width 1920
Set Height 1140
Set Padding 24
Set Theme "Catppuccin Mocha"
Set TypingSpeed 45ms
Set Framerate 24

Hide
Type "clear && visper" Enter
Sleep 4s
Show
Screenshot docs/assets/screenshots/tui-new-room.png
Sleep 500ms

Type "m"
Sleep 1.5s
Screenshot docs/assets/screenshots/tui-menu.png
Sleep 500ms
Escape
Sleep 500ms

Type "f"
Sleep 1.5s
Screenshot docs/assets/screenshots/tui-faq.png
Sleep 500ms

Type "s"
Sleep 2.5s
Screenshot docs/assets/screenshots/tui-settings.png
Sleep 500ms

Type "?"
Sleep 1.5s
Screenshot docs/assets/screenshots/tui-help.png
Sleep 500ms
Escape
Sleep 500ms

Type "j"
Sleep 800ms
Type "{{JOIN_CODE}}"
Sleep 600ms
Enter
Sleep 5s
Type "is this room really private?"
Enter
Sleep 4s
Type "and what happens to the chat history?"
Enter
Sleep 5s
Screenshot docs/assets/screenshots/tui-chat.png
Sleep 500ms

# The invite: the code and its QR code.
Ctrl+P
Sleep 2.5s
Screenshot docs/assets/screenshots/tui-invite.png
Sleep 1s
