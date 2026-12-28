export type GuestIdentity = {
	participantId: string;
	name: string;
};

const GLOBAL_KEY = "themis:guest";

function roomKey(roomId: string) {
	return `themis:guest:${roomId}`;
}

/** `?session=tab` isolates guest identity per browser tab for multi-guest QA. */
export function isTabSessionMode(): boolean {
	if (typeof window === "undefined") return false;
	return new URLSearchParams(window.location.search).get("session") === "tab";
}

function guestStorage(): Storage {
	return isTabSessionMode() ? sessionStorage : localStorage;
}

export function getOrCreateGuestId(): string {
	const store = guestStorage();
	const existing = store.getItem(GLOBAL_KEY);
	if (existing) {
		try {
			const parsed = JSON.parse(existing) as { id?: string };
			if (parsed.id) return parsed.id;
		} catch {
			/* fall through */
		}
	}
	const id = crypto.randomUUID();
	store.setItem(GLOBAL_KEY, JSON.stringify({ id }));
	return id;
}

export function loadRoomGuest(roomId: string): GuestIdentity | null {
	const raw = guestStorage().getItem(roomKey(roomId));
	if (!raw) return null;
	try {
		const parsed = JSON.parse(raw) as GuestIdentity;
		if (parsed.participantId && parsed.name) return parsed;
	} catch {
		/* ignore */
	}
	return null;
}

export function saveRoomGuest(roomId: string, guest: GuestIdentity) {
	const store = guestStorage();
	store.setItem(roomKey(roomId), JSON.stringify(guest));
	store.setItem(
		GLOBAL_KEY,
		JSON.stringify({ id: guest.participantId, name: guest.name }),
	);
}

export function loadPreferredName(): string {
	const raw = guestStorage().getItem(GLOBAL_KEY);
	if (!raw) return "";
	try {
		const parsed = JSON.parse(raw) as { name?: string };
		return parsed.name ?? "";
	} catch {
		return "";
	}
}
