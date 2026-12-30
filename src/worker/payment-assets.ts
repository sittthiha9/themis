import { Hono } from "hono";
import { getServerByName } from "partyserver";
import { z } from "zod";

const PAYMENT_QR_MAX_BYTES = 1_200_000;
const ALLOWED_MIME = new Set([
	"image/jpeg",
	"image/jpg",
	"image/png",
	"image/webp",
	"image/gif",
]);

const UploadBodySchema = z.object({
	hostParticipantId: z.string().min(1).max(80),
	mimeType: z
		.string()
		.min(3)
		.max(80)
		.refine((v) => ALLOWED_MIME.has(v.toLowerCase()), "Unsupported image type"),
	imageBase64: z.string().min(32).max(2_000_000),
});

function extForMime(mime: string): string {
	const lower = mime.toLowerCase();
	if (lower.includes("png")) return "png";
	if (lower.includes("webp")) return "webp";
	if (lower.includes("gif")) return "gif";
	return "jpg";
}

function decodeBase64(data: string): Uint8Array {
	const cleaned = data.replace(/^data:[^;]+;base64,/, "").trim();
	const binary = atob(cleaned);
	const bytes = new Uint8Array(binary.length);
	for (let i = 0; i < binary.length; i += 1) {
		bytes[i] = binary.charCodeAt(i);
	}
	return bytes;
}

export const paymentAssetRoutes = new Hono<{ Bindings: Env }>();

paymentAssetRoutes.post("/api/rooms/:roomId/payment-qr", async (c) => {
	const roomId = c.req.param("roomId");
	if (!roomId || roomId.length > 80) {
		return c.json({ error: "Invalid room id" }, 400);
	}

	let body: unknown;
	try {
		body = await c.req.json();
	} catch {
		return c.json({ error: "Invalid JSON" }, 400);
	}

	const parsed = UploadBodySchema.safeParse(body);
	if (!parsed.success) {
		return c.json(
			{ error: "Invalid upload payload", details: parsed.error.flatten() },
			400,
		);
	}

	const stub = await getServerByName(c.env.BillRoom, roomId);
	const verify = await stub.fetch(
		new Request("https://bill-room/verify-host", {
			method: "POST",
			headers: { "content-type": "application/json" },
			body: JSON.stringify({
				hostParticipantId: parsed.data.hostParticipantId,
			}),
		}),
	);
	if (!verify.ok) {
		const err = (await verify.json().catch(() => ({}))) as { error?: string };
		return c.json(
			{ error: err.error ?? "Only the host can upload payment QR images" },
			verify.status as 401 | 403 | 404 | 500,
		);
	}

	let bytes: Uint8Array;
	try {
		bytes = decodeBase64(parsed.data.imageBase64);
	} catch {
		return c.json({ error: "Invalid image data" }, 400);
	}
	if (bytes.byteLength === 0 || bytes.byteLength > PAYMENT_QR_MAX_BYTES) {
		return c.json({ error: "Image must be under 1.2MB after compression" }, 413);
	}

	const assetId = crypto.randomUUID();
	const ext = extForMime(parsed.data.mimeType);
	const r2Key = `${roomId}/payment-qr/${assetId}.${ext}`;
	const mimeType =
		parsed.data.mimeType.toLowerCase() === "image/jpg"
			? "image/jpeg"
			: parsed.data.mimeType.toLowerCase();

	await c.env.PAYMENT_ASSETS.put(r2Key, bytes, {
		httpMetadata: {
			contentType: mimeType,
			cacheControl: "private, max-age=86400",
		},
		customMetadata: {
			roomId,
			hostParticipantId: parsed.data.hostParticipantId,
		},
	});

	return c.json({
		r2Key,
		url: `/api/rooms/${encodeURIComponent(roomId)}/payment-qr/${encodeURIComponent(r2Key)}`,
	});
});

paymentAssetRoutes.get("/api/rooms/:roomId/payment-qr/:r2Key", async (c) => {
		const roomId = c.req.param("roomId");
		let r2Key: string;
		try {
			r2Key = decodeURIComponent(c.req.param("r2Key"));
		} catch {
			return c.json({ error: "Invalid asset key" }, 400);
		}
		if (
			!roomId ||
			!r2Key.startsWith(`${roomId}/payment-qr/`) ||
			r2Key.includes("..")
		) {
			return c.json({ error: "Invalid asset key" }, 400);
		}

		const object = await c.env.PAYMENT_ASSETS.get(r2Key);
		if (!object) {
			return c.json({ error: "Not found" }, 404);
		}

		const headers = new Headers();
		object.writeHttpMetadata(headers);
		headers.set("etag", object.httpEtag);
		headers.set("cache-control", "private, max-age=86400, immutable");
		return new Response(object.body, { headers });
	},
);
