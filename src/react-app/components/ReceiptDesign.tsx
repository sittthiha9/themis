import { ReceiptText } from "lucide-react";
import { useId } from "react";

export const primaryButton = "flex min-h-12 w-full items-center justify-center gap-2 rounded-md bg-accent px-4 py-2 text-sm font-bold text-accent-fg transition-[background-color,transform] duration-150 hover:bg-accent-hover active:scale-[.98] disabled:cursor-not-allowed disabled:opacity-55";
export const secondaryButton = "flex min-h-11 items-center justify-center gap-2 rounded-md border border-control bg-card px-4 py-2 text-sm font-semibold text-ink transition-colors duration-150 hover:bg-accent-soft disabled:cursor-not-allowed disabled:opacity-55";
export const textField = "min-h-11 w-full min-w-0 rounded-md border border-control bg-field px-3 py-2 text-base text-ink transition-colors duration-150 focus:border-accent";

export function Wordmark() {
	return <div className="inline-flex items-center gap-2.5 text-ink">
		<span className="grid size-8 place-items-center rounded-full border border-current text-accent"><ReceiptText size={16} aria-hidden /></span>
		<span className="font-display text-2xl font-semibold tracking-[-.05em]">Themis</span>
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
