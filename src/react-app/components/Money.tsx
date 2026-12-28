import { formatMoney } from "../lib/money";

type Props = {
	amount: number;
	currency?: string;
	className?: string;
};

/** Currency figure — always JetBrains Mono + tabular-nums. */
export function Money({ amount, currency = "USD", className = "" }: Props) {
	return (
		<span className={`font-money tabular-nums ${className}`.trim()}>
			{formatMoney(amount, currency)}
		</span>
	);
}
