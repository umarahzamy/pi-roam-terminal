// The plugin's texts.

import { terminalPlugin } from "./plugin.ts";

/** The plugin's messages, by key. */
export const messages = terminalPlugin.messages({
	en: {
		title: "Terminal",
		tickRead: "Read terminal settings",
		tickEdit: "Change terminal settings",
		fontLabel: "Terminal font",
		fontDescription:
			"Font family for Pi Roam's terminal screens. Leave empty for Pi's default code font; it stays the fallback.",
		fontPlaceholder: "Pi default",
		note: "Applies to every terminal on this Pi. Open terminals re-measure when the font changes.",
		observer: "Terminal enhancements",
	},
});
