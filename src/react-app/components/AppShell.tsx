import type { ReactNode } from "react";

type Props = {
	children: ReactNode;
	className?: string;
};

/** Mobile-first page frame — max-w-md centered on desktop. */
export function AppShell({ children, className = "" }: Props) {
	return (
		<main
			className={`mx-auto flex min-h-dvh w-full max-w-md flex-col px-4 ${className}`.trim()}
		>
			{children}
		</main>
	);
}
