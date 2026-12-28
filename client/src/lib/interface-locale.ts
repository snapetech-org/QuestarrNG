import { useCallback, useSyncExternalStore } from "react";
import { getUiLabels, isLocaleLoaded, loadLocale } from "./locale-data";
import { getLocaleDirection } from "./locale-direction";
import {
  STABLE_INTERFACE_MESSAGES,
  type StableInterfaceMessageId,
} from "./stable-interface-messages";

export const INTERFACE_LANGUAGE_OPTIONS = [
  { value: "en", nativeName: "English", englishName: undefined },
  { value: "es", nativeName: "Español", englishName: "Spanish" },
  {
    value: "es-419",
    nativeName: "Español (Latinoamérica)",
    englishName: "Spanish (Latin America)",
  },
  { value: "zh-Hans", nativeName: "简体中文", englishName: "Simplified Chinese" },
  { value: "hi", nativeName: "हिन्दी", englishName: "Hindi" },
  { value: "de", nativeName: "Deutsch", englishName: "German" },
  { value: "ja", nativeName: "日本語", englishName: "Japanese" },
  { value: "fr", nativeName: "Français", englishName: "French" },
  { value: "fr-CA", nativeName: "Français (Canada)", englishName: "French (Canada)" },
  { value: "pt-BR", nativeName: "Português (Brasil)", englishName: "Brazilian Portuguese" },
  { value: "ar", nativeName: "العربية", englishName: "Arabic" },
  { value: "ko", nativeName: "한국어", englishName: "Korean" },
  { value: "zh-Hant", nativeName: "繁體中文", englishName: "Traditional Chinese" },
  { value: "vi", nativeName: "Tiếng Việt", englishName: "Vietnamese" },
  { value: "id", nativeName: "Bahasa Indonesia", englishName: "Indonesian" },
  { value: "it", nativeName: "Italiano", englishName: "Italian" },
  { value: "nl", nativeName: "Nederlands", englishName: "Dutch" },
  { value: "pl", nativeName: "Polski", englishName: "Polish" },
  { value: "pt-PT", nativeName: "Português (Portugal)", englishName: "European Portuguese" },
  { value: "ru", nativeName: "Русский", englishName: "Russian" },
  { value: "uk", nativeName: "Українська", englishName: "Ukrainian" },
  { value: "tr", nativeName: "Türkçe", englishName: "Turkish" },
  { value: "cs", nativeName: "Čeština", englishName: "Czech" },
  { value: "hu", nativeName: "Magyar", englishName: "Hungarian" },
  { value: "sv", nativeName: "Svenska", englishName: "Swedish" },
  { value: "da", nativeName: "Dansk", englishName: "Danish" },
  { value: "nb", nativeName: "Norsk bokmål", englishName: "Norwegian Bokmål" },
  { value: "bg", nativeName: "Български", englishName: "Bulgarian" },
  { value: "fa", nativeName: "فارسی", englishName: "Persian" },
  { value: "he", nativeName: "עברית", englishName: "Hebrew" },
  { value: "th", nativeName: "ไทย", englishName: "Thai" },
  { value: "ms", nativeName: "Bahasa Melayu", englishName: "Malay" },
  { value: "bn", nativeName: "বাংলা", englishName: "Bengali" },
  { value: "az", nativeName: "Azərbaycanca", englishName: "Azerbaijani" },
  { value: "kk", nativeName: "Қазақша", englishName: "Kazakh" },
  { value: "uz", nativeName: "Oʻzbekcha", englishName: "Uzbek" },
] as const;

export type InterfaceLanguage = (typeof INTERFACE_LANGUAGE_OPTIONS)[number]["value"];
const STORAGE_KEY = "questarr.interface-language";
const listeners = new Set<() => void>();
const LOCALIZABLE_ATTRIBUTES = ["title", "placeholder", "aria-label", "alt"] as const;
const LOCALIZABLE_ATTRIBUTE_MARKERS = LOCALIZABLE_ATTRIBUTES.flatMap((target) => [
  `data-i18n-${target}`,
  `data-i18n-${target}-values`,
]);

export function getInterfaceCollator(
  language: InterfaceLanguage = "en",
  options?: Intl.CollatorOptions
): Intl.Collator {
  return new Intl.Collator(language, { sensitivity: "base", ...options });
}

function isInterfaceLanguage(value: string | null): value is InterfaceLanguage {
  return INTERFACE_LANGUAGE_OPTIONS.some((option) => option.value === value);
}

export const INTERFACE_LANGUAGE_FALLBACKS = {
  es: {
    default: "es",
    latinAmerica: "es-419",
    latinAmericaRegions: [
      "419",
      "ar",
      "bo",
      "br",
      "bz",
      "cl",
      "co",
      "cr",
      "cu",
      "do",
      "ec",
      "gt",
      "hn",
      "mx",
      "ni",
      "pa",
      "pe",
      "pr",
      "py",
      "sv",
      "us",
      "uy",
      "ve",
    ],
  },
  fr: { default: "fr", regions: { ca: "fr-CA" } },
  pt: {
    default: "pt-BR",
    regions: { br: "pt-BR", pt: "pt-PT" },
    unavailableFallback: "pt-BR",
  },
  zh: {
    default: "zh-Hans",
    script: { hans: "zh-Hans", hant: "zh-Hant" },
    region: { cn: "zh-Hans", sg: "zh-Hans", tw: "zh-Hant", hk: "zh-Hant", mo: "zh-Hant" },
  },
} as const;

function availableInterfaceLanguage(value: string): InterfaceLanguage | undefined {
  const normalized = value.toLowerCase();
  return INTERFACE_LANGUAGE_OPTIONS.find((option) => option.value.toLowerCase() === normalized)
    ?.value;
}

function localeRegion(subtags: string[]): string | undefined {
  const extensionStart = subtags.findIndex((subtag, index) => index > 0 && subtag.length === 1);
  const coreSubtags = extensionStart === -1 ? subtags.slice(1) : subtags.slice(1, extensionStart);
  return coreSubtags.find((subtag) => subtag === "419" || /^[a-z]{2}$/u.test(subtag));
}

export function resolveInterfaceLanguage(candidate: string): InterfaceLanguage | undefined {
  const normalized = candidate.trim().replaceAll("_", "-").toLowerCase();
  if (!normalized) return undefined;
  const subtags = normalized.split("-");
  const base = subtags[0] ?? "";
  if (!base) return undefined;
  const region = localeRegion(subtags);

  if (base === "no" || base === "nn") return availableInterfaceLanguage("nb");
  if (base === "iw") return availableInterfaceLanguage("he");

  if (base === "zh") {
    const script = subtags.find((subtag) => subtag === "hans" || subtag === "hant");
    if (script === "hans" || script === "hant") {
      return availableInterfaceLanguage(INTERFACE_LANGUAGE_FALLBACKS.zh.script[script]);
    }
    const regional = region
      ? INTERFACE_LANGUAGE_FALLBACKS.zh.region[
          region as keyof typeof INTERFACE_LANGUAGE_FALLBACKS.zh.region
        ]
      : undefined;
    return availableInterfaceLanguage(regional ?? INTERFACE_LANGUAGE_FALLBACKS.zh.default);
  }

  if (base === "es") {
    const isLatinAmerican =
      region !== undefined &&
      INTERFACE_LANGUAGE_FALLBACKS.es.latinAmericaRegions.includes(
        region as (typeof INTERFACE_LANGUAGE_FALLBACKS.es.latinAmericaRegions)[number]
      );
    const preferred = isLatinAmerican
      ? INTERFACE_LANGUAGE_FALLBACKS.es.latinAmerica
      : INTERFACE_LANGUAGE_FALLBACKS.es.default;
    return availableInterfaceLanguage(preferred) ?? availableInterfaceLanguage("es");
  }

  if (base === "fr") {
    const preferred =
      region === "ca"
        ? INTERFACE_LANGUAGE_FALLBACKS.fr.regions.ca
        : INTERFACE_LANGUAGE_FALLBACKS.fr.default;
    return availableInterfaceLanguage(preferred) ?? availableInterfaceLanguage("fr");
  }

  if (base === "pt") {
    const preferred = region
      ? INTERFACE_LANGUAGE_FALLBACKS.pt.regions[
          region as keyof typeof INTERFACE_LANGUAGE_FALLBACKS.pt.regions
        ]
      : undefined;
    return (
      (preferred ? availableInterfaceLanguage(preferred) : undefined) ??
      availableInterfaceLanguage("pt") ??
      availableInterfaceLanguage(INTERFACE_LANGUAGE_FALLBACKS.pt.unavailableFallback)
    );
  }

  return availableInterfaceLanguage(base);
}

export function getBrowserInterfaceLanguage(
  browser: Pick<Navigator, "language" | "languages"> | null = typeof navigator === "undefined"
    ? null
    : navigator
): InterfaceLanguage {
  if (!browser) return "en";
  const candidates = browser.languages?.length ? browser.languages : [browser.language];
  for (const candidate of candidates) {
    const resolved = resolveInterfaceLanguage(candidate);
    if (resolved) return resolved;
  }
  return "en";
}
function browserLanguage(): InterfaceLanguage {
  return getBrowserInterfaceLanguage();
}

function readLanguage(): InterfaceLanguage {
  try {
    const stored = typeof localStorage === "undefined" ? null : localStorage.getItem(STORAGE_KEY);
    return isInterfaceLanguage(stored) ? stored : browserLanguage();
  } catch {
    return browserLanguage();
  }
}

const SOURCE_TO_MESSAGE_ID = new Map<string, StableInterfaceMessageId>(
  Object.entries(STABLE_INTERFACE_MESSAGES).map(([id, source]) => [
    source,
    id as StableInterfaceMessageId,
  ])
);

function resolveInterfaceMessageId(reference: string): StableInterfaceMessageId | undefined {
  if (Object.hasOwn(STABLE_INTERFACE_MESSAGES, reference)) {
    return reference as StableInterfaceMessageId;
  }
  return SOURCE_TO_MESSAGE_ID.get(reference);
}

/** Returns true for a stable ID or a recognized legacy English source alias. */
export function hasInterfaceMessage(reference: string): boolean {
  return resolveInterfaceMessageId(reference) !== undefined;
}

export function getInterfaceTextLanguage(
  reference: string,
  language: InterfaceLanguage
): InterfaceLanguage {
  const id = resolveInterfaceMessageId(reference);
  if (language === "en" || !id) return "en";
  const translated = getUiLabels(language)?.[id];
  return translated && translated !== STABLE_INTERFACE_MESSAGES[id] ? language : "en";
}

export function getInterfaceTextDirection(
  reference: string,
  language: InterfaceLanguage
): "ltr" | "rtl" {
  return getInterfaceLanguageDirection(getInterfaceTextLanguage(reference, language));
}

export function formatInterfaceMessage(
  reference: string,
  values: Record<string, string | number>,
  language: InterfaceLanguage = getInterfaceLanguage()
): string {
  const id = resolveInterfaceMessageId(reference);
  const source = id ? STABLE_INTERFACE_MESSAGES[id] : reference;
  const template = id && language !== "en" ? (getUiLabels(language)?.[id] ?? source) : source;
  return template.replace(/\{([A-Za-z][A-Za-z0-9_]*)\}/g, (placeholder, name: string) => {
    const value = values[name];
    if (value === undefined) return placeholder;
    const text = String(value);
    return text &&
      (getInterfaceTextDirection(reference, language) === "rtl" ||
        /[\u0590-\u08ff\u202a-\u202e\u2066-\u2069]/u.test(text))
      ? `\u2068${text}\u2069`
      : text;
  });
}

export type InterfacePluralForms = Readonly<
  Partial<Record<Intl.LDMLPluralRule, StableInterfaceMessageId>>
> & {
  other: StableInterfaceMessageId;
  exact?: Readonly<Record<string, StableInterfaceMessageId>>;
};

export function translateInterfaceMessage(
  id: StableInterfaceMessageId,
  language: InterfaceLanguage = activeLanguage
): string {
  return translateInterfaceLabel(id, language);
}

export function getInterfaceMessageTextLanguage(
  id: StableInterfaceMessageId,
  language: InterfaceLanguage
): InterfaceLanguage {
  return getInterfaceTextLanguage(id, language);
}

export function getInterfaceMessageTextDirection(
  id: StableInterfaceMessageId,
  language: InterfaceLanguage
): "ltr" | "rtl" {
  return getInterfaceLanguageDirection(getInterfaceMessageTextLanguage(id, language));
}

export function formatInterfaceMessageById(
  id: StableInterfaceMessageId,
  values: Record<string, string | number>,
  language: InterfaceLanguage = activeLanguage
): string {
  return formatInterfaceMessage(id, values, language);
}

/** Select a CLDR plural category before interpolating the selected catalog message. */
export function formatInterfacePluralMessage(
  count: number,
  forms: InterfacePluralForms,
  values: Record<string, string | number> = {},
  language: InterfaceLanguage = activeLanguage,
  formattedCount = new Intl.NumberFormat(language).format(count)
): string {
  const exact = forms.exact?.[String(count)];
  const category = new Intl.PluralRules(language).select(count);
  const template = exact ?? forms[category] ?? forms.other;
  return formatInterfaceMessage(template, { ...values, count: formattedCount }, language);
}

/** Select a message branch by a non-numeric value, with a required fallback. */
export function formatInterfaceSelectMessage(
  selection: string,
  forms: Readonly<Record<string, StableInterfaceMessageId>> & {
    other: StableInterfaceMessageId;
  },
  values: Record<string, string | number> = {},
  language: InterfaceLanguage = activeLanguage
): string {
  return formatInterfaceMessage(
    forms[selection] ?? forms.other,
    { ...values, selection },
    language
  );
}

function applyDocumentLanguage() {
  if (typeof document === "undefined") return;
  document.documentElement.lang = activeLanguage;
  document.documentElement.dir = getInterfaceLanguageDirection(activeLanguage);
  localizeMarkedAttributes(document.documentElement);
  if (!attributeObserver && typeof MutationObserver !== "undefined") {
    attributeObserver = new MutationObserver((records) => {
      for (const record of records) {
        if (record.type === "attributes") {
          if (record.target instanceof Element) localizeMarkedAttributes(record.target);
          continue;
        }
        for (const node of record.addedNodes) {
          if (node instanceof Element) localizeMarkedAttributes(node);
        }
      }
    });
    attributeObserver.observe(document.documentElement, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: LOCALIZABLE_ATTRIBUTE_MARKERS,
    });
  }
}

let attributeObserver: MutationObserver | undefined;

function localizeMarkedAttributes(root: Element) {
  const elements = [
    root,
    ...root.querySelectorAll(
      "[data-i18n-title], [data-i18n-placeholder], [data-i18n-aria-label], [data-i18n-alt]"
    ),
  ];
  for (const element of elements) {
    for (const target of LOCALIZABLE_ATTRIBUTES) {
      const marker = `data-i18n-${target}`;
      const source = element.getAttribute(marker);
      if (source === null) continue;
      const rawValues = element.getAttribute(`data-i18n-${target}-values`);
      let values: Record<string, string | number> | undefined;
      if (rawValues) {
        try {
          const parsed: unknown = JSON.parse(rawValues);
          if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
            values = Object.fromEntries(
              Object.entries(parsed).filter(
                (entry): entry is [string, string | number] =>
                  typeof entry[1] === "string" || typeof entry[1] === "number"
              )
            );
          }
        } catch {
          values = undefined;
        }
      }
      const text = values
        ? formatInterfaceMessage(source, values, activeLanguage)
        : translateInterfaceLabel(source, activeLanguage);
      element.setAttribute(target, text);
    }
  }
}

let activeLanguage = readLanguage();

function notify() {
  listeners.forEach((listener) => listener());
}

if (typeof window !== "undefined") {
  window.addEventListener("storage", (event) => {
    if (event.key !== STORAGE_KEY && event.key !== null) return;
    void activate(readLanguage());
  });
}

export function applyInitialInterfaceLanguage(): Promise<void> | void {
  return activate(readLanguage());
}

let requestedLanguage: InterfaceLanguage = activeLanguage;

/** Switches now when the catalog is in memory, otherwise as soon as it has loaded. */
function activate(language: InterfaceLanguage): Promise<void> | void {
  requestedLanguage = language;
  const apply = () => {
    if (requestedLanguage !== language) return;
    activeLanguage = language;
    applyDocumentLanguage();
    notify();
  };
  if (!isLocaleLoaded(language)) return loadLocale(language).then(apply);
  apply();
}

export function setInterfaceLanguage(language: InterfaceLanguage): void {
  try {
    localStorage.setItem(STORAGE_KEY, language);
  } catch {
    // Keep the current tab usable when browser storage is disabled.
  }
  void activate(language);
}

export function getInterfaceLanguage(): InterfaceLanguage {
  return activeLanguage;
}

export function translateInterfaceLabel(
  reference: string,
  language: InterfaceLanguage = activeLanguage
): string {
  const id = resolveInterfaceMessageId(reference);
  if (!id) return reference;
  const source = STABLE_INTERFACE_MESSAGES[id];
  if (language === "en") return source;
  const translated = getUiLabels(language)?.[id];
  return typeof translated === "string" && translated.trim() ? translated : source;
}

export function getInterfaceLanguageDirection(language: InterfaceLanguage | string): "ltr" | "rtl" {
  return getLocaleDirection(language);
}

export function useInterfaceLanguage() {
  const language = useSyncExternalStore<InterfaceLanguage>(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => activeLanguage,
    () => "en"
  );
  const t = useCallback((source: string) => translateInterfaceLabel(source, language), [language]);
  const tId = useCallback(
    (id: StableInterfaceMessageId) => translateInterfaceMessage(id, language),
    [language]
  );
  const languageForId = useCallback(
    (id: StableInterfaceMessageId) => getInterfaceMessageTextLanguage(id, language),
    [language]
  );
  const directionForId = useCallback(
    (id: StableInterfaceMessageId) => getInterfaceMessageTextDirection(id, language),
    [language]
  );
  const languageFor = useCallback(
    (source: string) => getInterfaceTextLanguage(source, language),
    [language]
  );
  const directionFor = useCallback(
    (source: string) => getInterfaceTextDirection(source, language),
    [language]
  );
  return {
    language,
    setLanguage: setInterfaceLanguage,
    t,
    tId,
    languageFor,
    directionFor,
    languageForId,
    directionForId,
  };
}
