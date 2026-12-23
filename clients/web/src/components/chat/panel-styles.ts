import styled from "styled-components";
import { MONO } from "../styles/fonts";

/* Shared by the panels that open under the room's toolbar. */

export const Panel = styled.section`
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  margin: 0.9rem 1.25rem 0;
  padding: 1rem 1.15rem;
  border-radius: 14px;
  background: ${({ theme }) => theme.colors.surfaceAlt};

  @media (max-width: 640px) {
    margin: 0.6rem 0.75rem 0;
  }
`;

export const Row = styled.div`
  display: grid;
  grid-template-columns: 6.5rem minmax(0, 1fr) auto;
  align-items: center;
  gap: 0.25rem 1rem;

  @media (max-width: 600px) {
    grid-template-columns: minmax(0, 1fr) auto;

    & > :first-child {
      grid-column: 1 / -1;
    }
  }
`;

export const Label = styled.span`
  overflow: hidden;
  color: ${({ theme }) => theme.colors.text[200]};
  text-overflow: ellipsis;
  white-space: nowrap;
`;

export const Value = styled.code<{ $tone?: "warning" }>`
  overflow-wrap: anywhere;
  color: ${({ theme, $tone }) =>
		$tone === "warning" ? theme.colors.warning : theme.colors.text[100]};
  font-family: ${MONO};
  font-size: 0.9rem;
`;

export const Note = styled.p`
  flex: 1 1 18rem;
  max-width: 42rem;
  color: ${({ theme }) => theme.colors.text[200]};
  font-size: 0.9rem;
`;

export const Footer = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  justify-content: space-between;
  gap: 0.75rem 1.5rem;
`;

export const Buttons = styled.div`
  display: flex;
  gap: 0.5rem;
  margin-left: auto;
`;

export const SmallButton = styled.button<{ $tone?: "primary" | "danger" }>`
  padding: 0.3rem 0.75rem;
  border: 1px solid
    ${({ theme, $tone }) =>
			$tone === "primary" ? "transparent" : theme.colors.border};
  border-radius: 8px;
  background: ${({ theme, $tone }) =>
		$tone === "primary" ? theme.colors.primary : "transparent"};
  color: ${({ theme, $tone }) =>
		$tone === "primary"
			? theme.colors.onPrimary
			: $tone === "danger"
				? theme.colors.danger
				: theme.colors.text[100]};
  font-size: 0.875rem;
  font-weight: 500;
  white-space: nowrap;

  &:hover:not(:disabled) {
    border-color: ${({ theme, $tone }) =>
			$tone === "danger" ? theme.colors.danger : theme.colors.primary};
  }

  &:disabled {
    opacity: 0.5;
    cursor: not-allowed;
  }
`;
