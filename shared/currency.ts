/**
 * Supported currencies and minor-unit helpers.
 * Money math in `shared/math.ts` stays integer-only and currency-agnostic.
 */

export type CurrencyDecimals = 0 | 2;

export type CurrencyConfig = {
	code: string;
	symbol: string;
	label: string;
	decimals: CurrencyDecimals;
	/** When true, render like `15,450 Ks` instead of `Ks15,450`. */
	symbolAfter?: boolean;
};

export const CURRENCIES = {
	THB: { code: "THB", symbol: "฿", label: "Thai Baht", decimals: 2 },
	USD: { code: "USD", symbol: "$", label: "US Dollar", decimals: 2 },
	SGD: { code: "SGD", symbol: "S$", label: "Singapore Dollar", decimals: 2 },
	EUR: { code: "EUR", symbol: "€", label: "Euro", decimals: 2 },
	GBP: { code: "GBP", symbol: "£", label: "British Pound", decimals: 2 },
	MYR: { code: "MYR", symbol: "RM", label: "Malaysian Ringgit", decimals: 2 },
	MMK: {
		code: "MMK",
		symbol: "Ks",
		label: "Myanmar Kyat",
		decimals: 0,
		symbolAfter: true,
	},
	JPY: { code: "JPY", symbol: "¥", label: "Japanese Yen", decimals: 0 },
	KRW: { code: "KRW", symbol: "₩", label: "Korean Won", decimals: 0 },
	VND: {
		code: "VND",
		symbol: "₫",
		label: "Vietnamese Dong",
		decimals: 0,
		symbolAfter: true,
	},
} as const satisfies Record<string, CurrencyConfig>;

export type SupportedCurrencyCode = keyof typeof CURRENCIES;

export const SUPPORTED_CURRENCY_CODES = Object.keys(
	CURRENCIES,
) as SupportedCurrencyCode[];

export const DEFAULT_CURRENCY: SupportedCurrencyCode = "USD";

export function isSupportedCurrency(code: string): code is SupportedCurrencyCode {
	return Object.prototype.hasOwnProperty.call(CURRENCIES, code.toUpperCase());
}

export function resolveCurrency(code: string): CurrencyConfig {
	const key = code.trim().toUpperCase();
	if (isSupportedCurrency(key)) return CURRENCIES[key];
	return CURRENCIES[DEFAULT_CURRENCY];
}

export function currencyDecimals(code: string): CurrencyDecimals {
	return resolveCurrency(code).decimals;
}

export function currencySymbol(code: string): string {
	return resolveCurrency(code).symbol;
}

/** Major units → integer minor units (e.g. 12.34 USD → 1234; 15450 MMK → 15450). */
export function toMinorUnits(amount: number, currency: string): number {
	if (!Number.isFinite(amount)) {
		throw new Error("Amount must be a finite number");
	}
	const decimals = currencyDecimals(currency);
	const factor = 10 ** decimals;
	return Math.round(amount * factor);
}

/** Integer minor units → major units. */
export function fromMinorUnits(minor: number, currency: string): number {
	if (!Number.isFinite(minor)) {
		throw new Error("Minor amount must be a finite number");
	}
	const decimals = currencyDecimals(currency);
	return minor / 10 ** decimals;
}

/**
 * Format minor units for display.
 * Examples: `฿185.00`, `$16.00`, `15,450 Ks` (no fractional part for 0-decimal currencies).
 */
export function formatMoney(minor: number, currency: string): string {
	const config = resolveCurrency(currency);
	const major = fromMinorUnits(minor, config.code);
	const formatted = new Intl.NumberFormat("en-US", {
		minimumFractionDigits: config.decimals,
		maximumFractionDigits: config.decimals,
	}).format(major);

	if (config.symbolAfter) {
		return `${formatted} ${config.symbol}`;
	}
	return `${config.symbol}${formatted}`;
}
