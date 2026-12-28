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
		<div className="flex items-start gap-2 rounded-lg bg-warn-soft px-3 py-2 text-warn-fg">
			<AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />
			<div className="flex min-w-0 flex-1 flex-wrap items-baseline justify-between gap-x-2 gap-y-1 text-sm">
				<span>{count} unclaimed {count === 1 ? "dish" : "dishes"}</span>
				<Money amount={amount} currency={currency} className="font-semibold" />
			</div>
		</div>
	);
}
