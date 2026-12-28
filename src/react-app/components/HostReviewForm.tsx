import { AlertTriangle, CircleCheck, PencilLine, ReceiptText } from "lucide-react";
import { AmountField } from "./AmountField";
import {
	draftComputedTotal,
	draftHasMismatch,
	type ReviewDraft,
	type ReviewLine,
} from "../lib/reviewDraft";
import { Money } from "./Money";
import { DecoratedInput, nonBlankPattern, ReceiptEdge, receiptField, secondaryButton } from "./ReceiptDesign";
import { ReceiptTotals } from "./ReceiptTotals";

type Props = {
	draft: ReviewDraft;
	onChange: (next: ReviewDraft) => void;
};

function updateLine(
	draft: ReviewDraft,
	id: string,
	patch: Partial<ReviewLine>,
): ReviewDraft {
	return {
		...draft,
		lineItems: draft.lineItems.map((line) =>
			line.id === id ? { ...line, ...patch } : line,
		),
	};
}

export function HostReviewForm({ draft, onChange }: Props) {
	const subtotal = draft.lineItems.reduce((sum, item) => sum + item.amount, 0);
	const total = draftComputedTotal(draft);
	const mismatch = draftHasMismatch(draft);
	const flagged = draft.lineItems.filter((l) => l.needsReview).length;

	return (
		<div className="space-y-4">
			<section className="relative border-x border-t border-border bg-card" aria-label="Editable receipt">
				<div className="border-b border-dashed border-control px-4 py-5">
					<h2 className="mb-3 flex items-center justify-center gap-2 font-display text-2xl font-medium tracking-tight text-ink"><ReceiptText size={19} className="text-accent" aria-hidden /> Bill details</h2>
					<label className="block">
						<span className="mb-2 block text-sm font-bold text-ink">
							Bill title
						</span>
						<DecoratedInput
							icon={PencilLine}
							value={draft.title}
							maxLength={200}
							onChange={(e) => onChange({ ...draft, title: e.target.value })}
							placeholder="Name this check"
						/>
					</label>
				</div>

				<div aria-hidden className="flex flex-wrap justify-between gap-x-2 gap-y-1 border-b border-border bg-field px-4 py-2 text-sm font-bold text-muted">
					<span className="inline-flex items-center gap-2"><PencilLine size={15} /> Edit items</span><span>Price ({draft.currency})</span>
				</div>
				<ul className="divide-y divide-border">
					{draft.lineItems.map((line, index) => (
						<li
							key={line.id}
							className={`px-4 py-2 transition-colors duration-150 ${
								line.needsReview ? "bg-warn-soft" : ""
							}`}
						>
							<div className="grid grid-cols-[minmax(0,1fr)_minmax(5rem,30%)] items-start gap-2">
								<input
									type="text"
									value={line.name}
									required
									pattern={nonBlankPattern}
									maxLength={200}
									aria-label={`Item ${index + 1} name`}
									onChange={(e) => onChange(updateLine(draft, line.id, { name: e.target.value, needsReview: false }))}
									className={`${receiptField} font-medium`}
								/>
								<AmountField
									label={`Price for item ${index + 1}${line.name ? `, ${line.name}` : ""}`}
									amount={line.amount}
									onAmountChange={(amount) => onChange(updateLine(draft, line.id, { amount, needsReview: false }))}
								/>
							</div>
							{line.needsReview ? (
								<div className="mt-2 flex flex-wrap items-center justify-between gap-2">
									<span className="inline-flex items-center gap-1.5 rounded-full border border-warn/55 bg-card px-2 py-1 text-xs font-bold tracking-wide text-warn-fg uppercase">
										<AlertTriangle className="size-3.5" aria-hidden />
										Check line
									</span>
									<button
										type="button"
										onClick={() =>
											onChange(
												updateLine(draft, line.id, { needsReview: false }),
											)
										}
										className={`${secondaryButton} min-w-14 text-accent`}
										aria-label={`Mark ${line.name} as OK`}
									>
										✓ OK
									</button>
								</div>
							) : null}

						</li>
					))}
				</ul>

				<div className="space-y-4 border-t border-dashed border-control p-4">
					<h3 className="font-display text-xl font-medium text-ink">Adjustments</h3>
					<div className="grid grid-cols-3 gap-2">
						{([["Tax", "tax"], ["Service", "serviceCharge"], ["Discount", "discount"]] as const).map(([label, key]) => (
							<AmountField
								key={key}
								label={label}
								visibleLabel={label}
								amount={draft[key]}
								onAmountChange={(amount) => onChange({ ...draft, [key]: amount })}
								optional
							/>
						))}
					</div>

					{mismatch && <div className="flex items-start gap-3 rounded-lg border border-l-4 border-warn bg-warn-soft p-3 text-warn-fg">
						<AlertTriangle className="mt-0.5 size-5 shrink-0" aria-hidden />
						<div>
							<p className="text-base font-bold">Receipt totals don’t match</p>
							<p className="mt-1 text-sm">Calculated: <Money amount={total} currency={draft.currency} />. Printed: <Money amount={draft.printedTotal ?? 0} currency={draft.currency} />.</p>
						</div>
					</div>}
					<ReceiptTotals
						subtotal={subtotal}
						tax={draft.tax}
						serviceCharge={draft.serviceCharge}
						discount={draft.discount}
						total={total}
						currency={draft.currency}
					/>
				</div>
				<ReceiptEdge className="absolute top-full left-0 text-card" />
			</section>

			{flagged > 0 && <p className="flex items-start gap-2 rounded-xl border border-warn/55 bg-warn-soft px-4 py-3 text-sm text-warn-fg">
				<AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />
				{flagged} {flagged === 1 ? "line needs" : "lines need"} a quick check. Edit the item or tap ✓ OK.
			</p>}
			{flagged === 0 && !mismatch ? (
				<p className="flex items-center gap-2 rounded-xl bg-accent-soft px-4 py-3 text-sm font-semibold text-accent">
					<CircleCheck className="size-4 shrink-0" aria-hidden />
					Looks good — ready to open the room.
				</p>
			) : null}
		</div>
	);
}
