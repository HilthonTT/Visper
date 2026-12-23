import styled from "styled-components";
import { faq } from "@/lib/faq";
import { Lead, PageContent, PageTitle } from "./page-styles";

export const FaqPage = () => (
	<PageContent $width="48rem">
		<PageTitle>Questions, answered</PageTitle>
		<Lead>How Visper works, in short.</Lead>
		<List>
			{faq.map(({ question, answer }, i) => (
				<Item key={question} open={i === 0}>
					<summary>{question}</summary>
					<p>{answer}</p>
				</Item>
			))}
		</List>
	</PageContent>
);

const List = styled.div`
  border-top: 1px solid ${({ theme }) => theme.colors.border};
`;

const Item = styled.details`
  border-bottom: 1px solid ${({ theme }) => theme.colors.border};

  summary {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 1rem;
    padding: 0.95rem 0.25rem;
    border-radius: 8px;
    color: ${({ theme }) => theme.colors.text[100]};
    font-size: 1.1rem;
    font-weight: 550;
    letter-spacing: -0.01em;
    list-style: none;
    cursor: pointer;
  }
  summary::-webkit-details-marker {
    display: none;
  }
  summary:hover {
    color: ${({ theme }) => theme.colors.primary};
  }

  /* A chevron that turns when the answer opens. */
  summary::after {
    content: "";
    flex: none;
    width: 0.55rem;
    height: 0.55rem;
    margin-right: 0.4rem;
    border-right: 2px solid ${({ theme }) => theme.colors.text[300]};
    border-bottom: 2px solid ${({ theme }) => theme.colors.text[300]};
    transform: translateY(-25%) rotate(45deg);
    transition: transform 160ms ease;
  }
  &[open] summary::after {
    transform: translateY(25%) rotate(225deg);
  }

  p {
    max-width: 40rem;
    padding: 0 0.25rem 1.2rem;
    color: ${({ theme }) => theme.colors.text[200]};
    text-wrap: pretty;
  }
`;
