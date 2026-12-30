import { useEffect, useState } from "react";
import type { PaymentMethod } from "../../../shared/payment";
import {
	type DraftPaymentMethod,
	resolvePaymentMethods,
} from "../lib/paymentWallet";
import { PaymentMethodsEditor } from "./PaymentMethodsEditor";
import { primaryButton, secondaryButton } from "./ReceiptDesign";
import { ReceiptSheet } from "./ReceiptSheet";

type Props = {
	id: string;
	open: boolean;
	onDismiss: () => void;
	roomId: string;
	hostParticipantId: string;
	methods: PaymentMethod[];
	onSave: (methods: PaymentMethod[]) => void;
};

function toDraft(methods: PaymentMethod[]): DraftPaymentMethod[] {
	return methods.map((method) =>
		method.type === "uploaded_qr"
			? { ...method, previewDataUrl: undefined }
			: method,
	);
}

export function HostPaymentDrawer({
	id,
	open,
	onDismiss,
	roomId,
	hostParticipantId,
	methods,
	onSave,
}: Props) {
	const [draft, setDraft] = useState<DraftPaymentMethod[]>(() => toDraft(methods));
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState<string | null>(null);

	useEffect(() => {
		if (open) {
			setDraft(toDraft(methods));
			setError(null);
		}
	}, [open, methods]);

	async function persist() {
		setBusy(true);
		setError(null);
		try {
			const resolved = await resolvePaymentMethods({
				methods: draft,
				roomId,
				hostParticipantId,
			});
			onSave(resolved);
			onDismiss();
		} catch (err) {
			setError(err instanceof Error ? err.message : "Could not save methods");
		} finally {
			setBusy(false);
		}
	}

	return (
		<ReceiptSheet id={id} open={open} label="Payment methods" onDismiss={onDismiss}>
			<PaymentMethodsEditor methods={draft} onChange={setDraft} compact />
			{error ? (
				<p className="mt-3 text-sm font-semibold text-warn-fg" role="alert">
					{error}
				</p>
			) : null}
			<div className="mt-4 flex gap-2">
				<button type="button" className={secondaryButton} onClick={onDismiss}>
					Cancel
				</button>
				<button
					type="button"
					disabled={busy}
					className={`${primaryButton} flex-1`}
					onClick={() => void persist()}
				>
					{busy ? "Saving…" : "Update room methods"}
				</button>
			</div>
		</ReceiptSheet>
	);
}
