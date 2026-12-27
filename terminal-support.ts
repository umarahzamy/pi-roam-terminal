// Pure helpers shared by the terminal font applicator and Ctrl+[ remap.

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
/** Pi's own code font stack, always the fallback after a selected family. */
export const DEFAULT_FONT_FAMILY = "var(--semantic-typography-code-secondary-font-family)";

/**
 * The CSS font-family value for a selected family: the family quoted, followed by Pi's default code font stack.
 * Empty or whitespace-only input means no override.
 */
export function terminalFontFamily(family: string): string {
	let cleaned = "";
	for (const character of family) {
		const code = character.codePointAt(0) ?? 0;
		cleaned += code <= 0x1f || code === 0x7f ? " " : character;
	}
	const trimmed = cleaned.trim();
	if (trimmed === "") return "";
	const escaped = trimmed.replace(/\\/g, "\\\\").replace(/"/g, '\\"');
	return `"${escaped}", ${DEFAULT_FONT_FAMILY}`;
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
