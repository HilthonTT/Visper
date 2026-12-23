import { useContext } from "react";
import styled, { type DefaultTheme, useTheme } from "styled-components";
import { useShell } from "@/contexts/shell-context";
import { themeContext } from "@/hooks/use-theme";
import { companions, getCompanion } from "@/lib/companions";
import themes, { themeNames } from "@/lib/themes";
import { Lead, PageContent, PageTitle, SectionTitle } from "./page-styles";

export const SettingsPage = () => {
	const { companionId, setCompanionId } = useShell();
	const switchTheme = useContext(themeContext);
	const active = useTheme();
	const selected = getCompanion(companionId);

	return (
		<PageContent $width="56rem">
			<PageTitle>Settings</PageTitle>
			<Lead>Saved in this browser only.</Lead>

			<SectionTitle>Theme</SectionTitle>
			<Themes>
				{themeNames.map((name) => (
					<Swatch
						key={name}
						type="button"
						$preview={themes[name]}
						aria-pressed={active.name === name}
						onClick={() => switchTheme?.(themes[name])}
					>
						<Sample aria-hidden="true">
							<i />
							<i />
							<i />
						</Sample>
						{name}
					</Swatch>
				))}
			</Themes>

			<SectionTitle>Companion</SectionTitle>
			<Companions role="radiogroup" aria-label="Companion">
				{companions.map((c) => (
					<Option
						key={c.id}
						type="button"
						role="radio"
						aria-checked={c.id === selected.id}
						onClick={() => setCompanionId(c.id)}
					>
						<img src={c.src} alt="" />
						<span>
							<strong>{c.title}</strong>
							{c.description}
						</span>
					</Option>
				))}
			</Companions>
		</PageContent>
	);
};

const Themes = styled.div`
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(10.5rem, 1fr));
  gap: 0.75rem;
  margin: 0.75rem 0 2.75rem;
`;

/* Each swatch is drawn in its own theme, not the active one. */
const Swatch = styled.button<{ $preview: DefaultTheme }>`
  padding: 0.75rem 0.85rem 0.6rem;
  border: 1px solid ${({ $preview }) => $preview.colors.border};
  border-radius: 14px;
  background: ${({ $preview }) => $preview.colors.surface};
  color: ${({ $preview }) => $preview.colors.text[100]};
  font-size: 0.9rem;
  font-weight: 500;
  text-align: left;

  i {
    background: ${({ $preview }) => $preview.colors.surfaceAlt};
  }
  i:nth-child(2) {
    background: ${({ $preview }) => $preview.colors.primary};
  }
  i:nth-child(3) {
    background: ${({ $preview }) => $preview.colors.secondary};
  }

  &:hover {
    border-color: ${({ $preview }) => $preview.colors.primary};
  }

  /* In the active theme's colour, to stand out from the page. */
  &[aria-pressed="true"] {
    outline: 2px solid ${({ theme }) => theme.colors.primary};
    outline-offset: 2px;
  }
`;

// A tiny conversation.
const Sample = styled.span`
  display: flex;
  flex-direction: column;
  gap: 0.3rem;
  margin-bottom: 0.7rem;

  i {
    width: 62%;
    height: 0.8rem;
    border-radius: 7px 7px 7px 2px;
  }
  i:nth-child(2) {
    align-self: flex-end;
    width: 48%;
    border-radius: 7px 7px 2px 7px;
  }
  i:nth-child(3) {
    width: 34%;
  }
`;

const Companions = styled.div`
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 18rem), 1fr));
  gap: 0.75rem;
  margin-top: 0.75rem;
`;

const Option = styled.button`
  display: flex;
  align-items: center;
  gap: 1rem;
  overflow: hidden;
  padding: 0.75rem 1rem 0 0.75rem;
  border: 1px solid transparent;
  border-radius: 14px;
  background: ${({ theme }) => theme.colors.surfaceAlt};
  color: ${({ theme }) => theme.colors.text[200]};
  text-align: left;

  img {
    flex: none;
    width: 7rem;
    height: 7rem;
    object-fit: contain;
    object-position: bottom;
  }

  span {
    padding-bottom: 0.75rem;
  }

  strong {
    display: block;
    color: ${({ theme }) => theme.colors.text[100]};
    font-weight: 600;
  }

  &:hover {
    border-color: ${({ theme }) => theme.colors.primary};
  }

  &[aria-checked="true"] {
    outline: 2px solid ${({ theme }) => theme.colors.primary};
    outline-offset: 2px;
  }
`;
