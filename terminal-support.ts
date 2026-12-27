// Pure helpers shared by the terminal appearance applicator and the Ctrl+[ remap.

/** The prefix of the built-in terminal screen element (the element whose font is measured). */
export const TERMINAL_SCREEN = "[data-terminal-screen]";
/** The hidden textarea that takes a terminal's keys. */
export const TERMINAL_INPUT = "[data-terminal-input]";
/** The pane of the session's Terminals side entry. */
export const TERMINAL_PANE = "side:pi.terminals.pane";
/** The pane id as a CSS attribute value. */
export const TERMINAL_PANE_SELECTOR = `[data-pane="${TERMINAL_PANE}"]`;
/** Font families offered next to the free-text field. */
export const FONT_SUGGESTIONS = ["JetBrainsMono Nerd Font"] as const;
/** Pi's own code font stack, always the fallback after any selected families. */
export const DEFAULT_FONT_FAMILY = "var(--semantic-typography-code-secondary-font-family)";

/** Cleans control characters out of a CSS font family name. */
function cleanFamilyName(family: string): string {
	let cleaned = "";
	for (const character of family) {
		const code = character.codePointAt(0) ?? 0;
		cleaned += code <= 0x1f || code === 0x7f ? " " : character;
	}
	return cleaned.trim();
}

/**
 * The CSS font-family value for a selected family list: each family (comma-separated, as Windows Terminal takes
 * them) quoted, followed by Pi's default code font stack. Empty or whitespace-only input means no override.
 */
export function terminalFontFamily(family: string): string {
	const names: string[] = [];
	for (const raw of family.split(",")) {
		let name = cleanFamilyName(raw);
		const quoted =
			name.length >= 2 &&
			((name.startsWith('"') && name.endsWith('"')) || (name.startsWith("'") && name.endsWith("'")));
		if (quoted) name = cleanFamilyName(name.slice(1, -1));
		if (name === "") continue;
		const escaped = name.replace(/\\/g, "\\\\").replace(/"/g, '\\"');
		names.push(`"${escaped}"`);
	}
	if (names.length === 0) return "";
	return `${names.join(", ")}, ${DEFAULT_FONT_FAMILY}`;
}

/** Whether a keyboard event is Ctrl+[ on the physical bracket key or the layout's `[` key. */
export function isCtrlBracket(
	event: Pick<KeyboardEvent, "ctrlKey" | "altKey" | "shiftKey" | "metaKey" | "code" | "key">,
): boolean {
	return (
		event.ctrlKey &&
		!event.altKey &&
		!event.shiftKey &&
		!event.metaKey &&
		(event.code === "BracketLeft" || event.key === "[")
	);
}
