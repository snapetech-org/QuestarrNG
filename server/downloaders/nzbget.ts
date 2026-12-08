import {
  serviceMessage,
  ServiceMessageError,
  serviceErrorResult,
  serviceErrorValue,
} from "../../shared/service-messages.js";
import type { Downloader, DownloadStatus, DownloadDetails } from "../../shared/schema.js";
import { resolveArchivePassword } from "../../shared/archive-password.js";
import { downloadersLogger } from "../logger.js";
import { XMLParser } from "fast-xml-parser";
import { isSafeUrl, safeFetch } from "../ssrf.js";
import type { DownloadRequest, DownloaderClient } from "./types.js";
import {
  assertCredentialsAllowed,
  buildBasicAuthHeader,
  fixNzbUrlEncoding,
  logDownloaderDebugResponse,
  findTorrentByTagNull,
} from "./utils.js";

interface NZBGetListResult {
  NZBID: number;
  NZBName: string;
  Status: string;
  FileSizeMB: number;
  RemainingSizeMB: number;
  DownloadedSizeMB: number;
  Category: string;
  DownloadRate: number;
  PostInfoText: string;
  PostStageProgress: number;
  PostStageTimeSec: number;
}

interface NZBGetHistoryResult {
  NZBID: number;
  Name: string;
  Status: string;
  FileSizeMB: number;
  Category: string;
  DownloadTimeSec: number;
  ParStatus: string; // "SUCCESS", "FAILURE", "REPAIR_POSSIBLE", "MANUAL", "NONE"
  UnpackStatus: string; // "SUCCESS", "FAILURE", "NONE"
  FailedArticles: number;
  DeleteStatus: string;
  DestDir: string;
}

export class NZBGetClient implements DownloaderClient {
  private downloader: Downloader;

  constructor(downloader: Downloader) {
    this.downloader = downloader;
  }

  private getBaseUrl(): string {
    let baseUrl = this.downloader.url;
    if (!baseUrl.startsWith("http://") && !baseUrl.startsWith("https://")) {
      const protocol = this.downloader.useSsl ? "https://" : "http://";
      baseUrl = protocol + baseUrl;
    }

    try {
      const urlObj = new URL(baseUrl);
      if (this.downloader.port) {
        urlObj.port = this.downloader.port.toString();
      }
      return urlObj.toString().replace(/\/$/, "");
    } catch {
      return baseUrl.replace(/\/$/, "");
    }
  }

  private escapeXml(str: string): string {
    return str
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&apos;");
  }

  private buildXMLValue(param: unknown): string {
    if (typeof param === "boolean") {
      return `<boolean>${param ? 1 : 0}</boolean>`;
    } else if (typeof param === "number") {
      if (Number.isInteger(param)) {
        return `<int>${param}</int>`;
      }
      return `<double>${param}</double>`;
    } else if (typeof param === "string") {
      return `<string>${this.escapeXml(param)}</string>`;
    } else if (Array.isArray(param)) {
      const data = param.map((p) => `<value>${this.buildXMLValue(p)}</value>`).join("");
      return `<array><data>${data}</data></array>`;
    } else if (typeof param === "object" && param !== null) {
      const members = Object.entries(param)
        .map(
          ([k, v]) =>
            `<member><name>${this.escapeXml(k)}</name><value>${this.buildXMLValue(v)}</value></member>`
        )
        .join("");
      return `<struct>${members}</struct>`;
    }
    return "";
  }

  private parseValueObj(valueObj: unknown): unknown {
    if (typeof valueObj !== "object" || valueObj === null) {
      return valueObj;
    }

    // Unwrap array if it's a value array from fast-xml-parser (due to isArray config)
    let obj = valueObj;
    if (Array.isArray(obj)) {
      obj = obj[0];
      if (typeof obj !== "object" || obj === null) {
        return obj;
      }
    }

    const rec = obj as Record<string, unknown>;

    // With parseTagValue: false and textNodeName: "_text", values might be wrapped
    const getValue = (v: unknown) =>
      v && typeof v === "object" && "_text" in v ? (v as Record<string, unknown>)._text : v;

    if ("string" in rec) return getValue(rec.string);
    if ("int" in rec) return Number.parseInt(getValue(rec.int) as string);
    if ("i4" in rec) return Number.parseInt(getValue(rec.i4) as string);
    if ("boolean" in rec) {
      const boolVal = getValue(rec.boolean);
      return boolVal == 1 || boolVal === "1";
    }
    if ("double" in rec) return Number.parseFloat(getValue(rec.double) as string);
    if ("base64" in rec) return getValue(rec.base64);

    if ("array" in rec) {
      const arrayObj = rec["array"] as Record<string, unknown>;
      const data = arrayObj["data"];
      if (!data) return [];

      const dataBlock = Array.isArray(data) ? data[0] : data;

      if (!dataBlock || typeof dataBlock !== "object" || !("value" in dataBlock)) return [];

      const values = Array.isArray((dataBlock as Record<string, unknown>).value)
        ? (dataBlock as Record<string, unknown>).value
        : [(dataBlock as Record<string, unknown>).value];
      return (values as unknown[]).map((v: unknown) => this.parseValueObj(v));
    }

    if ("struct" in rec) {
      const structObj = rec["struct"] as Record<string, unknown>;
      const members = structObj["member"] as Record<string, unknown>[];
      if (!members) return {};

      const result: Record<string, unknown> = {};
      for (const m of members) {
        if (m["name"] && m["value"]) {
          result[getValue(m["name"]) as string] = this.parseValueObj(m["value"]);
        }
      }
      return result;
    }

    // Handle direct value text if none of the above matched (e.g. <value>string</value> without <string> tag?)
    // XML-RPC spec says <value> without type is string.
    if ("_text" in rec) return rec._text;

    // Fallback
    return String(Object.values(rec)[0]);
  }

  /**
   * Sends an NZBGet XML-RPC request, adding Basic authentication when configured.
   *
   * @param requireHttps - Whether redirects must remain on HTTPS, used for requests
   * whose payload contains an archive password.
   * @throws If the transport policy forbids the configured credentials, the HTTP
   * call fails, or NZBGet's response is itself an XML-RPC fault.
   */
  private async makeXMLRPCRequest(
    method: string,
    params: unknown[] = [],
    requireHttps = false
  ): Promise<unknown> {
    const baseUrl = this.getBaseUrl();
    const path = this.downloader.urlPath || "xmlrpc";
    const url = `${baseUrl}/${path.replace(/^\//, "")}`;

    const xmlParams = params
      .map((param) => `<param><value>${this.buildXMLValue(param)}</value></param>`)
      .join("");

    const xmlBody = `<?xml version="1.0"?>
<methodCall>
  <methodName>${this.escapeXml(method)}</methodName>
  <params>
    ${xmlParams}
  </params>
</methodCall>`;

    const headers: Record<string, string> = {
      "Content-Type": "text/xml",
      "User-Agent": "Questarr/1.0",
    };

    if (this.downloader.username && this.downloader.password) {
      assertCredentialsAllowed(this.downloader, url, "NZBGet");
      headers["Authorization"] = buildBasicAuthHeader(
        this.downloader.username,
        this.downloader.password
      );
    }

    // PPParameters (the trailing "append" param) can carry secrets we hand NZBGet's
    // post-processors -- e.g. "*Unpack:Password" for the archive password -- so redact
    // every entry's value rather than logging it in the clear alongside the NZB content.
    const redactPPParameters = (values: unknown[]): unknown[] => {
      const lastIndex = values.length - 1;
      const ppParameters = values[lastIndex];
      if (!Array.isArray(ppParameters)) return values;
      const redacted = ppParameters.map((param) =>
        param && typeof param === "object" && "Name" in param
          ? { ...param, Value: "<redacted>" }
          : param
      );
      return [...values.slice(0, lastIndex), redacted];
    };

    const logParams =
      method === "append" && params.length > 1
        ? redactPPParameters([params[0], "<base64_content_truncated>", ...params.slice(2)])
        : params;

    downloadersLogger.debug({ url, method, params: logParams }, "Making NZBGet XML-RPC request");

    // requireHttps is set by addDownload exactly when this request carries the archive
    // password -- refuse to follow a redirect to a non-HTTPS hop, since a compromised or
    // MITM'd NZBGet could otherwise bounce the credential-bearing request body to a
    // plaintext endpoint mid-flight (a 307/308 redirect preserves the POST body as-is).
    const response = await safeFetch(url, {
      allowPrivate: true,
      method: "POST",
      headers,
      body: xmlBody,
      signal: AbortSignal.timeout(30000),
      requireHttps,
    });

    await logDownloaderDebugResponse("NZBGet", method, url, response);

    if (!response.ok) {
      const errorText = await response
        .text()
        .catch(() => serviceMessage("service.no_error_details", {}));
      throw new ServiceMessageError("service.http_error", {
        status: response.status,
        error: errorText,
      });
    }

    const responseText = await response.text();

    const parser = new XMLParser({
      ignoreAttributes: true,
      parseTagValue: false,
      textNodeName: "_text",
      isArray: (name) => {
        return ["member", "data", "value", "param"].includes(name);
      },
    });

    const parsed = parser.parse(responseText);

    if (parsed.methodResponse?.fault) {
      const fault = this.parseValueObj(parsed.methodResponse.fault.value) as Record<
        string,
        unknown
      >;
      throw new ServiceMessageError("service.nzbget_fault", {
        error: String(fault["faultString"]),
        code: String(fault["faultCode"]),
      });
    }

    if (parsed.methodResponse?.params?.param) {
      const params = parsed.methodResponse.params.param;
      const param = Array.isArray(params) ? params[0] : params;

      if (param && param.value) {
        return this.parseValueObj(param.value);
      }
    }

    return null;
  }

  async testConnection(): Promise<{ success: boolean; message: string }> {
    try {
      const version = await this.makeXMLRPCRequest("version");
      return {
        success: true,
        ...serviceMessage("service.connected_version", {
          client: "NZBGet",
          version: String(version),
        }),
      };
    } catch (error) {
      const errorMessage = serviceErrorValue(error);
      const baseUrl = this.getBaseUrl();
      downloadersLogger.error({ error, url: baseUrl }, "NZBGet connection test failed");
      return {
        success: false,
        ...serviceMessage("service.connection_failed_at", {
          client: "NZBGet",
          url: baseUrl,
          error: errorMessage,
        }),
      };
    }
  }

  async logVersionInfo(): Promise<void> {
    const version = await this.makeXMLRPCRequest("version");
    downloadersLogger.info(
      {
        downloaderId: this.downloader.id,
        downloaderType: this.downloader.type,
        version,
      },
      "Downloader version probe completed"
    );
  }

  async addDownload(
    request: DownloadRequest
  ): Promise<{ success: boolean; id?: string; message: string }> {
    try {
      if (!(await isSafeUrl(request.url))) {
        return {
          success: false,
          ...serviceMessage("service.unsafe_url_blocked", { url: request.url }),
        };
      }

      // Keep &file= intact — Prowlarr uses it for link validation.
      const nzbUrl = fixNzbUrlEncoding(request.url);
      // The release link points at the configured indexer, which is commonly on a private
      // LAN address. isSafeUrl(request.url) above already permits private networks for this
      // self-hosted flow, so match that here; metadata/link-local ranges stay blocked inside
      // safeFetch regardless of allowPrivate.
      const nzbResponse = await safeFetch(nzbUrl, {
        maxResponseBytes: 50 * 1024 * 1024,
        allowPrivate: true,
      });
      if (!nzbResponse.ok) {
        return {
          success: false,
          ...serviceMessage("service.nzb_fetch_failed", { error: nzbResponse.statusText }),
        };
      }

      const nzbContent = await nzbResponse.text();
      const base64Content = Buffer.from(nzbContent).toString("base64");

      const category = request.category || this.downloader.category || "";

      // Many usenet releases (e.g. G4U) ship as password-protected archives. NZBGet's
      // built-in Unpack post-processor reads a per-NZB override via the well-known
      // "*Unpack:Password" PPParameter — configured per-downloader since it's usually
      // a fixed indexer/group convention.
      const {
        password,
        error: passwordError,
        errorI18n: passwordMetadata,
      } = resolveArchivePassword(
        request.password,
        this.downloader.settings,
        this.getBaseUrl(),
        "NZBGet"
      );
      if (passwordError) {
        return { success: false, message: passwordError, ...passwordMetadata };
      }

      const nzbId = (await this.makeXMLRPCRequest(
        "append",
        [
          request.title || "download.nzb",
          base64Content,
          category,
          request.priority || 0,
          false, // AddToTop
          false, // AddPaused
          "", // DupeKey
          0, // DupeScore
          "SCORE", // DupeMode
          password ? [{ Name: "*Unpack:Password", Value: password }] : [], // PPParameters
        ],
        !!password
      )) as number;

      if (nzbId > 0) {
        return {
          success: true,
          id: nzbId.toString(),
          ...serviceMessage("service.nzb_added", {}),
        };
      }

      return { success: false, ...serviceMessage("service.nzb_add_invalid_id", {}) };
    } catch (error) {
      return serviceErrorResult(error, serviceMessage("interface.unknown_error_ce512b43", {}));
    }
  }

  async getDownloadStatus(
    id: string,
    options?: { throwOnError?: boolean }
  ): Promise<DownloadStatus | null> {
    try {
      const queue = (await this.makeXMLRPCRequest("listgroups")) as NZBGetListResult[];
      const item = queue.find((q) => q.NZBID.toString() === id);

      if (!item) {
        // Check history
        return await this.getFromHistory(id, options);
      }

      const progress =
        item.FileSizeMB > 0
          ? ((item.FileSizeMB - item.RemainingSizeMB) / item.FileSizeMB) * 100
          : 0;

      // Calculate ETA
      let eta: number | undefined;
      if (item.DownloadRate > 0 && item.RemainingSizeMB > 0) {
        eta = (item.RemainingSizeMB * 1024 * 1024) / item.DownloadRate;
      }

      // Map NZBGet status
      let status: DownloadStatus["status"];
      let repairStatus: DownloadStatus["repairStatus"];
      let unpackStatus: DownloadStatus["unpackStatus"];

      switch (item.Status) {
        case "DOWNLOADING":
        case "FETCHING":
          status = "downloading";
          break;
        case "PAUSED":
          status = "paused";
          break;
        case "POST_PROCESSING":
          if (item.PostInfoText.includes("Repairing")) {
            status = "repairing";
            repairStatus = "repairing";
          } else if (
            item.PostInfoText.includes("Unpacking") ||
            item.PostInfoText.includes("Extracting")
          ) {
            status = "unpacking";
            unpackStatus = "unpacking";
          } else {
            status = "downloading";
          }
          break;
        default:
          status = "downloading";
      }

      return {
        id: item.NZBID.toString(),
        name: item.NZBName,
        downloadType: "usenet",
        status,
        progress,
        downloadSpeed: item.DownloadRate,
        eta,
        size: item.FileSizeMB * 1024 * 1024,
        downloaded: item.DownloadedSizeMB * 1024 * 1024,
        category: item.Category,
        repairStatus,
        unpackStatus,
      };
    } catch (error) {
      downloadersLogger.error({ error }, "Failed to get NZBGet status");
      if (options?.throwOnError) throw error;
      return null;
    }
  }

  private async getFromHistory(
    id: string,
    options?: { throwOnError?: boolean }
  ): Promise<DownloadStatus | null> {
    try {
      const history = (await this.makeXMLRPCRequest("history")) as NZBGetHistoryResult[];
      const item = history.find((h) => h.NZBID.toString() === id);

      if (!item) {
        return null;
      }

      let status: DownloadStatus["status"];
      let repairStatus: DownloadStatus["repairStatus"];
      let unpackStatus: DownloadStatus["unpackStatus"];

      // NZBGet's history Status field is "<overall>/<detail>", where the detail
      // suffix varies depending on which post-processing step it last reflects
      // (e.g. "SUCCESS/ALL", "SUCCESS/GOOD", "SUCCESS/UNPACK", "SUCCESS/HEALTH",
      // "SUCCESS/COPY", "SUCCESS/MARK"). Matching only "SUCCESS/ALL" caused
      // legitimately completed downloads to be reported as failed/aborted.
      if (item.Status.startsWith("SUCCESS/")) {
        status = "completed";
        repairStatus =
          item.ParStatus === "SUCCESS" || item.ParStatus === "NONE" ? "good" : "failed";
        unpackStatus =
          item.UnpackStatus === "SUCCESS" || item.UnpackStatus === "NONE" ? "completed" : "failed";
      } else {
        status = "error";
        repairStatus = item.ParStatus === "FAILURE" ? "failed" : "good";
        unpackStatus = item.UnpackStatus === "FAILURE" ? "failed" : "completed";
      }

      return {
        id: item.NZBID.toString(),
        name: item.Name,
        downloadType: "usenet",
        status,
        progress: status === "completed" ? 100 : 0,
        size: item.FileSizeMB * 1024 * 1024,
        downloaded: item.FileSizeMB * 1024 * 1024,
        category: item.Category,
        repairStatus,
        unpackStatus,
      };
    } catch (error) {
      downloadersLogger.error({ error }, "Failed to get NZBGet history");
      if (options?.throwOnError) throw error;
      return null;
    }
  }

  // `getDownloadStatus`/`getFromHistory` return a `DownloadStatus`, which has
  // no `downloadDir` field (only `DownloadDetails` does), so the history
  // item's `DestDir` never made it out of those methods even though NZBGet's
  // API provides it. Without it, ImportManager can never be handed a path to
  // import from, and every completed NZBGet download was stuck logging
  // "no remote path was available for import" and requiring manual review.
  private async getHistoryDestDir(id: string): Promise<string | undefined> {
    try {
      const history = (await this.makeXMLRPCRequest("history")) as NZBGetHistoryResult[];
      const item = history.find((h) => h.NZBID.toString() === id);
      return item?.DestDir || undefined;
    } catch (error) {
      downloadersLogger.error({ error }, "Failed to get NZBGet history destination directory");
      return undefined;
    }
  }

  async getDownloadDetails(id: string): Promise<DownloadDetails | null> {
    const status = await this.getDownloadStatus(id);
    if (!status) return null;

    const downloadDir =
      status.status === "completed" ? await this.getHistoryDestDir(id) : undefined;

    // NZBGet doesn't provide detailed file information easily
    return {
      ...status,
      downloadDir,
      files: [],
      filesSupport: "unsupported",
      filesSupportReason: "NZBGet API does not expose per-file details for grouped downloads.",
      trackers: [],
    };
  }

  async getAllDownloads(options?: { throwOnError?: boolean }): Promise<DownloadStatus[]> {
    try {
      const queue = (await this.makeXMLRPCRequest("listgroups")) as NZBGetListResult[];
      const results: DownloadStatus[] = [];

      for (const item of queue) {
        const status = await this.getDownloadStatus(item.NZBID.toString(), options);
        if (status) {
          results.push(status);
        }
      }

      return results;
    } catch (error) {
      downloadersLogger.error({ error }, "Failed to get NZBGet queue");
      if (options?.throwOnError) throw error;
      return [];
    }
  }

  async pauseDownload(id: string): Promise<{ success: boolean; message: string }> {
    try {
      await this.makeXMLRPCRequest("editqueue", ["GroupPause", 0, "", [Number.parseInt(id)]]);
      return { success: true, ...serviceMessage("service.nzb_paused", {}) };
    } catch (error) {
      return serviceErrorResult(error, serviceMessage("interface.unknown_error_ce512b43", {}));
    }
  }

  async resumeDownload(id: string): Promise<{ success: boolean; message: string }> {
    try {
      await this.makeXMLRPCRequest("editqueue", ["GroupResume", 0, "", [Number.parseInt(id)]]);
      return { success: true, ...serviceMessage("service.nzb_resumed", {}) };
    } catch (error) {
      return serviceErrorResult(error, serviceMessage("interface.unknown_error_ce512b43", {}));
    }
  }

  async removeDownload(
    id: string,
    _deleteFiles?: boolean
  ): Promise<{ success: boolean; message: string }> {
    try {
      await this.makeXMLRPCRequest("editqueue", ["GroupDelete", 0, "", [Number.parseInt(id)]]);
      return { success: true, ...serviceMessage("service.nzb_removed", {}) };
    } catch (error) {
      return serviceErrorResult(error, serviceMessage("interface.unknown_error_ce512b43", {}));
    }
  }

  async getFreeSpace(): Promise<number> {
    try {
      const status = (await this.makeXMLRPCRequest("status")) as { FreeDiskSpaceMB: number };
      return status.FreeDiskSpaceMB * 1024 * 1024; // Convert MB to bytes
    } catch (error) {
      downloadersLogger.error({ error }, "Failed to get NZBGet free space");
      return 0;
    }
  }

  async findTorrentByTag(tag: string): Promise<string | null> {
    return findTorrentByTagNull(tag);
  }
}
