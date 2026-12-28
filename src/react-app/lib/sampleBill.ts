import type { CreateRoomInput } from "../../../shared/schemas";

/** Sample dinner bill for the Create Test Room flow (amounts in cents). */
export function buildSampleBill(hostName: string): CreateRoomInput {
	return {
		title: "Friday dinner",
		currency: "USD",
		hostName,
		tax: 420,
		serviceCharge: 580,
		discount: 200,
		lineItems: [
			{ name: "Burrata & tomatoes", amount: 1600 },
			{ name: "Margherita pizza", amount: 2200 },
			{ name: "Grilled sea bass", amount: 3400 },
			{ name: "House salad", amount: 1200 },
			{ name: "Natural wine", amount: 2800 },
			{ name: "Tiramisu", amount: 1100 },
		],
	};
}
