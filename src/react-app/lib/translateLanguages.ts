export const TRANSLATE_LANGUAGES = [
	{ code: null, label: "Original", native: "Show original dish names" },
	{ code: "en", label: "English", native: "English" },
	{ code: "th", label: "Thai", native: "ไทย" },
	{ code: "ja", label: "Japanese", native: "日本語" },
	{ code: "zh-Hans", label: "Chinese", native: "简体中文" },
	{ code: "ko", label: "Korean", native: "한국어" },
	{ code: "my", label: "Burmese", native: "မြန်မာ" },
] as const;

export type TranslateLanguageCode =
	(typeof TRANSLATE_LANGUAGES)[number]["code"];
