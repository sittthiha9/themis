const DEFAULT_GEMINI_MODEL = "gemini-3.5-flash-lite";

type GeminiGenerateContentResponse = {
	candidates?: Array<{
		content?: {
			parts?: Array<{ text?: string }>;
		};
	}>;
	error?: { message?: string };
};

type GeminiPart =
	| { text: string }
	| { inlineData: { mimeType: string; data: string } };

async function geminiGenerate(
	env: Env,
	parts: GeminiPart[],
	options?: { json?: boolean; maxOutputTokens?: number; temperature?: number },
): Promise<string> {
	const apiKey = env.GEMINI_API_KEY?.trim();
	if (!apiKey) {
		throw new Error("GEMINI_API_KEY is not configured");
	}

	const model = (env.GEMINI_MODEL?.trim() || DEFAULT_GEMINI_MODEL).replace(
		/^models\//,
		"",
	);
	const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;

	const body: Record<string, unknown> = {
		contents: [{ role: "user", parts }],
		generationConfig: {
			temperature: options?.temperature ?? 0.4,
			maxOutputTokens: options?.maxOutputTokens ?? 1024,
			...(options?.json
				? { responseMimeType: "application/json" }
				: { responseMimeType: "text/plain" }),
		},
	};

	const response = await fetch(url, {
		method: "POST",
		headers: { "content-type": "application/json" },
		body: JSON.stringify(body),
	});

	const payload = (await response.json()) as GeminiGenerateContentResponse;
	if (!response.ok) {
		throw new Error(
			payload.error?.message ?? `Gemini request failed (${response.status})`,
		);
	}

	const text = payload.candidates?.[0]?.content?.parts
		?.map((part) => part.text ?? "")
		.join("")
		.trim();
	if (!text) {
		throw new Error("Gemini returned an empty response");
	}
	return text;
}

export async function geminiGenerateText(
	env: Env,
	prompt: string,
	options?: { json?: boolean },
): Promise<string> {
	return geminiGenerate(env, [{ text: prompt }], options);
}

/** Vision call: receipt image + text prompt → JSON/text response. */
export async function geminiGenerateWithImage(
	env: Env,
	prompt: string,
	image: { mimeType: string; base64: string },
	options?: { json?: boolean },
): Promise<string> {
	const mimeType = image.mimeType.trim() || "image/jpeg";
	const data = image.base64.replace(/^data:[^;]+;base64,/, "").trim();
	if (!data) {
		throw new Error("Receipt image data is empty");
	}

	return geminiGenerate(
		env,
		[
			{ text: prompt },
			{ inlineData: { mimeType, data } },
		],
		{ json: options?.json ?? true, maxOutputTokens: 4096, temperature: 0.1 },
	);
}
