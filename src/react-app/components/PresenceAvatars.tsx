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
		<div className="flex items-start gap-3 overflow-x-auto pb-1">
			{ordered.map((p) => {
				const isOnline = online.has(p.id);
				const isSelf = p.id === selfId;
				return (
					<div
						key={p.id}
						className="flex w-14 shrink-0 flex-col items-center gap-1.5"
						title={`${p.name}${isOnline ? " · online" : " · away"}${p.isPaid ? " · paid" : ""}`}
					>
						{/* Fixed hit box so self ring never collides with the label */}
						<div className="relative flex h-12 w-12 items-center justify-center">
							<div
								className={`flex h-9 w-9 items-center justify-center rounded-full text-xs font-semibold text-white ${
									isSelf
										? "outline outline-2 outline-offset-2 outline-accent"
										: ""
								} ${isOnline ? "" : "opacity-55"}`}
								style={{ background: colorFor(p.id) }}
							>
								{initials(p.name)}
							</div>
							<span
								className={`absolute right-1 bottom-1 h-2.5 w-2.5 rounded-full border-2 border-canvas ${
									isOnline ? "bg-online" : "bg-muted"
								}`}
								aria-hidden
							/>
						</div>
						<span
							className={`max-w-14 truncate text-center text-[11px] leading-none ${
								isSelf ? "font-semibold text-ink" : "text-muted"
							}`}
						>
							{isSelf ? "You" : p.name}
						</span>
						{!isOnline ? (
							<span className="text-[10px] font-medium tracking-wide text-muted uppercase">
								Away
							</span>
						) : null}
						{p.isPaid ? (
							<span className="text-[10px] font-semibold tracking-wide text-accent uppercase">
								Paid
							</span>
						) : null}
					</div>
				);
			})}
		</div>
	);
}
