import { Hono } from "hono";
import { z } from "zod";
import {
	AI_PAYLOAD_MAX_BYTES,
	RecapRequestSchema,
	TranslateRequestSchema,
	type RecapRequest,
	type TranslateRequest,
} from "../../shared/schemas";
import { geminiGenerateText, geminiGenerateWithImage } from "./gemini";
import {
	RECEIPT_PARSE_PROMPT,
	parseReceiptJsonText,
} from "./receipt-parse";

/** Raw image bytes cap; JSON+base64 overhead uses RECEIPT_PARSE_PAYLOAD_MAX_BYTES. */
const RECEIPT_IMAGE_MAX_CHARS = 5_500_000;
const RECEIPT_PARSE_PAYLOAD_MAX_BYTES = 6 * 1024 * 1024;

const ReceiptParseRequestSchema = z.object({
	mimeType: z
		.string()
		.min(3)
		.max(80)
		.regex(/^image\/(jpeg|jpg|png|webp|gif|heic|heif)$/i, "Unsupported image type"),
	imageBase64: z.string().min(32).max(RECEIPT_IMAGE_MAX_CHARS),
});

function readRawBodyTooLarge(
	contentLength: string | undefined,
	maxBytes: number,
): boolean {
	if (!contentLength) return false;
	const n = Number(contentLength);
	return Number.isFinite(n) && n > maxBytes;
}

async function parseJsonBody(
	c: { req: { raw: Request; text: () => Promise<string> } },
	maxBytes = AI_PAYLOAD_MAX_BYTES,
): Promise<{ ok: true; body: unknown } | { ok: false; status: 400 | 413; error: string }> {
	if (readRawBodyTooLarge(c.req.raw.headers.get("content-length") ?? undefined, maxBytes)) {
		return { ok: false, status: 413, error: "Payload too large" };
	}

	const rawText = await c.req.text();
	if (rawText.length > maxBytes) {
		return { ok: false, status: 413, error: "Payload too large" };
	}
	if (new TextEncoder().encode(rawText).byteLength > maxBytes) {
		return { ok: false, status: 413, error: "Payload too large" };
	}

	try {
		return { ok: true, body: JSON.parse(rawText) };
	} catch {
		return { ok: false, status: 400, error: "Invalid JSON" };
	}
}

function buildRecapSummary(input: RecapRequest): string {
	if (input.summaryText?.trim()) return input.summaryText.trim();

	const dishes =
		input.dishes.length > 0
			? input.dishes.map((d) => `- ${d}`).join("\n")
			: "- (none)";
	const paid =
		input.whoPaid.length > 0 ? input.whoPaid.join(", ") : "(nobody marked paid)";
	const owes =
		input.whoOwes.length > 0
			? input.whoOwes
					.map((row) => `- ${row.name}: ${row.amountFormatted}`)
					.join("\n")
			: "- (settled)";

	return [
		`Restaurant: ${input.restaurantName}`,
		"Dishes:",
		dishes,
		`Who paid: ${paid}`,
		"Who owes (exact amounts — do not change):",
		owes,
	].join("\n");
}

export const aiRoutes = new Hono<{ Bindings: Env }>();

aiRoutes.post("/api/ai/receipt-parse", async (c) => {
	const parsedBody = await parseJsonBody(c, RECEIPT_PARSE_PAYLOAD_MAX_BYTES);
	if (!parsedBody.ok) {
		return c.json({ error: parsedBody.error }, parsedBody.status);
	}

	const parsed = ReceiptParseRequestSchema.safeParse(parsedBody.body);
	if (!parsed.success) {
		return c.json(
			{ error: "Invalid receipt payload", details: parsed.error.flatten() },
			400,
		);
	}

	try {
		const raw = await geminiGenerateWithImage(
			c.env,
			RECEIPT_PARSE_PROMPT,
			{
				mimeType: parsed.data.mimeType,
				base64: parsed.data.imageBase64,
			},
			{ json: true },
		);
		const bill = parseReceiptJsonText(raw);
		return c.json(bill);
	} catch (err) {
		const message =
			err instanceof Error ? err.message : "Receipt parse failed";
		const status = message.includes("not configured") ? 503 : 502;
		return c.json({ error: message }, status);
	}
});

aiRoutes.post("/api/ai/translate", async (c) => {
	const parsedBody = await parseJsonBody(c);
	if (!parsedBody.ok) {
		return c.json({ error: parsedBody.error }, parsedBody.status);
	}

	const parsed = TranslateRequestSchema.safeParse(parsedBody.body);
	if (!parsed.success) {
		return c.json(
			{ error: "Invalid translate payload", details: parsed.error.flatten() },
			400,
		);
	}

	const input: TranslateRequest = parsed.data;
	const prompt = [
		`Translate each dish name into the target language "${input.targetLanguage}" (BCP-47).`,
		"Return ONLY valid JSON of the form:",
		'{"items":[{"id":"...","translatedName":"..."}]}',
		"Keep the same id for each item. Preserve culinary proper nouns when appropriate.",
		"Do not invent prices or change meaning beyond translation.",
		"",
		"Items:",
		JSON.stringify(input.items),
	].join("\n");

	try {
		const raw = await geminiGenerateText(c.env, prompt, { json: true });
		let json: unknown;
		try {
			json = JSON.parse(raw);
		} catch {
			return c.json({ error: "Gemini returned non-JSON" }, 502);
		}

		const itemsUnknown = (json as { items?: unknown }).items;
		if (!Array.isArray(itemsUnknown)) {
			return c.json({ error: "Gemini JSON missing items[]" }, 502);
		}

		const byId = new Map<string, string>();
		for (const row of itemsUnknown) {
			if (
				row &&
				typeof row === "object" &&
				typeof (row as { id?: unknown }).id === "string" &&
				typeof (row as { translatedName?: unknown }).translatedName === "string"
			) {
				byId.set(
					(row as { id: string }).id,
					(row as { translatedName: string }).translatedName.trim(),
				);
			}
		}

		const items = input.items.map((item) => ({
			id: item.id,
			name: item.name,
			translatedName: byId.get(item.id) || item.name,
		}));

		return c.json({ items });
	} catch (err) {
		const message = err instanceof Error ? err.message : "Translation failed";
		const status = message.includes("not configured") ? 503 : 502;
		return c.json({ error: message }, status);
	}
});

aiRoutes.post("/api/ai/recap", async (c) => {
	const parsedBody = await parseJsonBody(c);
	if (!parsedBody.ok) {
		return c.json({ error: parsedBody.error }, parsedBody.status);
	}

	const parsed = RecapRequestSchema.safeParse(parsedBody.body);
	if (!parsed.success) {
		return c.json(
			{ error: "Invalid recap payload", details: parsed.error.flatten() },
			400,
		);
	}

	const input = parsed.data;
	const summary = buildRecapSummary(input);
	const prompt = [
		"Write a short, friendly 2-3 sentence group-chat intro/digest for this dinner bill.",
		"Tone: warm, casual, shareable. Do NOT invent dishes, people, or payments.",
		"CRITICAL: Do not change, recalculate, round, or rewrite any currency amounts or totals.",
		"You may mention that exact amounts follow; never invent money figures.",
		"",
		"Bill summary:",
		summary,
	].join("\n");

	try {
		const recap = await geminiGenerateText(c.env, prompt, { json: false });
		return c.json({ recap: recap.slice(0, 2000) });
	} catch (err) {
		const message = err instanceof Error ? err.message : "Recap failed";
		const status = message.includes("not configured") ? 503 : 502;
		return c.json({ error: message }, status);
	}
});
