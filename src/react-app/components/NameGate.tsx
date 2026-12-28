import { useState } from "react";
import { ArrowRight, UsersRound } from "lucide-react";
import { AppShell } from "./AppShell";
import { primaryButton, textField, Wordmark } from "./ReceiptDesign";

type Props = {
	initialName?: string;
	onSubmit: (name: string) => void;
};

export function NameGate({ initialName = "", onSubmit }: Props) {
	const [name, setName] = useState(initialName);
	const trimmed = name.trim();

	return (
		<AppShell className="justify-center py-8">
			<div className="w-full">
				<div className="border-b border-border pb-4"><Wordmark /></div>
				<div className="mt-5 rounded-2xl border border-border bg-card p-4 shadow-sm sm:p-6">
				<span className="grid size-12 place-items-center rounded-xl bg-accent-soft text-accent"><UsersRound size={24} aria-hidden /></span>
				<h1 className="mt-4 text-3xl leading-tight font-extrabold tracking-[-.05em] text-ink">
					Join the table.
				</h1>
				<p className="mt-2 text-sm text-muted">
					Pick a name your tablemates will recognize. No account needed; this browser remembers your seat.
				</p>

				<form
					className="mt-6 space-y-4"
					onSubmit={(e) => {
						e.preventDefault();
						if (!trimmed) return;
						onSubmit(trimmed);
					}}
				>
					<label className="block">
						<span className="mb-2 block text-sm font-bold text-ink">
							Display name
						</span>
						<input
							autoFocus
							value={name}
							onChange={(e) => setName(e.target.value)}
							maxLength={80}
							placeholder="e.g. Jordan"
							autoComplete="nickname"
							className={textField}
						/>
					</label>
					<button
						type="submit"
						disabled={!trimmed}
						className={primaryButton}
					>
						Join the table <ArrowRight size={18} aria-hidden />
					</button>
				</form>
				</div>
			</div>
		</AppShell>
	);
}
