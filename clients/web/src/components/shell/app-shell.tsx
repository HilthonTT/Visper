import { type ReactNode, useEffect, useState } from "react";
import styled from "styled-components";
import { type PageId, pages, useShell } from "@/contexts/shell-context";
import { checkHealth } from "@/lib/api";
import { getCompanion } from "@/lib/companions";
import { LockIcon, LogoMark, pageIcons } from "../icons";
import { MONO } from "../styles/fonts";

/*
 * A sidebar with the logo, the pages, the companion and the API's status, next
 * to one raised panel that holds the page. The sidebar shrinks to icons on
 * medium screens and becomes a tab bar at the bottom on phones.
 *
 *   ▣ visper      ╭──────────────────────────────╮
 *   ❯ Terminal t  │ page                         │
 *   ▢ Chat     c  │                              │
 *     …           │                              │
 *   ( mood )      │                              │
 *   companion     ╰──────────────────────────────╯
 *   ● Online       tab complete  alt+1-5 page     end-to-end encrypted
 */

export type KeyHint = readonly [key: string, desc: string];

const globalHints: KeyHint[] = [
	["alt+1-5", "page"],
	["alt+w", "companion"],
];

const HEALTH_INTERVAL_MS = 30_000;

/** Polls the API's `/health` endpoint; `null` until the first answer. */
function useApiOnline(): boolean | null {
	const [online, setOnline] = useState<boolean | null>(null);

	useEffect(() => {
		const controller = new AbortController();
		const poll = () =>
			checkHealth(controller.signal).then((ok) => {
				if (!controller.signal.aborted) {
					setOnline(ok);
				}
			});
		poll();
		const id = window.setInterval(poll, HEALTH_INTERVAL_MS);
		return () => {
			controller.abort();
			window.clearInterval(id);
		};
	}, []);

	return online;
}

/** True while focus is in a field that needs plain letter keys. */
function isTyping(target: EventTarget | null): boolean {
	return (
		target instanceof HTMLElement &&
		(target.isContentEditable ||
			["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName))
	);
}

/** Page shortcuts: alt+1..5 anywhere, and the CLI's letters when not typing. */
function useShellKeys() {
	const { setPage, toggleCompanion } = useShell();

	useEffect(() => {
		const onKeyDown = (e: KeyboardEvent) => {
			if (e.ctrlKey || e.metaKey) {
				return;
			}
			if (e.altKey) {
				const n = Number(e.code.replace("Digit", ""));
				if (n >= 1 && n <= pages.length) {
					e.preventDefault();
					setPage(pages[n - 1].id);
				} else if (e.code === "KeyW") {
					e.preventDefault();
					toggleCompanion();
				}
				return;
			}
			if (isTyping(e.target)) {
				return;
			}
			const page = pages.find((p) => p.key === e.key.toLowerCase());
			if (page) {
				e.preventDefault();
				setPage(page.id);
			}
		};
		window.addEventListener("keydown", onKeyDown);
		return () => window.removeEventListener("keydown", onKeyDown);
	}, [setPage, toggleCompanion]);
}

interface AppShellProps {
	/** Key hints for the active page, shown before the global ones. */
	hints: KeyHint[];
	children: ReactNode;
}

export const AppShell = ({ hints, children }: AppShellProps) => {
	const { page, setPage } = useShell();
	const online = useApiOnline();
	useShellKeys();

	return (
		<Frame>
			<Sidebar>
				<Brand aria-label="Visper">
					<LogoMark />
					<span>visper</span>
				</Brand>
				<Tabs role="tablist" aria-label="Pages">
					{pages.map((p, i) => (
						<Tab
							key={p.id}
							type="button"
							role="tab"
							aria-selected={page === p.id}
							title={`${p.label} (${p.key} or alt+${i + 1})`}
							onClick={() => setPage(p.id as PageId)}
						>
							{pageIcons[p.id]}
							<TabLabel>{p.label}</TabLabel>
							<TabKey aria-hidden="true">{p.key}</TabKey>
						</Tab>
					))}
				</Tabs>
				<CompanionPanel />
				<Status $online={online} role="status">
					<i aria-hidden="true" />
					<span>
						{online === null ? "Connecting" : online ? "Online" : "Offline"}
					</span>
				</Status>
			</Sidebar>

			<Stage>
				<Main role="tabpanel">{children}</Main>
				<Footer>
					<Hints>
						{[...hints, ...globalHints].map(([key, desc]) => (
							<span key={key}>
								<kbd>{key}</kbd> {desc}
							</span>
						))}
					</Hints>
					<Badge>
						<LockIcon /> End-to-end encrypted
					</Badge>
				</Footer>
			</Stage>
		</Frame>
	);
};

const CompanionPanel = () => {
	const { companionId, companionHidden, toggleCompanion, mood } = useShell();
	const companion = getCompanion(companionId);

	return (
		<Companion aria-label="Companion">
			{!companionHidden && (
				<>
					<Mood aria-live="polite">{mood}</Mood>
					<CompanionImage src={companion.src} alt={companion.title} />
				</>
			)}
			<CompanionToggle type="button" title="alt+w" onClick={toggleCompanion}>
				{companionHidden ? "Show companion" : "Hide companion"}
			</CompanionToggle>
		</Companion>
	);
};

/* ===== Styles ===== */

const PHONE = "@media (max-width: 640px)";
const COMPACT = "@media (min-width: 641px) and (max-width: 1000px)";

const Frame = styled.div`
  display: flex;
  height: 100dvh;

  ${PHONE} {
    flex-direction: column-reverse;
  }
`;

const Sidebar = styled.div`
  display: flex;
  flex-direction: column;
  flex: none;
  width: 15.5rem;
  min-height: 0;
  padding: 1.25rem 0.875rem 0.9rem;

  ${COMPACT} {
    align-items: center;
    width: 4.5rem;
  }

  ${PHONE} {
    width: 100%;
    padding: 0.35rem 0.5rem calc(0.35rem + env(safe-area-inset-bottom));
    border-top: 1px solid ${({ theme }) => theme.colors.border};
  }
`;

const Brand = styled.div`
  display: flex;
  align-items: center;
  gap: 0.65rem;
  margin-bottom: 1.5rem;
  padding: 0 0.6rem;
  font-size: 1.4rem;
  font-weight: 700;
  letter-spacing: -0.035em;
  line-height: 1;

  ${COMPACT} {
    padding: 0;

    span {
      display: none;
    }
  }

  ${PHONE} {
    display: none;
  }
`;

const Tabs = styled.nav`
  display: flex;
  flex-direction: column;
  gap: 0.15rem;

  ${PHONE} {
    flex-direction: row;
  }
`;

const TabKey = styled.kbd`
  margin-left: auto;
  color: ${({ theme }) => theme.colors.text[300]};
  font-family: ${MONO};
  font-size: 0.75rem;

  /* Letter shortcuts need a keyboard. */
  @media (hover: none), (max-width: 1000px) {
    display: none;
  }
`;

const Tab = styled.button`
  display: flex;
  align-items: center;
  gap: 0.75rem;
  width: 100%;
  padding: 0.5rem 0.65rem;
  border-radius: 10px;
  color: ${({ theme }) => theme.colors.text[200]};
  font-weight: 500;
  text-align: left;
  transition: background-color 120ms ease, color 120ms ease;

  svg {
    flex: none;
  }

  &:hover {
    background: ${({ theme }) => theme.colors.surface};
    color: ${({ theme }) => theme.colors.text[100]};
  }

  &[aria-selected="true"] {
    background: ${({ theme }) => theme.colors.surfaceAlt};
    color: ${({ theme }) => theme.colors.text[100]};

    svg {
      color: ${({ theme }) => theme.colors.primary};
    }
  }

  ${PHONE} {
    flex: 1;
    flex-direction: column;
    gap: 0.15rem;
    min-width: 0;
    padding: 0.35rem 0;
  }
`;

const TabLabel = styled.span`
  white-space: nowrap;

  /* Out of sight, but still the tab's name to a screen reader. */
  ${COMPACT} {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
  }

  ${PHONE} {
    font-size: 0.72rem;
  }
`;

const Companion = styled.aside`
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: flex-end;
  flex: 1;
  min-height: 0;
  padding-top: 1.5rem;

  @media (max-width: 1000px) {
    visibility: hidden;
  }

  ${PHONE} {
    display: none;
  }
`;

// What the companion says.
const Mood = styled.div`
  position: relative;
  max-width: 100%;
  margin-bottom: 0.9rem;
  padding: 0.5rem 0.85rem;
  border-radius: 14px;
  background: ${({ theme }) => theme.colors.surfaceAlt};
  color: ${({ theme }) => theme.colors.text[100]};
  font-size: 0.9rem;
  line-height: 1.35;
  text-align: center;

  &::after {
    content: "";
    position: absolute;
    bottom: -8px;
    left: 42%;
    width: 14px;
    height: 9px;
    background: inherit;
    clip-path: polygon(0 0, 100% 0, 15% 100%);
  }

  /* No room for her on short windows. */
  @media (max-height: 640px) {
    display: none;
  }
`;

const CompanionImage = styled.img`
  flex: 0 1 auto;
  width: 100%;
  max-width: 11.5rem;
  min-height: 0;
  object-fit: contain;
  object-position: bottom;

  @media (max-height: 640px) {
    display: none;
  }
`;

const CompanionToggle = styled.button`
  margin-top: 0.6rem;
  padding: 0.15rem 0.6rem;
  border-radius: 8px;
  color: ${({ theme }) => theme.colors.text[300]};
  font-size: 0.8rem;

  &:hover {
    color: ${({ theme }) => theme.colors.text[100]};
  }

  @media (max-height: 640px) {
    display: none;
  }
`;

const Status = styled.div<{ $online: boolean | null }>`
  display: flex;
  align-items: center;
  gap: 0.6rem;
  margin-top: 0.75rem;
  padding: 0 0.75rem;
  color: ${({ theme }) => theme.colors.text[200]};
  font-size: 0.85rem;

  i {
    width: 8px;
    height: 8px;
    border-radius: 50%;
    background: ${({ theme, $online }) =>
			$online
				? theme.colors.success
				: $online === null
					? theme.colors.text[300]
					: theme.colors.danger};
  }

  ${COMPACT} {
    span {
      display: none;
    }
  }

  ${PHONE} {
    display: none;
  }
`;

const Stage = styled.div`
  display: flex;
  flex-direction: column;
  flex: 1;
  min-width: 0;
  min-height: 0;
  padding: 0.75rem 0.75rem 0 0;

  ${PHONE} {
    padding: 0;
  }
`;

const Main = styled.main`
  display: flex;
  flex-direction: column;
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  border: 1px solid ${({ theme }) => theme.colors.border};
  border-radius: 18px;
  background: ${({ theme }) => theme.colors.surface};

  ${PHONE} {
    border: 0;
    border-radius: 0;
  }
`;

const Footer = styled.footer`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1.5rem;
  min-height: 2.6rem;
  padding: 0 0.75rem;
  color: ${({ theme }) => theme.colors.text[300]};
  font-size: 0.8rem;

  /* Only key hints and a reminder there, which mean little on a phone. */
  ${PHONE} {
    display: none;
  }
`;

const Hints = styled.div`
  /* One line: hints that don't fit wrap out of sight, whole. */
  display: flex;
  flex-wrap: wrap;
  gap: 0 1.1rem;
  height: 1.55em;
  min-width: 0;
  overflow: hidden;
  white-space: nowrap;

  kbd {
    margin-right: 0.15rem;
    color: ${({ theme }) => theme.colors.text[200]};
    font-family: ${MONO};
    font-size: 0.75rem;
  }

  @media (hover: none) {
    visibility: hidden;
  }
`;

const Badge = styled.span`
  display: inline-flex;
  align-items: center;
  flex: none;
  gap: 0.4rem;

  svg {
    width: 15px;
    height: 15px;
    color: ${({ theme }) => theme.colors.success};
  }
`;
