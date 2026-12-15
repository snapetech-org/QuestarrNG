import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ApiError, apiRequest } from "@/lib/queryClient";
import { InterfaceText } from "@/components/InterfaceText";
import { useInterfaceLanguage } from "@/lib/interface-locale";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { LibraryImportPanel, type LibraryImportConfig } from "@/components/LibraryImportPanel";

const ITCH_IMPORT: LibraryImportConfig = {
  id: "itch-library-import",
  provider: "itch.io",
  where: "on itch.io",
  title: "Import owned itch.io games",
  description:
    "Import the games you own on itch.io. New games are added as Owned; existing progress, statuses and files stay unchanged. This action does not start downloads.",
  requirements:
    "Requires an itch.io API key (itch.io → Settings → API keys) and configured IGDB. Only games whose title exactly matches one IGDB game are imported; the others are skipped. The results list the latest games processed.",
  apiBase: "/api/itch/library",
  idKey: "itchGameId",
  bodyKey: "gameIds",
  completedKey: "completedIds",
};

/** The itch.io API key form and the shared import panel. */
export function ItchLibraryImport() {
  const queryClient = useQueryClient();
  const { t } = useInterfaceLanguage();
  const [keyInput, setKeyInput] = useState("");
  // Bumped when the key changes, so a preview of the previous account is discarded.
  const [keyVersion, setKeyVersion] = useState(0);
  const status = useQuery<{ configured: boolean }>({
    queryKey: ["/api/itch"],
    queryFn: async () => (await apiRequest("GET", "/api/itch")).json(),
    retry: false,
  });
  const saveKey = useMutation({
    mutationFn: async (apiKey: string) =>
      (await apiRequest("PUT", "/api/itch/credentials", { apiKey })).json(),
    onSuccess: () => {
      setKeyInput("");
      setKeyVersion((version) => version + 1);
      queryClient.invalidateQueries({ queryKey: ["/api/itch"] });
    },
  });
  const configured = Boolean(status.data?.configured);
  const statusFailed = status.isError;
  return (
    <LibraryImportPanel
      key={keyVersion}
      config={ITCH_IMPORT}
      canPreview={configured}
      header={
        <>
          <form
            className="flex flex-col gap-2 sm:flex-row"
            onSubmit={(event) => {
              event.preventDefault();
              saveKey.mutate(keyInput);
            }}
          >
            <Input
              type="password"
              autoComplete="off"
              disabled={saveKey.isPending}
              aria-label={t("interface.itch_io_api_key_53e20ef4")}
              data-i18n-aria-label={t("interface.itch_io_api_key_53e20ef4")}
              placeholder={
                configured
                  ? t("interface.api_key_saved_enter_a_new_one_to_400b18ca")
                  : t("interface.itch_io_api_key_53e20ef4")
              }
              data-i18n-placeholder={
                configured
                  ? t("interface.api_key_saved_enter_a_new_one_to_400b18ca")
                  : t("interface.itch_io_api_key_53e20ef4")
              }
              value={keyInput}
              onChange={(event) => {
                if (!saveKey.isPending) saveKey.reset();
                setKeyInput(event.target.value);
              }}
            />
            <Button
              type="submit"
              variant="secondary"
              disabled={!keyInput.trim() || saveKey.isPending}
            >
              {saveKey.isPending ? (
                <InterfaceText source="interface.checking_732bdad5" />
              ) : (
                <InterfaceText source="interface.save_key_65b81707" />
              )}
            </Button>
            {configured && (
              <Button
                type="button"
                variant="ghost"
                disabled={saveKey.isPending}
                onClick={() => saveKey.mutate("")}
              >
                <InterfaceText source="interface.remove_key_8be4effe" />
              </Button>
            )}
          </form>
          {statusFailed && (
            <p role="alert" className="text-sm text-destructive">
              <InterfaceText source="interface.could_not_load_the_itch_io_key_s_b47ff599" />{" "}
              <button type="button" className="underline" onClick={() => status.refetch()}>
                <InterfaceText source="interface.retry_8036af59" />
              </button>
            </p>
          )}
          {saveKey.error && (
            <p role="alert" className="text-sm text-destructive">
              {saveKey.error instanceof ApiError
                ? saveKey.error.message
                : t("interface.could_not_save_the_itch_io_api_k_7269ca33")}
            </p>
          )}
        </>
      }
    />
  );
}
