// The terminal settings kind: one global settings thing seeded in Pi (no make), read by the terminal enhancements on
// the page and edited from its Settings face. Data only: every facet imports it.

import {
	admin,
	editor,
	type IdOf,
	int,
	method,
	num,
	obj,
	opt,
	type Static,
	str,
	viewer,
} from "@earendil-works/pi-roam/v1";
import { messages } from "./messages.ts";
import { terminalPlugin } from "./plugin.ts";

/** A selected terminal font family (a comma-separated list of families); empty means Pi's default code font. */
export const FontFamily = str({ max: 200 });

/** A font size in pixels; the default is 14. */
export const FontSize = int({ min: 8, max: 128 });

/** A line height multiplier of the font size. */
export const LineHeight = num({ min: 0, max: 10 });

/** A cell width multiplier of the font size. */
export const CellWidth = num({ min: 0, max: 10 });

/** The default font size in pixels: Pi's code font size. */
export const DEFAULT_FONT_SIZE = 14;

/** The default line height multiplier (Windows Terminal's typical default). */
export const DEFAULT_LINE_HEIGHT = 1.2;

/** The default cell width multiplier (Windows Terminal's typical default). */
export const DEFAULT_CELL_WIDTH = 0.6;

// Version 1: only the font family. Kept exact so the stored thing and values migrate to version 2.
const TerminalValuesV1 = obj({
	font: FontFamily,
});
const TerminalChangeV1 = obj({
	font: opt(FontFamily),
});
const TerminalInputV1 = obj({
	font: opt(FontFamily),
});
const TerminalKindV1 = terminalPlugin.thing("settings", {
	version: 1,
	state: { font: str() },
	methods: {
		configure: method(TerminalChangeV1, TerminalValuesV1),
	},
	ticks: {
		read: {
			label: messages.message("tickRead"),
			gives: ["font"],
			atLeast: viewer,
		},
		edit: {
			label: messages.message("tickEdit"),
			gives: ["read", "configure"],
			atLeast: { people: editor, agents: admin },
		},
	},
	input: TerminalInputV1,
	seed: { name: "Terminal", input: {} },
});

/** The terminal settings' values. */
export const TerminalValues = obj({
	font: FontFamily,
	fontSize: int(),
	lineHeight: num(),
	cellWidth: num(),
});

/** The terminal settings' values (see `TerminalValues`). */
export type TerminalValues = Static<typeof TerminalValues>;

/** The fields of a change of terminal settings; each field given replaces its own. */
export const TerminalChange = obj({
	font: opt(FontFamily),
	fontSize: opt(FontSize),
	lineHeight: opt(LineHeight),
	cellWidth: opt(CellWidth),
});

/** What a make hands over: each field left out takes the kind's first state. */
export const TerminalInput = obj({
	font: opt(FontFamily),
	fontSize: opt(int()),
	lineHeight: opt(num()),
	cellWidth: opt(num()),
});

/** The kind's first values: JetBrains Mono Nerd Font suggested, 14px, line height 1.2 and cell width 0.6. */
export const FIRST_TERMINAL: TerminalValues = {
	font: "",
	fontSize: DEFAULT_FONT_SIZE,
	lineHeight: DEFAULT_LINE_HEIGHT,
	cellWidth: DEFAULT_CELL_WIDTH,
};

/** The global terminal settings, version 2: font family, size, line height and cell width. Seeded once in Pi. */
export const TerminalKind = TerminalKindV1.evolve(
	(e) =>
		e
			.addState("fontSize", int())
			.addState("lineHeight", num())
			.addState("cellWidth", num())
			.method("configure", TerminalChange, TerminalValues)
			.changeTick("read", { gives: ["font", "fontSize", "lineHeight", "cellWidth"] }),
	{ input: TerminalInput },
);

/** The plugin's public font assets route (`/x/umarahzamy.terminal/fonts`). */
export const FONTS_PATH = terminalPlugin.route("fonts");

/** A terminal settings thing's id. */
export type TerminalId = IdOf<typeof TerminalKind>;

/** A terminal settings thing's id as a schema (see `TerminalKind`). */
export const TerminalId = str<TerminalId>();
