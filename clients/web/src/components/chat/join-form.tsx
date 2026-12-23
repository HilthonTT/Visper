import { useState } from "react";
import styled from "styled-components";
import { useUser } from "@/contexts/user-context";
import { type ApiRoom, chatApi } from "@/lib/chat-api";
import {
	InviteCodeError,
	newRoomKey,
	parseInviteCode,
	type RoomKey,
	roomKeyFromUrl,
} from "@/lib/room-crypto";
import { RoomKeyError } from "@/lib/room-key";
import type { RoomCrypto } from "@/lib/room-keys";
import { getSavedRoom } from "@/lib/saved-rooms";
import {
	Button,
	Card,
	FieldLabel,
	Lead,
	PageContent,
	PageTitle,
	SectionTitle,
	SelectField,
	TextField,
} from "../pages/page-styles";
import { SavedRoomsList } from "./saved-rooms-list";

export type ChatSession = {
	room: ApiRoom;
	key: RoomKey;
	/** True when this browser just created the room. */
	created?: boolean;
	/** Whether this browser keeps the room's keys to reopen it later. */
	remember?: boolean;
	/** The room's crypto state, when reopening a remembered room. */
	crypto?: RoomCrypto;
};

type Status =
	| { kind: "idle" }
	| { kind: "joining" }
	| { kind: "creating" }
	| { kind: "error"; text: string };

/** How long a new room lives; the API accepts 1 to 168 hours. */
const EXPIRY_OPTIONS = [
	{ hours: 1, label: "1 hour" },
	{ hours: 24, label: "24 hours" },
	{ hours: 168, label: "7 days" },
] as const;
const DEFAULT_EXPIRY_HOURS = 24; // as in the CLI

function errorText(e: unknown, fallback: string): string {
	if (e instanceof InviteCodeError || e instanceof RoomKeyError) {
		return e.message;
	}
	return e instanceof Error ? e.message : fallback;
}

/**
 * Joins a room in this browser, from an invite link (join code, secure code
 * and the key from the link's #fragment, already in the user context) or a
 * pasted invite code, or starts a new one.
 */
export const JoinForm = ({
	onJoined,
}: {
	onJoined: (session: ChatSession) => void;
}) => {
	const user = useUser();
	const fromLink = Boolean(user.joinCode && user.secureCode && user.roomKey);
	const [invite, setInvite] = useState("");
	const [username, setUsername] = useState("");
	const [status, setStatus] = useState<Status>({ kind: "idle" });
	const [expiryHours, setExpiryHours] = useState<number>(DEFAULT_EXPIRY_HOURS);
	const [remember, setRemember] = useState(false);

	const join = async (how: "link" | "code") => {
		setStatus({ kind: "joining" });
		const name = username.trim() || undefined;
		try {
			let room: ApiRoom;
			let key: RoomKey;
			if (how === "link") {
				key = roomKeyFromUrl(user.roomKey);
				room = await chatApi.joinWithToken(
					user.joinCode.trim(),
					user.secureCode.trim(),
					name,
				);
			} else {
				const parsed = parseInviteCode(invite);
				key = parsed.key;
				room = await chatApi.joinByCode(parsed.joinCode, name);
			}
			// A room this browser remembers keeps the owner pinned when it was
			// first entered: a server naming someone else now must not get to
			// replace that pin (and so sign rekeys) by way of a fresh join.
			const saved = await getSavedRoom(room.id);
			if (
				saved &&
				saved.userId === room.current_user.id &&
				saved.crypto.ownerId !== room.owner.id
			) {
				throw new Error(
					"The server names a different owner than when you joined. Not opening: ask the owner for a new invite.",
				);
			}
			onJoined({ room, key, remember });
		} catch (e) {
			setStatus({
				kind: "error",
				text: errorText(e, "Couldn't join the room."),
			});
		}
	};

	const create = async () => {
		setStatus({ kind: "creating" });
		try {
			// The key is made here and never sent to the server.
			const key = newRoomKey();
			const room = await chatApi.create(expiryHours);
			onJoined({ room, key, created: true, remember });
		} catch (e) {
			setStatus({
				kind: "error",
				text: errorText(e, "Couldn't create the room."),
			});
		}
	};

	const joining = status.kind === "joining" || status.kind === "creating";

	return (
		<PageContent $width="60rem">
			<PageTitle>Chat in this browser</PageTitle>
			<Lead>
				Messages are encrypted here, with the room's key, before they leave the
				page. The server only stores ciphertext.
			</Lead>

			<SavedRoomsList onJoined={onJoined} />

			<Columns>
				<Card>
					<SectionTitle>Join a room</SectionTitle>
					{fromLink ? (
						<LinkInvite>
							<p>
								Your invite link opens room <strong>{user.joinCode}</strong>.
							</p>
							<Button
								type="button"
								disabled={joining}
								onClick={() => join("link")}
							>
								Join {user.joinCode}
							</Button>
						</LinkInvite>
					) : (
						<p>Paste the invite code someone shared with you.</p>
					)}
					<form
						onSubmit={(e) => {
							e.preventDefault();
							join("code");
						}}
					>
						<label htmlFor="invite-code">
							<FieldLabel>
								{fromLink ? "Or paste an invite code" : "Invite code"}
							</FieldLabel>
							<TextField
								id="invite-code"
								type="text"
								$code
								autoComplete="off"
								spellCheck={false}
								placeholder="ABC123.…"
								value={invite}
								aria-invalid={status.kind === "error"}
								onChange={(e) => {
									setInvite(e.target.value);
									if (status.kind === "error") {
										setStatus({ kind: "idle" });
									}
								}}
							/>
						</label>
						<label htmlFor="chat-username">
							<FieldLabel>
								Name <Optional>(optional)</Optional>
							</FieldLabel>
							<TextField
								id="chat-username"
								type="text"
								autoComplete="off"
								maxLength={50}
								placeholder="A random one if empty"
								value={username}
								onChange={(e) => setUsername(e.target.value)}
							/>
						</label>
						<Button
							type="submit"
							$quiet={fromLink}
							disabled={joining || !invite.trim()}
						>
							{status.kind === "joining" ? "Joining…" : "Join room"}
						</Button>
					</form>
				</Card>

				<Card as="section" aria-labelledby="new-room-title">
					<SectionTitle id="new-room-title">Start a new room</SectionTitle>
					<p>
						You get an invite code and link to share. The key is made in this
						browser and only travels inside them.
					</p>
					<form
						onSubmit={(e) => {
							e.preventDefault();
							create();
						}}
					>
						<label htmlFor="room-expiry">
							<FieldLabel>Deletes itself after</FieldLabel>
							<SelectField
								id="room-expiry"
								value={expiryHours}
								disabled={joining}
								onChange={(e) => setExpiryHours(Number(e.target.value))}
							>
								{EXPIRY_OPTIONS.map((o) => (
									<option key={o.hours} value={o.hours}>
										{o.label}
									</option>
								))}
							</SelectField>
						</label>
						<Button type="submit" disabled={joining}>
							{status.kind === "creating"
								? "Creating your room…"
								: "Create room"}
						</Button>
					</form>
				</Card>
			</Columns>

			<ErrorText role="status">
				{status.kind === "error" && status.text}
			</ErrorText>

			<Remember htmlFor="remember-room">
				<input
					id="remember-room"
					type="checkbox"
					checked={remember}
					disabled={joining}
					onChange={(e) => setRemember(e.target.checked)}
				/>
				<span>
					<strong>Remember the room on this browser</strong>
					Reopen it after a reload. Its keys are kept here, unencrypted, until
					you leave or forget it, so only do this on a device you trust.
				</span>
			</Remember>
		</PageContent>
	);
};

const Columns = styled.div`
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 20rem), 1fr));
  gap: 1rem;

  p {
    margin-bottom: 1.4rem;
    color: ${({ theme }) => theme.colors.text[200]};
  }

  form {
    display: flex;
    flex-direction: column;
    gap: 1.1rem;
  }

  form button {
    align-self: flex-start;
  }
`;

const LinkInvite = styled.div`
  margin-bottom: 1.75rem;

  p {
    margin-bottom: 0.9rem;
  }

  strong {
    color: ${({ theme }) => theme.colors.text[100]};
  }
`;

const Optional = styled.span`
  color: ${({ theme }) => theme.colors.text[300]};
  font-weight: 400;
`;

const ErrorText = styled.p`
  margin-top: 1rem;
  color: ${({ theme }) => theme.colors.danger};

  &:empty {
    margin: 0;
  }
`;

const Remember = styled.label`
  display: flex;
  gap: 0.75rem;
  max-width: 40rem;
  margin-top: 1.5rem;
  color: ${({ theme }) => theme.colors.text[200]};
  font-size: 0.9rem;
  cursor: pointer;

  input {
    flex: none;
    width: 1.1rem;
    height: 1.1rem;
    margin: 0.15rem 0 0;
    accent-color: ${({ theme }) => theme.colors.primary};
  }

  strong {
    display: block;
    color: ${({ theme }) => theme.colors.text[100]};
    font-size: 0.95rem;
    font-weight: 500;
  }
`;
