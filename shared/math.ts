/**
 * Bill-split math using integer minor units and the Largest Remainder Method.
 * All monetary values are integers (e.g. cents). Never use floats for money.
 */

/** Integer minor units (e.g. cents). */
export type Money = number;

export interface Claim {
	participantId: string;
	/** Relative weight (e.g. 1 for equal, or 2 and 1 for 2/3 vs 1/3). */
	weight: number;
}

export interface LineItem {
	id: string;
	/** Amount in minor units. */
	amount: Money;
	claims: Claim[];
}

export interface BillInput {
	lineItems: LineItem[];
	/** Absolute tax amount in minor units. */
	tax?: Money;
	/** Absolute service charge in minor units. */
	serviceCharge?: Money;
	/** Absolute discount in minor units (subtracted from the bill). */
	discount?: Money;
}

export interface ParticipantShare {
	participantId: string;
	/** Sum of claimed line-item portions before tax / service / discount. */
	subtotal: Money;
	tax: Money;
	serviceCharge: Money;
	discount: Money;
	total: Money;
}

export interface UnclaimedShare {
	subtotal: Money;
	tax: Money;
	serviceCharge: Money;
	discount: Money;
	total: Money;
}

export interface SplitResult {
	participants: ParticipantShare[];
	unclaimed: UnclaimedShare;
	/** Grand total: sum(line items) + tax + serviceCharge - discount. */
	billTotal: Money;
}

/**
 * Distribute `total` across parties by relative `weights` using the
 * Largest Remainder Method so parts always sum exactly to `total`.
 *
 * Integer form: each party gets floor((weight * total) / weightSum), then
 * leftover cents go to the parties with the largest remainders.
 */
export function distributeByWeights(
	total: Money,
	weights: readonly number[],
): Money[] {
	const n = weights.length;
	if (n === 0) return [];
	if (total === 0) return Array.from({ length: n }, () => 0);

	const weightSum = weights.reduce((sum, w) => sum + w, 0);
	if (weightSum <= 0) {
		throw new Error("Weight sum must be positive");
	}

	const floors: Money[] = new Array(n);
	const remainders: { index: number; remainder: number }[] = new Array(n);
	let assigned = 0;

	for (let i = 0; i < n; i++) {
		const product = weights[i]! * total;
		floors[i] = Math.floor(product / weightSum);
		remainders[i] = { index: i, remainder: product % weightSum };
		assigned += floors[i]!;
	}

	const leftover = total - assigned;
	// Stable sort: larger remainder first; tie-break by lower index for determinism.
	remainders.sort((a, b) => {
		if (b.remainder !== a.remainder) return b.remainder - a.remainder;
		return a.index - b.index;
	});

	for (let i = 0; i < leftover; i++) {
		floors[remainders[i]!.index]! += 1;
	}

	return floors;
}

function shareTotal(
	subtotal: Money,
	tax: Money,
	serviceCharge: Money,
	discount: Money,
): Money {
	return subtotal + tax + serviceCharge - discount;
}

/**
 * Calculate each participant's exact share of a bill.
 *
 * - Line items are split by claim weights (Largest Remainder Method).
 * - Items with no claims contribute to the unclaimed pool.
 * - Tax, service charge, and discount are distributed proportionally to
 *   each party's subtotal (including the unclaimed pool).
 */
export function calculateSplit(input: BillInput): SplitResult {
	const tax = input.tax ?? 0;
	const serviceCharge = input.serviceCharge ?? 0;
	const discount = input.discount ?? 0;

	const subtotals = new Map<string, Money>();
	let unclaimedSubtotal = 0;
	let itemsSubtotal = 0;

	for (const item of input.lineItems) {
		itemsSubtotal += item.amount;

		if (item.claims.length === 0) {
			unclaimedSubtotal += item.amount;
			continue;
		}

		const weights = item.claims.map((c) => c.weight);
		const portions = distributeByWeights(item.amount, weights);

		for (let i = 0; i < item.claims.length; i++) {
			const participantId = item.claims[i]!.participantId;
			subtotals.set(
				participantId,
				(subtotals.get(participantId) ?? 0) + portions[i]!,
			);
		}
	}

	const participantIds = [...subtotals.keys()].sort();
	const partySubtotals: Money[] = [
		...participantIds.map((id) => subtotals.get(id)!),
		unclaimedSubtotal,
	];

	// Proportional bases for tax / service / discount. If everything is
	// unclaimed or zero, put the full adjustment on the unclaimed pool so
	// the bill still balances.
	const basisSum = partySubtotals.reduce((sum, s) => sum + s, 0);
	const distributionWeights =
		basisSum > 0 ? partySubtotals : [...participantIds.map(() => 0), 1];

	const taxShares = distributeByWeights(tax, distributionWeights);
	const serviceShares = distributeByWeights(serviceCharge, distributionWeights);
	const discountShares = distributeByWeights(discount, distributionWeights);

	const participants: ParticipantShare[] = participantIds.map((id, i) => {
		const subtotal = partySubtotals[i]!;
		const pTax = taxShares[i]!;
		const pService = serviceShares[i]!;
		const pDiscount = discountShares[i]!;
		return {
			participantId: id,
			subtotal,
			tax: pTax,
			serviceCharge: pService,
			discount: pDiscount,
			total: shareTotal(subtotal, pTax, pService, pDiscount),
		};
	});

	const uIdx = participantIds.length;
	const unclaimed: UnclaimedShare = {
		subtotal: unclaimedSubtotal,
		tax: taxShares[uIdx]!,
		serviceCharge: serviceShares[uIdx]!,
		discount: discountShares[uIdx]!,
		total: shareTotal(
			unclaimedSubtotal,
			taxShares[uIdx]!,
			serviceShares[uIdx]!,
			discountShares[uIdx]!,
		),
	};

	const billTotal = itemsSubtotal + tax + serviceCharge - discount;

	return { participants, unclaimed, billTotal };
}
