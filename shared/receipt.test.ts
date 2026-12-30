import { describe, expect, it } from "vitest";
import { receiptParseToMinorUnits } from "./receipt";

describe("receiptParseToMinorUnits", () => {
	it("converts THB major units with *100 minor units", () => {
		const bill = receiptParseToMinorUnits({
			title: "Som Tum",
			currency: "THB",
			tax: 12.95,
			serviceCharge: 0,
			discount: 0,
			printedTotal: 197.95,
			lineItems: [
				{ name: "Pad Thai", amount: 185 },
				{ name: "Thai iced tea", amount: 45 },
			],
		});
		expect(bill.currency).toBe("THB");
		expect(bill.lineItems[0]!.amount).toBe(18500);
		expect(bill.lineItems[1]!.amount).toBe(4500);
		expect(bill.tax).toBe(1295);
		expect(bill.printedTotal).toBe(19795);
	});

	it("keeps MMK amounts 1:1 (0-decimal) and never assumes USD cents", () => {
		const bill = receiptParseToMinorUnits({
			title: "Mandalay Tea Shop",
			currency: "MMK",
			currencyEvidence: "Ks symbol + Burmese script",
			tax: 0,
			serviceCharge: 0,
			discount: 500,
			printedTotal: 15450,
			lineItems: [{ name: "Mohinga", amount: 15950 }],
		});
		expect(bill.currency).toBe("MMK");
		expect(bill.lineItems[0]!.amount).toBe(15950);
		expect(bill.discount).toBe(500);
		expect(bill.printedTotal).toBe(15450);
	});
});
