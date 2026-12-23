import styled, { css } from "styled-components";
import { MONO } from "../styles/fonts";

export const PageContent = styled.section<{ $width?: string }>`
  width: min(100%, ${({ $width }) => $width ?? "44rem"});
  margin: 0 auto;
  padding: 3.5rem 2rem 4rem;

  @media (max-width: 640px) {
    padding: 1.75rem 1.1rem 2.5rem;
  }
`;

export const PageTitle = styled.h2`
  margin-bottom: 0.6rem;
  color: ${({ theme }) => theme.colors.text[100]};
  font-size: clamp(1.75rem, 3.5vw, 2.4rem);
  font-weight: 650;
  letter-spacing: -0.02em;
  line-height: 1.1;
`;

export const SectionTitle = styled.h3`
  margin-bottom: 0.35rem;
  color: ${({ theme }) => theme.colors.text[100]};
  font-size: 1.2rem;
  font-weight: 600;
  letter-spacing: -0.015em;
  line-height: 1.3;
`;

export const Lead = styled.p`
  max-width: 36rem;
  margin-bottom: 2.25rem;
  color: ${({ theme }) => theme.colors.text[200]};
  font-size: 1.05rem;
  text-wrap: pretty;
`;

/** A raised group of controls. */
export const Card = styled.div`
  padding: 1.5rem;
  border-radius: 16px;
  background: ${({ theme }) => theme.colors.surfaceAlt};
`;

export const FieldLabel = styled.span`
  display: block;
  margin-bottom: 0.4rem;
  color: ${({ theme }) => theme.colors.text[100]};
  font-size: 0.9rem;
  font-weight: 500;
`;

const field = css`
  width: 100%;
  min-height: 2.75rem;
  padding: 0.5rem 0.85rem;
  border: 1px solid ${({ theme }) => theme.colors.border};
  border-radius: 10px;
  background: ${({ theme }) => theme.colors.surface};
  color: ${({ theme }) => theme.colors.text[100]};
  transition: border-color 120ms ease, box-shadow 120ms ease;

  &:focus-visible {
    border-color: ${({ theme }) => theme.colors.primary};
    outline: none;
    box-shadow: 0 0 0 3px color-mix(in srgb, ${({ theme }) => theme.colors.primary} 25%, transparent);
  }
`;

/** Text field; `aria-invalid` colours it, `$code` sets what is typed in mono. */
export const TextField = styled.input<{ $code?: boolean }>`
  ${field}

  ${({ $code }) => $code && `&:not(:placeholder-shown) { font-family: ${MONO}; font-size: 0.9rem; }`}

  &[aria-invalid="true"] {
    border-color: ${({ theme }) => theme.colors.danger};
  }
`;

export const SelectField = styled.select`
  ${field}
  font: inherit;
`;

export const Button = styled.button<{ $quiet?: boolean }>`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.5rem;
  min-height: 2.75rem;
  padding: 0.5rem 1.15rem;
  border: 1px solid
    ${({ theme, $quiet }) => ($quiet ? theme.colors.border : "transparent")};
  border-radius: 10px;
  background: ${({ theme, $quiet }) =>
		$quiet ? "transparent" : theme.colors.primary};
  color: ${({ theme, $quiet }) =>
		$quiet ? theme.colors.text[100] : theme.colors.onPrimary};
  font-weight: 600;
  text-decoration: none;
  white-space: nowrap;
  transition: background-color 120ms ease, border-color 120ms ease;

  &:hover:not(:disabled) {
    ${({ theme, $quiet }) =>
			$quiet
				? `border-color: ${theme.colors.primary};`
				: `background: color-mix(in srgb, ${theme.colors.primary} 86%, ${theme.colors.text[100]});`}
  }

  &:disabled {
    opacity: 0.5;
    cursor: not-allowed;
  }
`;
