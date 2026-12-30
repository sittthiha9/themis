import { DEFAULT_CURRENCY } from "../../../shared/currency";
import { formatMoney } from "../lib/money";

type Props = {
	amount: number;
	currency?: string;
	className?: string;
};

export function Money({
	amount,
	currency = DEFAULT_CURRENCY,
	className = "",
}: Props) {
	return (
		<span className={`font-money tabular-nums ${className}`.trim()}>
			{formatMoney(amount, currency)}
		</span>
	);
}
