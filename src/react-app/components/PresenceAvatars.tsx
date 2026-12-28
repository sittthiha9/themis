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
		<ul aria-label="Guest presence" tabIndex={0} className="slim-scrollbar mt-1.5 flex min-h-11 items-center gap-1.5 overflow-x-auto overscroll-x-contain rounded-lg pb-1">
			{ordered.map((p) => {
				const isOnline = online.has(p.id);
				const isSelf = p.id === selfId;
				return (
					<li
						key={p.id}
						className={`flex max-w-[12rem] shrink-0 items-center gap-1.5 rounded-full border py-1 pr-2 pl-1 ${isSelf ? "border-accent/45 bg-accent-soft" : "border-border bg-card"}`}
						title={`${p.name}${isOnline ? " · online" : " · away"}${p.isPaid ? " · paid" : ""}`}
					>
						<div className="relative size-7 shrink-0">
							<div
								aria-hidden
								className="grid size-7 place-items-center rounded-full text-xs font-bold text-white"
								style={{ background: `color-mix(in srgb, ${colorFor(p.id)} 59%, #111c17)` }}
							>
								{initials(p.name)}
							</div>
							<span
								className={`absolute -right-0.5 -bottom-0.5 size-2.5 rounded-full border-2 border-card ${
									isOnline ? "bg-online" : "bg-muted"
								}`}
								aria-hidden
							/>
						</div>
						<span
							className={`min-w-0 truncate text-sm ${
								isSelf ? "font-semibold text-ink" : "text-muted"
							}`}
						>
							{isSelf ? "You" : p.name}
						</span>
						{isOnline && <span className="sr-only">Online</span>}
						{!isOnline ? (
							<span className="shrink-0 rounded-full bg-field px-1.5 py-0.5 text-xs font-semibold text-muted">
								Away
							</span>
						) : null}
						{p.isPaid ? (
							<span className="shrink-0 rounded-full bg-card px-1.5 py-0.5 text-xs font-bold text-accent">
								Paid
							</span>
						) : null}
					</li>
				);
			})}
		</ul>
	);
}
