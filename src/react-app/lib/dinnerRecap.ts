import type { RoomSnapshot } from "../../../shared/schemas";
import {
	generateDinnerRecap,
	type HybridAiProgress,
	type HybridAiResult,
} from "../../lib/hybrid-ai";
import { formatMoney } from "../../../shared/currency";

export type PaymentLine = {
	name: string;
	status: "paid" | "owes" | "none";
	amountFormatted: string;
};

/** Avoid awkward headings like "Dinner at Friday dinner" or "Friday recap recap". */
export function formatRecapHeading(title: string | null): string {
	const trimmed = title?.trim();
	if (!trimmed) return "Dinner recap";
	if (/\brecap\b/i.test(trimmed)) return trimmed;
	if (/\b(dinner|lunch|brunch|breakfast|supper|bill|check|tab|night|feast)\b/i.test(trimmed)) {
		return `${trimmed} recap`;
	}
	return `Dinner at ${trimmed}`;
}

/** Normalize plain-text prose from on-device or cloud AI for chat paste. */
export function normalizeRecapHighlight(raw: string): string {
	let text = raw.replace(/\r\n?/g, "\n").trim();
	// Strip outer wrapping quotes if the model returned a quoted paragraph.
	text = text.replace(/^["“]([\s\S]*)["”]$/, "$1").trim();
	// Strip simple markdown formatting that renders literally in LINE/plain chat.
	text = text
		.replace(/^#{1,6}\s+/gm, "")
		.replace(/\*\*(.*?)\*\*/g, "$1")
		.replace(/__(.*?)__/g, "$1")
		.replace(/\n{3,}/g, "\n\n")
		.trim();
	return text;
}

export function buildPaymentLines(snapshot: RoomSnapshot): {
	whoPaid: string[];
	whoOwes: Array<{ name: string; amountFormatted: string }>;
	lines: PaymentLine[];
	block: string;
} {
	const nameById = new Map(snapshot.participants.map((p) => [p.id, p.name]));
	const paidFlag = new Map(snapshot.participants.map((p) => [p.id, p.isPaid]));

	const owingEntries: PaymentLine[] = [];
	const paidEntries: PaymentLine[] = [];
	const idleEntries: PaymentLine[] = [];

	for (const share of snapshot.split.participants) {
		const name = nameById.get(share.participantId) ?? "Guest";
		const isPaid = paidFlag.get(share.participantId) ?? false;
		const amountFormatted = formatMoney(share.total, snapshot.currency);

		if (isPaid) {
			paidEntries.push({ name, status: "paid", amountFormatted });
		} else if (share.total > 0) {
			owingEntries.push({ name, status: "owes", amountFormatted });
		} else {
			idleEntries.push({ name, status: "none", amountFormatted });
		}
	}

	const byName = (a: PaymentLine, b: PaymentLine) => a.name.localeCompare(b.name);
	owingEntries.sort(byName);
	paidEntries.sort(byName);
	idleEntries.sort(byName);

	const lines = [...owingEntries, ...paidEntries, ...idleEntries];
	const whoPaid = paidEntries.map((entry) => entry.name);
	const whoOwes = owingEntries.map((entry) => ({
		name: entry.name,
		amountFormatted: entry.amountFormatted,
	}));

	const textLines: string[] = [];
	for (const entry of owingEntries) {
		textLines.push(`• ${entry.name} — owes ${entry.amountFormatted}`);
	}
	for (const entry of paidEntries) {
		textLines.push(`✓ ${entry.name} — Paid (${entry.amountFormatted})`);
	}
	for (const entry of idleEntries) {
		textLines.push(`– ${entry.name} — nothing claimed`);
	}

	if (snapshot.split.unclaimed.total > 0) {
		const amountFormatted = formatMoney(
			snapshot.split.unclaimed.total,
			snapshot.currency,
		);
		textLines.push(`• Unclaimed — ${amountFormatted}`);
	}

	const billTotal = formatMoney(snapshot.split.billTotal, snapshot.currency);
	const heading = `Payment (Total ${billTotal})`;
	const body =
		textLines.length > 0 ? textLines : ["No dishes claimed yet."];

	return {
		whoPaid,
		whoOwes,
		lines,
		block: [heading, ...body].join("\n"),
	};
}

export type BuiltDinnerRecap = HybridAiResult<string> & {
	highlight: string;
	message: string;
};

function assembleMessage(
	title: string | null,
	highlight: string,
	paymentBlock: string,
	roomUrl: string,
): string {
	const sections = [
		formatRecapHeading(title),
		highlight,
		paymentBlock,
		roomUrl ? `Room: ${roomUrl}` : "",
	].filter(Boolean);
	return sections.join("\n\n");
}

/** Call from a user click so on-device model download stays gesture-gated. */
export async function buildDinnerChatRecap(
	snapshot: RoomSnapshot,
	roomUrl: string,
	onProgress?: (progress: HybridAiProgress) => void,
): Promise<BuiltDinnerRecap> {
	const payment = buildPaymentLines(snapshot);
	const { result: highlight, mode } = await generateDinnerRecap(
		{
			roomId: snapshot.roomId,
			restaurantName: snapshot.title ?? "Dinner",
			dishes: snapshot.lineItems.map((item) => item.name),
			whoPaid: payment.whoPaid,
			whoOwes: payment.whoOwes,
		},
		onProgress,
		{ injectSettlement: false },
	);

	const cleanHighlight = normalizeRecapHighlight(highlight);
	const message = assembleMessage(
		snapshot.title,
		cleanHighlight,
		payment.block,
		roomUrl,
	);

	return { highlight: cleanHighlight, message, result: message, mode };
}

/** Deterministic fallback when AI fails — payment lines still come from split math. */
export function buildDinnerChatRecapFallback(
	snapshot: RoomSnapshot,
	roomUrl: string,
): BuiltDinnerRecap {
	const payment = buildPaymentLines(snapshot);
	const message = assembleMessage(snapshot.title, "", payment.block, roomUrl);
	return {
		highlight: "",
		message,
		result: message,
		mode: "cloud",
	};
}
