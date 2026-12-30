import { formatMoney } from "../../../shared/currency";

type CardOptions = {
	/** SVG or IMG element already rendered with the QR. */
	qrElement: SVGSVGElement | HTMLImageElement;
	methodLabel: string;
	accountLine?: string;
	amountMinor: number;
	currency: string;
	fileName?: string;
};

type SaveCardOptions = CardOptions & {
	/**
	 * "download" always triggers a direct file download (never hijacks with OS share sheet).
	 * "share" opens the OS share sheet with the PNG file when supported.
	 */
	mode?: "download" | "share";
};

function loadImage(src: string): Promise<HTMLImageElement> {
	return new Promise((resolve, reject) => {
		const img = new Image();
		img.onload = () => resolve(img);
		img.onerror = () => reject(new Error("Could not render QR for download"));
		img.src = src;
	});
}

async function qrToImage(
	qrElement: SVGSVGElement | HTMLImageElement,
): Promise<HTMLImageElement> {
	if (qrElement instanceof HTMLImageElement) {
		if (qrElement.complete) return qrElement;
		await new Promise<void>((resolve, reject) => {
			qrElement.onload = () => resolve();
			qrElement.onerror = () => reject(new Error("QR image failed to load"));
		});
		return qrElement;
	}

	const clone = qrElement.cloneNode(true) as SVGSVGElement;
	clone.setAttribute("xmlns", "http://www.w3.org/2000/svg");
	const xml = new XMLSerializer().serializeToString(clone);
	const url = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(xml)}`;
	return loadImage(url);
}

/** Draw a high-contrast PNG payment QR card and return the Blob + suggested filename. */
export async function renderPaymentQrCardBlob(
	options: CardOptions,
): Promise<{ blob: Blob; fileName: string; amountText: string }> {
	const qrImage = await qrToImage(options.qrElement);
	const amountText = formatMoney(options.amountMinor, options.currency);
	const width = 720;
	const height = 920;
	const canvas = document.createElement("canvas");
	canvas.width = width;
	canvas.height = height;
	const ctx = canvas.getContext("2d");
	if (!ctx) throw new Error("Canvas unavailable");

	ctx.fillStyle = "#0f3439";
	ctx.fillRect(0, 0, width, height);

	ctx.fillStyle = "#ffffff";
	roundRect(ctx, 48, 48, width - 96, height - 96, 28);
	ctx.fill();

	ctx.fillStyle = "#0e1e21";
	ctx.font = "700 36px ui-sans-serif, system-ui, sans-serif";
	ctx.textAlign = "center";
	ctx.fillText(options.methodLabel.slice(0, 28), width / 2, 130);

	if (options.accountLine) {
		ctx.fillStyle = "#5b6f73";
		ctx.font = "500 24px ui-sans-serif, system-ui, sans-serif";
		ctx.fillText(options.accountLine.slice(0, 40), width / 2, 172);
	}

	const qrSize = 420;
	const qrX = (width - qrSize) / 2;
	const qrY = 210;
	ctx.fillStyle = "#ffffff";
	ctx.fillRect(qrX - 16, qrY - 16, qrSize + 32, qrSize + 32);
	ctx.drawImage(qrImage, qrX, qrY, qrSize, qrSize);

	ctx.fillStyle = "#0e1e21";
	ctx.font = "700 44px ui-monospace, SFMono-Regular, Menlo, monospace";
	ctx.fillText(amountText, width / 2, 720);

	ctx.fillStyle = "#5b6f73";
	ctx.font = "500 22px ui-sans-serif, system-ui, sans-serif";
	ctx.fillText("Exact amount · Themis", width / 2, 768);

	const blob = await new Promise<Blob>((resolve, reject) => {
		canvas.toBlob(
			(result) => (result ? resolve(result) : reject(new Error("PNG encode failed"))),
			"image/png",
		);
	});

	const fileName =
		options.fileName ??
		`themis-${options.methodLabel.replace(/\s+/g, "-").toLowerCase()}-pay.png`;

	return { blob, fileName, amountText };
}

export async function savePaymentQrCard(
	options: SaveCardOptions,
): Promise<"shared" | "downloaded" | "cancelled"> {
	const mode = options.mode ?? "download";
	const { blob, fileName, amountText } = await renderPaymentQrCardBlob(options);

	if (mode === "share") {
		const file = new File([blob], fileName, { type: "image/png" });
		if (navigator.canShare?.({ files: [file] })) {
			try {
				await navigator.share({
					files: [file],
					title: options.methodLabel,
					text: `Pay ${amountText}`,
				});
				return "shared";
			} catch (err) {
				if (err instanceof DOMException && err.name === "AbortError") {
					return "cancelled";
				}
			}
		}
	}

	const href = URL.createObjectURL(blob);
	const anchor = document.createElement("a");
	anchor.href = href;
	anchor.download = fileName;
	anchor.style.display = "none";
	document.body.appendChild(anchor);
	anchor.click();
	anchor.remove();
	// Delay revoke so Safari/Firefox finish reading the blob before cleanup.
	window.setTimeout(() => URL.revokeObjectURL(href), 1500);
	return "downloaded";
}

function roundRect(
	ctx: CanvasRenderingContext2D,
	x: number,
	y: number,
	w: number,
	h: number,
	r: number,
) {
	const radius = Math.min(r, w / 2, h / 2);
	ctx.beginPath();
	ctx.moveTo(x + radius, y);
	ctx.arcTo(x + w, y, x + w, y + h, radius);
	ctx.arcTo(x + w, y + h, x, y + h, radius);
	ctx.arcTo(x, y + h, x, y, radius);
	ctx.arcTo(x, y, x + w, y, radius);
	ctx.closePath();
}
