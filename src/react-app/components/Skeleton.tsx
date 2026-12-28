type Props = {
	className?: string;
};

export function Skeleton({ className = "" }: Props) {
	return <div className={`skeleton rounded-lg ${className}`.trim()} aria-hidden />;
}

export function ReceiptParseSkeleton() {
	return (
		<section
			className="animate-fade-up rounded-2xl border border-border bg-card p-5"
			aria-busy="true"
			aria-label="Reading receipt"
		>
			<div className="flex items-center gap-3">
				<Skeleton className="h-10 w-10 rounded-full" />
				<div className="flex-1 space-y-2">
					<Skeleton className="h-3 w-28" />
					<Skeleton className="h-3 w-40" />
				</div>
			</div>
			<div className="mt-6 space-y-3">
				{Array.from({ length: 6 }).map((_, i) => (
					<div key={i} className="flex items-center justify-between gap-3">
						<Skeleton className="h-4 w-[55%]" />
						<Skeleton className="h-4 w-16" />
					</div>
				))}
			</div>
			<hr className="receipt-divider my-4" />
			<div className="space-y-2">
				<div className="flex justify-between">
					<Skeleton className="h-3 w-16" />
					<Skeleton className="h-3 w-14" />
				</div>
				<div className="flex justify-between">
					<Skeleton className="h-3 w-12" />
					<Skeleton className="h-3 w-14" />
				</div>
				<div className="flex justify-between">
					<Skeleton className="h-5 w-20" />
					<Skeleton className="h-5 w-20" />
				</div>
			</div>
		</section>
	);
}
