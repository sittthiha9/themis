import { z } from "zod";

/** Integer minor units (e.g. cents). */
export const MoneySchema = z.number().int();

export const CreateLineItemSchema = z.object({
	name: z.string().min(1).max(200),
	amount: MoneySchema.nonnegative(),
});

/** JSON body for POST /api/rooms (pre-OCR testing). */
export const CreateRoomSchema = z.object({
	title: z.string().min(1).max(200).optional(),
	currency: z.string().min(1).max(8).default("USD"),
	tax: MoneySchema.nonnegative().default(0),
	serviceCharge: MoneySchema.nonnegative().default(0),
	discount: MoneySchema.nonnegative().default(0),
	hostName: z.string().min(1).max(80),
	lineItems: z.array(CreateLineItemSchema).min(1),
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

export const ClientEventSchema = z.union([
	JoinEventSchema,
	ToggleClaimEventSchema,
	SetClaimWeightEventSchema,
	HostEditItemEventSchema,
	MarkPaidEventSchema,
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
