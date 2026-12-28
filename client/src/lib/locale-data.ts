/** Translation catalogs, loaded one language at a time so the app only ships what it shows. */
export interface ApiErrorCatalog {
  details: Record<string, string>;
  templates: Record<string, string>;
  igdb: Record<string, string>;
  codes: Record<string, string>;
}

const uiModules = import.meta.glob<Record<string, string>>("./ui-locales/*.json", {
  import: "default",
});
const apiModules = import.meta.glob<ApiErrorCatalog>("./api-error-locales/*.json", {
  import: "default",
});

const uiLabels = new Map<string, Record<string, string>>();
const apiCatalogs = new Map<string, ApiErrorCatalog>();

export function getUiLabels(language: string): Record<string, string> | undefined {
  return uiLabels.get(language);
}

export function getApiErrorCatalog(language: string): ApiErrorCatalog | undefined {
  return apiCatalogs.get(language);
}

export function isLocaleLoaded(language: string): boolean {
  return language === "en" || uiLabels.has(language);
}

export async function loadLocale(language: string): Promise<void> {
  if (isLocaleLoaded(language)) return;
  try {
    const [labels, apiErrors] = await Promise.all([
      uiModules[`./ui-locales/${language}.json`]?.(),
      apiModules[`./api-error-locales/${language}.json`]?.(),
    ]);
    if (apiErrors) apiCatalogs.set(language, apiErrors);
    if (labels) uiLabels.set(language, labels);
  } catch (error) {
    // English stays on screen; the next selection retries.
    console.warn("Could not load the translation catalog for " + language, error);
  }
}

export async function loadAllLocales(): Promise<void> {
  await Promise.all(
    Object.keys(uiModules).map((path) => loadLocale(path.slice("./ui-locales/".length, -5)))
  );
}
