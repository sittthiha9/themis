import { Check, ChevronUp, X } from "lucide-react";
import { useId, useState } from "react";
import type { RoomSnapshot } from "../../../shared/schemas";
import { formatMoney } from "../lib/money";
import { Money } from "./Money";
import { iconButton } from "./ReceiptDesign";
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

			<footer className="z-10 shrink-0 border-t border-border bg-surface px-3 pt-1 pb-[max(.25rem,env(safe-area-inset-bottom))] shadow-[0_-3px_12px_rgb(48_35_33/.06)] sm:px-4">
				<div className="flex items-center gap-2">
					<button
						type="button"
						className="flex min-h-11 min-w-0 flex-1 items-center justify-between gap-1 rounded-lg px-2 text-left transition-colors duration-150 hover:bg-accent-soft"
						onClick={() => setOpen((v) => !v)}
						aria-expanded={open}
						aria-controls={sheetId}
						aria-haspopup="dialog"
					>
						<span className="flex min-w-0 flex-wrap items-baseline gap-x-2 gap-y-0">
							<span className="text-sm font-medium text-muted"><span className="sr-only">Your </span>Share</span>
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
								open ? "rotate-180" : ""
							}`}
						/>
					</button>

					<button
						type="button"
						onClick={() => onMarkPaid(!isPaid)}
						disabled={!isPaid && total <= 0}
						className={`inline-flex min-h-11 shrink-0 items-center justify-center gap-1.5 rounded-lg px-3 text-sm font-bold transition-colors duration-150 ${isPaid ? "border border-control bg-card text-accent hover:bg-accent-soft" : "bg-accent text-accent-fg enabled:hover:bg-accent-hover disabled:cursor-not-allowed disabled:bg-field disabled:text-muted"}`}
					>
						{isPaid ? <Check className="size-4 text-accent" aria-hidden /> : null}
						{isPaid ? "Undo paid" : "Mark paid"}
					</button>
				</div>
			</footer>
		</>
	);
}
