import styled from "styled-components";
import type { KeyStatus } from "@/lib/room-keys";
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
	/** The member whose key is being checked; null to show only ours. */
	member: { id: string; username: string } | null;
	myFingerprint: string;
	/** The member's fingerprint ("" if no key card is known for them). */
	fingerprint: string;
	status: KeyStatus;
	/**
	 * Pins the member's key. Gets the fingerprint shown, so the key pinned is
	 * the one the user compared, not a card that arrived since.
	 */
	onVerify: (fingerprint: string) => void;
	onUnverify: () => void;
	onClose: () => void;
};

/**
 * Compares a member's key fingerprint with what they see for themselves.
 * The server relays key cards, so it could swap one in someone's name;
 * reading the digits to each other over a call or in person rules that out.
 * Verified members are pinned: a different key for them is refused.
 */
export const KeysPanel = ({
	member,
	myFingerprint,
	fingerprint,
	status,
	onVerify,
	onUnverify,
	onClose,
}: Props) => (
	<Panel aria-label="Verify keys">
		<Row>
			<Label>Your key</Label>
			<Value>{myFingerprint}</Value>
		</Row>
		{member && (
			<Row>
				<Label>{member.username}</Label>
				{fingerprint ? (
					<Value $tone={status === "changed" ? "warning" : undefined}>
						{fingerprint}
					</Value>
				) : (
					<Note>No key yet: they haven't published one.</Note>
				)}
				<Status $status={status}>
					{status === "verified"
						? "✓ Verified"
						: status === "changed"
							? "Key changed"
							: "Unverified"}
				</Status>
			</Row>
		)}
		{member && status === "changed" && (
			<Warning role="alert">
				{member.username}'s key changed since you verified it. Until you check
				the new one, only their old key is trusted: messages signed with the new
				key show as unverified, and new room keys go to the old one. Their
				client may have restarted, or someone may be posing as them.
			</Warning>
		)}
		<Footer>
			<Note>
				{member
					? `Ask ${member.username} to read out "Your key" from their screen, over a call or in person. Mark them verified only if it matches the digits above.`
					: "Pick a member to compare keys with them. Your fingerprint changes when you reload this page, unless this browser remembers the room."}
			</Note>
			<Buttons>
				{member && fingerprint && status !== "verified" && (
					<SmallButton
						type="button"
						$tone="primary"
						onClick={() => onVerify(fingerprint)}
					>
						{status === "changed" ? "Verify new key" : "Mark verified"}
					</SmallButton>
				)}
				{member && status !== "unverified" && (
					<SmallButton type="button" onClick={onUnverify}>
						Unverify
					</SmallButton>
				)}
				<SmallButton type="button" onClick={onClose}>
					Close
				</SmallButton>
			</Buttons>
		</Footer>
	</Panel>
);

const Status = styled.span<{ $status: KeyStatus }>`
  color: ${({ theme, $status }) =>
		$status === "verified"
			? theme.colors.success
			: $status === "changed"
				? theme.colors.warning
				: theme.colors.text[300]};
  font-weight: 500;
  white-space: nowrap;
`;

const Warning = styled.p`
  max-width: 42rem;
  color: ${({ theme }) => theme.colors.warning};
`;
