const COLORS = [
	"#0d9488",
	"#d97706",
	"#0284c7",
	"#c2542d",
	"#15803d",
	"#a88304",
	"#0e7490",
	"#486b7d",
];

export function initials(name: string) {
	const parts = name.trim().split(/\s+/).slice(0, 2);
	return parts.map((p) => p[0]?.toUpperCase() ?? "").join("") || "?";
}

export function colorFor(id: string) {
	let hash = 2166136261;
	for (let i = 0; i < id.length; i++) {
		hash ^= id.charCodeAt(i);
		hash = Math.imul(hash, 16777619);
	}
	return COLORS[Math.abs(hash) % COLORS.length]!;
}

export function avatarFace(id: string) {
	return `color-mix(in srgb, ${colorFor(id)} 65%, #0e1e21)`;
}
