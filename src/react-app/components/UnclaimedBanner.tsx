import { AlertTriangle } from "lucide-react";
import { Money } from "./Money";

type Props = {
	count: number;
	amount: number;
	currency: string;
};

export function UnclaimedBanner({ count, amount, currency }: Props) {
	if (count <= 0) return null;

	return (
		<div className="flex items-start gap-3 rounded-xl border border-warn/30 bg-warn-soft px-4 py-3 text-warn-fg transition-opacity duration-150">
			<AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden />
			<div className="min-w-0">
				<p className="text-sm font-semibold">
					{count} unclaimed {count === 1 ? "item" : "items"}
				</p>
				<p className="text-sm opacity-90">
					<Money amount={amount} currency={currency} className="font-semibold" /> still
					needs an owner before the split is final.
				</p>
			</div>
		</div>
	);
}
