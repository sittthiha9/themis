import { ReceiptText } from "lucide-react";
import { useId } from "react";

export const primaryButton = "flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-accent px-4 py-2 text-sm font-bold text-accent-fg transition-[background-color,transform] duration-150 hover:bg-accent-hover active:scale-[.98] disabled:cursor-not-allowed disabled:opacity-55";
export const secondaryButton = "flex min-h-11 items-center justify-center gap-2 rounded-xl border border-control bg-card px-4 py-2 text-sm font-semibold text-ink transition-colors duration-150 hover:bg-accent-soft disabled:cursor-not-allowed disabled:opacity-55";
export const textField = "min-h-11 w-full min-w-0 rounded-lg border border-control bg-field px-3 py-2 text-base text-ink transition-colors duration-150 focus:border-accent";

export function Wordmark() {
	return <div className="inline-flex items-center gap-2.5 text-ink">
		<span className="grid size-9 place-items-center rounded-xl bg-mast text-mast-ink"><ReceiptText size={19} aria-hidden /></span>
		<span className="text-xl font-extrabold tracking-[-.05em]">themis<span className="text-accent">.</span></span>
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
	return <svg aria-hidden="true" focusable="false" viewBox="0 0 288 112" className="mx-auto h-24 w-full max-w-72">
		<g fill="none" stroke="var(--mast-border)" strokeWidth="1.2" strokeLinecap="round">
			<path d="M79 23h-9a5 5 0 0 0-5 5v10m144-15h9a5 5 0 0 1 5 5v10M79 93h-9a5 5 0 0 1-5-5V78m144 15h9a5 5 0 0 0 5-5V78" />
			<path strokeDasharray="3 5" d="M75 57h137" />
			<circle cx="249" cy="66" r="14" /><circle cx="249" cy="66" r="9" /><circle cx="34" cy="44" r="11" />
			<path d="M30 44h8m-4-4v8m6 30h11m-5.5-5.5v11m190-53h10m-5-5v10" />
		</g>
		<g transform="rotate(-10 142 55)">
			<path fill="#151e3e" d="M113 14h72v88l-9-7-9 7-9-7-9 7-9-7-9 7-9-7-9 7Z" />
			<path fill="var(--mast-ink)" d="M107 9h72v88l-9-7-9 7-9-7-9 7-9-7-9 7-9-7-9 7Z" />
			<g fill="none" stroke="var(--mast)" strokeLinecap="round" strokeWidth="2">
				<path d="M128 24h30m-37 13h25m9 0h10m-44 9h30m6 0h8m-44 9h19m17 0h8m-44 20h18m13 0h13" />
				<path strokeDasharray="2 4" d="M120 65h46" />
			</g>
		</g>
		<g transform="translate(169 64) rotate(9)">
			<rect width="37" height="32" rx="8" fill="var(--mast-button)" />
			<path d="M11 16l5 5 10-11" fill="none" stroke="var(--mast-button-ink)" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
		</g>
	</svg>;
}
