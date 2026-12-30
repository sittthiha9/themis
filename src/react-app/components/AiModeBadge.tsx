import type { HybridAiMode } from "../../lib/hybrid-ai";

type Props = {
	mode: HybridAiMode;
	className?: string;
};

export function AiModeBadge({ mode, className = "" }: Props) {
	const onDevice = mode === "on-device";
	return (
		<span
			className={`inline-flex max-w-full items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-semibold tracking-wide ${
				onDevice
					? "border-accent/40 bg-accent-soft text-accent"
					: "border-border bg-field text-muted"
			} ${className}`}
			title={
				onDevice
					? "Translated or summarized on this device — no API cost"
					: "Used the Gemini cloud fallback"
			}
		>
			<span
				className={`size-1.5 shrink-0 rounded-full ${onDevice ? "bg-accent" : "bg-muted"}`}
				aria-hidden
			/>
			<span className="truncate">
				{onDevice ? "On-Device AI (Zero Cost)" : "Cloud Fallback"}
			</span>
		</span>
	);
}
