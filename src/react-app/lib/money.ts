/** Format integer minor units as a currency string. */
export function formatMoney(
	amount: number,
	currency = "USD",
	locale = "en-US",
): string {
	return new Intl.NumberFormat(locale, {
		style: "currency",
		currency,
	}).format(amount / 100);
}

/** Parse a currency-ish input string into integer minor units. */
export function parseMoneyInput(raw: string): number | null {
	const cleaned = raw.replace(/[^0-9.]/g, "");
	if (!cleaned) return null;
	const value = Number.parseFloat(cleaned);
	if (!Number.isFinite(value) || value < 0) return null;
	return Math.round(value * 100);
}

export function centsToInput(amount: number): string {
	return (amount / 100).toFixed(2);
}
