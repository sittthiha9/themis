import {
	AlertTriangle,
	Banknote,
	Check,
	ChevronDown,
	LoaderCircle,
	PencilLine,
	Plus,
	QrCode,
	Smartphone,
	Trash2,
	Upload,
	X,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import QRCode from "react-qr-code";
import {
	MAX_PAYMENT_METHODS,
	type PromptPayMethod,
} from "../../../shared/payment";
import {
	canAttachMore,
	compressImageToDataUrl,
	draftFromSaved,
	loadPaymentWallet,
	removePaymentWalletMethod,
	savedWalletDetail,
	type DraftPaymentMethod,
	type SavedPaymentMethod,
	upsertPaymentWalletMethod,
} from "../lib/paymentWallet";
import { buildPromptPayPayload } from "../lib/promptPay";
import { primaryButton, secondaryButton } from "./ReceiptDesign";

type Props = {
	methods: DraftPaymentMethod[];
	onChange: (next: DraftPaymentMethod[]) => void;
	compact?: boolean;
};

type EditorMode = "idle" | "promptpay" | "manual" | "uploaded_qr";
type TargetType = PromptPayMethod["targetType"];

type FieldErrors = Record<string, string>;

const fieldBase =
	"min-h-10 w-full rounded-lg border bg-card px-3 text-sm text-ink placeholder:text-muted/70 transition-colors duration-150 focus:outline-none focus:ring-2";
const fieldNormal = `${fieldBase} border-border/85 hover:border-control focus:border-accent focus:ring-accent/20`;
const fieldError = `${fieldBase} border-warn focus:border-warn focus:ring-warn/25`;

const PROMPTPAY_TYPES: ReadonlyArray<{
	value: TargetType;
	label: string;
	placeholder: string;
	hint: string;
	digits: number;
	inputMode: "tel" | "numeric";
}> = [
	{
		value: "MSISDN",
		label: "Mobile",
		placeholder: "081-234-5678",
		hint: "10 digits",
		digits: 10,
		inputMode: "tel",
	},
	{
		value: "NATID",
		label: "National ID",
		placeholder: "1-2345-67890-12-3",
		hint: "13 digits",
		digits: 13,
		inputMode: "numeric",
	},
	{
		value: "EWALLETID",
		label: "E-Wallet",
		placeholder: "15-digit e-wallet ID",
		hint: "15 digits",
		digits: 15,
		inputMode: "numeric",
	},
];

const QR_PRESETS = ["KPay", "WavePay", "PromptPay", "PayNow", "MMQR"] as const;
const BANK_PRESETS = ["KBank", "SCB", "KBZPay", "PayNow", "Maybank"] as const;

function cleanDigits(raw: string): string {
	return raw.replace(/[\s-]/g, "");
}

function FieldError({ message }: { message?: string }) {
	if (!message) return null;
	return (
		<span className="mt-1 block text-[11px] font-medium text-warn-fg" role="alert">
			{message}
		</span>
	);
}

type SuggestionInputProps = {
	inputRef?: React.RefObject<HTMLInputElement | null>;
	value: string;
	onChange: (value: string) => void;
	onEnter?: (event: React.KeyboardEvent) => void;
	suggestions: readonly string[];
	placeholder: string;
	ariaLabel: string;
	maxLength: number;
	invalid?: boolean;
};

/** Free-text input with an on-demand dropdown menu (no pill clutter at rest). */
function SuggestionInput({
	inputRef,
	value,
	onChange,
	onEnter,
	suggestions,
	placeholder,
	ariaLabel,
	maxLength,
	invalid = false,
}: SuggestionInputProps) {
	const [open, setOpen] = useState(false);
	const [activeIndex, setActiveIndex] = useState(-1);
	const rootRef = useRef<HTMLDivElement>(null);

	const query = value.trim().toLowerCase();
	const exactMatch = suggestions.some((item) => item.toLowerCase() === query);
	const filtered =
		!query || exactMatch
			? suggestions
			: suggestions.filter((item) => item.toLowerCase().includes(query));

	useEffect(() => {
		if (!open) return;
		function onPointerDown(event: MouseEvent | PointerEvent) {
			if (!rootRef.current?.contains(event.target as Node)) {
				setOpen(false);
			}
		}
		document.addEventListener("pointerdown", onPointerDown);
		return () => document.removeEventListener("pointerdown", onPointerDown);
	}, [open]);

	function pick(item: string) {
		onChange(item);
		setOpen(false);
		setActiveIndex(-1);
		inputRef?.current?.focus();
	}

	return (
		<div ref={rootRef} className="relative">
			<input
				ref={inputRef}
				type="text"
				role="combobox"
				aria-autocomplete="list"
				aria-expanded={open && filtered.length > 0}
				aria-label={ariaLabel}
				aria-invalid={invalid ? true : undefined}
				value={value}
				maxLength={maxLength}
				placeholder={placeholder}
				onChange={(e) => {
					onChange(e.target.value);
					setOpen(true);
					setActiveIndex(-1);
				}}
				onKeyDown={(e) => {
					if (e.key === "ArrowDown" && filtered.length > 0) {
						e.preventDefault();
						setOpen(true);
						setActiveIndex((i) => (i + 1) % filtered.length);
						return;
					}
					if (e.key === "ArrowUp" && filtered.length > 0) {
						e.preventDefault();
						setOpen(true);
						setActiveIndex((i) => (i <= 0 ? filtered.length - 1 : i - 1));
						return;
					}
					if (e.key === "Escape" && open) {
						e.preventDefault();
						e.stopPropagation();
						e.nativeEvent.stopImmediatePropagation();
						setOpen(false);
						setActiveIndex(-1);
						return;
					}
					if (e.key === "Enter" && open && activeIndex >= 0 && filtered[activeIndex]) {
						e.preventDefault();
						e.stopPropagation();
						pick(filtered[activeIndex]);
						return;
					}
					onEnter?.(e);
				}}
				className={`${invalid ? fieldError : fieldNormal} pr-9`}
			/>
			<button
				type="button"
				tabIndex={-1}
				aria-label={`Show ${ariaLabel.toLowerCase()} suggestions`}
				aria-expanded={open}
				onClick={() => {
					setOpen((v) => !v);
					setActiveIndex(-1);
					inputRef?.current?.focus();
				}}
				className="absolute inset-y-0 right-0 grid w-9 place-items-center text-muted transition-colors duration-150 hover:text-ink"
			>
				<ChevronDown
					className={`size-4 transition-transform duration-150 ${
						open ? "rotate-180 text-accent" : ""
					}`}
					aria-hidden
				/>
			</button>

			{open && filtered.length > 0 ? (
				<ul
					role="listbox"
					aria-label={`${ariaLabel} suggestions`}
					className="animate-toast-in absolute top-[calc(100%+0.3rem)] right-0 left-0 z-30 overflow-hidden rounded-xl border border-border/90 bg-surface p-1 shadow-[0_14px_30px_-12px_rgb(9_24_27/.45)]"
				>
					{filtered.map((item, idx) => {
						const selected = item.toLowerCase() === query;
						const highlighted = idx === activeIndex;
						return (
							<li key={item}>
								<button
									type="button"
									role="option"
									aria-selected={selected}
									onMouseDown={(e) => e.preventDefault()}
									onClick={() => pick(item)}
									className={`flex min-h-9 w-full items-center justify-between gap-2 rounded-lg px-2.5 text-left text-sm transition-colors duration-100 ${
										selected
											? "bg-accent-soft font-semibold text-accent"
											: highlighted
												? "bg-field text-ink"
												: "text-ink hover:bg-field"
									}`}
								>
									<span>{item}</span>
									{selected ? (
										<Check className="size-3.5 shrink-0 text-accent" aria-hidden />
									) : null}
								</button>
							</li>
						);
					})}
				</ul>
			) : null}
		</div>
	);
}

export function PaymentMethodsEditor({ methods, onChange }: Props) {
	const fileInputRef = useRef<HTMLInputElement>(null);
	const ppTargetRef = useRef<HTMLInputElement>(null);
	const manBankRef = useRef<HTMLInputElement>(null);
	const qrLabelRef = useRef<HTMLInputElement>(null);

	const [wallet, setWallet] = useState(() => loadPaymentWallet());
	const [mode, setMode] = useState<EditorMode>("idle");
	const [editingId, setEditingId] = useState<string | null>(null);
	const [busy, setBusy] = useState(false);
	const [dragOver, setDragOver] = useState(false);
	const [showOptional, setShowOptional] = useState(false);
	const [errors, setErrors] = useState<FieldErrors>({});
	const [bannerError, setBannerError] = useState<string | null>(null);

	const [ppLabel, setPpLabel] = useState("PromptPay");
	const [ppTarget, setPpTarget] = useState("");
	const [ppTargetType, setPpTargetType] = useState<TargetType>("MSISDN");
	const [ppName, setPpName] = useState("");

	const [manLabel, setManLabel] = useState("");
	const [manBank, setManBank] = useState("");
	const [manName, setManName] = useState("");
	const [manNumber, setManNumber] = useState("");
	const [manNote, setManNote] = useState("");

	const [qrLabel, setQrLabel] = useState("");
	const [qrName, setQrName] = useState("");
	const [qrNumber, setQrNumber] = useState("");
	const [qrNote, setQrNote] = useState("");
	const [qrPreview, setQrPreview] = useState<string | null>(null);
	const [qrR2Key, setQrR2Key] = useState("");

	const attachedIds = new Set(methods.map((m) => m.id));
	const full = !canAttachMore(methods.length);
	const activePpType =
		PROMPTPAY_TYPES.find((t) => t.value === ppTargetType) ?? PROMPTPAY_TYPES[0]!;

	// Focus the primary input whenever an editor panel opens.
	useEffect(() => {
		if (mode === "promptpay") ppTargetRef.current?.focus();
		else if (mode === "manual") manBankRef.current?.focus();
		else if (mode === "uploaded_qr") qrLabelRef.current?.focus();
	}, [mode]);

	// Close the open sub-form on Escape (without closing parent sheets).
	const closeEditorRef = useRef<() => void>(() => {});
	useEffect(() => {
		if (mode === "idle") return;
		function onKey(event: KeyboardEvent) {
			if (event.key !== "Escape") return;
			event.stopPropagation();
			closeEditorRef.current();
		}
		document.addEventListener("keydown", onKey);
		return () => document.removeEventListener("keydown", onKey);
	}, [mode]);

	// Live PromptPay QR verification when the user enters a complete ID.
	const ppDigits = cleanDigits(ppTarget);
	const ppLiveQr = useMemo(() => {
		if (mode !== "promptpay") return null;
		if (!/^\d+$/.test(ppDigits) || ppDigits.length !== activePpType.digits) {
			return null;
		}
		try {
			return buildPromptPayPayload(
				{
					id: "preview",
					type: "promptpay",
					label: "PromptPay",
					target: ppDigits,
					targetType: ppTargetType,
				},
				{ currency: "THB", amountMinor: 0 },
			).payload;
		} catch {
			return null;
		}
	}, [mode, ppDigits, ppTargetType, activePpType.digits]);

	function clearFieldError(key: string) {
		setErrors((prev) => {
			if (!prev[key]) return prev;
			const next = { ...prev };
			delete next[key];
			return next;
		});
		if (bannerError) setBannerError(null);
	}

	function resetForms() {
		setPpLabel("PromptPay");
		setPpTarget("");
		setPpTargetType("MSISDN");
		setPpName("");
		setManLabel("");
		setManBank("");
		setManName("");
		setManNumber("");
		setManNote("");
		setQrLabel("");
		setQrName("");
		setQrNumber("");
		setQrNote("");
		setQrPreview(null);
		setQrR2Key("");
		setEditingId(null);
		setShowOptional(false);
		setDragOver(false);
		setErrors({});
		setBannerError(null);
	}

	function closeEditor() {
		setMode("idle");
		resetForms();
	}
	closeEditorRef.current = closeEditor;

	function openAdd(nextMode: Exclude<EditorMode, "idle">) {
		resetForms();
		setMode(nextMode);
	}

	function openEdit(method: DraftPaymentMethod) {
		resetForms();
		setEditingId(method.id);
		if (method.type === "promptpay") {
			setPpLabel(method.label);
			setPpTargetType(method.targetType);
			setPpTarget(method.target);
			setPpName(method.accountName ?? "");
			setShowOptional(Boolean(method.accountName || method.label !== "PromptPay"));
			setMode("promptpay");
		} else if (method.type === "manual") {
			setManLabel(method.label);
			setManBank(method.bankOrWallet);
			setManName(method.accountName);
			setManNumber(method.accountNumber);
			setManNote(method.note ?? "");
			setShowOptional(Boolean(method.note || method.label !== method.bankOrWallet));
			setMode("manual");
		} else {
			setQrLabel(method.label);
			setQrName(method.accountName ?? "");
			setQrNumber(method.accountNumber ?? "");
			setQrNote(method.note ?? "");
			setQrPreview(method.previewDataUrl ?? null);
			setQrR2Key(method.r2Key);
			setShowOptional(
				Boolean(method.accountName || method.accountNumber || method.note),
			);
			setMode("uploaded_qr");
		}
	}

	function attachSaved(saved: SavedPaymentMethod) {
		if (attachedIds.has(saved.id)) return;
		if (full) {
			setBannerError(`At most ${MAX_PAYMENT_METHODS} methods per room.`);
			return;
		}
		setBannerError(null);
		onChange([...methods, draftFromSaved(saved)]);
	}

	function detach(id: string) {
		if (editingId === id) closeEditor();
		onChange(methods.filter((m) => m.id !== id));
	}

	function deleteFromWallet(id: string) {
		setWallet(removePaymentWalletMethod(id));
	}

	function saveMethod(saved: SavedPaymentMethod) {
		setWallet(upsertPaymentWalletMethod(saved));
		const nextDraft = draftFromSaved(saved);
		if (editingId) {
			onChange(methods.map((m) => (m.id === editingId ? nextDraft : m)));
		} else if (!attachedIds.has(saved.id)) {
			if (full) {
				setBannerError(`At most ${MAX_PAYMENT_METHODS} methods per room.`);
				return;
			}
			onChange([...methods, nextDraft]);
		}
		closeEditor();
	}

	function submitPromptPay() {
		const nextErrors: FieldErrors = {};
		const cleaned = cleanDigits(ppTarget);
		if (!cleaned) {
			nextErrors.ppTarget = `Enter your ${activePpType.label.toLowerCase()} ID.`;
		} else if (!/^\d+$/.test(cleaned)) {
			nextErrors.ppTarget = "Digits only (spaces and dashes are ignored).";
		} else if (cleaned.length !== activePpType.digits) {
			nextErrors.ppTarget = `Expected ${activePpType.digits} digits (got ${cleaned.length}).`;
		} else {
			try {
				buildPromptPayPayload(
					{
						id: "validate",
						type: "promptpay",
						label: "PromptPay",
						target: cleaned,
						targetType: ppTargetType,
					},
					{ currency: "THB", amountMinor: 0 },
				);
			} catch {
				nextErrors.ppTarget = "That doesn’t look like a valid PromptPay ID.";
			}
		}

		if (Object.keys(nextErrors).length > 0) {
			setErrors(nextErrors);
			return;
		}

		saveMethod({
			id: editingId ?? crypto.randomUUID(),
			type: "promptpay",
			label: ppLabel.trim() || "PromptPay",
			target: cleaned,
			targetType: ppTargetType,
			accountName: ppName.trim() || undefined,
		});
	}

	function submitManual() {
		const nextErrors: FieldErrors = {};
		const bankOrWallet = manBank.trim();
		const accountName = manName.trim();
		const accountNumber = manNumber.trim();
		if (!bankOrWallet) nextErrors.manBank = "Enter a bank or wallet name.";
		if (!accountName) nextErrors.manName = "Enter the account holder’s name.";
		if (!accountNumber) nextErrors.manNumber = "Enter the account or phone number.";

		if (Object.keys(nextErrors).length > 0) {
			setErrors(nextErrors);
			return;
		}

		saveMethod({
			id: editingId ?? crypto.randomUUID(),
			type: "manual",
			label: manLabel.trim() || bankOrWallet,
			bankOrWallet,
			accountName,
			accountNumber,
			note: manNote.trim() || undefined,
		});
	}

	function submitQr() {
		const nextErrors: FieldErrors = {};
		if (!qrPreview && !qrR2Key) {
			nextErrors.qrImage = "Upload a QR screenshot first.";
		}
		if (Object.keys(nextErrors).length > 0) {
			setErrors(nextErrors);
			return;
		}

		if (qrPreview) {
			saveMethod({
				id: editingId ?? crypto.randomUUID(),
				type: "uploaded_qr",
				label: qrLabel.trim() || "QR",
				r2Key: "",
				previewDataUrl: qrPreview,
				accountName: qrName.trim() || undefined,
				accountNumber: qrNumber.trim() || undefined,
				note: qrNote.trim() || undefined,
			});
			return;
		}

		// Editing an already-uploaded room QR without replacing the image.
		const updated: DraftPaymentMethod = {
			id: editingId ?? crypto.randomUUID(),
			type: "uploaded_qr",
			label: qrLabel.trim() || "QR",
			r2Key: qrR2Key,
			accountName: qrName.trim() || undefined,
			accountNumber: qrNumber.trim() || undefined,
			note: qrNote.trim() || undefined,
		};
		onChange(methods.map((m) => (m.id === editingId ? updated : m)));
		closeEditor();
	}

	function handleEnter(event: React.KeyboardEvent, submit: () => void) {
		if (event.key !== "Enter") return;
		event.preventDefault();
		event.stopPropagation();
		submit();
	}

	async function onQrFile(file: File | null) {
		if (!file) return;
		if (!file.type.startsWith("image/")) {
			setErrors((prev) => ({ ...prev, qrImage: "Please choose an image file." }));
			return;
		}
		setBusy(true);
		clearFieldError("qrImage");
		try {
			const { dataUrl } = await compressImageToDataUrl(file);
			setQrPreview(dataUrl);
			setQrR2Key("");
		} catch {
			setErrors((prev) => ({
				...prev,
				qrImage: "Could not read or compress that image.",
			}));
		} finally {
			setBusy(false);
		}
	}

	return (
		<section className="space-y-3" aria-label="Payment methods">
			{/* Header */}
			<div className="flex items-start justify-between gap-3">
				<div className="min-w-0">
					<h3 className="font-display text-lg leading-tight font-medium tracking-tight text-ink">
						Payment methods
					</h3>
					<p className="mt-0.5 text-xs text-muted">
						Optional · Private to this room, auto-deletes in 24h
					</p>
				</div>
				<span
					className={`shrink-0 rounded-full border px-2 py-0.5 font-money text-[11px] font-semibold ${
						methods.length > 0
							? "border-accent/25 bg-accent-soft text-accent"
							: "border-border/80 bg-field text-muted"
					}`}
				>
					{methods.length}/{MAX_PAYMENT_METHODS}
				</span>
			</div>

			{/* Attached methods (with inline edit + delete) */}
			{methods.length > 0 ? (
				<ul className="space-y-1.5">
					{methods.map((method) => (
						<li
							key={method.id}
							className={`flex items-center gap-2.5 rounded-xl border px-2.5 py-2 transition-colors duration-150 ${
								editingId === method.id
									? "border-accent/50 bg-accent-soft/45"
									: "border-border/80 bg-field/45"
							}`}
						>
							<span className="grid size-8 shrink-0 place-items-center rounded-lg bg-accent-soft text-accent">
								{method.type === "promptpay" ? (
									<Smartphone className="size-4" aria-hidden />
								) : method.type === "uploaded_qr" ? (
									<QrCode className="size-4" aria-hidden />
								) : (
									<Banknote className="size-4" aria-hidden />
								)}
							</span>
							<div className="min-w-0 flex-1">
								<p className="truncate text-sm leading-tight font-semibold text-ink">
									{method.label}
								</p>
								<p className="mt-0.5 truncate font-money text-[11px] text-muted">
									{method.type === "promptpay"
										? method.target
										: method.type === "manual"
											? `${method.bankOrWallet} · ${method.accountNumber}`
											: method.accountNumber || "Uploaded QR image"}
								</p>
							</div>
							<div className="flex shrink-0 items-center gap-0.5">
								<button
									type="button"
									aria-label={`Edit ${method.label}`}
									title="Edit"
									onClick={() => openEdit(method)}
									className="grid size-8 place-items-center rounded-lg text-muted/75 transition-colors duration-150 hover:bg-accent-soft hover:text-accent"
								>
									<PencilLine className="size-3.5" aria-hidden />
								</button>
								<button
									type="button"
									aria-label={`Remove ${method.label}`}
									title="Remove"
									onClick={() => detach(method.id)}
									className="grid size-8 place-items-center rounded-lg text-muted/70 transition-colors duration-150 hover:bg-warn-soft/75 hover:text-warn-fg"
								>
									<Trash2 className="size-3.5" aria-hidden />
								</button>
							</div>
						</li>
					))}
				</ul>
			) : null}

			{/* Saved wallet quick-attach (distinguishable rows with delete) */}
			{wallet.length > 0 && mode === "idle" ? (
				<div className="space-y-1.5">
					<p className="text-[11px] font-semibold tracking-[0.06em] text-muted uppercase">
						Saved wallet
					</p>
					<ul className="divide-y divide-border/70 overflow-hidden rounded-xl border border-border/75 bg-card">
						{wallet.map((saved) => {
							const attached = attachedIds.has(saved.id);
							const detail = savedWalletDetail(saved);
							return (
								<li
									key={saved.id}
									className="flex items-center gap-2.5 px-2.5 py-2"
								>
									<span className="grid size-7 shrink-0 place-items-center rounded-lg bg-field text-accent">
										{saved.type === "promptpay" ? (
											<Smartphone className="size-3.5" aria-hidden />
										) : saved.type === "uploaded_qr" ? (
											<QrCode className="size-3.5" aria-hidden />
										) : (
											<Banknote className="size-3.5" aria-hidden />
										)}
									</span>
									<div className="min-w-0 flex-1">
										<p className="truncate text-xs leading-tight font-semibold text-ink">
											{saved.label}
										</p>
										<p className="mt-0.5 truncate font-money text-[11px] leading-tight text-muted">
											{detail}
										</p>
									</div>
									<button
										type="button"
										disabled={attached || (full && !attached)}
										onClick={() => attachSaved(saved)}
										className={`inline-flex min-h-7 shrink-0 items-center gap-1 rounded-lg px-2.5 text-xs font-semibold transition-colors duration-150 ${
											attached
												? "bg-accent-soft text-accent"
												: "border border-border/80 bg-field text-ink hover:border-accent hover:bg-accent-soft hover:text-accent disabled:opacity-45"
										}`}
									>
										{attached ? (
											<>
												<Check className="size-3" aria-hidden />
												Added
											</>
										) : (
											<>
												<Plus className="size-3 text-accent" aria-hidden />
												Use
											</>
										)}
									</button>
									<button
										type="button"
										aria-label={`Delete saved ${saved.label} (${detail})`}
										title="Delete from saved wallet"
										onClick={() => deleteFromWallet(saved.id)}
										className="grid size-7 shrink-0 place-items-center rounded-lg text-muted/65 transition-colors duration-150 hover:bg-warn-soft/75 hover:text-warn-fg"
									>
										<Trash2 className="size-3.5" aria-hidden />
									</button>
								</li>
							);
						})}
					</ul>
				</div>
			) : null}

			{/* Symmetric 3-tile picker */}
			{mode === "idle" ? (
				<div className="grid grid-cols-3 gap-2">
					{(
						[
							{
								id: "promptpay",
								label: "PromptPay",
								hint: "Auto QR",
								Icon: Smartphone,
							},
							{
								id: "uploaded_qr",
								label: "QR image",
								hint: "Upload photo",
								Icon: QrCode,
							},
							{
								id: "manual",
								label: "Bank info",
								hint: "Account no.",
								Icon: Banknote,
							},
						] as const
					).map(({ id, label, hint, Icon }) => (
						<button
							key={id}
							type="button"
							disabled={full}
							onClick={() => openAdd(id)}
							className="group flex flex-col items-center justify-center gap-1 rounded-xl border border-border/80 bg-field/55 px-1.5 py-2.5 text-center transition-colors duration-150 enabled:hover:border-accent/45 enabled:hover:bg-accent-soft/55 disabled:cursor-not-allowed disabled:opacity-45"
						>
							<span className="mb-0.5 grid size-8 place-items-center rounded-lg bg-card text-accent ring-1 ring-border/70 transition-colors duration-150 group-enabled:group-hover:bg-accent group-enabled:group-hover:text-accent-fg group-enabled:group-hover:ring-accent">
								<Icon className="size-4" aria-hidden />
							</span>
							<span className="text-xs leading-tight font-semibold whitespace-nowrap text-ink">
								{label}
							</span>
							<span className="text-[10.5px] leading-tight whitespace-nowrap text-muted">
								{hint}
							</span>
						</button>
					))}
				</div>
			) : null}

			{/* 1. PromptPay form with segmented ID type + live QR verification */}
			{mode === "promptpay" ? (
				<div
					role="group"
					aria-label={editingId ? "Edit PromptPay" : "Add PromptPay"}
					className="animate-toast-in space-y-3 rounded-2xl border border-border bg-field/45 p-3.5"
				>
					<div className="flex items-start justify-between gap-2">
						<div>
							<span className="inline-flex items-center gap-1.5 text-sm font-semibold text-ink">
								<Smartphone className="size-4 text-accent" aria-hidden />
								{editingId ? "Edit PromptPay" : "Add PromptPay"}
							</span>
							<p className="mt-0.5 text-xs leading-snug text-muted">
								Generates a QR with each guest’s exact THB amount.
							</p>
						</div>
						<button
							type="button"
							aria-label="Close PromptPay form"
							onClick={closeEditor}
							className="grid size-7 shrink-0 place-items-center rounded-md text-muted hover:bg-card hover:text-ink"
						>
							<X className="size-4" aria-hidden />
						</button>
					</div>

					{/* Segmented ID type selector */}
					<div
						role="group"
						aria-label="PromptPay ID type"
						className="grid grid-cols-3 gap-1 rounded-xl border border-border/75 bg-card/75 p-1"
					>
						{PROMPTPAY_TYPES.map((item) => {
							const active = ppTargetType === item.value;
							return (
								<button
									key={item.value}
									type="button"
									aria-pressed={active}
									onClick={() => {
										setPpTargetType(item.value);
										clearFieldError("ppTarget");
									}}
									className={`min-h-8 rounded-lg px-1.5 text-xs whitespace-nowrap transition-[background-color,color,box-shadow] duration-150 ${
										active
											? "bg-accent-soft font-semibold text-accent shadow-xs ring-1 ring-accent/25"
											: "font-medium text-muted hover:text-ink"
									}`}
								>
									{item.label}
								</button>
							);
						})}
					</div>

					<label className="block text-xs">
						<span className="mb-1 flex items-baseline justify-between gap-2">
							<span className="font-semibold text-ink">
								{activePpType.label} ID
							</span>
							<span className="font-money text-[11px] text-muted">
								{ppDigits.length}/{activePpType.digits} digits
							</span>
						</span>
						<input
							ref={ppTargetRef}
							value={ppTarget}
							maxLength={64}
							inputMode={activePpType.inputMode}
							placeholder={activePpType.placeholder}
							aria-invalid={errors.ppTarget ? true : undefined}
							onChange={(e) => {
								setPpTarget(e.target.value);
								clearFieldError("ppTarget");
							}}
							onKeyDown={(e) => handleEnter(e, submitPromptPay)}
							className={`${errors.ppTarget ? fieldError : fieldNormal} font-money tracking-wide`}
						/>
						<FieldError message={errors.ppTarget} />
					</label>

					{/* Live QR verification preview */}
					{ppLiveQr ? (
						<div className="flex items-center gap-3 rounded-xl border border-accent/25 bg-card p-2.5">
							<div className="shrink-0 rounded-lg border border-border/60 bg-white p-1.5">
								<QRCode
									value={ppLiveQr}
									size={56}
									level="M"
									title="PromptPay QR preview"
								/>
							</div>
							<div className="min-w-0">
								<p className="inline-flex items-center gap-1 text-xs font-semibold text-accent">
									<Check className="size-3.5 shrink-0" aria-hidden />
									Valid PromptPay QR
								</p>
								<p className="mt-0.5 text-[11px] leading-snug text-muted">
									Guests scan this with their exact THB share locked in.
								</p>
							</div>
						</div>
					) : null}

					{/* Optional fields accordion */}
					<button
						type="button"
						aria-expanded={showOptional}
						onClick={() => setShowOptional((v) => !v)}
						className="inline-flex items-center gap-1 text-xs font-semibold text-muted hover:text-ink"
					>
						<ChevronDown
							className={`size-3.5 transition-transform duration-150 ${
								showOptional ? "rotate-180" : ""
							}`}
							aria-hidden
						/>
						{showOptional
							? "Hide optional details"
							: "Add display label or account name"}
					</button>

					{showOptional ? (
						<div className="grid grid-cols-2 gap-2">
							<label className="block text-xs">
								<span className="mb-1 block font-semibold text-muted">
									Label
								</span>
								<input
									value={ppLabel}
									maxLength={40}
									onChange={(e) => setPpLabel(e.target.value)}
									onKeyDown={(e) => handleEnter(e, submitPromptPay)}
									placeholder="PromptPay"
									className={fieldNormal}
								/>
							</label>
							<label className="block text-xs">
								<span className="mb-1 block font-semibold text-muted">
									Account name
								</span>
								<input
									value={ppName}
									maxLength={80}
									onChange={(e) => setPpName(e.target.value)}
									onKeyDown={(e) => handleEnter(e, submitPromptPay)}
									placeholder="Optional"
									className={fieldNormal}
								/>
							</label>
						</div>
					) : null}

					<div className="flex gap-2 pt-1">
						<button
							type="button"
							className={`${secondaryButton} min-h-10 px-3.5 text-xs`}
							onClick={closeEditor}
						>
							Cancel
						</button>
						<button
							type="button"
							onClick={submitPromptPay}
							className={`${primaryButton} min-h-10 flex-1 text-xs`}
						>
							{editingId ? "Save changes" : "Save & attach"}
						</button>
					</div>
				</div>
			) : null}

			{/* 2. QR image form with quick preset pills, drag-and-drop, and collapsible optional fields */}
			{mode === "uploaded_qr" ? (
				<div
					role="group"
					aria-label={editingId ? "Edit QR image" : "Upload QR image"}
					className="animate-toast-in space-y-3 rounded-2xl border border-border bg-field/45 p-3.5"
				>
					<div className="flex items-start justify-between gap-2">
						<div>
							<span className="inline-flex items-center gap-1.5 text-sm font-semibold text-ink">
								<QrCode className="size-4 text-accent" aria-hidden />
								{editingId ? "Edit QR image" : "Upload QR image"}
							</span>
							<p className="mt-0.5 text-xs leading-snug text-muted">
								Upload any banking app’s QR screenshot (static).
							</p>
						</div>
						<button
							type="button"
							aria-label="Close QR upload form"
							onClick={closeEditor}
							className="grid size-7 shrink-0 place-items-center rounded-md text-muted hover:bg-card hover:text-ink"
						>
							<X className="size-4" aria-hidden />
						</button>
					</div>

					{/* App / label combobox (no pill clutter) */}
					<div>
						<span className="mb-1 block text-xs font-semibold text-ink">
							App / label
						</span>
						<SuggestionInput
							inputRef={qrLabelRef}
							value={qrLabel}
							onChange={setQrLabel}
							onEnter={(e) => handleEnter(e, submitQr)}
							suggestions={QR_PRESETS}
							placeholder="e.g. KPay, WavePay, PayNow"
							ariaLabel="QR label"
							maxLength={40}
						/>
					</div>

					{/* Drag-and-drop QR uploader */}
					<div>
						<span className="mb-1 block text-xs font-semibold text-ink">
							QR screenshot
						</span>
						<input
							ref={fileInputRef}
							type="file"
							accept="image/*"
							disabled={busy}
							onChange={(e) => {
								void onQrFile(e.target.files?.[0] ?? null);
								e.currentTarget.value = "";
							}}
							className="sr-only"
						/>
						{qrPreview ? (
							<div className="flex items-center gap-3 rounded-xl border border-accent/25 bg-card p-2.5">
								<img
									src={qrPreview}
									alt="QR preview"
									className="size-16 shrink-0 rounded-lg border border-border/60 bg-white object-contain p-1"
								/>
								<div className="min-w-0 flex-1">
									<p className="inline-flex items-center gap-1 text-xs font-semibold text-accent">
										<Check className="size-3.5 shrink-0" aria-hidden />
										QR image ready
									</p>
									<div className="mt-1.5 flex items-center gap-3">
										<button
											type="button"
											disabled={busy}
											onClick={() => fileInputRef.current?.click()}
											className="inline-flex items-center gap-1 text-xs font-semibold text-ink hover:text-accent"
										>
											<Upload className="size-3.5" aria-hidden />
											Replace
										</button>
										<button
											type="button"
											onClick={() => {
												setQrPreview(null);
												setQrR2Key("");
											}}
											className="inline-flex items-center gap-1 text-xs font-semibold text-muted hover:text-warn-fg"
										>
											<Trash2 className="size-3.5" aria-hidden />
											Remove
										</button>
									</div>
								</div>
							</div>
						) : qrR2Key ? (
							<div className="flex items-center justify-between gap-3 rounded-xl border border-border bg-card px-3 py-2.5">
								<span className="inline-flex items-center gap-2 text-xs font-semibold text-ink">
									<QrCode className="size-4 text-accent" aria-hidden />
									Existing QR attached
								</span>
								<button
									type="button"
									disabled={busy}
									onClick={() => fileInputRef.current?.click()}
									className="text-xs font-semibold text-accent hover:underline"
								>
									Replace
								</button>
							</div>
						) : (
							<button
								type="button"
								disabled={busy}
								onClick={() => fileInputRef.current?.click()}
								onDragOver={(e) => {
									e.preventDefault();
									setDragOver(true);
								}}
								onDragLeave={() => setDragOver(false)}
								onDrop={(e) => {
									e.preventDefault();
									setDragOver(false);
									void onQrFile(e.dataTransfer.files?.[0] ?? null);
								}}
								className={`flex min-h-22 w-full flex-col items-center justify-center gap-1 rounded-xl border border-dashed px-3 py-3 text-center transition-colors duration-150 disabled:opacity-55 ${
									errors.qrImage
										? "border-warn bg-warn-soft/35"
										: dragOver
											? "border-accent bg-accent-soft/65"
											: "border-control/75 bg-card/75 hover:border-accent hover:bg-accent-soft/40"
								}`}
							>
								{busy ? (
									<LoaderCircle
										className="size-5 animate-spin text-accent"
										aria-hidden
									/>
								) : (
									<Upload className="size-5 text-accent" aria-hidden />
								)}
								<span className="text-xs font-semibold text-ink">
									{busy
										? "Compressing image…"
										: dragOver
											? "Drop screenshot here"
											: "Tap or drop QR screenshot"}
								</span>
								<span className="text-[11px] text-muted">
									PNG or JPG · compressed on device
								</span>
							</button>
						)}
						<FieldError message={errors.qrImage} />
					</div>

					{/* Optional metadata accordion */}
					<button
						type="button"
						aria-expanded={showOptional}
						onClick={() => setShowOptional((v) => !v)}
						className="inline-flex items-center gap-1 text-xs font-semibold text-muted hover:text-ink"
					>
						<ChevronDown
							className={`size-3.5 transition-transform duration-150 ${
								showOptional ? "rotate-180" : ""
							}`}
							aria-hidden
						/>
						{showOptional
							? "Hide optional details"
							: "Add account name, number, or note"}
					</button>

					{showOptional ? (
						<div className="space-y-2">
							<div className="grid grid-cols-2 gap-2">
								<label className="block text-xs">
									<span className="mb-1 block font-semibold text-muted">
										Account name
									</span>
									<input
										value={qrName}
										maxLength={80}
										onChange={(e) => setQrName(e.target.value)}
										onKeyDown={(e) => handleEnter(e, submitQr)}
										placeholder="Optional"
										className={fieldNormal}
									/>
								</label>
								<label className="block text-xs">
									<span className="mb-1 block font-semibold text-muted">
										Account no.
									</span>
									<input
										value={qrNumber}
										maxLength={64}
										onChange={(e) => setQrNumber(e.target.value)}
										onKeyDown={(e) => handleEnter(e, submitQr)}
										placeholder="Optional"
										className={`${fieldNormal} font-money`}
									/>
								</label>
							</div>
							<label className="block text-xs">
								<span className="mb-1 block font-semibold text-muted">
									Note
								</span>
								<input
									value={qrNote}
									maxLength={200}
									onChange={(e) => setQrNote(e.target.value)}
									onKeyDown={(e) => handleEnter(e, submitQr)}
									placeholder="e.g. Send slip in group chat"
									className={fieldNormal}
								/>
							</label>
						</div>
					) : null}

					<div className="flex gap-2 pt-1">
						<button
							type="button"
							className={`${secondaryButton} min-h-10 px-3.5 text-xs`}
							onClick={closeEditor}
						>
							Cancel
						</button>
						<button
							type="button"
							disabled={busy}
							onClick={submitQr}
							className={`${primaryButton} min-h-10 flex-1 text-xs`}
						>
							{editingId ? "Save changes" : "Save & attach"}
						</button>
					</div>
				</div>
			) : null}

			{/* 3. Bank / wallet info form with quick bank chips + 3 streamlined required fields */}
			{mode === "manual" ? (
				<div
					role="group"
					aria-label={editingId ? "Edit bank info" : "Add bank / wallet info"}
					className="animate-toast-in space-y-3 rounded-2xl border border-border bg-field/45 p-3.5"
				>
					<div className="flex items-start justify-between gap-2">
						<div>
							<span className="inline-flex items-center gap-1.5 text-sm font-semibold text-ink">
								<Banknote className="size-4 text-accent" aria-hidden />
								{editingId ? "Edit bank / wallet info" : "Add bank / wallet info"}
							</span>
							<p className="mt-0.5 text-xs leading-snug text-muted">
								Copyable account details as text — no QR code needed.
							</p>
						</div>
						<button
							type="button"
							aria-label="Close bank info form"
							onClick={closeEditor}
							className="grid size-7 shrink-0 place-items-center rounded-md text-muted hover:bg-card hover:text-ink"
						>
							<X className="size-4" aria-hidden />
						</button>
					</div>

					<div>
						<span className="mb-1 block text-xs font-semibold text-ink">
							Bank / wallet
						</span>
						<SuggestionInput
							inputRef={manBankRef}
							value={manBank}
							onChange={(next) => {
								setManBank(next);
								clearFieldError("manBank");
							}}
							onEnter={(e) => handleEnter(e, submitManual)}
							suggestions={BANK_PRESETS}
							placeholder="e.g. KBank, SCB, PayNow"
							ariaLabel="Bank or wallet"
							maxLength={80}
							invalid={Boolean(errors.manBank)}
						/>
						<FieldError message={errors.manBank} />
					</div>

					<label className="block text-xs">
						<span className="mb-1 block font-semibold text-ink">
							Account number
						</span>
						<input
							value={manNumber}
							maxLength={64}
							aria-invalid={errors.manNumber ? true : undefined}
							onChange={(e) => {
								setManNumber(e.target.value);
								clearFieldError("manNumber");
							}}
							onKeyDown={(e) => handleEnter(e, submitManual)}
							placeholder="Account or phone number"
							className={`${errors.manNumber ? fieldError : fieldNormal} font-money tracking-wide`}
						/>
						<FieldError message={errors.manNumber} />
					</label>

					<label className="block text-xs">
						<span className="mb-1 block font-semibold text-ink">
							Account name
						</span>
						<input
							value={manName}
							maxLength={80}
							aria-invalid={errors.manName ? true : undefined}
							onChange={(e) => {
								setManName(e.target.value);
								clearFieldError("manName");
							}}
							onKeyDown={(e) => handleEnter(e, submitManual)}
							placeholder="Name shown on the account"
							className={errors.manName ? fieldError : fieldNormal}
						/>
						<FieldError message={errors.manName} />
					</label>

					{/* Optional label / note accordion */}
					<button
						type="button"
						aria-expanded={showOptional}
						onClick={() => setShowOptional((v) => !v)}
						className="inline-flex items-center gap-1 text-xs font-semibold text-muted hover:text-ink"
					>
						<ChevronDown
							className={`size-3.5 transition-transform duration-150 ${
								showOptional ? "rotate-180" : ""
							}`}
							aria-hidden
						/>
						{showOptional
							? "Hide optional details"
							: "Add custom label or note"}
					</button>

					{showOptional ? (
						<div className="space-y-2">
							<label className="block text-xs">
								<span className="mb-1 block font-semibold text-muted">
									Tab label
								</span>
								<input
									value={manLabel}
									maxLength={40}
									onChange={(e) => setManLabel(e.target.value)}
									onKeyDown={(e) => handleEnter(e, submitManual)}
									placeholder={manBank.trim() || "Bank transfer"}
									className={fieldNormal}
								/>
							</label>
							<label className="block text-xs">
								<span className="mb-1 block font-semibold text-muted">
									Note
								</span>
								<input
									value={manNote}
									maxLength={200}
									onChange={(e) => setManNote(e.target.value)}
									onKeyDown={(e) => handleEnter(e, submitManual)}
									placeholder="e.g. Put your name in transfer note"
									className={fieldNormal}
								/>
							</label>
						</div>
					) : null}

					<div className="flex gap-2 pt-1">
						<button
							type="button"
							className={`${secondaryButton} min-h-10 px-3.5 text-xs`}
							onClick={closeEditor}
						>
							Cancel
						</button>
						<button
							type="button"
							onClick={submitManual}
							className={`${primaryButton} min-h-10 flex-1 text-xs`}
						>
							{editingId ? "Save changes" : "Save & attach"}
						</button>
					</div>
				</div>
			) : null}

			{bannerError ? (
				<p
					className="flex items-start gap-2 rounded-xl border border-warn/45 bg-warn-soft/75 px-3 py-2 text-xs font-medium text-warn-fg"
					role="alert"
				>
					<AlertTriangle className="mt-0.5 size-3.5 shrink-0" aria-hidden />
					<span>{bannerError}</span>
				</p>
			) : null}
		</section>
	);
}
