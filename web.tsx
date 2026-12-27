// Terminal enhancements on the page: the Terminal Settings face (font family, size, line height and cell width, with
// Pi's code font as the fallback), focusing the terminal input when its pane is chosen, and Ctrl+[ sending Escape to
// the focused terminal.

import { defineFacet, idOf, PI_WORKSPACE, Translations } from "@earendil-works/pi-roam/v1";
import {
	ErrorLine,
	InputRow,
	PickRow,
	plugin,
	RowList,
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
import { useCallback, useEffect, useRef, useState } from "react";
import { DEFAULT_CELL_WIDTH, DEFAULT_FONT_SIZE, DEFAULT_LINE_HEIGHT, FONTS_PATH, TerminalKind } from "./contract.ts";
import { messages } from "./messages.ts";
import {
	DEFAULT_FONT_FAMILY,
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
/** The CSS attribute of the hidden span measuring a font's natural cell width. */
const PROBE_ATTR = "data-umarahzamy-terminal-probe";
/** The plugin's self-hosted JetBrainsMono Nerd Font stylesheet, served with the font files like Pi's page fonts. */
const FONT_SHEET = `${FONTS_PATH}/jetbrains-mono-nerd.css`;
/** Fired on the window once the font stylesheet has loaded, to measure again with the real font. */
const FONT_SHEET_EVENT = "umarahzamy-terminal-fonts";

/** The adopted stylesheet holding the selected terminal appearance rules. */
let appearanceSheet: CSSStyleSheet | undefined;
/** The adopted stylesheet holding the temporary re-measure rule. */
let nudgeSheet: CSSStyleSheet | undefined;
/** The adopted stylesheet keeping a glyph cell above the backgrounds of the cells and runs beside it. */
let cellPaintSheet: CSSStyleSheet | undefined;
/** The adopted stylesheet starting the terminal list at its narrowest width until its slider is used. */
let listSheet: CSSStyleSheet | undefined;
/** How many session views are applying the appearance style; only the last one leaving removes it. */
let appearanceViews = 0;
/** How many session views are keeping the terminal list at its narrow default; only the last one leaving removes it. */
let listViews = 0;
/** Marks a terminal list whose slider was used on this page, so the built-in resize takes over. */
const LIST_RESIZABLE = "data-umarahzamy-terminal-list-resizable";

/** What the terminal screens' appearance is set from. */
type TerminalLook = {
	readonly font: string;
	readonly fontSize: number;
	readonly lineHeight: number;
	readonly cellWidth: number;
};

/** Links the plugin's font stylesheet once: its woff2 files then load from the plugin's public route, not device fonts. */
function ensureFontStylesheet(): void {
	if (document.head.querySelector("link[data-umarahzamy-terminal-fonts]") !== null) return;
	const link = document.createElement("link");
	link.rel = "stylesheet";
	link.href = FONT_SHEET;
	link.dataset.umarahzamyTerminalFonts = "";
	link.addEventListener("load", () => window.dispatchEvent(new Event(FONT_SHEET_EVENT)), { once: true });
	document.head.append(link);
}

/** Keeps non-ASCII glyph cells (Nerd Font icons) above the selected-row backgrounds beside them. */
function ensureCellPaintSheet(): void {
	cellPaintSheet ??= new CSSStyleSheet();
	if (cellPaintSheet.cssRules.length === 0) {
		cellPaintSheet.replaceSync(
			`:root [data-terminal-screen] [class$="_terminal_cell"] { position: relative; z-index: 1; }`,
		);
	}
	adopt(cellPaintSheet);
}

/** Starts the terminal list at the built-in slider's minimum until its slider is used (then its saved width takes over). */
function ensureNarrowListSheet(): void {
	listSheet ??= new CSSStyleSheet();
	if (listSheet.cssRules.length === 0) {
		listSheet.replaceSync(
			`:root [data-terminals-list]:not([${LIST_RESIZABLE}]) { inline-size: calc(2 * var(--semantic-dimension-size-x-large)); }`,
		);
	}
	adopt(listSheet);
}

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

/** The sheet rules for a terminal look: the screens themselves and the hidden span measuring natural cell width. */
function lookSheetText(look: TerminalLook, letterSpacing: number | null = null): string {
	const family = terminalFontFamily(look.font);
	const declarations: string[] = [];
	const probeDeclarations: string[] = [];
	if (family !== "") declarations.push(`font-family: ${family};`);
	// With no selected families the screen keeps Pi's code font; the probe must use it too to measure naturally.
	probeDeclarations.push(`font-family: ${family === "" ? DEFAULT_FONT_FAMILY : family};`);
	if (look.fontSize > 0) {
		declarations.push(`font-size: ${look.fontSize}px;`);
		probeDeclarations.push(`font-size: ${look.fontSize}px;`);
	}
	if (look.lineHeight > 0) declarations.push(`line-height: ${look.lineHeight};`);
	if (letterSpacing !== null) declarations.push(`letter-spacing: ${letterSpacing}px;`);
	const screens = `:root [data-terminal-screen] { ${declarations.join(" ")} }`;
	const probe = `[${PROBE_ATTR}] { ${probeDeclarations.join(" ")} position: absolute; visibility: hidden; white-space: pre; letter-spacing: normal !important; pointer-events: none; }`;
	return `${screens}\n${probe}`;
}

/** The natural width of one cell of the applied font at the applied font size, measured in a hidden span. */
function naturalCellWidth(): number | undefined {
	const probe = document.createElement("span");
	probe.setAttribute(PROBE_ATTR, "");
	probe.textContent = "W".repeat(100);
	document.body.append(probe);
	const width = probe.getBoundingClientRect().width / 100;
	probe.remove();
	return width > 0 ? width : undefined;
}

/** The appearance rules for the document: everything at Pi's defaults removes the adopted sheet. */
function setDocumentFontStyle(look: TerminalLook): void {
	// The first release wrote a style element; remove one left by a hot update.
	document.head.querySelector("style[data-umarahzamy-terminal-font]")?.remove();
	const isDefault =
		look.font.trim() === "" && look.fontSize === DEFAULT_FONT_SIZE && look.lineHeight <= 0 && look.cellWidth <= 0;
	if (isDefault) {
		unadopt(appearanceSheet);
		return;
	}
	appearanceSheet ??= new CSSStyleSheet();
	appearanceSheet.replaceSync(lookSheetText(look));
	adopt(appearanceSheet);
	if (look.cellWidth > 0 && look.fontSize > 0) {
		const natural = naturalCellWidth();
		if (natural !== undefined) {
			const letterSpacing = look.cellWidth * look.fontSize - natural;
			appearanceSheet.replaceSync(lookSheetText(look, letterSpacing));
		}
	}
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

/** Applies a terminal look to every terminal screen in the document, re-measuring shown ones if asked. */
function applyTerminalLook(look: TerminalLook, remeasure: boolean): void {
	setDocumentFontStyle(look);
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

/** Mounted with the session view's commands: applies the terminal appearance and adds input focus/key behaviors. */
function TerminalTweaks({ session }: SideCommandsProps<undefined>) {
	const listed = useThings(PI_WORKSPACE, { kind: TerminalKind, from: "here" });
	const row = listed.kind === "ready" ? listed.rows[0] : undefined;
	const hold = useThing(TerminalKind, PI_WORKSPACE, row === undefined ? undefined : idOf(TerminalKind, row), [
		"font",
		"fontSize",
		"lineHeight",
		"cellWidth",
	] as const);
	const values = hold.kind === "ready" ? hold.held.data : undefined;
	const font = values?.font;
	const fontSize = values?.fontSize;
	const lineHeight = values?.lineHeight;
	const cellWidth = values?.cellWidth;
	const appliedLook = useRef<string | undefined>(undefined);
	const currentLook = useRef<TerminalLook | undefined>(undefined);
	// Apply on load and whenever a value changes. The stylesheet is enough for newly mounted terminals; shown ones
	// need their cell size measured again only when the look actually changed (or a saved look arrives at mount).
	useEffect(() => {
		if (font === undefined || fontSize === undefined || lineHeight === undefined || cellWidth === undefined) {
			return;
		}
		const look: TerminalLook = { font, fontSize, lineHeight, cellWidth };
		currentLook.current = look;
		const key = `${font}\u0000${fontSize}\u0000${lineHeight}\u0000${cellWidth}`;
		const previous = appliedLook.current;
		appliedLook.current = key;
		const customized = font !== "" || fontSize !== DEFAULT_FONT_SIZE || lineHeight !== 0 || cellWidth !== 0;
		const remeasure = previous === undefined ? customized : previous !== key;
		applyTerminalLook(look, remeasure);
	}, [font, fontSize, lineHeight, cellWidth]);
	// The self-hosted font arrives after the first measurement: adopt Pi's fonts and measure the cell again then.
	useEffect(() => {
		const refresh = () => {
			const look = currentLook.current;
			if (look !== undefined) applyTerminalLook(look, true);
		};
		ensureFontStylesheet();
		window.addEventListener(FONT_SHEET_EVENT, refresh);
		document.fonts.addEventListener("loadingdone", refresh);
		return () => {
			window.removeEventListener(FONT_SHEET_EVENT, refresh);
			document.fonts.removeEventListener("loadingdone", refresh);
		};
	}, []);
	useEffect(() => {
		appearanceViews += 1;
		ensureCellPaintSheet();
		return () => {
			appearanceViews -= 1;
			if (appearanceViews === 0) {
				unadopt(appearanceSheet);
				unadopt(cellPaintSheet);
			}
		};
	}, []);
	useEffect(() => {
		listViews += 1;
		ensureNarrowListSheet();
		return () => {
			listViews -= 1;
			if (listViews === 0) unadopt(listSheet);
		};
	}, []);
	// The list starts at the slider's minimum on every page load, ignoring a wider saved width. The first drag or arrow
	// key on the splitter hands its current (narrow) width to the built-in slider, which then resizes as usual.
	useEffect(() => {
		const arm = (event: Event) => {
			if (event instanceof KeyboardEvent && event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
			if (event instanceof PointerEvent && event.button !== 0) return;
			const target = event.target instanceof Element ? event.target : null;
			const splitter = target?.closest("[data-terminals-splitter]");
			if (splitter === null || splitter === undefined || sessionOf(splitter) !== session) return;
			const list = splitter.nextElementSibling;
			if (!(list instanceof HTMLElement) || !list.matches("[data-terminals-list]")) return;
			if (list.hasAttribute(LIST_RESIZABLE)) return;
			list.style.setProperty("--list-width", `${list.getBoundingClientRect().width}px`);
			list.setAttribute(LIST_RESIZABLE, "");
		};
		window.addEventListener("pointerdown", arm, true);
		window.addEventListener("keydown", arm, true);
		return () => {
			window.removeEventListener("pointerdown", arm, true);
			window.removeEventListener("keydown", arm, true);
		};
	}, [session]);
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

/** A terminal settings value, by field. */
type TerminalField = "fontSize" | "lineHeight" | "cellWidth";
/** The held terminal settings thing on a Settings face. */
type HeldTerminal = ThingSettingsProps<typeof TerminalKind>["held"];
/** The fields a settings change may hand over. */
type TerminalChangeFields = { font?: string; fontSize?: number; lineHeight?: number; cellWidth?: number };
/** The parse result of one typed settings field. */
type ParsedField =
	| { readonly ok: true; readonly value: string | number }
	| { readonly ok: false; readonly error: string };

const parseFontSize = (text: string): ParsedField => {
	const trimmed = text.trim();
	if (trimmed === "") return { ok: true, value: DEFAULT_FONT_SIZE };
	const value = Number(trimmed);
	if (!Number.isFinite(value) || !Number.isInteger(value))
		return { ok: false, error: "Enter a whole number of pixels." };
	if (value < 8 || value > 128) return { ok: false, error: "Font size must be between 8 and 128." };
	return { ok: true, value };
};

const parseSpacing = (text: string, name: string, fallback: number): ParsedField => {
	const trimmed = text.trim();
	if (trimmed === "") return { ok: true, value: fallback };
	if (!/^(\d+(\.\d*)?|\.\d+)$/.test(trimmed)) return { ok: false, error: `Enter a number for ${name}.` };
	const fraction = trimmed.includes(".") ? trimmed.slice(trimmed.indexOf(".") + 1) : "";
	if (fraction.length > 2) return { ok: false, error: "Use at most two decimal places." };
	const value = Number(trimmed);
	if (!Number.isFinite(value)) return { ok: false, error: `Enter a number for ${name}.` };
	if (value < 0.1 || value > 10) return { ok: false, error: `${name} must be between 0.1 and 10.` };
	return { ok: true, value: Math.round(value * 100) / 100 };
};

const parseLineHeight = (text: string): ParsedField => parseSpacing(text, "Line height", DEFAULT_LINE_HEIGHT);
const parseCellWidth = (text: string): ParsedField => parseSpacing(text, "Cell width", DEFAULT_CELL_WIDTH);

const textAsIs = (value: string | number): string => String(value);
const decimalText = (value: string | number): string => String(Math.round(Number(value) * 100) / 100);

/** One editable field of the Terminal Settings face: saves on Enter, blur or a typing pause. */
function TerminalFieldRow({
	field,
	held,
	label,
	current,
	textOf,
	parse,
	placeholder,
	inputMode,
	step,
	min,
	max,
	data,
}: {
	readonly field: TerminalField;
	readonly held: HeldTerminal;
	readonly label: string;
	readonly current: string | number;
	readonly textOf: (value: string | number) => string;
	readonly parse: (text: string) => ParsedField;
	readonly placeholder: string;
	readonly inputMode?: "numeric" | "decimal";
	readonly step?: number;
	readonly min?: number;
	readonly max?: number;
	readonly data: Readonly<Record<`data-${string}`, string>>;
}) {
	const shown = textOf(current);
	const [text, setText] = useState(shown);
	const [error, setError] = useState<string>();
	const action = useAction(held);
	const labelRef = useRef<HTMLSpanElement>(null);
	const latest = useRef({ text, current });
	latest.current = { text, current };
	const saved = useRef(shown);
	// A settings update (another page, or our own save) replaces the field only if it wasn't edited meanwhile.
	useEffect(() => {
		if (shown === saved.current) return;
		const prior = saved.current;
		saved.current = shown;
		setText((typed) => (typed.trim() === prior.trim() ? shown : typed));
	}, [shown]);
	const save = useCallback(async () => {
		const edit = held.can.edit;
		if (edit === undefined) return;
		const parsed = parse(latest.current.text);
		if (!parsed.ok) {
			setError(parsed.error);
			return;
		}
		setError(undefined);
		if (parsed.value === latest.current.current) {
			setText(textOf(latest.current.current));
			return;
		}
		const result = await action.overlap(async (ctx) => {
			const change = { [field]: parsed.value } as TerminalChangeFields;
			await edit.configure(change, ctx);
		});
		if (result.kind === "failed") setError(result.error);
	}, [action, field, held, parse, textOf]);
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
		if (inputMode !== undefined) input.setAttribute("inputmode", inputMode);
		const blur = () => {
			void save();
		};
		const keydown = (event: KeyboardEvent) => {
			if (step === undefined || (event.key !== "ArrowUp" && event.key !== "ArrowDown")) return;
			const typed = latest.current.text.trim();
			const value = Number(typed === "" ? latest.current.current : typed);
			if (!Number.isFinite(value)) return;
			const next = Math.round((value + (event.key === "ArrowUp" ? step : -step)) * 100) / 100;
			if ((min !== undefined && next < min) || (max !== undefined && next > max)) return;
			event.preventDefault();
			setError(undefined);
			setText(textOf(next));
		};
		input.addEventListener("blur", blur);
		input.addEventListener("keydown", keydown);
		return () => {
			input.removeEventListener("blur", blur);
			input.removeEventListener("keydown", keydown);
		};
	}, [inputMode, max, min, save, step, textOf]);
	return (
		<InputRow
			data={data}
			description={error === undefined ? undefined : <ErrorLine text={error} />}
			label={
				<span ref={labelRef} data-terminal-field-label="">
					{label}
				</span>
			}
			onChange={setText}
			onSubmit={() => {
				void save();
			}}
			placeholder={placeholder}
			value={text}
		/>
	);
}

/** The Terminal Settings face: font family, font size, line height and cell width. */
function TerminalSettings({ held, readOnly }: ThingSettingsProps<typeof TerminalKind>) {
	const { t } = useMessages(messages);
	const font = useWatch(held.can.read?.font);
	const fontSize = useWatch(held.can.read?.fontSize);
	const lineHeight = useWatch(held.can.read?.lineHeight);
	const cellWidth = useWatch(held.can.read?.cellWidth);
	const edit = readOnly ? undefined : held.can.edit;
	const fontAction = useAction(held);
	useEffect(() => {
		ensureFontStylesheet();
	}, []);
	if (font === undefined || fontSize === undefined || lineHeight === undefined || cellWidth === undefined) return null;
	const fontOptions: { readonly value: string; readonly label: string }[] = [
		{ value: "", label: t("fontDefault") },
		{ value: "JetBrainsMono Nerd Font", label: "JetBrainsMono Nerd Font" },
		{ value: "JetBrainsMono Nerd Font Mono", label: "JetBrainsMono Nerd Font Mono" },
	];
	if (!fontOptions.some((option) => option.value === font)) fontOptions.push({ value: font, label: font });
	if (edit === undefined) {
		return (
			<RowList data={{ "data-terminal-settings": "" }}>
				<ValueRow
					data={{ "data-terminal-font": "" }}
					label={t("fontLabel")}
					value={font === "" ? t("fontDefault") : font}
				/>
				<ValueRow data={{ "data-terminal-font-size": "" }} label={t("fontSizeLabel")} value={String(fontSize)} />
				<ValueRow
					data={{ "data-terminal-line-height": "" }}
					label={t("lineHeightLabel")}
					value={decimalText(lineHeight)}
				/>
				<ValueRow
					data={{ "data-terminal-cell-width": "" }}
					label={t("cellWidthLabel")}
					value={decimalText(cellWidth)}
				/>
			</RowList>
		);
	}
	return (
		<RowList data={{ "data-terminal-settings": "" }}>
			<PickRow
				data={{ "data-terminal-font": "" }}
				description={fontAction.error === undefined ? undefined : <ErrorLine text={fontAction.error} />}
				label={t("fontLabel")}
				onPick={(next) => {
					void fontAction.overlap(async (ctx) => {
						await edit.configure({ font: next }, ctx);
					});
				}}
				options={fontOptions}
				value={font}
			/>
			<TerminalFieldRow
				current={fontSize}
				data={{ "data-terminal-font-size": "" }}
				field="fontSize"
				held={held}
				inputMode="numeric"
				label={t("fontSizeLabel")}
				max={128}
				min={8}
				parse={parseFontSize}
				placeholder={t("fontSizePlaceholder")}
				step={1}
				textOf={textAsIs}
			/>
			<TerminalFieldRow
				current={lineHeight}
				data={{ "data-terminal-line-height": "" }}
				field="lineHeight"
				held={held}
				inputMode="decimal"
				label={t("lineHeightLabel")}
				max={10}
				min={0.1}
				parse={parseLineHeight}
				placeholder={t("lineHeightPlaceholder")}
				step={0.1}
				textOf={decimalText}
			/>
			<TerminalFieldRow
				current={cellWidth}
				data={{ "data-terminal-cell-width": "" }}
				field="cellWidth"
				held={held}
				inputMode="decimal"
				label={t("cellWidthLabel")}
				max={10}
				min={0.1}
				parse={parseCellWidth}
				placeholder={t("cellWidthPlaceholder")}
				step={0.1}
				textOf={decimalText}
			/>
		</RowList>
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
