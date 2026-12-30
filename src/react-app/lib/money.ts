import {
	DEFAULT_CURRENCY,
	currencyDecimals,
	currencySymbol as registrySymbol,
	formatMoney as registryFormatMoney,
	toMinorUnits,
} from "../../../shared/currency";

export {
	DEFAULT_CURRENCY,
	currencyDecimals,
	fromMinorUnits,
	resolveCurrency,
	toMinorUnits,
	type SupportedCurrencyCode,
} from "../../../shared/currency";

export function formatMoney(
	amount: number,
	currency: string = DEFAULT_CURRENCY,
): string {
	return registryFormatMoney(amount, currency);
}

export function currencySymbol(currency: string = DEFAULT_CURRENCY): string {
	return registrySymbol(currency);
}

/**
 * Parse ungrouped decimal input to minor units for the given currency.
 * Incomplete values like "12." return null. Respects 0 vs 2 decimal currencies.
 */
export function amountFromInput(
	raw: string,
	currency: string = DEFAULT_CURRENCY,
	optional = false,
): number | null {
	const value = raw.trim();
	if (!value) return optional ? 0 : null;

	const decimals = currencyDecimals(currency);
	if (decimals === 0) {
		if (!/^\d+$/.test(value)) return null;
		const minor = Number(value);
		return Number.isSafeInteger(minor) ? minor : null;
	}

	const match = /^(?:(\d+)(?:[.,](\d{1,2}))?|[.,](\d{1,2}))$/.exec(value);
	if (!match) return null;
	const whole = match[1] ?? "0";
	const frac = (match[2] ?? match[3] ?? "").padEnd(decimals, "0");
	try {
		return toMinorUnits(Number(`${whole}.${frac}`), currency);
	} catch {
		return null;
	}
}

/** Display string for an amount field from stored minor units. */
export function amountToInputValue(
	minor: number,
	currency: string = DEFAULT_CURRENCY,
): string {
	const decimals = currencyDecimals(currency);
	if (decimals === 0) return String(minor);
	const factor = 10 ** decimals;
	const negative = minor < 0;
	const abs = Math.abs(minor);
	const whole = Math.trunc(abs / factor);
	const frac = String(abs % factor).padStart(decimals, "0");
	return `${negative ? "-" : ""}${whole}.${frac}`;
}
