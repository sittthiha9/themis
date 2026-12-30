import { ArrowRight, Check, ChevronUp, QrCode, X } from "lucide-react";
import { useId, useState } from "react";
import type { RoomSnapshot } from "../../../shared/schemas";
import { Money } from "./Money";
import { PayHostPanel } from "./PayHostPanel";
import { primaryButton } from "./ReceiptDesign";
import { ReceiptSheet } from "./ReceiptSheet";

type Props = {
	snapshot: RoomSnapshot;
	participantId: string;
	onMarkPaid: (isPaid: boolean) => void;
};

type SheetTab = "pay" | "breakdown";

export function TotalFooter({
	snapshot,
	participantId,
	onMarkPaid,
}: Props) {
	const [open, setOpen] = useState(false);
	const [tab, setTab] = useState<SheetTab>("breakdown");
	const sheetId = useId();

	const me = snapshot.participants.find((p) => p.id === participantId);
	const share = snapshot.split.participants.find(
		(p) => p.participantId === participantId,
	);
	const total = share?.total ?? 0;
	const isPaid = me?.isPaid ?? false;
	const isHost = Boolean(me?.isHost || snapshot.hostParticipantId === participantId);
	const paymentMethods = snapshot.paymentMethods ?? [];
	const canPayHost = !isHost && paymentMethods.length > 0 && total > 0;
	const showPayTab = canPayHost;
	const activeTab: SheetTab = showPayTab ? tab : "breakdown";

	function openSheet(nextTab: SheetTab) {
		setTab(nextTab);
		setOpen(true);
	}

	return (
		<>
			<ReceiptSheet
				id={sheetId}
				open={open}
				label={activeTab === "pay" ? "Pay host" : "Your share breakdown"}
				onDismiss={() => setOpen(false)}
			>
				{/* Header */}
				<div className="flex items-center justify-between gap-3">
					<h2 className="font-display text-xl font-medium tracking-tight text-ink">
						{activeTab === "pay" ? "Pay host" : "Your share"}
					</h2>
					<button
						type="button"
						aria-label="Close"
						className="grid size-9 shrink-0 place-items-center rounded-full border border-border bg-field text-ink transition-colors duration-150 hover:border-accent hover:bg-accent-soft"
						onClick={() => setOpen(false)}
					>
						<X size={16} aria-hidden />
					</button>
				</div>

				{/* Tab switcher when guest has host payment methods */}
				{showPayTab ? (
					<div
						role="tablist"
						aria-label="Share options"
						className="mt-2 grid grid-cols-2 gap-1 rounded-xl border border-border/80 bg-field p-0.5"
					>
						<button
							type="button"
							role="tab"
							aria-selected={activeTab === "pay"}
							onClick={() => setTab("pay")}
							className={`inline-flex min-h-8 items-center justify-center gap-1.5 rounded-lg px-3 text-xs transition-[background-color,color,box-shadow] duration-150 ${
								activeTab === "pay"
									? "bg-surface font-semibold text-ink shadow-xs ring-1 ring-border/80"
									: "font-medium text-muted hover:text-ink"
							}`}
						>
							<QrCode className="size-3.5 text-accent" aria-hidden />
							Pay
						</button>
						<button
							type="button"
							role="tab"
							aria-selected={activeTab === "breakdown"}
							onClick={() => setTab("breakdown")}
							className={`inline-flex min-h-8 items-center justify-center rounded-lg px-3 text-xs transition-[background-color,color,box-shadow] duration-150 ${
								activeTab === "breakdown"
									? "bg-surface font-semibold text-ink shadow-xs ring-1 ring-border/80"
									: "font-medium text-muted hover:text-ink"
							}`}
						>
							Breakdown
						</button>
					</div>
				) : null}

				{/* Pay tab — compact + pinned bottom CTA so "I've paid" is always visible */}
				{activeTab === "pay" && canPayHost ? (
					<div className="mt-2">
						<PayHostPanel
							roomId={snapshot.roomId}
							currency={snapshot.currency}
							amountMinor={total}
							methods={paymentMethods}
						/>
						<div className="sticky bottom-0 -mx-4 mt-2.5 border-t border-border/80 bg-surface/95 px-4 pt-2.5 pb-1 backdrop-blur-sm">
							{isPaid ? (
								<button
									type="button"
									onClick={() => onMarkPaid(false)}
									className="inline-flex min-h-11 w-full items-center justify-center gap-1.5 rounded-xl border border-control bg-card px-4 text-sm font-semibold text-accent transition-colors duration-150 hover:bg-accent-soft"
								>
									<Check className="size-4" aria-hidden />
									Marked as paid · Undo
								</button>
							) : (
								<button
									type="button"
									onClick={() => {
										onMarkPaid(true);
										setOpen(false);
									}}
									className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-accent px-4 py-2 text-sm font-bold text-accent-fg shadow-[0_2px_0_var(--accent-hover)] transition-[background-color,transform,box-shadow] duration-150 hover:bg-accent-hover active:translate-y-px active:shadow-none"
								>
									<Check className="size-4" aria-hidden />
									I’ve paid{" "}
									<Money amount={total} currency={snapshot.currency} />
								</button>
							)}
						</div>
					</div>
				) : null}

				{/* Breakdown tab */}
				{activeTab === "breakdown" ? (
					share ? (
						<div className="mt-3 space-y-3">
							<p className="text-sm text-muted">
								Your dishes and your portion of tax, service, and discounts.
							</p>
							<div className="rounded-2xl border border-border bg-card p-4 text-sm text-muted">
								<div className="space-y-2.5">
									<div className="flex flex-wrap justify-between gap-x-2">
										<span>Dishes</span>
										<Money
											amount={share.subtotal}
											currency={snapshot.currency}
											className="text-ink"
										/>
									</div>
									<div className="flex flex-wrap justify-between gap-x-2">
										<span>Tax</span>
										<Money
											amount={share.tax}
											currency={snapshot.currency}
											className="text-ink"
										/>
									</div>
									<div className="flex flex-wrap justify-between gap-x-2">
										<span>Service</span>
										<Money
											amount={share.serviceCharge}
											currency={snapshot.currency}
											className="text-ink"
										/>
									</div>
									<div className="flex flex-wrap justify-between gap-x-2">
										<span>Discount</span>
										<span className="text-ink">
											−
											<Money
												amount={share.discount}
												currency={snapshot.currency}
											/>
										</span>
									</div>
								</div>
								<hr className="receipt-divider my-3.5" />
								<div className="flex flex-wrap justify-between gap-x-2 rounded-xl border border-accent/20 bg-accent-soft/80 px-3.5 py-3 text-base font-bold text-ink">
									<span>Total</span>
									<Money amount={total} currency={snapshot.currency} />
								</div>
							</div>

							{canPayHost && !isPaid ? (
								<button
									type="button"
									onClick={() => setTab("pay")}
									className={primaryButton}
								>
									<QrCode className="size-4" aria-hidden />
									Pay host
									<ArrowRight className="size-4" aria-hidden />
								</button>
							) : null}
						</div>
					) : (
						<div className="mt-3 rounded-xl border border-border bg-card p-4">
							<p className="font-semibold text-ink">No dishes claimed yet</p>
							<p className="mt-1 text-sm text-muted">
								Claim a dish from the check and your share will appear here.
							</p>
						</div>
					)
				) : null}
			</ReceiptSheet>

			{/* Sticky bottom bar */}
			<footer className="z-10 shrink-0 border-t border-border bg-surface px-3 pt-2 pb-[max(.5rem,env(safe-area-inset-bottom))] shadow-[0_-3px_12px_rgb(15_52_57/.08)] sm:px-4">
				<div className="flex items-center gap-2">
					<button
						type="button"
						className="flex min-h-11 min-w-0 flex-1 items-center justify-between gap-1 rounded-lg px-2 text-left transition-colors duration-150 hover:bg-accent-soft"
						onClick={() => openSheet("breakdown")}
						aria-expanded={open && activeTab === "breakdown"}
						aria-controls={sheetId}
						aria-haspopup="dialog"
					>
						<span className="flex min-w-0 flex-wrap items-baseline gap-x-2 gap-y-0">
							<span className="text-sm font-medium text-muted">
								<span className="sr-only">Your </span>Share
							</span>
							<span className="min-w-0" aria-live="polite" aria-atomic="true">
								<Money
									key={total}
									amount={total}
									currency={snapshot.currency}
									className="animate-toast-in text-base font-bold tracking-tight break-words text-ink sm:text-lg"
								/>
							</span>
						</span>
						<ChevronUp
							aria-hidden
							className={`size-4 shrink-0 text-accent transition-transform duration-150 ${
								open && activeTab === "breakdown" ? "rotate-180" : ""
							}`}
						/>
					</button>

					{isPaid ? (
						<button
							type="button"
							onClick={() => onMarkPaid(false)}
							className="inline-flex min-h-11 shrink-0 items-center justify-center gap-1.5 rounded-xl border border-control bg-card px-3.5 text-sm font-bold text-accent transition-colors duration-150 hover:bg-accent-soft"
						>
							<Check className="size-4 text-accent" aria-hidden />
							Undo paid
						</button>
					) : canPayHost ? (
						<button
							type="button"
							onClick={() => openSheet("pay")}
							aria-expanded={open && activeTab === "pay"}
							aria-controls={sheetId}
							aria-haspopup="dialog"
							className="inline-flex min-h-11 shrink-0 items-center justify-center gap-1.5 rounded-xl bg-accent px-4 text-sm font-bold text-accent-fg shadow-[0_2px_0_var(--accent-hover)] transition-[background-color,transform,box-shadow] duration-150 hover:bg-accent-hover active:translate-y-px active:shadow-none"
						>
							<QrCode className="size-4" aria-hidden />
							Pay now
						</button>
					) : (
						<button
							type="button"
							onClick={() => onMarkPaid(true)}
							disabled={total <= 0}
							className="inline-flex min-h-11 shrink-0 items-center justify-center gap-1.5 rounded-xl bg-accent px-4 text-sm font-bold text-accent-fg transition-colors duration-150 enabled:hover:bg-accent-hover disabled:cursor-not-allowed disabled:bg-field disabled:text-muted"
						>
							Mark paid
						</button>
					)}
				</div>
			</footer>
		</>
	);
}
