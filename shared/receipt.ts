import {
	DEFAULT_CURRENCY,
	toMinorUnits,
	type SupportedCurrencyCode,
} from "./currency";
import {
	ReceiptParseResultSchema,
	type ReceiptParseResult,
} from "./schemas";

export type ReceiptBillMinor = {
	title: string | null;
	currency: SupportedCurrencyCode;
	currencyConfidence?: "high" | "medium" | "low";
	currencyEvidence?: string;
	tax: number;
	serviceCharge: number;
	discount: number;
	printedTotal: number | null;
	lineItems: Array<{ name: string; amount: number; needsReview: boolean }>;
};

/** Validate VLM JSON and convert major-unit amounts into integer minor units. */
export function receiptParseToMinorUnits(raw: unknown): ReceiptBillMinor {
	const parsed: ReceiptParseResult = ReceiptParseResultSchema.parse(raw);
	const currency = parsed.currency ?? DEFAULT_CURRENCY;

	return {
		title: parsed.title ?? null,
		currency,
		currencyConfidence: parsed.currencyConfidence,
		currencyEvidence: parsed.currencyEvidence,
		tax: toMinorUnits(parsed.tax, currency),
		serviceCharge: toMinorUnits(parsed.serviceCharge, currency),
		discount: toMinorUnits(parsed.discount, currency),
		printedTotal:
			parsed.printedTotal == null
				? null
				: toMinorUnits(parsed.printedTotal, currency),
		lineItems: parsed.lineItems.map((item) => ({
			name: item.name,
			amount: toMinorUnits(item.amount, currency),
			needsReview: item.needsReview ?? false,
		})),
	};
}

export function parseReceiptJsonText(text: string): ReceiptBillMinor {
	const cleaned = text
		.trim()
		.replace(/^```(?:json)?\s*/i, "")
		.replace(/\s*```$/, "")
		.trim();
	let json: unknown;
	try {
		json = JSON.parse(cleaned);
	} catch {
		throw new Error("Receipt model returned non-JSON");
	}
	return receiptParseToMinorUnits(json);
}
