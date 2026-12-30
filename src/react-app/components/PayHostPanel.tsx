import {
	AlertTriangle,
	Check,
	Copy,
	Download,
	Share2,
	ShieldCheck,
	X,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import QRCode from "react-qr-code";
import {
	currencyDecimals,
	fromMinorUnits,
} from "../../../shared/currency";
import {
	paymentMethodTabLabel,
	type PaymentMethod,
} from "../../../shared/payment";
import { paymentQrAssetUrl } from "../lib/paymentWallet";
import { buildPromptPayPayload } from "../lib/promptPay";
import {
	renderPaymentQrCardBlob,
	savePaymentQrCard,
} from "../lib/savePaymentQrCard";
import { Money } from "./Money";

type Props = {
	roomId: string;
	currency: string;
	amountMinor: number;
	methods: PaymentMethod[];
};

export function PayHostPanel({
	roomId,
	currency,
	amountMinor,
	methods,
}: Props) {
	const [activeId, setActiveId] = useState(methods[0]?.id ?? "");
	const [copied, setCopied] = useState<"amount" | "account" | null>(null);
	const [saveStatus, setSaveStatus] = useState<string | null>(null);
	const [qrPreviewUrl, setQrPreviewUrl] = useState<string | null>(null);
	const [qrLoadError, setQrLoadError] = useState<Record<string, boolean>>({});
	const [qrRetryCount, setQrRetryCount] = useState<Record<string, number>>({});
	const qrWrapRef = useRef<HTMLDivElement | null>(null);
	const qrImgRef = useRef<HTMLImageElement | null>(null);
	const previewDialogRef = useRef<HTMLDialogElement | null>(null);
	const copyTimer = useRef<number | null>(null);
	const statusTimer = useRef<number | null>(null);
	const canShareFiles =
		typeof navigator !== "undefined" && typeof navigator.share === "function";

	useEffect(() => {
		return () => {
			if (copyTimer.current != null) window.clearTimeout(copyTimer.current);
			if (statusTimer.current != null) window.clearTimeout(statusTimer.current);
		};
	}, []);

	useEffect(() => {
		return () => {
			if (qrPreviewUrl) URL.revokeObjectURL(qrPreviewUrl);
		};
	}, [qrPreviewUrl]);

	useEffect(() => {
		const dialog = previewDialogRef.current;
		if (!dialog) return;
		if (qrPreviewUrl && !dialog.open) dialog.showModal();
		if (!qrPreviewUrl && dialog.open) dialog.close();
	}, [qrPreviewUrl]);

	const active = methods.find((m) => m.id === activeId) ?? methods[0];
	const promptPay = useMemo(() => {
		if (!active || active.type !== "promptpay") return null;
		try {
			return buildPromptPayPayload(active, { currency, amountMinor });
		} catch {
			return null;
		}
	}, [active, currency, amountMinor]);

	if (!active) return null;

	async function copyText(kind: "amount" | "account", value: string) {
		try {
			await navigator.clipboard.writeText(value);
			setCopied(kind);
			if (copyTimer.current != null) window.clearTimeout(copyTimer.current);
			copyTimer.current = window.setTimeout(() => {
				setCopied(null);
				copyTimer.current = null;
			}, 1600);
		} catch {
			setCopied(null);
		}
	}

	function flashStatus(text: string) {
		setSaveStatus(text);
		if (statusTimer.current != null) window.clearTimeout(statusTimer.current);
		statusTimer.current = window.setTimeout(() => {
			setSaveStatus(null);
			statusTimer.current = null;
		}, 1800);
	}

	function currentQrElement() {
		return qrWrapRef.current?.querySelector("svg") ?? qrImgRef.current;
	}

	function currentAccountLine() {
		if (!active) return undefined;
		if (active.type === "promptpay") return active.accountName ?? active.target;
		if (active.type === "manual") {
			return `${active.accountName} · ${active.accountNumber}`;
		}
		return active.accountName ?? active.accountNumber;
	}

	async function onSaveCard(mode: "download" | "share") {
		const el = currentQrElement();
		if (!el) return;
		setSaveStatus(null);
		try {
			const result = await savePaymentQrCard({
				qrElement: el,
				methodLabel: paymentMethodTabLabel(active),
				accountLine: currentAccountLine(),
				amountMinor,
				currency,
				mode,
			});
			if (result === "downloaded") flashStatus("Downloaded PNG");
			else if (result === "shared") flashStatus("Shared");
		} catch {
			flashStatus("Could not save");
		}
	}

	async function openQrPreview() {
		const el = currentQrElement();
		if (!el) return;
		try {
			const { blob } = await renderPaymentQrCardBlob({
				qrElement: el,
				methodLabel: paymentMethodTabLabel(active),
				accountLine: currentAccountLine(),
				amountMinor,
				currency,
			});
			setQrPreviewUrl(URL.createObjectURL(blob));
		} catch {
			flashStatus("Could not preview");
		}
	}

	const amountMajorText = (() => {
		const major = fromMinorUnits(amountMinor, currency);
		const decimals = currencyDecimals(currency);
		return decimals === 0 ? String(Math.round(major)) : major.toFixed(decimals);
	})();

	const accountCopyValue =
		active.type === "promptpay"
			? active.target
			: active.type === "manual"
				? active.accountNumber
				: active.accountNumber ?? "";

	const activeQrBroken =
		active.type === "uploaded_qr" && Boolean(qrLoadError[active.r2Key]);
	const hasQr =
		(active.type === "promptpay" && Boolean(promptPay)) ||
		(active.type === "uploaded_qr" && !activeQrBroken);

	return (
		<div className="space-y-2" aria-label="Pay host">
			{/* Compact single-line amount bar with inline copy */}
			<div className="flex items-center justify-between gap-2 rounded-xl border border-accent/25 bg-accent-soft/70 px-3 py-2">
				<div className="flex min-w-0 items-baseline gap-1.5">
					<Money
						amount={amountMinor}
						currency={currency}
						className="text-lg font-bold tracking-tight text-ink"
					/>
					<span className="text-[11px] font-medium text-accent">to pay</span>
				</div>
				<button
					type="button"
					onClick={() =>
						void copyText("amount", amountMajorText || String(amountMinor))
					}
					className="inline-flex min-h-8 shrink-0 items-center gap-1 rounded-lg border border-accent/30 bg-card px-2.5 text-xs font-semibold text-ink transition-colors duration-150 hover:border-accent hover:bg-accent hover:text-accent-fg"
				>
					{copied === "amount" ? (
						<Check className="size-3.5 text-accent" aria-hidden />
					) : (
						<Copy className="size-3.5 text-accent" aria-hidden />
					)}
					{copied === "amount" ? "Copied" : "Copy amount"}
				</button>
			</div>

			{/* Payment method selector (only when > 1 method) */}
			{methods.length > 1 ? (
				<div
					role="tablist"
					aria-label="Payment method"
					className="flex gap-1 overflow-x-auto rounded-xl border border-border/80 bg-field p-0.5"
				>
					{methods.map((method) => {
						const selected = method.id === active.id;
						return (
							<button
								key={method.id}
								type="button"
								role="tab"
								aria-selected={selected}
								onClick={() => {
									setActiveId(method.id);
									setSaveStatus(null);
								}}
								className={`inline-flex min-h-8 min-w-fit flex-1 shrink-0 items-center justify-center rounded-lg px-2.5 text-xs whitespace-nowrap transition-[background-color,color,box-shadow] duration-150 ${
									selected
										? "bg-surface font-semibold text-ink shadow-xs ring-1 ring-border/80"
										: "font-medium text-muted hover:text-ink"
								}`}
							>
								{paymentMethodTabLabel(method)}
							</button>
						);
					})}
				</div>
			) : null}

			{/* Main payment content */}
			<div className="rounded-2xl border border-border bg-card p-3">
				{active.type === "promptpay" ? (
					promptPay ? (
						<div className="flex flex-col items-center gap-1.5 text-center">
							<button
								type="button"
								onClick={() => void openQrPreview()}
								title="Tap to enlarge — hold image to save to Photos"
								className="rounded-xl bg-white p-2 shadow-sm ring-1 ring-border/40 transition-transform duration-150 hover:scale-[1.02] active:scale-[0.99]"
							>
								<div ref={qrWrapRef}>
									<QRCode
										value={promptPay.payload}
										size={148}
										level="M"
										title="PromptPay QR"
										className="block h-auto max-w-full"
									/>
								</div>
							</button>

							{promptPay.amountLocked ? (
								<span className="mt-0.5 inline-flex items-center gap-1 rounded-full bg-accent-soft px-2.5 py-0.5 text-[11px] font-semibold text-accent">
									<ShieldCheck className="size-3 shrink-0" aria-hidden />
									Exact THB locked · tap QR to enlarge
								</span>
							) : (
								<p className="inline-flex items-start gap-1.5 rounded-lg bg-warn-soft/70 px-2.5 py-1 text-left text-[11px] text-warn-fg">
									<AlertTriangle className="mt-0.5 size-3 shrink-0" aria-hidden />
									<span>
										Not THB — enter{" "}
										<Money
											amount={amountMinor}
											currency={currency}
											className="font-semibold"
										/>{" "}
										manually · tap QR to enlarge
									</span>
								</p>
							)}

							<p className="font-money text-xs text-muted">
								{active.accountName ? (
									<span className="font-sans font-semibold text-ink">
										{active.accountName} ·{" "}
									</span>
								) : (
									"PromptPay · "
								)}
								{active.target}
							</p>
						</div>
					) : (
						<p className="py-4 text-center text-sm text-warn-fg">
							Could not build PromptPay QR.
						</p>
					)
				) : null}

				{active.type === "uploaded_qr" ? (
					<div className="flex flex-col items-center gap-1.5 text-center">
						{activeQrBroken ? (
							<div
								role="alert"
								className="flex w-full flex-col items-center gap-2 rounded-xl border border-warn/45 bg-warn-soft/55 px-4 py-5 text-center text-warn-fg"
							>
								<AlertTriangle className="size-5" aria-hidden />
								<p className="text-xs font-semibold">
									Couldn’t load the payment QR image
								</p>
								<button
									type="button"
									onClick={() => {
										setQrLoadError((prev) => ({
											...prev,
											[active.r2Key]: false,
										}));
										setQrRetryCount((prev) => ({
											...prev,
											[active.r2Key]: (prev[active.r2Key] ?? 0) + 1,
										}));
									}}
									className="inline-flex min-h-8 items-center rounded-lg border border-warn/50 bg-card px-3 text-xs font-semibold text-ink hover:border-accent hover:text-accent"
								>
									Retry image
								</button>
							</div>
						) : (
							<>
								<button
									type="button"
									onClick={() => void openQrPreview()}
									title="Tap to enlarge — hold image to save to Photos"
									className="rounded-xl transition-transform duration-150 hover:scale-[1.02] active:scale-[0.99]"
								>
									<img
										ref={qrImgRef}
										src={`${paymentQrAssetUrl(roomId, active.r2Key)}${
											qrRetryCount[active.r2Key]
												? `?r=${qrRetryCount[active.r2Key]}`
												: ""
										}`}
										alt={`${active.label} QR`}
										onLoad={() =>
											setQrLoadError((prev) =>
												prev[active.r2Key]
													? { ...prev, [active.r2Key]: false }
													: prev,
											)
										}
										onError={() =>
											setQrLoadError((prev) => ({
												...prev,
												[active.r2Key]: true,
											}))
										}
										className="max-h-48 w-auto rounded-xl bg-white object-contain p-1 shadow-sm"
									/>
								</button>
								<p className="text-[11px] text-muted">
									Tap to enlarge · press &amp; hold to save
								</p>
							</>
						)}
						{active.accountName || active.accountNumber || active.note ? (
							<div className="space-y-0.5">
								{active.accountName ? (
									<p className="text-xs font-semibold text-ink">
										{active.accountName}
									</p>
								) : null}
								{active.accountNumber ? (
									<p className="font-money text-xs text-muted">
										{active.accountNumber}
									</p>
								) : null}
								{active.note ? (
									<p className="text-[11px] text-muted">{active.note}</p>
								) : null}
							</div>
						) : null}
					</div>
				) : null}

				{active.type === "manual" ? (
					<div className="space-y-2.5 text-sm">
						<div className="flex items-center justify-between gap-3">
							<span className="text-xs text-muted">Bank / wallet</span>
							<span className="font-semibold text-ink">{active.bankOrWallet}</span>
						</div>
						<div className="flex items-center justify-between gap-3">
							<span className="text-xs text-muted">Account name</span>
							<span className="text-right font-semibold text-ink">
								{active.accountName}
							</span>
						</div>
						<div className="flex items-center justify-between gap-3 rounded-xl bg-field px-3 py-2">
							<span className="text-xs text-muted">Account no.</span>
							<span className="font-money text-sm font-bold tracking-wide text-ink">
								{active.accountNumber}
							</span>
						</div>
						{active.note ? (
							<p className="text-xs leading-relaxed text-muted">{active.note}</p>
						) : null}
					</div>
				) : null}

				{/* Compact side-by-side secondary actions: direct download + optional share */}
				{accountCopyValue || hasQr ? (
					<div className="mt-2.5 flex items-center gap-2">
						{accountCopyValue ? (
							<button
								type="button"
								onClick={() => void copyText("account", accountCopyValue)}
								className="inline-flex min-h-9 flex-1 items-center justify-center gap-1.5 rounded-xl border border-border bg-field/70 px-2.5 text-xs font-semibold text-ink transition-colors duration-150 hover:border-control hover:bg-field"
							>
								{copied === "account" ? (
									<Check className="size-3.5 text-accent" aria-hidden />
								) : (
									<Copy className="size-3.5 text-accent" aria-hidden />
								)}
								{copied === "account"
									? "Copied!"
									: active.type === "promptpay"
										? "Copy ID"
										: "Copy account"}
							</button>
						) : null}
						{hasQr ? (
							<>
								<button
									type="button"
									onClick={() => void onSaveCard("download")}
									className="inline-flex min-h-9 flex-1 items-center justify-center gap-1.5 rounded-xl border border-border bg-field/70 px-2.5 text-xs font-semibold text-ink transition-colors duration-150 hover:border-control hover:bg-field"
								>
									<Download className="size-3.5 text-accent" aria-hidden />
									{saveStatus ?? "Download QR"}
								</button>
								{canShareFiles ? (
									<button
										type="button"
										aria-label="Share QR image"
										title="Share QR image"
										onClick={() => void onSaveCard("share")}
										className="grid size-9 shrink-0 place-items-center rounded-xl border border-border bg-field/70 text-accent transition-colors duration-150 hover:border-control hover:bg-field"
									>
										<Share2 className="size-4" aria-hidden />
									</button>
								) : null}
							</>
						) : null}
					</div>
				) : null}
			</div>

			{/* Full-size PNG image lightbox — supports native long-press "Save to Photos" on mobile */}
			<dialog
				ref={previewDialogRef}
				aria-label="Payment QR preview"
				onCancel={(event) => {
					event.preventDefault();
					setQrPreviewUrl(null);
				}}
				onClick={(event) => {
					if (event.target === event.currentTarget) setQrPreviewUrl(null);
				}}
				className="receipt-sheet fixed inset-0 m-auto max-h-[92dvh] w-[min(24rem,calc(100vw-2rem))] overflow-hidden rounded-2xl border border-border bg-surface p-3 text-ink shadow-2xl outline-none"
			>
				<div className="mb-2 flex items-center justify-between gap-2">
					<span className="text-xs font-semibold text-muted">
						Press &amp; hold image to save to Photos
					</span>
					<button
						type="button"
						aria-label="Close QR preview"
						onClick={() => setQrPreviewUrl(null)}
						className="grid size-8 place-items-center rounded-full bg-field text-ink hover:bg-accent-soft hover:text-accent"
					>
						<X className="size-4" aria-hidden />
					</button>
				</div>
				{qrPreviewUrl ? (
					<img
						src={qrPreviewUrl}
						alt={`${paymentMethodTabLabel(active)} QR card`}
						className="mx-auto block max-h-[75dvh] w-full rounded-xl object-contain"
					/>
				) : null}
			</dialog>
		</div>
	);
}
