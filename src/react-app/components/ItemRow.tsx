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
					? "border-accent/55 bg-accent-soft"
					: claimed
						? "border-accent bg-accent-soft"
						: item.claims.length === 0
							? "border-dashed border-control"
							: "border-border"
			}`}
		>
			<button
				type="button"
				onClick={onToggle}
				disabled={claimsLocked}
				aria-pressed={claimed}
				title={claimsLocked ? "Unmark paid before changing claims" : undefined}
				className="flex min-h-11 w-full items-start gap-3 rounded-xl px-3 py-3 text-left transition-colors duration-150 enabled:hover:bg-accent-soft/65 disabled:cursor-not-allowed"
			>
				<span
					className={`mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-lg border transition-colors duration-150 ${
						claimed
							? "border-accent bg-accent text-accent-fg"
							: "border-control bg-card text-muted"
					}`}
					aria-hidden
				>
					{claimed ? <Check className="size-3.5" strokeWidth={3} /> : <Plus className="size-3.5" strokeWidth={2} />}
				</span>

				<div className="min-w-0 flex-1">
					<div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-1">
						<p className="min-w-0 flex-1 font-bold break-words text-ink">{item.name}</p>
						<Money
							amount={item.amount}
							currency={currency}
							className="ml-auto shrink-0 text-sm font-semibold text-ink"
						/>
					</div>

					<div className="mt-1 flex min-h-5 flex-wrap items-center gap-2">
						{settled ? (
							<span className="inline-flex items-center gap-1 rounded-full border border-accent/50 bg-card px-2 py-0.5 text-xs font-bold text-accent">
								<Check size={12} aria-hidden />
								Settled
							</span>
						) : claimed ? (
							<span className="inline-flex items-center rounded-full bg-accent px-2 py-0.5 text-xs font-bold text-accent-fg">
								Your claim
							</span>
						) : null}
						{claimPeople.length > 0 ? (
							<ClaimAvatars people={claimPeople} selfId={selfId} />
						) : (
							<span className="text-sm text-muted">
								{claimsLocked ? "Unmark paid to claim" : "Unclaimed"}
							</span>
						)}
					</div>
				</div>
			</button>

			{claimed ? (
				<div className="flex min-h-11 flex-wrap items-center justify-between gap-2 border-t border-accent/25 px-3 py-2">
					<span className="text-sm font-semibold text-ink">
						Your portion
					</span>
					<div className="flex items-center gap-1.5">
						<button
							type="button"
							aria-label="Decrease portion"
							className="grid size-11 place-items-center rounded-lg border border-control bg-card text-ink transition-colors duration-150 enabled:hover:bg-field disabled:opacity-55"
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
							className="grid size-11 place-items-center rounded-lg border border-control bg-card text-ink transition-colors duration-150 enabled:hover:bg-field disabled:opacity-55"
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
