import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { RssFeed, InsertRssFeed } from "@shared/schema";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Plus, Trash, Settings, CheckCircle, AlertCircle } from "lucide-react";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Badge } from "@/components/ui/badge";
import { InterfaceText } from "@/components/InterfaceText";
import { formatInterfaceMessage, useInterfaceLanguage } from "@/lib/interface-locale";
import { localizeServiceMessage } from "@shared/service-messages";

export default function RssSettings() {
  const { language, t } = useInterfaceLanguage();
  const [isOpen, setIsOpen] = useState(false);
  const [newFeedUrl, setNewFeedUrl] = useState("");
  const [newFeedName, setNewFeedName] = useState("");
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const { data: feeds } = useQuery<RssFeed[]>({
    queryKey: ["/api/rss/feeds"],
    queryFn: async () => {
      const res = await apiRequest("GET", "/api/rss/feeds");
      return res.json();
    },
  });

  const addFeedMutation = useMutation({
    mutationFn: async (feed: InsertRssFeed) => {
      await apiRequest("POST", "/api/rss/feeds", feed);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/rss/feeds"] });
      setNewFeedName("");
      setNewFeedUrl("");
      toast({ description: "Feed added" });
    },
    onError: () => {
      toast({ description: "Failed to add feed", variant: "destructive" });
    },
  });

  const toggleFeedMutation = useMutation({
    mutationFn: async ({ id, enabled }: { id: string; enabled: boolean }) => {
      await apiRequest("PUT", `/api/rss/feeds/${id}`, { enabled });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/rss/feeds"] });
    },
  });

  const deleteFeedMutation = useMutation({
    mutationFn: async (id: string) => {
      await apiRequest("DELETE", `/api/rss/feeds/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/rss/feeds"] });
      toast({ description: "Feed removed" });
    },
  });

  const handleAddFeed = () => {
    if (!newFeedUrl || !newFeedName) return;
    addFeedMutation.mutate({
      name: newFeedName,
      url: newFeedUrl,
      type: "custom",
      enabled: true,
    });
  };

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm" className="gap-2">
          <Settings className="h-4 w-4" />
          <InterfaceText source={"interface.manage_feeds_c7f8827b"} />
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-3xl">
        <DialogHeader>
          <DialogTitle>
            <InterfaceText source={"interface.rss_feed_management_e21e8900"} />
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-6">
          <div className="grid grid-cols-12 gap-4 items-end border-b pb-4">
            <div className="col-span-4 space-y-2">
              <Label>
                <InterfaceText source={"interface.feed_name_b25ab3dc"} />
              </Label>
              <Input
                value={newFeedName}
                onChange={(e) => setNewFeedName(e.target.value)}
                placeholder="e.g. My Custom Feed"
                data-i18n-placeholder={"interface.e_g_my_custom_feed_af9f4ef2"}
              />
            </div>
            <div className="col-span-6 space-y-2">
              <Label>
                <InterfaceText source={"interface.feed_url_5b9895b8"} />
              </Label>
              <Input
                value={newFeedUrl}
                onChange={(e) => setNewFeedUrl(e.target.value)}
                placeholder="https://..."
                data-i18n-placeholder={"https://..."}
              />
            </div>
            <div className="col-span-2">
              <Button
                onClick={handleAddFeed}
                className="w-full"
                disabled={!newFeedName || !newFeedUrl}
              >
                <Plus className="h-4 w-4 me-2" />
                <InterfaceText source={"interface.add_9dc3aa14"} />
              </Button>
            </div>
          </div>

          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>
                  <InterfaceText source={"interface.status_005ef20f"} />
                </TableHead>
                <TableHead>
                  <InterfaceText source={"interface.name_0fe07306"} />
                </TableHead>
                <TableHead>
                  <InterfaceText source={"interface.type_d155d06d"} />
                </TableHead>
                <TableHead>
                  <InterfaceText source={"interface.enabled_9c86e43e"} />
                </TableHead>
                <TableHead className="text-end">
                  <InterfaceText source={"interface.actions_e65fb504"} />
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {feeds?.map((feed) => (
                <TableRow key={feed.id}>
                  <TableCell>
                    {feed.status === "ok" ? (
                      <CheckCircle className="h-4 w-4 text-green-500" />
                    ) : (
                      <span
                        title={
                          feed.errorMessage
                            ? localizeServiceMessage(
                                feed.errorMessage,
                                feed.errorMessageI18n,
                                language
                              )
                            : t("interface.error_f38d9cf1")
                        }
                        data-i18n-title={feed.errorMessage ? undefined : "Error"}
                      >
                        <AlertCircle className="h-4 w-4 text-red-500" />
                      </span>
                    )}
                  </TableCell>
                  <TableCell className="font-medium">
                    {feed.name}
                    <div className="text-xs text-muted-foreground truncate max-w-[200px]">
                      {feed.url}
                    </div>
                  </TableCell>
                  <TableCell>
                    <Badge variant="secondary" className="capitalize">
                      {feed.type}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <Switch
                      aria-label={`Enable feed ${feed.name}`}
                      data-i18n-aria-label={`Enable feed ${feed.name}`}
                      checked={feed.enabled}
                      onCheckedChange={(c) =>
                        toggleFeedMutation.mutate({ id: feed.id, enabled: c })
                      }
                    />
                  </TableCell>
                  <TableCell className="text-end">
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => deleteFeedMutation.mutate(feed.id)}
                      className="text-destructive"
                      aria-label={formatInterfaceMessage("interface.delete_feed_name_4e8a42a7", {
                        name: String(feed.name ?? ""),
                      })}
                      data-i18n-aria-label={formatInterfaceMessage(
                        "interface.delete_feed_name_4e8a42a7",
                        {
                          name: String(feed.name ?? ""),
                        }
                      )}
                      disabled={deleteFeedMutation.isPending}
                    >
                      <Trash className="h-4 w-4" aria-hidden="true" />
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
              {feeds?.length === 0 && (
                <TableRow>
                  <TableCell colSpan={5} className="text-center text-muted-foreground">
                    <InterfaceText
                      source={"interface.no_rss_feeds_configured_add_one_ab_a99af602"}
                    />
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>
      </DialogContent>
    </Dialog>
  );
}
