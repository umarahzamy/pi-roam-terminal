// Personal preferences owned by the terminal plugin.

import { str } from "@earendil-works/pi-roam/v1";
import { terminalPlugin } from "./plugin.ts";

/** The terminal screen's preferred font family; empty means Pi's default code font stack. */
export const TerminalFont = terminalPlugin.preference("font", {
	version: 1,
	schema: str({ max: 200 }),
	default: "",
});
