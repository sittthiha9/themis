import {
	fromMinorUnits,
	toMinorUnits,
	type SupportedCurrencyCode,
} from "../../../shared/currency";
import { CreateRoomSchema, type CreateRoomInput } from "../../../shared/schemas";
import type { DraftPaymentMethod } from "./paymentWallet";
import { toRoomPaymentMethod } from "./paymentWallet";
import { loadPreferredCurrency, savePreferredCurrency } from "./preferredCurrency";
import { buildSampleBill } from "./sampleBill";

export type ReviewLine = {
	id: string;
	name: string;
	amount: number;
	needsReview: boolean;
};

export type ReviewDraft = {
	title: string;
	currency: SupportedCurrencyCode | string;
	hostName: string;
	tax: number;
	serviceCharge: number;
	discount: number;
	printedTotal: number | null;
	lineItems: ReviewLine[];
	paymentMethods: DraftPaymentMethod[];
};

export function createReviewDraftFromSample(
	hostName: string,
	currency: SupportedCurrencyCode = loadPreferredCurrency(),
): ReviewDraft {
	const sample = buildSampleBill(hostName, currency);
	return {
		title: sample.title ?? "Dinner",
		currency: sample.currency,
		hostName: sample.hostName,
		tax: sample.tax,
		serviceCharge: sample.serviceCharge,
		discount: sample.discount,
		printedTotal:
			sample.lineItems.reduce((s, i) => s + i.amount, 0) +
			sample.tax +
			sample.serviceCharge -
			sample.discount,
		lineItems: sample.lineItems.map((item, index) => ({
			id: crypto.randomUUID(),
			name: item.name,
			amount: item.amount,
			needsReview: index === 2 || index === 4,
		})),
		paymentMethods: [],
	};
}

/** Build a host-review draft from VLM output already converted to minor units. */
export function createReviewDraftFromParsedBill(
	hostName: string,
	bill: {
		title: string | null;
		currency: string;
		tax: number;
		serviceCharge: number;
		discount: number;
		printedTotal: number | null;
		lineItems: Array<{ name: string; amount: number; needsReview: boolean }>;
	},
): ReviewDraft {
	const currency = bill.currency;
	savePreferredCurrency(currency);
	return {
		title: bill.title?.trim() || "Dinner",
		currency,
		hostName,
		tax: bill.tax,
		serviceCharge: bill.serviceCharge,
		discount: bill.discount,
		printedTotal: bill.printedTotal,
		lineItems: bill.lineItems.map((item) => ({
			id: crypto.randomUUID(),
			name: item.name,
			amount: item.amount,
			needsReview: item.needsReview,
		})),
		paymentMethods: [],
	};
}

/**
 * Persist host override, retarget draft currency, and rewrite minor units so the
 * same major-unit figures remain (e.g. 16.00 USD → 16 MMK / 1600 JPY cents→yen).
 */
export function setDraftCurrency(
	draft: ReviewDraft,
	currency: SupportedCurrencyCode,
): ReviewDraft {
	savePreferredCurrency(currency);
	if (draft.currency === currency) return draft;

	const from = draft.currency;
	const convert = (minor: number) =>
		toMinorUnits(fromMinorUnits(minor, from), currency);

	return {
		...draft,
		currency,
		tax: convert(draft.tax),
		serviceCharge: convert(draft.serviceCharge),
		discount: convert(draft.discount),
		printedTotal:
			draft.printedTotal == null ? null : convert(draft.printedTotal),
		lineItems: draft.lineItems.map((line) => ({
			...line,
			amount: convert(line.amount),
		})),
		paymentMethods: draft.paymentMethods,
	};
}

export function draftToCreatePayload(draft: ReviewDraft): CreateRoomInput {
	const title = draft.title.trim();
	const readyMethods = draft.paymentMethods
		.map((method) => toRoomPaymentMethod(method))
		.filter((method): method is NonNullable<typeof method> => method != null);

	return CreateRoomSchema.parse({
		title: title.length > 0 ? title : undefined,
		currency: draft.currency,
		hostName: draft.hostName.trim(),
		tax: draft.tax,
		serviceCharge: draft.serviceCharge,
		discount: draft.discount,
		lineItems: draft.lineItems.map(({ name, amount }) => ({
			name: name.trim(),
			amount,
		})),
		// uploaded_qr without r2Key is attached after create + R2 upload
		paymentMethods: readyMethods,
	});
}

export function draftComputedTotal(draft: ReviewDraft): number {
	const subtotal = draft.lineItems.reduce((sum, item) => sum + item.amount, 0);
	return subtotal + draft.tax + draft.serviceCharge - draft.discount;
}

export function draftHasMismatch(draft: ReviewDraft): boolean {
	if (draft.printedTotal == null) return false;
	return draftComputedTotal(draft) !== draft.printedTotal;
}

export function draftValidationMessage(draft: ReviewDraft): string | null {
	const readyMethods = draft.paymentMethods
		.filter((method) => method.type !== "uploaded_qr" || Boolean(method.previewDataUrl || method.r2Key))
		.map((method) =>
			method.type === "uploaded_qr"
				? {
						...method,
						r2Key: method.r2Key || "pending-upload",
					}
				: method,
		);

	const result = CreateRoomSchema.safeParse({
		title: draft.title.trim() || undefined,
		currency: draft.currency,
		hostName: draft.hostName.trim(),
		tax: draft.tax,
		serviceCharge: draft.serviceCharge,
		discount: draft.discount,
		lineItems: draft.lineItems.map(({ name, amount }) => ({
			name: name.trim(),
			amount,
		})),
		paymentMethods: readyMethods,
	});
	if (result.success) return null;
	const issue = result.error.issues[0];
	return issue?.message ?? "Fix the bill before opening the room";
}
