import { ZodError } from "zod";
import { ArrowLeft, ArrowRight, Camera, Check, ReceiptText } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { AppShell } from "../components/AppShell";
import { HostReviewForm } from "../components/HostReviewForm";
import { primaryButton, ReceiptArtwork, secondaryButton, textField, Wordmark } from "../components/ReceiptDesign";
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
		<AppShell className="pt-6 pb-10 sm:pt-10">
			<header>
				<div className="flex items-center justify-between gap-2 border-b border-border pb-4">
					<Wordmark />
					<span className="text-right text-sm font-medium text-muted">Dinner bill splitter</span>
				</div>
				<ol aria-label="Bill setup progress" className="mt-4 grid grid-cols-3 gap-2">
					{stages.map((label, index) => {
						const current = step === "share" ? 2 : step === "review" ? 1 : 0;
						return <li key={label} aria-current={index === current ? "step" : undefined} className={`flex items-center gap-1.5 border-t-2 pt-2 text-sm ${index <= current ? "border-accent font-bold text-ink" : "border-border font-medium text-muted"}`}>
							{index < current ? <Check size={14} className="text-accent" aria-hidden /> : <span className="font-money text-xs text-muted" aria-hidden>0{index + 1}</span>} {label}
						</li>;
					})}
				</ol>
				<h1 className="mt-6 text-[clamp(2rem,8.8vw,2.75rem)] leading-[1.08] font-extrabold tracking-[-.055em] text-ink">
					{step === "upload" && "Split the dinner bill."}
					{step === "parsing" && "Preparing the receipt…"}
					{step === "review" && "Review the receipt."}
					{step === "share" && "Your table is ready."}
				</h1>
				<p className="mt-2 text-sm leading-relaxed text-muted">
					{step === "upload" &&
						"Share one bill. Everyone claims what they had and sees their share."}
					{step === "parsing" &&
						<>Loading sample items for <span className="font-semibold break-all text-ink">{previewName ?? "your receipt"}</span>.</>}
					{step === "review" &&
						"Check the prices and confirm any flagged items before inviting the table."}
					{step === "share" && "Invite your guests, then open the live bill to claim what you had."}
				</p>
			</header>

			{step === "upload" || step === "parsing" || step === "review" ? (
				<label className="mt-6 block">
					<span className="mb-2 flex flex-wrap items-baseline justify-between gap-x-2 text-sm font-bold text-ink">
						Your name <span className="font-normal text-muted">Shown to your table</span>
					</span>
					<input
						value={hostName}
						onChange={(e) => setHostName(e.target.value)}
						maxLength={80}
						disabled={step === "parsing"}
						autoComplete="nickname"
						className={`${textField} bg-card disabled:opacity-70`}
					/>
				</label>
			) : null}

			{step === "upload" ? (
				<section className="mt-4 space-y-3" aria-label="Start with a receipt">
					<input
						ref={fileRef}
						type="file"
						accept="image/*"
						capture="environment"
						className="hidden"
						onChange={(e) => onFileChange(e.target.files?.[0] ?? null)}
					/>
					<div className="rounded-2xl bg-mast p-4 text-mast-ink">
						<div className="rounded-xl border border-dashed border-mast-border px-3 py-3 text-center">
							<ReceiptArtwork />
							<button type="button" onClick={() => fileRef.current?.click()} className="mx-auto mt-2 flex min-h-12 w-full max-w-64 items-center justify-center gap-2 rounded-lg bg-mast-button px-4 py-2 text-sm font-extrabold text-mast-button-ink transition-[background-color,transform] duration-150 hover:bg-mast-button-hover active:scale-[.98] focus-visible:outline-mast-ink" aria-describedby="receipt-photo-note">
								<Camera size={19} aria-hidden /> Upload receipt photo
							</button>
							<p id="receipt-photo-note" className="mx-auto mt-2 max-w-64 text-sm leading-relaxed text-mast-muted">Choose or take a photo. This version opens an editable sample instead of reading the image.</p>
						</div>
					</div>

					<button
						type="button"
						disabled={!hostName.trim()}
						onClick={() => beginParse("sample-friday-dinner.jpg")}
						className={`${secondaryButton} w-full`}
					>
						<ReceiptText className="size-4 text-accent" aria-hidden />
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
				<section className="animate-fade-up mt-6 space-y-4">
					<HostReviewForm draft={draft} onChange={setDraft} />
					{error ? (
						<p className="rounded-lg border border-warn/50 bg-warn-soft p-3 text-sm font-medium text-warn-fg" role="alert">
							{error}
						</p>
					) : null}
					<button
						type="button"
						disabled={busy || !hostName.trim()}
						onClick={openRoom}
						className={primaryButton}
					>
						{busy ? "Opening room…" : "Open live room"}
						<ArrowRight className="h-4 w-4" />
					</button>
					<button
						type="button"
						onClick={() => {
							setStep("upload");
							setDraft(null);
							setError(null);
						}}
						className={`${secondaryButton} w-full`}
					>
						<ArrowLeft size={16} aria-hidden /> Back
					</button>
				</section>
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
