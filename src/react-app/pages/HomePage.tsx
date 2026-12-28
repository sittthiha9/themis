import { ZodError } from "zod";
import { ArrowLeft, ArrowRight, Camera, Check, ReceiptText, UserRound } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { AppShell } from "../components/AppShell";
import { HostReviewForm } from "../components/HostReviewForm";
import { DecoratedInput, nonBlankPattern, primaryButton, ReceiptArtwork, secondaryButton, Wordmark } from "../components/ReceiptDesign";
import { ReceiptParseSkeleton } from "../components/Skeleton";
import { SharePanel } from "../components/SharePanel";
import { loadPreferredName, saveRoomGuest } from "../lib/guest";
import {
	createReviewDraftFromSample,
	draftToCreatePayload,
	draftValidationMessage,
	type ReviewDraft,
} from "../lib/reviewDraft";

type Step = "upload" | "parsing" | "review" | "share";
const stages = ["Receipt", "Review", "Invite"];

type CreatedRoom = {
	roomId: string;
	shareUrl: string;
};

type Props = {
	onOpenRoom: (roomId: string) => void;
};

export function HomePage({ onOpenRoom }: Props) {
	const fileRef = useRef<HTMLInputElement>(null);
	const parseTimerRef = useRef<number | null>(null);
	const stepHeading = useRef<HTMLHeadingElement>(null);
	const reviewForm = useId();
	const nameHint = useId();
	const [step, setStep] = useState<Step>("upload");
	const [hostName, setHostName] = useState(loadPreferredName() || "Alex");
	const [draft, setDraft] = useState<ReviewDraft | null>(null);
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState<string | null>(null);
	const [created, setCreated] = useState<CreatedRoom | null>(null);
	const [previewName, setPreviewName] = useState<string | null>(null);

	useEffect(() => {
		return () => {
			if (parseTimerRef.current != null) {
				window.clearTimeout(parseTimerRef.current);
			}
		};
	}, []);

	useEffect(() => {
		if (step === "upload" || step === "parsing") return;
		window.scrollTo(0, 0);
		stepHeading.current?.focus({ preventScroll: true });
	}, [step]);

	function beginParse(label: string) {
		const name = hostName.trim() || "Host";
		setError(null);
		setPreviewName(label);
		setStep("parsing");
		if (parseTimerRef.current != null) {
			window.clearTimeout(parseTimerRef.current);
		}
		parseTimerRef.current = window.setTimeout(() => {
			setDraft(createReviewDraftFromSample(name));
			setStep("review");
			parseTimerRef.current = null;
		}, 1400);
	}

	function onFileChange(file: File | null) {
		if (!file) return;
		beginParse(file.name);
	}

	async function openRoom() {
		if (!draft || busy) return;

		const nextDraft = {
			...draft,
			hostName: hostName.trim() || draft.hostName,
		};
		const validationError = draftValidationMessage(nextDraft);
		if (validationError) {
			setError(validationError);
			return;
		}

		setBusy(true);
		setError(null);

		try {
			const payload = draftToCreatePayload(nextDraft);
			const res = await fetch("/api/rooms", {
				method: "POST",
				headers: { "content-type": "application/json" },
				body: JSON.stringify(payload),
			});
			const data = (await res.json()) as {
				roomId?: string;
				hostParticipantId?: string;
				error?: string;
			};
			if (!res.ok || !data.roomId || !data.hostParticipantId) {
				throw new Error(data.error ?? "Could not create room");
			}

			saveRoomGuest(data.roomId, {
				participantId: data.hostParticipantId,
				name: payload.hostName,
			});

			setCreated({
				roomId: data.roomId,
				shareUrl: `${window.location.origin}/room/${data.roomId}`,
			});
			setStep("share");
		} catch (err) {
			if (err instanceof ZodError) {
				setError(err.issues[0]?.message ?? "Invalid bill");
			} else {
				setError(err instanceof Error ? err.message : "Something went wrong");
			}
		} finally {
			setBusy(false);
		}
	}

	return (
		<AppShell className="pt-4 pb-12 sm:pt-8">
			<header>
				<div className="flex items-center justify-between gap-2 border-b border-control pb-3">
					<Wordmark />
					<span className="text-right text-sm font-medium text-muted">The shared check</span>
				</div>
				{step !== "upload" && <ol aria-label="Bill setup progress" className="mt-4 flex flex-wrap items-center gap-2">
					{stages.map((label, index) => {
						const current = step === "share" ? 2 : step === "review" ? 1 : 0;
						const active = index === current;
						const complete = index < current;
						return <li key={label} aria-current={active ? "step" : undefined} className={`inline-flex min-h-8 items-center gap-1.5 rounded-full border px-2.5 text-sm whitespace-nowrap ${active ? "border-accent/35 bg-accent-soft font-bold text-accent" : "border-transparent font-medium text-muted"}`}>
							{complete ? <Check size={14} className="text-accent" aria-hidden /> : <span className="font-money text-xs" aria-hidden>0{index + 1}</span>}
							<span>{label}</span>{complete && <span className="sr-only"> (complete)</span>}
						</li>;
					})}
				</ol>}
				{step === "upload" ? <div className="mt-4 grid grid-cols-[minmax(0,1fr)_4.75rem] items-center gap-2 rounded-md bg-mast px-4 py-6 text-mast-ink min-[380px]:grid-cols-[minmax(0,1fr)_7.5rem] min-[380px]:px-5">
					<div>
						<p className="text-sm font-semibold text-mast-muted">For the whole table</p>
						<h1 className="mt-2 font-display text-[clamp(2.4rem,9.5vw,3.1rem)] leading-[.97] font-medium tracking-[-.055em]">Split the<br />dinner bill.</h1>
						<p className="mt-3 text-sm leading-relaxed text-mast-muted">Claim what you had. See exactly what you owe.</p>
					</div>
					<ReceiptArtwork />
				</div> : <>
				<h1 ref={stepHeading} tabIndex={-1} className="mt-6 font-display text-[clamp(2rem,8.8vw,2.75rem)] leading-[1.08] font-medium tracking-[-.045em] text-ink outline-none">
					{step === "parsing" && "Preparing the receipt…"}
					{step === "review" && "Review the receipt."}
					{step === "share" && "Your table is ready."}
				</h1>
				<p className="mt-2 text-sm leading-relaxed text-muted">
					{step === "parsing" &&
						<>Loading sample items for <span className="font-semibold break-all text-ink">{previewName ?? "your receipt"}</span>.</>}
					{step === "review" &&
						"Check the prices and confirm any flagged items before inviting the table."}
					{step === "share" && "Send the invite or open the bill to see your table."}
				</p>
				</>}
			</header>

			{step === "upload" || step === "parsing" || step === "review" ? (
				<label className="mt-5 block">
					<span className="mb-2 flex flex-wrap justify-between gap-x-2 gap-y-1 text-sm font-bold text-ink">
						Your name <span id={nameHint} className="font-normal text-muted">Visible to guests</span>
					</span>
					<DecoratedInput
						icon={UserRound}
						aria-label="Your name"
						aria-describedby={nameHint}
						form={step === "review" ? reviewForm : undefined}
						required={step === "review"}
						pattern={nonBlankPattern}
						value={hostName}
						onChange={(e) => setHostName(e.target.value)}
						maxLength={80}
						disabled={step === "parsing"}
						autoComplete="nickname"
						placeholder="e.g. Alex"
					/>
				</label>
			) : null}

			{step === "upload" ? (
				<section className="mt-5" aria-labelledby="receipt-start-heading">
					<h2 id="receipt-start-heading" className="mb-3 font-display text-2xl font-medium text-ink">Start a check</h2>
					<input
						ref={fileRef}
						type="file"
						accept="image/*"
						capture="environment"
						className="hidden"
						onChange={(e) => {
							onFileChange(e.currentTarget.files?.[0] ?? null);
							e.currentTarget.value = "";
						}}
					/>
					<button type="button" onClick={() => fileRef.current?.click()} className={`${primaryButton} min-h-14 justify-start gap-3`} aria-describedby="receipt-photo-note">
						<span className="grid size-8 shrink-0 place-items-center rounded-lg bg-accent-fg/15"><Camera size={18} aria-hidden /></span> Upload receipt photo <ArrowRight size={17} className="ml-auto shrink-0" aria-hidden />
					</button>
					<p id="receipt-photo-note" className="mt-2 text-sm leading-relaxed text-muted">The photo picker opens an editable sample; it doesn’t read the image yet.</p>

					<button
						type="button"
						disabled={!hostName.trim()}
						onClick={() => beginParse("sample-friday-dinner.jpg")}
						className={`${secondaryButton} mt-3 min-h-14 w-full justify-start gap-3`}
					>
						<span className="grid size-8 shrink-0 place-items-center rounded-lg bg-accent-soft text-accent"><ReceiptText size={18} aria-hidden /></span>
						Use sample Friday dinner <ArrowRight className="ml-auto size-4 text-accent" aria-hidden />
					</button>
				</section>
			) : null}

			{step === "parsing" ? (
				<div className="mt-6">
					<ReceiptParseSkeleton />
				</div>
			) : null}

			{step === "review" && draft ? (
				<form id={reviewForm} className="animate-fade-up mt-4 space-y-4" onSubmit={(event) => {
					event.preventDefault();
					void openRoom();
				}}>
					<HostReviewForm draft={draft} onChange={setDraft} />
					{error ? (
						<p className="rounded-lg border border-warn/50 bg-warn-soft p-3 text-sm font-medium text-warn-fg" role="alert">
							{error}
						</p>
					) : null}
					<div className="sticky bottom-0 z-10 flex items-center gap-2 border-t border-control bg-canvas pt-3 pb-[max(.75rem,env(safe-area-inset-bottom))]">
					<button
						type="button"
						onClick={() => {
							setStep("upload");
							setDraft(null);
							setError(null);
						}}
						className={`${secondaryButton} min-h-12 shrink-0`}
					>
						<ArrowLeft size={16} aria-hidden /> Back
					</button>
					<button type="submit" disabled={busy} className={`${primaryButton} flex-1`}>
						{busy ? "Opening room…" : "Open live room"}
						<ArrowRight size={16} aria-hidden />
					</button>
					</div>
				</form>
			) : null}

			{step === "share" && created ? (
				<section className="animate-fade-up mt-6 space-y-4">
					<SharePanel url={created.shareUrl} title="Share with the table" />
					<button
						type="button"
						onClick={() => onOpenRoom(created.roomId)}
						className={primaryButton}
					>
						Enter live room
						<ArrowRight className="h-4 w-4" />
					</button>
				</section>
			) : null}
		</AppShell>
	);
}
