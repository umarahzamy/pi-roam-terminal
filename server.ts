// The terminal plugin on the server: its terminal settings thing registered with the things layer (`thingServer`),
// over its values per thing (`TerminalValues`), seeded once in Pi. Changes merge field by field in the value's
// transaction.

import { defineFacet } from "@earendil-works/pi-roam/v1";
import { thingServer } from "@earendil-works/pi-roam/v1/server";
import { FIRST_TERMINAL, TerminalKind, TerminalValues } from "./contract.ts";
import { terminalPlugin } from "./plugin.ts";

/** Each terminal settings thing's values, written by making and changed in the value's transaction. */
const TerminalSettingsValue = terminalPlugin.thingValue(TerminalKind, "settings", {
	version: 1,
	schema: TerminalValues,
	empty: FIRST_TERMINAL,
});

export default defineFacet((host) => {
	thingServer(host, TerminalKind, {
		values: [TerminalSettingsValue],
		implement: ({ thing, self }) => {
			const value = TerminalSettingsValue.at(self, thing);
			const stored = value.value;
			return {
				font: () => self.derive([stored], ([{ font }]) => font),
				configure: async (change, ctx) => {
					let written: TerminalValues = { ...FIRST_TERMINAL };
					await value.update((now) => {
						now.font = change.font ?? now.font;
						written = { font: now.font };
						return now;
					}, ctx);
					return written;
				},
			};
		},
		making: async ({ thing, input }, ctx) => {
			await TerminalSettingsValue.start(thing, { font: input.font ?? FIRST_TERMINAL.font }, ctx);
		},
	});
});
