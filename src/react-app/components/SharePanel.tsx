import { Check, Copy, QrCode, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import QRCode from "react-qr-code";
import { primaryButton, secondaryButton } from "./ReceiptDesign";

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
		<section className={onClose ? "pt-2" : "rounded-2xl border border-border bg-card p-4 shadow-sm"}>
			<div className="flex items-start justify-between gap-3">
				<div>
					<h2 className="flex items-center gap-2 text-xl font-extrabold tracking-tight text-ink"><QrCode size={20} className="shrink-0 text-accent" aria-hidden /> {title}</h2>
					<p className="mt-2 text-sm leading-relaxed text-muted">Have guests scan with their phone camera or send them the room link. They only need a name to join.</p>
				</div>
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

			<div className="mt-4 flex justify-center rounded-xl border border-border bg-field p-4">
				<div className="rounded-lg bg-white p-4 shadow-sm">
					<QRCode value={url} size={168} level="M" title="Scan to join this Themis room" className="h-auto max-w-full" />
				</div>
			</div>

			<p className="mt-4 truncate rounded-lg border border-border bg-field px-3 py-2 text-sm text-muted" title={url}>{url}</p>
			<p className="sr-only" role="status">{copied ? "Room link copied" : ""}</p>
			<button
				type="button"
				onClick={copy}
				className={`${primaryButton} mt-2`}
			>
				{copied ? <Check className="size-4" aria-hidden /> : <Copy className="size-4" aria-hidden />}
				{copied ? "Link copied" : "Copy room link"}
			</button>
		</section>
	);
}
