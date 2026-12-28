import { Check, ChevronUp, X } from "lucide-react";
import { useId, useState } from "react";
import type { RoomSnapshot } from "../../../shared/schemas";
import { formatMoney } from "../lib/money";
import { Money } from "./Money";
import { primaryButton, secondaryButton } from "./ReceiptDesign";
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
			{share ? (
				<ReceiptSheet id={sheetId} open={open} label="Your total breakdown" onDismiss={() => setOpen(false)}>
					<div className="flex items-center justify-between gap-3">
						<h2 className="text-xl font-extrabold tracking-tight text-ink">Your breakdown</h2>
						<button
							type="button"
							aria-label="Close breakdown"
							className={`${secondaryButton} size-11 shrink-0 px-0`}
							onClick={() => setOpen(false)}
						>
							<X size={18} aria-hidden />
						</button>
					</div>
					<p className="mt-1 text-sm text-muted">Your dishes and share of the bill’s adjustments.</p>
							<div className="mt-4 space-y-3 rounded-xl border border-border bg-card p-4 text-sm text-muted">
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
								<div className="flex flex-wrap justify-between gap-x-2 border-t border-dashed border-control pt-3 text-base font-bold text-ink">
									<span>Total</span>
									<Money amount={total} currency={snapshot.currency} />
								</div>
							</div>
				</ReceiptSheet>
			) : null}

			<footer className="z-10 shrink-0 border-t border-border bg-surface px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] shadow-[0_-4px_18px_#101b1412]">
				<div className="flex flex-wrap items-center gap-2">
					<button
						type="button"
						className="flex min-h-11 min-w-[8rem] flex-1 items-center gap-2 rounded-lg px-2 text-left transition-colors duration-150 hover:bg-accent-soft"
						onClick={() => setOpen((v) => !v)}
						aria-expanded={open && Boolean(share)}
						aria-controls={share ? sheetId : undefined}
						aria-haspopup={share ? "dialog" : undefined}
					>
						<div className="min-w-0">
							<p className="text-sm font-semibold text-muted">
								Your total
							</p>
							<p aria-live="polite" aria-atomic="true">
								<Money
									key={total}
									amount={total}
									currency={snapshot.currency}
									className="animate-toast-in text-[clamp(1.125rem,5vw,1.5rem)] font-bold tracking-tight break-all text-ink"
								/>
							</p>
						</div>
						<ChevronUp
							aria-hidden
							className={`h-5 w-5 shrink-0 text-muted transition-transform duration-150 ${
								open ? "rotate-180" : ""
							}`}
						/>
					</button>

					<button
						type="button"
						onClick={() => onMarkPaid(!isPaid)}
						disabled={!isPaid && total <= 0}
						className={isPaid ? secondaryButton : `${primaryButton} w-auto`}
					>
						{isPaid ? <Check className="size-4 text-accent" aria-hidden /> : null}
						{isPaid ? "Undo paid" : "Mark paid"}
					</button>
				</div>
			</footer>
		</>
	);
}
