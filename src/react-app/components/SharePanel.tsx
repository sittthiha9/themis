import { Check, Copy, Link2, QrCode, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import QRCode from "react-qr-code";
import { DecoratedInput, iconButton, ReceiptEdge, secondaryButton } from "./ReceiptDesign";

type Props = {
	url: string;
	onClose?: () => void;
	title?: string;
};

export function SharePanel({ url, onClose, title = "Scan or share" }: Props) {
	const [copied, setCopied] = useState(false);
	const [copyFailed, setCopyFailed] = useState(false);
	const linkInput = useRef<HTMLInputElement>(null);
	const copyTimerRef = useRef<number | null>(null);

	useEffect(() => {
		return () => {
			if (copyTimerRef.current != null) {
				window.clearTimeout(copyTimerRef.current);
			}
		};
	}, []);

	async function copy() {
		try {
			await navigator.clipboard.writeText(url);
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
			linkInput.current?.focus();
			linkInput.current?.select();
		}
	}

	return (
		<section className={onClose ? "pt-2" : "relative rounded-t-2xl border-x border-t border-border/80 bg-card px-4 pt-4 pb-5 shadow-[0_12px_32px_-16px_rgb(9_24_27/.32)]"}>
			<div className="flex items-center justify-between gap-2 border-b border-dashed border-control pb-3">
				<h2 className="flex items-center gap-2 font-display text-2xl font-medium tracking-tight text-ink"><QrCode size={20} className="shrink-0 text-accent" aria-hidden /> {title}</h2>
				{onClose ? (
					<button
						type="button"
						aria-label="Close"
						onClick={onClose}
						className={iconButton}
					>
						<X className="size-5" aria-hidden />
					</button>
				) : null}
			</div>

			<div className="grid justify-items-center gap-3 border-b border-dashed border-control py-5 text-center">
				<div className="rounded-2xl border border-control/45 bg-white p-4 shadow-sm">
					<QRCode value={url} size={168} level="M" title="Scan to join this Themis room" className="block h-auto max-w-full" />
				</div>
				<p className="max-w-64 text-sm leading-relaxed text-muted"><span className="block font-bold text-ink">Scan to join</span> Open your phone’s camera and point it at the code. Guests only need a name.</p>
			</div>

			<div className="mt-4">
				<label className="block">
					<span className="mb-2 block text-sm font-bold text-ink">Room link</span>
					<DecoratedInput ref={linkInput} icon={Link2} value={url} readOnly type="text" onClick={(event) => event.currentTarget.select()} />
				</label>
				<p className="sr-only" role="status">{copied ? "Room link copied" : ""}</p>
				{copyFailed && <p className="mt-2 text-sm text-warn-fg" role="status">Automatic copy is unavailable. Select and copy the link above.</p>}
				<button type="button" onClick={copy} className={`${secondaryButton} mt-3 w-full ${copied ? "border-accent bg-accent-soft text-accent" : ""}`}>
					{copied ? <Check className="size-4 text-accent" aria-hidden /> : <Copy className="size-4 text-accent" aria-hidden />}
					{copied ? "Link copied" : "Copy room link"}
				</button>
			</div>
			{!onClose && <ReceiptEdge className="absolute top-full left-0 text-card" />}
		</section>
	);
}
