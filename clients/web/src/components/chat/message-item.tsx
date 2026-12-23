import { memo, useState } from "react";
import styled from "styled-components";
import { getBackendUrl } from "@/lib/api";
import { type ChatMessage, groupReactions, myReaction } from "@/lib/chat-state";
import {
	isAutoLoadImageUrl,
	isEncryptedImageUrl,
	isPlainImageUrl,
} from "@/lib/room-crypto";
import type { RoomCrypto } from "@/lib/room-keys";
import { ImageMessage } from "./image-message";

/** The reactions offered in the picker. */
export const REACTIONS = ["👍", "❤️", "😂", "😮", "😢", "🎉"] as const;

type Props = {
	message: ChatMessage;
	me: string;
	crypto: RoomCrypto;
	/** The message this one replies to; null if it is gone. */
	replyTo: ChatMessage | null | undefined;
	seenBy: string[] | undefined;
	onReply: (m: ChatMessage) => void;
	onEdit: (m: ChatMessage) => void;
	onDelete: (m: ChatMessage) => void;
	onReact: (m: ChatMessage, emoji: string) => void;
	onJumpTo: (id: string) => void;
};

/** The API's address, or "" (so no image auto-loads) if it isn't configured. */
const apiUrl = (() => {
	try {
		return getBackendUrl();
	} catch {
		return "";
	}
})();

const time = (ms: number) =>
	new Date(ms).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

export const MessageItem = memo(function MessageItem({
	message,
	me,
	crypto,
	replyTo,
	seenBy,
	onReply,
	onEdit,
	onDelete,
	onReact,
	onJumpTo,
}: Props) {
	const [picking, setPicking] = useState(false);
	const own = message.userId === me;
	const mine = myReaction(message.reactions, me);
	// Images elsewhere stay plain text: loading them would tell that host who
	// is reading the room.
	const image = !message.failed && isAutoLoadImageUrl(message.content, apiUrl);

	return (
		<Item id={`msg-${message.id}`} $own={own}>
			<Meta $own={own}>
				<Author $own={own}>{own ? "You" : message.username}</Author>
				<Time>{time(message.createdAt)}</Time>
				{message.edited && <Time>edited</Time>}
				<Actions className="actions">
					<Action type="button" onClick={() => onReply(message)}>
						Reply
					</Action>
					<Action
						type="button"
						aria-expanded={picking}
						onClick={() => setPicking((p) => !p)}
					>
						{picking ? "Close" : mine ? `React (${mine})` : "React"}
					</Action>
					{own && !image && (
						<Action type="button" onClick={() => onEdit(message)}>
							Edit
						</Action>
					)}
					{own && (
						<Action type="button" $danger onClick={() => onDelete(message)}>
							Delete
						</Action>
					)}
				</Actions>
			</Meta>

			<Bubble $own={own} className="bubble">
				{message.replyToId !== undefined && (
					<Quote
						type="button"
						disabled={!replyTo}
						onClick={() => replyTo && onJumpTo(replyTo.id)}
					>
						{replyTo ? (
							<>
								<strong>
									{replyTo.userId === me ? "You" : replyTo.username}
								</strong>{" "}
								{snippet(replyTo)}
							</>
						) : (
							<em>Original message deleted</em>
						)}
					</Quote>
				)}

				{image ? (
					<ImageMessage
						// Remount when an edit changes the image, so no stale state is kept.
						key={message.content}
						content={message.content}
						fileHash={message.fileHash ?? ""}
						crypto={crypto}
					/>
				) : (
					<Content $failed={message.failed}>{message.content}</Content>
				)}
			</Bubble>

			{(message.reactions.length > 0 || picking) && (
				<Reactions>
					{groupReactions(message.reactions, me).map((g) => (
						<ReactionChip
							key={g.emoji}
							type="button"
							$mine={g.mine}
							title={g.mine ? "remove your reaction" : "react with this"}
							onClick={() => onReact(message, g.emoji)}
						>
							{g.emoji} {g.count}
						</ReactionChip>
					))}
					{picking &&
						REACTIONS.filter(
							(e) => !message.reactions.some((r) => r.emoji === e),
						).map((emoji) => (
							<ReactionChip
								key={emoji}
								type="button"
								$mine={false}
								aria-label={`react with ${emoji}`}
								onClick={() => {
									setPicking(false);
									onReact(message, emoji);
								}}
							>
								{emoji}
							</ReactionChip>
						))}
				</Reactions>
			)}

			{seenBy && seenBy.length > 0 && <Seen>Seen by {seenBy.join(", ")}</Seen>}
		</Item>
	);
});

function snippet(m: ChatMessage): string {
	if (isEncryptedImageUrl(m.content) || isPlainImageUrl(m.content)) {
		return "[image]";
	}
	return m.content.length > 80 ? `${m.content.slice(0, 80)}…` : m.content;
}

const Item = styled.article<{ $own: boolean }>`
  display: flex;
  flex-direction: column;
  align-items: ${({ $own }) => ($own ? "flex-end" : "flex-start")};
  padding: 0.4rem 0;

  &.highlight .bubble {
    outline: 2px solid ${({ theme }) => theme.colors.primary};
    outline-offset: 2px;
  }

  .actions {
    visibility: hidden;
  }

  &:hover .actions,
  &:focus-within .actions {
    visibility: visible;
  }

  /* No hover on touch screens: always show the actions. */
  @media (hover: none) {
    .actions {
      visibility: visible;
    }
  }
`;

// Your own line is mirrored: name at the edge, actions towards the middle.
const Meta = styled.div<{ $own: boolean }>`
  display: flex;
  flex-direction: ${({ $own }) => ($own ? "row-reverse" : "row")};
  flex-wrap: wrap;
  align-items: baseline;
  gap: 0 0.6rem;
  margin-bottom: 0.25rem;
  padding: 0 0.25rem;
  font-size: 0.85rem;
`;

const Author = styled.span<{ $own: boolean }>`
  color: ${({ theme, $own }) =>
		$own ? theme.colors.primary : theme.colors.secondary};
  font-weight: 600;
`;

const Time = styled.span`
  color: ${({ theme }) => theme.colors.text[300]};
  font-variant-numeric: tabular-nums;
`;

const Bubble = styled.div<{ $own: boolean }>`
  max-width: min(86%, 40rem);
  padding: 0.55rem 0.95rem;
  border-radius: ${({ $own }) =>
		$own ? "18px 4px 18px 18px" : "4px 18px 18px 18px"};
  background: ${({ theme, $own }) =>
		$own
			? `color-mix(in srgb, ${theme.colors.primary} 20%, ${theme.colors.surface})`
			: theme.colors.surfaceAlt};
`;

const Quote = styled.button`
  display: block;
  max-width: 100%;
  margin: 0.1rem 0 0.4rem;
  padding-left: 0.65rem;
  border-left: 2px solid ${({ theme }) => theme.colors.primary};
  color: ${({ theme }) => theme.colors.text[200]};
  font-size: 0.875rem;
  text-align: left;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;

  strong {
    color: ${({ theme }) => theme.colors.text[100]};
    font-weight: 600;
  }

  &:disabled {
    cursor: default;
  }
`;

const Content = styled.div<{ $failed: boolean }>`
  color: ${({ theme, $failed }) =>
		$failed ? theme.colors.danger : theme.colors.text[100]};
  white-space: pre-wrap;
  overflow-wrap: anywhere;
`;

const Reactions = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 0.3rem;
  margin-top: 0.35rem;
`;

const ReactionChip = styled.button<{ $mine: boolean }>`
  padding: 0.05rem 0.55rem;
  border: 1px solid
    ${({ theme, $mine }) => ($mine ? theme.colors.primary : theme.colors.border)};
  border-radius: 999px;
  background: ${({ theme }) => theme.colors.surface};
  color: ${({ theme }) => theme.colors.text[100]};
  font-size: 0.875rem;
  line-height: 1.6;

  &:hover {
    border-color: ${({ theme }) => theme.colors.primary};
  }
`;

const Actions = styled.div`
  display: flex;
  gap: 0.75rem;
  margin: 0 0.35rem;
`;

const Action = styled.button<{ $danger?: boolean }>`
  color: ${({ theme, $danger }) =>
		$danger ? theme.colors.danger : theme.colors.text[200]};

  &:hover,
  &:focus-visible {
    color: ${({ theme, $danger }) =>
			$danger ? theme.colors.danger : theme.colors.primary};
  }
`;

const Seen = styled.div`
  margin-top: 0.2rem;
  padding: 0 0.25rem;
  color: ${({ theme }) => theme.colors.text[300]};
  font-size: 0.8rem;
`;
