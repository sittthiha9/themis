import type { RoomSnapshot } from "../../../shared/schemas";
import { colorFor, initials } from "../lib/avatars";

type Props = {
	participants: RoomSnapshot["participants"];
	onlineIds: string[];
	selfId: string | null;
};

export function PresenceAvatars({ participants, onlineIds, selfId }: Props) {
	const online = new Set(onlineIds);
	const ordered = [...participants].sort((a, b) => {
		const ao = online.has(a.id) ? 0 : 1;
		const bo = online.has(b.id) ? 0 : 1;
		if (ao !== bo) return ao - bo;
		return a.name.localeCompare(b.name);
	});

	if (ordered.length === 0) return null;

	return (
		<ul aria-label="Guest presence" className="mt-2 flex items-start gap-2 overflow-x-auto px-1 pt-1 pb-2">
			{ordered.map((p) => {
				const isOnline = online.has(p.id);
				const isSelf = p.id === selfId;
				return (
					<li
						key={p.id}
						className="flex w-[68px] shrink-0 flex-col items-center gap-1"
						title={`${p.name}${isOnline ? " · online" : " · away"}${p.isPaid ? " · paid" : ""}`}
					>
						{/* Fixed hit box so self ring never collides with the label */}
						<div className="relative flex h-12 w-12 items-center justify-center">
							<div
								className={`flex size-10 items-center justify-center rounded-full text-sm font-bold text-white ${
									isSelf
										? "outline outline-2 outline-offset-2 outline-accent"
										: ""
								}`}
								style={{ background: `color-mix(in srgb, ${colorFor(p.id)} 59%, #111c17)` }}
							>
								{initials(p.name)}
							</div>
							<span
								className={`absolute right-0.5 bottom-0.5 size-3 rounded-full border-2 border-card ${
									isOnline ? "bg-online" : "bg-muted"
								}`}
								aria-hidden
							/>
						</div>
						<span
							className={`max-w-full truncate text-center text-sm ${
								isSelf ? "font-semibold text-ink" : "text-muted"
							}`}
						>
							{isSelf ? "You" : p.name}
						</span>
						{isOnline && <span className="sr-only">Online</span>}
						{!isOnline ? (
							<span className="rounded-full bg-field px-2 py-0.5 text-xs font-semibold text-muted">
								Away
							</span>
						) : null}
						{p.isPaid ? (
							<span className="rounded-full bg-accent-soft px-2 py-0.5 text-xs font-bold text-accent">
								Paid
							</span>
						) : null}
					</li>
				);
			})}
		</ul>
	);
}
