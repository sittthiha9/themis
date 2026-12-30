import { z } from "zod";

export const MAX_PAYMENT_METHODS = 4;

export const PromptPayTargetTypeSchema = z.enum([
	"MSISDN",
	"NATID",
	"EWALLETID",
]);

export const PromptPayMethodSchema = z.object({
	id: z.string().min(1).max(80),
	type: z.literal("promptpay"),
	label: z.string().min(1).max(40),
	target: z.string().min(3).max(64),
	targetType: PromptPayTargetTypeSchema,
	accountName: z.string().min(1).max(80).optional(),
});

export const UploadedQrMethodSchema = z.object({
	id: z.string().min(1).max(80),
	type: z.literal("uploaded_qr"),
	label: z.string().min(1).max(40),
	r2Key: z.string().min(1).max(200),
	accountName: z.string().min(1).max(80).optional(),
	accountNumber: z.string().min(1).max(64).optional(),
	note: z.string().max(200).optional(),
});

export const ManualMethodSchema = z.object({
	id: z.string().min(1).max(80),
	type: z.literal("manual"),
	label: z.string().min(1).max(40),
	bankOrWallet: z.string().min(1).max(80),
	accountName: z.string().min(1).max(80),
	accountNumber: z.string().min(1).max(64),
	note: z.string().max(200).optional(),
});

export const PaymentMethodSchema = z.discriminatedUnion("type", [
	PromptPayMethodSchema,
	UploadedQrMethodSchema,
	ManualMethodSchema,
]);

export const PaymentMethodsSchema = z
	.array(PaymentMethodSchema)
	.max(MAX_PAYMENT_METHODS);

export type PromptPayMethod = z.infer<typeof PromptPayMethodSchema>;
export type UploadedQrMethod = z.infer<typeof UploadedQrMethodSchema>;
export type ManualMethod = z.infer<typeof ManualMethodSchema>;
export type PaymentMethod = z.infer<typeof PaymentMethodSchema>;

export function paymentMethodTabLabel(method: PaymentMethod): string {
	return method.label.trim() || method.type;
}

export function isUploadedQrMethod(
	method: PaymentMethod,
): method is UploadedQrMethod {
	return method.type === "uploaded_qr";
}
