import styled from "styled-components";
import { type Command, commands } from "@/lib/commands";
import { CommandChip } from "../command-chip";
import { SANS } from "../styles/fonts";
import { Kbd, SectionLabel, Subtle } from "../styles/ui";

const groups: [string, Command[]][] = [
	["General", commands.filter((c) => !c.special)],
	["Rooms", commands.filter((c) => c.special)],
];

const shortcuts = [
	[["Tab"], "autocomplete a command or theme"],
	[["Ctrl", "I"], "same as Tab"],
	[["↑", "↓"], "walk through previous commands"],
	[["Ctrl", "L"], "clear the terminal"],
] as const;

export const Help = () => (
	<HelpWrapper data-testid="help">
		{groups.map(([label, cmds]) => (
			<section key={label}>
				<SectionLabel>{label}</SectionLabel>
				<Grid>
					{cmds.map(({ cmd, desc }) => (
						<Row key={cmd}>
							<CommandChip command={cmd} />
							<Subtle>{desc}</Subtle>
						</Row>
					))}
				</Grid>
			</section>
		))}

		<Shortcuts>
			<SectionLabel>Shortcuts</SectionLabel>
			<Grid>
				{shortcuts.map(([keys, desc]) => (
					<Row key={desc}>
						<Keys>
							{keys.map((k) => (
								<Kbd key={k}>{k}</Kbd>
							))}
						</Keys>
						<Subtle>{desc}</Subtle>
					</Row>
				))}
			</Grid>
		</Shortcuts>
	</HelpWrapper>
);

const HelpWrapper = styled.div`
  columns: 2 24rem;
  column-gap: 3.5rem;
  margin: 0.9rem 0 1.5rem;
  font-family: ${SANS};
  font-size: 0.95rem;

  section {
    margin-bottom: 1.75rem;
    break-inside: avoid;
  }
`;

const Grid = styled.div`
  display: grid;
  grid-template-columns: 9.5rem 1fr;
  gap: 0.4rem 1rem;
  align-items: center;
  justify-items: start;
`;

/* Children sit directly in the parent grid. */
const Row = styled.div`
  display: contents;
`;

const Keys = styled.span`
  display: inline-flex;
  gap: 0.3rem;
`;

const Shortcuts = styled.section`
  @media (hover: none) {
    display: none;
  }
`;
