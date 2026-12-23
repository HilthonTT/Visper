import styled from "styled-components";
import { useShell } from "@/contexts/shell-context";
import { CommandChip } from "../command-chip";
import { LogoMark } from "../icons";
import { Button } from "../pages/page-styles";
import { MONO, SANS } from "../styles/fonts";
import { Muted } from "../styles/ui";

const QUICK_START = ["help", "about", "themes", "joinroom"] as const;

/** Stands in for a sealed envelope: what the API stores for the two lines. */
const CIPHERTEXT = `4Zt0mW8xVq2nLcH7yBfUeA9sKdJ3oRgP
bT6iXvE1wQzN5uMhC0aYlS8jFkD2pGr7
9sLx3VbQe6TnYw0cZkJ4hUaM8dRfPi
G2oXtK7vC5yNqB1mWjE`;

export const Welcome = () => {
	const { setPage } = useShell();

	return (
		<Hero data-testid="welcome">
			<Intro>
				<PhoneLogo>
					<LogoMark size={44} />
				</PhoneLogo>
				<Headline>Rooms that forget.</Headline>
				<Tagline>
					Anonymous, end-to-end encrypted chat in your browser or your terminal.
					There is no account to make, and every room deletes itself when it
					expires.
				</Tagline>
				<Actions>
					<Button type="button" onClick={() => setPage("chat")}>
						Start or join a room
					</Button>
					<Button
						as="a"
						$quiet
						href="https://github.com/HilthonTT/Visper"
						target="_blank"
						rel="noopener noreferrer"
					>
						View source
					</Button>
				</Actions>
			</Intro>

			<Exhibit>
				<Side>
					<figcaption>What the room sees</figcaption>
					<Bubble>usual place, 9?</Bubble>
					<Bubble $own>on my way</Bubble>
				</Side>
				<Side $server>
					<figcaption>What the server sees</figcaption>
					<Cipher aria-label="ciphertext">{CIPHERTEXT}</Cipher>
				</Side>
			</Exhibit>

			<Quick>
				<Muted>Or type a command:</Muted>
				{QUICK_START.map((cmd) => (
					<CommandChip key={cmd} command={cmd} />
				))}
			</Quick>
		</Hero>
	);
};

const Hero = styled.section`
  display: grid;
  grid-template-columns: minmax(0, 1.2fr) minmax(0, 1fr);
  align-items: center;
  gap: 3rem 3.5rem;
  margin: 2.5rem 0 2.25rem;
  font-family: ${SANS};

  @media (max-width: 860px) {
    grid-template-columns: minmax(0, 1fr);
    gap: 2rem;
    margin: 1.25rem 0 1.5rem;
  }
`;

const Intro = styled.div`
  min-width: 0;
`;

// The sidebar, and the logo in it, isn't there on phones.
const PhoneLogo = styled.div`
  display: none;
  margin-bottom: 1rem;

  @media (max-width: 640px) {
    display: block;
  }
`;

const Headline = styled.h2`
  color: ${({ theme }) => theme.colors.text[100]};
  font-size: clamp(2.9rem, 5.6vw, 5rem);
  font-weight: 700;
  letter-spacing: -0.03em;
  line-height: 1;
`;

const Tagline = styled.p`
  max-width: 30rem;
  margin-top: 1.4rem;
  color: ${({ theme }) => theme.colors.text[200]};
  font-size: 1.1rem;
  line-height: 1.5;
  text-wrap: pretty;
`;

const Actions = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 0.65rem;
  margin-top: 1.75rem;
`;

// The same two lines twice: readable in the room, sealed on the server.
const Exhibit = styled.figure`
  overflow: hidden;
  min-width: 0;
  border: 1px solid ${({ theme }) => theme.colors.border};
  border-radius: 18px;
`;

const Side = styled.div<{ $server?: boolean }>`
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  padding: 1.1rem 1.25rem 1.3rem;
  background: ${({ theme, $server }) =>
		$server ? theme.colors.body : "transparent"};

  figcaption {
    margin-bottom: 0.35rem;
    color: ${({ theme }) => theme.colors.text[300]};
    font-size: 0.85rem;
  }
`;

const Bubble = styled.div<{ $own?: boolean }>`
  align-self: ${({ $own }) => ($own ? "flex-end" : "flex-start")};
  padding: 0.5rem 0.9rem;
  border-radius: ${({ $own }) =>
		$own ? "16px 16px 4px 16px" : "16px 16px 16px 4px"};
  background: ${({ theme, $own }) =>
		$own ? theme.colors.primary : theme.colors.surfaceAlt};
  color: ${({ theme, $own }) =>
		$own ? theme.colors.onPrimary : theme.colors.text[100]};
`;

const Cipher = styled.pre`
  overflow: hidden;
  color: ${({ theme }) => theme.colors.text[200]};
  font-family: ${MONO};
  font-size: 0.8rem;
  line-height: 1.7;
`;

const Quick = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  grid-column: 1 / -1;
  gap: 0.5rem;

  & > :first-child {
    margin-right: 0.4rem;
  }
`;
