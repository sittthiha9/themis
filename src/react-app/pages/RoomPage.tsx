import { Check, Link2, LoaderCircle, MessageSquareShare, ReceiptText, WalletCards } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import {
	preferCloudAi,
	setForceCloudAi,
	translateDishNames,
	type HybridAiMode,
	type HybridAiProgress,
} from "../../lib/hybrid-ai";
import { AiModeBadge } from "../components/AiModeBadge";
import { AppShell } from "../components/AppShell";
import { HostPaymentDrawer } from "../components/HostPaymentDrawer";
import { ItemRow } from "../components/ItemRow";
import { Money } from "../components/Money";
import { NameGate } from "../components/NameGate";
import { PresenceAvatars } from "../components/PresenceAvatars";
import { RecapSheet } from "../components/RecapSheet";
import { ReceiptSheet } from "../components/ReceiptSheet";
import { ReceiptEdge, Wordmark } from "../components/ReceiptDesign";
import { ReceiptTotals } from "../components/ReceiptTotals";
import { SharePanel } from "../components/SharePanel";
import { TotalFooter } from "../components/TotalFooter";
import { TranslateControl } from "../components/TranslateControl";
import { UnclaimedBanner } from "../components/UnclaimedBanner";
import {
	buildDinnerChatRecap,
	buildDinnerChatRecapFallback,
} from "../lib/dinnerRecap";
import type { TranslateLanguageCode } from "../lib/translateLanguages";
import {
	clearRoomGuest,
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
	const [showRecap, setShowRecap] = useState(false);
	const [showPayments, setShowPayments] = useState(false);
	const [switchName, setSwitchName] = useState(false);
	const [dishFilter, setDishFilter] = useState<(typeof dishFilters)[number]["id"]>("all");
	const inviteSheetId = useId();
	const recapSheetId = useId();
	const paymentSheetId = useId();

	const [targetLang, setTargetLang] = useState<TranslateLanguageCode>(null);
	const [translatedById, setTranslatedById] = useState<Record<string, string>>({});
	const [translateBusy, setTranslateBusy] = useState(false);
	const [translateMode, setTranslateMode] = useState<HybridAiMode | null>(null);
	const [translateDownload, setTranslateDownload] = useState<number | null>(null);
	const [translateError, setTranslateError] = useState<string | null>(null);
	const [forceCloud, setForceCloud] = useState(() => preferCloudAi());
	const translateRequestRef = useRef(0);

	const [recapBusy, setRecapBusy] = useState(false);
	const [recapError, setRecapError] = useState<string | null>(null);
	const [recapMode, setRecapMode] = useState<HybridAiMode | null>(null);
	const [recapDownload, setRecapDownload] = useState<number | null>(null);
	const [recapMessage, setRecapMessage] = useState<string | null>(null);
	const recapRequestRef = useRef(0);

	const status = useRoomStore((s) => s.status);
	const error = useRoomStore((s) => s.error);
	const toast = useRoomStore((s) => s.toast);
	const joined = useRoomStore((s) => s.joined);
	const participantId = useRoomStore((s) => s.participantId);
	const snapshot = useRoomStore((s) => s.snapshot);
	const connect = useRoomStore((s) => s.connect);
	const disconnect = useRoomStore((s) => s.disconnect);
	const reconnect = useRoomStore((s) => s.reconnect);
	const join = useRoomStore((s) => s.join);
	const toggleClaim = useRoomStore((s) => s.toggleClaim);
	const setClaimWeight = useRoomStore((s) => s.setClaimWeight);
	const markPaid = useRoomStore((s) => s.markPaid);
	const setPaymentMethods = useRoomStore((s) => s.setPaymentMethods);
	const clearToast = useRoomStore((s) => s.clearToast);

	const existingGuest = loadRoomGuest(roomId);
	const shareUrl = `${window.location.origin}/room/${roomId}`;

	useEffect(() => {
		connect(roomId);
		return () => disconnect();
	}, [roomId, connect, disconnect]);

	// Wake the socket immediately when returning from a banking app or regaining network.
	useEffect(() => {
		function onWake() {
			if (document.visibilityState === "hidden") return;
			const state = useRoomStore.getState();
			if (state.status !== "connected" && state.status !== "closed") {
				state.reconnect();
			}
		}
		document.addEventListener("visibilitychange", onWake);
		window.addEventListener("online", onWake);
		return () => {
			document.removeEventListener("visibilitychange", onWake);
			window.removeEventListener("online", onWake);
		};
	}, []);

	useEffect(() => {
		if (status !== "connected" || joined || switchName) return;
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
	}, [status, joined, switchName, roomId, join]);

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

	if (!joined || !participantId || switchName) {
		if (existingGuest && !switchName) {
			return (
				<AppShell className="justify-center py-8">
					<div
						role="status"
						className="space-y-3 rounded-2xl border border-border bg-card p-5 text-center"
					>
						<div className="flex items-center justify-center gap-2.5 font-display text-lg font-medium text-ink">
							<LoaderCircle className="size-5 animate-spin text-accent" aria-hidden />
							{status === "error"
								? "Reconnecting to your table…"
								: "Rejoining the table…"}
						</div>
						<p className="text-xs text-muted">
							Signing back in as{" "}
							<span className="font-semibold text-ink">{existingGuest.name}</span>.
						</p>
						{status === "error" ? (
							<button
								type="button"
								onClick={() => reconnect()}
								className="inline-flex min-h-9 items-center justify-center rounded-lg bg-accent-soft px-3.5 text-xs font-semibold text-accent hover:bg-accent hover:text-accent-fg"
							>
								Retry now
							</button>
						) : null}
						<div>
							<button
								type="button"
								onClick={() => setSwitchName(true)}
								className="text-xs font-medium text-muted underline-offset-2 hover:text-ink hover:underline"
							>
								Not {existingGuest.name}? Switch name
							</button>
						</div>
					</div>
				</AppShell>
			);
		}

		return (
			<NameGate
				initialName={existingGuest?.name || loadPreferredName()}
				onSubmit={(name) => {
					if (switchName) {
						clearRoomGuest(roomId);
						setSwitchName(false);
					}
					join({
						participantId: switchName
							? crypto.randomUUID()
							: (existingGuest?.participantId ?? getOrCreateGuestId()),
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

	const live = snapshot;
	const unclaimedItems = live.lineItems.filter((item) => item.claims.length === 0);
	const myItems = live.lineItems.filter((item) => item.claims.some((claim) => claim.participantId === participantId));
	const itemCount = live.lineItems.length;
	const claimedCount = itemCount - unclaimedItems.length;
	const visibleItems = dishFilter === "mine" ? myItems : dishFilter === "unclaimed" ? unclaimedItems : live.lineItems;
	const filterCounts = { all: itemCount, mine: myItems.length, unclaimed: unclaimedItems.length };
	const unclaimedAmount = unclaimedItems.reduce((sum, item) => sum + item.amount, 0);
	const subtotal = live.lineItems.reduce((sum, item) => sum + item.amount, 0);
	const selfPaid =
		live.participants.find((p) => p.id === participantId)?.isPaid ?? false;
	const isHost =
		Boolean(participantId) && live.hostParticipantId === participantId;

	async function runTranslation(code: Exclude<TranslateLanguageCode, null>) {
		const requestId = ++translateRequestRef.current;
		setTranslateBusy(true);
		setTranslateError(null);
		setTranslateDownload(null);

		const onProgress = (progress: HybridAiProgress) => {
			if (requestId !== translateRequestRef.current) return;
			if (progress.stage === "downloading") {
				setTranslateDownload(progress.loaded);
			}
			if (progress.stage === "running" || progress.stage === "done") {
				setTranslateMode(progress.mode);
				if (progress.stage === "done") setTranslateDownload(null);
			}
		};

		try {
			const { result, mode } = await translateDishNames(
				live.lineItems.map((item) => ({ id: item.id, name: item.name })),
				code,
				onProgress,
				roomId,
			);
			if (requestId !== translateRequestRef.current) return;
			const next: Record<string, string> = {};
			for (const row of result) next[row.id] = row.translatedName;
			setTranslatedById(next);
			setTranslateMode(mode);
			setTargetLang(code);
		} catch (err) {
			if (requestId !== translateRequestRef.current) return;
			const rawMessage = err instanceof Error ? err.message.trim() : "";
			setTranslateError(
				rawMessage.includes("not configured")
					? "Cloud AI isn’t configured yet. Try official Chrome for on-device translation."
					: rawMessage || "Translation failed.",
			);
		} finally {
			if (requestId === translateRequestRef.current) {
				setTranslateBusy(false);
				setTranslateDownload(null);
			}
		}
	}

	function handleTranslateSelect(code: TranslateLanguageCode) {
		if (code === null) {
			translateRequestRef.current += 1;
			setTargetLang(null);
			setTranslatedById({});
			setTranslateMode(null);
			setTranslateError(null);
			setTranslateDownload(null);
			setTranslateBusy(false);
			return;
		}
		void runTranslation(code);
	}

	function handleForceCloudChange(next: boolean) {
		setForceCloudAi(next);
		setForceCloud(next);
	}

	async function runRecap() {
		const requestId = ++recapRequestRef.current;
		setShowRecap(true);
		setRecapBusy(true);
		setRecapError(null);
		setRecapDownload(null);
		setRecapMode(null);
		setRecapMessage(null);

		const onProgress = (progress: HybridAiProgress) => {
			if (requestId !== recapRequestRef.current) return;
			if (progress.stage === "downloading") {
				setRecapDownload(progress.loaded);
			}
			if (progress.stage === "running" || progress.stage === "done") {
				setRecapMode(progress.mode);
				if (progress.stage === "done") setRecapDownload(null);
			}
		};

		try {
			const built = await buildDinnerChatRecap(live, shareUrl, onProgress);
			if (requestId !== recapRequestRef.current) return;
			setRecapMessage(built.message);
			setRecapMode(built.mode);
		} catch (err) {
			if (requestId !== recapRequestRef.current) return;
			const fallback = buildDinnerChatRecapFallback(live, shareUrl);
			setRecapMessage(fallback.message);
			setRecapMode(null);
			const rawMessage = err instanceof Error ? err.message.trim() : "";
			const formattedError = rawMessage.includes("not configured")
				? "Cloud AI isn’t configured yet. Showing exact payment lines only."
				: rawMessage
					? `${rawMessage}${/[.!?]$/.test(rawMessage) ? "" : "."} Showing payment lines only.`
					: "Could not write a highlight. Showing payment lines only.";
			setRecapError(formattedError);
		} finally {
			if (requestId === recapRequestRef.current) {
				setRecapBusy(false);
				setRecapDownload(null);
			}
		}
	}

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

			<header className="shrink-0 border-b border-border/80 bg-card px-4 pt-[max(.625rem,env(safe-area-inset-top))] pb-2.5">
				<div className="flex items-center justify-between gap-2">
					<div className="min-w-0">
						<h1 className="truncate font-display text-[1.45rem] leading-tight font-medium tracking-[-0.03em] text-ink">
							{live.title ?? "Dinner"}
						</h1>
						<div className="mt-0.5 flex items-center gap-1.5 text-xs whitespace-nowrap text-muted">
							<span
								role="status"
								className={`inline-flex shrink-0 items-center gap-1 font-medium ${
									status === "connected" ? "text-muted" : "text-warn-fg"
								}`}
							>
								<span
									className={`size-1.5 rounded-full ${
										status === "connected" ? "bg-online" : "bg-warn"
									}`}
									aria-hidden
								/>
								{status === "connected" ? "Live" : "Reconnecting"}
							</span>
							<span aria-hidden>·</span>
							<Money
								amount={live.split.billTotal}
								currency={live.currency}
								className="font-semibold text-ink"
							/>
						</div>
					</div>

					<div className="flex shrink-0 items-center gap-0.5">
						{isHost ? (
							<button
								type="button"
								onClick={() => setShowPayments(true)}
								title="Payment methods"
								aria-label={`Payment methods${(live.paymentMethods?.length ?? 0) > 0 ? ` (${live.paymentMethods!.length} attached)` : ""}`}
								aria-haspopup="dialog"
								aria-controls={paymentSheetId}
								aria-expanded={showPayments}
								className="relative grid size-9 place-items-center rounded-full text-muted transition-colors duration-150 hover:bg-field hover:text-ink"
							>
								<WalletCards className="size-[18px]" aria-hidden />
								{(live.paymentMethods?.length ?? 0) > 0 ? (
									<span
										aria-hidden
										className="absolute top-1.5 right-1.5 size-1.5 rounded-full bg-online ring-2 ring-card"
									/>
								) : null}
							</button>
						) : null}
						<button
							type="button"
							onClick={() => void runRecap()}
							title="Share recap"
							aria-label="Share recap"
							aria-haspopup="dialog"
							aria-controls={recapSheetId}
							aria-expanded={showRecap}
							disabled={recapBusy && showRecap}
							className="grid size-9 place-items-center rounded-full text-muted transition-colors duration-150 enabled:hover:bg-field enabled:hover:text-ink disabled:opacity-45"
						>
							<MessageSquareShare className="size-[18px]" aria-hidden />
						</button>
						<TranslateControl
							activeCode={targetLang}
							busy={translateBusy}
							mode={translateMode}
							downloadProgress={translateDownload}
							error={translateError}
							forceCloud={forceCloud}
							onForceCloudChange={handleForceCloudChange}
							onSelect={handleTranslateSelect}
							iconOnly
						/>
						<button
							type="button"
							onClick={() => setShowShare((v) => !v)}
							title="Invite guests"
							aria-label="Share room"
							aria-haspopup="dialog"
							aria-controls={inviteSheetId}
							aria-expanded={showShare}
							className="grid size-9 place-items-center rounded-full text-accent transition-colors duration-150 hover:bg-accent-soft"
						>
							<Link2 className="size-[18px]" aria-hidden />
						</button>
					</div>
				</div>

				{targetLang || translateDownload != null || translateBusy || translateError ? (
					<div className="mt-2.5 space-y-1.5">
						<div className="flex flex-wrap items-center gap-2">
							{translateBusy ? (
								<p className="text-xs font-semibold text-muted">Translating dishes…</p>
							) : targetLang ? (
								<p className="text-xs font-semibold text-muted">
									Showing translated dish names
								</p>
							) : null}
							{translateMode && targetLang ? (
								<AiModeBadge mode={translateMode} />
							) : null}
						</div>
						{translateDownload != null ? (
							<div role="status" aria-live="polite">
								<div className="mb-1 flex items-center justify-between gap-2 text-xs font-semibold text-muted">
									<span>Downloading translation model</span>
									<span className="font-money tabular-nums">
										{Math.round(translateDownload * 100)}%
									</span>
								</div>
								<div className="h-1.5 overflow-hidden rounded-full bg-field">
									<div
										className="h-full rounded-full bg-accent transition-[width] duration-150"
										style={{
											width: `${Math.min(100, Math.max(0, translateDownload * 100))}%`,
										}}
									/>
								</div>
							</div>
						) : null}
						{translateError ? (
							<p className="text-xs font-semibold text-warn-fg" role="alert">
								{translateError}
							</p>
						) : null}
					</div>
				) : null}
			</header>

			<div className="slim-scrollbar min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain px-4 pt-3 pb-4">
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
				<section className="border-b border-border pb-2.5" aria-labelledby="presence-heading">
					<h2 id="presence-heading" className="flex flex-wrap items-center justify-between gap-2 text-sm font-bold text-ink">
						At the table <span className="text-sm font-medium text-muted">{live.onlineParticipantIds.length} online <span aria-hidden>·</span> {live.participants.length} total</span>
					</h2>
					<PresenceAvatars
						participants={live.participants}
						onlineIds={live.onlineParticipantIds}
						selfId={participantId}
					/>
				</section>

				<section className="space-y-3" aria-labelledby="items-heading">
					<div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-1">
						<h2 id="items-heading" className="font-display text-2xl font-medium tracking-tight text-ink">Dishes</h2>
						{itemCount > 0 && <span className="text-sm text-muted"><span className="font-money font-semibold text-ink">{claimedCount}/{itemCount}</span> claimed</span>}
					</div>
					<div
						role="group"
						aria-label="Filter dishes"
						className="flex items-center gap-1 rounded-xl border border-border/80 bg-field p-1"
					>
						{dishFilters.map(({ id, label }) => {
							const active = dishFilter === id;
							return (
								<button
									key={id}
									type="button"
									aria-pressed={active}
									onClick={() => setDishFilter(id)}
									className={`inline-flex min-h-9 min-w-fit flex-1 items-center justify-center gap-1.5 rounded-lg px-2.5 text-sm whitespace-nowrap transition-[background-color,color,box-shadow] duration-150 ${
										active
											? "bg-surface font-semibold text-ink shadow-xs ring-1 ring-border/80"
											: "font-medium text-muted hover:bg-card/55 hover:text-ink"
									}`}
								>
									<span>{label}</span>
									<span
										className={`inline-flex min-w-5 items-center justify-center rounded-full px-1.5 py-px font-money text-[11px] font-semibold tabular-nums ${
											active
												? "bg-accent-soft text-accent"
												: "text-muted/85"
										}`}
									>
										{filterCounts[id]}
									</span>
								</button>
							);
						})}
					</div>
					<UnclaimedBanner count={unclaimedItems.length} amount={unclaimedAmount} currency={live.currency} />
					<div className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-card">
					{visibleItems.length === 0 && <p role="status" className="px-4 py-6 text-center text-sm text-muted">
						{dishFilter === "mine" ? "You haven’t claimed a dish yet. Find one under All." : dishFilter === "unclaimed" ? "Every dish on this check has been claimed." : "There are no dishes on this check yet."}
					</p>}
					{visibleItems.map((item) => (
						<ItemRow
							key={item.id}
							item={item}
							participants={live.participants}
							selfId={participantId}
							currency={live.currency}
							claimsLocked={selfPaid}
							translatedName={targetLang ? translatedById[item.id] : null}
							onToggle={() => toggleClaim(item.id)}
							onWeight={(weight) => setClaimWeight(item.id, weight)}
						/>
					))}
					</div>
				</section>

				{(() => {
					const paidIds = new Set(
						live.participants.filter((p) => p.isPaid).map((p) => p.id),
					);
					const paidTotal = live.split.participants.reduce(
						(sum, s) => (paidIds.has(s.participantId) ? sum + s.total : sum),
						0,
					);
					const claimedTotal = Math.max(
						0,
						live.split.billTotal - live.split.unclaimed.total,
					);
					return (
						<section
							className="relative mb-3 rounded-t-2xl border-x border-t border-border/80 bg-card px-4 pt-4 pb-5 shadow-[0_12px_28px_-16px_rgb(9_24_27/.32)]"
							aria-labelledby="receipt-totals-heading"
						>
							<div className="mb-3 flex items-center justify-between gap-2">
								<h2
									id="receipt-totals-heading"
									className="flex items-center gap-2 font-display text-xl font-medium tracking-tight text-ink"
								>
									<ReceiptText size={17} className="text-accent" aria-hidden />
									Receipt totals
								</h2>
								<span className="rounded-md border border-border/75 bg-field px-2 py-0.5 font-money text-[11px] font-semibold text-muted">
									{itemCount} {itemCount === 1 ? "item" : "items"} · {live.currency}
								</span>
							</div>
							<ReceiptTotals
								subtotal={subtotal}
								tax={live.tax}
								serviceCharge={live.serviceCharge}
								discount={live.discount}
								total={live.split.billTotal}
								currency={live.currency}
								claimedTotal={claimedTotal}
								paidTotal={paidTotal}
							/>
							<ReceiptEdge className="absolute top-full left-0 text-card" />
						</section>
					);
				})()}
			</div>

			<TotalFooter
				snapshot={live}
				participantId={participantId}
				onMarkPaid={markPaid}
			/>
			<ReceiptSheet id={inviteSheetId} open={showShare} label="Invite guests" onDismiss={() => setShowShare(false)}>
				<SharePanel url={shareUrl} onClose={() => setShowShare(false)} />
			</ReceiptSheet>
			<RecapSheet
				id={recapSheetId}
				open={showRecap}
				onDismiss={() => setShowRecap(false)}
				busy={recapBusy}
				error={recapError}
				mode={recapMode}
				downloadProgress={recapDownload}
				message={recapMessage}
				onRegenerate={() => void runRecap()}
			/>
			{isHost && participantId ? (
				<HostPaymentDrawer
					id={paymentSheetId}
					open={showPayments}
					onDismiss={() => setShowPayments(false)}
					roomId={roomId}
					hostParticipantId={participantId}
					methods={live.paymentMethods ?? []}
					onSave={setPaymentMethods}
				/>
			) : null}
		</main>
	);
}
