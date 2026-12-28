import { formatMoney } from "../lib/money";
import { Money } from "./Money";

type Props = {
	subtotal: number;
	tax: number;
	serviceCharge: number;
	discount: number;
	total: number;
	currency?: string;
	className?: string;
};

/** Dashed-divider receipt totals block. */
export function ReceiptTotals({
	subtotal,
	tax,
	serviceCharge,
	discount,
	total,
	currency = "USD",
	className = "",
}: Props) {
	return (
		<div className={`space-y-2 text-sm ${className}`.trim()}>
			<hr className="receipt-divider" />
			<div className="flex flex-wrap justify-between gap-x-3 text-muted">
				<span>Subtotal</span>
				<Money amount={subtotal} currency={currency} />
			</div>
			{tax > 0 ? (
				<div className="flex flex-wrap justify-between gap-x-3 text-muted">
					<span>Tax</span>
					<Money amount={tax} currency={currency} />
				</div>
			) : null}
			{serviceCharge > 0 ? (
				<div className="flex flex-wrap justify-between gap-x-3 text-muted">
					<span>Service</span>
					<Money amount={serviceCharge} currency={currency} />
				</div>
			) : null}
			{discount > 0 ? (
				<div className="flex flex-wrap justify-between gap-x-3 text-muted">
					<span>Discount</span>
					<span className="font-money tabular-nums">
						−{formatMoney(discount, currency)}
					</span>
				</div>
			) : null}
			<div className="flex flex-wrap justify-between gap-x-3 rounded-lg bg-accent-soft px-3 py-3 text-base font-bold text-ink">
				<span>Total</span>
				<Money amount={total} currency={currency} className="ml-auto text-base font-bold" />
			</div>
		</div>
	);
}
