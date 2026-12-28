import { AlertTriangle, CircleCheck, PencilLine, ReceiptText } from "lucide-react";
import { centsToInput, parseMoneyInput } from "../lib/money";
import {
	draftComputedTotal,
	draftHasMismatch,
	type ReviewDraft,
	type ReviewLine,
} from "../lib/reviewDraft";
import { Money } from "./Money";
import { DecoratedInput, ReceiptEdge, receiptField, secondaryButton, textField } from "./ReceiptDesign";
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
			{flagged > 0 ? (
				<div className="flex items-start gap-3 rounded-xl border border-warn/55 bg-warn-soft p-3 text-warn-fg">
					<span className="grid size-8 shrink-0 place-items-center rounded-lg bg-card"><AlertTriangle size={17} aria-hidden /></span>
					<div>
						<p className="text-sm font-semibold">
							{flagged === 1
								? "1 line needs a quick check"
								: `${flagged} lines need a quick check`}
						</p>
						<p className="mt-1 text-sm">
							Edit the item, or tap ✓ OK to confirm it as written.
						</p>
					</div>
				</div>
			) : null}

			{mismatch ? (
				<div role="alert" className="flex items-start gap-3 rounded-xl border border-l-4 border-warn bg-warn-soft p-4 text-warn-fg">
					<AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden />
					<div>
						<p className="text-base font-bold">Receipt totals don’t match</p>
						<p className="mt-1 text-sm">
							Computed total{" "}
							<Money amount={total} currency={draft.currency} className="font-semibold" />{" "}
							doesn’t match the printed{" "}
							<Money
								amount={draft.printedTotal ?? 0}
								currency={draft.currency}
								className="font-semibold"
							/>
							.
						</p>
					</div>
				</div>
			) : null}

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
							{line.needsReview ? (
								<div className="mb-2 flex flex-wrap items-center justify-between gap-2">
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

							<div className="flex min-h-11 items-center gap-2">
								<span aria-hidden className="font-money hidden w-5 shrink-0 text-sm text-muted min-[380px]:inline">{String(index + 1).padStart(2, "0")}</span>
								<input
									value={line.name}
									aria-label={`Item ${index + 1} name${line.needsReview ? " (needs review)" : ""}`}
									onChange={(e) =>
										onChange(
											updateLine(draft, line.id, {
												name: e.target.value,
												needsReview: false,
											}),
										)
									}
									className={`${receiptField} flex-1 font-medium`}
								/>
								<input
									inputMode="decimal"
									defaultValue={centsToInput(line.amount)}
									aria-label={`${line.name} amount`}
									key={`${line.id}-${line.amount}`}
									onBlur={(e) => {
										const parsed = parseMoneyInput(e.target.value);
										if (parsed == null) {
											e.target.value = centsToInput(line.amount);
											return;
										}
										if (parsed === line.amount) return;
										onChange(
											updateLine(draft, line.id, {
												amount: parsed,
												needsReview: false,
											}),
										);
									}}
									className={`${receiptField} font-money w-24 shrink-0 bg-field text-right font-semibold`}
								/>
							</div>
						</li>
					))}
				</ul>

				<div className="space-y-4 border-t border-dashed border-control p-4">
					<h3 className="font-display text-xl font-medium text-ink">Adjustments</h3>
					<div className="grid grid-cols-3 gap-2">
						<label className="block">
							<span className="text-sm font-semibold text-muted">
								Tax
							</span>
							<input
								inputMode="decimal"
								defaultValue={centsToInput(draft.tax)}
								key={`tax-${draft.tax}`}
								onBlur={(e) => {
									const parsed = parseMoneyInput(e.target.value);
									if (parsed == null) {
										e.target.value = centsToInput(draft.tax);
										return;
									}
									onChange({ ...draft, tax: parsed });
								}}
								className={`${textField} font-money mt-1 px-2 text-right`}
							/>
						</label>
						<label className="block">
							<span className="text-sm font-semibold text-muted">
								Service
							</span>
							<input
								inputMode="decimal"
								defaultValue={centsToInput(draft.serviceCharge)}
								key={`svc-${draft.serviceCharge}`}
								onBlur={(e) => {
									const parsed = parseMoneyInput(e.target.value);
									if (parsed == null) {
										e.target.value = centsToInput(draft.serviceCharge);
										return;
									}
									onChange({ ...draft, serviceCharge: parsed });
								}}
								className={`${textField} font-money mt-1 px-2 text-right`}
							/>
						</label>
						<label className="block">
							<span className="text-sm font-semibold text-muted">
								Discount
							</span>
							<input
								inputMode="decimal"
								defaultValue={centsToInput(draft.discount)}
								key={`disc-${draft.discount}`}
								onBlur={(e) => {
									const parsed = parseMoneyInput(e.target.value);
									if (parsed == null) {
										e.target.value = centsToInput(draft.discount);
										return;
									}
									onChange({ ...draft, discount: parsed });
								}}
								className={`${textField} font-money mt-1 px-2 text-right`}
							/>
						</label>
					</div>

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

			{flagged === 0 && !mismatch ? (
				<p className="flex items-center gap-2 rounded-xl bg-accent-soft px-4 py-3 text-sm font-semibold text-accent">
					<CircleCheck className="size-4 shrink-0" aria-hidden />
					Looks good — ready to open the room.
				</p>
			) : null}
		</div>
	);
}
