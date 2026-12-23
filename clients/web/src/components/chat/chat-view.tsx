import {
	useCallback,
	useEffect,
	useLayoutEffect,
	useMemo,
	useRef,
	useState,
} from "react";
import styled from "styled-components";
import { useShell } from "@/contexts/shell-context";
import { useRoomChat } from "@/hooks/use-room-chat";
import {
	type ChatMessage,
	memberName,
	searchMessages,
	seenByMessage,
	typingLabel,
	typingNames,
} from "@/lib/chat-state";
import { isEncryptedImageUrl, isPlainImageUrl } from "@/lib/room-crypto";
import { ImageIcon } from "../icons";
import { Button } from "../pages/page-styles";
import { MONO } from "../styles/fonts";
import { FilesPanel } from "./files-panel";
import { InvitePanel } from "./invite-panel";
import type { ChatSession } from "./join-form";
import { KeysPanel } from "./keys-panel";
import { MessageItem } from "./message-item";

type Mode =
	| { kind: "new" }
	| { kind: "reply"; message: ChatMessage }
	| { kind: "edit"; message: ChatMessage };

type Panel =
	| { kind: "invite" }
	| { kind: "files" }
	/** The member whose key fingerprint is shown; null for only ours. */
	| { kind: "keys"; memberId: string | null };

// Leaves room for the signed, encrypted envelope under the API's 4000.
const MAX_MESSAGE_LENGTH = 2500;

export const ChatView = ({
	session,
	active,
	onLeft,
}: {
	session: ChatSession;
	active: boolean;
	onLeft: () => void;
}) => {
	const chat = useRoomChat(session.room, session.key, active, {
		restored: session.crypto,
		remember: session.remember,
	});
	const { state, connection } = chat;
	const { setMood } = useShell();

	const [draft, setDraft] = useState("");
	const [mode, setMode] = useState<Mode>({ kind: "new" });
	const [query, setQuery] = useState("");
	const [searching, setSearching] = useState(false);
	const [showMembers, setShowMembers] = useState(false);
	// One panel at a time, so the messages keep their room. A room you just
	// created is empty: start with what to share.
	const [panel, setPanel] = useState<Panel | null>(
		session.created ? { kind: "invite" } : null,
	);
	const closePanel = () => setPanel(null);
	const togglePanel = (next: Panel) =>
		setPanel((p) => (p?.kind === next.kind ? null : next));
	const keysFor = panel?.kind === "keys" ? panel.memberId : undefined;
	const [error, setError] = useState("");
	const [busy, setBusy] = useState(false);
	const [now, setNow] = useState(() => Date.now());

	const list = useRef<HTMLDivElement>(null);
	const listContent = useRef<HTMLDivElement>(null);
	const input = useRef<HTMLTextAreaElement>(null);
	const file = useRef<HTMLInputElement>(null);
	const stick = useRef(true);
	const listHeight = useRef(0);
	// The draft set aside while a message is being edited.
	const stash = useRef("");
	// For callbacks that must stay the same between renders: a new one would
	// re-render every message.
	const composer = useRef({ draft, mode });
	useLayoutEffect(() => {
		composer.current = { draft, mode };
	}, [draft, mode]);

	// Re-render the typing line as entries expire.
	useEffect(() => {
		const id = window.setInterval(() => setNow(Date.now()), 1000);
		return () => window.clearInterval(id);
	}, []);

	const visible = useMemo(
		() => searchMessages(state.messages, searching ? query : ""),
		[state.messages, query, searching],
	);
	const byId = useMemo(
		() => new Map(state.messages.map((m) => [m.id, m])),
		[state.messages],
	);
	const seen = useMemo(() => seenByMessage(state), [state]);
	const typing = typingLabel(typingNames(state, now));
	const onlineSet = new Set(state.online);

	// Keep the newest message in view unless the user scrolled up.
	useLayoutEffect(() => {
		const el = list.current;
		if (el && stick.current && visible.length > 0) {
			el.scrollTop = el.scrollHeight;
		}
	}, [visible]);

	// The same when the list or something in it changes size: a panel opens,
	// the window shrinks, an image loads.
	const closed = Boolean(state.closed);
	useEffect(() => {
		const el = list.current;
		if (closed || !el || !listContent.current) {
			return;
		}
		const observer = new ResizeObserver(() => {
			listHeight.current = el.clientHeight;
			if (stick.current) {
				el.scrollTop = el.scrollHeight;
			}
		});
		observer.observe(el);
		observer.observe(listContent.current);
		return () => observer.disconnect();
	}, [closed]);

	const fail = useCallback((e: unknown) => {
		setError(e instanceof Error ? e.message : "Something went wrong.");
	}, []);

	const submit = async () => {
		const text = draft.trim();
		if (!text || busy) {
			return;
		}
		const sent = mode;
		setBusy(true);
		setError("");
		// Clear the composer now, so what is typed while this is sent is kept.
		setDraft(sent.kind === "edit" ? stash.current : "");
		stash.current = "";
		setMode({ kind: "new" });
		try {
			if (sent.kind === "edit") {
				await chat.edit(sent.message.id, text);
			} else {
				stick.current = true;
				await chat.send(
					text,
					sent.kind === "reply" ? sent.message.id : undefined,
				);
				setMood("cute message ♡");
			}
		} catch (e) {
			fail(e);
			// Put the text back, along with anything typed since.
			const since = composer.current;
			if (since.mode.kind === "edit") {
				stash.current = joinDrafts(text, stash.current);
			} else if (sent.kind === "edit") {
				stash.current = since.draft;
				setDraft(text);
				setMode(sent);
			} else {
				setDraft(joinDrafts(text, since.draft));
				if (since.mode.kind === "new") {
					setMode(sent);
				}
			}
		} finally {
			setBusy(false);
			input.current?.focus();
		}
	};

	const onReply = useCallback((message: ChatMessage) => {
		if (composer.current.mode.kind === "edit") {
			setDraft(stash.current); // not the text of the message being edited
			stash.current = "";
		}
		setMode({ kind: "reply", message });
		input.current?.focus();
	}, []);

	const onEdit = useCallback((message: ChatMessage) => {
		if (composer.current.mode.kind !== "edit") {
			stash.current = composer.current.draft;
		}
		setMode({ kind: "edit", message });
		setDraft(message.content);
		input.current?.focus();
	}, []);

	const onDelete = useCallback(
		(message: ChatMessage) => {
			if (window.confirm("Delete this message for everyone?")) {
				chat.remove(message.id).catch(fail);
			}
		},
		[chat.remove, fail],
	);

	const onReact = useCallback(
		(message: ChatMessage, emoji: string) => {
			chat.react(message, emoji).catch(fail);
		},
		[chat.react, fail],
	);

	const onJumpTo = useCallback((id: string) => {
		setSearching(false);
		stick.current = false;
		requestAnimationFrame(() => {
			const el = document.getElementById(`msg-${id}`);
			el?.scrollIntoView({ block: "center", behavior: "smooth" });
			el?.classList.add("highlight");
			window.setTimeout(() => el?.classList.remove("highlight"), 1500);
		});
	}, []);

	const cancelMode = () => {
		if (mode.kind === "edit") {
			setDraft(stash.current);
			stash.current = "";
		}
		setMode({ kind: "new" });
	};

	const onKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
		if (e.nativeEvent.isComposing) {
			return; // enter and esc belong to the input method (Japanese, Chinese…)
		}
		if (e.key === "Enter" && !e.shiftKey) {
			e.preventDefault();
			submit();
		} else if (e.key === "Escape") {
			cancelMode();
		} else if (e.key === "ArrowUp" && !draft) {
			const last = [...state.messages]
				.reverse()
				.find(
					(m) =>
						m.userId === state.me &&
						!m.failed &&
						!isEncryptedImageUrl(m.content) &&
						!isPlainImageUrl(m.content),
				);
			if (last) {
				e.preventDefault();
				onEdit(last);
			}
		}
	};

	const pickImage = async (f: File | undefined) => {
		if (!f) {
			return;
		}
		setBusy(true);
		setError("");
		try {
			await chat.uploadImage(f);
			stick.current = true;
			setMood("cute pic!");
		} catch (e) {
			fail(e);
		} finally {
			setBusy(false);
			if (file.current) {
				file.current.value = "";
			}
		}
	};

	const leave = async () => {
		if (!window.confirm("Leave this room?")) {
			return;
		}
		try {
			await chat.leave();
		} catch (e) {
			fail(e);
			return;
		}
		onLeft();
	};

	const isOwner = state.ownerId === state.me;

	const deleteRoom = async () => {
		if (
			!window.confirm(
				"Delete this room for everyone? Its messages and files are gone for good.",
			)
		) {
			return;
		}
		try {
			await chat.deleteRoom();
		} catch (e) {
			fail(e);
			return;
		}
		onLeft();
	};

	const newJoinCode = async () => {
		if (
			!window.confirm(
				"Make a new join code? The current code stops letting people join. Members stay, and the room key stays the same.",
			)
		) {
			return;
		}
		setError("");
		try {
			await chat.newJoinCode();
			setPanel({ kind: "invite" });
		} catch (e) {
			fail(e);
		}
	};

	const kick = async (member: { id: string; username: string }) => {
		if (
			!window.confirm(
				`Remove ${member.username} from the room? The room key is rotated so they can't read what comes next.`,
			)
		) {
			return;
		}
		setError("");
		try {
			await chat.kick(member.id);
			if (keysFor === member.id) {
				closePanel();
			}
		} catch (e) {
			fail(e);
		}
	};

	if (state.closed) {
		return (
			<Closed>
				<p>{state.closed}</p>
				<Button type="button" onClick={onLeft}>
					Back to rooms
				</Button>
			</Closed>
		);
	}

	return (
		<Layout>
			<Bar>
				<RoomCode title="join code">#{state.joinCode}</RoomCode>
				<Conn $state={connection}>
					{connection === "open"
						? `${state.online.length} online`
						: connection === "reconnecting"
							? "Reconnecting…"
							: "Connecting…"}
				</Conn>
				<BarSpacer />
				{searching ? (
					<Search
						autoFocus
						type="text"
						aria-label="search messages"
						placeholder="Search…"
						value={query}
						onChange={(e) => setQuery(e.target.value)}
						onKeyDown={(e) => {
							if (e.key === "Escape") {
								setQuery("");
								setSearching(false);
							}
						}}
					/>
				) : null}
				<BarButton
					type="button"
					aria-pressed={searching}
					aria-label={searching ? "Close search" : "Search"}
					onClick={() => {
						setSearching((s) => !s);
						setQuery("");
					}}
				>
					{searching ? "Close" : "Search"}
				</BarButton>
				<BarButton
					type="button"
					aria-pressed={panel?.kind === "invite"}
					onClick={() => togglePanel({ kind: "invite" })}
				>
					Invite
				</BarButton>
				<BarButton
					type="button"
					aria-pressed={panel?.kind === "keys"}
					onClick={() => togglePanel({ kind: "keys", memberId: null })}
				>
					Keys
				</BarButton>
				<BarButton
					type="button"
					aria-pressed={panel?.kind === "files"}
					onClick={() => togglePanel({ kind: "files" })}
				>
					Files
				</BarButton>
				<BarButton
					type="button"
					className="members-toggle"
					aria-pressed={showMembers}
					onClick={() => setShowMembers((s) => !s)}
				>
					Members
				</BarButton>
				<BarButton
					type="button"
					aria-pressed={chat.remember}
					title={
						chat.remember
							? "forget this room's keys on this browser"
							: "keep this room's keys on this browser to reopen it after a reload"
					}
					onClick={() => {
						if (
							chat.remember ||
							window.confirm(
								"Remember this room on this browser? Its keys are stored here, unencrypted, until you leave or forget it: anyone using this browser profile could read the room.",
							)
						) {
							chat.setRemember(!chat.remember);
						}
					}}
				>
					{chat.remember ? "Forget" : "Remember"}
				</BarButton>
				{isOwner && (
					<BarButton
						type="button"
						title="replace the join code"
						onClick={newJoinCode}
					>
						New code
					</BarButton>
				)}
				<BarButton type="button" $danger onClick={leave}>
					Leave
				</BarButton>
				{isOwner && (
					<BarButton
						type="button"
						$danger
						title="delete the room for everyone"
						onClick={deleteRoom}
					>
						Delete
					</BarButton>
				)}
			</Bar>
			{panel?.kind === "files" && (
				<FilesPanel
					state={state}
					list={chat.listFiles}
					remove={chat.deleteFile}
					onJumpTo={onJumpTo}
					onClose={closePanel}
				/>
			)}
			{panel?.kind === "invite" && (
				<InvitePanel
					joinCode={state.joinCode}
					joinUrl={session.room.qr_code_url}
					roomKey={chat.inviteKey}
					onClose={closePanel}
				/>
			)}
			{keysFor !== undefined && (
				<KeysPanel
					member={
						keysFor === null
							? null
							: (state.members.find((m) => m.id === keysFor) ?? {
									id: keysFor,
									username: memberName(state, keysFor),
								})
					}
					myFingerprint={chat.crypto.myFingerprint()}
					fingerprint={keysFor ? chat.crypto.fingerprint(keysFor) : ""}
					status={keysFor ? chat.crypto.keyStatus(keysFor) : "unverified"}
					onVerify={(shown) => {
						if (!keysFor) {
							return;
						}
						try {
							// Pin the key the user compared, not a card that arrived
							// since (which may be someone posing as them).
							chat.verifyMember(keysFor, shown);
						} catch (e) {
							fail(e);
						}
					}}
					onUnverify={() => keysFor && chat.unverifyMember(keysFor)}
					onClose={closePanel}
				/>
			)}

			<Body>
				<Messages
					ref={list}
					role="log"
					aria-live="polite"
					onScroll={(e) => {
						const el = e.currentTarget;
						if (el.clientHeight !== listHeight.current) {
							return; // resized, not scrolled: the observer comes next
						}
						stick.current =
							el.scrollHeight - el.scrollTop - el.clientHeight < 40;
					}}
				>
					<div ref={listContent}>
						{searching && query.trim() && (
							<Hint>
								{visible.length} result{visible.length === 1 ? "" : "s"} in the{" "}
								{state.messages.length} loaded messages
							</Hint>
						)}
						{state.messages.length === 0 && (
							<Hint>
								No messages yet. Messages are encrypted before they leave this
								page.
							</Hint>
						)}
						{visible.map((m) => (
							<MessageItem
								key={m.id}
								message={m}
								me={state.me}
								crypto={chat.crypto}
								replyTo={
									m.replyToId ? (byId.get(m.replyToId) ?? null) : undefined
								}
								seenBy={seen.get(m.id)}
								onReply={onReply}
								onEdit={onEdit}
								onDelete={onDelete}
								onReact={onReact}
								onJumpTo={onJumpTo}
							/>
						))}
					</div>
				</Messages>

				<Members $open={showMembers} aria-label="Members">
					<MembersTitle>Members</MembersTitle>
					{[...state.members]
						.sort(
							(a, b) =>
								Number(onlineSet.has(b.id)) - Number(onlineSet.has(a.id)) ||
								a.username.localeCompare(b.username),
						)
						.map((m) => {
							const status =
								m.id === state.me ? null : chat.crypto.keyStatus(m.id);
							return (
								<MemberRow key={m.id} $online={onlineSet.has(m.id)}>
									<Avatar
										$online={onlineSet.has(m.id)}
										title={onlineSet.has(m.id) ? "online" : "offline"}
									>
										{(Array.from(m.username)[0] ?? "?").toUpperCase()}
									</Avatar>
									<MemberButton
										type="button"
										title={
											m.id === state.me
												? "show your key"
												: `compare keys with ${m.username}`
										}
										onClick={() =>
											setPanel({
												kind: "keys",
												memberId: m.id === state.me ? null : m.id,
											})
										}
									>
										{m.username}
									</MemberButton>
									{m.id === state.me && <Muted>you</Muted>}
									{status === "verified" && (
										<Trust $tone="success" title="key verified">
											✓
										</Trust>
									)}
									{status === "changed" && (
										<Trust $tone="warning" title="key changed since verified">
											!
										</Trust>
									)}
									{m.id === state.ownerId && <Muted>owner</Muted>}
									{isOwner && m.id !== state.me && (
										<KickButton
											type="button"
											className="kick"
											title={`remove ${m.username} from the room`}
											onClick={() => kick(m)}
										>
											Kick
										</KickButton>
									)}
								</MemberRow>
							);
						})}
				</Members>
			</Body>

			<Typing aria-live="polite">{typing}</Typing>

			{mode.kind !== "new" && (
				<ModeBar>
					{mode.kind === "reply" ? (
						<>
							Replying to{" "}
							<strong>{memberName(state, mode.message.userId)}</strong>
						</>
					) : (
						"Editing your message"
					)}
					<button type="button" onClick={cancelMode}>
						Cancel
					</button>
				</ModeBar>
			)}
			{chat.notice && (
				<NoticeLine role="status">
					{chat.notice}
					<BarButton type="button" onClick={chat.clearNotice}>
						Dismiss
					</BarButton>
				</NoticeLine>
			)}
			{chat.remember && chat.rememberFailed && (
				<ErrorLine role="alert">
					This browser won't store the room (private window or blocked site
					data): it will be gone after a reload.
				</ErrorLine>
			)}
			{error && <ErrorLine role="alert">{error}</ErrorLine>}

			<Composer
				onSubmit={(e) => {
					e.preventDefault();
					submit();
				}}
			>
				<Textarea
					ref={input}
					rows={1}
					aria-label="message"
					placeholder="Write a message…"
					maxLength={MAX_MESSAGE_LENGTH}
					value={draft}
					onChange={(e) => {
						setDraft(e.target.value);
						if (e.target.value) {
							chat.notifyTyping();
						}
					}}
					onKeyDown={onKeyDown}
				/>
				<input
					ref={file}
					type="file"
					accept="image/png,image/jpeg,image/gif,image/webp,image/bmp"
					hidden
					onChange={(e) => pickImage(e.target.files?.[0])}
				/>
				<ComposerButton
					type="button"
					disabled={busy}
					title="Send an encrypted image"
					aria-label="Send an encrypted image"
					onClick={() => file.current?.click()}
				>
					<ImageIcon />
				</ComposerButton>
				<ComposerButton type="submit" $primary disabled={busy || !draft.trim()}>
					{mode.kind === "edit" ? "Save" : "Send"}
				</ComposerButton>
			</Composer>
		</Layout>
	);
};

/** Unsent text followed by what was typed after it. */
const joinDrafts = (first: string, then: string) =>
	then ? `${first}\n${then}` : first;

const NARROW = "@media (max-width: 860px)";
const PHONE = "@media (max-width: 640px)";

const Layout = styled.div`
  display: flex;
  flex-direction: column;
  flex: 1;
  min-height: 0;
`;

const Bar = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.25rem 0.15rem;
  padding: 0.7rem 0.75rem 0.7rem 1.25rem;
  border-bottom: 1px solid ${({ theme }) => theme.colors.border};

  ${PHONE} {
    padding: 0.5rem 0.35rem 0.5rem 0.9rem;
  }
`;

const RoomCode = styled.span`
  margin-right: 0.9rem;
  color: ${({ theme }) => theme.colors.text[100]};
  font-family: ${MONO};
  font-size: 1.05rem;
  font-weight: 700;
`;

const Conn = styled.span<{ $state: string }>`
  display: inline-flex;
  align-items: center;
  gap: 0.45rem;
  color: ${({ theme }) => theme.colors.text[200]};
  font-size: 0.9rem;

  &::before {
    content: "";
    width: 8px;
    height: 8px;
    border-radius: 50%;
    background: ${({ theme, $state }) =>
			$state === "open" ? theme.colors.success : theme.colors.warning};
  }
`;

const BarSpacer = styled.span`
  flex: 1;
`;

const Search = styled.input`
  width: min(12rem, 100%);
  padding: 0.25rem 0.7rem;
  border: 1px solid ${({ theme }) => theme.colors.primary};
  border-radius: 8px;
  font-size: 0.9rem;
`;

const BarButton = styled.button<{ $danger?: boolean }>`
  padding: 0.3rem 0.65rem;
  border-radius: 8px;
  color: ${({ theme, $danger }) =>
		$danger ? theme.colors.danger : theme.colors.text[200]};
  font-size: 0.9rem;
  font-weight: 500;

  &:hover {
    background: ${({ theme }) => theme.colors.surfaceAlt};
    color: ${({ theme, $danger }) =>
			$danger ? theme.colors.danger : theme.colors.text[100]};
  }

  &[aria-pressed="true"] {
    background: ${({ theme }) => theme.colors.surfaceAlt};
    color: ${({ theme }) => theme.colors.primary};
  }

  &.members-toggle {
    display: none;

    ${NARROW} {
      display: inline;
    }
  }
`;

const Body = styled.div`
  display: flex;
  flex: 1;
  min-height: 0;
`;

const Messages = styled.div`
  flex: 1;
  min-width: 0;
  overflow-y: auto;
  padding: 0.9rem 1.25rem;

  ${PHONE} {
    padding: 0.6rem 0.9rem;
  }
`;

const Hint = styled.div`
  padding: 0.5rem 0;
  color: ${({ theme }) => theme.colors.text[300]};
`;

const Members = styled.aside<{ $open: boolean }>`
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  width: 15rem;
  flex: none;
  padding: 1.1rem 1.25rem 1.1rem 1rem;
  overflow-y: auto;

  ${NARROW} {
    display: ${({ $open }) => ($open ? "flex" : "none")};
    width: 11rem;
    padding-left: 0;
  }
`;

const MembersTitle = styled.div`
  margin-bottom: 0.2rem;
  color: ${({ theme }) => theme.colors.text[300]};
  font-size: 0.85rem;
`;

// The name gives way to the badges: a long name truncates, but ✓, ! and
// "owner" always stay in view.
const MemberRow = styled.div<{ $online: boolean }>`
  display: flex;
  align-items: center;
  gap: 0.55rem;
  color: ${({ theme, $online }) =>
		$online ? theme.colors.text[100] : theme.colors.text[300]};
  white-space: nowrap;

  & > span {
    flex: none;
  }

  &:hover > button.kick {
    opacity: 1;
  }
`;

/** A member's initial, with a dot while they are online. */
const Avatar = styled.span<{ $online: boolean }>`
  position: relative;
  display: grid;
  place-items: center;
  width: 1.9rem;
  height: 1.9rem;
  border-radius: 50%;
  background: ${({ theme }) => theme.colors.surfaceAlt};
  color: ${({ theme }) => theme.colors.text[200]};
  font-size: 0.85rem;
  font-weight: 600;

  &::after {
    content: "";
    position: absolute;
    right: -1px;
    bottom: -1px;
    display: ${({ $online }) => ($online ? "block" : "none")};
    width: 10px;
    height: 10px;
    border: 2px solid ${({ theme }) => theme.colors.surface};
    border-radius: 50%;
    background: ${({ theme }) => theme.colors.success};
  }
`;

const Muted = styled.span`
  color: ${({ theme }) => theme.colors.text[300]};
  font-size: 0.85rem;
`;

const MemberButton = styled.button`
  min-width: 0;
  padding: 0;
  overflow: hidden;
  color: inherit;
  text-align: left;
  text-overflow: ellipsis;

  &:hover {
    color: ${({ theme }) => theme.colors.primary};
  }
`;

// Shown only on hover or keyboard focus, so the list stays calm.
const KickButton = styled.button`
  flex: none;
  margin-left: auto;
  padding: 0;
  color: ${({ theme }) => theme.colors.danger};
  font-size: 0.85rem;
  opacity: 0;

  &:focus-visible {
    opacity: 1;
  }

  @media (hover: none) {
    opacity: 1;
  }
`;

const Trust = styled.span<{ $tone: "success" | "warning" }>`
  color: ${({ theme, $tone }) => theme.colors[$tone]};
  font-weight: 700;
`;

const Typing = styled.div`
  min-height: 1.6em;
  padding: 0 1.5rem;
  color: ${({ theme }) => theme.colors.text[300]};
  font-size: 0.85rem;
`;

const Line = styled.div`
  display: flex;
  align-items: center;
  gap: 1rem;
  padding: 0.15rem 1.5rem 0.4rem;
  color: ${({ theme }) => theme.colors.text[200]};
  font-size: 0.9rem;
`;

const ModeBar = styled(Line)`
  strong {
    color: ${({ theme }) => theme.colors.text[100]};
  }

  button {
    margin-left: auto;
    padding: 0;
    color: ${({ theme }) => theme.colors.primary};
  }
`;

const ErrorLine = styled(Line)`
  color: ${({ theme }) => theme.colors.danger};
`;

const NoticeLine = Line;

const Composer = styled.form`
  display: flex;
  align-items: flex-end;
  gap: 0.35rem;
  margin: 0 1.25rem 1.25rem;
  padding: 0.4rem 0.4rem 0.4rem 1rem;
  border: 1px solid ${({ theme }) => theme.colors.border};
  border-radius: 16px;
  background: ${({ theme }) => theme.colors.surfaceAlt};
  transition: border-color 120ms ease;

  &:focus-within {
    border-color: ${({ theme }) => theme.colors.primary};
  }

  ${PHONE} {
    margin: 0 0.75rem 0.75rem;
  }
`;

const Textarea = styled.textarea`
  flex: 1;
  min-width: 0;
  max-height: 8rem;
  padding: 0.4rem 0;
  border: none;
  resize: none;
  field-sizing: content;
`;

const ComposerButton = styled.button<{ $primary?: boolean }>`
  display: grid;
  place-items: center;
  flex: none;
  min-width: 2.4rem;
  height: 2.4rem;
  padding: 0 ${({ $primary }) => ($primary ? "1rem" : "0")};
  border-radius: 11px;
  background: ${({ theme, $primary }) =>
		$primary ? theme.colors.primary : "transparent"};
  color: ${({ theme, $primary }) =>
		$primary ? theme.colors.onPrimary : theme.colors.text[200]};
  font-weight: 600;

  &:hover:not(:disabled) {
    color: ${({ theme, $primary }) =>
			$primary ? theme.colors.onPrimary : theme.colors.text[100]};
  }

  &:disabled {
    opacity: 0.5;
    cursor: not-allowed;
  }
`;

const Closed = styled.div`
  margin: auto;
  padding: 2rem;
  color: ${({ theme }) => theme.colors.text[200]};
  font-size: 1.1rem;
  text-align: center;

  button {
    margin-top: 1.25rem;
    font-size: 1rem;
  }
`;
