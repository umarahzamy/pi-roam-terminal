// The terminal plugin on the server: its terminal settings thing registered with the things layer (`thingServer`),
// over its values per thing (`TerminalValues`), seeded once in Pi. Changes merge field by field in the value's
// transaction.

import { readFileSync } from "node:fs";
import { pluginFile } from "@earendil-works/chord/plugins";
import { contribute, defineFacet } from "@earendil-works/pi-roam/v1";
import { Http, type HttpResponse, thingServer } from "@earendil-works/pi-roam/v1/server";
import {
	DEFAULT_CELL_WIDTH,
	DEFAULT_FONT_SIZE,
	DEFAULT_LINE_HEIGHT,
	FIRST_TERMINAL,
	FONTS_PATH,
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

/** How long browsers may cache the plugin's font stylesheet, files and license (as Pi caches its page fonts). */
const FONT_CACHE = "public, max-age=86400";

/** The plugin's bundled JetBrainsMono Nerd Font assets, served under `FONTS_PATH`. */
const FONT_ASSETS: Readonly<Record<string, { readonly mime: string; readonly file: string }>> = {
	"jetbrains-mono-nerd.css": { mime: "text/css; charset=utf-8", file: "jetbrains-mono-nerd.css" },
	"licenses/OFL.txt": { mime: "text/plain; charset=utf-8", file: "licenses/OFL.txt" },
	"files/JetBrainsMonoNerdFont-Regular.woff2": {
		mime: "font/woff2",
		file: "files/JetBrainsMonoNerdFont-Regular.woff2",
	},
	"files/JetBrainsMonoNerdFont-Bold.woff2": {
		mime: "font/woff2",
		file: "files/JetBrainsMonoNerdFont-Bold.woff2",
	},
	"files/JetBrainsMonoNerdFont-Italic.woff2": {
		mime: "font/woff2",
		file: "files/JetBrainsMonoNerdFont-Italic.woff2",
	},
	"files/JetBrainsMonoNerdFont-BoldItalic.woff2": {
		mime: "font/woff2",
		file: "files/JetBrainsMonoNerdFont-BoldItalic.woff2",
	},
	"files/JetBrainsMonoNerdFontMono-Regular.woff2": {
		mime: "font/woff2",
		file: "files/JetBrainsMonoNerdFontMono-Regular.woff2",
	},
	"files/JetBrainsMonoNerdFontMono-Bold.woff2": {
		mime: "font/woff2",
		file: "files/JetBrainsMonoNerdFontMono-Bold.woff2",
	},
	"files/JetBrainsMonoNerdFontMono-Italic.woff2": {
		mime: "font/woff2",
		file: "files/JetBrainsMonoNerdFontMono-Italic.woff2",
	},
	"files/JetBrainsMonoNerdFontMono-BoldItalic.woff2": {
		mime: "font/woff2",
		file: "files/JetBrainsMonoNerdFontMono-BoldItalic.woff2",
	},
};

/** The font assets read once when the server loads this plugin, with their public routes. */
const fontRoutes: Record<string, { readonly public: true; readonly handler: () => Promise<HttpResponse> }> = {};
for (const [path, { mime, file }] of Object.entries(FONT_ASSETS)) {
	const bytes = readFileSync(pluginFile(`fonts/${file}`));
	fontRoutes[`GET ${FONTS_PATH}/${path}`] = {
		public: true,
		handler: async () => ({
			kind: "bytes",
			mime,
			size: bytes.length,
			inline: true,
			read: async (offset, length) => bytes.subarray(offset, offset + length),
			headers: { "Cache-Control": FONT_CACHE },
		}),
	};
}

export default defineFacet((host) => {
	contribute(host, terminalPlugin.id("fonts"), (self) => {
		self.contribute(Http, { routes: fontRoutes });
	});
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
