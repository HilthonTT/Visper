import { describe, expect, it } from "vitest";
import themes, { getTheme, themeNames } from "./themes";

/** WCAG contrast ratio of two #rrggbb colours. */
function contrast(a: string, b: string): number {
	const luminance = (hex: string) => {
		const [r, g, b] = [1, 3, 5]
			.map((i) => Number.parseInt(hex.slice(i, i + 2), 16) / 255)
			.map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
		return 0.2126 * r + 0.7152 * g + 0.0722 * b;
	};
	const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
	return (hi + 0.05) / (lo + 0.05);
}

describe("theme colours", () => {
	it.each(themeNames)("%s text is readable on its backgrounds", (name) => {
		const { text, body, surfaceAlt, ...c } = themes[name].colors;
		const { primary, secondary, success, warning, danger } = c;
		const inks = { ...text, primary, secondary, success, warning, danger };
		for (const [ink, colour] of Object.entries(inks)) {
			for (const bg of [body, surfaceAlt]) {
				expect(contrast(colour, bg), `${ink} on ${bg}`).toBeGreaterThan(4.49);
			}
		}
	});
});

describe("getTheme", () => {
	it("returns known themes", () => {
		expect(getTheme("ubuntu")).toBe(themes.ubuntu);
		expect(themeNames).toContain("dark");
	});

	it("returns undefined for unknown or inherited names", () => {
		expect(getTheme("nope")).toBeUndefined();
		expect(getTheme("constructor")).toBeUndefined();
		expect(getTheme(null)).toBeUndefined();
	});
});
