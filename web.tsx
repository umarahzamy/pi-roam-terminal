// Terminal enhancements on the page: the Terminal Settings face (a free-text terminal font with Pi's code font as the
// fallback), focusing the terminal input when its pane is chosen, and Ctrl+[ sending Escape to the focused terminal.

import { defineFacet, idOf, PI_WORKSPACE, Translations } from "@earendil-works/pi-roam/v1";
import {
	ErrorLine,
	InputRow,
	plugin,
	RowList,
	RowNote,
	TerminalIcon,
	type ThingSettingsProps,
	thingPage,
	useAction,
	useMessages,
	useThing,
	useThings,
	useWatch,
	ValueRow,
} from "@earendil-works/pi-roam/v1/web";
import { SessionParts, type SideCommandsProps, sidePart } from "@earendil-works/pi-roam/v1/web/transcript";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import { TerminalKind } from "./contract.ts";
import { messages } from "./messages.ts";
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

/** The CSS attribute of the temporary re-measure rule (an inline style would violate Pi's CSP). */
const NUDGE_ATTR = "data-umarahzamy-terminal-remargin";

/** The adopted stylesheet holding the selected terminal font rule. */
let fontSheet: CSSStyleSheet | undefined;
/** The adopted stylesheet holding the temporary re-measure rule. */
let nudgeSheet: CSSStyleSheet | undefined;
/** How many session views are applying the font style; only the last one leaving removes it. */
let fontViews = 0;

/** Adds `sheet` to the document's adopted stylesheets once. */
function adopt(sheet: CSSStyleSheet): void {
	if (document.adoptedStyleSheets.includes(sheet)) return;
	document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];
}

/** Takes `sheet` out of the document's adopted stylesheets. */
function unadopt(sheet: CSSStyleSheet | undefined): void {
	if (sheet === undefined) return;
	if (!document.adoptedStyleSheets.includes(sheet)) return;
	document.adoptedStyleSheets = document.adoptedStyleSheets.filter((kept) => kept !== sheet);
}

/** The font rule for the document: empty removes the adopted sheet, so the built-in terminal font applies again. */
function setDocumentFontStyle(family: string): void {
	// The first release wrote a style element; remove one left by a hot update.
	document.head.querySelector("style[data-umarahzamy-terminal-font]")?.remove();
	const css = terminalFontFamily(family);
	if (css === "") {
		unadopt(fontSheet);
		return;
	}
	fontSheet ??= new CSSStyleSheet();
	fontSheet.replaceSync(`:root [data-terminal-screen] { font-family: ${css}; }`);
	adopt(fontSheet);
}

/** The session frame of `session` in this document. */
function frameOf(session: string): HTMLElement | null {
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

/** The visible, writable terminal input of `session` in this document. */
function terminalInputOf(session: string): HTMLTextAreaElement | null {
	return terminalInput(frameOf(session));
}

/** The session of `element`, from its frame's data attribute. */
function sessionOf(element: Element): string | undefined {
	return element.closest<HTMLElement>("[data-coding-session]")?.dataset.codingSession;
}

/**
 * Re-measures a shown terminal's font through its own ResizeObserver: the content box is narrowed by a sub-cell pixel
 * for one frame (which measures the cell again), then restored. An adopted stylesheet rule does the narrowing because
 * Pi's Content-Security-Policy refuses inline style attributes. Hidden terminals measure when their box appears.
 */
function nudgeRemeasure(screen: HTMLElement): void {
	if (screen.clientWidth === 0 || screen.clientHeight === 0) return;
	if (screen.hasAttribute(NUDGE_ATTR)) return;
	nudgeSheet ??= new CSSStyleSheet();
	if (nudgeSheet.cssRules.length === 0) {
		nudgeSheet.replaceSync(`[${NUDGE_ATTR}] { inline-size: calc(100% - 1px) !important; }`);
	}
	adopt(nudgeSheet);
	screen.setAttribute(NUDGE_ATTR, "");
	requestAnimationFrame(() => {
		requestAnimationFrame(() => {
			screen.removeAttribute(NUDGE_ATTR);
			if (document.querySelector(`[${NUDGE_ATTR}]`) === null) unadopt(nudgeSheet);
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

/** Schedules focusing the session's visible terminal input, retrying for a few frames while the pane mounts. */
function focusTerminalSoon(session: string): void {
	const focusWhenReady = (attempt: number) => {
		const input = terminalInputOf(session);
		if (input !== null) {
			input.focus({ preventScroll: true });
			return;
		}
		if (attempt < 4) requestAnimationFrame(() => focusWhenReady(attempt + 1));
	};
	window.setTimeout(() => focusWhenReady(0), 0);
}

/** Mounted with the session view's commands: applies the terminal font and adds input focus/key behaviors. */
function TerminalTweaks({ session }: SideCommandsProps<undefined>) {
	const listed = useThings(PI_WORKSPACE, { kind: TerminalKind, from: "here" });
	const row = listed.kind === "ready" ? listed.rows[0] : undefined;
	const hold = useThing(TerminalKind, PI_WORKSPACE, row === undefined ? undefined : idOf(TerminalKind, row), [
		"font",
	] as const);
	const font = hold.kind === "ready" ? hold.held.data.font : undefined;
	const appliedFont = useRef<string | undefined>(undefined);
	// Apply on load and whenever the thing's font changes. The stylesheet is enough for newly mounted terminals;
	// shown ones need their cell size measured again only when the font actually changed (or a saved font arrives).
	useEffect(() => {
		if (font === undefined) return;
		const previous = appliedFont.current;
		appliedFont.current = font;
		const remeasure = previous === undefined ? font !== "" : previous !== font;
		applyTerminalFont(font, remeasure);
	}, [font]);
	useEffect(() => {
		fontViews += 1;
		return () => {
			fontViews -= 1;
			if (fontViews === 0) unadopt(fontSheet);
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
	// Choosing the Terminals tab (by click or by the next/previous-tab keys), or choosing a terminal in the terminal
	// list, shows the terminal pane but does not necessarily move DOM focus into its input. Put focus there: after a
	// qualifying click, and whenever the visible terminal input appears or changes.
	useEffect(() => {
		let shown = terminalInputOf(session);
		let scheduled = 0;
		const check = () => {
			scheduled = 0;
			const input = terminalInputOf(session);
			if (input !== null && input !== shown) input.focus({ preventScroll: true });
			shown = input;
		};
		const schedule = () => {
			if (scheduled !== 0) return;
			scheduled = requestAnimationFrame(check);
		};
		const click = (event: MouseEvent) => {
			if (event.button !== 0) return;
			const target = event.target instanceof Element ? event.target : null;
			if (target === null || target.closest("[data-pane-close]") !== null) return;
			const tab = target.closest<HTMLElement>("[data-pane-tab]");
			if (tab !== null) {
				if (tab.dataset.paneTab !== TERMINAL_PANE || sessionOf(tab) !== session) return;
				focusTerminalSoon(session);
				return;
			}
			const item = target.closest<HTMLElement>("[data-terminals-item]");
			if (item === null) return;
			const owner = sessionOf(item);
			if (owner !== undefined && owner !== session) return;
			focusTerminalSoon(session);
		};
		window.addEventListener("click", click, true);
		const root = frameOf(session) ?? document.body;
		const observer = new MutationObserver((records) => {
			for (const record of records) {
				const target = record.target instanceof Element ? record.target : record.target.parentElement;
				// Terminal output and cursor transforms churn constantly; only pane/layout changes matter here.
				if (target?.closest("[data-terminal]") !== null) continue;
				schedule();
				return;
			}
		});
		observer.observe(root, {
			subtree: true,
			childList: true,
			attributes: true,
			attributeFilter: ["class", "data-focused", "data-pane", "data-pane-body", "hidden", "style"],
		});
		return () => {
			window.removeEventListener("click", click, true);
			observer.disconnect();
			if (scheduled !== 0) cancelAnimationFrame(scheduled);
		};
	}, [session]);
	return null;
}

/** The Terminal Settings face: a free-text font field with Nerd Font suggestions, saved on Enter, blur or a pause. */
function TerminalSettings({ held, readOnly }: ThingSettingsProps<typeof TerminalKind>) {
	const { t } = useMessages(messages);
	const font = useWatch(held.can.read?.font);
	const edit = readOnly ? undefined : held.can.edit;
	const [text, setText] = useState(font ?? "");
	const [error, setError] = useState<string>();
	const action = useAction(held);
	const listId = useId();
	const labelRef = useRef<HTMLSpanElement>(null);
	const latest = useRef({ text, font: font ?? "" });
	latest.current = { text, font: font ?? "" };
	const saved = useRef(font ?? "");
	// A settings update (another page, or our own save) replaces the field only if it wasn't edited meanwhile.
	useEffect(() => {
		if (font === undefined || font === saved.current) return;
		const prior = saved.current;
		saved.current = font;
		setText((current) => (current.trim() === prior ? font : current));
	}, [font]);
	const save = useCallback(async () => {
		if (edit === undefined) return;
		const value = latest.current.text.trim();
		if (value === latest.current.font) return;
		setError(undefined);
		const result = await action.overlap(async (ctx) => {
			await edit.configure({ font: value }, ctx);
		});
		if (result.kind === "failed") setError(result.error);
	}, [action, edit]);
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
	if (font === undefined) return null;
	const descriptionNode =
		error === undefined ? (
			t("fontDescription")
		) : (
			<>
				{t("fontDescription")}
				<br />
				<ErrorLine text={error} />
			</>
		);
	if (edit === undefined) {
		return (
			<>
				<RowList data={{ "data-terminal-settings": "" }}>
					<ValueRow
						data={{ "data-terminal-font": "" }}
						description={t("fontDescription")}
						label={t("fontLabel")}
						value={font === "" ? t("fontPlaceholder") : font}
					/>
				</RowList>
				<RowNote>{t("note")}</RowNote>
			</>
		);
	}
	return (
		<>
			<RowList data={{ "data-terminal-settings": "" }}>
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
							{t("fontLabel")}
						</span>
					}
					onChange={setText}
					onSubmit={() => {
						void save();
					}}
					placeholder={t("fontPlaceholder")}
					value={text}
				/>
			</RowList>
			<RowNote>{t("note")}</RowNote>
		</>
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
	thingPage(self, TerminalKind, {
		title: messages.message("title"),
		icon: TerminalIcon,
		views: [],
		configuration: true,
		settings: { component: TerminalSettings },
	});
	self.contribute(Translations, messages.translations);
});
