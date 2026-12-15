import { ApiErrorDescription } from "@/components/ApiErrorDescription";
import { ServiceMessageText } from "@/components/ServiceMessageText";
import {
  formatRegionalPercent,
  getRegionalLocale,
  useRegionalPreference,
} from "@/lib/regional-format";
import { useQuery } from "@tanstack/react-query";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Drawer,
  DrawerContent,
  DrawerHeader,
  DrawerTitle,
  DrawerDescription,
} from "@/components/ui/drawer";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Progress } from "@/components/ui/progress";
import { Separator } from "@/components/ui/separator";
import {
  File,
  Server,
  HardDrive,
  Clock,
  Activity,
  Hash,
  Folder,
  Calendar,
  Users,
} from "lucide-react";
import { formatBytes } from "@/lib/utils";
import type { DownloadFile, DownloadTracker, DownloadDetails } from "@shared/schema";
import { useIsMobile } from "@/hooks/use-mobile";
import { InterfaceText } from "@/components/InterfaceText";

interface DownloadDetailsModalProps {
  downloaderId: string;
  downloadId: string;
  downloadName: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

function formatDate(isoString: string | undefined): string {
  if (!isoString) return "N/A";
  try {
    return new Date(isoString).toLocaleString(getRegionalLocale());
  } catch {
    return "N/A";
  }
}

function getTrackerStatusColor(status: DownloadTracker["status"]): string {
  switch (status) {
    case "working":
      return "bg-green-500";
    case "updating":
      return "bg-yellow-500";
    case "error":
      return "bg-red-500";
    case "inactive":
    default:
      return "bg-gray-500";
  }
}

function getPriorityBadgeVariant(
  priority: DownloadFile["priority"]
): "default" | "secondary" | "outline" | "destructive" {
  switch (priority) {
    case "high":
      return "default";
    case "normal":
      return "secondary";
    case "low":
      return "outline";
    case "off":
      return "destructive";
    default:
      return "outline";
  }
}

export default function DownloadDetailsModal({
  downloaderId,
  downloadId,
  downloadName,
  open,
  onOpenChange,
}: DownloadDetailsModalProps) {
  const isMobile = useIsMobile();
  const regionalPreference = useRegionalPreference();

  const {
    data: details,
    isLoading,
    error,
  } = useQuery<DownloadDetails>({
    queryKey: [`/api/downloaders/${downloaderId}/downloads/${downloadId}/details`],
    enabled: open && !!downloaderId && !!downloadId,
    refetchInterval: (query) => (query.state.error ? false : 5000),
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: false,
  });

  const innerContent = (
    <div className="flex-1 flex flex-col overflow-hidden min-h-0 px-4 pb-4">
      {isLoading && (
        <div
          className="flex items-center justify-center py-8"
          data-testid="download-details-loading"
        >
          <div className="h-4 w-4 animate-spin rounded-full border-2 border-primary border-t-transparent me-2" />
          <span>
            <InterfaceText source={"interface.loading_download_details_f38bc6b7"} />
          </span>
        </div>
      )}

      {error && (
        <div className="text-destructive py-4" data-testid="download-details-error">
          <InterfaceText source={"interface.failed_to_load_download_details_eedc9c73"} />{" "}
          <ApiErrorDescription error={error} fallbackSource="Unknown error" />
        </div>
      )}

      {details && (
        <Tabs defaultValue="info" className="flex-1 flex flex-col overflow-hidden min-h-0">
          {/*
            Older API responses may not provide filesSupport yet; treat them as supported
            for backward-compatible rendering.
          */}
          {(() => {
            const filesSupport = details.filesSupport ?? "supported";
            const filesCountLabel = filesSupport === "supported" ? details.files.length : "N/A";

            return (
              <>
                <TabsList className="grid w-full grid-cols-3 flex-shrink-0">
                  <TabsTrigger value="info" data-testid="tab-info">
                    <Activity className="w-4 h-4 me-2" />
                    <InterfaceText source={"interface.info_8fe1e625"} />
                  </TabsTrigger>
                  <TabsTrigger value="files" data-testid="tab-files">
                    <File className="w-4 h-4 me-2" />
                    <InterfaceText source={"interface.files_27f593c8"} />
                    {filesCountLabel})
                  </TabsTrigger>
                  <TabsTrigger value="trackers" data-testid="tab-trackers">
                    <Server className="w-4 h-4 me-2" />
                    <InterfaceText source={"interface.trackers_f2ac92b0"} />
                    {details.trackers.length})
                  </TabsTrigger>
                </TabsList>

                {/* Info Tab */}
                <TabsContent
                  value="info"
                  className="flex-1 overflow-hidden mt-4"
                  data-testid="tab-content-info"
                >
                  <ScrollArea className="h-full pe-4">
                    <div className="space-y-6">
                      <div className="grid gap-4 md:grid-cols-2">
                        {details.hash && (
                          <div className="flex items-start gap-3">
                            <Hash className="w-5 h-5 text-muted-foreground mt-0.5" />
                            <div>
                              <p className="text-sm font-medium text-muted-foreground">
                                <InterfaceText source={"interface.hash_4ef356f1"} />
                              </p>
                              <p className="text-sm font-mono break-all" data-testid="detail-hash">
                                {details.hash}
                              </p>
                            </div>
                          </div>
                        )}

                        {details.downloadDir && (
                          <div className="flex items-start gap-3">
                            <Folder className="w-5 h-5 text-muted-foreground mt-0.5" />
                            <div>
                              <p className="text-sm font-medium text-muted-foreground">
                                <InterfaceText source={"interface.download_location_48fe18fc"} />
                              </p>
                              <p className="text-sm break-all" data-testid="detail-download-dir">
                                {details.downloadDir}
                              </p>
                            </div>
                          </div>
                        )}

                        {details.size && (
                          <div className="flex items-start gap-3">
                            <HardDrive className="w-5 h-5 text-muted-foreground mt-0.5" />
                            <div>
                              <p className="text-sm font-medium text-muted-foreground">
                                <InterfaceText source={"interface.size_a6478e7c"} />
                              </p>
                              <p className="text-sm" data-testid="detail-size">
                                {formatBytes(details.downloaded || 0)} / {formatBytes(details.size)}
                              </p>
                            </div>
                          </div>
                        )}

                        {details.addedDate && (
                          <div className="flex items-start gap-3">
                            <Calendar className="w-5 h-5 text-muted-foreground mt-0.5" />
                            <div>
                              <p className="text-sm font-medium text-muted-foreground">
                                <InterfaceText source={"interface.added_b35c3185"} />
                              </p>
                              <p className="text-sm" data-testid="detail-added-date">
                                {formatDate(details.addedDate)}
                              </p>
                            </div>
                          </div>
                        )}

                        {details.completedDate && (
                          <div className="flex items-start gap-3">
                            <Clock className="w-5 h-5 text-muted-foreground mt-0.5" />
                            <div>
                              <p className="text-sm font-medium text-muted-foreground">
                                <InterfaceText source={"interface.completed_ec88aab2"} />
                              </p>
                              <p className="text-sm" data-testid="detail-completed-date">
                                {formatDate(details.completedDate)}
                              </p>
                            </div>
                          </div>
                        )}

                        {details.connectedPeers !== undefined && (
                          <div className="flex items-start gap-3">
                            <Users className="w-5 h-5 text-muted-foreground mt-0.5" />
                            <div>
                              <p className="text-sm font-medium text-muted-foreground">
                                <InterfaceText source={"interface.connected_peers_60017005"} />
                              </p>
                              <p className="text-sm" data-testid="detail-peers">
                                {details.connectedPeers}
                              </p>
                            </div>
                          </div>
                        )}
                      </div>

                      <Separator />

                      <div>
                        <div className="flex justify-between text-sm mb-2">
                          <span>
                            <InterfaceText source={"interface.progress_1a36a166"} />
                          </span>
                          <span data-testid="detail-progress">
                            {formatRegionalPercent(
                              details.progress,
                              { minimumFractionDigits: 1, maximumFractionDigits: 1 },
                              regionalPreference
                            )}
                          </span>
                        </div>
                        <Progress value={details.progress} className="h-2" />
                      </div>

                      {(details.comment || details.creator) && (
                        <>
                          <Separator />
                          <div className="space-y-2">
                            {details.creator && (
                              <div>
                                <p className="text-sm font-medium text-muted-foreground">
                                  <InterfaceText source={"interface.created_by_09d3eb60"} />
                                </p>
                                <p className="text-sm" data-testid="detail-creator">
                                  {details.creator}
                                </p>
                              </div>
                            )}
                            {details.comment && (
                              <div>
                                <p className="text-sm font-medium text-muted-foreground">
                                  <InterfaceText source={"interface.comment_984f9ffe"} />
                                </p>
                                <p className="text-sm" data-testid="detail-comment">
                                  {details.comment}
                                </p>
                              </div>
                            )}
                          </div>
                        </>
                      )}
                    </div>
                  </ScrollArea>
                </TabsContent>

                {/* Files Tab */}
                <TabsContent
                  value="files"
                  className="flex-1 overflow-hidden mt-4"
                  data-testid="tab-content-files"
                >
                  <ScrollArea className="h-full pe-4">
                    {filesSupport === "unsupported" ? (
                      <div
                        className="text-center text-muted-foreground py-8"
                        data-testid="files-unsupported"
                      >
                        {details.filesSupportReason || (
                          <InterfaceText source="interface.this_downloader_does_not_expose_pe_2b5a077a" />
                        )}
                      </div>
                    ) : details.files.length === 0 ? (
                      <div
                        className="text-center text-muted-foreground py-8"
                        data-testid="no-files"
                      >
                        <InterfaceText
                          source={"interface.no_files_reported_yet_for_this_dow_2cdfa355"}
                        />
                      </div>
                    ) : (
                      <div className="space-y-2">
                        {details.files.map((file, index) => (
                          <div
                            key={index}
                            className="border rounded-lg p-3 space-y-2"
                            data-testid={`file-${index}`}
                          >
                            <div className="flex items-start justify-between gap-4">
                              <div className="flex items-start gap-2 flex-1 min-w-0">
                                <File className="w-4 h-4 text-muted-foreground mt-1 flex-shrink-0" />
                                <span className="text-sm break-all">{file.name}</span>
                              </div>
                              <div className="flex items-center gap-2 flex-shrink-0">
                                <Badge
                                  variant={getPriorityBadgeVariant(file.priority)}
                                  className="capitalize"
                                >
                                  {file.priority}
                                </Badge>
                                <span className="text-sm text-muted-foreground whitespace-nowrap">
                                  {formatBytes(file.size)}
                                </span>
                              </div>
                            </div>
                            <div className="flex items-center gap-2">
                              <Progress value={file.progress} className="h-1 flex-1" />
                              <span className="text-xs text-muted-foreground whitespace-nowrap">
                                {formatRegionalPercent(
                                  file.progress,
                                  { minimumFractionDigits: 1, maximumFractionDigits: 1 },
                                  regionalPreference
                                )}
                              </span>
                            </div>
                            {!file.wanted && (
                              <Badge variant="outline" className="text-xs">
                                <InterfaceText source={"interface.skipped_32d7a557"} />
                              </Badge>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </ScrollArea>
                </TabsContent>

                {/* Trackers Tab */}
                <TabsContent
                  value="trackers"
                  className="flex-1 overflow-hidden mt-4"
                  data-testid="tab-content-trackers"
                >
                  <ScrollArea className="h-full pe-4">
                    {details.trackers.length === 0 ? (
                      <div
                        className="text-center text-muted-foreground py-8"
                        data-testid="no-trackers"
                      >
                        <InterfaceText
                          source={"interface.no_tracker_information_available_cdf2c037"}
                        />
                      </div>
                    ) : (
                      <div className="space-y-3">
                        {details.trackers.map((tracker, index) => (
                          <div
                            key={index}
                            className="border rounded-lg p-3 space-y-2"
                            data-testid={`tracker-${index}`}
                          >
                            <div className="flex items-start justify-between gap-4">
                              <div className="flex items-start gap-2 flex-1 min-w-0">
                                <Server className="w-4 h-4 text-muted-foreground mt-1 flex-shrink-0" />
                                <span className="text-sm break-all font-mono">{tracker.url}</span>
                              </div>
                              <div className="flex items-center gap-2 flex-shrink-0">
                                <div
                                  className={`w-2 h-2 rounded-full ${getTrackerStatusColor(tracker.status)}`}
                                />
                                <span className="text-sm capitalize">{tracker.status}</span>
                              </div>
                            </div>

                            <div className="flex flex-wrap gap-2 text-xs text-muted-foreground">
                              <span>
                                <InterfaceText source={"interface.tier_140efbe9"} /> {tracker.tier}
                              </span>
                              {tracker.seeders !== undefined && (
                                <span>
                                  <InterfaceText source={"interface.seeds_30df856b"} />{" "}
                                  {tracker.seeders}
                                </span>
                              )}
                              {tracker.leechers !== undefined && (
                                <span>
                                  <InterfaceText source={"interface.leechers_0524269a"} />{" "}
                                  {tracker.leechers}
                                </span>
                              )}
                            </div>

                            {tracker.lastAnnounce && (
                              <div className="text-xs text-muted-foreground">
                                <InterfaceText source={"interface.last_announce_b2d5447a"} />{" "}
                                {formatDate(tracker.lastAnnounce)}
                              </div>
                            )}
                            {tracker.nextAnnounce && (
                              <div className="text-xs text-muted-foreground">
                                <InterfaceText source={"interface.next_announce_ea1453c3"} />{" "}
                                {formatDate(tracker.nextAnnounce)}
                              </div>
                            )}
                            {tracker.error && (
                              <div className="text-xs text-destructive">
                                <InterfaceText source={"interface.error_32edd391"} />{" "}
                                <ServiceMessageText
                                  message={tracker.error}
                                  metadata={tracker.errorI18n}
                                />
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </ScrollArea>
                </TabsContent>
              </>
            );
          })()}
        </Tabs>
      )}
    </div>
  );

  if (isMobile) {
    return (
      <Drawer open={open} onOpenChange={onOpenChange} shouldScaleBackground={false}>
        <DrawerContent className="h-[90vh] flex flex-col">
          <DrawerHeader className="pt-2 pb-3 px-4 flex-shrink-0">
            <DrawerTitle
              className="text-base font-bold leading-tight truncate"
              data-testid="download-details-title"
            >
              {downloadName}
            </DrawerTitle>
            <DrawerDescription className="sr-only">
              <InterfaceText source={"interface.download_details_including_files_t_e77b19ac"} />
            </DrawerDescription>
          </DrawerHeader>
          {innerContent}
        </DrawerContent>
      </Drawer>
    );
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl max-h-[90vh] flex flex-col">
        <DialogHeader className="flex-shrink-0">
          <DialogTitle
            className="text-xl font-bold leading-tight truncate"
            data-testid="download-details-title"
          >
            {downloadName}
          </DialogTitle>
          <DialogDescription>
            <InterfaceText source={"interface.download_details_including_files_t_e77b19ac"} />
          </DialogDescription>
        </DialogHeader>
        {innerContent}
      </DialogContent>
    </Dialog>
  );
}
