import { Check, Minus, Plus } from "lucide-react";
import type { RoomSnapshot } from "../../../shared/schemas";
import { ClaimAvatars } from "./ClaimAvatars";
import { Money } from "./Money";

type Props = {
	item: RoomSnapshot["lineItems"][number];
	participants: RoomSnapshot["participants"];
	selfId: string;
	currency: string;
	claimsLocked?: boolean;
	onToggle: () => void;
	onWeight: (weight: number) => void;
};

export function ItemRow({
	item,
	participants,
	selfId,
	currency,
	claimsLocked = false,
	onToggle,
	onWeight,
}: Props) {
	const myClaim = item.claims.find((c) => c.participantId === selfId);
	const claimed = Boolean(myClaim);
	const paidById = new Map(participants.map((p) => [p.id, p.isPaid]));
	const nameById = new Map(participants.map((p) => [p.id, p.name]));
	const claimPeople = item.claims.map((c) => ({
		id: c.participantId,
		name: nameById.get(c.participantId) ?? "Guest",
		isPaid: paidById.get(c.participantId) ?? false,
	}));
	const settled =
		item.claims.length > 0 && claimPeople.every((p) => p.isPaid);

	return (
		<article
			className={`rounded-xl border bg-card transition-[border-color,background-color,box-shadow] duration-150 ${
				settled
					? "border-accent/50 bg-accent-soft/25"
					: claimed
						? "border-accent bg-accent-soft/40 shadow-[inset_0_0_0_1px_color-mix(in_oklab,var(--accent)_25%,transparent)]"
						: item.claims.length === 0
							? "border-dashed border-border"
							: "border-border"
			}`}
		>
			<button
				type="button"
				onClick={onToggle}
				disabled={claimsLocked}
				title={claimsLocked ? "Unmark paid before changing claims" : undefined}
				className="flex min-h-11 w-full items-center gap-3 px-3.5 py-3 text-left disabled:cursor-not-allowed disabled:opacity-60"
			>
				<span
					className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border transition-colors duration-150 ${
						claimed
							? "border-accent bg-accent text-accent-fg"
							: "border-border bg-card text-transparent"
					}`}
					aria-hidden
				>
					<Check className="h-3.5 w-3.5" strokeWidth={3} />
				</span>

				<div className="min-w-0 flex-1">
					<div className="flex items-start justify-between gap-3">
						<p className="font-medium text-ink">{item.name}</p>
						<Money
							amount={item.amount}
							currency={currency}
							className="shrink-0 text-sm font-semibold text-ink transition-opacity duration-150"
						/>
					</div>

					<div className="mt-1.5 flex min-h-5 flex-wrap items-center gap-2">
						{settled ? (
							<span className="inline-flex items-center rounded-full bg-accent/15 px-2 py-0.5 text-[10px] font-semibold tracking-wide text-accent uppercase">
								Settled
							</span>
						) : claimed ? (
							<span className="inline-flex items-center rounded-full bg-accent px-2 py-0.5 text-[10px] font-semibold tracking-wide text-accent-fg uppercase">
								Claimed
							</span>
						) : null}
						{claimPeople.length > 0 ? (
							<ClaimAvatars people={claimPeople} selfId={selfId} />
						) : (
							<span className="text-xs text-muted">
								{claimsLocked ? "Unmark paid to claim" : "Tap to claim"}
							</span>
						)}
					</div>
				</div>
			</button>

			{claimed ? (
				<div className="flex min-h-11 items-center justify-between border-t border-border px-3.5 py-2">
					<span className="text-xs font-medium tracking-wide text-muted uppercase">
						Portion
					</span>
					<div className="flex items-center gap-1.5">
						<button
							type="button"
							aria-label="Decrease portion"
							className="flex h-9 w-9 items-center justify-center rounded-lg border border-border bg-card text-ink transition-colors duration-150 disabled:opacity-35"
							disabled={claimsLocked || (myClaim?.weight ?? 1) <= 1}
							onClick={(e) => {
								e.stopPropagation();
								onWeight(Math.max(1, (myClaim?.weight ?? 1) - 1));
							}}
						>
							<Minus className="h-4 w-4" />
						</button>
						<span className="font-money min-w-10 text-center text-sm font-semibold tabular-nums">
							{myClaim?.weight ?? 1}×
						</span>
						<button
							type="button"
							aria-label="Increase portion"
							className="flex h-9 w-9 items-center justify-center rounded-lg border border-border bg-card text-ink transition-colors duration-150 disabled:opacity-35"
							disabled={claimsLocked}
							onClick={(e) => {
								e.stopPropagation();
								onWeight((myClaim?.weight ?? 1) + 1);
							}}
						>
							<Plus className="h-4 w-4" />
						</button>
					</div>
				</div>
			) : null}
		</article>
	);
}
