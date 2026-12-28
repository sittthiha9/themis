import { AlertTriangle, CircleCheck } from "lucide-react";
import { centsToInput, parseMoneyInput } from "../lib/money";
import {
	draftComputedTotal,
	draftHasMismatch,
	type ReviewDraft,
	type ReviewLine,
} from "../lib/reviewDraft";
import { Money } from "./Money";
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
				<div className="flex items-start gap-3 rounded-xl border border-warn/30 bg-warn-soft px-4 py-3 text-warn-fg">
					<AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden />
					<div>
						<p className="text-sm font-semibold">
							{flagged === 1
								? "1 line needs a quick check"
								: `${flagged} lines need a quick check`}
						</p>
						<p className="text-sm opacity-90">
							Edit the value, or tap ✓ OK on the review pill when it looks right.
						</p>
					</div>
				</div>
			) : null}

			{mismatch ? (
				<div className="flex items-start gap-3 rounded-xl border border-warn/30 bg-warn-soft px-4 py-3 text-warn-fg">
					<AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden />
					<div>
						<p className="text-sm font-semibold">Math mismatch</p>
						<p className="text-sm opacity-90">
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

			<section className="overflow-hidden rounded-2xl border border-border bg-card">
				<div className="border-b border-border px-4 py-3">
					<label className="block">
						<span className="text-[11px] font-semibold tracking-wide text-muted uppercase">
							Bill title
						</span>
						<input
							value={draft.title}
							onChange={(e) => onChange({ ...draft, title: e.target.value })}
							className="mt-1 w-full border-0 bg-transparent text-lg font-semibold text-ink outline-none"
						/>
					</label>
				</div>

				<ul className="divide-y divide-border">
					{draft.lineItems.map((line) => (
						<li
							key={line.id}
							className={`px-3 py-2 transition-colors duration-150 ${
								line.needsReview ? "bg-warn-soft/60" : ""
							}`}
						>
							{line.needsReview ? (
								<div className="mb-2 flex items-center gap-2 px-1 pt-1">
									<AlertTriangle className="h-4 w-4 text-warn" aria-hidden />
									<span className="inline-flex items-center rounded-full border border-warn/40 bg-card px-2 py-0.5 text-[10px] font-semibold tracking-wide text-warn-fg uppercase">
										Check line
									</span>
									<button
										type="button"
										onClick={() =>
											onChange(
												updateLine(draft, line.id, { needsReview: false }),
											)
										}
										className="inline-flex items-center rounded-full border border-accent/40 bg-accent-soft px-2 py-0.5 text-[10px] font-semibold tracking-wide text-accent uppercase transition-colors duration-150"
										aria-label={`Mark ${line.name} as OK`}
									>
										✓ OK
									</button>
								</div>
							) : null}

							<div className="flex min-h-11 items-center gap-2">
								<input
									value={line.name}
									aria-label={`Item name${line.needsReview ? " (needs review)" : ""}`}
									onChange={(e) =>
										onChange(
											updateLine(draft, line.id, {
												name: e.target.value,
												needsReview: false,
											}),
										)
									}
									className="min-h-11 min-w-0 flex-1 rounded-lg border border-transparent bg-transparent px-2 text-sm font-medium text-ink outline-none transition-colors duration-150 focus:border-border focus:bg-canvas"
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
									className="font-money h-11 w-[5.75rem] rounded-lg border border-border bg-canvas px-2 text-right text-sm font-semibold tabular-nums text-ink outline-none ring-accent focus:ring-2"
								/>
							</div>
						</li>
					))}
				</ul>

				<div className="space-y-3 px-4 py-4">
					<div className="grid grid-cols-3 gap-2">
						<label className="block">
							<span className="text-[10px] font-semibold tracking-wide text-muted uppercase">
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
								className="font-money mt-1 h-11 w-full rounded-lg border border-border bg-canvas px-2 text-right text-sm tabular-nums outline-none ring-accent focus:ring-2"
							/>
						</label>
						<label className="block">
							<span className="text-[10px] font-semibold tracking-wide text-muted uppercase">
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
								className="font-money mt-1 h-11 w-full rounded-lg border border-border bg-canvas px-2 text-right text-sm tabular-nums outline-none ring-accent focus:ring-2"
							/>
						</label>
						<label className="block">
							<span className="text-[10px] font-semibold tracking-wide text-muted uppercase">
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
								className="font-money mt-1 h-11 w-full rounded-lg border border-border bg-canvas px-2 text-right text-sm tabular-nums outline-none ring-accent focus:ring-2"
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
			</section>

			{flagged === 0 && !mismatch ? (
				<p className="flex items-center gap-2 text-sm text-accent">
					<CircleCheck className="h-4 w-4" />
					Looks good — ready to open the room.
				</p>
			) : null}
		</div>
	);
}
