import { ZodError } from "zod";
import { AlertTriangle, ArrowLeft, ArrowRight, Camera, Check, CircleCheck, ImagePlus, ReceiptText, UserRound } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import {
	isSupportedCurrency,
	type SupportedCurrencyCode,
} from "../../../shared/currency";
import { AppShell } from "../components/AppShell";
import { HostReviewForm } from "../components/HostReviewForm";
import { Money } from "../components/Money";
import { DecoratedInput, nonBlankPattern, primaryButton, ReceiptArtwork, secondaryButton, Wordmark } from "../components/ReceiptDesign";
import { ReceiptParseSkeleton } from "../components/Skeleton";
import { SharePanel } from "../components/SharePanel";
import { loadPreferredName, saveRoomGuest } from "../lib/guest";
import {
	compressImageToDataUrl,
	resolvePaymentMethods,
} from "../lib/paymentWallet";
import { savePreferredCurrency } from "../lib/preferredCurrency";
import {
	createReviewDraftFromParsedBill,
	createReviewDraftFromSample,
	draftComputedTotal,
	draftHasMismatch,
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
	const galleryRef = useRef<HTMLInputElement>(null);
	const cameraRef = useRef<HTMLInputElement>(null);
	const parseTimerRef = useRef<number | null>(null);
	const stepHeading = useRef<HTMLHeadingElement>(null);
	const reviewForm = useId();
	const nameHint = useId();
	const [step, setStep] = useState<Step>("upload");
	const [hostName, setHostName] = useState(loadPreferredName() || "Alex");
	const [draft, setDraft] = useState<ReviewDraft | null>(null);
	const [busy, setBusy] = useState(false);
	const [dragOver, setDragOver] = useState(false);
	const [error, setError] = useState<string | null>(null);
	const [created, setCreated] = useState<CreatedRoom | null>(null);
	const [previewName, setPreviewName] = useState<string | null>(null);
	const [isSampleParse, setIsSampleParse] = useState(false);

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

	function beginSampleParse(label: string) {
		const name = hostName.trim() || "Host";
		setError(null);
		setPreviewName(label);
		setIsSampleParse(true);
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

	async function beginImageParse(file: File) {
		const name = hostName.trim() || "Host";
		setError(null);
		setPreviewName(file.name);
		setIsSampleParse(false);
		setStep("parsing");
		if (parseTimerRef.current != null) {
			window.clearTimeout(parseTimerRef.current);
			parseTimerRef.current = null;
		}

		try {
			let mimeType = file.type || "image/jpeg";
			let imageBase64: string;
			try {
				const compressed = await compressImageToDataUrl(file, 1600, 0.82);
				mimeType = compressed.mimeType;
				const idx = compressed.dataUrl.indexOf(",");
				imageBase64 =
					idx >= 0 ? compressed.dataUrl.slice(idx + 1) : compressed.dataUrl;
			} catch {
				// Fallback for formats the browser canvas cannot decode (e.g. HEIC).
				const bytes = new Uint8Array(await file.arrayBuffer());
				let binary = "";
				const chunk = 0x8000;
				for (let i = 0; i < bytes.length; i += chunk) {
					binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
				}
				imageBase64 = btoa(binary);
			}
			const res = await fetch("/api/ai/receipt-parse", {
				method: "POST",
				headers: { "content-type": "application/json" },
				body: JSON.stringify({ mimeType, imageBase64 }),
			});
			const data = (await res.json()) as {
				error?: string;
				title?: string | null;
				currency?: string;
				tax?: number;
				serviceCharge?: number;
				discount?: number;
				printedTotal?: number | null;
				lineItems?: Array<{
					name: string;
					amount: number;
					needsReview: boolean;
				}>;
			};
			if (
				!res.ok ||
				!data.currency ||
				!Array.isArray(data.lineItems) ||
				data.lineItems.length === 0
			) {
				throw new Error(data.error ?? "Could not read receipt");
			}

			setDraft(
				createReviewDraftFromParsedBill(name, {
					title: data.title ?? null,
					currency: data.currency,
					tax: data.tax ?? 0,
					serviceCharge: data.serviceCharge ?? 0,
					discount: data.discount ?? 0,
					printedTotal: data.printedTotal ?? null,
					lineItems: data.lineItems,
				}),
			);
			setStep("review");
		} catch (err) {
			const msg = err instanceof Error ? err.message.trim() : "";
			setError(
				msg.includes("not configured")
					? "Receipt OCR isn’t configured on the server yet. Try again later or use the sample bill below."
					: msg
						? `Couldn’t read that photo: ${msg}. Try a clearer image or use the sample bill below.`
						: "Couldn’t read that photo. Please try a clearer receipt image or use the sample bill below.",
			);
			setDraft(null);
			setStep("upload");
		}
	}

	function onFileChange(file: File | null) {
		if (!file) return;
		if (file.type && !file.type.startsWith("image/")) {
			setError("Please choose an image file (JPG, PNG, WebP, or HEIC).");
			return;
		}
		void beginImageParse(file);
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
			if (isSupportedCurrency(payload.currency)) {
				savePreferredCurrency(payload.currency as SupportedCurrencyCode);
			}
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

			if (nextDraft.paymentMethods.length > 0) {
				try {
					const methods = await resolvePaymentMethods({
						methods: nextDraft.paymentMethods,
						roomId: data.roomId,
						hostParticipantId: data.hostParticipantId,
					});
					const payRes = await fetch(
						`/api/rooms/${encodeURIComponent(data.roomId)}/payment-methods`,
						{
							method: "POST",
							headers: { "content-type": "application/json" },
							body: JSON.stringify({
								hostParticipantId: data.hostParticipantId,
								methods,
							}),
						},
					);
					if (!payRes.ok) {
						const payErr = (await payRes.json().catch(() => ({}))) as {
							error?: string;
						};
						throw new Error(payErr.error ?? "Could not attach payment methods");
					}
				} catch (payErr) {
					// Room already exists — move to share step with a clear warning instead of
					// leaving the user on review where retrying would create a duplicate room.
					setError(
						`Room created, but payment methods couldn’t be attached: ${
							payErr instanceof Error ? payErr.message : "upload failed"
						}. You can add them from the room header.`,
					);
				}
			}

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

	const reviewFlagged = draft
		? draft.lineItems.filter((line) => line.needsReview).length
		: 0;
	const reviewMismatch = draft ? draftHasMismatch(draft) : false;
	const reviewTotal = draft ? draftComputedTotal(draft) : 0;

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
						<>
							{isSampleParse ? "Loading sample items for " : "Reading items from "}
							<span className="font-semibold break-all text-ink">
								{previewName ?? "your receipt"}
							</span>
							.
						</>}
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
					{error ? (
						<div
							role="alert"
							className="mb-4 flex items-start gap-2.5 rounded-xl border border-warn/50 bg-warn-soft p-3 text-sm leading-relaxed font-medium text-warn-fg"
						>
							<AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />
							<span className="min-w-0 flex-1">{error}</span>
						</div>
					) : null}
					<input
						ref={galleryRef}
						type="file"
						accept="image/*"
						tabIndex={-1}
						aria-hidden="true"
						className="sr-only"
						onChange={(e) => {
							onFileChange(e.currentTarget.files?.[0] ?? null);
							e.currentTarget.value = "";
						}}
					/>
					<input
						ref={cameraRef}
						type="file"
						accept="image/*"
						capture="environment"
						tabIndex={-1}
						aria-hidden="true"
						className="sr-only"
						onChange={(e) => {
							onFileChange(e.currentTarget.files?.[0] ?? null);
							e.currentTarget.value = "";
						}}
					/>

					{/* Touch devices: direct 1-tap choice between existing photo and rear camera */}
					<div className="hidden grid-cols-2 gap-2.5 pointer-coarse:grid">
						<button
							type="button"
							onClick={() => galleryRef.current?.click()}
							aria-describedby="receipt-photo-note"
							className="flex min-h-24 flex-col items-center justify-center gap-1 rounded-xl bg-accent px-3 py-3.5 text-center text-accent-fg shadow-[0_2px_0_var(--accent-hover)] transition-[background-color,transform,box-shadow] duration-150 hover:bg-accent-hover active:translate-y-px active:shadow-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
						>
							<span className="mb-0.5 grid size-9 place-items-center rounded-lg bg-accent-fg/15">
								<ImagePlus size={19} aria-hidden />
							</span>
							<span className="text-sm leading-tight font-bold">Choose photo</span>
							<span className="text-[11px] leading-tight text-accent-fg/80">Library or files</span>
						</button>
						<button
							type="button"
							onClick={() => cameraRef.current?.click()}
							aria-describedby="receipt-photo-note"
							className="flex min-h-24 flex-col items-center justify-center gap-1 rounded-xl border border-control bg-card px-3 py-3.5 text-center text-ink transition-[background-color,border-color,transform] duration-150 hover:border-accent hover:bg-accent-soft active:translate-y-px focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
						>
							<span className="mb-0.5 grid size-9 place-items-center rounded-lg bg-accent-soft text-accent">
								<Camera size={19} aria-hidden />
							</span>
							<span className="text-sm leading-tight font-bold">Take photo</span>
							<span className="text-[11px] leading-tight text-muted">Open camera</span>
						</button>
					</div>

					{/* Pointer/desktop devices: single browse + drag-and-drop CTA */}
					<button
						type="button"
						onClick={() => galleryRef.current?.click()}
						onDragOver={(e) => {
							e.preventDefault();
							setDragOver(true);
						}}
						onDragLeave={() => setDragOver(false)}
						onDrop={(e) => {
							e.preventDefault();
							setDragOver(false);
							onFileChange(e.dataTransfer.files?.[0] ?? null);
						}}
						aria-describedby="receipt-photo-note"
						className={`${primaryButton} min-h-14 justify-start gap-3 pointer-coarse:hidden ${dragOver ? "bg-accent-hover ring-2 ring-accent ring-offset-2 ring-offset-canvas" : ""}`}
					>
						<span className="grid size-8 shrink-0 place-items-center rounded-lg bg-accent-fg/15">
							<ImagePlus size={18} aria-hidden />
						</span>
						{dragOver ? "Drop receipt photo to scan" : "Upload receipt photo"}
						<ArrowRight size={17} className="ml-auto shrink-0" aria-hidden />
					</button>

					<p id="receipt-photo-note" className="mt-2.5 text-sm leading-relaxed text-muted">
						<span className="hidden pointer-coarse:inline">Pick an existing photo or snap the bill right now to extract items and currency.</span>
						<span className="pointer-coarse:hidden">Drag a receipt image here or click to browse (JPG, PNG, or HEIC).</span>
					</p>

					<button
						type="button"
						disabled={!hostName.trim()}
						onClick={() => beginSampleParse("sample-friday-dinner.jpg")}
						className={`${secondaryButton} mt-4 min-h-14 w-full justify-start gap-3`}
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
				<form id={reviewForm} className="animate-fade-up mt-4" onSubmit={(event) => {
					event.preventDefault();
					void openRoom();
				}}>
					<HostReviewForm draft={draft} onChange={setDraft} />
					{error ? (
						<p className="mb-4 rounded-lg border border-warn/50 bg-warn-soft p-3 text-sm font-medium text-warn-fg" role="alert">
							{error}
						</p>
					) : null}
					<div className="sticky bottom-0 z-10 -mx-4 border-t border-border bg-canvas/95 px-4 pt-2.5 pb-[max(.75rem,env(safe-area-inset-bottom))] backdrop-blur-sm">
						<div className="mb-2 flex items-center justify-between gap-2 text-xs">
							{reviewFlagged > 0 ? (
								<span className="inline-flex items-center gap-1.5 font-semibold text-warn-fg">
									<AlertTriangle className="size-3.5 shrink-0" aria-hidden />
									{reviewFlagged === 1
										? "1 line to check"
										: `${reviewFlagged} lines to check`}
								</span>
							) : reviewMismatch ? (
								<span className="inline-flex items-center gap-1.5 font-semibold text-warn-fg">
									<AlertTriangle className="size-3.5 shrink-0" aria-hidden />
									Total differs from printed
								</span>
							) : (
								<span className="inline-flex items-center gap-1.5 font-semibold text-accent">
									<CircleCheck className="size-3.5 shrink-0" aria-hidden />
									Ready to open room
								</span>
							)}
							<span className="text-muted">
								Total{" "}
								<Money
									amount={reviewTotal}
									currency={draft.currency}
									className="text-sm font-bold text-ink"
								/>
							</span>
						</div>
						<div className="flex items-center gap-2">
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
					</div>
				</form>
			) : null}

			{step === "share" && created ? (
				<section className="animate-fade-up mt-6 space-y-6">
					{error ? (
						<p
							className="flex items-start gap-2 rounded-xl border border-warn/50 bg-warn-soft p-3 text-sm font-medium text-warn-fg"
							role="alert"
						>
							<AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />
							<span>{error}</span>
						</p>
					) : null}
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
