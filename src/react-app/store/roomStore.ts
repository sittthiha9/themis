import PartySocket from "partysocket";
import { create } from "zustand";
import { calculateSplit } from "../../../shared/math";
import type { PaymentMethod } from "../../../shared/payment";
import {
	ServerEventSchema,
	type ClientEvent,
	type RoomSnapshot,
} from "../../../shared/schemas";
import { loadRoomGuest, saveRoomGuest, type GuestIdentity } from "../lib/guest";

type ConnectionStatus = "idle" | "connecting" | "connected" | "closed" | "error";

const MAX_CLAIM_WEIGHT = 20;

type RoomState = {
	roomId: string | null;
	status: ConnectionStatus;
	error: string | null;
	toast: string | null;
	joined: boolean;
	guest: GuestIdentity | null;
	participantId: string | null;
	snapshot: RoomSnapshot | null;
	socket: PartySocket | null;

	connect: (roomId: string) => void;
	disconnect: () => void;
	reconnect: () => void;
	join: (guest: GuestIdentity) => void;
	toggleClaim: (lineItemId: string) => void;
	setClaimWeight: (lineItemId: string, weight: number) => void;
	markPaid: (isPaid: boolean) => void;
	setPaymentMethods: (methods: PaymentMethod[]) => void;
	clearToast: () => void;
};

function recomputeSplit(snapshot: RoomSnapshot): RoomSnapshot {
	const split = calculateSplit({
		lineItems: snapshot.lineItems.map((item) => ({
			id: item.id,
			amount: item.amount,
			claims: item.claims,
		})),
		tax: snapshot.tax,
		serviceCharge: snapshot.serviceCharge,
		discount: snapshot.discount,
	});
	return { ...snapshot, split };
}

function isFatalRoomError(message: string) {
	return /not found|expired/i.test(message);
}

function isSelfPaid(snapshot: RoomSnapshot | null, participantId: string | null) {
	if (!snapshot || !participantId) return false;
	return snapshot.participants.some((p) => p.id === participantId && p.isPaid);
}

function capturePaidTotals(snapshot: RoomSnapshot): Map<string, number> {
	const map = new Map<string, number>();
	for (const p of snapshot.participants) {
		if (!p.isPaid) continue;
		const total =
			snapshot.split.participants.find((s) => s.participantId === p.id)?.total ?? 0;
		map.set(p.id, total);
	}
	return map;
}

function applyPaidDrift(
	snapshot: RoomSnapshot,
	before: Map<string, number>,
): RoomSnapshot {
	if (before.size === 0) return snapshot;
	let changed = false;
	const participants = snapshot.participants.map((p) => {
		if (!p.isPaid) return p;
		const prev = before.get(p.id);
		if (prev === undefined) return p;
		const next =
			snapshot.split.participants.find((s) => s.participantId === p.id)?.total ?? 0;
		if (next === prev) return p;
		changed = true;
		return { ...p, isPaid: false };
	});
	return changed ? { ...snapshot, participants } : snapshot;
}

export const useRoomStore = create<RoomState>((set, get) => ({
	roomId: null,
	status: "idle",
	error: null,
	toast: null,
	joined: false,
	guest: null,
	participantId: null,
	snapshot: null,
	socket: null,

	connect: (roomId) => {
		const prev = get().socket;
		prev?.close();

		let allowReconnect = true;

		// Synchronously hydrate the saved identity so the very first snapshot
		// marks the returning user as joined (prevents flashing NameGate on reopen).
		const savedGuest =
			(get().roomId === roomId ? get().guest : null) ?? loadRoomGuest(roomId);

		set({
			roomId,
			status: "connecting",
			error: null,
			toast: null,
			joined: false,
			snapshot: null,
			socket: null,
			guest: savedGuest,
			participantId: savedGuest?.participantId ?? null,
		});

		const send = (event: ClientEvent) => {
			const socket = get().socket;
			if (!socket || socket.readyState !== WebSocket.OPEN) return;
			socket.send(JSON.stringify(event));
		};

		const sendJoinIfNeeded = () => {
			const guest = get().guest ?? loadRoomGuest(roomId);
			if (!guest) return;
			send({
				type: "join",
				participantId: guest.participantId,
				name: guest.name,
			});
		};

		const socket = new PartySocket({
			host: window.location.host,
			party: "bill-room",
			room: roomId,
			shouldReconnectOnClose: () => allowReconnect,
		});

		socket.addEventListener("open", () => {
			if (get().socket !== socket) return;
			set({ status: "connected", error: null });
			sendJoinIfNeeded();
		});

		socket.addEventListener("message", (event) => {
			if (get().socket !== socket) return;

			let json: unknown;
			try {
				json = JSON.parse(String(event.data));
			} catch {
				return;
			}

			const parsed = ServerEventSchema.safeParse(json);
			if (!parsed.success) return;

			if (parsed.data.type === "error") {
				const message = parsed.data.message;
				if (isFatalRoomError(message)) {
					allowReconnect = false;
					set({ status: "closed", error: message, joined: false });
					socket.close();
					return;
				}
				set({ error: message });
				return;
			}

			if (parsed.data.type === "paid_status_reset") {
				const selfId = get().participantId;
				if (selfId && parsed.data.participantIds.includes(selfId)) {
					set({
						toast: "Your paid status was cleared — totals changed.",
					});
				}
				return;
			}

			const snapshot = parsed.data;
			const participantId = get().participantId;
			const inRoom = participantId
				? snapshot.participants.some((p) => p.id === participantId)
				: false;
			set({
				snapshot,
				error: null,
				joined: inRoom || get().joined,
			});
		});

		socket.addEventListener("close", () => {
			if (get().socket !== socket) return;
			if (!allowReconnect || get().status === "closed") return;
			// Keep snapshot/joined state during brief background disconnects (e.g. banking app switch).
			set({ status: "connecting" });
		});

		socket.addEventListener("error", () => {
			if (get().socket !== socket) return;
			set({ status: "error", error: "Connection lost — retrying…" });
		});

		set({ socket });
	},

	reconnect: () => {
		const { socket, roomId, status } = get();
		if (status === "closed") return;
		if (socket) {
			set({ status: "connecting" });
			socket.reconnect();
			return;
		}
		if (roomId) get().connect(roomId);
	},

	disconnect: () => {
		const socket = get().socket;
		set({
			roomId: null,
			status: "idle",
			error: null,
			toast: null,
			joined: false,
			guest: null,
			participantId: null,
			snapshot: null,
			socket: null,
		});
		socket?.close();
	},

	join: (guest) => {
		const { roomId, socket } = get();
		if (!roomId) return;

		saveRoomGuest(roomId, guest);
		set({
			guest,
			participantId: guest.participantId,
			joined: false,
			error: null,
		});

		if (socket?.readyState === WebSocket.OPEN) {
			socket.send(
				JSON.stringify({
					type: "join",
					participantId: guest.participantId,
					name: guest.name,
				} satisfies ClientEvent),
			);
		}
	},

	toggleClaim: (lineItemId) => {
		const { socket, participantId, snapshot, joined } = get();
		if (!participantId || !snapshot || !joined) return;
		if (isSelfPaid(snapshot, participantId)) {
			set({ error: "Unmark paid before changing claims" });
			return;
		}

		const beforePaid = capturePaidTotals(snapshot);
		const lineItems = snapshot.lineItems.map((item) => {
			if (item.id !== lineItemId) return item;
			const existing = item.claims.find((c) => c.participantId === participantId);
			if (existing) {
				return {
					...item,
					claims: item.claims.filter((c) => c.participantId !== participantId),
				};
			}
			return {
				...item,
				claims: [...item.claims, { participantId, weight: 1 }],
			};
		});

		set({
			snapshot: applyPaidDrift(
				recomputeSplit({ ...snapshot, lineItems }),
				beforePaid,
			),
			error: null,
		});
		if (socket?.readyState === WebSocket.OPEN) {
			socket.send(JSON.stringify({ type: "toggle_claim", lineItemId } satisfies ClientEvent));
		}
	},

	setClaimWeight: (lineItemId, weight) => {
		const { socket, participantId, snapshot, joined } = get();
		const nextWeight = Math.min(Math.max(1, Math.floor(weight)), MAX_CLAIM_WEIGHT);
		if (!participantId || !snapshot || !joined) return;
		if (isSelfPaid(snapshot, participantId)) {
			set({ error: "Unmark paid before changing claims" });
			return;
		}

		const beforePaid = capturePaidTotals(snapshot);
		const lineItems = snapshot.lineItems.map((item) => {
			if (item.id !== lineItemId) return item;
			const hasClaim = item.claims.some((c) => c.participantId === participantId);
			if (!hasClaim) {
				return {
					...item,
					claims: [...item.claims, { participantId, weight: nextWeight }],
				};
			}
			return {
				...item,
				claims: item.claims.map((c) =>
					c.participantId === participantId ? { ...c, weight: nextWeight } : c,
				),
			};
		});

		set({
			snapshot: applyPaidDrift(
				recomputeSplit({ ...snapshot, lineItems }),
				beforePaid,
			),
			error: null,
		});
		if (socket?.readyState === WebSocket.OPEN) {
			socket.send(
				JSON.stringify({
					type: "set_claim_weight",
					lineItemId,
					weight: nextWeight,
				} satisfies ClientEvent),
			);
		}
	},

	markPaid: (isPaid) => {
		const { socket, participantId, snapshot, joined } = get();
		if (!participantId || !snapshot || !joined) return;

		const participants = snapshot.participants.map((p) =>
			p.id === participantId ? { ...p, isPaid } : p,
		);
		set({ snapshot: { ...snapshot, participants }, error: null });
		if (socket?.readyState === WebSocket.OPEN) {
			socket.send(JSON.stringify({ type: "mark_paid", isPaid } satisfies ClientEvent));
		}
	},

	setPaymentMethods: (methods) => {
		const { socket, participantId, snapshot, joined } = get();
		if (!participantId || !snapshot || !joined) return;
		if (snapshot.hostParticipantId !== participantId) {
			set({ error: "Only the host can edit payment methods" });
			return;
		}

		set({
			snapshot: { ...snapshot, paymentMethods: methods },
			error: null,
		});
		if (socket?.readyState === WebSocket.OPEN) {
			socket.send(
				JSON.stringify({
					type: "host_set_payment_methods",
					methods,
				} satisfies ClientEvent),
			);
		}
	},

	clearToast: () => set({ toast: null }),
}));
