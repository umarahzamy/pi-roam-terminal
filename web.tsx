// Terminal enhancements on the page: a terminal font preference with Pi's code font as the fallback, focusing the
// terminal input when its tab is chosen, and Ctrl+[ sending Escape to the focused terminal.

import type { SessionId } from "@earendil-works/pi-roam/v1";
import { defineFacet, Translations } from "@earendil-works/pi-roam/v1";
import { ErrorLine, InputRow, plugin, TerminalIcon, useAction, useMessages } from "@earendil-works/pi-roam/v1/web";
import { type PreferenceControlProps, preferenceView, usePreference } from "@earendil-works/pi-roam/v1/web/preferences";
import { SessionParts, type SideCommandsProps, sidePart } from "@earendil-works/pi-roam/v1/web/transcript";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import { messages } from "./messages.ts";
import { TerminalFont } from "./preferences.ts";
import {
	FONT_SUGGESTIONS,
	isCtrlBracket,
	TERMINAL_INPUT,
	TERMINAL_PANE,
	terminalFontFamily,
} from "./terminal-support.ts";

/** The plugin's web names and its invisible side entry whose commands component runs inside a session view. */
const terminalWeb = plugin("umarahzamy.terminal");
const TweaksPart = terminalWeb.sidePart<undefined>("tweaks");

/** The style element holding the chosen terminal font rule. Its rule falls back to Pi's code font stack. */
const FONT_STYLE_ATTR = "data-umarahzamy-terminal-font";
/** How many session views are applying the font style; only the last one leaving removes it. */
let fontViews = 0;

/** The font rule for the document: empty removes the style, so the built-in terminal font applies again. */
function setDocumentFontStyle(family: string): void {
	const existing = document.head.querySelector<HTMLStyleElement>(`style[${FONT_STYLE_ATTR}]`);
	const css = terminalFontFamily(family);
	if (css === "") {
		existing?.remove();
		return;
	}
	const style = existing ?? document.createElement("style");
	style.setAttribute(FONT_STYLE_ATTR, family.trim());
	style.textContent = `:root [data-terminal-screen] { font-family: ${css}; }`;
	if (existing === null) document.head.append(style);
}

/** The session frame of `session` in this document. */
function frameOf(session: SessionId): HTMLElement | null {
	for (const frame of document.querySelectorAll<HTMLElement>("[data-coding-session]")) {
		if (frame.dataset.codingSession === session) return frame;
	}
	return null;
}

/** The visible, writable terminal input in the focused terminal pane of `frame`. */
function terminalInput(frame: HTMLElement | null): HTMLTextAreaElement | null {
	const root = frame ?? document;
	for (const body of root.querySelectorAll<HTMLElement>(`[data-pane-body][data-pane="${TERMINAL_PANE}"]`)) {
		if (body.getClientRects().length === 0) continue;
		const input = body.querySelector<HTMLTextAreaElement>(TERMINAL_INPUT);
		if (input !== null && !input.readOnly && input.getClientRects().length > 0) return input;
	}
	return null;
}

/** The session of `element`, from its frame's data attribute. */
function sessionOf(element: Element): string | undefined {
	return element.closest<HTMLElement>("[data-coding-session]")?.dataset.codingSession;
}

/**
 * Re-measures a shown terminal's font through its own ResizeObserver: the content box is narrowed by a sub-cell pixel
 * for one frame (which measures the cell again), then restored. Hidden terminals measure when their box appears.
 */
function nudgeRemeasure(screen: HTMLElement): void {
	if (screen.clientWidth === 0 || screen.clientHeight === 0) return;
	if (screen.dataset.umarahzamyNudged !== undefined) return;
	screen.dataset.umarahzamyNudged = "";
	const before = screen.style.getPropertyValue("inline-size");
	const priority = screen.style.getPropertyPriority("inline-size");
	screen.style.setProperty("inline-size", "calc(100% - 1px)");
	requestAnimationFrame(() => {
		requestAnimationFrame(() => {
			if (before === "") screen.style.removeProperty("inline-size");
			else screen.style.setProperty("inline-size", before, priority);
			delete screen.dataset.umarahzamyNudged;
		});
	});
}

/** Applies a terminal font to every terminal screen already in the document, re-measuring shown ones if asked. */
function applyTerminalFont(family: string, remeasure: boolean): void {
	setDocumentFontStyle(family);
	if (remeasure) {
		for (const screen of document.querySelectorAll<HTMLElement>("[data-terminal-screen]")) nudgeRemeasure(screen);
	}
}

/** Mounted with the session view's commands: applies the font preference and adds the input key/tab behaviors. */
function TerminalTweaks({ session }: SideCommandsProps<undefined>) {
	const [font] = usePreference(TerminalFont);
	const appliedFont = useRef<string | undefined>(undefined);
	// Apply on mount and whenever the preference changes. The style is enough for newly mounted terminals; shown ones
	// need their cell size measured again only when the font actually changed (or a saved font is picked up at mount).
	useEffect(() => {
		const previous = appliedFont.current;
		appliedFont.current = font;
		const remeasure = previous === undefined ? font !== "" : previous !== font;
		applyTerminalFont(font, remeasure);
	}, [font]);
	useEffect(() => {
		fontViews += 1;
		return () => {
			fontViews -= 1;
			if (fontViews === 0) document.head.querySelector<HTMLStyleElement>(`style[${FONT_STYLE_ATTR}]`)?.remove();
		};
	}, []);
	// Ctrl+[ becomes an Escape key pressed in the terminal's own input, before Pi's terminal listener encodes it.
	useEffect(() => {
		const keydown = (event: KeyboardEvent) => {
			if (!isCtrlBracket(event)) return;
			const target = event.target;
			if (!(target instanceof HTMLTextAreaElement) || !target.matches(TERMINAL_INPUT)) return;
			if (sessionOf(target) !== session) return;
			event.preventDefault();
			event.stopImmediatePropagation();
			target.dispatchEvent(
				new KeyboardEvent("keydown", {
					key: "Escape",
					code: "Escape",
					bubbles: false,
					cancelable: true,
					composed: true,
					repeat: event.repeat,
				}),
			);
		};
		window.addEventListener("keydown", keydown, true);
		return () => window.removeEventListener("keydown", keydown, true);
	}, [session]);
	// Choosing the Terminals tab changes the layout's focused pane, but leaves DOM focus on the tab button. Put it in
	// the terminal's input once the click has done its work, unless the terminal is read-only.
	useEffect(() => {
		const click = (event: MouseEvent) => {
			if (event.button !== 0) return;
			const target = event.target instanceof Element ? event.target : null;
			if (target === null || target.closest("[data-pane-close]") !== null) return;
			const tab = target.closest<HTMLElement>("[data-pane-tab]");
			if (tab?.dataset.paneTab !== TERMINAL_PANE) return;
			if (sessionOf(tab) !== session) return;
			const focusWhenReady = (attempt: number) => {
				const input = terminalInput(frameOf(session));
				if (input !== null) {
					input.focus({ preventScroll: true });
					return;
				}
				if (attempt < 3) requestAnimationFrame(() => focusWhenReady(attempt + 1));
			};
			window.setTimeout(() => focusWhenReady(0), 0);
		};
		window.addEventListener("click", click, true);
		return () => window.removeEventListener("click", click, true);
	}, [session]);
	return null;
}

/** The terminal font preference row: a free-text field with the Nerd Font suggestion, saved on Enter or blur. */
function TerminalFontPicker({ label, description }: PreferenceControlProps) {
	const { t } = useMessages(messages);
	const [font, setFont] = usePreference(TerminalFont);
	const [text, setText] = useState(font);
	const [error, setError] = useState<string>();
	const action = useAction();
	const listId = useId();
	const labelRef = useRef<HTMLSpanElement>(null);
	const latest = useRef({ text, font });
	latest.current = { text, font };
	const saved = useRef(font);
	// A preference update (another page, or our own save) replaces the field only if it wasn't edited meanwhile.
	useEffect(() => {
		if (font === saved.current) return;
		const prior = saved.current;
		saved.current = font;
		setText((current) => (current.trim() === prior ? font : current));
	}, [font]);
	const save = useCallback(async () => {
		const value = latest.current.text.trim();
		if (value === latest.current.font) return;
		setError(undefined);
		const result = await action.overlap(async (ctx) => {
			await setFont(value, ctx);
		});
		if (result.kind === "failed") setError(result.error);
	}, [action, setFont]);
	// A fallback save while typing pauses; Enter and leaving the field save at once below.
	// biome-ignore lint/correctness/useExhaustiveDependencies: re-arm the save timer whenever the typed text changes.
	useEffect(() => {
		const timer = window.setTimeout(() => {
			void save();
		}, 700);
		return () => window.clearTimeout(timer);
	}, [text, save]);
	useEffect(() => {
		const input = labelRef.current?.closest("li")?.querySelector("input");
		if (input === null || input === undefined) return;
		input.setAttribute("list", listId);
		const blur = () => {
			void save();
		};
		input.addEventListener("blur", blur);
		return () => input.removeEventListener("blur", blur);
	}, [listId, save]);
	const descriptionNode =
		error === undefined ? (
			description
		) : (
			<>
				{description}
				<br />
				<ErrorLine text={error} />
			</>
		);
	return (
		<InputRow
			data={{ "data-terminal-font": "" }}
			description={descriptionNode}
			end={
				<datalist data-terminal-font-suggestions="" id={listId}>
					{FONT_SUGGESTIONS.map((family) => (
						<option key={family} value={family} />
					))}
				</datalist>
			}
			label={
				<span ref={labelRef} data-terminal-font-label="">
					{label}
				</span>
			}
			onChange={setText}
			onSubmit={() => {
				void save();
			}}
			placeholder={t("fontPlaceholder")}
			value={text}
		/>
	);
}

export default defineFacet((_host, self) => {
	self.contribute(SessionParts, [
		sidePart({
			token: TweaksPart,
			title: messages.message("observer"),
			icon: TerminalIcon,
			component: () => null,
			opens: "open",
			commands: TerminalTweaks,
		}),
	]);
	preferenceView(self, {
		preference: TerminalFont,
		title: messages.message("fontLabel"),
		group: messages.message("group"),
		description: messages.message("fontDescription"),
		component: TerminalFontPicker,
	});
	self.contribute(Translations, messages.translations);
});
