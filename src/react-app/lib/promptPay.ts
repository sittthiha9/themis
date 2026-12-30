import { anyId } from "promptparse/generate";
import { fromMinorUnits } from "../../../shared/currency";
import type { PromptPayMethod } from "../../../shared/payment";

export function buildPromptPayPayload(
	method: PromptPayMethod,
	options: { currency: string; amountMinor: number },
): { payload: string; amountLocked: boolean } {
	const amountLocked =
		options.currency.toUpperCase() === "THB" && options.amountMinor > 0;
	const payload = anyId({
		type: method.targetType,
		target: method.target,
		...(amountLocked
			? { amount: fromMinorUnits(options.amountMinor, "THB") }
			: {}),
	});
	return { payload, amountLocked };
}
