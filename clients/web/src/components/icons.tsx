import type { ReactNode } from "react";
import { useTheme } from "styled-components";
import type { PageId } from "@/contexts/shell-context";

const Icon = ({ children }: { children: ReactNode }) => (
	<svg
		viewBox="0 0 24 24"
		width="20"
		height="20"
		fill="none"
		stroke="currentColor"
		strokeWidth="1.75"
		strokeLinecap="round"
		strokeLinejoin="round"
		aria-hidden="true"
	>
		{children}
	</svg>
);

export const ImageIcon = () => (
	<Icon>
		<rect x="3.5" y="4.5" width="17" height="15" rx="3" />
		<circle cx="9" cy="10" r="1.5" />
		<path d="m4.5 17.5 4.6-4 3.2 2.6 3.4-3.6 4.3 4" />
	</Icon>
);

export const LockIcon = () => (
	<Icon>
		<rect x="5" y="10.5" width="14" height="9.5" rx="2.5" />
		<path d="M8 10.5V8a4 4 0 0 1 8 0v2.5" />
	</Icon>
);

/** The navigation icon of each page. */
export const pageIcons: Record<PageId, ReactNode> = {
	terminal: (
		<Icon>
			<path d="m5 7.5 5 4.5-5 4.5M12.5 17H19" />
		</Icon>
	),
	chat: (
		<Icon>
			<path d="M8 4.5h8A4.5 4.5 0 0 1 20.5 9v3.5A4.5 4.5 0 0 1 16 17h-4.5L7 20.5V17a4 4 0 0 1-3.5-4.2V9A4.5 4.5 0 0 1 8 4.5Z" />
		</Icon>
	),
	join: (
		<Icon>
			<path d="M20.5 3.5 10.5 13.5M20.5 3.5l-6 17-4-7-7-4 17-6Z" />
		</Icon>
	),
	faq: (
		<Icon>
			<circle cx="12" cy="12" r="8.5" />
			<path d="M9.7 9.6a2.4 2.4 0 1 1 3.5 2.1c-.8.4-1.2.9-1.2 1.7M12 16.3v.1" />
		</Icon>
	),
	settings: (
		<Icon>
			<path d="M4 7.5h9M17.5 7.5H20M4 16.5h2.5M11 16.5h9" />
			<circle cx="15.25" cy="7.5" r="2.25" />
			<circle cx="8.75" cy="16.5" r="2.25" />
		</Icon>
	),
};

/** The logo: a V whose right arm breaks into terminal rows and is gone. */
export const LogoMark = ({ size = 30 }: { size?: number }) => {
	const { colors } = useTheme();

	return (
		<svg viewBox="9 9 110 110" width={size} height={size} aria-hidden="true">
			<path
				d="M10 22H41L64 74.3L69.4 62H100.4L81 106H47Z"
				fill={colors.primary}
			/>
			<path
				d="M78.2 42H109.2L103.9 54H72.9ZM83.9 29H114.9L112.3 35H81.3ZM87 22H118L116.9 24.5H85.9Z"
				fill={colors.secondary}
			/>
		</svg>
	);
};
