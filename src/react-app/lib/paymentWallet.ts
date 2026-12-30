import {
	MAX_PAYMENT_METHODS,
	PaymentMethodSchema,
	type ManualMethod,
	type PaymentMethod,
	type PromptPayMethod,
	type UploadedQrMethod,
} from "../../../shared/payment";

const STORAGE_KEY = "themis:payment-wallet";

/** Locally saved host payment option (QR kept as compressed data URL). */
export type SavedPaymentMethod =
	| PromptPayMethod
	| ManualMethod
	| (Omit<UploadedQrMethod, "r2Key"> & {
			type: "uploaded_qr";
			/** Placeholder until room upload; never sent to the server. */
			r2Key: "";
			previewDataUrl: string;
	  });

export type DraftPaymentMethod =
	| PromptPayMethod
	| ManualMethod
	| (Omit<UploadedQrMethod, "r2Key"> & {
			type: "uploaded_qr";
			r2Key: string;
			previewDataUrl?: string;
	  });

function isSavedUploaded(
	method: SavedPaymentMethod,
): method is Extract<SavedPaymentMethod, { type: "uploaded_qr" }> {
	return method.type === "uploaded_qr";
}

function walletFingerprint(method: SavedPaymentMethod): string {
	if (method.type === "promptpay") {
		return `promptpay:${method.targetType}:${method.target.replace(/[\s-]/g, "")}`;
	}
	if (method.type === "manual") {
		return `manual:${method.bankOrWallet.trim().toLowerCase()}:${method.accountNumber.replace(/[\s-]/g, "").toLowerCase()}`;
	}
	return `uploaded_qr:${method.label.trim().toLowerCase()}:${method.previewDataUrl.slice(-64)}:${method.previewDataUrl.length}`;
}

export function savedWalletDetail(method: SavedPaymentMethod): string {
	if (method.type === "promptpay") return method.target;
	if (method.type === "manual") {
		return `${method.bankOrWallet} · ${method.accountNumber}`;
	}
	return method.accountNumber || "Saved QR image";
}

function dedupeWallet(methods: SavedPaymentMethod[]): SavedPaymentMethod[] {
	const seenIds = new Set<string>();
	const seenKeys = new Set<string>();
	const out: SavedPaymentMethod[] = [];
	for (const method of methods) {
		const fp = walletFingerprint(method);
		if (seenIds.has(method.id) || seenKeys.has(fp)) continue;
		seenIds.add(method.id);
		seenKeys.add(fp);
		out.push(method);
	}
	return out.slice(0, 12);
}

export function loadPaymentWallet(): SavedPaymentMethod[] {
	try {
		const raw = localStorage.getItem(STORAGE_KEY);
		if (!raw) return [];
		const parsed = JSON.parse(raw) as unknown;
		if (!Array.isArray(parsed)) return [];
		const out: SavedPaymentMethod[] = [];
		for (const row of parsed) {
			if (!row || typeof row !== "object") continue;
			const type = (row as { type?: unknown }).type;
			if (type === "uploaded_qr") {
				const preview = (row as { previewDataUrl?: unknown }).previewDataUrl;
				if (typeof preview !== "string" || !preview.startsWith("data:image/")) {
					continue;
				}
				const label = String((row as { label?: unknown }).label ?? "QR");
				const id = String((row as { id?: unknown }).id ?? crypto.randomUUID());
				out.push({
					id,
					type: "uploaded_qr",
					label: label.slice(0, 40) || "QR",
					r2Key: "",
					previewDataUrl: preview,
					accountName:
						typeof (row as { accountName?: unknown }).accountName === "string"
							? (row as { accountName: string }).accountName
							: undefined,
					accountNumber:
						typeof (row as { accountNumber?: unknown }).accountNumber === "string"
							? (row as { accountNumber: string }).accountNumber
							: undefined,
					note:
						typeof (row as { note?: unknown }).note === "string"
							? (row as { note: string }).note
							: undefined,
				});
				continue;
			}
			const result = PaymentMethodSchema.safeParse(row);
			if (result.success && result.data.type !== "uploaded_qr") {
				out.push(result.data);
			}
		}
		const deduped = dedupeWallet(out);
		if (deduped.length !== out.length) {
			savePaymentWallet(deduped);
		}
		return deduped;
	} catch {
		return [];
	}
}

function savePaymentWallet(methods: SavedPaymentMethod[]): void {
	try {
		localStorage.setItem(STORAGE_KEY, JSON.stringify(methods.slice(0, 12)));
	} catch {
		/* private mode / quota */
	}
}

export function upsertPaymentWalletMethod(
	method: SavedPaymentMethod,
): SavedPaymentMethod[] {
	const fp = walletFingerprint(method);
	const current = loadPaymentWallet().filter(
		(m) => m.id !== method.id && walletFingerprint(m) !== fp,
	);
	const next = [method, ...current].slice(0, 12);
	savePaymentWallet(next);
	return next;
}

export function removePaymentWalletMethod(id: string): SavedPaymentMethod[] {
	const next = loadPaymentWallet().filter((m) => m.id !== id);
	savePaymentWallet(next);
	return next;
}

export function draftFromSaved(method: SavedPaymentMethod): DraftPaymentMethod {
	if (isSavedUploaded(method)) {
		return {
			...method,
			r2Key: "",
			previewDataUrl: method.previewDataUrl,
		};
	}
	return method;
}

export function toRoomPaymentMethod(
	method: DraftPaymentMethod,
): PaymentMethod | null {
	if (method.type === "uploaded_qr") {
		if (!method.r2Key) return null;
		return PaymentMethodSchema.parse({
			id: method.id,
			type: "uploaded_qr",
			label: method.label,
			r2Key: method.r2Key,
			accountName: method.accountName,
			accountNumber: method.accountNumber,
			note: method.note,
		});
	}
	return PaymentMethodSchema.parse(method);
}

export function canAttachMore(count: number): boolean {
	return count < MAX_PAYMENT_METHODS;
}

/** Compress an image File/Blob into a JPEG data URL suitable for wallet + upload. */
export async function compressImageToDataUrl(
	file: Blob,
	maxEdge = 960,
	quality = 0.72,
): Promise<{ dataUrl: string; mimeType: string }> {
	const bitmap = await createImageBitmap(file);
	const scale = Math.min(1, maxEdge / Math.max(bitmap.width, bitmap.height));
	const width = Math.max(1, Math.round(bitmap.width * scale));
	const height = Math.max(1, Math.round(bitmap.height * scale));
	const canvas = document.createElement("canvas");
	canvas.width = width;
	canvas.height = height;
	const ctx = canvas.getContext("2d");
	if (!ctx) throw new Error("Canvas unavailable");
	ctx.fillStyle = "#ffffff";
	ctx.fillRect(0, 0, width, height);
	ctx.drawImage(bitmap, 0, 0, width, height);
	bitmap.close();
	const dataUrl = canvas.toDataURL("image/jpeg", quality);
	return { dataUrl, mimeType: "image/jpeg" };
}

function dataUrlToBase64(dataUrl: string): string {
	const idx = dataUrl.indexOf(",");
	return idx >= 0 ? dataUrl.slice(idx + 1) : dataUrl;
}

export function paymentQrAssetUrl(roomId: string, r2Key: string): string {
	return `/api/rooms/${encodeURIComponent(roomId)}/payment-qr/${encodeURIComponent(r2Key)}`;
}

/** Upload any pending QR previews and return room-ready payment methods. */
export async function resolvePaymentMethods(options: {
	methods: DraftPaymentMethod[];
	roomId: string;
	hostParticipantId: string;
}): Promise<PaymentMethod[]> {
	const resolved: PaymentMethod[] = [];
	for (const method of options.methods) {
		if (method.type !== "uploaded_qr") {
			const parsed = toRoomPaymentMethod(method);
			if (parsed) resolved.push(parsed);
			continue;
		}
		if (method.r2Key) {
			resolved.push(toRoomPaymentMethod(method)!);
			continue;
		}
		if (!method.previewDataUrl) {
			throw new Error(`Missing QR image for ${method.label}`);
		}
		const r2Key = await uploadPaymentQr({
			roomId: options.roomId,
			hostParticipantId: options.hostParticipantId,
			dataUrl: method.previewDataUrl,
		});
		resolved.push(toRoomPaymentMethod({ ...method, r2Key })!);
	}
	return resolved;
}

export async function uploadPaymentQr(options: {
	roomId: string;
	hostParticipantId: string;
	dataUrl: string;
	mimeType?: string;
}): Promise<string> {
	const res = await fetch(
		`/api/rooms/${encodeURIComponent(options.roomId)}/payment-qr`,
		{
			method: "POST",
			headers: { "content-type": "application/json" },
			body: JSON.stringify({
				hostParticipantId: options.hostParticipantId,
				mimeType: options.mimeType ?? "image/jpeg",
				imageBase64: dataUrlToBase64(options.dataUrl),
			}),
		},
	);
	const data = (await res.json()) as { r2Key?: string; error?: string };
	if (!res.ok || !data.r2Key) {
		throw new Error(data.error ?? "Could not upload payment QR");
	}
	return data.r2Key;
}
