import { describe, expect, it } from "vitest";
import { calculateSplit, distributeByWeights } from "./math";

describe("distributeByWeights", () => {
	it("splits 100 three ways with zero rounding drift (33 + 33 + 34)", () => {
		const parts = distributeByWeights(100, [1, 1, 1]);
		expect(parts).toEqual([34, 33, 33]);
		expect(parts.reduce((a, b) => a + b, 0)).toBe(100);
	});

	it("splits 10000 MMK (0-decimal minor units) three ways without drift", () => {
		const parts = distributeByWeights(10_000, [1, 1, 1]);
		expect(parts).toEqual([3334, 3333, 3333]);
		expect(parts.reduce((a, b) => a + b, 0)).toBe(10_000);
	});

	it("supports weighted portions like 2/3 vs 1/3", () => {
		const parts = distributeByWeights(100, [2, 1]);
		expect(parts).toEqual([67, 33]);
		expect(parts.reduce((a, b) => a + b, 0)).toBe(100);
	});

	it("returns zeros when total is zero", () => {
		expect(distributeByWeights(0, [1, 1, 1])).toEqual([0, 0, 0]);
	});
});

describe("calculateSplit", () => {
	it("splits a single item evenly across three participants", () => {
		const result = calculateSplit({
			lineItems: [
				{
					id: "steak",
					amount: 100,
					claims: [
						{ participantId: "a", weight: 1 },
						{ participantId: "b", weight: 1 },
						{ participantId: "c", weight: 1 },
					],
				},
			],
		});

		const totals = result.participants.map((p) => p.total).sort((x, y) => x - y);
		expect(totals).toEqual([33, 33, 34]);
		expect(result.participants.reduce((s, p) => s + p.total, 0)).toBe(100);
		expect(result.unclaimed.total).toBe(0);
		expect(result.billTotal).toBe(100);
	});

	it("applies weighted claims across line items", () => {
		const result = calculateSplit({
			lineItems: [
				{
					id: "pizza",
					amount: 3000, // $30.00
					claims: [
						{ participantId: "alice", weight: 2 },
						{ participantId: "bob", weight: 1 },
					],
				},
			],
		});

		const byId = Object.fromEntries(
			result.participants.map((p) => [p.participantId, p]),
		);
		expect(byId.alice!.subtotal).toBe(2000);
		expect(byId.bob!.subtotal).toBe(1000);
		expect(byId.alice!.total + byId.bob!.total).toBe(3000);
		expect(result.billTotal).toBe(3000);
	});

	it("distributes tax, service charge, and discount proportionally", () => {
		const result = calculateSplit({
			lineItems: [
				{
					id: "entree",
					amount: 6000,
					claims: [
						{ participantId: "alice", weight: 2 },
						{ participantId: "bob", weight: 1 },
					],
				},
			],
			tax: 600,
			serviceCharge: 900,
			discount: 300,
		});

		const byId = Object.fromEntries(
			result.participants.map((p) => [p.participantId, p]),
		);

		// Alice 2/3 of 6000 = 4000; Bob 1/3 = 2000
		expect(byId.alice!.subtotal).toBe(4000);
		expect(byId.bob!.subtotal).toBe(2000);

		// Tax 600 → Alice 400, Bob 200
		expect(byId.alice!.tax).toBe(400);
		expect(byId.bob!.tax).toBe(200);

		// Service 900 → Alice 600, Bob 300
		expect(byId.alice!.serviceCharge).toBe(600);
		expect(byId.bob!.serviceCharge).toBe(300);

		// Discount 300 → Alice 200, Bob 100
		expect(byId.alice!.discount).toBe(200);
		expect(byId.bob!.discount).toBe(100);

		expect(byId.alice!.total).toBe(4000 + 400 + 600 - 200);
		expect(byId.bob!.total).toBe(2000 + 200 + 300 - 100);

		const paid =
			result.participants.reduce((s, p) => s + p.total, 0) +
			result.unclaimed.total;
		expect(paid).toBe(result.billTotal);
		expect(result.billTotal).toBe(6000 + 600 + 900 - 300);
	});

	it("tracks unclaimed items and assigns them a proportional share of adjustments", () => {
		const result = calculateSplit({
			lineItems: [
				{
					id: "claimed",
					amount: 5000,
					claims: [{ participantId: "alice", weight: 1 }],
				},
				{
					id: "left-on-table",
					amount: 5000,
					claims: [],
				},
			],
			tax: 1000,
			discount: 200,
		});

		expect(result.participants).toHaveLength(1);
		expect(result.participants[0]!.participantId).toBe("alice");
		expect(result.participants[0]!.subtotal).toBe(5000);
		expect(result.unclaimed.subtotal).toBe(5000);

		// Equal subtotals → equal tax / discount shares
		expect(result.participants[0]!.tax).toBe(500);
		expect(result.unclaimed.tax).toBe(500);
		expect(result.participants[0]!.discount).toBe(100);
		expect(result.unclaimed.discount).toBe(100);

		expect(result.participants[0]!.total).toBe(5000 + 500 - 100);
		expect(result.unclaimed.total).toBe(5000 + 500 - 100);

		const paid =
			result.participants.reduce((s, p) => s + p.total, 0) +
			result.unclaimed.total;
		expect(paid).toBe(result.billTotal);
		expect(result.billTotal).toBe(10000 + 1000 - 200);
	});

	it("keeps participant + unclaimed totals equal to the bill with mixed claims", () => {
		const result = calculateSplit({
			lineItems: [
				{
					id: "shared-app",
					amount: 1500,
					claims: [
						{ participantId: "a", weight: 1 },
						{ participantId: "b", weight: 1 },
						{ participantId: "c", weight: 1 },
					],
				},
				{
					id: "main-a",
					amount: 2200,
					claims: [{ participantId: "a", weight: 1 }],
				},
				{
					id: "main-bc",
					amount: 3300,
					claims: [
						{ participantId: "b", weight: 2 },
						{ participantId: "c", weight: 1 },
					],
				},
				{
					id: "mystery",
					amount: 99,
					claims: [],
				},
			],
			tax: 777,
			serviceCharge: 555,
			discount: 111,
		});

		const paid =
			result.participants.reduce((s, p) => s + p.total, 0) +
			result.unclaimed.total;
		expect(paid).toBe(result.billTotal);
		expect(result.unclaimed.subtotal).toBe(99);
		expect(result.billTotal).toBe(1500 + 2200 + 3300 + 99 + 777 + 555 - 111);
	});
});
