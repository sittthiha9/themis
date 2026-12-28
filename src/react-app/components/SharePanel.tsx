import { Check, Copy, QrCode, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import QRCode from "react-qr-code";
import { ReceiptEdge, secondaryButton } from "./ReceiptDesign";

type Props = {
	url: string;
	onClose?: () => void;
	title?: string;
};

export function SharePanel({ url, onClose, title = "Scan or share" }: Props) {
	const [copied, setCopied] = useState(false);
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
			if (copyTimerRef.current != null) {
				window.clearTimeout(copyTimerRef.current);
			}
			copyTimerRef.current = window.setTimeout(() => {
				setCopied(false);
				copyTimerRef.current = null;
			}, 1600);
		} catch {
			/* ignore */
		}
	}

	return (
		<section className={onClose ? "pt-2" : "relative border-x border-t border-border bg-card px-4 pt-4 pb-5"}>
			<div className="flex items-center justify-between gap-2 border-b border-dashed border-control pb-3">
				<h2 className="flex items-center gap-2 font-display text-2xl font-medium tracking-tight text-ink"><QrCode size={20} className="shrink-0 text-accent" aria-hidden /> {title}</h2>
				{onClose ? (
					<button
						type="button"
						aria-label="Close"
						onClick={onClose}
						className={`${secondaryButton} size-11 shrink-0 px-0`}
					>
						<X className="size-5" aria-hidden />
					</button>
				) : null}
			</div>

			<div className="grid justify-items-center gap-3 border-b border-dashed border-control py-5 text-center">
				<div className="border border-border bg-white p-4">
					<QRCode value={url} size={168} level="M" title="Scan to join this Themis room" className="block h-auto max-w-full" />
				</div>
				<p className="max-w-64 text-sm leading-relaxed text-muted"><span className="block font-bold text-ink">Scan to join</span> Open your phone’s camera and point it at the code. Guests only need a name.</p>
			</div>

			<div className="mt-4 flex flex-wrap items-center justify-between gap-2">
				<div className="min-w-0 flex-[1_1_8rem]">
					<p className="text-sm font-bold text-ink">Room link</p>
					<p className="truncate text-sm text-muted" title={url}>{url}</p>
				</div>
				<p className="sr-only" role="status">{copied ? "Room link copied" : ""}</p>
				<button type="button" onClick={copy} className={secondaryButton}>
					{copied ? <Check className="size-4 text-accent" aria-hidden /> : <Copy className="size-4 text-accent" aria-hidden />}
					{copied ? "Link copied" : "Copy room link"}
				</button>
			</div>
			{!onClose && <ReceiptEdge className="absolute top-full left-0 text-card" />}
		</section>
	);
}
