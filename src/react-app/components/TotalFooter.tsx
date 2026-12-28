import { Check, ChevronUp } from "lucide-react";
import { useEffect, useId, useState } from "react";
import type { RoomSnapshot } from "../../../shared/schemas";
import { formatMoney } from "../lib/money";
import { Money } from "./Money";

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

	useEffect(() => {
		if (!open) return;
		const onKey = (e: KeyboardEvent) => {
			if (e.key === "Escape") setOpen(false);
		};
		window.addEventListener("keydown", onKey);
		return () => window.removeEventListener("keydown", onKey);
	}, [open]);

	return (
		<>
			{open && share ? (
				<div className="fixed inset-0 z-30 flex justify-center" role="presentation">
					<div className="relative h-full w-full max-w-md">
						<button
							type="button"
							aria-label="Close breakdown"
							className="absolute inset-0 bg-ink/25 backdrop-blur-[2px] transition-opacity duration-150"
							onClick={() => setOpen(false)}
						/>
						<div
							id={sheetId}
							role="dialog"
							aria-modal="true"
							aria-label="Your total breakdown"
							className="animate-fade-up absolute inset-x-0 bottom-0 rounded-t-2xl border border-border bg-surface px-4 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))] shadow-[0_-12px_40px_rgb(0_0_0/0.18)]"
						>
							<div
								className="mx-auto mb-3 h-1 w-10 rounded-full bg-border"
								aria-hidden
							/>
							<p className="text-[11px] font-semibold tracking-wide text-muted uppercase">
								Your breakdown
							</p>
							<div className="mt-3 space-y-2.5 text-sm text-muted">
								<div className="flex justify-between">
									<span>Dishes</span>
									<Money
										amount={share.subtotal}
										currency={snapshot.currency}
										className="text-ink"
									/>
								</div>
								<div className="flex justify-between">
									<span>Tax</span>
									<Money
										amount={share.tax}
										currency={snapshot.currency}
										className="text-ink"
									/>
								</div>
								<div className="flex justify-between">
									<span>Service</span>
									<Money
										amount={share.serviceCharge}
										currency={snapshot.currency}
										className="text-ink"
									/>
								</div>
								<div className="flex justify-between">
									<span>Discount</span>
									<span className="font-money tabular-nums text-ink">
										−{formatMoney(share.discount, snapshot.currency)}
									</span>
								</div>
								<div className="flex justify-between border-t border-border pt-2.5 text-base font-semibold text-ink">
									<span>Total</span>
									<Money amount={total} currency={snapshot.currency} />
								</div>
							</div>
						</div>
					</div>
				</div>
			) : null}

			<footer className="shrink-0 border-t border-border bg-surface/95 px-3 pt-2.5 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur-md">
				<div className="flex items-center gap-3">
					<button
						type="button"
						className="flex min-h-11 min-w-0 flex-1 items-center gap-3 rounded-xl px-2 text-left transition-opacity duration-150"
						onClick={() => setOpen((v) => !v)}
						aria-expanded={open}
						aria-controls={share ? sheetId : undefined}
					>
						<div className="min-w-0">
							<p className="text-[11px] tracking-wide text-muted uppercase">
								Your total
							</p>
							<p>
								<Money
									amount={total}
									currency={snapshot.currency}
									className="text-2xl font-semibold tracking-tight text-ink"
								/>
							</p>
						</div>
						<ChevronUp
							className={`h-5 w-5 shrink-0 text-muted transition-transform duration-150 ${
								open ? "" : "rotate-180"
							}`}
						/>
					</button>

					<button
						type="button"
						onClick={() => onMarkPaid(!isPaid)}
						disabled={!isPaid && total <= 0}
						className="flex min-h-11 shrink-0 items-center gap-2 rounded-xl bg-accent px-4 text-sm font-semibold text-accent-fg shadow-sm transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-40"
					>
						{isPaid ? <Check className="h-4 w-4" /> : null}
						{isPaid ? "Paid" : "Mark paid"}
					</button>
				</div>
			</footer>
		</>
	);
}
