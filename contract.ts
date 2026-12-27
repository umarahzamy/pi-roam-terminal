// The terminal settings kind: one global settings thing seeded in Pi (no make), read by the terminal enhancements on
// the page and edited from its Settings face. Data only: every facet imports it.

import { admin, editor, type IdOf, method, obj, opt, type Static, str, viewer } from "@earendil-works/pi-roam/v1";
import { messages } from "./messages.ts";
import { terminalPlugin } from "./plugin.ts";

/** A selected terminal font family; empty means Pi's default code font. */
export const FontFamily = str({ max: 200 });

/** The terminal settings' values. */
export const TerminalValues = obj({
	font: FontFamily,
});

/** The terminal settings' values (see `TerminalValues`). */
export type TerminalValues = Static<typeof TerminalValues>;

/** The fields of a change of terminal settings; each field given replaces its own. */
export const TerminalChange = obj({
	font: opt(FontFamily),
});

/** What a make hands over: each field left out takes the kind's first state. */
export const TerminalInput = obj({
	font: opt(FontFamily),
});

/** The kind's first values: Pi's default terminal font. */
export const FIRST_TERMINAL: TerminalValues = { font: "" };

/** The global terminal settings: seeded once in Pi and edited with Edit. */
export const TerminalKind = terminalPlugin.thing("settings", {
	version: 1,
	state: { font: str() },
	methods: {
		// The font given set in its value's transaction, the rest kept. Answers the values then.
		configure: method(TerminalChange, TerminalValues),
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
	input: TerminalInput,
	seed: { name: "Terminal", input: {} },
});

/** A terminal settings thing's id. */
export type TerminalId = IdOf<typeof TerminalKind>;

/** A terminal settings thing's id as a schema (see `TerminalKind`). */
export const TerminalId = str<TerminalId>();
