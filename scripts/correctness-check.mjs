/**
 * End-to-end correctness checks against the live API + WebSocket room.
 * Run while `npm run dev` is up.
 */
// Inline LRM + calculateSplit mirror (keeps this script runnable with plain node).
function distributeByWeights(total, weights) {
	const n = weights.length;
	if (n === 0) return [];
	if (total === 0) return Array.from({ length: n }, () => 0);
	const weightSum = weights.reduce((s, w) => s + w, 0);
	const floors = new Array(n);
	const remainders = new Array(n);
	let assigned = 0;
	for (let i = 0; i < n; i++) {
		const product = weights[i] * total;
		floors[i] = Math.floor(product / weightSum);
		remainders[i] = { index: i, remainder: product % weightSum };
		assigned += floors[i];
	}
	let leftover = total - assigned;
	remainders.sort((a, b) => {
		if (b.remainder !== a.remainder) return b.remainder - a.remainder;
		return a.index - b.index;
	});
	for (let i = 0; i < leftover; i++) floors[remainders[i].index] += 1;
	return floors;
}

function calculateSplit(input) {
	const tax = input.tax ?? 0;
	const serviceCharge = input.serviceCharge ?? 0;
	const discount = input.discount ?? 0;
	const subtotals = new Map();
	let unclaimedSubtotal = 0;
	let itemsSubtotal = 0;
	for (const item of input.lineItems) {
		itemsSubtotal += item.amount;
		if (item.claims.length === 0) {
			unclaimedSubtotal += item.amount;
			continue;
		}
		const weights = item.claims.map((c) => c.weight);
		const portions = distributeByWeights(item.amount, weights);
		for (let i = 0; i < item.claims.length; i++) {
			const id = item.claims[i].participantId;
			subtotals.set(id, (subtotals.get(id) ?? 0) + portions[i]);
		}
	}
	const participantIds = [...subtotals.keys()].sort();
	const partySubtotals = [...participantIds.map((id) => subtotals.get(id)), unclaimedSubtotal];
	const basisSum = partySubtotals.reduce((s, x) => s + x, 0);
	const distributionWeights =
		basisSum > 0 ? partySubtotals : [...participantIds.map(() => 0), 1];
	const taxShares = distributeByWeights(tax, distributionWeights);
	const serviceShares = distributeByWeights(serviceCharge, distributionWeights);
	const discountShares = distributeByWeights(discount, distributionWeights);
	const participants = participantIds.map((id, i) => ({
		participantId: id,
		subtotal: partySubtotals[i],
		tax: taxShares[i],
		serviceCharge: serviceShares[i],
		discount: discountShares[i],
		total: partySubtotals[i] + taxShares[i] + serviceShares[i] - discountShares[i],
	}));
	const uIdx = participantIds.length;
	const unclaimed = {
		subtotal: unclaimedSubtotal,
		tax: taxShares[uIdx],
		serviceCharge: serviceShares[uIdx],
		discount: discountShares[uIdx],
		total:
			unclaimedSubtotal + taxShares[uIdx] + serviceShares[uIdx] - discountShares[uIdx],
	};
	return {
		participants,
		unclaimed,
		billTotal: itemsSubtotal + tax + serviceCharge - discount,
	};
}

const BASE = process.env.BASE_URL ?? "http://localhost:5173";

function assert(cond, msg) {
	if (!cond) throw new Error(msg);
}

function sum(nums) {
	return nums.reduce((a, b) => a + b, 0);
}

async function createRoom(payload) {
	const res = await fetch(`${BASE}/api/rooms`, {
		method: "POST",
		headers: { "content-type": "application/json" },
		body: JSON.stringify(payload),
	});
	const data = await res.json();
	assert(res.ok, `create failed: ${JSON.stringify(data)}`);
	return data;
}

function waitForSnapshot(ws, predicate, timeoutMs = 8000) {
	return new Promise((resolve, reject) => {
		const t = setTimeout(() => reject(new Error("timeout waiting for snapshot")), timeoutMs);
		const onMsg = (ev) => {
			const msg = JSON.parse(String(ev.data));
			if (msg.type === "error") {
				clearTimeout(t);
				ws.removeEventListener("message", onMsg);
				reject(new Error(msg.message));
				return;
			}
			if (msg.type === "room_snapshot" && (!predicate || predicate(msg))) {
				clearTimeout(t);
				ws.removeEventListener("message", onMsg);
				resolve(msg);
			}
		};
		ws.addEventListener("message", onMsg);
	});
}

function openParty(roomId) {
	const url = BASE.replace("http", "ws") + `/parties/bill-room/${roomId}`;
	return new WebSocket(url);
}

async function joinAndReady(roomId, guest) {
	const ws = openParty(roomId);
	await new Promise((resolve, reject) => {
		ws.addEventListener("open", resolve);
		ws.addEventListener("error", () => reject(new Error("ws open failed")));
	});
	await waitForSnapshot(ws);
	ws.send(JSON.stringify({ type: "join", participantId: guest.id, name: guest.name }));
	const joined = await waitForSnapshot(ws, (s) =>
		s.participants.some((p) => p.id === guest.id),
	);
	return { ws, snapshot: joined };
}

function verifySnapshotMath(snapshot, label) {
	const expected = calculateSplit({
		lineItems: snapshot.lineItems.map((i) => ({
			id: i.id,
			amount: i.amount,
			claims: i.claims,
		})),
		tax: snapshot.tax,
		serviceCharge: snapshot.serviceCharge,
		discount: snapshot.discount,
	});

	assert(
		snapshot.split.billTotal === expected.billTotal,
		`${label}: billTotal ${snapshot.split.billTotal} !== ${expected.billTotal}`,
	);

	const paid =
		sum(snapshot.split.participants.map((p) => p.total)) + snapshot.split.unclaimed.total;
	assert(paid === snapshot.split.billTotal, `${label}: paid ${paid} !== billTotal`);

	for (const p of expected.participants) {
		const actual = snapshot.split.participants.find((x) => x.participantId === p.participantId);
		assert(actual, `${label}: missing participant ${p.participantId}`);
		assert(actual.total === p.total, `${label}: ${p.participantId} total ${actual.total} !== ${p.total}`);
		assert(actual.subtotal === p.subtotal, `${label}: ${p.participantId} subtotal mismatch`);
		assert(actual.tax === p.tax, `${label}: ${p.participantId} tax mismatch`);
		assert(
			actual.serviceCharge === p.serviceCharge,
			`${label}: ${p.participantId} service mismatch`,
		);
		assert(actual.discount === p.discount, `${label}: ${p.participantId} discount mismatch`);
	}

	assert(
		snapshot.split.unclaimed.total === expected.unclaimed.total,
		`${label}: unclaimed mismatch`,
	);
}

async function main() {
	const results = [];

	{
		const created = await createRoom({
			title: "Correctness Dinner",
			hostName: "Host",
			tax: 300,
			serviceCharge: 200,
			discount: 100,
			lineItems: [
				{ name: "A", amount: 1000 },
				{ name: "B", amount: 2000 },
				{ name: "C", amount: 333 },
			],
		});
		const snapRes = await fetch(`${BASE}/parties/bill-room/${created.roomId}`);
		const snap = await snapRes.json();
		verifySnapshotMath(snap, "unclaimed-only");
		assert(snap.split.participants.length === 0, "no claimant shares yet");
		assert(snap.split.unclaimed.subtotal === 3333, "unclaimed subtotal");
		assert(snap.split.billTotal === 3333 + 300 + 200 - 100, "bill total");
		results.push("PASS unclaimed-only math");
	}

	{
		const created = await createRoom({
			title: "Split Test",
			hostName: "Host",
			tax: 600,
			serviceCharge: 900,
			discount: 300,
			lineItems: [
				{ name: "Pizza", amount: 3000 },
				{ name: "Salad", amount: 1500 },
				{ name: "Wine", amount: 2100 },
			],
		});
		const roomId = created.roomId;
		const hostId = created.hostParticipantId;

		const alice = { id: crypto.randomUUID(), name: "Alice" };
		const bob = { id: crypto.randomUUID(), name: "Bob" };

		const a = await joinAndReady(roomId, alice);
		const b = await joinAndReady(roomId, bob);
		const host = await joinAndReady(roomId, { id: hostId, name: "Host" });

		const pizza = a.snapshot.lineItems.find((i) => i.name === "Pizza");
		const salad = a.snapshot.lineItems.find((i) => i.name === "Salad");
		const wine = a.snapshot.lineItems.find((i) => i.name === "Wine");

		a.ws.send(JSON.stringify({ type: "toggle_claim", lineItemId: pizza.id }));
		await waitForSnapshot(a.ws, (s) =>
			s.lineItems.find((i) => i.id === pizza.id)?.claims.some((c) => c.participantId === alice.id),
		);

		a.ws.send(JSON.stringify({ type: "toggle_claim", lineItemId: salad.id }));
		await waitForSnapshot(a.ws, (s) =>
			s.lineItems.find((i) => i.id === salad.id)?.claims.some((c) => c.participantId === alice.id),
		);

		b.ws.send(JSON.stringify({ type: "toggle_claim", lineItemId: salad.id }));
		await waitForSnapshot(b.ws, (s) => {
			const claims = s.lineItems.find((i) => i.id === salad.id)?.claims ?? [];
			return (
				claims.some((c) => c.participantId === alice.id) &&
				claims.some((c) => c.participantId === bob.id)
			);
		});

		b.ws.send(JSON.stringify({ type: "toggle_claim", lineItemId: wine.id }));
		await waitForSnapshot(b.ws, (s) =>
			s.lineItems.find((i) => i.id === wine.id)?.claims.some((c) => c.participantId === bob.id),
		);
		b.ws.send(JSON.stringify({ type: "set_claim_weight", lineItemId: wine.id, weight: 2 }));
		await waitForSnapshot(b.ws, (s) => {
			const c = s.lineItems
				.find((i) => i.id === wine.id)
				?.claims.find((x) => x.participantId === bob.id);
			return c?.weight === 2;
		});

		a.ws.send(JSON.stringify({ type: "toggle_claim", lineItemId: wine.id }));
		const finalSnap = await waitForSnapshot(a.ws, (s) => {
			const claims = s.lineItems.find((i) => i.id === wine.id)?.claims ?? [];
			return (
				claims.some((c) => c.participantId === alice.id) &&
				claims.some((c) => c.participantId === bob.id && c.weight === 2)
			);
		});

		verifySnapshotMath(finalSnap, "weighted-multi");

		const aliceShare = finalSnap.split.participants.find((p) => p.participantId === alice.id);
		const bobShare = finalSnap.split.participants.find((p) => p.participantId === bob.id);
		assert(aliceShare && bobShare, "both have shares");
		assert(
			aliceShare.total + bobShare.total + finalSnap.split.unclaimed.total ===
				finalSnap.split.billTotal,
			"participants+unclaimed == bill",
		);

		a.ws.send(JSON.stringify({ type: "mark_paid", isPaid: true }));
		const paidSnap = await waitForSnapshot(b.ws, (s) =>
			s.participants.some((p) => p.id === alice.id && p.isPaid),
		);
		assert(
			paidSnap.participants.find((p) => p.id === alice.id).isPaid === true,
			"paid synced to bob",
		);

		a.ws.close();
		b.ws.close();
		host.ws.close();
		results.push("PASS multi-user claims/weights/paid + math");
	}

	{
		const bad = await fetch(`${BASE}/api/rooms`, {
			method: "POST",
			headers: { "content-type": "application/json" },
			body: JSON.stringify({ hostName: "X", lineItems: [{ name: "", amount: 100 }] }),
		});
		assert(bad.status === 400, "empty item name rejected");
		results.push("PASS invalid create rejected");
	}

	{
		const created = await createRoom({
			hostName: "Host",
			tax: 0,
			serviceCharge: 0,
			discount: 0,
			lineItems: [{ name: "Split100", amount: 100 }],
		});
		const roomId = created.roomId;
		const guests = [
			{ id: crypto.randomUUID(), name: "P1" },
			{ id: crypto.randomUUID(), name: "P2" },
			{ id: crypto.randomUUID(), name: "P3" },
		];
		const sessions = [];
		for (const g of guests) sessions.push(await joinAndReady(roomId, g));
		const itemId = sessions[0].snapshot.lineItems[0].id;

		for (const s of sessions) {
			s.ws.send(JSON.stringify({ type: "toggle_claim", lineItemId: itemId }));
		}
		const final = await waitForSnapshot(sessions[2].ws, (snap) => {
			const claims = snap.lineItems[0]?.claims ?? [];
			return claims.length === 3 && snap.split.participants.length === 3;
		});
		verifySnapshotMath(final, "100-split-3");
		const totals = final.split.participants.map((p) => p.total).sort((a, b) => a - b);
		assert(JSON.stringify(totals) === JSON.stringify([33, 33, 34]), `got ${totals}`);
		assert(sum(totals) === 100, "sum 100");
		for (const s of sessions) s.ws.close();
		results.push("PASS 100 split 3 ways with LRM");
	}

	// Toggle off restores unclaimed
	{
		const created = await createRoom({
			hostName: "Host",
			lineItems: [{ name: "Solo", amount: 999 }],
			tax: 0,
			serviceCharge: 0,
			discount: 0,
		});
		const g = { id: crypto.randomUUID(), name: "Soloist" };
		const s = await joinAndReady(created.roomId, g);
		const itemId = s.snapshot.lineItems[0].id;
		s.ws.send(JSON.stringify({ type: "toggle_claim", lineItemId: itemId }));
		await waitForSnapshot(s.ws, (snap) => snap.split.participants.length === 1);
		s.ws.send(JSON.stringify({ type: "toggle_claim", lineItemId: itemId }));
		const cleared = await waitForSnapshot(
			s.ws,
			(snap) =>
				snap.lineItems[0].claims.length === 0 && snap.split.unclaimed.subtotal === 999,
		);
		verifySnapshotMath(cleared, "unclaim");
		s.ws.close();
		results.push("PASS claim then unclaim");
	}

	console.log(results.join("\n"));
	console.log("ALL CORRECTNESS CHECKS PASSED");
}

main().catch((err) => {
	console.error("FAIL", err);
	process.exit(1);
});
