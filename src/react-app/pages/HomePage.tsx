import { ZodError } from "zod";
import { ArrowRight, Camera, ReceiptText, Sparkles } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { AppShell } from "../components/AppShell";
import { HostReviewForm } from "../components/HostReviewForm";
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
		<AppShell className="pt-8 pb-12">
			<header className="animate-fade-up">
				<div className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-3 py-1.5 text-xs font-semibold tracking-wide text-ink uppercase">
					<ReceiptText className="h-3.5 w-3.5 text-accent" />
					Themis
				</div>
				<h1 className="mt-5 text-3xl leading-tight font-semibold tracking-tight text-ink">
					{step === "upload" && "Snap the receipt"}
					{step === "parsing" && "Reading the bill…"}
					{step === "review" && "Host review"}
					{step === "share" && "Room is ready"}
				</h1>
				<p className="mt-2 text-sm text-muted">
					{step === "upload" &&
						"Upload a photo or jump in with a sample dinner to test the live split."}
					{step === "parsing" &&
						`Extracting line items from ${previewName ?? "your receipt"}.`}
					{step === "review" &&
						"Confirm prices, clear flagged lines, then open a shareable room."}
					{step === "share" && "Send the QR or link — guests join with just a name."}
				</p>
			</header>

			{step === "upload" || step === "parsing" || step === "review" ? (
				<label className="animate-fade-up-delay mt-6 block">
					<span className="mb-2 block text-[11px] font-semibold tracking-wide text-muted uppercase">
						Your name
					</span>
					<input
						value={hostName}
						onChange={(e) => setHostName(e.target.value)}
						maxLength={80}
						disabled={step === "parsing"}
						className="h-11 w-full rounded-xl border border-border bg-card px-4 text-base text-ink outline-none ring-accent transition-colors duration-150 focus:ring-2 disabled:opacity-60"
					/>
				</label>
			) : null}

			{step === "upload" ? (
				<section className="animate-fade-up-delay mt-6 space-y-3">
					<input
						ref={fileRef}
						type="file"
						accept="image/*"
						capture="environment"
						className="hidden"
						onChange={(e) => onFileChange(e.target.files?.[0] ?? null)}
					/>
					<button
						type="button"
						onClick={() => fileRef.current?.click()}
						className="flex min-h-28 w-full flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-border bg-card px-4 py-6 text-center transition-colors duration-150 hover:border-accent hover:bg-accent-soft/40"
					>
						<span className="flex h-11 w-11 items-center justify-center rounded-full bg-accent-soft text-accent">
							<Camera className="h-5 w-5" />
						</span>
						<span className="text-sm font-semibold text-ink">Upload receipt photo</span>
						<span className="text-xs text-muted">JPG or PNG · stays on-device for now</span>
					</button>

					<button
						type="button"
						disabled={!hostName.trim()}
						onClick={() => beginParse("sample-friday-dinner.jpg")}
						className="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-border bg-card px-4 text-sm font-semibold text-ink transition-colors duration-150 disabled:opacity-40"
					>
						<Sparkles className="h-4 w-4 text-accent" />
						Use sample Friday dinner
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
						<p className="text-sm text-warn-fg" role="alert">
							{error}
						</p>
					) : null}
					<button
						type="button"
						disabled={busy || !hostName.trim()}
						onClick={openRoom}
						className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-accent px-4 text-base font-semibold text-accent-fg transition-opacity duration-150 disabled:opacity-40"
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
						className="min-h-11 w-full text-sm font-medium text-muted"
					>
						Back
					</button>
				</section>
			) : null}

			{step === "share" && created ? (
				<section className="animate-fade-up mt-6 space-y-4">
					<SharePanel url={created.shareUrl} title="Share with the table" />
					<button
						type="button"
						onClick={() => onOpenRoom(created.roomId)}
						className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-accent px-4 text-base font-semibold text-accent-fg"
					>
						Enter live room
						<ArrowRight className="h-4 w-4" />
					</button>
				</section>
			) : null}
		</AppShell>
	);
}
