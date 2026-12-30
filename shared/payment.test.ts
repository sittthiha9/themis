import { describe, expect, it } from "vitest";
import { PaymentMethodSchema, PaymentMethodsSchema } from "./payment";

describe("PaymentMethodSchema", () => {
	it("accepts promptpay, uploaded_qr, and manual variants", () => {
		const promptpay = PaymentMethodSchema.parse({
			id: "pp1",
			type: "promptpay",
			label: "PromptPay",
			target: "0812345678",
			targetType: "MSISDN",
			accountName: "Alex",
		});
		expect(promptpay.type).toBe("promptpay");

		const qr = PaymentMethodSchema.parse({
			id: "qr1",
			type: "uploaded_qr",
			label: "KPay",
			r2Key: "room/payment-qr/abc.png",
			accountName: "Alex",
			accountNumber: "0912345678",
		});
		expect(qr.type).toBe("uploaded_qr");

		const manual = PaymentMethodSchema.parse({
			id: "m1",
			type: "manual",
			label: "KBank",
			bankOrWallet: "Kasikorn",
			accountName: "Alex",
			accountNumber: "123-4-56789-0",
		});
		expect(manual.type).toBe("manual");
	});

	it("caps rooms at 4 payment methods", () => {
		const methods = Array.from({ length: 4 }, (_, i) => ({
			id: `m${i}`,
			type: "manual" as const,
			label: `Bank ${i}`,
			bankOrWallet: "Bank",
			accountName: "Host",
			accountNumber: `${i}`,
		}));
		expect(PaymentMethodsSchema.parse(methods)).toHaveLength(4);
		expect(() =>
			PaymentMethodsSchema.parse([
				...methods,
				{
					id: "m5",
					type: "manual",
					label: "Extra",
					bankOrWallet: "Bank",
					accountName: "Host",
					accountNumber: "5",
				},
			]),
		).toThrow();
	});
});
