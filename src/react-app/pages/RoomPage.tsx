import { Link2, LoaderCircle } from "lucide-react";
import { useEffect, useState } from "react";
import { AppShell } from "../components/AppShell";
import { ItemRow } from "../components/ItemRow";
import { Money } from "../components/Money";
import { NameGate } from "../components/NameGate";
import { PresenceAvatars } from "../components/PresenceAvatars";
import { ReceiptTotals } from "../components/ReceiptTotals";
import { SharePanel } from "../components/SharePanel";
import { TotalFooter } from "../components/TotalFooter";
import { UnclaimedBanner } from "../components/UnclaimedBanner";
import {
	getOrCreateGuestId,
	loadPreferredName,
	loadRoomGuest,
} from "../lib/guest";
import { useRoomStore } from "../store/roomStore";

type Props = {
	roomId: string;
};

export function RoomPage({ roomId }: Props) {
	const [showShare, setShowShare] = useState(false);

	const status = useRoomStore((s) => s.status);
	const error = useRoomStore((s) => s.error);
	const toast = useRoomStore((s) => s.toast);
	const joined = useRoomStore((s) => s.joined);
	const participantId = useRoomStore((s) => s.participantId);
	const snapshot = useRoomStore((s) => s.snapshot);
	const connect = useRoomStore((s) => s.connect);
	const disconnect = useRoomStore((s) => s.disconnect);
	const join = useRoomStore((s) => s.join);
	const toggleClaim = useRoomStore((s) => s.toggleClaim);
	const setClaimWeight = useRoomStore((s) => s.setClaimWeight);
	const markPaid = useRoomStore((s) => s.markPaid);
	const clearToast = useRoomStore((s) => s.clearToast);

	const existingGuest = loadRoomGuest(roomId);
	const shareUrl = `${window.location.origin}/room/${roomId}`;

	useEffect(() => {
		connect(roomId);
		return () => disconnect();
	}, [roomId, connect, disconnect]);

	useEffect(() => {
		if (status !== "connected" || joined) return;
		const guest = loadRoomGuest(roomId);
		if (!guest) return;
		const current = useRoomStore.getState().guest;
		if (
			current?.participantId === guest.participantId &&
			current.name === guest.name
		) {
			return;
		}
		join(guest);
	}, [status, joined, roomId, join]);

	useEffect(() => {
		if (!toast) return;
		const id = window.setTimeout(() => clearToast(), 3200);
		return () => window.clearTimeout(id);
	}, [toast, clearToast]);

	if (status === "closed") {
		return (
			<AppShell className="items-center justify-center gap-3 px-6 text-center">
				<p className="text-base font-semibold text-ink">Room unavailable</p>
				<p className="text-sm text-muted">
					{error ?? "This room was not found or has expired."}
				</p>
			</AppShell>
		);
	}

	if (!joined || !participantId) {
		if (existingGuest && (status === "connecting" || status === "connected")) {
			return (
				<AppShell className="items-center justify-center gap-2 text-muted">
					<LoaderCircle className="h-5 w-5 animate-spin" />
					Rejoining the table…
				</AppShell>
			);
		}

		return (
			<NameGate
				initialName={existingGuest?.name || loadPreferredName()}
				onSubmit={(name) => {
					join({
						participantId: existingGuest?.participantId ?? getOrCreateGuestId(),
						name,
					});
				}}
			/>
		);
	}

	if (!snapshot) {
		return (
			<AppShell className="items-center justify-center gap-2 text-muted">
				<LoaderCircle className="h-5 w-5 animate-spin" />
				Loading bill…
			</AppShell>
		);
	}

	const unclaimedItems = snapshot.lineItems.filter((item) => item.claims.length === 0);
	const unclaimedAmount = unclaimedItems.reduce((sum, item) => sum + item.amount, 0);
	const subtotal = snapshot.lineItems.reduce((sum, item) => sum + item.amount, 0);
	const selfPaid =
		snapshot.participants.find((p) => p.id === participantId)?.isPaid ?? false;

	return (
		<div className="relative mx-auto flex h-dvh w-full max-w-md flex-col overflow-hidden">
			{toast ? (
				<div
					role="status"
					className="animate-toast-in absolute inset-x-4 top-3 z-40 rounded-xl border border-warn/30 bg-warn-soft px-3 py-2 text-sm text-warn-fg shadow-sm"
				>
					{toast}
				</div>
			) : null}

			<header className="animate-fade-up shrink-0 px-4 pt-5">
				<div className="flex items-start justify-between gap-3">
					<div>
						<p className="text-[11px] font-semibold tracking-[0.18em] text-muted uppercase">
							Themis
						</p>
						<h1 className="mt-1 text-2xl font-semibold tracking-tight text-ink">
							{snapshot.title ?? "Dinner"}
						</h1>
						<p className="mt-1 text-sm text-muted">
							Bill{" "}
							<Money
								amount={snapshot.split.billTotal}
								currency={snapshot.currency}
								className="font-medium text-ink"
							/>
							{status === "connected" ? " · live" : " · reconnecting"}
						</p>
					</div>
					<button
						type="button"
						onClick={() => setShowShare((v) => !v)}
						className="flex h-11 w-11 items-center justify-center rounded-xl border border-border bg-card text-ink transition-colors duration-150"
						aria-label="Share room"
					>
						<Link2 className="h-5 w-5" />
					</button>
				</div>

				{error ? (
					<p className="mt-3 text-sm text-warn-fg" role="alert">
						{error}
					</p>
				) : null}

				{selfPaid ? (
					<p className="mt-3 rounded-xl border border-accent/25 bg-accent-soft/50 px-3 py-2 text-sm text-ink">
						You’re marked paid — unmark to change claims.
					</p>
				) : null}
			</header>

			<div className="min-h-0 flex-1 overflow-y-auto px-4 pt-4 pb-4">
				{showShare ? (
					<div className="animate-fade-up mb-4">
						<SharePanel url={shareUrl} onClose={() => setShowShare(false)} />
					</div>
				) : null}

				<section>
					<p className="mb-3 text-[11px] font-semibold tracking-wide text-muted uppercase">
						At the table
					</p>
					<PresenceAvatars
						participants={snapshot.participants}
						onlineIds={snapshot.onlineParticipantIds}
						selfId={participantId}
					/>
				</section>

				<div className="mt-4">
					<UnclaimedBanner
						count={unclaimedItems.length}
						amount={unclaimedAmount}
						currency={snapshot.currency}
					/>
				</div>

				<section className="mt-4 space-y-2">
					<p className="text-[11px] font-semibold tracking-wide text-muted uppercase">
						Items · tap to claim
					</p>
					{snapshot.lineItems.map((item) => (
						<ItemRow
							key={item.id}
							item={item}
							participants={snapshot.participants}
							selfId={participantId}
							currency={snapshot.currency}
							claimsLocked={selfPaid}
							onToggle={() => toggleClaim(item.id)}
							onWeight={(weight) => setClaimWeight(item.id, weight)}
						/>
					))}
				</section>

				<section className="mt-4 rounded-2xl border border-border bg-card px-4 py-4">
					<p className="text-[11px] font-semibold tracking-wide text-muted uppercase">
						Receipt totals
					</p>
					<ReceiptTotals
						className="mt-3"
						subtotal={subtotal}
						tax={snapshot.tax}
						serviceCharge={snapshot.serviceCharge}
						discount={snapshot.discount}
						total={snapshot.split.billTotal}
						currency={snapshot.currency}
					/>
				</section>
			</div>

			<TotalFooter
				snapshot={snapshot}
				participantId={participantId}
				onMarkPaid={markPaid}
			/>
		</div>
	);
}
