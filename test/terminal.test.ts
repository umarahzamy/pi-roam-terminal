import assert from "node:assert/strict";
import { readFileSync, statSync } from "node:fs";
import test from "node:test";
import { fileURLToPath } from "node:url";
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

test("font family takes a comma-separated list, trimming and quoting each family", () => {
	assert.equal(
		terminalFontFamily("JetBrainsMono Nerd Font, Niphra Mono"),
		'"JetBrainsMono Nerd Font", "Niphra Mono", var(--semantic-typography-code-secondary-font-family)',
	);
	assert.equal(
		terminalFontFamily(" \"JetBrainsMono Nerd Font\", , 'Niphra Mono' "),
		'"JetBrainsMono Nerd Font", "Niphra Mono", var(--semantic-typography-code-secondary-font-family)',
	);
	assert.equal(terminalFontFamily(" , "), "");
});

test("bundled JetBrainsMono Nerd Font stylesheet names the shipped files and license", () => {
	const root = new URL("../fonts/", import.meta.url);
	const css = readFileSync(new URL("jetbrains-mono-nerd.css", root), "utf8");
	assert.match(css, /font-family: "JetBrainsMono Nerd Font";/);
	assert.match(css, /font-family: "JetBrainsMono Nerd Font Mono";/);
	const files = [...css.matchAll(/url\("\.\/files\/([^"]+\.woff2)"\)/g)].map((match) => match[1]);
	assert.equal(files.length, 8);
	for (const file of files) {
		assert.ok(statSync(fileURLToPath(new URL(`files/${file}`, root))).size > 100_000, file);
	}
	assert.match(readFileSync(new URL("licenses/OFL.txt", root), "utf8"), /SIL Open Font License/);
});

test("Ctrl+[ is the bracket key with Ctrl alone", () => {
	const base = { ctrlKey: true, altKey: false, shiftKey: false, metaKey: false, code: "BracketLeft", key: "[" };
	assert.equal(isCtrlBracket(base), true);
	assert.equal(isCtrlBracket({ ...base, altKey: true }), false);
	assert.equal(isCtrlBracket({ ...base, ctrlKey: false }), false);
	assert.equal(isCtrlBracket({ ...base, code: "KeyC", key: "c" }), false);
});
