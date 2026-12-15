import { useState, useEffect, useRef } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Loader2, FolderOpen, ArrowRight, Folder, Link, Copy, MoveRight } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import type { ImportConfig, PlatformMapping, RomMConfig, UserSettings } from "@shared/schema";
import { selectedPlatformNames as resolveSelectedPlatformNames } from "@shared/platforms";
import type { IgdbPlatform } from "@shared/platforms";
import { PathMappingSettings } from "./PathMappingSettings";
import { FileBrowser } from "./FileBrowser";
import SecurityScanSettings from "./SecurityScanSettings";
import { GameLibraryInterchange } from "./GameLibraryInterchange";
import { InterfaceText } from "@/components/InterfaceText";
import { LocalizedCodeList } from "@/components/LocalizedCodeList";
import { formatInterfaceMessage } from "@/lib/interface-locale";
import {
  NAMING_TOKENS,
  buildNamingContext,
  renderNameOrFallback,
  validatePattern,
} from "@shared/naming";

const IMPORT_PIPELINE_STEP_TEXT = [
  [
    "Path translation",
    "The path reported by your download client (e.g. /downloads/Game.zip) is translated to the path that Questarr can actually read on its host. Configure this in Path Mappings if Questarr and your download client run in separate containers or machines.",
  ],
  [
    "Strategy selection",
    "Questarr inspects the game's platform and routes the file to the configured library root.",
  ],
  [
    "File transfer",
    "The file is hardlinked, copied, moved, or symlinked to its destination using the Transfer Mode you configured.",
  ],
  [
    "Game status update",
    'The download is marked "imported" and the game is marked "owned" in your library.',
  ],
  [
    "Manual review",
    'If Questarr cannot determine the correct destination — for example, because the platform slug is unknown — the download is flagged as "manual review required". You can resolve it from the Downloads page.',
  ],
] as const;

type HardlinkPairCheck = {
  sourcePath: string;
  targetPath: string;
  supported: boolean;
  sameDevice: boolean;
  reason?: string;
};

type HardlinkCapabilityResult = {
  targetRoot: string;
  supportedForAll: boolean | null;
  checkedSources: HardlinkPairCheck[];
  reason?: string;
};

type HardlinkCapabilityResponse = {
  generic: HardlinkCapabilityResult;
};

export default function ImportSettings() {
  const { toast } = useToast();
  const queryClient = useQueryClient();

  // Queries
  const { data: config, isLoading: configLoading } = useQuery<ImportConfig>({
    queryKey: ["/api/imports/config"],
  });
  const { data: rommConfig } = useQuery<RomMConfig>({ queryKey: ["/api/imports/romm"] });
  const { data: platformMappings = [] } = useQuery<PlatformMapping[]>({
    queryKey: ["/api/imports/mappings/platforms"],
  });
  const { data: igdbPlatforms = [], isLoading: platformsLoading } = useQuery<IgdbPlatform[]>({
    queryKey: ["/api/igdb/platforms"],
  });
  const { data: hardlinkCapability } = useQuery<HardlinkCapabilityResponse>({
    queryKey: ["/api/imports/hardlink/check"],
  });
  // Read-only mirror of the Platforms card (Appearance tab), which owns this setting.
  const { data: userSettings } = useQuery<UserSettings>({
    queryKey: ["/api/settings"],
    // SettingsPage owns the visible retry action after an initial failure.
    retryOnMount: false,
  });
  const selectedPlatformNames = resolveSelectedPlatformNames(
    igdbPlatforms,
    userSettings?.importPlatformIds
  );
  const selectedPlatformLabels = igdbPlatforms
    .filter((platform) => selectedPlatformNames.has(platform.name))
    .map((platform) => platform.name);
  // `selectedPlatformNames` returns every platform for an empty selection, so
  // its size cannot tell an unrestricted selection from a restricted one. Read
  // the restriction straight off the stored ids; otherwise the summary below
  // calls an active selection unrestricted, and an unrestricted one
  // "Eligible: <every platform>".
  const restrictedPlatformIds = Array.isArray(userSettings?.importPlatformIds)
    ? userSettings.importPlatformIds
    : [];
  // Platform ids can outlive an IGDB entry, and the list may still be loading,
  // so an active restriction does not always come with names to show.
  const platformEligibilitySummary = (() => {
    if (restrictedPlatformIds.length === 0) return "All platforms are currently eligible.";
    if (selectedPlatformLabels.length > 0) return `Eligible: ${selectedPlatformLabels.join(", ")}`;
    return platformsLoading
      ? "Loading eligible platforms..."
      : "Eligible platform names unavailable.";
  })();
  // Local State
  const [localConfig, setLocalConfig] = useState<ImportConfig | null>(null);
  const renamePatternInput = useRef<HTMLInputElement>(null);
  const renamePatternValidation = validatePattern(localConfig?.renamePattern ?? "");
  const [localRommConfig, setLocalRommConfig] = useState<RomMConfig | null>(null);
  const [rommBindingsText, setRommBindingsText] = useState("{}");
  const [libraryBrowserOpen, setLibraryBrowserOpen] = useState(false);

  useEffect(() => {
    if (config) setLocalConfig(config);
  }, [config]);
  useEffect(() => {
    if (rommConfig) {
      setLocalRommConfig(rommConfig);
      setRommBindingsText(JSON.stringify(rommConfig.platformBindings, null, 2));
    }
  }, [rommConfig]);

  // Mutations
  const updateConfigMutation = useMutation({
    mutationFn: async (data: ImportConfig) => {
      // `importPlatformIds` is owned by the Platforms card. Sending it from here
      // would let a stale copy revert a change saved on that tab, so omit it and
      // let the route keep the stored value.
      const { importPlatformIds: _unused, ...rest } = data;
      await apiRequest("PATCH", "/api/imports/config", rest);
    },
    onSuccess: (_data, saved) => {
      // Switching post-processing on starts a scan of every enabled root folder.
      const scanStarted = saved.enablePostProcessing && !config?.enablePostProcessing;
      toast({
        title: "Settings Saved",
        description: scanStarted
          ? "Import configuration updated. Scanning your root folders for games now."
          : "Import configuration updated.",
      });
      queryClient.invalidateQueries({ queryKey: ["/api/imports/config"] });
      queryClient.invalidateQueries({ queryKey: ["/api/imports/hardlink/check"] });
      if (scanStarted) {
        queryClient.invalidateQueries({ queryKey: ["/api/library/scan/status"] });
        queryClient.invalidateQueries({ queryKey: ["/api/library/scan/unmatched"] });
      }
    },
    onError: () => {
      if (config) setLocalConfig(config);
      toast({
        title: "Save Failed",
        description: "Could not update import settings.",
        variant: "destructive",
      });
    },
  });

  const updateRommConfigMutation = useMutation({
    mutationFn: async (data: RomMConfig) => {
      await apiRequest("PATCH", "/api/imports/romm", data);
    },
    onSuccess: () => {
      toast({
        title: "Settings Saved",
        description: "RomM import configuration updated.",
      });
      queryClient.invalidateQueries({ queryKey: ["/api/imports/romm"] });
    },
    onError: () => {
      if (rommConfig) setLocalRommConfig(rommConfig);
      toast({
        title: "Save Failed",
        description: "Could not update RomM settings.",
        variant: "destructive",
      });
    },
  });

  const updatePlatformSlugMutation = useMutation({
    mutationFn: async ({
      id,
      rommPlatformSlug,
    }: {
      id: string;
      rommPlatformSlug: string | null;
    }) => {
      await apiRequest("PATCH", `/api/imports/mappings/platforms/${id}`, { rommPlatformSlug });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/imports/mappings/platforms"] });
    },
  });

  const initializePlatformMappingsMutation = useMutation({
    mutationFn: async () => {
      await apiRequest("POST", "/api/imports/mappings/platforms/init", {});
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/imports/mappings/platforms"] });
    },
  });

  if (configLoading) {
    return (
      <div className="flex justify-center p-8">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <Tabs defaultValue="config" className="w-full">
        {/* Tabs wrap on phones and remain readable at larger widths. */}
        <TabsList className="grid h-auto w-full grid-cols-2 gap-1 sm:flex sm:h-auto sm:w-auto sm:flex-wrap sm:gap-1">
          <TabsTrigger value="config">
            <InterfaceText source={"interface.general_config_2f202593"} />
          </TabsTrigger>
          <TabsTrigger value="romm">
            <InterfaceText source={"interface.romm_d42e27dc"} />
          </TabsTrigger>
          <TabsTrigger value="paths">
            <InterfaceText source={"interface.path_mappings_6cbc2a75"} />
          </TabsTrigger>
          <TabsTrigger value="security">
            <InterfaceText source={"interface.security_scanning_5a204910"} />
          </TabsTrigger>
          <TabsTrigger value="discover">
            <InterfaceText source={"navigation.discover"} />
          </TabsTrigger>
          <TabsTrigger value="interchange">
            <InterfaceText source={"interface.library_interchange_ca5462ae"} />
          </TabsTrigger>
          <TabsTrigger value="help">
            <InterfaceText source={"interface.help_b89df01a"} />
          </TabsTrigger>
        </TabsList>

        <TabsContent value="config" className="space-y-4">
          {localConfig && (
            <>
              <Card>
                <CardContent className="pt-6 space-y-0">
                  {/* Master switch — always interactive */}
                  <div className="flex items-center justify-between pb-6">
                    <div className="space-y-0.5">
                      <Label htmlFor="enable-post-processing" className="text-sm font-medium">
                        <InterfaceText source={"interface.enable_post_processing_22186430"} />
                      </Label>
                      <p className="text-xs text-muted-foreground">
                        <InterfaceText
                          source={"interface.master_switch_for_the_import_engin_fe54870a"}
                        />
                      </p>
                      {localConfig.enablePostProcessing && (
                        <p className="text-xs text-muted-foreground mt-1">
                          <InterfaceText
                            source={"interface.if_your_download_client_runs_on_a_e8af44b5"}
                          />{" "}
                          <span className="font-medium text-foreground">
                            <InterfaceText source={"interface.path_mappings_6cbc2a75"} />
                          </span>{" "}
                          <InterfaceText
                            source={"interface.so_questarr_can_resolve_the_remote_6e3f96c6"}
                          />
                        </p>
                      )}
                    </div>
                    <Switch
                      id="enable-post-processing"
                      checked={localConfig.enablePostProcessing}
                      onCheckedChange={(c) =>
                        setLocalConfig({ ...localConfig, enablePostProcessing: c })
                      }
                    />
                  </div>

                  <div
                    className={
                      localConfig.enablePostProcessing
                        ? undefined
                        : "opacity-50 pointer-events-none select-none"
                    }
                  >
                    <Separator className="mb-6" />

                    {/* ── Processing ── */}
                    <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-3">
                      <InterfaceText source={"interface.processing_34c199e6"} />
                    </p>
                    <div className="space-y-4 mb-6">
                      <div className="flex items-center justify-between">
                        <div className="space-y-0.5">
                          <Label>
                            <InterfaceText source={"interface.auto_unpack_archives_0b62099a"} />
                          </Label>
                          <p className="text-xs text-muted-foreground">
                            <InterfaceText
                              source={"interface.automatically_extract_zip_rar_and_1c1745b0"}
                            />
                          </p>
                        </div>
                        <Switch
                          checked={localConfig.autoUnpack}
                          onCheckedChange={(c) => setLocalConfig({ ...localConfig, autoUnpack: c })}
                        />
                      </div>
                      <div className="flex items-center justify-between">
                        <div className="space-y-0.5">
                          <Label>
                            <InterfaceText source={"interface.overwrite_existing_files_5d129070"} />
                          </Label>
                          <p className="text-xs text-muted-foreground">
                            <InterfaceText
                              source={"interface.replace_files_already_present_at_t_40a1515b"}
                            />
                          </p>
                        </div>
                        <Switch
                          checked={localConfig.overwriteExisting}
                          onCheckedChange={(c) =>
                            setLocalConfig({ ...localConfig, overwriteExisting: c })
                          }
                        />
                      </div>
                      <div className="flex items-center justify-between gap-4">
                        <div className="space-y-0.5">
                          <Label htmlFor="addon-subfolders">
                            <InterfaceText
                              source={"interface.updates_and_dlc_in_subfolders_45e331cb"}
                            />
                          </Label>
                          <p className="text-xs text-muted-foreground">
                            <InterfaceText
                              source={"interface.keep_updates_and_add_ons_in_thei_dfa8b0f1"}
                            />
                          </p>
                        </div>
                        <Switch
                          id="addon-subfolders"
                          checked={localConfig.addonSubfolders}
                          onCheckedChange={(checked) =>
                            setLocalConfig({ ...localConfig, addonSubfolders: checked })
                          }
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label htmlFor="upgradeReplaceMode">
                          <InterfaceText
                            source={"interface.when_an_imported_upgrade_replace_46c92719"}
                          />
                        </Label>
                        <Select
                          value={localConfig.upgradeReplaceMode}
                          onValueChange={(value) =>
                            setLocalConfig({
                              ...localConfig,
                              upgradeReplaceMode: value as ImportConfig["upgradeReplaceMode"],
                            })
                          }
                        >
                          <SelectTrigger id="upgradeReplaceMode">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="off">
                              <InterfaceText source={"interface.keep_it_a987c2f5"} />
                            </SelectItem>
                            <SelectItem value="archive">
                              <InterfaceText
                                source={"interface.move_it_to_questarr_replaced_e9ddfa54"}
                              />
                            </SelectItem>
                            <SelectItem value="delete">
                              <InterfaceText source={"interface.delete_it_0dd03453"} />
                            </SelectItem>
                          </SelectContent>
                        </Select>
                        <p className="text-xs text-muted-foreground">
                          {localConfig.upgradeReplaceMode === "off" ? (
                            <InterfaceText source="interface.the_incoming_copy_waits_for_your_4ccfdaba" />
                          ) : localConfig.upgradeReplaceMode === "archive" ? (
                            <InterfaceText source="interface.the_previous_version_moves_to_qu_9478fbea" />
                          ) : (
                            <InterfaceText source="interface.this_cannot_be_undone_the_previo_8c316b73" />
                          )}
                        </p>
                      </div>
                    </div>

                    <Separator className="mb-6" />

                    {/* ── Library ── */}
                    <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-3">
                      <InterfaceText source={"navigation.library"} />
                    </p>
                    <div className="space-y-4 mb-6">
                      <div className="space-y-1.5">
                        <Label>
                          <InterfaceText source={"interface.library_root_cf631108"} />
                        </Label>
                        <div className="flex gap-2">
                          <Input
                            placeholder="/data/library"
                            data-i18n-placeholder={"/data/library"}
                            value={localConfig.libraryRoot}
                            onChange={(e) =>
                              setLocalConfig({ ...localConfig, libraryRoot: e.target.value })
                            }
                            className="flex-1"
                          />
                          <Button
                            type="button"
                            variant="outline"
                            size="icon"
                            onClick={() => setLibraryBrowserOpen(true)}
                            aria-label="Browse for library root folder"
                            data-i18n-aria-label={
                              "interface.browse_for_library_root_folder_c340395f"
                            }
                          >
                            <FolderOpen className="h-4 w-4" />
                          </Button>
                        </div>
                        <p className="text-xs text-muted-foreground">
                          <InterfaceText
                            source={"interface.where_files_are_placed_after_impor_ea670161"}
                          />
                        </p>
                      </div>
                      <div className="space-y-1.5">
                        <Label>
                          <InterfaceText source={"interface.transfer_mode_e53bc979"} />
                        </Label>
                        <Select
                          value={localConfig.transferMode}
                          onValueChange={(value) =>
                            setLocalConfig({
                              ...localConfig,
                              transferMode: value as "move" | "copy" | "hardlink",
                            })
                          }
                        >
                          <SelectTrigger>
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="hardlink">
                              <InterfaceText source={"interface.hardlink_ffb8718c"} />
                            </SelectItem>
                            <SelectItem value="copy">
                              <InterfaceText source={"interface.copy_658f3664"} />
                            </SelectItem>
                            <SelectItem value="move">
                              <InterfaceText source={"interface.move_7f2c2a34"} />
                            </SelectItem>
                          </SelectContent>
                        </Select>
                        <p className="text-xs text-muted-foreground">
                          <InterfaceText
                            source={"interface.hardlink_keeps_torrents_seeding_wh_893f630a"}
                          />
                        </p>
                        {localConfig.transferMode === "hardlink" &&
                          hardlinkCapability?.generic.supportedForAll === true && (
                            <p className="text-xs text-emerald-500">
                              <InterfaceText source={"interface.hardlink_supported_dd69536c"} />
                            </p>
                          )}
                        {localConfig.transferMode === "hardlink" &&
                          hardlinkCapability?.generic.supportedForAll === false && (
                            <p className="text-xs text-amber-500">
                              <InterfaceText
                                source={"interface.hardlink_not_available_on_this_set_2b61a180"}
                              />
                            </p>
                          )}
                        {localConfig.transferMode === "hardlink" &&
                          hardlinkCapability?.generic.supportedForAll === null && (
                            <p className="text-xs text-muted-foreground">
                              <InterfaceText
                                source={"interface.hardlink_check_unavailable_configu_3c5cea26"}
                              />
                            </p>
                          )}
                      </div>
                      <div className="flex items-center justify-between">
                        <div className="space-y-0.5">
                          <Label>
                            <InterfaceText
                              source={"interface.auto_delete_source_after_import_8169ac6a"}
                            />
                          </Label>
                          <p className="text-xs text-muted-foreground">
                            <InterfaceText
                              source={"interface.after_a_successful_copy_or_move_im_668042bd"}
                            />
                          </p>
                        </div>
                        <Switch
                          checked={localConfig.autoDeleteAfterImport}
                          onCheckedChange={(c) =>
                            setLocalConfig({ ...localConfig, autoDeleteAfterImport: c })
                          }
                        />
                      </div>
                      <div className="flex items-center justify-between">
                        <div className="space-y-0.5">
                          <Label htmlFor="sort-extras">
                            <InterfaceText
                              source={"interface.sort_add_on_files_into_subfolders_62386462"}
                            />
                          </Label>
                          <p className="text-xs text-muted-foreground">
                            <InterfaceText
                              source={"interface.for_directory_imports_place_detect_2a0f3d16"}
                            />{" "}
                            <LocalizedCodeList values={["dlc/", "update/", "extra/"]} />{" "}
                            <InterfaceText
                              source={"interface.subfolders_inside_the_game_folder_51a5a9d2"}
                            />
                          </p>
                        </div>
                        <Switch
                          id="sort-extras"
                          checked={localConfig.sortExtras}
                          onCheckedChange={(checked) =>
                            setLocalConfig({ ...localConfig, sortExtras: checked })
                          }
                        />
                      </div>
                    </div>

                    <Separator className="mb-6" />

                    {/* ── Platform Filter ── */}
                    <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-3">
                      <InterfaceText source={"interface.platform_filter_0fc47450"} />
                    </p>
                    <div className="mb-6">
                      <p className="text-xs text-muted-foreground">
                        <InterfaceText
                          source={"interface.imports_are_restricted_to_the_plat_817ac30c"}
                        />{" "}
                        <span className="font-medium text-foreground">
                          <InterfaceText source={"interface.platforms_c06da773"} />
                        </span>{" "}
                        <InterfaceText
                          source={"interface.settings_tab_leave_that_list_empty_8b95ecfd"}
                        />
                      </p>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {platformEligibilitySummary}
                      </p>
                    </div>

                    <Separator className="mb-6" />

                    {/* ── Naming ── */}
                    <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-3">
                      <InterfaceText source={"interface.naming_f0bf7731"} />
                    </p>
                    <div className="space-y-1.5">
                      <Label htmlFor="rename-pattern">
                        <InterfaceText source={"interface.naming_pattern_482881eb"} />
                      </Label>
                      <Input
                        id="rename-pattern"
                        ref={renamePatternInput}
                        value={localConfig.renamePattern}
                        onChange={(e) =>
                          setLocalConfig({ ...localConfig, renamePattern: e.target.value })
                        }
                      />
                      <div
                        className="flex flex-wrap gap-1"
                        aria-label="Naming tokens"
                        data-i18n-aria-label={"interface.naming_tokens_6f155809"}
                      >
                        {NAMING_TOKENS.map((token) => (
                          <Button
                            key={token}
                            type="button"
                            size="sm"
                            variant="outline"
                            aria-label={`Insert {${token}}`}
                            data-i18n-aria-label={`Insert {${token}}`}
                            onClick={() => {
                              const input = renamePatternInput.current;
                              const pattern = localConfig.renamePattern;
                              const start = input?.selectionStart ?? pattern.length;
                              const end = input?.selectionEnd ?? start;
                              const insertion = `{${token}}`;
                              setLocalConfig({
                                ...localConfig,
                                renamePattern:
                                  pattern.slice(0, start) + insertion + pattern.slice(end),
                              });
                              requestAnimationFrame(() => {
                                input?.focus();
                                input?.setSelectionRange(
                                  start + insertion.length,
                                  start + insertion.length
                                );
                              });
                            }}
                          >
                            {`{${token}}`}
                          </Button>
                        ))}
                      </div>
                      {renamePatternValidation.errors.length > 0 && (
                        <div className="space-y-1 text-sm text-destructive" role="alert">
                          {renamePatternValidation.errors.map((error) => (
                            <p key={error}>{error}</p>
                          ))}
                        </div>
                      )}
                      <p
                        className="text-xs text-muted-foreground"
                        data-testid="naming-instant-preview"
                      >
                        {renderNameOrFallback(
                          localConfig.renamePattern,
                          buildNamingContext(
                            {
                              title: "The Example Quest",
                              releaseDate: "2021-01-01",
                            },
                            "GROUP",
                            "v1.0-GROUP"
                          )
                        )}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        <InterfaceText source={"interface.available_tokens_4d0f33b0"} />{" "}
                        {<InterfaceText source={"{Title}"} />},{" "}
                        {<InterfaceText source={"{Region}"} />},{" "}
                        {<InterfaceText source={"{Platform}"} />},{" "}
                        {<InterfaceText source={"{Year}"} />}
                      </p>
                    </div>
                  </div>
                </CardContent>
              </Card>

              <div className="flex justify-end">
                <Button
                  onClick={() => localConfig && updateConfigMutation.mutate(localConfig)}
                  disabled={updateConfigMutation.isPending || !renamePatternValidation.ok}
                >
                  {updateConfigMutation.isPending && (
                    <Loader2 className="me-2 h-4 w-4 animate-spin" />
                  )}
                  <InterfaceText source={"interface.save_changes_174a0119"} />
                </Button>
              </div>
            </>
          )}
        </TabsContent>

        <TabsContent value="romm" className="space-y-4">
          {localRommConfig && (
            <Card>
              <CardContent className="pt-6 space-y-6">
                <div className="flex items-center justify-between">
                  <div className="space-y-1">
                    <Label>
                      <InterfaceText source={"interface.route_rom_imports_to_romm_a0a2b6a0"} />
                    </Label>
                    <p className="text-xs text-muted-foreground">
                      <InterfaceText
                        source={"interface.games_with_a_configured_romm_platf_6785c6af"}
                      />
                    </p>
                  </div>
                  <Switch
                    checked={localRommConfig.enabled}
                    onCheckedChange={(enabled) =>
                      setLocalRommConfig({ ...localRommConfig, enabled })
                    }
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>
                    <InterfaceText source={"interface.romm_rom_library_root_2622260b"} />
                  </Label>
                  <Input
                    value={localRommConfig.libraryRoot}
                    onChange={(event) =>
                      setLocalRommConfig({ ...localRommConfig, libraryRoot: event.target.value })
                    }
                    placeholder="/romm/library/roms"
                    data-i18n-placeholder={"/romm/library/roms"}
                  />
                  <p className="text-xs text-muted-foreground">
                    <InterfaceText
                      source={"interface.use_the_path_as_mounted_inside_que_a3ae0209"}
                    />
                  </p>
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label>
                      <InterfaceText source={"interface.platform_folders_0db7df8f"} />
                    </Label>
                    <Select
                      value={localRommConfig.platformRoutingMode}
                      onValueChange={(value) =>
                        setLocalRommConfig({
                          ...localRommConfig,
                          platformRoutingMode: value as RomMConfig["platformRoutingMode"],
                        })
                      }
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="slug-subfolder">
                          <InterfaceText source={"interface.romm_platform_slug_4d8714de"} />
                        </SelectItem>
                        <SelectItem value="binding-map">
                          <InterfaceText source={"interface.custom_folder_bindings_c4c6f148"} />
                        </SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1.5">
                    <Label>
                      <InterfaceText source={"interface.transfer_mode_67e27e99"} />
                    </Label>
                    <Select
                      value={localRommConfig.moveMode}
                      onValueChange={(value) =>
                        setLocalRommConfig({
                          ...localRommConfig,
                          moveMode: value as RomMConfig["moveMode"],
                        })
                      }
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="move">
                          <InterfaceText source={"interface.move_7f2c2a34"} />
                        </SelectItem>
                        <SelectItem value="copy">
                          <InterfaceText source={"interface.copy_658f3664"} />
                        </SelectItem>
                        <SelectItem value="hardlink">
                          <InterfaceText source={"interface.hardlink_ffb8718c"} />
                        </SelectItem>
                        <SelectItem value="symlink">
                          <InterfaceText source={"interface.symlink_9b0a04f4"} />
                        </SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1.5">
                    <Label>
                      <InterfaceText source={"interface.existing_game_policy_e24b427c"} />
                    </Label>
                    <Select
                      value={localRommConfig.conflictPolicy}
                      onValueChange={(value) =>
                        setLocalRommConfig({
                          ...localRommConfig,
                          conflictPolicy: value as RomMConfig["conflictPolicy"],
                        })
                      }
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="rename">
                          <InterfaceText source={"interface.keep_both_with_a_new_name_f75b51f7"} />
                        </SelectItem>
                        <SelectItem value="skip">
                          <InterfaceText source={"interface.skip_c197c7e2"} />
                        </SelectItem>
                        <SelectItem value="overwrite">
                          <InterfaceText source={"interface.replace_existing_60d134c0"} />
                        </SelectItem>
                        <SelectItem value="fail">
                          <InterfaceText source={"interface.ask_for_review_8a2a38cf"} />
                        </SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1.5">
                    <Label>
                      <InterfaceText source={"interface.single_rom_placement_0ca4f2bc"} />
                    </Label>
                    <Select
                      value={localRommConfig.singleFilePlacement}
                      onValueChange={(value) =>
                        setLocalRommConfig({
                          ...localRommConfig,
                          singleFilePlacement: value as RomMConfig["singleFilePlacement"],
                        })
                      }
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="root">
                          <InterfaceText source={"interface.in_the_platform_folder_5755a2d8"} />
                        </SelectItem>
                        <SelectItem value="subfolder">
                          <InterfaceText source={"interface.in_a_game_folder_2f3586f7"} />
                        </SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1.5">
                    <Label>
                      <InterfaceText source={"interface.unmapped_platform_behavior_5bab48f2"} />
                    </Label>
                    <Select
                      value={localRommConfig.bindingMissingBehavior}
                      onValueChange={(value) =>
                        setLocalRommConfig({
                          ...localRommConfig,
                          bindingMissingBehavior: value as RomMConfig["bindingMissingBehavior"],
                        })
                      }
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="fallback">
                          <InterfaceText source={"interface.use_the_platform_slug_0a176c91"} />
                        </SelectItem>
                        <SelectItem value="error">
                          <InterfaceText source={"interface.require_a_custom_binding_8cba8087"} />
                        </SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                {localRommConfig.platformRoutingMode === "binding-map" && (
                  <div className="space-y-1.5">
                    <Label>
                      <InterfaceText source={"interface.platform_folder_bindings_json_5e4de255"} />
                    </Label>
                    <textarea
                      className="min-h-24 w-full rounded-md border border-input bg-background px-3 py-2 font-mono text-sm"
                      value={rommBindingsText}
                      onChange={(event) => {
                        setRommBindingsText(event.target.value);
                        try {
                          const platformBindings = JSON.parse(event.target.value) as Record<
                            string,
                            string
                          >;
                          setLocalRommConfig({ ...localRommConfig, platformBindings });
                        } catch {
                          // Keep the last valid map until the JSON is corrected.
                        }
                      }}
                      onBlur={() => {
                        try {
                          const parsed = JSON.parse(rommBindingsText) as Record<string, string>;
                          setRommBindingsText(JSON.stringify(parsed, null, 2));
                        } catch {
                          setRommBindingsText(
                            JSON.stringify(localRommConfig.platformBindings, null, 2)
                          );
                        }
                      }}
                      aria-label="RomM platform folder bindings"
                      data-i18n-aria-label={"interface.romm_platform_folder_bindings_98d237a1"}
                    />
                    <p className="text-xs text-muted-foreground">
                      <InterfaceText
                        source={"interface.keys_are_romm_platform_slugs_value_1954c3a5"}
                      />
                    </p>
                  </div>
                )}
                <div className="space-y-3">
                  <div>
                    <Label>
                      <InterfaceText source={"interface.platform_slug_mappings_8f8209d4"} />
                    </Label>
                    <p className="text-xs text-muted-foreground">
                      <InterfaceText
                        source={"interface.set_each_igdb_platform_s_romarr_ro_cf0cb310"}
                      />
                    </p>
                  </div>
                  {platformMappings.length === 0 ? (
                    <Button
                      type="button"
                      variant="outline"
                      disabled={initializePlatformMappingsMutation.isPending}
                      onClick={() => initializePlatformMappingsMutation.mutate()}
                    >
                      <InterfaceText source={"interface.load_default_platform_mappings_30ebb582"} />
                    </Button>
                  ) : (
                    <div className="max-h-64 space-y-2 overflow-y-auto rounded-md border p-3">
                      {platformMappings.map((mapping) => (
                        <div
                          key={mapping.id}
                          className="grid grid-cols-[1fr_1fr] items-center gap-3"
                        >
                          <span className="truncate text-sm">
                            {igdbPlatforms.find(
                              (platform) => platform.id === mapping.igdbPlatformId
                            )?.name ?? (
                              <InterfaceText
                                source={"interface.igdb_platform_igdbplatformid_107b1a4a"}
                                values={{ igdbPlatformId: String(mapping.igdbPlatformId ?? "") }}
                              />
                            )}
                          </span>
                          <Input
                            aria-label={formatInterfaceMessage(
                              "interface.romm_slug_for_platform_igdbplatfor_657a40cd",
                              { igdbPlatformId: String(mapping.igdbPlatformId ?? "") }
                            )}
                            data-i18n-aria-label={formatInterfaceMessage(
                              "interface.romm_slug_for_platform_igdbplatfor_657a40cd",
                              { igdbPlatformId: String(mapping.igdbPlatformId ?? "") }
                            )}
                            defaultValue={mapping.rommPlatformSlug ?? ""}
                            placeholder="e.g. ps2"
                            onBlur={(event) => {
                              const value = event.target.value.trim();
                              const rommPlatformSlug = value || null;
                              if (rommPlatformSlug !== mapping.rommPlatformSlug) {
                                updatePlatformSlugMutation.mutate({
                                  id: mapping.id,
                                  rommPlatformSlug,
                                });
                              }
                            }}
                            data-i18n-placeholder={"interface.e_g_ps2_c7c4bde6"}
                          />
                        </div>
                      ))}
                    </div>
                  )}
                </div>
                <div className="flex justify-end">
                  <Button
                    type="button"
                    disabled={updateRommConfigMutation.isPending}
                    onClick={() => updateRommConfigMutation.mutate(localRommConfig)}
                  >
                    {updateRommConfigMutation.isPending ? (
                      <InterfaceText source={"interface.saving_74119e7f"} />
                    ) : (
                      <InterfaceText source={"interface.save_romm_settings_1e9683b2"} />
                    )}
                  </Button>
                </div>
              </CardContent>
            </Card>
          )}
        </TabsContent>

        <TabsContent value="paths" className="space-y-4">
          <PathMappingSettings />
        </TabsContent>

        <TabsContent value="security" className="space-y-4">
          <SecurityScanSettings />
        </TabsContent>

        <TabsContent value="interchange" className="space-y-4">
          <GameLibraryInterchange />
        </TabsContent>

        <TabsContent value="help" className="space-y-4">
          <Card>
            <CardContent className="pt-6 space-y-6 text-sm">
              {/* ── How it works ── */}
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-3">
                  <InterfaceText source={"interface.how_the_import_pipeline_works_adb89eb1"} />
                </p>
                <p className="text-muted-foreground mb-3">
                  <InterfaceText source={"interface.when_a_download_finishes_questarr_ac7cc33d"} />
                </p>
                <ol className="space-y-2 text-muted-foreground">
                  {IMPORT_PIPELINE_STEP_TEXT.map(([title, desc], i) => (
                    <li key={title} className="flex gap-3">
                      <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary">
                        {i + 1}
                      </span>
                      <span>
                        <span className="font-medium text-foreground">
                          <InterfaceText source={title} /> —
                        </span>{" "}
                        <InterfaceText source={desc} />
                      </span>
                    </li>
                  ))}
                </ol>
              </div>

              <Separator />

              {/* ── Transfer modes ── */}
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-3">
                  <InterfaceText source={"interface.transfer_modes_738dca5e"} />
                </p>
                <div className="space-y-3">
                  {[
                    {
                      icon: <Link className="h-4 w-4 text-emerald-500 shrink-0 mt-0.5" />,
                      label: "Hardlink",
                      desc: "Creates a second directory entry pointing to the same file on disk. Zero extra space used, and your torrent client continues seeding normally. Requires the source and destination to be on the same physical volume (same drive or mount point).",
                      when: "Best choice when your download folder and library are on the same disk. Preferred for seedbox-style setups.",
                    },
                    {
                      icon: <Copy className="h-4 w-4 text-blue-500 shrink-0 mt-0.5" />,
                      label: "Copy",
                      desc: "Duplicates the file to the destination. The original is kept intact so the torrent can continue seeding, but you use double the disk space.",
                      when: "Use when your library is on a different drive or network share than your download folder, and you still want to keep seeding.",
                    },
                    {
                      icon: <MoveRight className="h-4 w-4 text-amber-500 shrink-0 mt-0.5" />,
                      label: "Move",
                      desc: "Moves the file to the destination and removes it from the download folder. No extra space used, but the torrent will stop seeding.",
                      when: "Use when you do not care about seeding after import, or when disk space is tight.",
                    },
                    {
                      icon: (
                        <ArrowRight className="h-4 w-4 text-purple-500 shrink-0 mt-0.5 rtl:rotate-180" />
                      ),
                      label: "Symlink",
                      desc: "Creates a symbolic link at the destination pointing back to the original file in your download folder. The file is not duplicated or moved.",
                      when: "Use when you want your library to reflect downloads without copying files. The torrent keeps seeding.",
                    },
                  ].map(({ icon, label, desc, when }) => (
                    <div key={label} className="rounded-md border p-3 space-y-1">
                      <div className="flex items-start gap-2">
                        {icon}
                        <span className="font-medium text-foreground">
                          <InterfaceText source={label} />
                        </span>
                      </div>
                      <p className="text-muted-foreground ps-6">
                        <InterfaceText source={desc} />
                      </p>
                      <p className="text-xs text-muted-foreground ps-6">
                        <span className="font-medium text-foreground">
                          <InterfaceText source={"interface.when_to_use_824e95bd"} />{" "}
                        </span>
                        <InterfaceText source={when} />
                      </p>
                    </div>
                  ))}
                </div>
              </div>

              <Separator />

              {/* ── General Config settings ── */}
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-3">
                  <InterfaceText source={"interface.general_config_settings_b9d44f94"} />
                </p>
                <div className="space-y-3">
                  {[
                    {
                      label: "Enable Post-Processing",
                      desc: "Master switch. When off, downloads are marked completed without any file being moved or organised. Turn this off if you manage your own file organisation externally.",
                    },
                    {
                      label: "Auto-Unpack Archives",
                      desc: "When enabled, zip, rar, and 7z archives are extracted before the files are transferred to the library. The extracted folder is what gets imported, not the archive itself.",
                    },
                    {
                      label: "Library Root",
                      desc: String.raw`Destination folder for imported games. Example: /data/library or D:\Games.`,
                    },
                    {
                      label: "Transfer Mode",
                      desc: "How files are transferred to the library root. See Transfer Modes above. Hardlink is recommended when possible.",
                    },
                    {
                      label: "Platform Filter",
                      desc: "Limits imports to the platforms chosen under Settings → Appearance → Platforms. If no platforms are checked, all platforms are eligible.",
                    },
                    {
                      label: "Rename Pattern",
                      desc: "Controls the file name after import. Tokens: {Title} = game title, {Region} = region tag from the release name, {Platform} = platform name, {Year} = release year. Example: {Title} ({Year}) ({Platform}).",
                    },
                  ].map(({ label, desc }) => (
                    <div key={label}>
                      <p className="font-medium text-foreground">
                        <InterfaceText source={label} />
                      </p>
                      <p className="text-muted-foreground">
                        <InterfaceText source={desc} />
                      </p>
                    </div>
                  ))}
                </div>
              </div>

              <Separator />

              {/* ── Path Mappings ── */}
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-3">
                  <InterfaceText source={"interface.path_mappings_6cbc2a75"} />
                </p>
                <p className="text-muted-foreground mb-2">
                  <InterfaceText source={"interface.path_mappings_translate_paths_betw_de0176f4"} />
                </p>
                <div className="space-y-2">
                  <div>
                    <p className="font-medium text-foreground">
                      <InterfaceText source={"interface.when_you_need_this_9b525f2a"} />
                    </p>
                    <p className="text-muted-foreground">
                      <InterfaceText
                        source={"interface.if_questarr_and_your_download_clie_78dd4a43"}
                      />{" "}
                      <code className="text-xs bg-muted rounded px-1">
                        <InterfaceText source={"interface.downloads_game_iso_0b52c659"} />
                      </code>{" "}
                      <InterfaceText
                        source={"interface.while_questarr_mounts_that_folder_ca4e9ac9"}
                      />{" "}
                      <code className="text-xs bg-muted rounded px-1">
                        <InterfaceText source={"interface.data_torrents_game_iso_2d7e8fa4"} />
                      </code>
                      <InterfaceText source={"interface.add_a_mapping_with_remote_path_cc89d7ac"} />{" "}
                      <code className="text-xs bg-muted rounded px-1">/downloads</code>{" "}
                      <InterfaceText source={"interface.local_path_687498f9"} />{" "}
                      <code className="text-xs bg-muted rounded px-1">/data/torrents</code>.
                    </p>
                  </div>
                  <div>
                    <p className="font-medium text-foreground">
                      <InterfaceText source={"interface.when_you_do_not_need_this_16e02c06"} />
                    </p>
                    <p className="text-muted-foreground">
                      <InterfaceText
                        source={"interface.if_everything_runs_on_the_same_hos_9f3eda7c"}
                      />
                    </p>
                  </div>
                </div>
              </div>

              <Separator />

              {/* ── Common setups ── */}
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-3">
                  <InterfaceText source={"interface.common_setup_examples_bd19b258"} />
                </p>
                <div className="space-y-4">
                  {[
                    {
                      title: "All-in-one (single host)",
                      steps: [
                        "Enable Post-Processing.",
                        "Set Library Root to where you want games stored (e.g. /data/library).",
                        "Set Transfer Mode to Hardlink if the download folder is on the same volume, otherwise Copy.",
                        "Leave Path Mappings empty.",
                      ],
                    },
                    {
                      title: "Separate containers (Questarr + download client)",
                      steps: [
                        "Enable Post-Processing.",
                        "Set Library Root to the path Questarr uses to reach the library folder.",
                        "Add a Path Mapping so the download client's reported path is translated to a path Questarr can read.",
                        "Set Transfer Mode to Hardlink (if all volumes are on the same device) or Copy.",
                      ],
                    },
                  ].map(({ title, steps }) => (
                    <div key={title} className="rounded-md border p-3 space-y-2">
                      <p className="font-medium text-foreground flex items-center gap-1.5">
                        <Folder className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                        <InterfaceText source={title} />
                      </p>
                      <ol className="space-y-1 ps-1">
                        {steps.map((step, i) => (
                          <li key={step} className="flex gap-2 text-muted-foreground">
                            <span className="text-xs font-semibold text-primary mt-0.5 shrink-0">
                              {i + 1}.
                            </span>
                            <InterfaceText source={step} />
                          </li>
                        ))}
                      </ol>
                    </div>
                  ))}
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {localConfig && (
        <FileBrowser
          open={libraryBrowserOpen}
          onOpenChange={setLibraryBrowserOpen}
          onSelect={(path) => {
            setLocalConfig({ ...localConfig, libraryRoot: path });
            setLibraryBrowserOpen(false);
          }}
          root="/"
          title="Select Library Root"
          initialPath="/"
          data-i18n-title={"interface.select_library_root_d6cc147a"}
        />
      )}
    </div>
  );
}
