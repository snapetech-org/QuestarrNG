import React, { useState, useEffect, memo } from "react";
import { useQuery } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight, AlertCircle, Loader2, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import {
  Carousel,
  CarouselContent,
  CarouselItem,
  type CarouselApi,
} from "@/components/ui/carousel";
import { cn } from "@/lib/utils";
import { Skeleton } from "@/components/ui/skeleton";
import GameCard from "./GameCard";
import { type Game } from "@shared/schema";
import { type GameStatus } from "./StatusBadge";
import { getInterfaceLanguageDirection, useInterfaceLanguage } from "@/lib/interface-locale";
import { InterfaceText } from "@/components/InterfaceText";

interface GameCarouselSectionProps {
  title: string;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  queryKey: any[];
  queryFn: () => Promise<Game[]>;
  staleTime?: number;
  onStatusChange?: (gameId: string, newStatus: GameStatus) => void;
  onViewDetails?: (gameId: string) => void;
  onTrackGame?: (game: Game) => void;
  onToggleHidden?: (gameId: string, hidden: boolean) => void;
  selectedGameIds?: Set<string>;
  onToggleBulkSelection?: (game: Game) => void;
  canBulkSelect?: (game: Game) => boolean;
  isDiscovery?: boolean;
}

// React.memo skips the section when the parent passes stable query keys and callbacks.
const GameCarouselSection = ({
  title,
  queryKey,
  queryFn,
  staleTime,
  onStatusChange,
  onViewDetails,
  onTrackGame,
  onToggleHidden,
  selectedGameIds,
  onToggleBulkSelection,
  canBulkSelect,
  isDiscovery = true,
}: GameCarouselSectionProps) => {
  const { language, t, languageFor, directionFor } = useInterfaceLanguage();
  const carouselDirection = getInterfaceLanguageDirection(language);
  const displayTitle = t(title);
  const [api, setApi] = useState<CarouselApi>();
  const [canScrollPrev, setCanScrollPrev] = useState(false);
  const [canScrollNext, setCanScrollNext] = useState(false);

  const {
    data: games = [],
    isLoading,
    isFetching,
    isError,
    error: _error,
    refetch,
  } = useQuery<Game[]>({
    queryKey,
    queryFn,
    ...(staleTime !== undefined ? { staleTime } : {}),
  });

  // Update scroll states when API changes or when carousel slides
  useEffect(() => {
    if (!api) return;

    const updateScrollState = () => {
      setCanScrollPrev(api.canScrollPrev());
      setCanScrollNext(api.canScrollNext());
    };

    updateScrollState();
    api.on("reInit", updateScrollState);
    api.on("select", updateScrollState);

    return () => {
      api.off("reInit", updateScrollState);
      api.off("select", updateScrollState);
    };
  }, [api]);

  const scrollPrev = () => api?.scrollPrev();
  const scrollNext = () => api?.scrollNext();
  const previousLabel = canScrollPrev ? "Previous page" : "First page reached";
  const nextLabel = canScrollNext ? "Next page" : "Last page reached";

  if (isLoading) {
    return (
      <div
        className="space-y-4"
        data-testid={`carousel-section-${title.toLowerCase().replace(/\s+/g, "-")}-loading`}
      >
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-semibold" lang={languageFor(title)} dir={directionFor(title)}>
            {displayTitle}
          </h2>
        </div>
        <div className="flex gap-4 overflow-hidden">
          {Array.from({ length: 10 }).map((_, index) => (
            <div key={index} className="flex-shrink-0 min-w-[150px] min-h-[200px]">
              <Skeleton className="aspect-[3/4] w-full max-w-[225px] max-h-[300px] mx-auto rounded-md" />
              <Skeleton className="h-4 mt-2 w-3/4 mx-auto" />
              <Skeleton className="h-3 mt-1 w-1/2 mx-auto" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (isError) {
    return (
      <div
        className="space-y-4"
        data-testid={`carousel-section-${title.toLowerCase().replace(/\s+/g, "-")}-error`}
      >
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-semibold" lang={languageFor(title)} dir={directionFor(title)}>
            {displayTitle}
          </h2>
        </div>
        <div className="flex items-center gap-2 text-muted-foreground p-4 border rounded-md">
          <AlertCircle className="h-5 w-5" />
          <span
            lang={languageFor("interface.failed_to_load_games_please_try_ag_acd660af")}
            dir={directionFor("interface.failed_to_load_games_please_try_ag_acd660af")}
          >
            {t("interface.failed_to_load_games_please_try_ag_acd660af")}
          </span>
        </div>
      </div>
    );
  }

  if (games.length === 0) {
    return (
      <div
        className="space-y-4"
        data-testid={`carousel-section-${title.toLowerCase().replace(/\s+/g, "-")}-empty`}
      >
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-semibold" lang={languageFor(title)} dir={directionFor(title)}>
            {displayTitle}
          </h2>
        </div>
        <div className="flex items-center gap-2 text-muted-foreground p-4 border rounded-md">
          <AlertCircle className="h-5 w-5" />
          <span
            lang={languageFor("interface.no_games_found_6eae7a0d")}
            dir={directionFor("interface.no_games_found_6eae7a0d")}
          >
            {t("interface.no_games_found_6eae7a0d")}
          </span>
        </div>
      </div>
    );
  }

  return (
    <div
      className="space-y-3 w-full max-w-full overflow-hidden"
      data-testid={`carousel-section-${title.toLowerCase().replace(/\s+/g, "-")}`}
    >
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-semibold" lang={languageFor(title)} dir={directionFor(title)}>
          {displayTitle}
        </h2>
        <div className="flex gap-2">
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                onClick={() => refetch()}
                disabled={isFetching}
                className="h-8 w-8"
                aria-label={t("interface.refresh_games_8afd0f9f")}
                data-i18n-aria-label={t("interface.refresh_games_8afd0f9f")}
                lang={languageFor("interface.refresh_games_8afd0f9f")}
                dir={directionFor("interface.refresh_games_8afd0f9f")}
              >
                <RefreshCw className={cn("h-4 w-4", isFetching && "animate-spin")} />
              </Button>
            </TooltipTrigger>
            <TooltipContent
              lang={languageFor("interface.refresh_0815aad4")}
              dir={directionFor("interface.refresh_0815aad4")}
            >
              {t("interface.refresh_0815aad4")}
            </TooltipContent>
          </Tooltip>
          <Tooltip>
            <TooltipTrigger asChild>
              <div
                className="inline-block"
                role={canScrollPrev ? undefined : "group"}
                aria-label={canScrollPrev ? undefined : t("interface.first_page_reached_e70e1122")}
                data-i18n-aria-label={
                  canScrollPrev ? undefined : t("interface.first_page_reached_e70e1122")
                }
                lang={languageFor(previousLabel)}
                dir={directionFor(previousLabel)}
                tabIndex={canScrollPrev ? undefined : 0}
              >
                <Button
                  variant="outline"
                  size="icon"
                  className="h-8 w-8 disabled:opacity-50"
                  onClick={scrollPrev}
                  disabled={!canScrollPrev}
                  aria-label={t(previousLabel)}
                  data-i18n-aria-label={t(previousLabel)}
                  lang={languageFor(previousLabel)}
                  dir={directionFor(previousLabel)}
                  data-testid={`carousel-prev-${title.toLowerCase().replace(/\s+/g, "-")}`}
                >
                  <ChevronLeft className="h-4 w-4 rtl:rotate-180" />
                </Button>
              </div>
            </TooltipTrigger>
            <TooltipContent>
              <p lang={languageFor(previousLabel)} dir={directionFor(previousLabel)}>
                {t(previousLabel)}
              </p>
            </TooltipContent>
          </Tooltip>
          <Tooltip>
            <TooltipTrigger asChild>
              <div
                className="inline-block"
                role={canScrollNext ? undefined : "group"}
                aria-label={canScrollNext ? undefined : t("interface.last_page_reached_0918b29a")}
                data-i18n-aria-label={
                  canScrollNext ? undefined : t("interface.last_page_reached_0918b29a")
                }
                lang={languageFor(nextLabel)}
                dir={directionFor(nextLabel)}
                tabIndex={canScrollNext ? undefined : 0}
              >
                <Button
                  variant="outline"
                  size="icon"
                  className="h-8 w-8 disabled:opacity-50"
                  onClick={scrollNext}
                  disabled={!canScrollNext}
                  aria-label={t(nextLabel)}
                  data-i18n-aria-label={t(nextLabel)}
                  lang={languageFor(nextLabel)}
                  dir={directionFor(nextLabel)}
                  data-testid={`carousel-next-${title.toLowerCase().replace(/\s+/g, "-")}`}
                >
                  <ChevronRight className="h-4 w-4 rtl:rotate-180" />
                </Button>
              </div>
            </TooltipTrigger>
            <TooltipContent>
              <p lang={languageFor(nextLabel)} dir={directionFor(nextLabel)}>
                {t(nextLabel)}
              </p>
            </TooltipContent>
          </Tooltip>
        </div>
      </div>
      {isFetching && !isLoading && (
        <span role="status" aria-live="polite" className="sr-only">
          <InterfaceText source="interface.updating_title_b02b8c3f" values={{ title }} />
        </span>
      )}
      <div className="relative w-full overflow-hidden" aria-busy={isFetching && !isLoading}>
        {isFetching && !isLoading && (
          <div
            className="absolute inset-0 bg-background/50 backdrop-blur-[2px] z-10 flex items-center justify-center"
            aria-hidden="true"
          >
            <Loader2 className="h-8 w-8 animate-spin" />
          </div>
        )}
        <Carousel
          opts={{
            align: "start",
            loop: false,
            direction: carouselDirection,
          }}
          setApi={setApi}
          className={cn("w-full max-w-full transition-opacity", {
            "opacity-50": isFetching && !isLoading,
          })}
          aria-hidden={isFetching && !isLoading}
          inert={isFetching && !isLoading}
        >
          <CarouselContent className="-ms-4 max-w-full">
            {games.map((game) => (
              <CarouselItem
                key={game.id}
                className="ps-4 basis-1/2 sm:basis-1/3 md:basis-1/4 lg:basis-1/5 xl:basis-1/6"
              >
                <GameCard
                  game={game}
                  onStatusChange={onStatusChange}
                  onViewDetails={onViewDetails}
                  onTrackGame={onTrackGame}
                  onToggleHidden={onToggleHidden}
                  isDiscovery={isDiscovery}
                  isBulkSelected={selectedGameIds?.has(game.id) ?? false}
                  bulkSelectionDisabled={canBulkSelect ? !canBulkSelect(game) : false}
                  onToggleBulkSelection={onToggleBulkSelection}
                />
              </CarouselItem>
            ))}
          </CarouselContent>
        </Carousel>
      </div>
    </div>
  );
};

export default memo(GameCarouselSection);
