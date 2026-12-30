import { useId, useState } from "react";
import {
	DEFAULT_CURRENCY,
	amountFromInput,
	amountToInputValue,
	currencyDecimals,
	currencySymbol,
} from "../lib/money";

type Props = {
	label: string;
	amount: number;
	onAmountChange: (amount: number) => void;
	optional?: boolean;
	currency?: string;
	sign?: string;
	className?: string;
};

export function AmountField({
	label,
	amount,
	onAmountChange,
	optional = false,
	currency = DEFAULT_CURRENCY,
	sign,
	className = "",
}: Props) {
	const errorId = useId();
	const [edit, setEdit] = useState<string | null>(null);
	const [showError, setShowError] = useState(false);
	const decimals = currencyDecimals(currency);
	const invalidMessage =
		decimals === 0
			? "Enter a whole nonnegative amount."
			: "Enter a nonnegative amount (max 2 decimals).";
	const missingMessage = "Enter an amount.";
	const value = edit ?? amountToInputValue(amount, currency);
	const parsed = amountFromInput(value, currency, optional);
	const invalid = parsed === null;
	const error = value.trim() ? invalidMessage : missingMessage;
	const symbol = currencySymbol(currency);

	return (
		<div className={`min-w-0 ${className}`.trim()}>
			<label
				className={`group flex min-h-10 items-center gap-1 rounded-lg border px-2.5 transition-[background-color,border-color,box-shadow] duration-150 focus-within:bg-field focus-within:outline-2 focus-within:outline-offset-1 ${
					showError && invalid
						? "border-warn bg-warn-soft/45 focus-within:border-warn focus-within:outline-warn"
						: "border-border/65 bg-field/60 hover:border-control hover:bg-field focus-within:border-accent focus-within:outline-accent"
				}`}
			>
				<span
					aria-hidden="true"
					className="shrink-0 font-money text-xs text-muted select-none group-focus-within:text-accent"
				>
					{sign ? `${sign}${symbol}` : symbol}
				</span>
				<input
					type="text"
					inputMode={decimals === 0 ? "numeric" : "decimal"}
					step={decimals === 0 ? "1" : "0.01"}
					autoComplete="off"
					spellCheck={false}
					required={!optional}
					aria-label={label}
					aria-invalid={showError && invalid ? true : undefined}
					aria-describedby={showError && invalid ? errorId : undefined}
					value={value}
					onFocus={(event) => event.currentTarget.select()}
					onChange={(event) => {
						const input = event.currentTarget;
						const next = amountFromInput(input.value, currency, optional);
						setEdit(input.value);
						input.setCustomValidity(
							next === null
								? input.value.trim()
									? invalidMessage
									: missingMessage
								: "",
						);
						if (next !== null && next !== amount) onAmountChange(next);
					}}
					onBlur={() => {
						setShowError(invalid);
						if (!invalid) setEdit(null);
					}}
					onInvalid={() => setShowError(true)}
					className="w-full min-w-0 scroll-mb-28 bg-transparent py-1.5 text-right font-money text-[15px] font-medium text-ink placeholder:text-muted focus:outline-none"
				/>
			</label>
			{showError && invalid ? (
				<p id={errorId} className="mt-1 text-right text-xs leading-snug text-warn-fg">
					{error}
				</p>
			) : null}
		</div>
	);
}
