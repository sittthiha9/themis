import { Check, ChevronDown } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import {
	CURRENCIES,
	SUPPORTED_CURRENCY_CODES,
	resolveCurrency,
	type SupportedCurrencyCode,
} from "../../../shared/currency";

type Props = {
	value: string;
	onChange: (code: SupportedCurrencyCode) => void;
	className?: string;
};

export function CurrencyPicker({ value, onChange, className = "" }: Props) {
	const [open, setOpen] = useState(false);
	const rootRef = useRef<HTMLDivElement>(null);
	const triggerRef = useRef<HTMLButtonElement>(null);
	const menuId = useId();
	const current = resolveCurrency(value);

	useEffect(() => {
		if (!open) return;
		function onPointerDown(event: MouseEvent | PointerEvent) {
			if (!rootRef.current?.contains(event.target as Node)) {
				setOpen(false);
			}
		}
		function onKey(event: KeyboardEvent) {
			if (event.key === "Escape") {
				setOpen(false);
				triggerRef.current?.focus();
			}
		}
		document.addEventListener("pointerdown", onPointerDown);
		document.addEventListener("keydown", onKey);
		return () => {
			document.removeEventListener("pointerdown", onPointerDown);
			document.removeEventListener("keydown", onKey);
		};
	}, [open]);

	function handleSelect(code: SupportedCurrencyCode) {
		onChange(code);
		setOpen(false);
		triggerRef.current?.focus();
	}

	return (
		<div ref={rootRef} className={`relative shrink-0 ${className}`.trim()}>
			<button
				ref={triggerRef}
				type="button"
				onClick={() => setOpen((v) => !v)}
				aria-haspopup="menu"
				aria-expanded={open}
				aria-controls={menuId}
				aria-label={`Bill currency: ${current.code} (${current.label})`}
				className={`inline-flex min-h-8.5 items-center gap-1.5 rounded-lg border px-2.5 font-money text-xs font-semibold transition-colors duration-150 ${
					open
						? "border-accent/50 bg-accent-soft text-accent"
						: "border-border/80 bg-field/80 text-ink hover:border-control hover:bg-field"
				}`}
			>
				<span className="text-accent">{current.symbol}</span>
				<span className="font-sans tracking-wide">{current.code}</span>
				<ChevronDown
					className={`size-3.5 shrink-0 text-muted transition-transform duration-150 ${
						open ? "rotate-180 text-accent" : ""
					}`}
					aria-hidden
				/>
			</button>

			{open ? (
				<div
					id={menuId}
					role="menu"
					aria-label="Bill currency"
					className="animate-toast-in absolute top-[calc(100%+0.5rem)] right-0 z-30 w-[min(21rem,calc(100vw-2rem))] rounded-2xl border border-border/90 bg-surface p-3 shadow-[0_18px_40px_-14px_rgb(9_24_27/.45)]"
				>
					<div className="mb-2.5 flex items-center justify-between gap-2 px-0.5">
						<span className="text-xs font-semibold tracking-[0.07em] text-muted uppercase">
							Bill currency
						</span>
						<span className="text-[11px] font-medium text-muted">
							{current.decimals === 0 ? "Whole units" : "2 decimals"}
						</span>
					</div>

					<div className="grid grid-cols-2 gap-1.5">
						{SUPPORTED_CURRENCY_CODES.map((code) => {
							const config = CURRENCIES[code];
							const selected = current.code === code;
							return (
								<button
									key={code}
									type="button"
									role="menuitemradio"
									aria-checked={selected}
									onClick={() => handleSelect(code)}
									className={`flex min-h-12 min-w-0 items-center gap-2 rounded-xl border px-2 py-2 text-left transition-colors duration-150 ${
										selected
											? "border-accent/45 bg-accent-soft text-accent"
											: "border-border/70 bg-card text-ink hover:border-control hover:bg-field"
									}`}
								>
									<span
										aria-hidden="true"
										className={`grid size-7 shrink-0 place-items-center rounded-lg font-money text-[11px] font-bold ${
											selected
												? "bg-accent text-accent-fg"
												: "bg-field text-accent"
										}`}
									>
										{config.symbol}
									</span>
									<span className="min-w-0 flex-1">
										<span className="flex items-center gap-1 text-sm leading-tight font-semibold">
											<span>{code}</span>
											{selected ? (
												<Check className="size-3.5 shrink-0" aria-hidden />
											) : null}
										</span>
										<span
											className={`mt-0.5 block truncate text-[11px] leading-tight ${
												selected ? "text-accent/85" : "text-muted"
											}`}
										>
											{config.label}
										</span>
									</span>
								</button>
							);
						})}
					</div>

					<hr className="receipt-divider my-2.5" />
					<p className="px-0.5 text-[11px] leading-snug text-muted">
						Switching currency keeps your numbers as typed — no exchange rate is applied.
					</p>
				</div>
			) : null}
		</div>
	);
}
