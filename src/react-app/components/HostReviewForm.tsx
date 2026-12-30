import {
	AlertTriangle,
	Check,
	CheckCheck,
	CircleCheck,
	PencilLine,
	Plus,
	ReceiptText,
	Trash2,
	Undo2,
	X,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { SupportedCurrencyCode } from "../../../shared/currency";
import {
	draftComputedTotal,
	draftHasMismatch,
	setDraftCurrency,
	type ReviewDraft,
	type ReviewLine,
} from "../lib/reviewDraft";
import { AmountField } from "./AmountField";
import { CurrencyPicker } from "./CurrencyPicker";
import { Money } from "./Money";
import { PaymentMethodsEditor } from "./PaymentMethodsEditor";
import { nonBlankPattern, ReceiptEdge } from "./ReceiptDesign";

type Props = {
	draft: ReviewDraft;
	onChange: (next: ReviewDraft) => void;
};

type RemovedLine = {
	line: ReviewLine;
	index: number;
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
	const [removed, setRemoved] = useState<RemovedLine | null>(null);
	const pendingFocusId = useRef<string | null>(null);
	const nameRefs = useRef<Map<string, HTMLInputElement>>(new Map());

	useEffect(() => {
		const id = pendingFocusId.current;
		if (!id) return;
		const input = nameRefs.current.get(id);
		if (!input) return;
		pendingFocusId.current = null;
		input.focus();
		input.scrollIntoView({ block: "nearest", behavior: "smooth" });
	}, [draft.lineItems]);

	const subtotal = draft.lineItems.reduce((sum, item) => sum + item.amount, 0);
	const total = draftComputedTotal(draft);
	const mismatch = draftHasMismatch(draft);
	const flagged = draft.lineItems.filter((l) => l.needsReview).length;
	const itemCount = draft.lineItems.length;
	const diff = draft.printedTotal != null ? total - draft.printedTotal : 0;

	function confirmAll() {
		onChange({
			...draft,
			lineItems: draft.lineItems.map((line) =>
				line.needsReview ? { ...line, needsReview: false } : line,
			),
		});
	}

	function addLine() {
		const id = crypto.randomUUID();
		setRemoved(null);
		pendingFocusId.current = id;
		onChange({
			...draft,
			lineItems: [
				...draft.lineItems,
				{ id, name: "", amount: 0, needsReview: false },
			],
		});
	}

	function removeLine(id: string) {
		if (draft.lineItems.length <= 1) return;
		const index = draft.lineItems.findIndex((line) => line.id === id);
		if (index < 0) return;
		const line = draft.lineItems[index]!;
		setRemoved({ line, index });
		onChange({
			...draft,
			lineItems: draft.lineItems.filter((item) => item.id !== id),
		});
	}

	function undoRemove() {
		if (!removed) return;
		const nextItems = [...draft.lineItems];
		const insertAt = Math.min(removed.index, nextItems.length);
		nextItems.splice(insertAt, 0, removed.line);
		onChange({ ...draft, lineItems: nextItems });
		setRemoved(null);
	}

	return (
		<section
			className="relative mb-6 rounded-t-2xl border-x border-t border-border/80 bg-card shadow-[0_12px_32px_-16px_rgb(9_24_27/.32)]"
			aria-label="Editable receipt"
		>
			<div className="border-b border-dashed border-control/60 px-4 pt-4 pb-3.5 sm:px-5">
				<div className="flex items-center justify-between gap-2">
					<span className="inline-flex items-center gap-1.5 text-xs font-semibold tracking-[0.08em] text-muted uppercase">
						<ReceiptText size={14} className="text-accent" aria-hidden />
						Bill details
					</span>
					<CurrencyPicker
						value={draft.currency}
						onChange={(code: SupportedCurrencyCode) =>
							onChange(setDraftCurrency(draft, code))
						}
					/>
				</div>

				<label className="group -mx-1 mt-2 flex items-center gap-2 rounded-lg border-b border-transparent px-1 py-0.5 transition-colors duration-150 hover:border-border focus-within:border-accent">
					<span className="sr-only">Bill title</span>
					<input
						type="text"
						value={draft.title}
						maxLength={200}
						onChange={(e) => onChange({ ...draft, title: e.target.value })}
						placeholder="Name this check"
						className="w-full min-w-0 bg-transparent font-display text-[1.65rem] leading-tight font-medium tracking-[-0.03em] text-ink placeholder:text-muted/70 focus:outline-none"
					/>
					<PencilLine
						size={16}
						aria-hidden
						className="shrink-0 text-muted/65 transition-colors duration-150 group-hover:text-accent group-focus-within:text-accent"
					/>
				</label>
			</div>

			<div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/75 bg-field/65 px-4 py-2 sm:px-5">
				<div className="inline-flex items-center gap-2">
					<span className="text-xs font-semibold tracking-[0.06em] text-muted uppercase">
						Items
					</span>
					<span className="rounded-full bg-card px-2 py-0.5 font-money text-xs font-semibold text-ink ring-1 ring-border/70">
						{itemCount}
					</span>
				</div>

				{flagged > 0 ? (
					<div className="flex items-center gap-1.5">
						<span className="inline-flex items-center gap-1 rounded-full bg-warn-soft px-2.5 py-0.5 text-xs font-semibold text-warn-fg">
							<AlertTriangle className="size-3" aria-hidden />
							{flagged} to check
						</span>
						{flagged > 1 ? (
							<button
								type="button"
								onClick={confirmAll}
								className="inline-flex min-h-7 items-center gap-1 rounded-full border border-border bg-card px-2.5 text-xs font-semibold text-accent transition-colors duration-150 hover:border-accent hover:bg-accent-soft"
							>
								<CheckCheck className="size-3.5" aria-hidden />
								Mark all OK
							</button>
						) : null}
					</div>
				) : mismatch ? (
					<span className="inline-flex items-center gap-1 rounded-full bg-warn-soft px-2.5 py-0.5 text-xs font-semibold text-warn-fg">
						<AlertTriangle className="size-3" aria-hidden />
						Check total
					</span>
				) : (
					<span className="inline-flex items-center gap-1 rounded-full bg-accent-soft px-2.5 py-0.5 text-xs font-semibold text-accent">
						<CircleCheck className="size-3" aria-hidden />
						All checked
					</span>
				)}
			</div>

			<ul>
				{draft.lineItems.map((line, index) => (
					<li
						key={line.id}
						className="border-b border-dashed border-border/75 px-3 py-2 transition-colors duration-150 last:border-b-0 sm:px-4"
					>
						<div className="grid grid-cols-[minmax(0,1fr)_5.75rem_auto] items-center gap-1.5 sm:grid-cols-[minmax(0,1fr)_6.75rem_auto] sm:gap-2">
							<div className="relative flex min-w-0 items-center">
								{line.needsReview ? (
									<span
										title="Double-check name and price"
										className="pointer-events-none absolute left-2 size-2 shrink-0 rounded-full bg-warn ring-2 ring-warn/25"
									>
										<span className="sr-only">Needs review</span>
									</span>
								) : null}
								<input
									ref={(node) => {
										if (node) nameRefs.current.set(line.id, node);
										else nameRefs.current.delete(line.id);
									}}
									type="text"
									value={line.name}
									required
									pattern={nonBlankPattern}
									maxLength={200}
									placeholder="Item name"
									aria-label={`Item ${index + 1} name${line.needsReview ? " (needs review)" : ""}`}
									onChange={(e) =>
										onChange(
											updateLine(draft, line.id, {
												name: e.target.value,
												needsReview: false,
											}),
										)
									}
									className={`min-h-10 w-full min-w-0 scroll-mb-28 rounded-lg border border-transparent bg-transparent py-1.5 pr-2 text-[15px] font-medium text-ink transition-[background-color,border-color] duration-150 placeholder:font-normal placeholder:text-muted/75 hover:border-border/75 hover:bg-field/60 focus:border-accent focus:bg-field focus:outline-none invalid:border-warn/60 invalid:bg-warn-soft/30 ${
										line.needsReview ? "pl-6" : "pl-2"
									}`}
								/>
							</div>

							<AmountField
								key={`${line.id}-${draft.currency}`}
								label={`Price for item ${index + 1}${line.name ? `, ${line.name}` : ""}`}
								amount={line.amount}
								currency={draft.currency}
								onAmountChange={(amount) =>
									onChange(
										updateLine(draft, line.id, {
											amount,
											needsReview: false,
										}),
									)
								}
							/>

							<div className="flex shrink-0 items-center gap-0.5">
								{line.needsReview ? (
									<button
										type="button"
										onClick={() =>
											onChange(updateLine(draft, line.id, { needsReview: false }))
										}
										aria-label={`Confirm ${line.name || `item ${index + 1}`}`}
										title="Mark OK"
										className="grid size-8 shrink-0 place-items-center rounded-lg bg-accent-soft text-accent transition-colors duration-150 hover:bg-accent hover:text-accent-fg"
									>
										<Check className="size-4" aria-hidden />
									</button>
								) : null}
								<button
									type="button"
									onClick={() => removeLine(line.id)}
									disabled={draft.lineItems.length <= 1}
									aria-label={
										draft.lineItems.length <= 1
											? "Keep at least one item"
											: `Remove ${line.name || `item ${index + 1}`}`
									}
									title={
										draft.lineItems.length <= 1
											? "Keep at least one item"
											: "Remove item"
									}
									className="grid size-8 shrink-0 place-items-center rounded-lg text-muted/60 transition-colors duration-150 enabled:hover:bg-warn-soft/75 enabled:hover:text-warn-fg disabled:cursor-not-allowed disabled:opacity-30"
								>
									<Trash2 className="size-4" aria-hidden />
								</button>
							</div>
						</div>
					</li>
				))}
			</ul>

			<div className="border-t border-dashed border-border/80 px-3 py-2 sm:px-4">
				{removed ? (
					<div
						role="status"
						className="mb-2 flex items-center justify-between gap-2 rounded-lg border border-border bg-field px-3 py-2 text-xs text-muted"
					>
						<span className="min-w-0 truncate">
							Removed{" "}
							<span className="font-semibold text-ink">
								{removed.line.name || "item"}
							</span>
						</span>
						<div className="flex shrink-0 items-center gap-1">
							<button
								type="button"
								onClick={undoRemove}
								className="inline-flex min-h-7 items-center gap-1 rounded-md px-2 font-bold text-accent transition-colors duration-150 hover:bg-accent-soft"
							>
								<Undo2 className="size-3.5" aria-hidden />
								Undo
							</button>
							<button
								type="button"
								aria-label="Dismiss undo"
								onClick={() => setRemoved(null)}
								className="grid size-7 place-items-center rounded-md text-muted transition-colors duration-150 hover:bg-card hover:text-ink"
							>
								<X className="size-3.5" aria-hidden />
							</button>
						</div>
					</div>
				) : null}

				<button
					type="button"
					onClick={addLine}
					className="flex min-h-10 w-full items-center gap-2 rounded-lg px-2 text-sm font-semibold text-accent transition-colors duration-150 hover:bg-accent-soft/70"
				>
					<span className="grid size-6 place-items-center rounded-md bg-accent-soft text-accent">
						<Plus className="size-4" aria-hidden />
					</span>
					Add item
				</button>
			</div>

			<div className="border-t border-dashed border-control/60 px-4 pt-4 pb-5 sm:px-5">
				<PaymentMethodsEditor
					methods={draft.paymentMethods}
					onChange={(paymentMethods) => onChange({ ...draft, paymentMethods })}
				/>

				<hr className="receipt-divider my-4" />

				<div className="flex items-center justify-between gap-3 py-0.5 text-sm">
					<span className="font-medium text-muted">
						Subtotal{" "}
						<span className="text-xs font-normal text-muted/80">
							· {itemCount} {itemCount === 1 ? "item" : "items"}
						</span>
					</span>
					<Money
						amount={subtotal}
						currency={draft.currency}
						className="w-[6.25rem] shrink-0 text-right text-[15px] font-medium text-ink sm:w-[6.75rem]"
					/>
				</div>

				<div className="mt-3 space-y-2.5">
					{(
						[
							["Tax", "tax", undefined],
							["Service", "serviceCharge", undefined],
							["Discount", "discount", "−"],
						] as const
					).map(([label, key, sign]) => (
						<div
							key={key}
							className="flex items-center justify-between gap-3 text-sm"
						>
							<span className="text-muted">{label}</span>
							<AmountField
								key={`${key}-${draft.currency}`}
								label={label}
								amount={draft[key]}
								currency={draft.currency}
								sign={sign}
								optional
								className="w-[6.25rem] shrink-0 sm:w-[6.75rem]"
								onAmountChange={(amount) =>
									onChange({ ...draft, [key]: amount })
								}
							/>
						</div>
					))}
				</div>

				<hr className="receipt-divider my-4" />

				<div
					role="status"
					className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border px-3.5 py-3 transition-colors duration-150 ${
						mismatch
							? "border-warn/55 bg-warn-soft/55"
							: "border-accent/25 bg-accent-soft/80"
					}`}
				>
					<div className="min-w-0">
						<span className="block font-display text-lg leading-tight font-medium text-ink">
							Total
						</span>
						{mismatch ? (
							<span className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-warn-fg">
								<AlertTriangle className="size-3.5 shrink-0" aria-hidden />
								{diff > 0 ? "+" : "−"}
								<Money amount={Math.abs(diff)} currency={draft.currency} /> vs
								printed{" "}
								<Money
									amount={draft.printedTotal ?? 0}
									currency={draft.currency}
								/>
							</span>
						) : draft.printedTotal != null ? (
							<span className="mt-1 inline-flex items-center gap-1 text-xs font-medium text-accent">
								<CircleCheck className="size-3.5 shrink-0" aria-hidden />
								Matches printed total
							</span>
						) : null}
					</div>
					<Money
						amount={total}
						currency={draft.currency}
						className="ml-auto text-xl font-bold tracking-tight text-ink"
					/>
				</div>
			</div>

			<ReceiptEdge className="absolute top-full left-0 text-card" />
		</section>
	);
}
