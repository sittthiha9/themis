import { Server, type Connection, type WSMessage } from "partyserver";
import { z } from "zod";
import { calculateSplit } from "../../shared/math";
import {
	MAX_PAYMENT_METHODS,
	isUploadedQrMethod,
	type PaymentMethod,
} from "../../shared/payment";
import {
	ClientEventSchema,
	ConnectionStateSchema,
	CreateRoomSchema,
	PaymentMethodSchema,
	PaymentMethodsSchema,
	type ClientEvent,
	type ConnectionState,
	type CreateRoomInput,
	type RoomSnapshot,
	type ServerEvent,
} from "../../shared/schemas";

const ROOM_TTL_MS = 24 * 60 * 60 * 1000;

const VerifyHostBodySchema = z.object({
	hostParticipantId: z.string().min(1).max(80),
});

const SetPaymentMethodsBodySchema = z.object({
	hostParticipantId: z.string().min(1).max(80),
	methods: PaymentMethodsSchema,
});

type ClaimRow = {
	line_item_id: string;
	participant_id: string;
	weight: number;
};

type LineItemRow = {
	id: string;
	name: string;
	amount: number;
	sort_order: number;
};

type ParticipantRow = {
	id: string;
	name: string;
	is_host: number;
	is_paid: number;
};

type RoomRow = {
	id: string;
	title: string | null;
	currency: string;
	tax: number;
	service_charge: number;
	discount: number;
	host_participant_id: string | null;
	created_at: number;
	expires_at: number;
};

type PaymentMethodRow = {
	id: string;
	method_json: string;
	sort_order: number;
};

export class BillRoom extends Server<Env> {
	static options = { hibernate: true };

	onStart() {
		this.sql`
			CREATE TABLE IF NOT EXISTS room (
				id TEXT PRIMARY KEY,
				title TEXT,
				currency TEXT NOT NULL DEFAULT 'USD',
				tax INTEGER NOT NULL DEFAULT 0,
				service_charge INTEGER NOT NULL DEFAULT 0,
				discount INTEGER NOT NULL DEFAULT 0,
				host_participant_id TEXT,
				created_at INTEGER NOT NULL,
				expires_at INTEGER NOT NULL
			)
		`;
		this.sql`
			CREATE TABLE IF NOT EXISTS participants (
				id TEXT PRIMARY KEY,
				name TEXT NOT NULL,
				is_host INTEGER NOT NULL DEFAULT 0,
				is_paid INTEGER NOT NULL DEFAULT 0,
				created_at INTEGER NOT NULL
			)
		`;
		this.sql`
			CREATE TABLE IF NOT EXISTS line_items (
				id TEXT PRIMARY KEY,
				name TEXT NOT NULL,
				amount INTEGER NOT NULL,
				sort_order INTEGER NOT NULL DEFAULT 0
			)
		`;
		this.sql`
			CREATE TABLE IF NOT EXISTS claims (
				line_item_id TEXT NOT NULL,
				participant_id TEXT NOT NULL,
				weight INTEGER NOT NULL DEFAULT 1,
				PRIMARY KEY (line_item_id, participant_id)
			)
		`;
		this.sql`
			CREATE TABLE IF NOT EXISTS payment_methods (
				id TEXT PRIMARY KEY,
				method_json TEXT NOT NULL,
				sort_order INTEGER NOT NULL DEFAULT 0
			)
		`;
	}

	async onRequest(request: Request): Promise<Response> {
		const url = new URL(request.url);

		if (request.method === "POST" && url.pathname.endsWith("/verify-host")) {
			let body: unknown;
			try {
				body = await request.json();
			} catch {
				return Response.json({ error: "Invalid JSON" }, { status: 400 });
			}
			const parsed = VerifyHostBodySchema.safeParse(body);
			if (!parsed.success) {
				return Response.json({ error: "Missing hostParticipantId" }, { status: 400 });
			}
			const room = this.getRoom();
			if (!room) {
				return Response.json({ error: "Room not found" }, { status: 404 });
			}
			if (room.host_participant_id !== parsed.data.hostParticipantId) {
				return Response.json({ error: "Forbidden" }, { status: 403 });
			}
			return Response.json({ ok: true });
		}

		if (request.method === "POST" && url.pathname.endsWith("/payment-methods")) {
			let body: unknown;
			try {
				body = await request.json();
			} catch {
				return Response.json({ error: "Invalid JSON" }, { status: 400 });
			}
			const parsed = SetPaymentMethodsBodySchema.safeParse(body);
			if (!parsed.success) {
				return Response.json(
					{ error: "Invalid payment methods", details: parsed.error.flatten() },
					{ status: 400 },
				);
			}
			const room = this.getRoom();
			if (!room) {
				return Response.json({ error: "Room not found" }, { status: 404 });
			}
			if (room.host_participant_id !== parsed.data.hostParticipantId) {
				return Response.json({ error: "Forbidden" }, { status: 403 });
			}
			await this.replacePaymentMethods(parsed.data.methods);
			return Response.json({ ok: true, paymentMethods: parsed.data.methods });
		}

		if (request.method === "POST") {
			let body: unknown;
			try {
				body = await request.json();
			} catch {
				return Response.json({ error: "Invalid JSON" }, { status: 400 });
			}

			const parsed = CreateRoomSchema.safeParse(body);
			if (!parsed.success) {
				return Response.json(
					{ error: "Invalid bill payload", details: parsed.error.flatten() },
					{ status: 400 },
				);
			}

			if (this.getRoom()) {
				return Response.json({ error: "Room already initialized" }, { status: 409 });
			}

			const result = await this.initializeRoom(parsed.data);
			return Response.json(result, { status: 201 });
		}

		if (request.method === "GET") {
			const snapshot = this.buildSnapshot();
			if (!snapshot) {
				return Response.json({ error: "Room not found" }, { status: 404 });
			}
			return Response.json(snapshot);
		}

		return new Response("Method not allowed", { status: 405 });
	}

	async onConnect(connection: Connection<ConnectionState>) {
		const snapshot = this.buildSnapshot();
		if (!snapshot) {
			this.send(connection, {
				type: "error",
				message: "Room not found or expired",
			});
			connection.close(4004, "Room not found");
			return;
		}

		this.send(connection, snapshot);
	}

	async onClose() {
		this.broadcastSnapshot();
	}

	async onMessage(connection: Connection<ConnectionState>, message: WSMessage) {
		if (typeof message !== "string") {
			this.send(connection, { type: "error", message: "Expected JSON text" });
			return;
		}

		let json: unknown;
		try {
			json = JSON.parse(message);
		} catch {
			this.send(connection, { type: "error", message: "Invalid JSON" });
			return;
		}

		const parsed = ClientEventSchema.safeParse(json);
		if (!parsed.success) {
			this.send(connection, {
				type: "error",
				message: "Invalid event payload",
			});
			return;
		}

		try {
			switch (parsed.data.type) {
				case "join":
					this.handleJoin(connection, parsed.data.name, parsed.data.participantId);
					break;
				case "toggle_claim":
					this.handleToggleClaim(connection, parsed.data.lineItemId);
					break;
				case "set_claim_weight":
					this.handleSetClaimWeight(
						connection,
						parsed.data.lineItemId,
						parsed.data.weight,
					);
					break;
				case "host_edit_item":
					this.handleHostEditItem(connection, parsed.data);
					break;
				case "mark_paid":
					this.handleMarkPaid(
						connection,
						parsed.data.isPaid,
						parsed.data.participantId,
					);
					break;
				case "host_add_payment_method":
					await this.handleHostAddPaymentMethod(connection, parsed.data.method);
					break;
				case "host_remove_payment_method":
					await this.handleHostRemovePaymentMethod(
						connection,
						parsed.data.methodId,
					);
					break;
				case "host_set_payment_methods":
					await this.handleHostSetPaymentMethods(connection, parsed.data.methods);
					break;
			}
		} catch (err) {
			const msg = err instanceof Error ? err.message : "Request failed";
			this.send(connection, { type: "error", message: msg });
		}
	}

	async onAlarm() {
		await this.deleteRoomAssets();
		this.sql`DELETE FROM payment_methods`;
		this.sql`DELETE FROM claims`;
		this.sql`DELETE FROM line_items`;
		this.sql`DELETE FROM participants`;
		this.sql`DELETE FROM room`;
		await this.ctx.storage.deleteAll();
	}

	private async initializeRoom(input: CreateRoomInput) {
		const now = Date.now();
		const expiresAt = now + ROOM_TTL_MS;
		const hostId = crypto.randomUUID();
		const roomId = this.name;

		this.sql`
			INSERT INTO room (
				id, title, currency, tax, service_charge, discount,
				host_participant_id, created_at, expires_at
			) VALUES (
				${roomId},
				${input.title ?? null},
				${input.currency},
				${input.tax},
				${input.serviceCharge},
				${input.discount},
				${hostId},
				${now},
				${expiresAt}
			)
		`;

		this.sql`
			INSERT INTO participants (id, name, is_host, is_paid, created_at)
			VALUES (${hostId}, ${input.hostName}, 1, 0, ${now})
		`;

		input.lineItems.forEach((item, index) => {
			const id = crypto.randomUUID();
			this.sql`
				INSERT INTO line_items (id, name, amount, sort_order)
				VALUES (${id}, ${item.name}, ${item.amount}, ${index})
			`;
		});

		input.paymentMethods.forEach((method, index) => {
			this.insertPaymentMethod(method, index);
		});

		await this.ctx.storage.setAlarm(expiresAt);

		return { roomId, hostParticipantId: hostId, expiresAt };
	}

	private handleJoin(
		connection: Connection<ConnectionState>,
		name: string,
		participantId?: string,
	) {
		this.requireRoom();
		const now = Date.now();

		if (participantId) {
			const existing = this.sql<ParticipantRow>`
				SELECT id, name, is_host, is_paid FROM participants WHERE id = ${participantId}
			`;
			if (existing[0]) {
				this.sql`
					UPDATE participants SET name = ${name} WHERE id = ${participantId}
				`;
				connection.setState({ participantId: existing[0].id, name });
				this.broadcastSnapshot();
				return;
			}
		}

		const id = participantId ?? crypto.randomUUID();
		this.sql`
			INSERT INTO participants (id, name, is_host, is_paid, created_at)
			VALUES (${id}, ${name}, 0, 0, ${now})
		`;
		connection.setState({ participantId: id, name });
		this.broadcastSnapshot();
	}

	private handleToggleClaim(
		connection: Connection<ConnectionState>,
		lineItemId: string,
	) {
		const { participantId } = this.requireConnectionState(connection);
		this.requireLineItem(lineItemId);
		this.requireNotPaid(participantId);

		this.mutateClaimsAndBroadcast(() => {
			const existing = this.sql<ClaimRow>`
				SELECT line_item_id, participant_id, weight FROM claims
				WHERE line_item_id = ${lineItemId} AND participant_id = ${participantId}
			`;

			if (existing[0]) {
				this.sql`
					DELETE FROM claims
					WHERE line_item_id = ${lineItemId} AND participant_id = ${participantId}
				`;
			} else {
				this.sql`
					INSERT INTO claims (line_item_id, participant_id, weight)
					VALUES (${lineItemId}, ${participantId}, 1)
				`;
			}
		});
	}

	private handleSetClaimWeight(
		connection: Connection<ConnectionState>,
		lineItemId: string,
		weight: number,
	) {
		const { participantId } = this.requireConnectionState(connection);
		this.requireLineItem(lineItemId);
		this.requireNotPaid(participantId);

		this.mutateClaimsAndBroadcast(() => {
			this.sql`
				INSERT INTO claims (line_item_id, participant_id, weight)
				VALUES (${lineItemId}, ${participantId}, ${weight})
				ON CONFLICT(line_item_id, participant_id) DO UPDATE SET weight = ${weight}
			`;
		});
	}

	private handleHostEditItem(
		connection: Connection<ConnectionState>,
		event: Extract<ClientEvent, { type: "host_edit_item" }>,
	) {
		const state = this.requireConnectionState(connection);
		this.requireHost(state.participantId);

		this.mutateClaimsAndBroadcast(() => {
			if (event.action === "add") {
				const rows = this.sql<{ max_order: number | null }>`
					SELECT MAX(sort_order) AS max_order FROM line_items
				`;
				const nextOrder = (rows[0]?.max_order ?? -1) + 1;
				const id = crypto.randomUUID();
				this.sql`
					INSERT INTO line_items (id, name, amount, sort_order)
					VALUES (${id}, ${event.name}, ${event.amount}, ${nextOrder})
				`;
			} else if (event.action === "update") {
				this.requireLineItem(event.lineItemId);
				if (event.name !== undefined) {
					this.sql`
						UPDATE line_items SET name = ${event.name} WHERE id = ${event.lineItemId}
					`;
				}
				if (event.amount !== undefined) {
					this.sql`
						UPDATE line_items SET amount = ${event.amount} WHERE id = ${event.lineItemId}
					`;
				}
			} else {
				this.requireLineItem(event.lineItemId);
				this.sql`DELETE FROM claims WHERE line_item_id = ${event.lineItemId}`;
				this.sql`DELETE FROM line_items WHERE id = ${event.lineItemId}`;
			}
		});
	}

	private handleMarkPaid(
		connection: Connection<ConnectionState>,
		isPaid: boolean,
		targetParticipantId?: string,
	) {
		const state = this.requireConnectionState(connection);
		const participantId = targetParticipantId ?? state.participantId;

		if (participantId !== state.participantId) {
			this.requireHost(state.participantId);
		}

		const target = this.sql<ParticipantRow>`
			SELECT id, name, is_host, is_paid FROM participants WHERE id = ${participantId}
		`;
		if (!target[0]) {
			throw new Error("Participant not found");
		}

		this.sql`
			UPDATE participants SET is_paid = ${isPaid ? 1 : 0} WHERE id = ${participantId}
		`;
		this.broadcastSnapshot();
	}

	private async handleHostAddPaymentMethod(
		connection: Connection<ConnectionState>,
		method: PaymentMethod,
	) {
		const state = this.requireConnectionState(connection);
		this.requireHost(state.participantId);
		const parsed = PaymentMethodSchema.parse(method);
		const existing = this.listPaymentMethods();
		if (existing.length >= MAX_PAYMENT_METHODS) {
			throw new Error(`At most ${MAX_PAYMENT_METHODS} payment methods per room`);
		}
		if (existing.some((m) => m.id === parsed.id)) {
			throw new Error("Payment method already attached");
		}
		this.insertPaymentMethod(parsed, existing.length);
		this.broadcastSnapshot();
	}

	private async handleHostRemovePaymentMethod(
		connection: Connection<ConnectionState>,
		methodId: string,
	) {
		const state = this.requireConnectionState(connection);
		this.requireHost(state.participantId);
		const existing = this.listPaymentMethods();
		const target = existing.find((m) => m.id === methodId);
		if (!target) {
			throw new Error("Payment method not found");
		}
		if (isUploadedQrMethod(target)) {
			await this.deleteR2Key(target.r2Key);
		}
		this.sql`DELETE FROM payment_methods WHERE id = ${methodId}`;
		this.broadcastSnapshot();
	}

	private async handleHostSetPaymentMethods(
		connection: Connection<ConnectionState>,
		methods: PaymentMethod[],
	) {
		const state = this.requireConnectionState(connection);
		this.requireHost(state.participantId);
		const parsed = PaymentMethodsSchema.parse(methods);
		await this.replacePaymentMethods(parsed);
	}

	private async replacePaymentMethods(methods: PaymentMethod[]) {
		const previous = this.listPaymentMethods();
		const nextIds = new Set(methods.map((m) => m.id));
		await Promise.all(
			previous
				.filter((m) => !nextIds.has(m.id) && isUploadedQrMethod(m))
				.map((m) => this.deleteR2Key((m as Extract<PaymentMethod, { type: "uploaded_qr" }>).r2Key)),
		);
		this.sql`DELETE FROM payment_methods`;
		methods.forEach((method, index) => {
			this.insertPaymentMethod(method, index);
		});
		this.broadcastSnapshot();
	}

	private insertPaymentMethod(method: PaymentMethod, sortOrder: number) {
		const parsed = PaymentMethodSchema.parse(method);
		this.sql`
			INSERT INTO payment_methods (id, method_json, sort_order)
			VALUES (${parsed.id}, ${JSON.stringify(parsed)}, ${sortOrder})
			ON CONFLICT(id) DO UPDATE SET
				method_json = ${JSON.stringify(parsed)},
				sort_order = ${sortOrder}
		`;
	}

	private listPaymentMethods(): PaymentMethod[] {
		const rows = this.sql<PaymentMethodRow>`
			SELECT id, method_json, sort_order FROM payment_methods ORDER BY sort_order ASC
		`;
		const methods: PaymentMethod[] = [];
		for (const row of rows) {
			try {
				methods.push(PaymentMethodSchema.parse(JSON.parse(row.method_json)));
			} catch {
				/* skip corrupt rows */
			}
		}
		return methods;
	}

	private async deleteR2Key(r2Key: string) {
		try {
			await this.env.PAYMENT_ASSETS.delete(r2Key);
		} catch (err) {
			console.error("[bill-room] failed to delete R2 key", r2Key, err);
		}
	}

	/** Deletes all R2 objects stored under this room's prefix. */
	private async deleteRoomAssets() {
		const room = this.getRoom();
		const roomId = room?.id ?? this.name;
		const prefix = `${roomId}/`;
		try {
			let cursor: string | undefined;
			do {
				const listed = await this.env.PAYMENT_ASSETS.list({ prefix, cursor });
				await Promise.all(
					listed.objects.map((obj) => this.env.PAYMENT_ASSETS.delete(obj.key)),
				);
				cursor = listed.truncated ? listed.cursor : undefined;
			} while (cursor);
		} catch (err) {
			console.error("[bill-room] failed listing R2 prefix", prefix, err);
		}
	}

	private getRoom(): RoomRow | null {
		const rows = this.sql<RoomRow>`
			SELECT id, title, currency, tax, service_charge, discount,
				host_participant_id, created_at, expires_at
			FROM room LIMIT 1
		`;
		return rows[0] ?? null;
	}

	private requireRoom(): RoomRow {
		const room = this.getRoom();
		if (!room) {
			throw new Error("Room not initialized");
		}
		return room;
	}

	private requireConnectionState(
		connection: Connection<ConnectionState>,
	): ConnectionState {
		const raw = connection.state;
		const parsed = ConnectionStateSchema.safeParse(raw);
		if (!parsed.success) {
			throw new Error("Join the room before sending this event");
		}
		return parsed.data;
	}

	private requireHost(participantId: string) {
		const room = this.requireRoom();
		if (room.host_participant_id !== participantId) {
			throw new Error("Only the host can perform this action");
		}
	}

	private requireLineItem(lineItemId: string) {
		const rows = this.sql<LineItemRow>`
			SELECT id, name, amount, sort_order FROM line_items WHERE id = ${lineItemId}
		`;
		if (!rows[0]) {
			throw new Error("Line item not found");
		}
		return rows[0];
	}

	private requireNotPaid(participantId: string) {
		const rows = this.sql<{ is_paid: number }>`
			SELECT is_paid FROM participants WHERE id = ${participantId}
		`;
		if (rows[0]?.is_paid === 1) {
			throw new Error("Unmark paid before changing claims");
		}
	}

	private capturePaidTotals(): Map<string, number> {
		const snap = this.buildSnapshot();
		const map = new Map<string, number>();
		if (!snap) return map;
		for (const p of snap.participants) {
			if (!p.isPaid) continue;
			const total =
				snap.split.participants.find((s) => s.participantId === p.id)?.total ?? 0;
			map.set(p.id, total);
		}
		return map;
	}

	private resetPaidIfTotalsChanged(before: Map<string, number>): string[] {
		if (before.size === 0) return [];
		const snap = this.buildSnapshot();
		if (!snap) return [];

		const resetIds: string[] = [];
		for (const [id, prevTotal] of before) {
			const nextTotal =
				snap.split.participants.find((s) => s.participantId === id)?.total ?? 0;
			if (nextTotal === prevTotal) continue;
			this.sql`UPDATE participants SET is_paid = 0 WHERE id = ${id}`;
			resetIds.push(id);
		}
		return resetIds;
	}

	private mutateClaimsAndBroadcast(mutate: () => void) {
		const before = this.capturePaidTotals();
		mutate();
		const resetIds = this.resetPaidIfTotalsChanged(before);
		this.broadcastSnapshot();
		if (resetIds.length > 0) {
			this.broadcast(
				JSON.stringify({
					type: "paid_status_reset",
					participantIds: resetIds,
				} satisfies ServerEvent),
			);
		}
	}

	private buildSnapshot(): RoomSnapshot | null {
		const room = this.getRoom();
		if (!room) return null;

		const participants = this.sql<ParticipantRow>`
			SELECT id, name, is_host, is_paid FROM participants ORDER BY created_at ASC
		`;
		const lineItems = this.sql<LineItemRow>`
			SELECT id, name, amount, sort_order FROM line_items ORDER BY sort_order ASC
		`;
		const claims = this.sql<ClaimRow>`
			SELECT line_item_id, participant_id, weight FROM claims
		`;

		const claimsByItem = new Map<string, ClaimRow[]>();
		for (const claim of claims) {
			const list = claimsByItem.get(claim.line_item_id) ?? [];
			list.push(claim);
			claimsByItem.set(claim.line_item_id, list);
		}

		const snapshotItems = lineItems.map((item) => ({
			id: item.id,
			name: item.name,
			amount: item.amount,
			claims: (claimsByItem.get(item.id) ?? []).map((c) => ({
				participantId: c.participant_id,
				weight: c.weight,
			})),
		}));

		const split = calculateSplit({
			lineItems: snapshotItems.map((item) => ({
				id: item.id,
				amount: item.amount,
				claims: item.claims,
			})),
			tax: room.tax,
			serviceCharge: room.service_charge,
			discount: room.discount,
		});

		return {
			type: "room_snapshot",
			roomId: room.id,
			title: room.title,
			currency: room.currency,
			tax: room.tax,
			serviceCharge: room.service_charge,
			discount: room.discount,
			hostParticipantId: room.host_participant_id,
			participants: participants.map((p) => ({
				id: p.id,
				name: p.name,
				isHost: p.is_host === 1,
				isPaid: p.is_paid === 1,
			})),
			onlineParticipantIds: this.getOnlineParticipantIds(),
			lineItems: snapshotItems,
			paymentMethods: this.listPaymentMethods(),
			split,
			expiresAt: room.expires_at,
		};
	}

	private getOnlineParticipantIds(): string[] {
		const ids = new Set<string>();
		for (const conn of this.getConnections<ConnectionState>()) {
			const parsed = ConnectionStateSchema.safeParse(conn.state);
			if (parsed.success) ids.add(parsed.data.participantId);
		}
		return [...ids];
	}

	private broadcastSnapshot() {
		const snapshot = this.buildSnapshot();
		if (!snapshot) return;
		this.broadcast(JSON.stringify(snapshot));
	}

	private send(connection: Connection, event: ServerEvent) {
		connection.send(JSON.stringify(event));
	}
}
