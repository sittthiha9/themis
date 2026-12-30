export type GuestIdentity = {
	participantId: string;
	name: string;
};

const GLOBAL_KEY = "themis:guest";

function roomKey(roomId: string) {
	return `themis:guest:${roomId}`;
}

export function isTabSessionMode(): boolean {
	if (typeof window === "undefined") return false;
	return new URLSearchParams(window.location.search).get("session") === "tab";
}

function guestStorage(): Storage | null {
	if (typeof window === "undefined") return null;
	try {
		return isTabSessionMode() ? sessionStorage : localStorage;
	} catch {
		return null;
	}
}

export function getOrCreateGuestId(): string {
	const store = guestStorage();
	try {
		const existing = store?.getItem(GLOBAL_KEY);
		if (existing) {
			const parsed = JSON.parse(existing) as { id?: string };
			if (parsed.id) return parsed.id;
		}
	} catch {
		/* fall through */
	}
	const id = crypto.randomUUID();
	try {
		store?.setItem(GLOBAL_KEY, JSON.stringify({ id }));
	} catch {
		/* private mode / quota */
	}
	return id;
}

export function loadRoomGuest(roomId: string): GuestIdentity | null {
	try {
		const raw = guestStorage()?.getItem(roomKey(roomId));
		if (!raw) return null;
		const parsed = JSON.parse(raw) as GuestIdentity;
		if (parsed.participantId && parsed.name) return parsed;
	} catch {
		/* ignore */
	}
	return null;
}

export function saveRoomGuest(roomId: string, guest: GuestIdentity) {
	const store = guestStorage();
	try {
		store?.setItem(roomKey(roomId), JSON.stringify(guest));
		store?.setItem(
			GLOBAL_KEY,
			JSON.stringify({ id: guest.participantId, name: guest.name }),
		);
	} catch {
		/* private mode / quota */
	}
}

export function clearRoomGuest(roomId: string) {
	try {
		guestStorage()?.removeItem(roomKey(roomId));
	} catch {
		/* ignore */
	}
}

export function loadPreferredName(): string {
	try {
		const raw = guestStorage()?.getItem(GLOBAL_KEY);
		if (!raw) return "";
		const parsed = JSON.parse(raw) as { name?: string };
		return parsed.name ?? "";
	} catch {
		return "";
	}
}
