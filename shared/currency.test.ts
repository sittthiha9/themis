import { describe, expect, it } from "vitest";
import {
	currencyDecimals,
	formatMoney,
	fromMinorUnits,
	resolveCurrency,
	toMinorUnits,
} from "./currency";
import { distributeByWeights } from "./math";

describe("currency helpers", () => {
	it("converts 2-decimal currencies to/from minor units", () => {
		expect(toMinorUnits(185, "THB")).toBe(18500);
		expect(toMinorUnits(12.34, "USD")).toBe(1234);
		expect(toMinorUnits(0.1, "SGD")).toBe(10);
		expect(fromMinorUnits(18500, "THB")).toBe(185);
		expect(fromMinorUnits(1234, "USD")).toBe(12.34);
	});

	it("treats 0-decimal currencies as 1:1 minor units", () => {
		expect(currencyDecimals("MMK")).toBe(0);
		expect(toMinorUnits(15450, "MMK")).toBe(15450);
		expect(fromMinorUnits(15450, "MMK")).toBe(15450);
		expect(toMinorUnits(1200.4, "JPY")).toBe(1200);
		expect(toMinorUnits(1200.6, "KRW")).toBe(1201);
	});

	it("formats with decimals respected and preferred symbols", () => {
		expect(formatMoney(18500, "THB")).toBe("฿185.00");
		expect(formatMoney(1600, "USD")).toBe("$16.00");
		expect(formatMoney(15450, "MMK")).toBe("15,450 Ks");
		expect(formatMoney(1200, "JPY")).toBe("¥1,200");
		expect(formatMoney(9900, "VND")).toBe("9,900 ₫");
		expect(resolveCurrency("mmk").symbol).toBe("Ks");
	});
});

describe("0-decimal currency splits (math stays integer-agnostic)", () => {
	it("splits 10000 MMK three ways without drift (3334 + 3333 + 3333)", () => {
		const parts = distributeByWeights(10_000, [1, 1, 1]);
		expect(parts).toEqual([3334, 3333, 3333]);
		expect(parts.reduce((a, b) => a + b, 0)).toBe(10_000);
		expect(formatMoney(parts[0]!, "MMK")).toBe("3,334 Ks");
		expect(formatMoney(parts[1]!, "MMK")).toBe("3,333 Ks");
	});
});
