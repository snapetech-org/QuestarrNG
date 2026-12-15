import React, { useState, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Bell, CheckCheck, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { NotificationItem } from "./NotificationItem";
import { Notification, Game } from "@shared/schema";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { useLocation } from "wouter";
import GameDownloadDialog from "./GameDownloadDialog";
import SendErrorReportDialog from "./SendErrorReportDialog";
import { getSocket } from "@/lib/socket";
import { useInterfaceLanguage } from "@/lib/interface-locale";
import {
  formatUnreadNotificationsLabel,
  getLocalizedSecurityAlertTitleParts,
  getNotificationLabel,
  getNotificationTextDirection,
  getNotificationTitle,
  getNotificationTitleLanguage,
} from "@/lib/notification-locale";
import { localizeNotificationMessage } from "@/lib/notification-messages";

export function NotificationCenter() {
  const [open, setOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [selectedGame, setSelectedGame] = useState<Game | null>(null);
  const [downloadDialogOpen, setDownloadDialogOpen] = useState(false);
  const [errorReportId, setErrorReportId] = useState<string | null>(null);
  const [errorReportDialogOpen, setErrorReportDialogOpen] = useState(false);
  const [_, setLocation] = useLocation();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { language } = useInterfaceLanguage();

  const { data: notifications = [] } = useQuery<Notification[]>({
    queryKey: ["/api/notifications"],
    // Refetch more often or rely on socket
  });

  const { data: unreadCountData } = useQuery<{ count: number }>({
    queryKey: ["/api/notifications/unread-count"],
  });

  // Fetch all games to map notifications to games
  const { data: games = [] } = useQuery<Game[]>({
    queryKey: ["/api/games"],
  });

  useEffect(() => {
    if (unreadCountData) {
      setUnreadCount(unreadCountData.count);
    }
  }, [unreadCountData]);

  // Socket.IO connection
  useEffect(() => {
    const socket = getSocket();
    const handleNotification = (notification: Notification) => {
      toast({
        title: (currentLanguage) => {
          const titleLanguage = getNotificationTitleLanguage(notification.title, currentLanguage);
          const securityAlertTitle = getLocalizedSecurityAlertTitleParts(
            notification.title,
            currentLanguage
          );
          return (
            <span lang={titleLanguage} dir={getNotificationTextDirection(titleLanguage)}>
              {securityAlertTitle ? (
                <>
                  {securityAlertTitle.prefix}{" "}
                  <bdi lang="en" dir="auto">
                    {securityAlertTitle.provider}
                  </bdi>
                </>
              ) : (
                getNotificationTitle(notification.title, currentLanguage)
              )}
            </span>
          );
        },
        description: (currentLanguage) => {
          const localizedMessage = localizeNotificationMessage(
            notification.title,
            notification.message,
            currentLanguage,
            notification.messageI18n
          );
          return (
            <span lang={localizedMessage.language} dir={localizedMessage.direction}>
              {localizedMessage.content}
            </span>
          );
        },
        variant: notification.type === "error" ? "destructive" : "default",
      });

      // Update query cache
      queryClient.invalidateQueries({ queryKey: ["/api/notifications"] });
      queryClient.invalidateQueries({ queryKey: ["/api/notifications/unread-count"] });
    };

    socket.on("notification", handleNotification);

    return () => {
      socket.off("notification", handleNotification);
    };
  }, [language, queryClient, toast]);

  const markAsReadMutation = useMutation({
    mutationFn: async (id: string) => {
      await apiRequest("PUT", `/api/notifications/${id}/read`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/notifications"] });
      queryClient.invalidateQueries({ queryKey: ["/api/notifications/unread-count"] });
    },
  });

  const markAllAsReadMutation = useMutation({
    mutationFn: async () => {
      await apiRequest("PUT", "/api/notifications/read-all");
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/notifications"] });
      queryClient.invalidateQueries({ queryKey: ["/api/notifications/unread-count"] });
    },
  });

  const clearAllMutation = useMutation({
    mutationFn: async () => {
      await apiRequest("DELETE", "/api/notifications");
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/notifications"] });
      queryClient.invalidateQueries({ queryKey: ["/api/notifications/unread-count"] });
    },
  });

  const handleNotificationClick = (notification: Notification) => {
    // Mark as read
    if (!notification.read) {
      markAsReadMutation.mutate(notification.id);
    }

    // Handle new link field
    if (notification.link) {
      if (notification.link.startsWith("modal:game:")) {
        const gameId = notification.link.split(":").pop();
        const game = games.find((g) => g.id === gameId);
        if (game) {
          setSelectedGame(game);
          setDownloadDialogOpen(true);
          setOpen(false);
          return;
        }
      } else if (notification.link.startsWith("error-report:")) {
        const reportId = notification.link.split(":").pop();
        if (reportId) {
          setErrorReportId(reportId);
          setErrorReportDialogOpen(true);
          setOpen(false);
          return;
        }
      } else {
        setLocation(notification.link);
        setOpen(false);
        return;
      }
    }

    // Check if notification is about multiple results or updates (fallback to heuristic)
    if (
      notification.title === "Multiple Results Found" ||
      notification.title === "Multiple Releases Found" ||
      notification.title === "Game Updates Available"
    ) {
      // Try to find the game mentioned in the notification
      // This is a bit heuristic since we don't store gameId in notification directly yet
      // Ideally we should add gameId to notification schema, but for now we parse the message

      // Message format: "X result(s) found for [Game Title]. Please review..."
      // or "X update(s) found for [Game Title]"

      const gameTitleMatch = notification.message.match(/for (.+?)(\.|$)/);
      if (gameTitleMatch && gameTitleMatch[1]) {
        const gameTitle = gameTitleMatch[1].trim();
        const game = games.find((g) => g.title === gameTitle);

        if (game) {
          setSelectedGame(game);
          setDownloadDialogOpen(true);
          setOpen(false); // Close popover
        }
      }
    }
  };

  return (
    <>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button
            variant="ghost"
            size="icon"
            className="relative"
            lang={language}
            dir={getNotificationTextDirection(language)}
            aria-label={
              unreadCount > 0
                ? formatUnreadNotificationsLabel(unreadCount, language)
                : getNotificationLabel("Notifications", language)
            }
            data-i18n-aria-label={
              unreadCount > 0
                ? formatUnreadNotificationsLabel(unreadCount, language)
                : getNotificationLabel("Notifications", language)
            }
          >
            <Bell className="h-5 w-5" />
            {unreadCount > 0 && (
              <span className="absolute top-1.5 end-1.5 h-2 w-2 rounded-full bg-red-600 animate-pulse" />
            )}
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-[640px] p-0" align="end">
          <div className="flex items-center justify-between p-4 border-b">
            <h4
              className="font-semibold leading-none"
              lang={language}
              dir={getNotificationTextDirection(language)}
            >
              {getNotificationLabel("Notifications", language)}
            </h4>
            <div className="flex gap-1">
              <Tooltip>
                <TooltipTrigger asChild>
                  <span className="inline-block" tabIndex={unreadCount === 0 ? 0 : undefined}>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8"
                      lang={language}
                      dir={getNotificationTextDirection(language)}
                      aria-label={getNotificationLabel("Mark all notifications as read", language)}
                      data-i18n-aria-label={getNotificationLabel(
                        "Mark all notifications as read",
                        language
                      )}
                      onClick={() => markAllAsReadMutation.mutate()}
                      disabled={unreadCount === 0}
                    >
                      <CheckCheck className="h-4 w-4" />
                    </Button>
                  </span>
                </TooltipTrigger>
                <TooltipContent>
                  <p lang={language} dir={getNotificationTextDirection(language)}>
                    {getNotificationLabel("Mark all as read", language)}
                  </p>
                </TooltipContent>
              </Tooltip>
              <Tooltip>
                <TooltipTrigger asChild>
                  <span
                    className="inline-block"
                    tabIndex={notifications.length === 0 ? 0 : undefined}
                  >
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 text-destructive hover:text-destructive"
                      lang={language}
                      dir={getNotificationTextDirection(language)}
                      aria-label={getNotificationLabel("Clear all notifications", language)}
                      data-i18n-aria-label={getNotificationLabel(
                        "Clear all notifications",
                        language
                      )}
                      onClick={() => clearAllMutation.mutate()}
                      disabled={notifications.length === 0}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </span>
                </TooltipTrigger>
                <TooltipContent>
                  <p lang={language} dir={getNotificationTextDirection(language)}>
                    {getNotificationLabel("Clear all", language)}
                  </p>
                </TooltipContent>
              </Tooltip>
            </div>
          </div>
          <ScrollArea className="h-[600px]">
            {notifications.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-[400px] text-muted-foreground">
                <Bell className="h-16 w-16 mb-2 opacity-50" />
                <p className="text-sm" lang={language} dir={getNotificationTextDirection(language)}>
                  {getNotificationLabel("No notifications", language)}
                </p>
              </div>
            ) : (
              <div className="flex flex-col">
                {notifications.map((notification) => (
                  <NotificationItem
                    key={notification.id}
                    notification={notification}
                    onRead={(id) => markAsReadMutation.mutate(id)}
                    onClick={() => handleNotificationClick(notification)}
                  />
                ))}
              </div>
            )}
          </ScrollArea>
        </PopoverContent>
      </Popover>

      <GameDownloadDialog
        game={selectedGame}
        open={downloadDialogOpen}
        onOpenChange={setDownloadDialogOpen}
      />

      <SendErrorReportDialog
        reportId={errorReportId}
        open={errorReportDialogOpen}
        onOpenChange={setErrorReportDialogOpen}
      />
    </>
  );
}
