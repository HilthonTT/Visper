import { useEffect, useRef, useState } from "react";
import styled from "styled-components";
import { useShell } from "@/contexts/shell-context";
import { useUser } from "@/contexts/user-context";
import { notifySelfRoomInvite } from "@/lib/api";
import {
	Button,
	Card,
	FieldLabel,
	Lead,
	PageContent,
	PageTitle,
	TextField,
} from "./page-styles";

type Status =
	| { kind: "idle" }
	| { kind: "sending" }
	| { kind: "error"; text: string }
	| { kind: "success"; text: string };

/**
 * Form version of `setdevicecode` + `setjoincode` + `setsecurecode` +
 * `setroomkey` + `joinroom`. Shares the same credentials as the terminal
 * commands. An invite link fills in everything but the device code.
 */
export const JoinPage = () => {
	const user = useUser();
	const { setMood } = useShell();
	const [status, setStatus] = useState<Status>({ kind: "idle" });
	const controller = useRef<AbortController | null>(null);

	// Abort an in-flight invite if the page is left.
	useEffect(() => () => controller.current?.abort(), []);

	const fields = [
		{
			id: "deviceCode",
			label: "Device code",
			hint: "Press c on your CLI's settings page to copy it",
			value: user.deviceCode,
			set: user.setDeviceCode,
		},
		{
			id: "joinCode",
			label: "Join code",
			hint: "Shared with you",
			value: user.joinCode,
			set: user.setJoinCode,
		},
		{
			id: "secureCode",
			label: "Secure code",
			hint: "From the invite link",
			value: user.secureCode,
			set: user.setSecureCode,
		},
		{
			id: "roomKey",
			label: "Room key",
			hint: "From the invite link",
			value: user.roomKey,
			set: user.setRoomKey,
		},
	] as const;

	const submit = (e: React.FormEvent) => {
		e.preventDefault();
		const missing = fields.find((f) => !f.value.trim());
		if (missing) {
			setStatus({
				kind: "error",
				text: `Enter a ${missing.label.toLowerCase()} first.`,
			});
			return;
		}

		controller.current?.abort();
		const c = new AbortController();
		controller.current = c;
		setStatus({ kind: "sending" });

		notifySelfRoomInvite(
			{
				deviceCode: user.deviceCode.trim(),
				joinCode: user.joinCode.trim(),
				secureCode: user.secureCode.trim(),
				roomKey: user.roomKey.trim(),
			},
			c.signal,
		)
			.then((data) => {
				setStatus({
					kind: "success",
					text: data.already_joined
						? `You're already in room ${data.room_id}.`
						: `Invite sent to ${data.username} for room ${data.room_id}. Check your CLI.`,
				});
				setMood("go say hi ♡");
			})
			.catch((error: unknown) => {
				if (c.signal.aborted) {
					return;
				}
				setStatus({
					kind: "error",
					text: error instanceof Error ? error.message : "Unknown error",
				});
				setMood("hmm, that didn't work…");
			});
	};

	const clear = () => {
		for (const f of fields) {
			f.set("");
		}
		setStatus({ kind: "idle" });
	};

	return (
		<PageContent>
			<PageTitle>Join from your CLI</PageTitle>
			<Lead>
				Your terminal gets an invite to the room. The room key is encrypted to
				your CLI before it leaves this page, so the server can't read it.
			</Lead>

			<Card
				as="form"
				onSubmit={submit}
				onKeyDown={(e: React.KeyboardEvent) => {
					if (e.key === "Escape") {
						clear();
					}
				}}
			>
				<Fields>
					{fields.map((f) => (
						<label key={f.id} htmlFor={f.id}>
							<FieldLabel>{f.label}</FieldLabel>
							<TextField
								id={f.id}
								type="text"
								$code
								autoComplete="off"
								spellCheck={false}
								placeholder={f.hint}
								value={f.value}
								aria-invalid={status.kind === "error" && !f.value.trim()}
								onChange={(e) => {
									f.set(e.target.value);
									if (status.kind === "error") {
										setStatus({ kind: "idle" });
									}
								}}
							/>
						</label>
					))}
				</Fields>

				<Actions>
					<Button type="submit" disabled={status.kind === "sending"}>
						{status.kind === "sending" ? "Sending…" : "Send invite"}
					</Button>
					<StatusText $kind={status.kind} role="status">
						{(status.kind === "error" || status.kind === "success") &&
							status.text}
					</StatusText>
				</Actions>
			</Card>
		</PageContent>
	);
};

// The join and secure codes are short and share a row.
const Fields = styled.div`
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 1.15rem 1rem;

  label:first-child,
  label:last-child {
    grid-column: 1 / -1;
  }

  @media (max-width: 520px) {
    label {
      grid-column: 1 / -1;
    }
  }
`;

const Actions = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.6rem 1rem;
  margin-top: 1.5rem;
`;

const StatusText = styled.span<{ $kind: Status["kind"] }>`
  flex: 1 1 12rem;
  color: ${({ theme, $kind }) =>
		$kind === "error" ? theme.colors.danger : theme.colors.success};
`;
