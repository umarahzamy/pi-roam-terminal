import assert from "node:assert/strict";
import test from "node:test";
import { isCtrlBracket, terminalFontFamily } from "../terminal-support.ts";

test("font family keeps the default stack as fallback", () => {
	assert.equal(
		terminalFontFamily("JetBrainsMono Nerd Font"),
		'"JetBrainsMono Nerd Font", var(--semantic-typography-code-secondary-font-family)',
	);
	assert.equal(terminalFontFamily("  "), "");
});

test("font family escapes CSS string characters and control characters", () => {
	assert.equal(
		terminalFontFamily('A"B\\C\nD'),
		'"A\\"B\\\\C D", var(--semantic-typography-code-secondary-font-family)',
	);
});

test("Ctrl+[ is the bracket key with Ctrl alone", () => {
	const base = { ctrlKey: true, altKey: false, shiftKey: false, metaKey: false, code: "BracketLeft", key: "[" };
	assert.equal(isCtrlBracket(base), true);
	assert.equal(isCtrlBracket({ ...base, altKey: true }), false);
	assert.equal(isCtrlBracket({ ...base, ctrlKey: false }), false);
	assert.equal(isCtrlBracket({ ...base, code: "KeyC", key: "c" }), false);
});
