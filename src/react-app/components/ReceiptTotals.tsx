import { DEFAULT_CURRENCY } from "../../../shared/currency";
import { Money } from "./Money";

type Props = {
	subtotal: number;
	tax: number;
	serviceCharge: number;
	discount: number;
	total: number;
	currency?: string;
	/** Integer minor units claimed by participants (optional live progress bar). */
	claimedTotal?: number;
	/** Integer minor units marked paid by participants. */
	paidTotal?: number;
	className?: string;
};

export function ReceiptTotals({
	subtotal,
	tax,
	serviceCharge,
	discount,
	total,
	currency = DEFAULT_CURRENCY,
	claimedTotal,
	paidTotal = 0,
	className = "",
}: Props) {
	const hasProgress = claimedTotal != null && total > 0;
	const unclaimedLeft = hasProgress ? Math.max(0, total - claimedTotal) : 0;
	const claimedPct = hasProgress
		? Math.min(100, Math.round((claimedTotal / total) * 100))
		: 0;
	const paidPct = hasProgress
		? Math.min(claimedPct, Math.round((paidTotal / total) * 100))
		: 0;

	return (
		<div className={`text-sm ${className}`.trim()}>
			<div className="space-y-2">
				<div className="flex items-center justify-between gap-3">
					<span className="text-muted">Subtotal</span>
					<Money amount={subtotal} currency={currency} className="text-ink" />
				</div>
				{tax > 0 ? (
					<div className="flex items-center justify-between gap-3">
						<span className="text-muted">Tax</span>
						<Money amount={tax} currency={currency} className="text-ink" />
					</div>
				) : null}
				{serviceCharge > 0 ? (
					<div className="flex items-center justify-between gap-3">
						<span className="text-muted">Service</span>
						<Money amount={serviceCharge} currency={currency} className="text-ink" />
					</div>
				) : null}
				{discount > 0 ? (
					<div className="flex items-center justify-between gap-3">
						<span className="text-muted">Discount</span>
						<span className="font-money font-medium text-accent tabular-nums">
							−
							<Money amount={discount} currency={currency} />
						</span>
					</div>
				) : null}
			</div>

			<hr className="receipt-divider my-3" />

			<div className="flex items-baseline justify-between gap-3">
				<span className="font-display text-lg font-medium text-ink">Total</span>
				<Money
					amount={total}
					currency={currency}
					className="text-xl font-bold tracking-tight text-ink"
				/>
			</div>

			{hasProgress ? (
				<div className="mt-3 rounded-xl bg-field/70 px-3 py-2.5">
					<div
						className="relative h-1.5 overflow-hidden rounded-full bg-border/60"
						aria-hidden="true"
					>
						<div
							className="absolute inset-y-0 left-0 rounded-full bg-accent/45 transition-[width] duration-200"
							style={{ width: `${claimedPct}%` }}
						/>
						<div
							className="absolute inset-y-0 left-0 rounded-full bg-online transition-[width] duration-200"
							style={{ width: `${paidPct}%` }}
						/>
					</div>
					<div className="mt-2 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-xs text-muted">
						<span>
							{unclaimedLeft === 0 ? (
								<span className="font-semibold text-accent">All claimed</span>
							) : (
								<>
									<Money
										amount={claimedTotal}
										currency={currency}
										className="font-semibold text-ink"
									/>{" "}
									claimed ·{" "}
									<Money amount={unclaimedLeft} currency={currency} /> left
								</>
							)}
						</span>
						{paidTotal > 0 ? (
							<span className="inline-flex items-center gap-1">
								<span
									className="size-1.5 rounded-full bg-online"
									aria-hidden
								/>
								<Money
									amount={paidTotal}
									currency={currency}
									className="font-semibold text-ink"
								/>{" "}
								paid
							</span>
						) : null}
					</div>
				</div>
			) : null}
		</div>
	);
}
