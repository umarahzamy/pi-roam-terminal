// The terminal plugin on the server: its personal preferences.

import { defineFacet } from "@earendil-works/pi-roam/v1";
import { Preferences } from "@earendil-works/pi-roam/v1/server/preferences";
import { TerminalFont } from "./preferences.ts";

export default defineFacet((_host, self) => {
	self.contribute(Preferences, [TerminalFont]);
});
