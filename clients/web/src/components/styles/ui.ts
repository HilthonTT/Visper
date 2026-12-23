import styled from "styled-components";
import { MONO } from "./fonts";

/** Clickable command: runs it when pressed. */
export const Chip = styled.button`
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  padding: 0.2rem 0.65rem;
  border-radius: 8px;
  background: ${({ theme }) => theme.colors.surfaceAlt};
  color: ${({ theme }) => theme.colors.primary};
  font-family: ${MONO};
  font-size: 0.85rem;
  line-height: 1.6;
  white-space: nowrap;
  transition: background-color 120ms ease;

  &:hover {
    background: color-mix(in srgb, ${({ theme }) => theme.colors.primary} 18%, ${({ theme }) => theme.colors.surfaceAlt});
  }
`;

export const ChipRow = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
`;

export const Kbd = styled.kbd`
  display: inline-block;
  min-width: 1.8em;
  padding: 0.1rem 0.45rem;
  border: 1px solid ${({ theme }) => theme.colors.border};
  border-bottom-width: 2px;
  border-radius: 6px;
  color: ${({ theme }) => theme.colors.text[100]};
  font-family: ${MONO};
  font-size: 0.75rem;
  line-height: 1.5;
  text-align: center;
`;

export const Muted = styled.span`
  color: ${({ theme }) => theme.colors.text[300]};
`;

export const Subtle = styled.span`
  color: ${({ theme }) => theme.colors.text[200]};
`;

export const Accent = styled.span`
  color: ${({ theme }) => theme.colors.primary};
`;

export const Strong = styled.span`
  color: ${({ theme }) => theme.colors.text[100]};
  font-weight: 700;
`;

/** Heading above a group of output. */
export const SectionLabel = styled.div`
  margin-bottom: 0.6rem;
  color: ${({ theme }) => theme.colors.text[100]};
  font-weight: 600;
`;
