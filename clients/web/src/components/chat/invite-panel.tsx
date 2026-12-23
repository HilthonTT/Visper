import { useState } from "react";
import {
	formatInviteCode,
	formatInviteLink,
	type RoomKey,
} from "@/lib/room-crypto";
import {
	Buttons,
	Footer,
	Label,
	Note,
	Panel,
	Row,
	SmallButton,
	Value,
} from "./panel-styles";

type Props = {
	joinCode: string;
	/** The room's join URL from the API (`qr_code_url`), without the key. */
	joinUrl: string;
	roomKey: RoomKey;
	onClose: () => void;
};

/**
 * What to share so others can join: the invite code (for a CLI or this
 * page's invite box) and the invite link. Both carry the room key, which the
 * server never sees.
 */
export const InvitePanel = ({ joinCode, joinUrl, roomKey, onClose }: Props) => {
	const code = formatInviteCode(joinCode, roomKey);
	const link = formatInviteLink(joinUrl, joinCode, roomKey);

	return (
		<Panel aria-label="Invite people">
			<Row>
				<Label>Invite code</Label>
				<Value>{code}</Value>
				<CopyButton text={code} />
			</Row>
			{link && (
				<Row>
					<Label>Invite link</Label>
					<Value>{link}</Value>
					<CopyButton text={link} />
				</Row>
			)}
			<Footer>
				<Note>
					Both carry the room's key: share them only with people you want in the
					room.
				</Note>
				<Buttons>
					<SmallButton type="button" onClick={onClose}>
						Close
					</SmallButton>
				</Buttons>
			</Footer>
		</Panel>
	);
};

const CopyButton = ({ text }: { text: string }) => {
	const [state, setState] = useState<"idle" | "copied" | "failed">("idle");
	return (
		<SmallButton
			type="button"
			onClick={async () => {
				try {
					await navigator.clipboard.writeText(text);
					setState("copied");
				} catch {
					setState("failed");
				}
				window.setTimeout(() => setState("idle"), 1500);
			}}
		>
			{state === "copied"
				? "Copied"
				: state === "failed"
					? "Couldn't copy"
					: "Copy"}
		</SmallButton>
	);
};
