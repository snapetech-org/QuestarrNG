import { serviceMessage, type ServiceMessageDescriptor } from "./service-messages.js";
import { parseJsonObject } from "./json-object-utils.js";

/**
 * Reads the configured default archive-unpack password from a downloader's settings.
 *
 * @param settings - A JSON-encoded settings object
 * @returns The non-empty configured password, or `undefined` when no valid password is configured
 */
export function getArchivePasswordSetting(settings: string | null | undefined): string | undefined {
  const { archivePassword } = parseJsonObject(settings);
  return typeof archivePassword === "string" ? archivePassword || undefined : undefined;
}

/**
 * Resolves the archive password for a download and enforces HTTPS when a password is available.
 *
 * @param requestPassword - The password specified for the individual request
 * @param settings - JSON-encoded downloader settings containing the default password
 * @param baseUrl - The downloader base URL used to determine connection security
 * @param downloaderTypeLabel - The downloader name included in an insecure-connection error
 * @returns The resolved password, or an error message when sending it over HTTP is refused
 */
export function resolveArchivePassword(
  requestPassword: string | undefined,
  settings: string | null | undefined,
  baseUrl: string,
  downloaderTypeLabel: string,
  allowInsecureLan = false
): { password?: string | undefined; error?: string; errorI18n?: ServiceMessageDescriptor } {
  const password = requestPassword || getArchivePasswordSetting(settings);
  if (password && !allowInsecureLan && !baseUrl.startsWith("https://")) {
    const { message, ...errorI18n } = serviceMessage("service.archive_password_https", {
      client: downloaderTypeLabel,
    });
    return { error: message, errorI18n };
  }
  return { password };
}
