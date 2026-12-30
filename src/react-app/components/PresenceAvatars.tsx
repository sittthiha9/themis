import { Check, ChevronRight, Search, UserPlus, X } from "lucide-react";
import { useId, useMemo, useState } from "react";
import type { RoomSnapshot } from "../../../shared/schemas";
import { avatarFace, initials } from "../lib/avatars";
import { Money } from "./Money";
import { secondaryButton } from "./ReceiptDesign";
import { ReceiptSheet } from "./ReceiptSheet";

type Props = {
	participants: RoomSnapshot["participants"];
	onlineIds: string[];
	selfId: string | null;
	shares: RoomSnapshot["split"]["participants"];
	currency: string;
	onInvite: () => void;
};

type TableFilter = "all" | "online" | "unpaid" | "paid";

function compactHeadline(
	ordered: RoomSnapshot["participants"],
	selfId: string | null,
): string {
	if (ordered.length === 1) {
		return ordered[0]!.id === selfId ? "Just you" : ordered[0]!.name;
	}
	if (ordered.length === 2) {
		const a = ordered[0]!.id === selfId ? "You" : ordered[0]!.name;
		const b = ordered[1]!.id === selfId ? "You" : ordered[1]!.name;
		return `${a} & ${b}`;
	}
	return "At the table";
}

export function PresenceAvatars({
	participants,
	onlineIds,
	selfId,
	shares,
	currency,
	onInvite,
}: Props) {
	const [open, setOpen] = useState(false);
	const [query, setQuery] = useState("");
	const [filter, setFilter] = useState<TableFilter>("all");
	const sheetId = useId();

	const online = useMemo(() => new Set(onlineIds), [onlineIds]);
	const shareById = useMemo(
		() => new Map(shares.map((s) => [s.participantId, s.total])),
		[shares],
	);

	const ordered = useMemo(
		() =>
			[...participants].sort((a, b) => {
				const aSelf = a.id === selfId ? 0 : 1;
				const bSelf = b.id === selfId ? 0 : 1;
				if (aSelf !== bSelf) return aSelf - bSelf;
				const aOnline = online.has(a.id) ? 0 : 1;
				const bOnline = online.has(b.id) ? 0 : 1;
				if (aOnline !== bOnline) return aOnline - bOnline;
				return a.name.localeCompare(b.name);
			}),
		[participants, online, selfId],
	);

	if (ordered.length === 0) return null;

	const onlineCount = ordered.filter((p) => online.has(p.id)).length;
	const paidCount = ordered.filter((p) => p.isPaid).length;
	const unpaidCount = ordered.filter(
		(p) => !p.isPaid && (shareById.get(p.id) ?? 0) > 0,
	).length;

	// Show 5 avatars when everyone fits, otherwise 4 + "+N" so the stack stays <= 108px on phones.
	const maxShown = ordered.length > 5 ? 4 : 5;
	const shown = ordered.slice(0, maxShown);
	const extra = ordered.length - shown.length;

	const showSearch = ordered.length >= 6;
	const showFilters = ordered.length >= 4;
	const normalizedQuery = query.trim().toLowerCase();

	const filtered = ordered.filter((p) => {
		if (filter === "online" && !online.has(p.id)) return false;
		if (filter === "paid" && !p.isPaid) return false;
		if (filter === "unpaid" && (p.isPaid || (shareById.get(p.id) ?? 0) <= 0)) {
			return false;
		}
		if (normalizedQuery && !p.name.toLowerCase().includes(normalizedQuery)) {
			return false;
		}
		return true;
	});

	function closeSheet() {
		setOpen(false);
		setQuery("");
		setFilter("all");
	}

	const summaryParts = `${onlineCount} online · ${ordered.length} total`;
	const headline = compactHeadline(ordered, selfId);

	return (
		<>
			<button
				type="button"
				onClick={() => setOpen(true)}
				aria-haspopup="dialog"
				aria-controls={sheetId}
				aria-expanded={open}
				className="group flex min-h-13 w-full items-center gap-3 rounded-xl border border-border/80 bg-card px-3 py-2 text-left transition-colors duration-150 hover:border-accent/45 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
			>
				<div className="flex shrink-0 items-center" aria-hidden="true">
					{shown.map((p, i) => {
						const isOnline = online.has(p.id);
						return (
							<div
								key={p.id}
								className="relative size-7 shrink-0"
								style={{
									marginLeft: i === 0 ? 0 : -8,
									zIndex: shown.length - i,
								}}
							>
								<div
									className="grid size-7 place-items-center rounded-full border-2 border-card text-[11px] font-bold text-white"
									style={{ background: avatarFace(p.id) }}
								>
									{initials(p.name)}
								</div>
								<span
									className={`absolute right-0 bottom-0 size-2 rounded-full border-[1.5px] border-card ${
										isOnline ? "bg-online" : "bg-muted/70"
									}`}
								/>
							</div>
						);
					})}
					{extra > 0 ? (
						<span
							className="relative -ml-2 grid h-7 min-w-7 place-items-center rounded-full border-2 border-card bg-field px-1 font-money text-[11px] font-semibold text-ink tabular-nums"
							style={{ zIndex: 0 }}
						>
							+{extra}
						</span>
					) : null}
				</div>

				<div className="min-w-0 flex-1">
					<p className="truncate text-sm leading-tight font-semibold text-ink">
						{headline}
					</p>
					<p className="mt-0.5 truncate text-xs leading-tight text-muted tabular-nums">
						{summaryParts}
						{paidCount > 0 ? (
							<>
								{" · "}
								<span className="font-medium text-accent">{paidCount} paid</span>
							</>
						) : null}
					</p>
				</div>

				<ChevronRight
					className="size-4 shrink-0 text-muted transition-[color,transform] duration-150 group-hover:translate-x-0.5 group-hover:text-accent"
					aria-hidden
				/>
			</button>

			<ReceiptSheet
				id={sheetId}
				open={open}
				label="At the table"
				onDismiss={closeSheet}
			>
				<div className="flex items-start justify-between gap-3">
					<div className="min-w-0">
						<h3 className="font-display text-xl leading-tight font-medium text-ink">
							At the table
						</h3>
						<p className="mt-0.5 text-xs text-muted tabular-nums">
							{summaryParts}
							{paidCount > 0 ? ` · ${paidCount} paid` : ""}
						</p>
					</div>
					<button
						type="button"
						onClick={closeSheet}
						aria-label="Close guest list"
						className="grid size-9 shrink-0 place-items-center rounded-full border border-border bg-field text-ink transition-colors duration-150 hover:border-accent hover:bg-accent-soft"
					>
						<X className="size-4" aria-hidden />
					</button>
				</div>

				{showSearch ? (
					<div className="relative mt-3">
						<Search
							className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted"
							aria-hidden
						/>
						<input
							type="search"
							value={query}
							onChange={(e) => setQuery(e.target.value)}
							placeholder="Find someone…"
							aria-label="Find someone at the table"
							className="min-h-10 w-full rounded-xl border border-border/85 bg-card pr-9 pl-9 text-sm text-ink placeholder:text-muted/75 focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
						/>
						{query ? (
							<button
								type="button"
								onClick={() => setQuery("")}
								aria-label="Clear search"
								className="absolute top-1/2 right-1.5 grid size-7 -translate-y-1/2 place-items-center rounded-full text-muted hover:bg-field hover:text-ink"
							>
								<X className="size-3.5" aria-hidden />
							</button>
						) : null}
					</div>
				) : null}

				{showFilters ? (
					<div
						role="group"
						aria-label="Filter guests"
						className="mt-3 flex items-center gap-1 rounded-xl border border-border/80 bg-field p-1"
					>
						{(
							[
								{ id: "all", label: "All", count: ordered.length },
								{ id: "online", label: "Online", count: onlineCount },
								{ id: "unpaid", label: "Owes", count: unpaidCount },
								{ id: "paid", label: "Paid", count: paidCount },
							] as const
						).map((tab) => {
							const active = filter === tab.id;
							return (
								<button
									key={tab.id}
									type="button"
									aria-pressed={active}
									onClick={() => setFilter(tab.id)}
									className={`min-h-8 flex-1 rounded-lg px-2 text-xs font-semibold whitespace-nowrap transition-colors duration-150 ${
										active
											? "bg-card text-ink shadow-xs"
											: "text-muted hover:text-ink"
									}`}
								>
									{tab.label}
									<span className="ml-1 font-money text-[11px] font-medium opacity-75">
										{tab.count}
									</span>
								</button>
							);
						})}
					</div>
				) : null}

				<ul
					aria-label="Guest list"
					className="slim-scrollbar mt-3 max-h-[52dvh] divide-y divide-border/70 overflow-y-auto overscroll-contain rounded-xl border border-border/80 bg-card"
				>
					{filtered.length === 0 ? (
						<li className="px-4 py-6 text-center text-sm text-muted">
							No matching guests.
						</li>
					) : (
						filtered.map((p) => {
							const isOnline = online.has(p.id);
							const isSelf = p.id === selfId;
							const shareTotal = shareById.get(p.id) ?? 0;
							return (
								<li
									key={p.id}
									className="flex items-center gap-3 px-3 py-2.5"
								>
									<div className="relative size-9 shrink-0">
										<div
											aria-hidden
											className="grid size-9 place-items-center rounded-full text-xs font-bold text-white"
											style={{ background: avatarFace(p.id) }}
										>
											{initials(p.name)}
										</div>
										<span
											className={`absolute right-0 bottom-0 size-2.5 rounded-full border-2 border-card ${
												isOnline ? "bg-online" : "bg-muted/70"
											}`}
											aria-hidden
										/>
									</div>

									<div className="min-w-0 flex-1">
										<p className="flex items-baseline gap-1.5 truncate text-sm leading-tight">
											<span className="truncate font-semibold text-ink">
												{isSelf ? "You" : p.name}
											</span>
											{isSelf && p.name ? (
												<span className="truncate text-xs font-normal text-muted">
													{p.name}
												</span>
											) : null}
											{p.isHost ? (
												<span className="shrink-0 text-[11px] font-medium text-muted">
													· Host
												</span>
											) : null}
										</p>
										<p className="mt-0.5 flex items-center gap-1.5 text-xs leading-tight text-muted">
											<span>{isOnline ? "Online" : "Away"}</span>
											{p.isPaid ? (
												<span className="inline-flex items-center gap-0.5 font-semibold text-accent">
													· <Check className="size-3" strokeWidth={2.5} aria-hidden />
													Paid
												</span>
											) : shareTotal === 0 ? (
												<span>· Nothing claimed</span>
											) : null}
										</p>
									</div>

									<div className="shrink-0 text-right">
										{shareTotal > 0 ? (
											<Money
												amount={shareTotal}
												currency={currency}
												className={`text-sm font-semibold ${
													p.isPaid ? "text-accent" : "text-ink"
												}`}
											/>
										) : (
											<span className="font-money text-sm text-muted">—</span>
										)}
									</div>
								</li>
							);
						})
					)}
				</ul>

				<button
					type="button"
					onClick={() => {
						closeSheet();
						onInvite();
					}}
					className={`${secondaryButton} mt-3 w-full`}
				>
					<UserPlus className="size-4 text-accent" aria-hidden />
					Invite guests
				</button>
			</ReceiptSheet>
		</>
	);
}
