import {
	AlertTriangle,
	Check,
	ChevronDown,
	Languages,
	LoaderCircle,
	RotateCcw,
} from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import type { HybridAiMode } from "../../lib/hybrid-ai";
import {
	TRANSLATE_LANGUAGES,
	type TranslateLanguageCode,
} from "../lib/translateLanguages";
import { AiModeBadge } from "./AiModeBadge";

export type { TranslateLanguageCode };

type Props = {
	activeCode: TranslateLanguageCode;
	busy: boolean;
	mode: HybridAiMode | null;
	downloadProgress: number | null;
	error: string | null;
	forceCloud: boolean;
	onForceCloudChange: (force: boolean) => void;
	onSelect: (code: TranslateLanguageCode) => void;
	/** Render as a quiet borderless icon-only button. */
	iconOnly?: boolean;
};

const originalOption = TRANSLATE_LANGUAGES[0];
const targetLanguages = TRANSLATE_LANGUAGES.slice(1);

export function TranslateControl({
	activeCode,
	busy,
	mode,
	downloadProgress,
	error,
	forceCloud,
	onForceCloudChange,
	onSelect,
	iconOnly = false,
}: Props) {
	const [open, setOpen] = useState(false);
	const [pendingCode, setPendingCode] = useState<TranslateLanguageCode>(null);
	const [prevBusy, setPrevBusy] = useState(busy);
	const rootRef = useRef<HTMLDivElement>(null);
	const triggerRef = useRef<HTMLButtonElement>(null);
	const menuId = useId();
	const activeLabel =
		TRANSLATE_LANGUAGES.find((lang) => lang.code === activeCode)?.label ??
		"Original";

	if (prevBusy !== busy) {
		setPrevBusy(busy);
		if (prevBusy && !busy) {
			setPendingCode(null);
			if (!error && activeCode !== null && open) {
				setOpen(false);
			}
		}
	}

	useEffect(() => {
		if (!open) return;
		function onPointerDown(event: MouseEvent | PointerEvent) {
			if (!rootRef.current?.contains(event.target as Node)) {
				setOpen(false);
			}
		}
		function onKey(event: KeyboardEvent) {
			if (event.key === "Escape") {
				setOpen(false);
				triggerRef.current?.focus();
			}
		}
		document.addEventListener("pointerdown", onPointerDown);
		document.addEventListener("keydown", onKey);
		return () => {
			document.removeEventListener("pointerdown", onPointerDown);
			document.removeEventListener("keydown", onKey);
		};
	}, [open]);

	function handleSelect(code: TranslateLanguageCode) {
		if (code === null) {
			setPendingCode(null);
			onSelect(null);
			setOpen(false);
			return;
		}
		setPendingCode(code);
		onSelect(code);
	}

	return (
		<div ref={rootRef} className="relative shrink-0">
			<button
				ref={triggerRef}
				type="button"
				onClick={() => setOpen((v) => !v)}
				title={activeCode ? `Translate: ${activeLabel}` : "Translate dishes"}
				className={
					iconOnly
						? `grid size-9 place-items-center rounded-full transition-colors duration-150 ${
								activeCode || open
									? "bg-accent-soft text-accent"
									: "text-muted hover:bg-field hover:text-ink"
							}`
						: `inline-flex min-h-8.5 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-semibold transition-colors duration-150 ${
								activeCode
									? "border-accent/40 bg-accent-soft text-accent"
									: "border-border/75 bg-field/70 text-muted hover:border-control hover:bg-field hover:text-ink"
							}`
				}
				aria-haspopup="menu"
				aria-expanded={open}
				aria-controls={menuId}
				aria-label={`Translate dishes${activeCode ? `: ${activeLabel}` : ""}`}
			>
				{busy ? (
					<LoaderCircle
						className={`${iconOnly ? "size-[18px]" : "size-3.5"} animate-spin text-accent`}
						aria-hidden
					/>
				) : (
					<Languages
						className={iconOnly ? "size-[18px]" : "size-3.5 text-accent"}
						aria-hidden
					/>
				)}
				{!iconOnly ? (
					<>
						<span className="hidden max-w-20 truncate min-[400px]:inline">
							{activeCode ? activeLabel : "Translate"}
						</span>
						<ChevronDown
							className={`hidden size-3.5 shrink-0 opacity-75 transition-transform duration-150 min-[400px]:inline ${
								open ? "rotate-180" : ""
							}`}
							aria-hidden
						/>
					</>
				) : null}
			</button>

			{open ? (
				<div
					id={menuId}
					role="menu"
					aria-label="Dish language"
					className="animate-toast-in absolute top-[calc(100%+0.5rem)] right-0 z-30 w-[min(19.5rem,calc(100vw-2rem))] rounded-2xl border border-border/90 bg-surface p-3 shadow-[0_18px_40px_-14px_rgb(9_24_27/.45)]"
				>
					{/* Popover header */}
					<div className="mb-2.5 flex items-center justify-between gap-2 px-0.5">
						<span className="text-xs font-semibold tracking-[0.07em] text-muted uppercase">
							Dish language
						</span>
						{mode && activeCode && !busy ? <AiModeBadge mode={mode} /> : null}
					</div>

					{/* Original reset option */}
					<button
						type="button"
						role="menuitemradio"
						aria-checked={activeCode === null}
						onClick={() => handleSelect(null)}
						className={`flex min-h-10 w-full items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left transition-colors duration-150 ${
							activeCode === null
								? "border-accent/45 bg-accent-soft text-accent"
								: "border-border/75 bg-card text-ink hover:border-control hover:bg-field"
						}`}
					>
						<span className="min-w-0">
							<span className="block text-sm leading-tight font-semibold">
								{originalOption.label}
							</span>
							<span
								className={`mt-0.5 block text-[11px] leading-tight ${
									activeCode === null ? "text-accent/80" : "text-muted"
								}`}
							>
								{originalOption.native}
							</span>
						</span>
						{activeCode === null ? (
							<Check className="size-4 shrink-0" aria-hidden />
						) : (
							<RotateCcw className="size-3.5 shrink-0 text-muted" aria-hidden />
						)}
					</button>

					{/* 2-column language grid — all options visible without scrolling */}
					<div className="mt-2 grid grid-cols-2 gap-1.5">
						{targetLanguages.map((lang) => {
							const selected = lang.code === activeCode;
							const isLoading = busy && pendingCode === lang.code;
							return (
								<button
									key={lang.code}
									type="button"
									role="menuitemradio"
									aria-checked={selected}
									disabled={busy && !isLoading}
									onClick={() => handleSelect(lang.code)}
									className={`flex min-h-12 min-w-0 items-center justify-between gap-1.5 rounded-xl border px-2.5 py-2 text-left transition-colors duration-150 disabled:opacity-50 ${
										selected || isLoading
											? "border-accent/45 bg-accent-soft text-accent"
											: "border-border/70 bg-card text-ink enabled:hover:border-control enabled:hover:bg-field"
									}`}
								>
									<span className="min-w-0">
										<span className="block truncate text-sm leading-tight font-semibold">
											{lang.native}
										</span>
										<span
											className={`mt-0.5 block truncate text-[11px] leading-tight ${
												selected || isLoading ? "text-accent/85" : "text-muted"
											}`}
										>
											{lang.label}
										</span>
									</span>
									{isLoading ? (
										<LoaderCircle
											className="size-3.5 shrink-0 animate-spin text-accent"
											aria-hidden
										/>
									) : selected ? (
										<Check className="size-3.5 shrink-0" aria-hidden />
									) : null}
								</button>
							);
						})}
					</div>

					{/* Download progress */}
					{downloadProgress != null ? (
						<div className="mt-2.5 px-0.5" role="status" aria-live="polite">
							<div className="mb-1 flex items-center justify-between gap-2 text-xs font-semibold text-muted">
								<span>Downloading model</span>
								<span className="font-money tabular-nums">
									{Math.round(downloadProgress * 100)}%
								</span>
							</div>
							<div className="h-1.5 overflow-hidden rounded-full bg-field">
								<div
									className="h-full rounded-full bg-accent transition-[width] duration-150"
									style={{
										width: `${Math.min(100, Math.max(0, downloadProgress * 100))}%`,
									}}
								/>
							</div>
						</div>
					) : null}

					{/* Error notice */}
					{error ? (
						<p
							className="mt-2.5 flex items-start gap-2 rounded-xl border border-warn/45 bg-warn-soft/75 px-2.5 py-2 text-xs leading-relaxed font-medium text-warn-fg"
							role="alert"
						>
							<AlertTriangle className="mt-0.5 size-3.5 shrink-0" aria-hidden />
							<span>{error}</span>
						</p>
					) : null}

					{/* Quiet dev toggle */}
					<hr className="receipt-divider my-2.5" />
					<label className="flex min-h-8 cursor-pointer items-center justify-between gap-2 rounded-lg px-0.5 text-xs text-muted hover:text-ink">
						<span>
							<span className="font-semibold text-ink/90">Force cloud AI</span>{" "}
							<span className="text-muted/80">(dev: ?ai=cloud)</span>
						</span>
						<input
							type="checkbox"
							checked={forceCloud}
							onChange={(event) => onForceCloudChange(event.target.checked)}
							className="size-4 accent-[var(--accent)]"
						/>
					</label>
				</div>
			) : null}
		</div>
	);
}
