import {
	AlertTriangle,
	Check,
	Copy,
	LoaderCircle,
	MessageSquareShare,
	PencilLine,
	RefreshCw,
	X,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { HybridAiMode } from "../../lib/hybrid-ai";
import { preferCloudAi, setForceCloudAi } from "../../lib/hybrid-ai";
import { AiModeBadge } from "./AiModeBadge";
import { iconButton, primaryButton, secondaryButton } from "./ReceiptDesign";
import { ReceiptSheet } from "./ReceiptSheet";
import { Skeleton } from "./Skeleton";

type Props = {
	id: string;
	open: boolean;
	onDismiss: () => void;
	busy: boolean;
	error: string | null;
	mode: HybridAiMode | null;
	downloadProgress: number | null;
	message: string | null;
	onRegenerate: () => void;
};

export function RecapSheet({
	id,
	open,
	onDismiss,
	busy,
	error,
	mode,
	downloadProgress,
	message,
	onRegenerate,
}: Props) {
	const [copied, setCopied] = useState(false);
	const [copyFailed, setCopyFailed] = useState(false);
	const [editing, setEditing] = useState(false);
	const [draftText, setDraftText] = useState<string | null>(null);
	const [, refreshForceCloud] = useState(0);
	const forceCloud = preferCloudAi();
	const copyTimerRef = useRef<number | null>(null);
	const textareaRef = useRef<HTMLTextAreaElement>(null);

	const displayText = draftText ?? message ?? "";
	const hasText = displayText.trim().length > 0;

	const resetKey = `${open ? 1 : 0}:${message ?? ""}`;
	const [prevResetKey, setPrevResetKey] = useState(resetKey);
	if (prevResetKey !== resetKey) {
		setPrevResetKey(resetKey);
		setDraftText(null);
		setEditing(false);
		setCopied(false);
		setCopyFailed(false);
	}

	useEffect(() => {
		if (!editing) return;
		textareaRef.current?.focus();
	}, [editing]);

	useEffect(() => {
		return () => {
			if (copyTimerRef.current != null) {
				window.clearTimeout(copyTimerRef.current);
			}
		};
	}, []);

	async function copyRecap() {
		if (!hasText) return;
		try {
			await navigator.clipboard.writeText(displayText);
			setCopied(true);
			setCopyFailed(false);
			if (copyTimerRef.current != null) {
				window.clearTimeout(copyTimerRef.current);
			}
			copyTimerRef.current = window.setTimeout(() => {
				setCopied(false);
				copyTimerRef.current = null;
			}, 1600);
		} catch {
			setCopied(false);
			setCopyFailed(true);
			setEditing(true);
			requestAnimationFrame(() => {
				textareaRef.current?.focus();
				textareaRef.current?.select();
			});
		}
	}

	function toggleForceCloud(next: boolean) {
		setForceCloudAi(next);
		refreshForceCloud((n) => n + 1);
	}

	return (
		<ReceiptSheet
			id={id}
			open={open}
			label="Share dinner recap"
			onDismiss={onDismiss}
		>
			{/* Header */}
			<div className="flex items-start justify-between gap-3">
				<div className="min-w-0">
					<h2 className="flex items-center gap-2 font-display text-2xl font-medium tracking-tight text-ink">
						<MessageSquareShare className="size-5 shrink-0 text-accent" aria-hidden />
						Share recap
					</h2>
					<p className="mt-1 text-sm text-muted">
						Ready to paste into LINE, WhatsApp, or Telegram.
					</p>
				</div>
				<button
					type="button"
					aria-label="Close recap"
					className={iconButton}
					onClick={onDismiss}
				>
					<X size={18} aria-hidden />
				</button>
			</div>

			{/* Status / Download progress */}
			{mode || busy || downloadProgress != null ? (
				<div className="mt-3 space-y-2">
					<div className="flex flex-wrap items-center gap-2">
						{mode && !busy ? <AiModeBadge mode={mode} /> : null}
						{busy ? (
							<span className="inline-flex items-center gap-1.5 rounded-full bg-field px-2.5 py-0.5 text-xs font-semibold text-muted">
								<LoaderCircle className="size-3.5 animate-spin text-accent" aria-hidden />
								Writing recap…
							</span>
						) : null}
					</div>

					{downloadProgress != null ? (
						<div role="status" aria-live="polite">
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
				</div>
			) : null}

			{/* Fallback / Error notice */}
			{error ? (
				<p
					className="mt-3 flex items-start gap-2 rounded-xl border border-warn/45 bg-warn-soft/75 px-3 py-2.5 text-xs leading-relaxed font-medium text-warn-fg"
					role="alert"
				>
					<AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />
					<span>{error}</span>
				</p>
			) : null}

			{/* Single clean message preview (or editable textarea) */}
			<div className="mt-4">
				<div className="mb-2 flex items-center justify-between gap-2">
					<span className="text-xs font-semibold tracking-[0.06em] text-muted uppercase">
						Message preview
					</span>
					{hasText && !busy ? (
						<button
							type="button"
							onClick={() => setEditing((v) => !v)}
							className="inline-flex min-h-7 items-center gap-1 rounded-md px-2 text-xs font-semibold text-accent transition-colors duration-150 hover:bg-accent-soft"
						>
							{editing ? (
								<>
									<Check className="size-3.5" aria-hidden />
									Done
								</>
							) : (
								<>
									<PencilLine className="size-3.5" aria-hidden />
									Edit text
								</>
							)}
						</button>
					) : null}
				</div>

				{busy && !hasText ? (
					<div
						className="space-y-3 rounded-2xl border border-border bg-card p-4"
						role="status"
						aria-label="Generating recap"
					>
						<Skeleton className="h-4 w-36" />
						<div className="space-y-2">
							<Skeleton className="h-3.5 w-full" />
							<Skeleton className="h-3.5 w-[88%]" />
						</div>
						<hr className="receipt-divider" />
						<div className="space-y-2">
							<Skeleton className="h-3.5 w-44" />
							<Skeleton className="h-3.5 w-52" />
							<Skeleton className="h-3.5 w-40" />
						</div>
						<Skeleton className="h-3 w-56" />
					</div>
				) : editing ? (
					<textarea
						ref={textareaRef}
						aria-label="Edit recap message"
						value={displayText}
						onChange={(event) => setDraftText(event.currentTarget.value)}
						rows={8}
						className="slim-scrollbar max-h-64 min-h-40 w-full resize-none rounded-2xl border border-accent/60 bg-card px-4 py-3.5 font-sans text-sm leading-relaxed text-ink focus:border-accent focus:outline-2 focus:outline-offset-2 focus:outline-accent"
					/>
				) : hasText ? (
					<div className="slim-scrollbar max-h-64 overflow-y-auto rounded-2xl border border-border bg-card px-4 py-3.5 font-sans text-sm leading-relaxed break-words whitespace-pre-wrap text-ink">
						{displayText}
					</div>
				) : (
					<div className="rounded-2xl border border-dashed border-border bg-field/50 px-4 py-6 text-center text-sm text-muted">
						No recap ready yet. Tap Regenerate to build it.
					</div>
				)}

				{copyFailed ? (
					<p className="mt-2 text-xs font-medium text-warn-fg" role="status">
						Automatic copy is unavailable. Press Ctrl/⌘+C to copy the selected text.
					</p>
				) : null}
			</div>

			{/* Actions */}
			<div className="mt-4 flex items-center gap-2">
				<button
					type="button"
					onClick={() => {
						setDraftText(null);
						setEditing(false);
						setCopied(false);
						setCopyFailed(false);
						onRegenerate();
					}}
					disabled={busy}
					className={`${secondaryButton} min-h-12 shrink-0 px-3.5`}
				>
					{busy ? (
						<LoaderCircle className="size-4 animate-spin text-accent" aria-hidden />
					) : (
						<RefreshCw className="size-4 text-accent" aria-hidden />
					)}
					<span>Regenerate</span>
				</button>
				<button
					type="button"
					onClick={() => void copyRecap()}
					disabled={!hasText || busy}
					className={`${primaryButton} flex-1`}
				>
					{copied ? (
						<Check className="size-4" aria-hidden />
					) : (
						<Copy className="size-4" aria-hidden />
					)}
					{copied ? "Copied!" : "Copy recap"}
				</button>
			</div>

			{/* Quiet dev toggle */}
			<hr className="receipt-divider mt-4 mb-2" />
			<label className="flex min-h-10 cursor-pointer items-center justify-between gap-3 rounded-lg px-1 text-xs text-muted hover:text-ink">
				<span>
					<span className="font-semibold text-ink/90">Force cloud AI</span>{" "}
					<span className="text-muted/80">(dev: ?ai=cloud)</span>
				</span>
				<input
					type="checkbox"
					checked={forceCloud}
					onChange={(event) => toggleForceCloud(event.target.checked)}
					className="size-4 rounded accent-[var(--accent)]"
				/>
			</label>

			<p className="sr-only" role="status">
				{copied ? "Recap copied to clipboard" : ""}
			</p>
		</ReceiptSheet>
	);
}
