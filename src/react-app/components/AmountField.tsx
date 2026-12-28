import { useId, useState } from "react";
import { receiptField, textField } from "./ReceiptDesign";

/** Accept an ungrouped decimal price without silently removing characters or rounding. */
function amountFromInput(raw: string, optional: boolean): number | null {
	const value = raw.trim();
	if (!value) return optional ? 0 : null;
	const match = /^(?:(\d+)(?:[.,](\d{0,2}))?|[.,](\d{1,2}))$/.exec(value);
	if (!match) return null;
	const minor = Number(`${match[1] ?? "0"}${(match[2] ?? match[3] ?? "").padEnd(2, "0")}`);
	return Number.isSafeInteger(minor) ? minor : null;
}

type Props = {
	label: string;
	amount: number;
	onAmountChange: (amount: number) => void;
	optional?: boolean;
	visibleLabel?: string;
};

export function AmountField({ label, amount, onAmountChange, optional = false, visibleLabel }: Props) {
	const errorId = useId();
	const [edit, setEdit] = useState<string | null>(null);
	const [showError, setShowError] = useState(false);
	const digits = String(amount).padStart(3, "0");
	const value = edit ?? `${digits.slice(0, -2)}.${digits.slice(-2)}`;
	const invalid = amountFromInput(value, optional) === null;
	const error = value.trim() ? "Use a positive amount or zero, with up to two decimal places." : "Enter an amount.";

	return (
		<label className="block min-w-0">
			{visibleLabel && <span aria-hidden="true" className="mb-1 block text-sm font-semibold text-ink">{visibleLabel}</span>}
			<input
				type="text"
				inputMode="decimal"
				autoComplete="off"
				spellCheck={false}
				required={!optional}
				aria-label={label}
				aria-invalid={showError && invalid ? true : undefined}
				aria-describedby={showError && invalid ? errorId : undefined}
				value={value}
				onChange={(event) => {
					const input = event.currentTarget;
					const next = amountFromInput(input.value, optional);
					setEdit(input.value);
					input.setCustomValidity(next === null ? (input.value.trim() ? "Enter a nonnegative amount with up to two decimal places." : "Enter an amount.") : "");
					if (next !== null && next !== amount) onAmountChange(next);
				}}
				onBlur={() => {
					setShowError(invalid);
					if (!invalid) setEdit(null);
				}}
				onInvalid={() => setShowError(true)}
				className={`${visibleLabel ? textField : receiptField} font-money text-right aria-invalid:border-warn`}
			/>
			{showError && invalid && <span id={errorId} className="mt-1 block text-sm leading-snug break-words text-warn-fg">{error}</span>}
		</label>
	);
}
