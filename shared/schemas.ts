import { z } from "zod";
import {
	DEFAULT_CURRENCY,
	SUPPORTED_CURRENCY_CODES,
	type SupportedCurrencyCode,
} from "./currency";
import {
	PaymentMethodSchema,
	PaymentMethodsSchema,
} from "./payment";

export {
	MAX_PAYMENT_METHODS,
	ManualMethodSchema,
	PaymentMethodSchema,
	PaymentMethodsSchema,
	PromptPayMethodSchema,
	PromptPayTargetTypeSchema,
	UploadedQrMethodSchema,
	isUploadedQrMethod,
	paymentMethodTabLabel,
	type ManualMethod,
	type PaymentMethod,
	type PromptPayMethod,
	type UploadedQrMethod,
} from "./payment";

/** Integer minor units (e.g. cents, or whole kyat/yen when decimals = 0). */
export const MoneySchema = z.number().int();

export const CurrencyCodeSchema = z.enum(
	SUPPORTED_CURRENCY_CODES as [SupportedCurrencyCode, ...SupportedCurrencyCode[]],
);

export const CreateLineItemSchema = z.object({
	name: z.string().min(1).max(200),
	amount: MoneySchema.nonnegative(),
});

/** JSON body for POST /api/rooms (pre-OCR testing). */
export const CreateRoomSchema = z.object({
	title: z.string().min(1).max(200).optional(),
	currency: CurrencyCodeSchema.default(DEFAULT_CURRENCY),
	tax: MoneySchema.nonnegative().default(0),
	serviceCharge: MoneySchema.nonnegative().default(0),
	discount: MoneySchema.nonnegative().default(0),
	hostName: z.string().min(1).max(80),
	lineItems: z.array(CreateLineItemSchema).min(1),
	paymentMethods: PaymentMethodsSchema.default([]),
});

export type CreateRoomInput = z.infer<typeof CreateRoomSchema>;

export const ClaimSnapshotSchema = z.object({
	participantId: z.string(),
	weight: z.number().int().positive(),
});

export const LineItemSnapshotSchema = z.object({
	id: z.string(),
	name: z.string(),
	amount: MoneySchema,
	claims: z.array(ClaimSnapshotSchema),
});

export const ParticipantSnapshotSchema = z.object({
	id: z.string(),
	name: z.string(),
	isHost: z.boolean(),
	isPaid: z.boolean(),
});

export const ParticipantShareSchema = z.object({
	participantId: z.string(),
	subtotal: MoneySchema,
	tax: MoneySchema,
	serviceCharge: MoneySchema,
	discount: MoneySchema,
	total: MoneySchema,
});

export const UnclaimedShareSchema = z.object({
	subtotal: MoneySchema,
	tax: MoneySchema,
	serviceCharge: MoneySchema,
	discount: MoneySchema,
	total: MoneySchema,
});

export const RoomSnapshotSchema = z.object({
	type: z.literal("room_snapshot"),
	roomId: z.string(),
	title: z.string().nullable(),
	currency: z.string(),
	tax: MoneySchema,
	serviceCharge: MoneySchema,
	discount: MoneySchema,
	hostParticipantId: z.string().nullable(),
	participants: z.array(ParticipantSnapshotSchema),
	/** Participant IDs with an active WebSocket (derived from connections). */
	onlineParticipantIds: z.array(z.string()),
	lineItems: z.array(LineItemSnapshotSchema),
	paymentMethods: PaymentMethodsSchema.default([]),
	split: z.object({
		participants: z.array(ParticipantShareSchema),
		unclaimed: UnclaimedShareSchema,
		billTotal: MoneySchema,
	}),
	expiresAt: z.number().int(),
});

export type RoomSnapshot = z.infer<typeof RoomSnapshotSchema>;

/** Client → server: identify / create participant on connect. */
export const JoinEventSchema = z.object({
	type: z.literal("join"),
	participantId: z.string().min(1).optional(),
	name: z.string().min(1).max(80),
});

/** Client → server: claim or unclaim a line item (default weight 1). */
export const ToggleClaimEventSchema = z.object({
	type: z.literal("toggle_claim"),
	lineItemId: z.string().min(1),
});

/** Client → server: set relative claim weight on a line item. */
export const SetClaimWeightEventSchema = z.object({
	type: z.literal("set_claim_weight"),
	lineItemId: z.string().min(1),
	weight: z.number().int().positive(),
});

/** Client → server (host): add / update / remove line items. */
export const HostEditItemEventSchema = z.discriminatedUnion("action", [
	z.object({
		type: z.literal("host_edit_item"),
		action: z.literal("add"),
		name: z.string().min(1).max(200),
		amount: MoneySchema.nonnegative(),
	}),
	z.object({
		type: z.literal("host_edit_item"),
		action: z.literal("update"),
		lineItemId: z.string().min(1),
		name: z.string().min(1).max(200).optional(),
		amount: MoneySchema.nonnegative().optional(),
	}),
	z.object({
		type: z.literal("host_edit_item"),
		action: z.literal("remove"),
		lineItemId: z.string().min(1),
	}),
]);

/** Client → server: mark a participant as paid / unpaid. */
export const MarkPaidEventSchema = z.object({
	type: z.literal("mark_paid"),
	participantId: z.string().min(1).optional(),
	isPaid: z.boolean(),
});

/** Client → server (host): attach a payment method (max 4 total). */
export const HostAddPaymentMethodEventSchema = z.object({
	type: z.literal("host_add_payment_method"),
	method: PaymentMethodSchema,
});

/** Client → server (host): detach a payment method by id. */
export const HostRemovePaymentMethodEventSchema = z.object({
	type: z.literal("host_remove_payment_method"),
	methodId: z.string().min(1),
});

/** Client → server (host): replace the full payment-methods list. */
export const HostSetPaymentMethodsEventSchema = z.object({
	type: z.literal("host_set_payment_methods"),
	methods: PaymentMethodsSchema,
});

export const ClientEventSchema = z.union([
	JoinEventSchema,
	ToggleClaimEventSchema,
	SetClaimWeightEventSchema,
	HostEditItemEventSchema,
	MarkPaidEventSchema,
	HostAddPaymentMethodEventSchema,
	HostRemovePaymentMethodEventSchema,
	HostSetPaymentMethodsEventSchema,
]);

export type ClientEvent = z.infer<typeof ClientEventSchema>;

export const ErrorEventSchema = z.object({
	type: z.literal("error"),
	message: z.string(),
});

/** Server → client: paid flags cleared because totals changed. */
export const PaidStatusResetEventSchema = z.object({
	type: z.literal("paid_status_reset"),
	participantIds: z.array(z.string().min(1)).min(1),
});

export const ServerEventSchema = z.discriminatedUnion("type", [
	RoomSnapshotSchema,
	ErrorEventSchema,
	PaidStatusResetEventSchema,
]);

export type ServerEvent = z.infer<typeof ServerEventSchema>;

/** Persisted on the WebSocket attachment across hibernation. */
export const ConnectionStateSchema = z.object({
	participantId: z.string(),
	name: z.string(),
});

export type ConnectionState = z.infer<typeof ConnectionStateSchema>;

/** Dish row for hybrid / cloud translation. */
export const TranslateDishItemSchema = z.object({
	id: z.string().min(1).max(80),
	name: z.string().min(1).max(200),
});

/** POST /api/ai/translate */
export const TranslateRequestSchema = z.object({
	items: z.array(TranslateDishItemSchema).min(1).max(80),
	targetLanguage: z
		.string()
		.min(2)
		.max(35)
		.regex(/^[A-Za-z]{2,3}(?:-[A-Za-z0-9]{2,8})*$/, "Invalid BCP-47 language tag"),
});

export type TranslateRequest = z.infer<typeof TranslateRequestSchema>;

export const TranslateResponseSchema = z.object({
	items: z.array(
		z.object({
			id: z.string(),
			name: z.string(),
			translatedName: z.string(),
		}),
	),
});

export type TranslateResponse = z.infer<typeof TranslateResponseSchema>;

/** Exact owed line — amounts must already be formatted from shared/math. */
export const RecapOwesSchema = z.object({
	name: z.string().min(1).max(80),
	amountFormatted: z.string().min(1).max(40),
});

/** POST /api/ai/recap — structured bill digest for a friendly group-chat intro. */
export const RecapRequestSchema = z.object({
	restaurantName: z.string().min(1).max(200),
	dishes: z.array(z.string().min(1).max(200)).max(80),
	whoPaid: z.array(z.string().min(1).max(80)).max(40),
	whoOwes: z.array(RecapOwesSchema).max(40),
	/** Optional pre-formatted block; when omitted the server builds one from fields above. */
	summaryText: z.string().min(1).max(8000).optional(),
});

export type RecapRequest = z.infer<typeof RecapRequestSchema>;

export const RecapResponseSchema = z.object({
	recap: z.string().min(1).max(2000),
});

export type RecapResponse = z.infer<typeof RecapResponseSchema>;

/** Soft body-size ceiling for AI fallback routes (UTF-8 JSON bytes). */
export const AI_PAYLOAD_MAX_BYTES = 16_384;

/**
 * Raw Gemini Vision receipt extract — amounts are major units as printed
 * (e.g. 185.00 THB or 15450 MMK). Convert with `toMinorUnits` before storage.
 */
export const ReceiptParseLineSchema = z.object({
	name: z.string().min(1).max(200),
	/** Major-unit amount as shown on the receipt (not minor units). */
	amount: z.number().finite().nonnegative(),
	needsReview: z.boolean().optional().default(false),
});

export const ReceiptParseResultSchema = z.object({
	title: z.string().min(1).max(200).nullable().optional(),
	/** ISO-4217 code inferred from receipt clues — never blindly assume USD. */
	currency: CurrencyCodeSchema,
	currencyConfidence: z.enum(["high", "medium", "low"]).optional(),
	currencyEvidence: z.string().max(400).optional(),
	tax: z.number().finite().nonnegative().default(0),
	serviceCharge: z.number().finite().nonnegative().default(0),
	discount: z.number().finite().nonnegative().default(0),
	printedTotal: z.number().finite().nonnegative().nullable().optional(),
	lineItems: z.array(ReceiptParseLineSchema).min(1).max(80),
});

export type ReceiptParseResult = z.infer<typeof ReceiptParseResultSchema>;
