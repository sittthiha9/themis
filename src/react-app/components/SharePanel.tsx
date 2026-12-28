import { Check, Copy, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import QRCode from "react-qr-code";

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
		<section className="rounded-2xl border border-border bg-card p-5">
			<div className="flex items-start justify-between gap-3">
				<div>
					<p className="text-xs font-semibold tracking-[0.16em] text-muted uppercase">
						Invite
					</p>
					<h2 className="mt-1 text-xl font-semibold tracking-tight text-ink">{title}</h2>
					<p className="mt-1 text-sm text-muted">Friends join instantly — no accounts.</p>
				</div>
				{onClose ? (
					<button
						type="button"
						aria-label="Close"
						onClick={onClose}
						className="flex h-11 w-11 items-center justify-center rounded-xl border border-border text-muted transition-colors duration-150 hover:bg-canvas"
					>
						<X className="h-5 w-5" />
					</button>
				) : null}
			</div>

			<div className="mt-5 flex justify-center rounded-xl border border-border bg-card p-4">
				<div className="rounded-lg bg-white p-3">
					<QRCode value={url} size={168} level="M" />
				</div>
			</div>

			<button
				type="button"
				onClick={copy}
				className="mt-4 flex min-h-11 w-full items-center justify-between gap-3 rounded-xl border border-border bg-canvas px-4 py-3 text-left transition-colors duration-150"
			>
				<span className="truncate text-sm text-ink">{url}</span>
				<span className="flex shrink-0 items-center gap-1.5 text-sm font-semibold text-accent">
					{copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
					{copied ? "Copied" : "Copy"}
				</span>
			</button>
		</section>
	);
}
