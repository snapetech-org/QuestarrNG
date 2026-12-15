import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { type IgdbPlatform } from "@shared/platforms";
import { type Config } from "@shared/schema";
import { InterfaceText } from "@/components/InterfaceText";

export interface PlatformPickerProps {
  selectedIds: number[];
  onSelectedIdsChange: (next: number[]) => void;
  idPrefix?: string;
  className?: string;
}

/**
 * Shared IGDB platform multi-select used by the Platforms setting and the
 * import tab's read-only summary. Owns the platform-list query, search box,
 * and loading/error/empty states; the caller owns persistence.
 */
export function PlatformPicker({
  selectedIds,
  onSelectedIdsChange,
  idPrefix = "primary-platform",
  className,
}: PlatformPickerProps) {
  const {
    data: igdbPlatformsData,
    isLoading: platformsLoading,
    isError: platformsError,
    refetch: refetchPlatforms,
  } = useQuery<IgdbPlatform[]>({
    queryKey: ["/api/igdb/platforms"],
  });
  const igdbPlatforms = Array.isArray(igdbPlatformsData) ? igdbPlatformsData : [];
  const { data: appConfig } = useQuery<Config>({
    queryKey: ["/api/config"],
  });

  const [platformSearch, setPlatformSearch] = useState("");

  const togglePlatformId = (platformId: number) => {
    const next = selectedIds.includes(platformId)
      ? selectedIds.filter((id) => id !== platformId)
      : [...selectedIds, platformId].sort((a, b) => a - b);
    onSelectedIdsChange(next);
  };

  const normalizedPlatformSearch = platformSearch.trim().toLowerCase();
  const filteredPlatforms = normalizedPlatformSearch
    ? igdbPlatforms.filter((platform) =>
        platform.name.toLowerCase().includes(normalizedPlatformSearch)
      )
    : igdbPlatforms;

  return (
    <div className={`space-y-2 ${className ?? ""}`}>
      <label htmlFor={`${idPrefix}-search`} className="sr-only">
        <InterfaceText source={"interface.search_platforms_4fc4d2a5"} />
      </label>
      <Input
        id={`${idPrefix}-search`}
        placeholder="Search platforms..."
        value={platformSearch}
        onChange={(e) => setPlatformSearch(e.target.value)}
        data-i18n-placeholder={"interface.search_platforms_7b349c79"}
      />
      <div className="max-h-48 overflow-y-auto space-y-2 rounded-md border p-3">
        {platformsLoading && (
          <p className="text-xs text-muted-foreground">
            <InterfaceText source={"interface.loading_platforms_ac32a60f"} />
          </p>
        )}
        {platformsError && (
          <div className="space-y-2">
            <p className="text-xs text-amber-500">
              <InterfaceText source={"interface.could_not_load_platform_list_from_20649c44"} />
            </p>
            <Button type="button" variant="outline" size="sm" onClick={() => refetchPlatforms()}>
              <InterfaceText source={"interface.retry_8036af59"} />
            </Button>
          </div>
        )}
        {!platformsLoading && !platformsError && igdbPlatforms.length === 0 && (
          <p className="text-xs text-muted-foreground">
            {appConfig?.igdb.configured ? (
              <InterfaceText source={"interface.igdb_returned_no_platforms_try_aga_0148b33f"} />
            ) : (
              <InterfaceText source={"interface.igdb_is_not_configured_yet_platfor_2d575e52"} />
            )}
          </p>
        )}
        {!platformsLoading &&
          !platformsError &&
          igdbPlatforms.length > 0 &&
          filteredPlatforms.length === 0 && (
            <p className="text-xs text-muted-foreground">
              <InterfaceText source={"interface.no_platforms_match_your_search_024fc6d0"} />
            </p>
          )}
        {filteredPlatforms.map((platform) => (
          <div key={platform.id} className="flex items-center gap-2.5">
            <Checkbox
              id={`${idPrefix}-${platform.id}`}
              checked={selectedIds.includes(platform.id)}
              onCheckedChange={() => togglePlatformId(platform.id)}
            />
            <label htmlFor={`${idPrefix}-${platform.id}`} className="cursor-pointer text-sm">
              {platform.name}
            </label>
          </div>
        ))}
      </div>
    </div>
  );
}
