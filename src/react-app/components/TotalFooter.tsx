import { Check, ChevronUp, X } from "lucide-react";
import { useId, useState } from "react";
import type { RoomSnapshot } from "../../../shared/schemas";
import { formatMoney } from "../lib/money";
import { Money } from "./Money";
import { iconButton, secondaryButton } from "./ReceiptDesign";
import { ReceiptSheet } from "./ReceiptSheet";

type Props = {
	snapshot: RoomSnapshot;
	participantId: string;
	onMarkPaid: (isPaid: boolean) => void;
};

export function TotalFooter({ snapshot, participantId, onMarkPaid }: Props) {
	const [open, setOpen] = useState(false);
	const sheetId = useId();
	const me = snapshot.participants.find((p) => p.id === participantId);
	const share = snapshot.split.participants.find(
		(p) => p.participantId === participantId,
	);
	const total = share?.total ?? 0;
	const isPaid = me?.isPaid ?? false;

	return (
		<>
			<ReceiptSheet id={sheetId} open={open} label="Your total breakdown" onDismiss={() => setOpen(false)}>
					<div className="flex items-center justify-between gap-3">
						<h2 className="font-display text-2xl font-medium tracking-tight text-ink">Your share</h2>
						<button
							type="button"
							aria-label="Close breakdown"
							className={iconButton}
							onClick={() => setOpen(false)}
						>
							<X size={18} aria-hidden />
						</button>
					</div>
					{share ? (
						<>
							<p className="mt-1 text-sm text-muted">Your dishes and your portion of tax, service, and discounts.</p>
							<div className="mt-4 space-y-3 rounded-2xl border border-border bg-card p-4 text-sm text-muted">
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
									<span className="font-money tabular-nums text-ink">
										−{formatMoney(share.discount, snapshot.currency)}
									</span>
								</div>
								<div className="flex flex-wrap justify-between gap-x-2 rounded-lg bg-accent-soft p-3 text-base font-bold text-ink">
									<span>Total</span>
									<Money amount={total} currency={snapshot.currency} />
								</div>
							</div>
						</>
					) : (
						<div className="mt-3 rounded-xl border border-border bg-card p-4">
							<p className="font-semibold text-ink">No dishes claimed yet</p>
							<p className="mt-1 text-sm text-muted">Claim a dish from the check and your share will appear here.</p>
						</div>
					)}
			</ReceiptSheet>

			<footer className="z-10 shrink-0 border-t border-mast-border bg-mast px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
				<div className="flex flex-wrap items-center gap-2">
					<button
						type="button"
						className="flex min-h-11 min-w-[8rem] flex-1 items-center gap-2 rounded-md px-2 text-left transition-colors duration-150 hover:bg-mast-ink/10 focus-visible:outline-mast-ink"
						onClick={() => setOpen((v) => !v)}
						aria-expanded={open}
						aria-controls={sheetId}
						aria-haspopup="dialog"
					>
						<div className="min-w-0">
							<p className="text-sm font-semibold text-mast-muted">
								Your share
							</p>
							<p aria-live="polite" aria-atomic="true">
								<Money
									key={total}
									amount={total}
									currency={snapshot.currency}
									className="animate-toast-in text-[clamp(1.125rem,5vw,1.5rem)] font-bold tracking-tight break-words text-mast-ink"
								/>
							</p>
						</div>
						<ChevronUp
							aria-hidden
							className={`ml-auto size-5 shrink-0 text-mast-muted transition-transform duration-150 ${
								open ? "rotate-180" : ""
							}`}
						/>
					</button>

					<button
						type="button"
						onClick={() => onMarkPaid(!isPaid)}
						disabled={!isPaid && total <= 0}
						className={isPaid ? `${secondaryButton} focus-visible:outline-mast-ink` : "inline-flex min-h-12 items-center justify-center rounded-xl bg-mast-button px-4 py-2 text-sm font-bold text-mast-button-ink transition-colors duration-150 enabled:hover:bg-mast-button-hover focus-visible:outline-mast-ink disabled:cursor-not-allowed disabled:opacity-55"}
					>
						{isPaid ? <Check className="size-4 text-accent" aria-hidden /> : null}
						{isPaid ? "Undo paid" : "Mark paid"}
					</button>
				</div>
			</footer>
		</>
	);
}
