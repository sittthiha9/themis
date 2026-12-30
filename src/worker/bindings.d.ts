/** Worker secrets / vars / bindings (augments generated Env). */
interface Env {
	GEMINI_API_KEY?: string;
	GEMINI_MODEL?: string;
	PAYMENT_ASSETS: R2Bucket;
}
