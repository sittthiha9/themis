import { useState } from "react";
import { AppShell } from "./AppShell";

type Props = {
	initialName?: string;
	onSubmit: (name: string) => void;
};

export function NameGate({ initialName = "", onSubmit }: Props) {
	const [name, setName] = useState(initialName);
	const trimmed = name.trim();

	return (
		<AppShell className="justify-end pb-10">
			<div className="w-full">
				<p className="text-xs font-semibold tracking-[0.18em] text-muted uppercase">
					Themis
				</p>
				<h1 className="mt-3 text-3xl leading-tight font-semibold tracking-tight text-ink">
					What should we call you?
				</h1>
				<p className="mt-2 text-sm text-muted">
					No account needed. Your name sticks on this device so a refresh keeps your seat.
				</p>

				<form
					className="mt-8 space-y-4"
					onSubmit={(e) => {
						e.preventDefault();
						if (!trimmed) return;
						onSubmit(trimmed);
					}}
				>
					<label className="block">
						<span className="mb-2 block text-[11px] font-semibold tracking-wide text-muted uppercase">
							Display name
						</span>
						<input
							autoFocus
							value={name}
							onChange={(e) => setName(e.target.value)}
							maxLength={80}
							placeholder="e.g. Jordan"
							className="h-12 w-full rounded-xl border border-border bg-card px-4 text-lg text-ink outline-none ring-accent focus:ring-2"
						/>
					</label>
					<button
						type="submit"
						disabled={!trimmed}
						className="flex min-h-12 w-full items-center justify-center rounded-xl bg-accent text-base font-semibold text-accent-fg disabled:opacity-40"
					>
						Join the table
					</button>
				</form>
			</div>
		</AppShell>
	);
}
