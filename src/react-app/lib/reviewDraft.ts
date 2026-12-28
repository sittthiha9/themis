import { CreateRoomSchema, type CreateRoomInput } from "../../../shared/schemas";
import { buildSampleBill } from "./sampleBill";

/** Frontend-only review line (not part of WS/API contracts). */
export type ReviewLine = {
	id: string;
	name: string;
	amount: number;
	needsReview: boolean;
};

export type ReviewDraft = {
	title: string;
	currency: string;
	hostName: string;
	tax: number;
	serviceCharge: number;
	discount: number;
	/** Optional printed total from the receipt; used for mismatch warning UI. */
	printedTotal: number | null;
	lineItems: ReviewLine[];
};

export function createReviewDraftFromSample(hostName: string): ReviewDraft {
	const sample = buildSampleBill(hostName);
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
	};
}

/** Build and validate the create-room payload. Throws ZodError on invalid draft. */
export function draftToCreatePayload(draft: ReviewDraft): CreateRoomInput {
	const title = draft.title.trim();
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
	});
	if (result.success) return null;
	const issue = result.error.issues[0];
	return issue?.message ?? "Fix the bill before opening the room";
}
