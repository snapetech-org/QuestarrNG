import { ApiErrorDescription } from "@/components/ApiErrorDescription";
import { useMemo, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Plus, Trash2, FolderOpen, Loader2, Info, Pencil } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import type { Downloader, PathMapping } from "@shared/schema";
import { FileBrowser } from "./FileBrowser";
import {
  getInterfaceCollator,
  useInterfaceLanguage,
  formatInterfaceMessage,
} from "@/lib/interface-locale";
import { InterfaceText } from "@/components/InterfaceText";

const ANY_DOWNLOADER_VALUE = "__any__";
const UNAVAILABLE_DOWNLOADER_VALUE = "__unavailable__";

interface PathMappingFormState {
  remotePath: string;
  localPath: string;
  remoteHost: string | null;
}

function extractDownloaderHost(url: string): string | null {
  try {
    const normalizedUrl =
      url.startsWith("http://") || url.startsWith("https://") ? url : `http://${url}`;
    return new URL(normalizedUrl).hostname;
  } catch {
    return null;
  }
}

function getInitialFormState(mapping?: PathMapping | null): PathMappingFormState {
  return {
    remotePath: mapping?.remotePath ?? "",
    localPath: mapping?.localPath ?? "",
    remoteHost: mapping?.remoteHost ?? null,
  };
}

export function PathMappingSettings() {
  const { language: interfaceLanguage } = useInterfaceLanguage();
  const nameCollator = useMemo(() => getInterfaceCollator(interfaceLanguage), [interfaceLanguage]);
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [isFileBrowserOpen, setIsFileBrowserOpen] = useState(false);
  const [editingMappingId, setEditingMappingId] = useState<string | null>(null);
  const [formState, setFormState] = useState<PathMappingFormState>(getInitialFormState());

  const { data: mappings, isLoading } = useQuery<PathMapping[]>({
    queryKey: ["/api/imports/mappings/paths"],
  });

  const { data: downloaders = [] } = useQuery<Downloader[]>({
    queryKey: ["/api/downloaders"],
  });

  const downloaderOptions = useMemo(() => {
    const hostToNames = new Map<string, string[]>();

    for (const downloader of downloaders) {
      const host = extractDownloaderHost(downloader.url);
      if (!host) continue;

      const existingNames = hostToNames.get(host) ?? [];
      existingNames.push(downloader.name);
      hostToNames.set(host, existingNames);
    }

    return Array.from(hostToNames.entries())
      .map(([host, names]) => ({
        host,
        label: Array.from(new Set(names)).sort(nameCollator.compare).join(", "),
      }))
      .sort((a, b) => nameCollator.compare(a.label, b.label));
  }, [downloaders, nameCollator]);

  const downloaderLabelByHost = useMemo(
    () => new Map(downloaderOptions.map((option) => [option.host, option.label])),
    [downloaderOptions]
  );

  const openCreateDialog = () => {
    setEditingMappingId(null);
    setFormState(getInitialFormState());
    setIsDialogOpen(true);
  };

  const openEditDialog = (mapping: PathMapping) => {
    setEditingMappingId(mapping.id);
    setFormState(getInitialFormState(mapping));
    setIsDialogOpen(true);
  };

  const closeDialog = (open: boolean) => {
    setIsDialogOpen(open);
    if (!open) {
      setEditingMappingId(null);
      setFormState(getInitialFormState());
    }
  };

  const addMutation = useMutation({
    mutationFn: async (mapping: PathMappingFormState) => {
      await apiRequest("POST", "/api/imports/mappings/paths", mapping);
    },
    onSuccess: () => {
      toast({
        title: "Mapping Added",
        description: "New path mapping has been added.",
      });
      queryClient.invalidateQueries({ queryKey: ["/api/imports/mappings/paths"] });
      closeDialog(false);
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: <ApiErrorDescription error={error} />,
        variant: "destructive",
      });
    },
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, mapping }: { id: string; mapping: PathMappingFormState }) => {
      await apiRequest("PATCH", `/api/imports/mappings/paths/${id}`, mapping);
    },
    onSuccess: () => {
      toast({
        title: "Mapping Updated",
        description: "Path mapping has been updated.",
      });
      queryClient.invalidateQueries({ queryKey: ["/api/imports/mappings/paths"] });
      closeDialog(false);
    },
    onError: (error: Error) => {
      toast({
        title: "Update Failed",
        description: <ApiErrorDescription error={error} />,
        variant: "destructive",
      });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      await apiRequest("DELETE", `/api/imports/mappings/paths/${id}`);
    },
    onSuccess: () => {
      toast({
        title: "Mapping Deleted",
        description: "Path mapping has been removed.",
      });
      queryClient.invalidateQueries({ queryKey: ["/api/imports/mappings/paths"] });
    },
    onError: (error: Error) => {
      toast({
        title: "Delete Failed",
        description: (
          <ApiErrorDescription
            error={error}
            fallbackSource="interface.failed_to_delete_path_mapping_5c3be505"
          />
        ),
        variant: "destructive",
      });
    },
  });

  const handleSubmit = () => {
    if (!formState.remotePath || !formState.localPath) {
      toast({
        title: "Validation Error",
        description: "Both paths are required.",
        variant: "destructive",
      });
      return;
    }

    if (editingMappingId) {
      updateMutation.mutate({ id: editingMappingId, mapping: formState });
      return;
    }

    addMutation.mutate(formState);
  };

  const isSaving = addMutation.isPending || updateMutation.isPending;
  let selectedDownloaderValue: string;
  if (formState.remoteHost === null) {
    selectedDownloaderValue = ANY_DOWNLOADER_VALUE;
  } else if (downloaderLabelByHost.has(formState.remoteHost)) {
    selectedDownloaderValue = formState.remoteHost;
  } else {
    selectedDownloaderValue = UNAVAILABLE_DOWNLOADER_VALUE;
  }

  if (isLoading) return <Loader2 className="h-6 w-6 animate-spin" />;

  return (
    <Card>
      <CardHeader>
        <div className="flex justify-between items-center">
          <div>
            <CardTitle>
              <InterfaceText source={"interface.path_mappings_6cbc2a75"} />
            </CardTitle>
            <CardDescription>
              <InterfaceText source={"interface.translate_download_client_paths_to_9b79be6f"} />
            </CardDescription>
          </div>
          <Dialog open={isDialogOpen} onOpenChange={closeDialog}>
            <DialogTrigger asChild>
              <Button size="sm" className="gap-2" onClick={openCreateDialog}>
                <Plus className="h-4 w-4" />{" "}
                <InterfaceText source={"interface.add_mapping_1b32281a"} />
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>
                  {editingMappingId ? (
                    <InterfaceText source={"interface.edit_path_mapping_837f048a"} />
                  ) : (
                    <InterfaceText source={"interface.add_path_mapping_cb083fa1"} />
                  )}
                </DialogTitle>
              </DialogHeader>
              <div className="space-y-4 py-4">
                <div className="space-y-2">
                  <Label>
                    <InterfaceText source={"interface.downloader_optional_eba240a1"} />
                  </Label>
                  <Select
                    value={selectedDownloaderValue}
                    onValueChange={(value) =>
                      setFormState({
                        ...formState,
                        remoteHost:
                          value === ANY_DOWNLOADER_VALUE || value === UNAVAILABLE_DOWNLOADER_VALUE
                            ? null
                            : value,
                      })
                    }
                  >
                    <SelectTrigger>
                      <SelectValue
                        placeholder="Any downloader"
                        data-i18n-placeholder={"interface.any_downloader_4e92eaa0"}
                      />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value={ANY_DOWNLOADER_VALUE}>
                        <InterfaceText source={"interface.any_downloader_4e92eaa0"} />
                      </SelectItem>
                      {selectedDownloaderValue === UNAVAILABLE_DOWNLOADER_VALUE && (
                        <SelectItem value={UNAVAILABLE_DOWNLOADER_VALUE} disabled>
                          <InterfaceText source={"interface.no_matching_downloader_3c37bfcc"} />
                        </SelectItem>
                      )}
                      {downloaderOptions.map((option) => (
                        <SelectItem key={option.host} value={option.host}>
                          {option.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <p className="text-xs text-muted-foreground">
                    <InterfaceText
                      source={"interface.limit_this_mapping_to_a_configured_1275384f"}
                    />
                  </p>
                </div>
                <div className="space-y-2">
                  <Label>
                    <InterfaceText source={"interface.remote_path_c9d354f2"} />
                  </Label>
                  <Input
                    placeholder="/home/user/downloads"
                    data-i18n-placeholder={"/home/user/downloads"}
                    value={formState.remotePath}
                    onChange={(e) => setFormState({ ...formState, remotePath: e.target.value })}
                  />
                </div>
                <div className="space-y-2">
                  <Label>
                    <InterfaceText source={"interface.local_path_ffd136ef"} />
                  </Label>
                  <div className="flex gap-2">
                    <Input
                      placeholder="/mnt/media/downloads"
                      data-i18n-placeholder={"/mnt/media/downloads"}
                      value={formState.localPath}
                      onChange={(e) => setFormState({ ...formState, localPath: e.target.value })}
                    />
                    <Button
                      variant="outline"
                      size="icon"
                      aria-label="Browse local path"
                      onClick={() => setIsFileBrowserOpen(true)}
                      data-i18n-aria-label={"interface.browse_local_path_797dfb4f"}
                    >
                      <FolderOpen className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
                <Button className="w-full" onClick={handleSubmit} disabled={isSaving}>
                  {isSaving && <Loader2 className="me-2 h-4 w-4 animate-spin" />}
                  {editingMappingId ? (
                    <InterfaceText source={"interface.save_changes_174a0119"} />
                  ) : (
                    <InterfaceText source={"interface.create_mapping_ecd026cb"} />
                  )}
                </Button>
              </div>
            </DialogContent>
          </Dialog>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <Alert>
          <Info className="h-4 w-4" />
          <AlertDescription className="space-y-3 text-sm">
            <p>
              <strong>
                <InterfaceText source={"interface.when_do_i_need_this_0963e03a"} />
              </strong>{" "}
              <InterfaceText source={"interface.when_your_download_client_and_ques_a556458c"} />{" "}
              <code className="rounded bg-muted px-1">
                <InterfaceText source={"interface.downloads_game_zip_6af10c7b"} />
              </code>{" "}
              <InterfaceText source={"interface.but_questarr_accesses_that_share_a_94f8e8e2"} />{" "}
              <code className="rounded bg-muted px-1">
                <InterfaceText source={"interface.mnt_nas_downloads_game_zip_dc2462ba"} />
              </code>
              <InterfaceText
                source={"interface.add_a_path_mapping_from_remote_to_f4fab976"}
                values={{ remote: "/downloads", local: "/mnt/nas/downloads" }}
              />
            </p>
            <p>
              <strong>
                <InterfaceText source={"interface.when_can_i_skip_it_cd94e6a1"} />
              </strong>{" "}
              <InterfaceText source={"interface.if_questarr_and_your_download_clie_d3d607f9"} />
            </p>
            <p>
              <strong>
                <InterfaceText source={"interface.how_it_works_37e3d2de"} />
              </strong>{" "}
              <InterfaceText source={"interface.the_remote_path_prefix_is_replaced_c9c401da"} />
            </p>
          </AlertDescription>
        </Alert>
        <FileBrowser
          open={isFileBrowserOpen}
          onOpenChange={setIsFileBrowserOpen}
          onSelect={(path) => setFormState({ ...formState, localPath: path })}
          initialPath={formState.localPath || "/"}
          root="/"
        />
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>
                <InterfaceText source={"interface.downloader_2ca21a32"} />
              </TableHead>
              <TableHead>
                <InterfaceText source={"interface.remote_path_c9d354f2"} />
              </TableHead>
              <TableHead>
                <InterfaceText source={"interface.local_path_ffd136ef"} />
              </TableHead>
              <TableHead className="w-[90px]"></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {mappings?.length === 0 && (
              <TableRow>
                <TableCell colSpan={4} className="text-center text-muted-foreground">
                  <InterfaceText source={"interface.no_mappings_defined_a58bae1c"} />
                </TableCell>
              </TableRow>
            )}
            {mappings?.map((mapping) => (
              <TableRow key={mapping.id}>
                <TableCell>
                  {mapping.remoteHost ? (
                    (downloaderLabelByHost.get(mapping.remoteHost) ?? (
                      <span className="text-muted-foreground italic">
                        <InterfaceText source={"interface.no_matching_downloader_3c37bfcc"} />
                      </span>
                    ))
                  ) : (
                    <span className="text-muted-foreground italic">
                      <InterfaceText source={"interface.any_downloader_4e92eaa0"} />
                    </span>
                  )}
                </TableCell>
                <TableCell className="font-mono text-xs">{mapping.remotePath}</TableCell>
                <TableCell className="font-mono text-xs">{mapping.localPath}</TableCell>
                <TableCell>
                  <div className="flex items-center justify-end gap-1">
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={formatInterfaceMessage(
                        "interface.edit_mapping_for_path_ddb1e915",
                        {
                          path: String(mapping.remotePath ?? ""),
                        }
                      )}
                      data-i18n-aria-label={formatInterfaceMessage(
                        "interface.edit_mapping_for_path_ddb1e915",
                        {
                          path: String(mapping.remotePath ?? ""),
                        }
                      )}
                      onClick={() => openEditDialog(mapping)}
                    >
                      <Pencil className="h-4 w-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={formatInterfaceMessage(
                        "interface.delete_mapping_for_path_00d2c9f4",
                        {
                          path: String(mapping.remotePath ?? ""),
                        }
                      )}
                      data-i18n-aria-label={formatInterfaceMessage(
                        "interface.delete_mapping_for_path_00d2c9f4",
                        {
                          path: String(mapping.remotePath ?? ""),
                        }
                      )}
                      className="text-destructive hover:text-destructive"
                      onClick={() => deleteMutation.mutate(mapping.id)}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}
