import { useEffect, useRef, type ReactNode } from "react";

type Props = {
	id: string;
	open: boolean;
	label: string;
	onDismiss: () => void;
	children: ReactNode;
};

export function ReceiptSheet({ id, open, label, onDismiss, children }: Props) {
	const ref = useRef<HTMLDialogElement>(null);

	useEffect(() => {
		const dialog = ref.current;
		if (!dialog) return;
		if (open && !dialog.open) {
			dialog.showModal();
			dialog.focus({ preventScroll: true });
		}
		if (!open && dialog.open) {
			dialog.close();
			document.querySelector<HTMLButtonElement>(`button[aria-controls="${CSS.escape(id)}"]`)?.focus({ preventScroll: true });
		}
	}, [id, open]);

	return (
		<dialog
			ref={ref}
			id={id}
			tabIndex={-1}
			aria-label={label}
			onCancel={(event) => { event.preventDefault(); onDismiss(); }}
			onClick={(event) => { if (event.target === event.currentTarget) onDismiss(); }}
			className="receipt-sheet slim-scrollbar fixed inset-x-0 top-auto bottom-0 mx-auto max-h-[90dvh] w-full max-w-md overflow-y-auto overscroll-contain rounded-t-2xl border border-border bg-surface text-ink shadow-xl outline-none"
		>
			<div className="px-4 pt-2.5 pb-[max(.75rem,env(safe-area-inset-bottom))]">
				<div className="mx-auto mb-1.5 h-1 w-8 rounded-full bg-control" aria-hidden />
				{children}
			</div>
		</dialog>
	);
}
