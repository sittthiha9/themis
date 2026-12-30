import { Check, Minus, Plus } from "lucide-react";
import { distributeByWeights } from "../../../shared/math";
import type { RoomSnapshot } from "../../../shared/schemas";
import { ClaimAvatars } from "./ClaimAvatars";
import { Money } from "./Money";

type Props = {
	item: RoomSnapshot["lineItems"][number];
	participants: RoomSnapshot["participants"];
	selfId: string;
	currency: string;
	claimsLocked?: boolean;
	/** When set and different from the receipt name, shown as the primary label. */
	translatedName?: string | null;
	onToggle: () => void;
	onWeight: (weight: number) => void;
};

export function ItemRow({
	item,
	participants,
	selfId,
	currency,
	claimsLocked = false,
	translatedName = null,
	onToggle,
	onWeight,
}: Props) {
	const myClaimIndex = item.claims.findIndex((c) => c.participantId === selfId);
	const myClaim = myClaimIndex >= 0 ? item.claims[myClaimIndex] : undefined;
	const claimed = Boolean(myClaim);
	const shared = item.claims.length > 1;
	const totalWeight = item.claims.reduce((sum, c) => sum + c.weight, 0);
	const myWeight = myClaim?.weight ?? 1;

	const myShareAmount =
		myClaimIndex >= 0
			? (distributeByWeights(
					item.amount,
					item.claims.map((c) => c.weight),
				)[myClaimIndex] ?? item.amount)
			: null;

	const paidById = new Map(participants.map((p) => [p.id, p.isPaid]));
	const nameById = new Map(participants.map((p) => [p.id, p.name]));
	const claimPeople = item.claims.map((c) => ({
		id: c.participantId,
		name: nameById.get(c.participantId) ?? "Guest",
		isPaid: paidById.get(c.participantId) ?? false,
	}));
	const settled =
		item.claims.length > 0 && claimPeople.every((p) => p.isPaid);
	const hasTranslation = Boolean(translatedName && translatedName !== item.name);
	const showStepper = claimed && shared;

	return (
		<article
			className={`relative transition-colors duration-150 ${
				claimed || settled
					? "bg-accent-soft/45 shadow-[inset_3px_0_0_var(--accent)] has-[>button:enabled:hover]:bg-accent-soft/75"
					: "bg-card has-[>button:enabled:hover]:bg-accent-soft/35"
			}`}
		>
			<button
				type="button"
				onClick={onToggle}
				disabled={claimsLocked}
				aria-pressed={claimed}
				title={claimsLocked ? "Unmark paid before changing claims" : undefined}
				className={`group/row flex min-h-11 w-full items-start gap-3 px-4 pt-3.5 text-left focus-visible:-outline-offset-2 disabled:cursor-not-allowed ${
					showStepper ? "pb-2.5" : "pb-3.5"
				}`}
			>
				<span
					className={`mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full border transition-colors duration-150 ${
						claimed
							? "border-accent bg-accent text-accent-fg"
							: `border-control bg-card text-muted ${
									claimsLocked
										? ""
										: "group-hover/row:border-accent group-hover/row:text-accent"
								}`
					}`}
					aria-hidden
				>
					{claimed ? (
						<Check className="size-3.5" strokeWidth={3} />
					) : (
						<Plus className="size-3.5" strokeWidth={2} />
					)}
				</span>

				<div className="min-w-0 flex-1">
					<div className="flex items-start justify-between gap-3">
						<div className="min-w-0 flex-1">
							{hasTranslation ? (
								<>
									<p className="font-semibold break-words text-ink">
										{translatedName}
									</p>
									<p className="mt-0.5 text-xs break-words text-muted">
										{item.name}
									</p>
								</>
							) : (
								<p className="font-semibold break-words text-ink">
									{item.name}
								</p>
							)}
						</div>

						<div className="shrink-0 text-right">
							{claimed && shared && myShareAmount != null ? (
								<>
									<Money
										amount={myShareAmount}
										currency={currency}
										className="block text-sm font-bold text-ink"
									/>
									<span className="block text-[11px] text-muted">
										of <Money amount={item.amount} currency={currency} />
									</span>
								</>
							) : (
								<Money
									amount={item.amount}
									currency={currency}
									className="text-sm font-semibold text-ink"
								/>
							)}
						</div>
					</div>

					<div className="mt-1.5 flex min-h-5 flex-wrap items-center gap-2">
						{settled ? (
							<span className="inline-flex items-center gap-1 rounded-full bg-card px-2 py-0.5 text-[11px] font-semibold text-accent ring-1 ring-accent/35">
								<Check size={11} aria-hidden />
								Settled
							</span>
						) : null}

						{claimPeople.length === 0 ? (
							<span className="text-xs text-muted">
								{claimsLocked ? "Unclaimed" : "Tap to claim"}
							</span>
						) : claimed && !shared ? (
							<span className="text-xs font-medium text-accent">
								Only you
							</span>
						) : (
							<>
								<ClaimAvatars people={claimPeople} selfId={selfId} />
								{claimed && shared ? (
									<span className="text-xs text-muted">
										Split {claimPeople.length} ways
									</span>
								) : !claimed ? (
									<span className="text-xs text-muted">
										{claimsLocked ? "" : "Tap to split"}
									</span>
								) : null}
							</>
						)}
					</div>
				</div>
			</button>

			{/* Compact inline portion stepper — only shown when splitting with others */}
			{showStepper ? (
				<div className="ml-[52px] mr-4 flex items-center justify-between gap-3 border-t border-accent/15 pt-2.5 pb-3">
					<span className="text-xs text-muted">
						Your share{" "}
						<span className="font-money font-semibold text-ink">
							{myWeight}/{totalWeight}
						</span>
					</span>
					<div
						role="group"
						aria-label={`Your portion of ${item.name}`}
						className="inline-flex items-center gap-0.5 rounded-full border border-border/80 bg-card p-0.5 shadow-xs"
					>
						<button
							type="button"
							aria-label="Decrease portion"
							disabled={claimsLocked || myWeight <= 1}
							onClick={(e) => {
								e.stopPropagation();
								onWeight(Math.max(1, myWeight - 1));
							}}
							className="grid size-7 place-items-center rounded-full text-ink transition-colors duration-150 enabled:hover:bg-accent-soft enabled:hover:text-accent disabled:cursor-not-allowed disabled:opacity-35"
						>
							<Minus className="size-3.5" aria-hidden />
						</button>
						<span
							aria-live="polite"
							className="min-w-8 text-center font-money text-xs font-bold text-ink tabular-nums"
						>
							{myWeight}×
						</span>
						<button
							type="button"
							aria-label="Increase portion"
							disabled={claimsLocked}
							onClick={(e) => {
								e.stopPropagation();
								onWeight(myWeight + 1);
							}}
							className="grid size-7 place-items-center rounded-full text-ink transition-colors duration-150 enabled:hover:bg-accent-soft enabled:hover:text-accent disabled:cursor-not-allowed disabled:opacity-35"
						>
							<Plus className="size-3.5" aria-hidden />
						</button>
					</div>
				</div>
			) : null}
		</article>
	);
}
