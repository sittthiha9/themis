import { Check, Link2, LoaderCircle, ReceiptText } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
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

const dishFilters = [
	{ id: "all", label: "All" },
	{ id: "mine", label: "Mine" },
	{ id: "unclaimed", label: "Unclaimed" },
] as const;

export function RoomPage({ roomId }: Props) {
	const [showShare, setShowShare] = useState(false);
	const [dishFilter, setDishFilter] = useState<(typeof dishFilters)[number]["id"]>("all");
	const filterControls = useRef<HTMLDivElement>(null);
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
	const myItems = snapshot.lineItems.filter((item) => item.claims.some((claim) => claim.participantId === participantId));
	const itemCount = snapshot.lineItems.length;
	const claimedCount = itemCount - unclaimedItems.length;
	const visibleItems = dishFilter === "mine" ? myItems : dishFilter === "unclaimed" ? unclaimedItems : snapshot.lineItems;
	const filterCounts = { all: itemCount, mine: myItems.length, unclaimed: unclaimedItems.length };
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

			<header className="shrink-0 border-b border-border bg-card px-4 pt-[max(.5rem,env(safe-area-inset-top))] pb-2">
				<div className="flex items-center justify-between gap-2">
					<Wordmark />
					<button
						type="button"
						onClick={() => setShowShare((v) => !v)}
						className={`${secondaryButton} shrink-0 px-3`}
						aria-label="Share room"
						aria-haspopup="dialog"
						aria-controls={inviteSheetId}
						aria-expanded={showShare}
					>
						<Link2 className="size-4 text-accent" aria-hidden /> Invite
					</button>
				</div>
			</header>

			<div className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain px-4 py-4">
				<section aria-label="Table summary" className="rounded-2xl border border-border bg-card p-4">
					<div className="flex flex-wrap items-center justify-between gap-2">
						<span role="status" className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold ${status === "connected" ? "bg-accent-soft text-accent" : "bg-warn-soft text-warn-fg"}`}><span className={`size-2 rounded-full ${status === "connected" ? "bg-online" : "bg-warn"}`} aria-hidden />{status === "connected" ? "Live table" : "Reconnecting"}</span>
						<span className="text-sm text-muted">{snapshot.participants.length} {snapshot.participants.length === 1 ? "guest" : "guests"}</span>
					</div>
					<div className="mt-3 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
						<h1 className="min-w-0 flex-[1_1_10rem] font-display text-3xl leading-tight font-medium tracking-tight break-words text-ink">{snapshot.title ?? "Dinner"}</h1>
						<dl className="flex flex-wrap items-baseline gap-x-2 text-sm"><dt className="text-muted">Bill total</dt><dd><Money amount={snapshot.split.billTotal} currency={snapshot.currency} className="font-bold text-ink" /></dd></dl>
					</div>
					{itemCount > 0 && <div className="mt-3 border-t border-border pt-3">
						<div className="flex items-center justify-between gap-2 text-sm">
							<label htmlFor="dish-claim-progress" className="font-semibold text-ink">Dishes claimed</label>
							<span className="font-money text-muted">{claimedCount}/{itemCount}</span>
						</div>
						<progress id="dish-claim-progress" value={claimedCount} max={itemCount} className="mt-2 block h-2 w-full overflow-hidden rounded-full border-0 bg-accent-soft accent-accent [&::-webkit-progress-bar]:rounded-full [&::-webkit-progress-bar]:bg-accent-soft [&::-webkit-progress-value]:rounded-full [&::-webkit-progress-value]:bg-accent [&::-moz-progress-bar]:rounded-full [&::-moz-progress-bar]:bg-accent" />
					</div>}
				</section>

				{error ? (
					<p className="rounded-xl border border-warn/55 bg-warn-soft p-3 text-sm font-semibold text-warn-fg" role="alert">
						{error}
					</p>
				) : null}

				{selfPaid ? (
					<p className="flex items-start gap-2 rounded-xl border border-accent/45 bg-accent-soft p-3 text-sm text-ink">
						<Check size={17} className="mt-0.5 shrink-0 text-accent" aria-hidden /> <span><strong>You’re marked paid.</strong> Use “Undo paid” below to change your claims.</span>
					</p>
				) : null}
				<section className="rounded-xl border border-border bg-card px-3 pt-3" aria-labelledby="presence-heading">
					<h2 id="presence-heading" className="flex flex-wrap items-center justify-between gap-2 text-sm font-bold text-ink">
						At the table <span className="text-sm font-medium text-muted">{snapshot.onlineParticipantIds.length} online</span>
					</h2>
					<PresenceAvatars
						participants={snapshot.participants}
						onlineIds={snapshot.onlineParticipantIds}
						selfId={participantId}
					/>
				</section>

				<section className="space-y-3" aria-labelledby="items-heading">
					<div>
						<h2 id="items-heading" className="font-display text-2xl font-medium tracking-tight text-ink">Dishes</h2>
						<p className="mt-1 text-sm text-muted">Claim what you had. If others claim it too, you’ll share the cost.</p>
					</div>
					<UnclaimedBanner count={unclaimedItems.length} amount={unclaimedAmount} currency={snapshot.currency} />
					<div ref={filterControls} role="group" aria-label="Filter dishes" className="grid grid-cols-[.9fr_1fr_1.6fr] gap-1 rounded-xl border border-border bg-field p-1">
						{dishFilters.map(({ id, label }) => (
							<button key={id} type="button" aria-pressed={dishFilter === id} onClick={() => setDishFilter(id)} className={`flex min-h-11 min-w-0 flex-wrap items-center justify-center gap-x-1.5 rounded-lg px-1 text-sm font-semibold transition-colors duration-150 ${dishFilter === id ? "bg-accent text-accent-fg" : "text-muted hover:bg-accent-soft hover:text-accent"}`}>
								{label} <span className="font-money text-xs">{filterCounts[id]}</span>
							</button>
						))}
					</div>
					<div className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-card">
					{visibleItems.length === 0 && <p role="status" className="px-4 py-6 text-center text-sm text-muted">
						{dishFilter === "mine" ? "You haven’t claimed a dish yet. Find one under All." : dishFilter === "unclaimed" ? "Every dish on this check has been claimed." : "There are no dishes on this check yet."}
					</p>}
					{visibleItems.map((item) => (
						<ItemRow
							key={item.id}
							item={item}
							participants={snapshot.participants}
							selfId={participantId}
							currency={snapshot.currency}
							claimsLocked={selfPaid}
							onToggle={() => {
								const focused = document.activeElement;
								toggleClaim(item.id);
								if (dishFilter !== "all") requestAnimationFrame(() => {
									if (focused && !focused.isConnected) filterControls.current?.querySelector<HTMLButtonElement>('button[aria-pressed="true"]')?.focus({ preventScroll: true });
								});
							}}
							onWeight={(weight) => setClaimWeight(item.id, weight)}
						/>
					))}
					</div>
				</section>

				<section className="rounded-xl border border-border bg-card p-4" aria-labelledby="receipt-totals-heading">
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
