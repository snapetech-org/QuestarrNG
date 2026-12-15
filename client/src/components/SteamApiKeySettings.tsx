import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { apiRequest } from "@/lib/queryClient";
import { InterfaceText } from "@/components/InterfaceText";

interface SteamApiKeyStatus {
  apiKeyConfigured: boolean;
  source: "env" | "database" | null;
}

/** Store a Steam Web API key without returning it to the browser after save. */
export function SteamApiKeySettings() {
  const queryClient = useQueryClient();
  const [apiKey, setApiKey] = useState("");
  const { data } = useQuery<SteamApiKeyStatus>({
    queryKey: ["/api/settings/steam"],
    queryFn: () => apiRequest("GET", "/api/settings/steam").then((response) => response.json()),
  });
  const save = useMutation({
    mutationFn: async (key: string) => apiRequest("POST", "/api/settings/steam", { apiKey: key }),
    onSuccess: async () => {
      setApiKey("");
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["/api/settings/steam"] }),
        queryClient.invalidateQueries({ queryKey: ["/api/steam/library/import/jobs/current"] }),
        queryClient.invalidateQueries({ queryKey: ["/api/steam/playtime"] }),
        queryClient.invalidateQueries({ queryKey: ["/api/steam/achievements"] }),
      ]);
    },
  });

  const sourceLabel =
    data?.source === "database"
      ? "Saved here"
      : data?.source === "env"
        ? "Provided by environment"
        : "Not configured";

  return (
    <section className="space-y-2 border-b pb-4">
      <div className="flex items-center justify-between gap-2">
        <Label htmlFor="steam-api-key">
          <InterfaceText source={"interface.steam_web_api_key_aa9f725e"} />
        </Label>
        <span className="text-xs text-muted-foreground">
          <InterfaceText source={sourceLabel} />
        </span>
      </div>
      <div className="flex gap-2">
        <Input
          id="steam-api-key"
          type="password"
          value={apiKey}
          onChange={(event) => setApiKey(event.target.value)}
          autoComplete="off"
        />
        <Button
          onClick={() => save.mutate(apiKey.trim())}
          disabled={save.isPending || !apiKey.trim()}
        >
          <InterfaceText source={"interface.save_key_65b81707"} />
        </Button>
        {data?.source === "database" && (
          <Button
            variant="outline"
            onClick={() => save.mutate("")}
            disabled={save.isPending}
            aria-label="Remove the saved key"
            data-i18n-aria-label={"interface.remove_the_saved_key_5c6e6c06"}
          >
            <InterfaceText source={"interface.remove_key_8be4effe"} />
          </Button>
        )}
      </div>
      <p className="text-xs text-muted-foreground">
        <InterfaceText source={"interface.get_a_key_from_6e2ea2e1"} />{" "}
        <a
          className="underline"
          href="https://steamcommunity.com/dev/apikey"
          target="_blank"
          rel="noreferrer"
        >
          <InterfaceText source={"interface.steamcommunity_com_9e44ad2f"} />
        </a>
        {". "}
        <InterfaceText source={"interface.keys_are_encrypted_in_questarrng_181b9668"} />
      </p>
    </section>
  );
}
