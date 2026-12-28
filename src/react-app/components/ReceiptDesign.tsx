import type { LucideIcon } from "lucide-react";
import { useId, type ComponentPropsWithRef } from "react";

export const primaryButton = "inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-accent px-4 py-2 text-sm font-bold text-accent-fg shadow-[0_2px_0_var(--accent-hover)] transition-[background-color,transform,box-shadow] duration-150 enabled:hover:bg-accent-hover enabled:active:translate-y-px enabled:active:shadow-none disabled:cursor-not-allowed disabled:opacity-55 disabled:shadow-none";
export const secondaryButton = "inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-control bg-card px-4 py-2 text-sm font-semibold text-ink transition-[background-color,border-color,transform] duration-150 enabled:hover:border-accent enabled:hover:bg-accent-soft enabled:active:translate-y-px disabled:cursor-not-allowed disabled:opacity-55";
export const iconButton = "grid size-11 shrink-0 place-items-center rounded-full border border-border bg-field text-ink transition-colors duration-150 enabled:hover:border-accent enabled:hover:bg-accent-soft";
export const textField = "min-h-12 w-full min-w-0 scroll-mb-24 rounded-lg border border-control bg-card px-3 py-2 text-base font-medium text-ink transition-colors duration-150 placeholder:font-normal placeholder:text-muted enabled:hover:border-accent focus:border-accent focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:bg-field disabled:text-muted";
export const receiptField = "min-h-11 w-full min-w-0 scroll-mb-24 rounded-md border border-control bg-card px-2 py-2 text-base text-ink transition-colors duration-150 hover:border-accent focus:border-accent focus-visible:outline-offset-1";
export const nonBlankPattern = ".*\\S.*";

type DecoratedInputProps = ComponentPropsWithRef<"input"> & { icon: LucideIcon };

export function DecoratedInput({ icon: Icon, className = "", ...props }: DecoratedInputProps) {
	return <span className="group flex min-w-0 items-center rounded-lg border border-control bg-card transition-colors duration-150 hover:border-accent focus-within:border-accent focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-accent has-disabled:bg-field">
		<span className="pointer-events-none grid w-10 shrink-0 place-items-center text-muted group-focus-within:text-accent">
			<Icon size={17} strokeWidth={1.85} aria-hidden />
		</span>
		<input {...props} className={`min-h-12 w-full min-w-0 scroll-mb-24 rounded-r-lg bg-transparent py-2 pr-3 text-base font-medium text-ink placeholder:font-normal placeholder:text-muted focus:outline-none disabled:cursor-not-allowed disabled:text-muted ${className}`} />
	</span>;
}

export function Wordmark() {
	return <div className="inline-flex items-center gap-2 text-ink">
		<svg viewBox="0 0 40 40" className="size-9 shrink-0" aria-hidden="true" focusable="false">
			<rect x="1" y="1" width="38" height="38" rx="12" fill="var(--mast)" />
			<path d="M9 12h17v5H20v13h-5V17H9z" fill="var(--mast-ink)" />
			<path d="M30.5 13.5 24 29" fill="none" stroke="var(--mast-button)" strokeWidth="2" strokeLinecap="round" />
			<circle cx="30.5" cy="26.5" r="1.8" fill="var(--mast-button)" />
		</svg>
		<span className="font-display text-[1.65rem] leading-none font-semibold tracking-[-.065em]">Themis<span aria-hidden className="text-accent">.</span></span>
	</div>;
}

export function ReceiptEdge({ className = "" }: { className?: string }) {
	const pattern = useId();
	return <svg aria-hidden="true" className={className} width="100%" height="8" focusable="false">
		<defs><pattern id={pattern} width="16" height="8" patternUnits="userSpaceOnUse"><path fill="currentColor" d="M0 0h16L8 8Z" /></pattern></defs>
		<rect width="100%" height="8" fill={`url(#${pattern})`} />
	</svg>;
}

export function ReceiptArtwork() {
	return <svg aria-hidden="true" focusable="false" viewBox="0 0 136 152" className="h-auto w-full">
		<g fill="none" stroke="var(--mast-border)" strokeWidth="1.2">
			<circle cx="68" cy="77" r="49" />
			<circle cx="68" cy="77" r="45" />
			<circle cx="68" cy="77" r="33" />
			<path d="M7 47v20q0 7 5 8v32m5-60v20q0 7-5 8m0-28v21m114-21q-6 10-6 29h6m0-29v60" strokeLinecap="round" />
		</g>
		<g transform="rotate(13 68 77)">
			<path fill="var(--mast-ink)" d="M45 48h48v60l-6-5-6 5-6-5-6 5-6-5-6 5-6-5-6 5Z" />
			<g fill="none" stroke="var(--mast)" strokeWidth="1.5" strokeLinecap="round">
				<path d="M58 58h22M53 68h19m7 0h7m-33 7h14m11 0h8m-33 7h20m6 0h7m-33 13h11m13 0h9" />
				<path d="M53 88h33" strokeDasharray="1.5 3" />
			</g>
		</g>
		<path fill="none" stroke="var(--mast-button)" strokeWidth="1.5" strokeLinecap="round" d="M97 18h12m-6-6v12m-81 106h10m-5-5v10" />
	</svg>;
}
