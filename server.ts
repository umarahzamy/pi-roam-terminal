// The terminal plugin on the server: its terminal settings thing registered with the things layer (`thingServer`),
// over its values per thing (`TerminalValues`), seeded once in Pi. Changes merge field by field in the value's
// transaction.

import { defineFacet } from "@earendil-works/pi-roam/v1";
import { thingServer } from "@earendil-works/pi-roam/v1/server";
import {
	DEFAULT_CELL_WIDTH,
	DEFAULT_FONT_SIZE,
	DEFAULT_LINE_HEIGHT,
	FIRST_TERMINAL,
	TerminalKind,
	TerminalValues,
} from "./contract.ts";
import { terminalPlugin } from "./plugin.ts";

/** Each terminal settings thing's values, written by making and changed in the value's transaction. */
const TerminalSettingsValue = terminalPlugin.thingValue(TerminalKind, "values", {
	version: 3,
	schema: TerminalValues,
	empty: FIRST_TERMINAL,
	migrate: (old, from) => {
		if (from === 1) {
			const v1 = old as { font: string };
			return {
				font: v1.font,
				fontSize: DEFAULT_FONT_SIZE,
				lineHeight: DEFAULT_LINE_HEIGHT,
				cellWidth: DEFAULT_CELL_WIDTH,
			};
		}
		const v2 = old as TerminalValues;
		return {
			font: v2.font,
			fontSize: v2.fontSize,
			lineHeight: v2.lineHeight > 0 ? v2.lineHeight : DEFAULT_LINE_HEIGHT,
			cellWidth: v2.cellWidth > 0 ? v2.cellWidth : DEFAULT_CELL_WIDTH,
		};
	},
});

export default defineFacet((host) => {
	thingServer(host, TerminalKind, {
		values: [TerminalSettingsValue],
		implement: ({ thing, self }) => {
			const value = TerminalSettingsValue.at(self, thing);
			const stored = value.value;
			return {
				font: () => self.derive([stored], ([{ font }]) => font),
				fontSize: () => self.derive([stored], ([{ fontSize }]) => fontSize),
				lineHeight: () => self.derive([stored], ([{ lineHeight }]) => lineHeight),
				cellWidth: () => self.derive([stored], ([{ cellWidth }]) => cellWidth),
				configure: async (change, ctx) => {
					let written: TerminalValues = { ...FIRST_TERMINAL };
					await value.update((now) => {
						now.font = change.font ?? now.font;
						now.fontSize = change.fontSize ?? now.fontSize;
						now.lineHeight = change.lineHeight ?? now.lineHeight;
						now.cellWidth = change.cellWidth ?? now.cellWidth;
						written = {
							font: now.font,
							fontSize: now.fontSize,
							lineHeight: now.lineHeight,
							cellWidth: now.cellWidth,
						};
						return now;
					}, ctx);
					return written;
				},
			};
		},
		making: async ({ thing, input }, ctx) => {
			await TerminalSettingsValue.start(
				thing,
				{
					font: input.font ?? FIRST_TERMINAL.font,
					fontSize: input.fontSize ?? FIRST_TERMINAL.fontSize,
					lineHeight: input.lineHeight ?? FIRST_TERMINAL.lineHeight,
					cellWidth: input.cellWidth ?? FIRST_TERMINAL.cellWidth,
				},
				ctx,
			);
		},
	});
});
