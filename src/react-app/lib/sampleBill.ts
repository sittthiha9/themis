import {
	currencyDecimals,
	type SupportedCurrencyCode,
} from "../../../shared/currency";
import type { CreateRoomInput } from "../../../shared/schemas";
import { loadPreferredCurrency } from "./preferredCurrency";

/** Base sample figures in USD cents; scaled for 0-decimal currencies. */
const SAMPLE_USD_CENTS = {
	tax: 420,
	serviceCharge: 580,
	discount: 200,
	lineItems: [
		{ name: "Burrata & tomatoes", amount: 1600 },
		{ name: "Margherita pizza", amount: 2200 },
		{ name: "Grilled sea bass", amount: 3400 },
		{ name: "House salad", amount: 1200 },
		{ name: "Natural wine", amount: 2800 },
		{ name: "Tiramisu", amount: 1100 },
	],
} as const;

function scaleMinor(usdCents: number, currency: SupportedCurrencyCode): number {
	// Keep demo totals readable for 0-decimal currencies (e.g. 16,000 Ks).
	return currencyDecimals(currency) === 0 ? usdCents * 10 : usdCents;
}

export function buildSampleBill(
	hostName: string,
	currency: SupportedCurrencyCode = loadPreferredCurrency(),
): CreateRoomInput {
	return {
		title: "Friday dinner",
		currency,
		hostName,
		tax: scaleMinor(SAMPLE_USD_CENTS.tax, currency),
		serviceCharge: scaleMinor(SAMPLE_USD_CENTS.serviceCharge, currency),
		discount: scaleMinor(SAMPLE_USD_CENTS.discount, currency),
		lineItems: SAMPLE_USD_CENTS.lineItems.map((item) => ({
			name: item.name,
			amount: scaleMinor(item.amount, currency),
		})),
		paymentMethods: [],
	};
}
