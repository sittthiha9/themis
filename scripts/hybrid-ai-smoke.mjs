/**
 * Exhaustive smoke for hybrid AI routes + room create against `npm run dev`.
 */
const BASE = process.env.THEMIS_BASE_URL ?? "http://localhost:5173";

function assert(cond, msg) {
	if (!cond) throw new Error(msg);
}

async function postJson(path, body, { expectStatus, raw } = {}) {
	const res = await fetch(`${BASE}${path}`, {
		method: "POST",
		headers: { "content-type": "application/json" },
		body: raw ?? JSON.stringify(body),
	});
	const text = await res.text();
	let json = null;
	try {
		json = JSON.parse(text);
	} catch {
		/* non-json */
	}
	if (expectStatus != null) {
		assert(
			res.status === expectStatus,
			`${path} expected ${expectStatus}, got ${res.status}: ${text.slice(0, 240)}`,
		);
	}
	return { res, json, text };
}

async function main() {
	const results = [];

	{
		const res = await fetch(`${BASE}/api/`);
		assert(res.ok, `/api/ failed: ${res.status}`);
		results.push("GET /api/ ok");
	}

	// --- translate validation matrix ---
	await postJson("/api/ai/translate", { items: [], targetLanguage: "th" }, { expectStatus: 400 });
	results.push("translate rejects empty items");

	await postJson(
		"/api/ai/translate",
		{ items: [{ id: "1", name: "Pizza" }], targetLanguage: "!!" },
		{ expectStatus: 400 },
	);
	results.push("translate rejects bad BCP-47");

	await postJson(
		"/api/ai/translate",
		{ items: [{ id: "", name: "Pizza" }], targetLanguage: "en" },
		{ expectStatus: 400 },
	);
	results.push("translate rejects empty id");

	await postJson(
		"/api/ai/translate",
		{ items: [{ id: "1", name: "" }], targetLanguage: "en" },
		{ expectStatus: 400 },
	);
	results.push("translate rejects empty name");

	await postJson("/api/ai/translate", "not-json", {
		expectStatus: 400,
		raw: "not-json",
	});
	results.push("translate rejects invalid JSON");

	{
		const items = Array.from({ length: 81 }, (_, i) => ({
			id: `id-${i}`,
			name: "Dish",
		}));
		await postJson(
			"/api/ai/translate",
			{ items, targetLanguage: "th" },
			{ expectStatus: 400 },
		);
		results.push("translate rejects >80 items");
	}

	{
		const fat = {
			items: Array.from({ length: 80 }, (_, i) => ({
				id: `id-${i}`,
				name: "x".repeat(200),
			})),
			targetLanguage: "th",
			pad: "y".repeat(20_000),
		};
		await postJson("/api/ai/translate", fat, { expectStatus: 413 });
		results.push("translate enforces 16KB body limit");
	}

	{
		const { res, json } = await postJson("/api/ai/translate", {
			items: [
				{ id: "a", name: "Margherita pizza" },
				{ id: "b", name: "Tiramisu" },
			],
			targetLanguage: "th",
		});
		if (res.status === 503) {
			assert(String(json?.error ?? "").includes("GEMINI"), "503 mentions GEMINI");
			results.push("translate cloud 503 without GEMINI_API_KEY");
		} else if (res.status === 200) {
			assert(json.items?.length === 2, "translate items length");
			assert(json.items.every((r) => r.translatedName), "translatedName present");
			results.push("translate cloud 200 with Gemini");
		} else {
			throw new Error(`unexpected translate ${res.status}`);
		}
	}

	// --- recap validation matrix ---
	await postJson(
		"/api/ai/recap",
		{ restaurantName: "", dishes: [], whoPaid: [], whoOwes: [] },
		{ expectStatus: 400 },
	);
	results.push("recap rejects empty restaurant");

	await postJson(
		"/api/ai/recap",
		{
			restaurantName: "Friday dinner",
			dishes: ["Pizza"],
			whoPaid: ["Alex"],
			whoOwes: [{ name: "Sam", amountFormatted: "" }],
		},
		{ expectStatus: 400 },
	);
	results.push("recap rejects empty amountFormatted");

	await postJson("/api/ai/recap", "{", { expectStatus: 400, raw: "{" });
	results.push("recap rejects invalid JSON");

	await postJson(
		"/api/ai/recap",
		{
			restaurantName: "Friday dinner",
			dishes: ["Pizza"],
			whoPaid: ["Alex"],
			whoOwes: [{ name: "Sam", amountFormatted: "$12.40" }],
			pad: "z".repeat(20_000),
		},
		{ expectStatus: 413 },
	);
	results.push("recap enforces 16KB body limit");

	{
		const { res, json } = await postJson("/api/ai/recap", {
			restaurantName: "Friday dinner",
			dishes: ["Margherita pizza", "Tiramisu"],
			whoPaid: ["Alex"],
			whoOwes: [{ name: "Sam", amountFormatted: "$18.50" }],
		});
		if (res.status === 503) {
			results.push("recap cloud 503 without GEMINI_API_KEY");
		} else if (res.status === 200) {
			assert(typeof json?.recap === "string" && json.recap.length > 0, "recap text");
			results.push("recap cloud 200 with Gemini");
		} else {
			throw new Error(`unexpected recap ${res.status}`);
		}
	}

	// --- room + websocket sanity via create ---
	{
		const { res, json } = await postJson("/api/rooms", {
			title: "Hybrid AI smoke dinner",
			currency: "USD",
			hostName: "Smoke Host",
			tax: 100,
			serviceCharge: 50,
			discount: 25,
			lineItems: [
				{ name: "Burrata & tomatoes", amount: 1600 },
				{ name: "Margherita pizza", amount: 2200 },
				{ name: "Tiramisu", amount: 1100 },
			],
		});
		assert(res.status === 201, `create room ${res.status}`);
		assert(typeof json?.roomId === "string", "roomId");
		results.push(`create room ok (${json.roomId})`);
		console.log(`ROOM_URL=${BASE}/room/${json.roomId}`);
		console.log(`ROOM_URL_CLOUD=${BASE}/room/${json.roomId}?ai=cloud`);
		console.log(`ROOM_URL_GUEST=${BASE}/room/${json.roomId}?session=tab`);
	}

	console.log("\nHybrid AI smoke results:");
	for (const line of results) console.log(`  ✓ ${line}`);
	console.log(`\nAll ${results.length} hybrid AI smoke checks passed.`);
}

main().catch((err) => {
	console.error("\nHybrid AI smoke FAILED:", err.message);
	process.exit(1);
});
