import { SUPPORTED_CURRENCY_CODES } from "../../shared/currency";

export {
	parseReceiptJsonText,
	receiptParseToMinorUnits,
	type ReceiptBillMinor,
} from "../../shared/receipt";

/** Gemini Vision system/user prompt for structured receipt extraction. */
export const RECEIPT_PARSE_PROMPT = [
	"Extract a dinner receipt into JSON. Return ONLY valid JSON matching this shape:",
	JSON.stringify(
		{
			title: "Restaurant name or null",
			currency: "ISO-4217 code from the supported list",
			currencyConfidence: "high|medium|low",
			currencyEvidence: "short reason (symbol, VAT, language, phone prefix)",
			tax: 0,
			serviceCharge: 0,
			discount: 0,
			printedTotal: 0,
			lineItems: [{ name: "Dish", amount: 0, needsReview: false }],
		},
		null,
		2,
	),
	"",
	`Supported currencies ONLY: ${SUPPORTED_CURRENCY_CODES.join(", ")}.`,
	"",
	"CURRENCY RULES (do NOT default blindly to USD):",
	"- Infer ISO-4217 from receipt clues: currency symbols (฿ THB, Ks/Kyat MMK, ¥ JPY, ₩ KRW, ₫ VND, S$ SGD, RM MYR, € EUR, £ GBP, $ alone is ambiguous).",
	"- Script / language: Thai script → prefer THB; Burmese script → prefer MMK; Japanese → prefer JPY; Korean → prefer KRW; Vietnamese → prefer VND.",
	"- Tax clues: VAT 7% / ภาษีมูลค่าเพิ่ม → THB; GST 9% → SGD; SST → MYR.",
	"- Phone prefixes: +66 → THB; +95 → MMK; +81 → JPY; +82 → KRW; +84 → VND; +65 → SGD; +60 → MYR.",
	"- If `$` appears with US address/phone (+1) → USD; with Singapore clues → SGD; otherwise set currencyConfidence to low and pick the best guess.",
	"",
	"LINE ITEM RULES:",
	"- Skip section headers (e.g. --อาหาร--, --เครื่องดื่ม--), table numbers, bill numbers, timestamps, and staff lines.",
	"- Strip leading row numbers (e.g. '1.', '2.') from item names; keep the dish name in its original script.",
	"- When Qty > 1, use the printed line total in the price column (do NOT multiply by Qty unless clearly labeled as unit price).",
	"- Cross-check sum(lineItems) against printed Sub Total and sum + tax + service - discount against printedTotal; use reconciliation to resolve creased/ambiguous digits (e.g. '20U' -> 200) and mark those items needsReview: true.",
	"- Do not double-count numbers embedded in item names (e.g. 'ข้าวผัดปูกุ้ง 200' with price 200 is amount 200).",
	"",
	"AMOUNT RULES:",
	"- All numeric fields (line amount, tax, serviceCharge, discount, printedTotal) must be major units as printed on the receipt.",
	"- Example: ฿185.00 → amount 185 (not 18500). 15,450 Ks → amount 15450 (not cents).",
	"- Do not invent dishes or totals. Mark unclear lines with needsReview: true.",
].join("\n");
