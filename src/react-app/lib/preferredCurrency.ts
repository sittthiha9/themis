import {
	DEFAULT_CURRENCY,
	isSupportedCurrency,
	type SupportedCurrencyCode,
} from "../../../shared/currency";

const STORAGE_KEY = "themis:preferred-currency";

export function loadPreferredCurrency(): SupportedCurrencyCode {
	try {
		const normalized = localStorage.getItem(STORAGE_KEY)?.trim().toUpperCase();
		if (normalized && isSupportedCurrency(normalized)) return normalized;
	} catch {
		/* private mode / SSR */
	}
	return DEFAULT_CURRENCY;
}

export function savePreferredCurrency(code: string): void {
	const normalized = code.trim().toUpperCase();
	if (!isSupportedCurrency(normalized)) return;
	try {
		localStorage.setItem(STORAGE_KEY, normalized);
	} catch {
		/* ignore */
	}
}
