import { Link2, LoaderCircle, ReceiptText } from "lucide-react";
import { useEffect, useId, useState } from "react";
import { AppShell } from "../components/AppShell";
import { ItemRow } from "../components/ItemRow";
import { Money } from "../components/Money";
import { NameGate } from "../components/NameGate";
import { PresenceAvatars } from "../components/PresenceAvatars";
import { secondaryButton, Wordmark } from "../components/ReceiptDesign";
import { ReceiptSheet } from "../components/ReceiptSheet";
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
	const inviteSheetId = useId();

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
			<AppShell className="justify-center py-8">
				<section className="border-y-2 border-control bg-card p-6">
					<Wordmark />
					<h1 className="mt-6 font-display text-3xl font-medium tracking-tight text-ink">Room unavailable</h1>
					<p className="mt-2 text-sm text-muted" role="alert">{error ?? "This room was not found or has expired."}</p>
				</section>
			</AppShell>
		);
	}

	if (!joined || !participantId) {
		if (existingGuest && (status === "connecting" || status === "connected")) {
			return (
				<AppShell className="justify-center py-8">
					<div role="status" className="flex items-center gap-3 border-y border-control bg-card p-4 font-display text-lg font-medium text-ink">
						<LoaderCircle className="size-5 animate-spin text-accent" aria-hidden /> Rejoining the table…
					</div>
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
			<AppShell className="justify-center py-8">
				<div role="status" className="flex items-center gap-3 border-y border-control bg-card p-4 font-display text-lg font-medium text-ink">
					<LoaderCircle className="size-5 animate-spin text-accent" aria-hidden /> Loading bill…
				</div>
			</AppShell>
		);
	}

	const unclaimedItems = snapshot.lineItems.filter((item) => item.claims.length === 0);
	const unclaimedAmount = unclaimedItems.reduce((sum, item) => sum + item.amount, 0);
	const subtotal = snapshot.lineItems.reduce((sum, item) => sum + item.amount, 0);
	const selfPaid =
		snapshot.participants.find((p) => p.id === participantId)?.isPaid ?? false;

	return (
		<main className="relative mx-auto flex h-dvh w-full max-w-md flex-col overflow-hidden bg-canvas sm:border-x sm:border-border">
			{toast ? (
				<div
					role="status"
					className="animate-toast-in pointer-events-none absolute inset-x-4 top-3 z-40 rounded-xl border border-warn/55 bg-warn-soft px-4 py-3 text-sm font-semibold text-warn-fg shadow-md"
				>
					{toast}
				</div>
			) : null}

			<header className="shrink-0 border-b border-control bg-card px-4 pt-[max(.5rem,env(safe-area-inset-top))] pb-3">
				<div className="flex items-center justify-between gap-2">
					<Wordmark />
					<button
						type="button"
						onClick={() => setShowShare((v) => !v)}
						className={`${secondaryButton} shrink-0 border-transparent px-2`}
						aria-label="Share room"
						aria-haspopup="dialog"
						aria-controls={inviteSheetId}
						aria-expanded={showShare}
					>
						<Link2 className="size-4 text-accent" aria-hidden /> Invite
					</button>
				</div>
				<div className="mt-2 flex flex-wrap items-end justify-between gap-x-3 gap-y-2 border-t border-dashed border-border pt-3">
					<div className="min-w-0 flex-[1_1_10rem]">
						<span role="status" className="inline-flex items-center gap-1.5 text-xs font-bold text-muted"><span className={`size-2 rounded-full ${status === "connected" ? "bg-online" : "bg-warn"}`} aria-hidden />{status === "connected" ? "Live table" : "Reconnecting"}</span>
						<h1 className="mt-1 line-clamp-2 font-display text-3xl leading-none font-medium tracking-tight break-words text-ink">{snapshot.title ?? "Dinner"}</h1>
					</div>
					<dl className="border-l border-border pl-3 text-sm"><dt className="text-muted">Bill total</dt><dd className="font-semibold text-ink"><Money amount={snapshot.split.billTotal} currency={snapshot.currency} /></dd></dl>
				</div>
			</header>

			<div className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain px-4 py-4">
				{error ? (
					<p className="rounded-xl border border-warn/55 bg-warn-soft p-3 text-sm font-semibold text-warn-fg" role="alert">
						{error}
					</p>
				) : null}

				{selfPaid ? (
					<p className="rounded-xl border border-accent/45 bg-accent-soft p-3 text-sm text-ink">
						You’re marked paid. Undo that in the bar below to change claims.
					</p>
				) : null}
				<section className="border-b border-border" aria-labelledby="presence-heading">
					<h2 id="presence-heading" className="flex flex-wrap items-center justify-between gap-2 text-sm font-bold text-ink">
						At the table <span className="text-sm font-medium text-muted">{snapshot.participants.length} {snapshot.participants.length === 1 ? "guest" : "guests"}</span>
					</h2>
					<PresenceAvatars
						participants={snapshot.participants}
						onlineIds={snapshot.onlineParticipantIds}
						selfId={participantId}
					/>
				</section>

				<section className="space-y-3" aria-labelledby="items-heading">
					<div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
						<h2 id="items-heading" className="font-display text-2xl font-medium tracking-tight text-ink">On the check</h2>
						<p className="text-sm text-muted">Tap a dish to claim it.</p>
					</div>
					<UnclaimedBanner count={unclaimedItems.length} amount={unclaimedAmount} currency={snapshot.currency} />
					<div className="divide-y divide-border border-y border-control bg-card">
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
					</div>
				</section>

				<section className="border-y border-control bg-card p-4" aria-labelledby="receipt-totals-heading">
					<h2 id="receipt-totals-heading" className="flex items-center gap-2 font-display text-xl text-ink"><ReceiptText size={17} className="text-accent" aria-hidden /> Receipt totals</h2>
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
			<ReceiptSheet id={inviteSheetId} open={showShare} label="Invite guests" onDismiss={() => setShowShare(false)}>
				<SharePanel url={shareUrl} onClose={() => setShowShare(false)} />
			</ReceiptSheet>
		</main>
	);
}
