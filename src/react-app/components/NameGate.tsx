import { useState } from "react";
import { ArrowRight, UserRound, UsersRound } from "lucide-react";
import { AppShell } from "./AppShell";
import { DecoratedInput, nonBlankPattern, primaryButton, ReceiptEdge, Wordmark } from "./ReceiptDesign";

type Props = {
	initialName?: string;
	onSubmit: (name: string) => void;
};

export function NameGate({ initialName = "", onSubmit }: Props) {
	const [name, setName] = useState(initialName);
	const trimmed = name.trim();

	return (
		<AppShell className="py-5 sm:pt-12">
			<div className="w-full">
				<div className="border-b border-control pb-3"><Wordmark /></div>
				<div className="relative mt-6 mb-2 rounded-t-2xl border-x border-t border-border/80 bg-card shadow-[0_12px_32px_-16px_rgb(9_24_27/.32)]">
					<header className="border-b border-dashed border-control px-5 pt-6 pb-5 text-center">
						<span className="mx-auto grid size-12 place-items-center rounded-2xl bg-accent-soft text-accent"><UsersRound size={23} aria-hidden /></span>
						<h1 className="mt-4 font-display text-4xl leading-tight font-medium tracking-[-.045em] text-ink">Join the table.</h1>
						<p className="mx-auto mt-2 max-w-64 text-sm leading-relaxed text-muted">Use a name your tablemates will recognize.</p>
					</header>
				<form
					className="space-y-5 p-5"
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
						<DecoratedInput
							icon={UserRound}
							required
							pattern={nonBlankPattern}
							value={name}
							onChange={(e) => setName(e.target.value)}
							maxLength={80}
							placeholder="e.g. Jordan"
							autoComplete="nickname"
						/>
					</label>
					<button
						type="submit"
						className={primaryButton}
					>
						Join the table <ArrowRight size={18} aria-hidden />
					</button>
					<p className="text-center text-sm text-muted">No account needed. This browser remembers your seat.</p>
				</form>
				<ReceiptEdge className="absolute top-full left-0 text-card" />
				</div>
			</div>
		</AppShell>
	);
}
