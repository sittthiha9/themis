import { ReceiptText } from "lucide-react";
import { ReceiptEdge } from "./ReceiptDesign";

type Props = {
	className?: string;
};

export function Skeleton({ className = "" }: Props) {
	return <div className={`skeleton rounded-lg ${className}`.trim()} aria-hidden />;
}

export function ReceiptParseSkeleton() {
	return (
		<section
			className="animate-fade-up rounded-2xl border border-border bg-accent-soft px-4 pt-4 pb-6"
			role="status"
		>
			<p className="text-center text-sm font-bold text-ink">Preparing items for review</p>
			<div className="relative mx-auto mt-4 max-w-64 rounded-t-lg bg-card px-4 py-4 shadow-sm" aria-hidden>
				<ReceiptText size={20} className="mx-auto text-accent" />
				<Skeleton className="mx-auto mt-2 h-3 w-24" />
				<div className="my-4 space-y-3 border-y border-dashed border-control py-4">
					{["w-[55%]", "w-[66%]", "w-[48%]", "w-[59%]"].map((width) => (
						<div key={width} className="flex justify-between gap-2">
							<Skeleton className={`h-3 ${width}`} />
							<Skeleton className="h-3 w-11" />
						</div>
					))}
				</div>
				<div className="flex justify-between"><Skeleton className="h-4 w-14" /><Skeleton className="h-4 w-16" /></div>
				<ReceiptEdge className="absolute top-full left-0 block text-card" />
			</div>
		</section>
	);
}
