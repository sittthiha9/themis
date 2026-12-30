/**
 * Zero-cost hybrid AI: Chrome Built-in AI first, Gemini Worker fallback second.
 *
 * Money guardrail: never ask on-device or cloud AI to compute currency totals.
 * Exact owed amounts must be derived via `shared/math.ts` by the caller and are
 * re-injected into the final recap text after summarization.
 */

import type { RecapRequest, TranslateResponse } from "../../shared/schemas";

export type HybridAiMode = "on-device" | "cloud";

export type HybridAiProgress =
	| { stage: "checking" }
	| { stage: "downloading"; loaded: number }
	| { stage: "running"; mode: HybridAiMode }
	| { stage: "done"; mode: HybridAiMode };

export type HybridAiResult<T> = {
	result: T;
	mode: HybridAiMode;
};

export type DishTranslateItem = { id: string; name: string };

export type TranslatedDish = {
	id: string;
	name: string;
	translatedName: string;
};

export type DinnerRecapPayload = RecapRequest & {
	/** Used only for client-side translation/recap caching; not sent to the cloud. */
	roomId?: string;
};

type ProgressFn = (progress: HybridAiProgress) => void;
type OnDeviceCapability = "summarizer" | "translator" | "language-detector";

const TRANSLATION_CACHE_PREFIX = "themis:ai-translate:v1:";
const FORCE_CLOUD_STORAGE_KEY = "themis:ai-force-cloud";
const ON_DEVICE_TIMEOUT_MS = 20_000;
const AVAILABILITY_TIMEOUT_MS = 5_000;
const SUMMARIZE_TIMEOUT_MS = 15_000;
const DETECT_TIMEOUT_MS = 10_000;

/**
 * Some Chromium builds and embedded WebViews expose Built-in AI globals whose
 * methods resolve with a stub/error sentence instead of rejecting.
 * Anchored so real recap prose (e.g. "tiramisu was not available") never matches.
 */
const UNAVAILABLE_MODEL_OUTPUT_RE =
	/^(?:(?:on[- ]device\s+)?model\s+(?:is\s+)?(?:not\s+available|unavailable)(?:\s+in\s+[\w .-]+)?|not\s+available\s+in\s+chromium|summarizer\s+(?:is\s+)?unavailable|translator\s+(?:is\s+)?unavailable)[.!]*$/i;

const SUMMARIZER_OPTIONS = {
	type: "tldr",
	format: "plain-text",
	length: "short",
} as const;

class OnDeviceUnavailableError extends Error {
	readonly capability: OnDeviceCapability;

	constructor(capability: OnDeviceCapability, message: string) {
		super(message);
		this.name = "OnDeviceUnavailableError";
		this.capability = capability;
	}
}

/** In-memory pools so models aren't recreated on every interaction. */
const memoryTranslationCache = new Map<string, TranslatedDish[]>();
const translatorPool = new Map<string, Promise<Translator>>();
const unavailableCapabilities = new Set<OnDeviceCapability>();
let languageDetectorPromise: Promise<LanguageDetector | null> | null = null;
let summarizerPromise: Promise<Summarizer> | null = null;

function isUnavailableModelOutput(text: string): boolean {
	return UNAVAILABLE_MODEL_OUTPUT_RE.test(text.trim());
}

function notify(onProgress: ProgressFn | undefined, progress: HybridAiProgress) {
	onProgress?.(progress);
}

function withTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
	return new Promise<T>((resolve, reject) => {
		const id = window.setTimeout(
			() => reject(new Error(`${label} timed out after ${ms}ms`)),
			ms,
		);
		promise.then(
			(value) => {
				window.clearTimeout(id);
				resolve(value);
			},
			(err: unknown) => {
				window.clearTimeout(id);
				reject(err);
			},
		);
	});
}

async function withAbortTimeout<T>(
	ms: number,
	label: string,
	run: (signal: AbortSignal) => Promise<T>,
): Promise<T> {
	const controller = new AbortController();
	const id = window.setTimeout(() => controller.abort(), ms);
	try {
		return await withTimeout(run(controller.signal), ms + 250, label);
	} finally {
		window.clearTimeout(id);
	}
}

function markUnavailable(err: unknown) {
	if (err instanceof OnDeviceUnavailableError) {
		unavailableCapabilities.add(err.capability);
	}
}

function destroySafe(instance: { destroy?: () => void } | null | undefined) {
	try {
		instance?.destroy?.();
	} catch {
		/* ignore */
	}
}

/** Dev/testing: `?ai=cloud` or session toggle forces Gemini fallback. */
export function preferCloudAi(): boolean {
	if (typeof window === "undefined") return false;
	try {
		const param = new URLSearchParams(window.location.search).get("ai");
		if (param === "cloud") return true;
		if (param === "device" || param === "on-device") return false;
	} catch {
		/* ignore */
	}
	try {
		return sessionStorage.getItem(FORCE_CLOUD_STORAGE_KEY) === "1";
	} catch {
		return false;
	}
}

/** Persist force-cloud preference and mirror it on the URL (`?ai=cloud`). */
export function setForceCloudAi(force: boolean): void {
	if (typeof window === "undefined") return;
	try {
		if (force) sessionStorage.setItem(FORCE_CLOUD_STORAGE_KEY, "1");
		else sessionStorage.removeItem(FORCE_CLOUD_STORAGE_KEY);
	} catch {
		/* ignore */
	}
	try {
		const url = new URL(window.location.href);
		if (force) url.searchParams.set("ai", "cloud");
		else if (url.searchParams.get("ai") === "cloud") {
			url.searchParams.delete("ai");
		}
		window.history.replaceState({}, "", `${url.pathname}${url.search}${url.hash}`);
	} catch {
		/* ignore */
	}
}

function hashItems(items: DishTranslateItem[]): string {
	const normalized = items
		.map((item) => `${item.id}\0${item.name}`)
		.sort()
		.join("\n");
	let hash = 2166136261;
	for (let i = 0; i < normalized.length; i++) {
		hash ^= normalized.charCodeAt(i);
		hash = Math.imul(hash, 16777619);
	}
	return (hash >>> 0).toString(36);
}

function translationCacheKey(
	roomId: string,
	targetLang: string,
	itemHash: string,
): string {
	return `${TRANSLATION_CACHE_PREFIX}${roomId}|${targetLang}|${itemHash}`;
}

function isValidTranslatedCache(rows: unknown): rows is TranslatedDish[] {
	if (!Array.isArray(rows)) return false;
	return rows.every(
		(row) =>
			row != null &&
			typeof row === "object" &&
			typeof (row as TranslatedDish).id === "string" &&
			typeof (row as TranslatedDish).translatedName === "string" &&
			!isUnavailableModelOutput((row as TranslatedDish).translatedName),
	);
}

function readTranslationCache(key: string): TranslatedDish[] | null {
	const mem = memoryTranslationCache.get(key);
	if (mem) return mem;
	try {
		const raw = sessionStorage.getItem(key);
		if (!raw) return null;
		const parsed: unknown = JSON.parse(raw);
		if (!isValidTranslatedCache(parsed)) {
			sessionStorage.removeItem(key);
			return null;
		}
		memoryTranslationCache.set(key, parsed);
		return parsed;
	} catch {
		return null;
	}
}

function writeTranslationCache(key: string, value: TranslatedDish[]) {
	if (!isValidTranslatedCache(value)) return;
	memoryTranslationCache.set(key, value);
	try {
		sessionStorage.setItem(key, JSON.stringify(value));
	} catch {
		// sessionStorage may be full or unavailable (private mode) — memory still works
	}
}

function attachDownloadMonitor(
	monitor: CreateMonitor,
	onProgress: ProgressFn | undefined,
) {
	monitor.addEventListener("downloadprogress", (event) => {
		const loaded =
			typeof event.loaded === "number" && Number.isFinite(event.loaded)
				? event.loaded
				: 0;
		notify(onProgress, { stage: "downloading", loaded });
	});
}

function canUseOnDevice(
	availability: Availability | undefined,
): availability is "available" | "downloadable" | "downloading" {
	return (
		availability === "available" ||
		availability === "downloadable" ||
		availability === "downloading"
	);
}

async function getOrCreateLanguageDetector(
	onProgress: ProgressFn | undefined,
): Promise<LanguageDetector | null> {
	if (
		unavailableCapabilities.has("language-detector") ||
		!("LanguageDetector" in self)
	) {
		unavailableCapabilities.add("language-detector");
		return null;
	}

	if (!languageDetectorPromise) {
		languageDetectorPromise = (async () => {
			const availability = await withTimeout(
				LanguageDetector.availability(),
				AVAILABILITY_TIMEOUT_MS,
				"LanguageDetector.availability",
			);
			if (!canUseOnDevice(availability)) {
				unavailableCapabilities.add("language-detector");
				return null;
			}
			return withAbortTimeout(
				ON_DEVICE_TIMEOUT_MS,
				"LanguageDetector.create",
				(signal) =>
					LanguageDetector.create({
						signal,
						monitor(m) {
							attachDownloadMonitor(m, onProgress);
						},
					}),
			);
		})().catch(() => {
			languageDetectorPromise = null;
			return null;
		});
	}

	return languageDetectorPromise;
}

async function detectSourceLanguage(
	sampleText: string,
	onProgress: ProgressFn | undefined,
): Promise<string | null> {
	try {
		const detector = await getOrCreateLanguageDetector(onProgress);
		if (!detector) return null;

		const results = await withTimeout(
			detector.detect(sampleText),
			DETECT_TIMEOUT_MS,
			"LanguageDetector.detect",
		);
		const top = results
			.filter((r) => r.detectedLanguage && r.detectedLanguage !== "und")
			.sort((a, b) => (b.confidence ?? 0) - (a.confidence ?? 0))[0];
		return top?.detectedLanguage ?? null;
	} catch {
		return null;
	}
}

async function getOrCreateTranslator(
	sourceLanguage: string,
	targetLanguage: string,
	onProgress: ProgressFn | undefined,
): Promise<Translator> {
	const key = `${sourceLanguage}|${targetLanguage}`;
	const existing = translatorPool.get(key);
	if (existing) return existing;

	const pending = (async () => {
		const options = { sourceLanguage, targetLanguage };
		const availability = await withTimeout(
			Translator.availability(options),
			AVAILABILITY_TIMEOUT_MS,
			"Translator.availability",
		);
		if (!canUseOnDevice(availability)) {
			throw new OnDeviceUnavailableError(
				"translator",
				`Translator unavailable for ${key}`,
			);
		}
		return withAbortTimeout(
			ON_DEVICE_TIMEOUT_MS,
			"Translator.create",
			(signal) =>
				Translator.create({
					...options,
					signal,
					monitor(m) {
						attachDownloadMonitor(m, onProgress);
					},
				}),
		);
	})().catch((err) => {
		translatorPool.delete(key);
		throw err;
	});

	translatorPool.set(key, pending);
	return pending;
}

async function getOrCreateSummarizer(
	onProgress: ProgressFn | undefined,
): Promise<Summarizer> {
	if (summarizerPromise) return summarizerPromise;

	const pending = (async () => {
		const options = { ...SUMMARIZER_OPTIONS };
		const availability = await withTimeout(
			Summarizer.availability(options),
			AVAILABILITY_TIMEOUT_MS,
			"Summarizer.availability",
		);
		if (!canUseOnDevice(availability)) {
			throw new OnDeviceUnavailableError(
				"summarizer",
				"Summarizer unavailable",
			);
		}
		return withAbortTimeout(
			ON_DEVICE_TIMEOUT_MS,
			"Summarizer.create",
			(signal) =>
				Summarizer.create({
					...options,
					signal,
					sharedContext:
						"Friendly dinner bill digest for a group chat. Do not invent or change any money amounts.",
					monitor(m) {
						attachDownloadMonitor(m, onProgress);
					},
				}),
		);
	})().catch((err) => {
		summarizerPromise = null;
		throw err;
	});

	summarizerPromise = pending;
	return pending;
}

/** Dispose pooled on-device AI instances and clear cached capability flags. */
export function destroyTranslatorPool() {
	for (const pending of translatorPool.values()) {
		void pending.then(destroySafe, () => undefined);
	}
	translatorPool.clear();

	if (languageDetectorPromise) {
		const pending = languageDetectorPromise;
		languageDetectorPromise = null;
		void pending.then(destroySafe, () => undefined);
	}

	if (summarizerPromise) {
		const pending = summarizerPromise;
		summarizerPromise = null;
		void pending.then(destroySafe, () => undefined);
	}

	unavailableCapabilities.clear();
}

async function translateSingleDish(
	translator: Translator,
	item: DishTranslateItem,
): Promise<TranslatedDish> {
	const raw = (await translator.translate(item.name)).trim();
	if (isUnavailableModelOutput(raw)) {
		throw new OnDeviceUnavailableError("translator", raw);
	}
	return {
		id: item.id,
		name: item.name,
		translatedName: raw || item.name,
	};
}

async function translateOnDevice(
	items: DishTranslateItem[],
	targetLang: string,
	onProgress: ProgressFn | undefined,
): Promise<TranslatedDish[]> {
	if (unavailableCapabilities.has("translator") || !("Translator" in self)) {
		unavailableCapabilities.add("translator");
		throw new OnDeviceUnavailableError(
			"translator",
			"Chrome Built-in Translator not supported",
		);
	}

	const sample = items
		.map((item) => item.name)
		.join("\n")
		.slice(0, 2000);
	const sourceLanguage =
		(await detectSourceLanguage(sample, onProgress)) ?? "en";

	if (sourceLanguage.toLowerCase() === targetLang.toLowerCase()) {
		return items.map((item) => ({
			id: item.id,
			name: item.name,
			translatedName: item.name,
		}));
	}

	const key = `${sourceLanguage}|${targetLang}`;
	let translator: Translator;
	try {
		translator = await getOrCreateTranslator(
			sourceLanguage,
			targetLang,
			onProgress,
		);
	} catch (err) {
		markUnavailable(err);
		throw err;
	}

	notify(onProgress, { stage: "running", mode: "on-device" });

	try {
		// Fail fast on the first dish so stub/unavailable responses skip extra work.
		const [first, ...rest] = items;
		const firstResult = await translateSingleDish(translator, first!);
		if (rest.length === 0) return [firstResult];

		const restResults = await Promise.all(
			rest.map((item) => translateSingleDish(translator, item)),
		);
		return [firstResult, ...restResults];
	} catch (err) {
		translatorPool.delete(key);
		destroySafe(translator);
		markUnavailable(err);
		throw err;
	}
}

async function translateViaCloud(
	items: DishTranslateItem[],
	targetLang: string,
): Promise<TranslatedDish[]> {
	const response = await fetch("/api/ai/translate", {
		method: "POST",
		headers: { "content-type": "application/json" },
		body: JSON.stringify({ items, targetLanguage: targetLang }),
	});
	const payload = (await response.json()) as TranslateResponse & {
		error?: string;
	};
	if (!response.ok) {
		throw new Error(
			payload.error ?? `Cloud translate failed (${response.status})`,
		);
	}
	return payload.items;
}

/**
 * Translate dish names — on-device Chrome AI first, then Worker Gemini fallback.
 * Call from a user gesture when models may need downloading.
 *
 * @param roomId — cache partition so language toggles per room stay cheap
 */
export async function translateDishNames(
	items: DishTranslateItem[],
	targetLang: string,
	onProgress?: ProgressFn,
	roomId = "_",
): Promise<HybridAiResult<TranslatedDish[]>> {
	if (items.length === 0) {
		return { result: [], mode: "on-device" };
	}

	const forceCloud = preferCloudAi();
	const itemHash = hashItems(items);
	const cacheKey = translationCacheKey(
		roomId,
		`${forceCloud ? "cloud:" : ""}${targetLang}`,
		itemHash,
	);
	const cached = readTranslationCache(cacheKey);
	if (cached) {
		const mode: HybridAiMode = forceCloud ? "cloud" : "on-device";
		notify(onProgress, { stage: "done", mode });
		return { result: cached, mode };
	}

	notify(onProgress, { stage: "checking" });

	if (!forceCloud && !unavailableCapabilities.has("translator")) {
		try {
			const result = await translateOnDevice(items, targetLang, onProgress);
			writeTranslationCache(cacheKey, result);
			notify(onProgress, { stage: "done", mode: "on-device" });
			return { result, mode: "on-device" };
		} catch (err) {
			markUnavailable(err);
			/* fall through to cloud */
		}
	}

	notify(onProgress, { stage: "running", mode: "cloud" });
	const result = await translateViaCloud(items, targetLang);
	writeTranslationCache(cacheKey, result);
	notify(onProgress, { stage: "done", mode: "cloud" });
	return { result, mode: "cloud" };
}

function buildStructuredSummary(payload: DinnerRecapPayload): string {
	if (payload.summaryText?.trim()) return payload.summaryText.trim();

	const dishes =
		payload.dishes.length > 0
			? payload.dishes.map((d) => `- ${d}`).join("\n")
			: "- (none)";
	const paid =
		payload.whoPaid.length > 0
			? payload.whoPaid.join(", ")
			: "(nobody marked paid)";
	const owes =
		payload.whoOwes.length > 0
			? payload.whoOwes
					.map((row) => `- ${row.name}: ${row.amountFormatted}`)
					.join("\n")
			: "- (settled)";

	return [
		`Restaurant: ${payload.restaurantName}`,
		"Dishes:",
		dishes,
		`Who paid: ${paid}`,
		"Who owes (exact amounts — do not change):",
		owes,
	].join("\n");
}

/**
 * Inject exact owed lines after AI prose. Amounts come from the caller
 * (formatted from `shared/math.ts` totals) — never recomputed by AI.
 */
export function injectExactOwes(
	recapProse: string,
	whoOwes: DinnerRecapPayload["whoOwes"],
): string {
	const prose = recapProse.trim();
	if (whoOwes.length === 0) return prose;

	const settlement = whoOwes
		.map((row) => `${row.name} owes ${row.amountFormatted}`)
		.join("; ");

	// Drop any AI-invented "owes $…" clauses before appending authoritative lines.
	const scrubbed = prose
		.replace(/\b\w[\w'’-]*\s+owes\s+[$€£¥]?\s*[\d.,]+(?:\s*[A-Za-z]{3})?/gi, "")
		.replace(/\s{2,}/g, " ")
		.replace(/\s+([.!?])/g, "$1")
		.trim();

	const lead = scrubbed || prose;
	return `${lead}${/[.!?]$/.test(lead) ? "" : "."} Exact split: ${settlement}.`;
}

async function recapOnDevice(
	summary: string,
	onProgress: ProgressFn | undefined,
): Promise<string> {
	if (unavailableCapabilities.has("summarizer") || !("Summarizer" in self)) {
		unavailableCapabilities.add("summarizer");
		throw new OnDeviceUnavailableError(
			"summarizer",
			"Chrome Built-in Summarizer not supported",
		);
	}

	const summarizer = await getOrCreateSummarizer(onProgress);
	notify(onProgress, { stage: "running", mode: "on-device" });

	let text: string;
	try {
		text = (
			await withTimeout(
				summarizer.summarize(summary),
				SUMMARIZE_TIMEOUT_MS,
				"Summarizer.summarize",
			)
		).trim();
	} catch (err) {
		summarizerPromise = null;
		destroySafe(summarizer);
		throw err;
	}

	if (!text || isUnavailableModelOutput(text)) {
		summarizerPromise = null;
		destroySafe(summarizer);
		throw new OnDeviceUnavailableError(
			"summarizer",
			text || "Summarizer returned an empty response",
		);
	}

	return text;
}

async function recapViaCloud(payload: DinnerRecapPayload): Promise<string> {
	const body = {
		restaurantName: payload.restaurantName,
		dishes: payload.dishes,
		whoPaid: payload.whoPaid,
		whoOwes: payload.whoOwes,
		...(payload.summaryText !== undefined
			? { summaryText: payload.summaryText }
			: {}),
	};
	const response = await fetch("/api/ai/recap", {
		method: "POST",
		headers: { "content-type": "application/json" },
		body: JSON.stringify(body),
	});
	const data = (await response.json()) as { recap?: string; error?: string };
	if (!response.ok || !data.recap) {
		throw new Error(data.error ?? `Cloud recap failed (${response.status})`);
	}
	return data.recap.trim();
}

export type GenerateDinnerRecapOptions = {
	/**
	 * When true (default), append exact owed lines from the payload after AI prose.
	 * Set false when the UI builds its own deterministic payment block for chat paste.
	 */
	injectSettlement?: boolean;
};

/**
 * Friendly dinner recap — on-device Summarizer first, Gemini fallback second.
 * Exact owed amounts from the payload (math-derived) are injected after AI by default.
 */
export async function generateDinnerRecap(
	payload: DinnerRecapPayload,
	onProgress?: ProgressFn,
	options?: GenerateDinnerRecapOptions,
): Promise<HybridAiResult<string>> {
	const summary = buildStructuredSummary(payload);
	const forceCloud = preferCloudAi();
	notify(onProgress, { stage: "checking" });

	let prose: string;
	let mode: HybridAiMode;

	if (!forceCloud && !unavailableCapabilities.has("summarizer")) {
		try {
			prose = await recapOnDevice(summary, onProgress);
			mode = "on-device";
		} catch (err) {
			markUnavailable(err);
			notify(onProgress, { stage: "running", mode: "cloud" });
			prose = await recapViaCloud(payload);
			mode = "cloud";
		}
	} else {
		notify(onProgress, { stage: "running", mode: "cloud" });
		prose = await recapViaCloud(payload);
		mode = "cloud";
	}

	const result =
		options?.injectSettlement === false
			? prose
			: injectExactOwes(prose, payload.whoOwes);
	notify(onProgress, { stage: "done", mode });
	return { result, mode };
}
