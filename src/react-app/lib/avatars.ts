const COLORS = [
	"#059669",
	"#0369a1",
	"#7c3aed",
	"#be123c",
	"#c2410c",
	"#0f766e",
	"#ca8a04",
	"#db2777",
];

export function initials(name: string) {
	const parts = name.trim().split(/\s+/).slice(0, 2);
	return parts.map((p) => p[0]?.toUpperCase() ?? "").join("") || "?";
}

/** Stable color from id — FNV-1a so nearby UUIDs rarely collide. */
export function colorFor(id: string) {
	let hash = 2166136261;
	for (let i = 0; i < id.length; i++) {
		hash ^= id.charCodeAt(i);
		hash = Math.imul(hash, 16777619);
	}
	return COLORS[Math.abs(hash) % COLORS.length]!;
}
