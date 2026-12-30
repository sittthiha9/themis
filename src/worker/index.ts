import { Hono } from "hono";
import { partyserverMiddleware } from "hono-party";
import { getServerByName } from "partyserver";
import { CreateRoomSchema } from "../../shared/schemas";
import { aiRoutes } from "./ai-routes";
import { BillRoom } from "./bill-room";
import { paymentAssetRoutes } from "./payment-assets";

export { BillRoom };

const app = new Hono<{ Bindings: Env }>();

app.use(
	"*",
	partyserverMiddleware({
		options: { prefix: "parties" },
		onError: (error) => console.error("[partyserver]", error),
	}),
);

app.get("/api/", (c) => c.json({ name: "Cloudflare" }));

app.route("/", aiRoutes);
app.route("/", paymentAssetRoutes);

app.post("/api/rooms", async (c) => {
	let body: unknown;
	try {
		body = await c.req.json();
	} catch {
		return c.json({ error: "Invalid JSON" }, 400);
	}

	const parsed = CreateRoomSchema.safeParse(body);
	if (!parsed.success) {
		return c.json(
			{ error: "Invalid bill payload", details: parsed.error.flatten() },
			400,
		);
	}

	const roomId = crypto.randomUUID();
	const stub = await getServerByName(c.env.BillRoom, roomId);
	const response = await stub.fetch(
		new Request("https://bill-room/init", {
			method: "POST",
			headers: { "content-type": "application/json" },
			body: JSON.stringify(parsed.data),
		}),
	);

	const result = (await response.json()) as Record<string, unknown>;
	if (!response.ok) {
		return c.json(result, response.status as 400 | 409 | 500);
	}

	return c.json(
		{
			...result,
			party: "bill-room",
			websocketPath: `/parties/bill-room/${roomId}`,
		},
		201,
	);
});

app.post("/api/rooms/:roomId/payment-methods", async (c) => {
	const roomId = c.req.param("roomId");
	let body: unknown;
	try {
		body = await c.req.json();
	} catch {
		return c.json({ error: "Invalid JSON" }, 400);
	}

	const stub = await getServerByName(c.env.BillRoom, roomId);
	const response = await stub.fetch(
		new Request("https://bill-room/payment-methods", {
			method: "POST",
			headers: { "content-type": "application/json" },
			body: JSON.stringify(body),
		}),
	);
	const result = (await response.json()) as Record<string, unknown>;
	return c.json(result, response.status as 200 | 400 | 403 | 404 | 500);
});

export default app;
