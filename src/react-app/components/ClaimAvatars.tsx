import { Check } from "lucide-react";
import { colorFor, initials } from "../lib/avatars";

type Person = { id: string; name: string; isPaid?: boolean };

type Props = {
	people: Person[];
	selfId?: string;
	max?: number;
};

/** Overlapping mini avatars for who is splitting a dish. */
export function ClaimAvatars({ people, selfId, max = 4 }: Props) {
	if (people.length === 0) return null;
	const shown = people.slice(0, max);
	const extra = people.length - shown.length;

	return (
		<div className="flex items-center">
			{shown.map((p, i) => (
				<div
					key={p.id}
					title={`${p.id === selfId ? "You" : p.name}${p.isPaid ? " · paid" : ""}`}
					className="relative flex h-6 w-6 items-center justify-center rounded-full border-2 border-card text-[9px] font-semibold text-white"
					style={{
						background: colorFor(p.id),
						marginLeft: i === 0 ? 0 : -6,
						zIndex: shown.length - i,
					}}
				>
					{initials(p.name)}
					{p.isPaid ? (
						<span
							className="absolute -right-0.5 -bottom-0.5 flex h-3 w-3 items-center justify-center rounded-full bg-accent text-accent-fg ring-2 ring-card"
							aria-hidden
						>
							<Check className="h-2 w-2" strokeWidth={3} />
						</span>
					) : null}
				</div>
			))}
			{extra > 0 ? (
				<span className="ml-1 text-[10px] font-medium text-muted">+{extra}</span>
			) : null}
		</div>
	);
}
