import { InterfaceText } from "@/components/InterfaceText";
import { useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { GAME_STATUSES, type CollectionRules } from "@shared/schema";
import {
  gameMatchesCollectionRules,
  hasReversedYearRange,
  isEmptyCollectionRules,
} from "@shared/collection-rules";
import { apiRequest } from "@/lib/queryClient";
import { useFreshGames } from "@/hooks/use-fresh-games";
import { useToast } from "@/hooks/use-toast";
import type { CollectionDto } from "@/lib/collections";
import { getStatusLabel } from "@/components/StatusBadge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { MultiSelect } from "@/components/ui/multi-select";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Textarea } from "@/components/ui/textarea";

interface CollectionDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** The collection to edit; omit to create a new one. */
  collection?: CollectionDto | undefined;
  onSaved?: ((collection: CollectionDto) => void) | undefined;
}

function toNumber(value: string): number | undefined {
  if (value.trim() === "") return undefined;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : undefined;
}

function toOptions(values: string[]) {
  return values.map((value) => ({ label: value, value }));
}

function buildRules(form: {
  statuses: string[];
  genres: string[];
  gameModes: string[];
  platforms: string[];
  minRating: string;
  minUserRating: string;
  yearFrom: string;
  yearTo: string;
  titleContains: string;
}): CollectionRules {
  const { statuses, genres, gameModes, platforms } = form;
  const minRating = toNumber(form.minRating);
  const minUserRating = toNumber(form.minUserRating);
  const releaseYearFrom = toNumber(form.yearFrom);
  const releaseYearTo = toNumber(form.yearTo);
  const titleContains = form.titleContains.trim();
  const rules: CollectionRules = {};
  if (statuses.length > 0) rules.statuses = statuses;
  if (genres.length > 0) rules.genres = genres;
  if (gameModes.length > 0) rules.gameModes = gameModes;
  if (platforms.length > 0) rules.platforms = platforms;
  if (minRating !== undefined) rules.minRating = minRating;
  if (minUserRating !== undefined) rules.minUserRating = minUserRating;
  if (releaseYearFrom !== undefined) rules.releaseYearFrom = releaseYearFrom;
  if (releaseYearTo !== undefined) rules.releaseYearTo = releaseYearTo;
  if (titleContains !== "") rules.titleContains = titleContains;
  return rules;
}

export default function CollectionDialog({
  open,
  onOpenChange,
  collection,
  onSaved,
}: Readonly<CollectionDialogProps>) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const isEdit = !!collection;

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [type, setType] = useState<"manual" | "smart">("manual");
  const [statuses, setStatuses] = useState<string[]>([]);
  const [genres, setGenres] = useState<string[]>([]);
  const [gameModes, setGameModes] = useState<string[]>([]);
  const [platforms, setPlatforms] = useState<string[]>([]);
  const [minRating, setMinRating] = useState("");
  const [minUserRating, setMinUserRating] = useState("");
  const [yearFrom, setYearFrom] = useState("");
  const [yearTo, setYearTo] = useState("");
  const [titleContains, setTitleContains] = useState("");

  // Reset the form each time the dialog opens, from the collection being edited if any. Background
  // refetches hand back a new `collection` object; those must not wipe what the user is typing.
  const resetKey = useRef<string | null>(null);
  useEffect(() => {
    if (!open) {
      resetKey.current = null;
      return;
    }
    const key = collection?.id ?? "new";
    if (resetKey.current === key) return;
    resetKey.current = key;
    const rules = collection?.rules ?? {};
    setName(collection?.name ?? "");
    setDescription(collection?.description ?? "");
    setType(collection?.type ?? "manual");
    setStatuses(rules.statuses ?? []);
    setGenres(rules.genres ?? []);
    setGameModes(rules.gameModes ?? []);
    setPlatforms(rules.platforms ?? []);
    setMinRating(rules.minRating?.toString() ?? "");
    setMinUserRating(rules.minUserRating?.toString() ?? "");
    setYearFrom(rules.releaseYearFrom?.toString() ?? "");
    setYearTo(rules.releaseYearTo?.toString() ?? "");
    setTitleContains(rules.titleContains ?? "");
  }, [open, collection]);

  const { games, isLoading: gamesLoading, isError: gamesError, retry } = useFreshGames(open);

  const { genreOptions, gameModeOptions, platformOptions } = useMemo(() => {
    const genreSet = new Set<string>(genres);
    const gameModeSet = new Set<string>(gameModes);
    const platformSet = new Set<string>(platforms);
    for (const game of games) {
      game.genres?.forEach((g) => genreSet.add(g));
      game.gameModes?.forEach((m) => gameModeSet.add(m));
      game.platforms?.forEach((p) => platformSet.add(p));
    }
    const sorted = (set: Set<string>) =>
      toOptions(Array.from(set).sort((a, b) => a.localeCompare(b)));
    return {
      genreOptions: sorted(genreSet),
      gameModeOptions: sorted(gameModeSet),
      platformOptions: sorted(platformSet),
    };
  }, [games, genres, gameModes, platforms]);

  const rules = useMemo<CollectionRules>(
    () =>
      buildRules({
        statuses,
        genres,
        gameModes,
        platforms,
        minRating,
        minUserRating,
        yearFrom,
        yearTo,
        titleContains,
      }),
    [
      statuses,
      genres,
      gameModes,
      platforms,
      minRating,
      minUserRating,
      yearFrom,
      yearTo,
      titleContains,
    ]
  );

  const hasRules = !isEmptyCollectionRules(rules);
  const reversedYears = hasReversedYearRange(rules);
  const matchCount = useMemo(() => {
    if (!hasRules) return 0;
    // ⚡ Bolt: Use a single-pass `for...of` loop to count matches instead of
    // `.filter(...).length` to avoid O(N) array allocation overhead during renders
    let count = 0;
    for (const g of games) {
      if (gameMatchesCollectionRules(g, rules)) {
        count++;
      }
    }
    return count;
  }, [games, rules, hasRules]);

  const saveMutation = useMutation({
    mutationFn: async () => {
      const body = {
        name,
        description: description.trim() || null,
        type,
        ...(type === "smart" && { rules }),
      };
      const res = isEdit
        ? await apiRequest("PATCH", `/api/collections/${collection.id}`, body)
        : await apiRequest("POST", "/api/collections", body);
      return (await res.json()) as CollectionDto;
    },
    onSuccess: (saved) => {
      queryClient.invalidateQueries({ queryKey: ["/api/collections"] });
      toast({ title: isEdit ? "Collection updated" : "Collection created" });
      onOpenChange(false);
      onSaved?.(saved);
    },
    onError: (error: Error) => {
      toast({
        title: "Could not save the collection",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const canSave =
    name.trim() !== "" &&
    (type === "manual" || (hasRules && !reversedYears)) &&
    !saveMutation.isPending;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>
            {isEdit ? (
              <InterfaceText source={"interface.edit_collection_818cc05b"} />
            ) : (
              <InterfaceText source={"interface.new_collection_5932ab5b"} />
            )}
          </DialogTitle>
          <DialogDescription>
            <InterfaceText source={"interface.group_games_yourself_or_let_ques_aa847208"} />
          </DialogDescription>
        </DialogHeader>

        <form
          className="space-y-4"
          onSubmit={(event) => {
            event.preventDefault();
            if (canSave) saveMutation.mutate();
          }}
        >
          <div className="space-y-2">
            <Label htmlFor="collection-name">
              <InterfaceText source={"interface.name_0fe07306"} />
            </Label>
            <Input
              id="collection-name"
              value={name}
              maxLength={100}
              onChange={(e) => setName(e.target.value)}
              placeholder="Cozy games, Co-op night…"
              data-i18n-placeholder={"interface.cozy_games_co_op_night_4f734763"}
              autoFocus
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="collection-description">
              <InterfaceText source={"interface.description_optional_31e71764"} />
            </Label>
            <Textarea
              id="collection-description"
              value={description}
              maxLength={500}
              rows={2}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>

          <div className="space-y-2">
            <Label id="collection-type-label">
              <InterfaceText source={"interface.type_d155d06d"} />
            </Label>
            <RadioGroup
              aria-labelledby="collection-type-label"
              value={type}
              onValueChange={(value) => setType(value as "manual" | "smart")}
              className="grid gap-2 sm:grid-cols-2"
            >
              <Label
                htmlFor="collection-type-manual"
                className="flex cursor-pointer items-start gap-3 rounded-md border p-3 has-[[data-state=checked]]:border-primary"
              >
                <RadioGroupItem id="collection-type-manual" value="manual" className="mt-0.5" />
                <span>
                  <span className="block font-medium">
                    <InterfaceText source={"interface.manual_f819f303"} />
                  </span>
                  <span className="block text-xs font-normal text-muted-foreground">
                    <InterfaceText source={"interface.you_pick_the_games_85cc7f29"} />
                  </span>
                </span>
              </Label>
              <Label
                htmlFor="collection-type-smart"
                className="flex cursor-pointer items-start gap-3 rounded-md border p-3 has-[[data-state=checked]]:border-primary"
              >
                <RadioGroupItem id="collection-type-smart" value="smart" className="mt-0.5" />
                <span>
                  <span className="block font-medium">
                    <InterfaceText source={"interface.smart_54535972"} />
                  </span>
                  <span className="block text-xs font-normal text-muted-foreground">
                    <InterfaceText source={"interface.games_that_match_rules_kept_up_t_2eddfdd7"} />
                  </span>
                </span>
              </Label>
            </RadioGroup>
          </div>

          {type === "smart" && (
            <fieldset className="space-y-3 rounded-md border p-3">
              <legend className="px-1 text-sm font-medium">
                <InterfaceText source={"interface.rules_428b2d80"} />
              </legend>
              <p className="text-xs text-muted-foreground">
                <InterfaceText source={"interface.a_game_must_match_every_rule_you_d4ea1e1b"} />
              </p>

              <div className="space-y-1.5">
                <Label>
                  <InterfaceText source={"interface.status_005ef20f"} />
                </Label>
                <MultiSelect
                  aria-label="Status rule"
                  data-i18n-aria-label={"interface.status_rule_b3ff819b"}
                  options={GAME_STATUSES.map((s) => ({ label: getStatusLabel(s), value: s }))}
                  selected={statuses}
                  onChange={setStatuses}
                  placeholder="Any status"
                  data-i18n-placeholder={"interface.any_status_23a88581"}
                />
              </div>
              <div className="space-y-1.5">
                <Label>
                  <InterfaceText source={"interface.genre_1c27eb60"} />
                </Label>
                <MultiSelect
                  aria-label="Genre rule"
                  data-i18n-aria-label={"interface.genre_rule_ccbb57de"}
                  options={genreOptions}
                  selected={genres}
                  onChange={setGenres}
                  placeholder="Any genre"
                  data-i18n-placeholder={"interface.any_genre_b8b06582"}
                />
              </div>
              <div className="space-y-1.5">
                <Label>
                  <InterfaceText source={"interface.game_mode_d2ff6f72"} />
                </Label>
                <MultiSelect
                  aria-label="Game mode rule"
                  data-i18n-aria-label={"interface.game_mode_rule_001b0330"}
                  options={gameModeOptions}
                  selected={gameModes}
                  onChange={setGameModes}
                  placeholder="Any game mode"
                  data-i18n-placeholder={"interface.any_game_mode_b7ad1660"}
                />
              </div>
              <div className="space-y-1.5">
                <Label>
                  <InterfaceText source={"interface.platform_7bf2eed2"} />
                </Label>
                <MultiSelect
                  aria-label="Platform rule"
                  data-i18n-aria-label={"interface.platform_rule_3aa080b0"}
                  options={platformOptions}
                  selected={platforms}
                  onChange={setPlatforms}
                  placeholder="Any platform"
                  data-i18n-placeholder={"interface.any_platform_9287faa8"}
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="collection-min-rating">
                    <InterfaceText source={"interface.min_igdb_rating_0_10_69a7ddb9"} />
                  </Label>
                  <Input
                    id="collection-min-rating"
                    type="number"
                    inputMode="decimal"
                    min={0}
                    max={10}
                    step={0.5}
                    value={minRating}
                    onChange={(e) => setMinRating(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="collection-min-user-rating">
                    <InterfaceText source={"interface.min_my_rating_0_5_10_cd3f3b18"} />
                  </Label>
                  <Input
                    id="collection-min-user-rating"
                    type="number"
                    inputMode="decimal"
                    min={0}
                    max={10}
                    step={0.5}
                    value={minUserRating}
                    onChange={(e) => setMinUserRating(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="collection-year-from">
                    <InterfaceText source={"interface.released_from_year_cb218f26"} />
                  </Label>
                  <Input
                    id="collection-year-from"
                    type="number"
                    inputMode="numeric"
                    min={1950}
                    max={2100}
                    value={yearFrom}
                    onChange={(e) => setYearFrom(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="collection-year-to">
                    <InterfaceText source={"interface.released_until_year_437dbeda"} />
                  </Label>
                  <Input
                    id="collection-year-to"
                    type="number"
                    inputMode="numeric"
                    min={1950}
                    max={2100}
                    value={yearTo}
                    onChange={(e) => setYearTo(e.target.value)}
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="collection-title-contains">
                  <InterfaceText source={"interface.title_contains_fc5c1572"} />
                </Label>
                <Input
                  id="collection-title-contains"
                  value={titleContains}
                  maxLength={100}
                  onChange={(e) => setTitleContains(e.target.value)}
                />
              </div>

              <p className="text-sm text-muted-foreground" aria-live="polite">
                {reversedYears ? (
                  <InterfaceText source={"interface.released_until_cannot_be_before__8003985c"} />
                ) : gamesError ? (
                  <InterfaceText source={"interface.could_not_load_your_library_to_c_93f10660"} />
                ) : gamesLoading ? (
                  <InterfaceText source={"interface.counting_matches_40ec4f2d"} />
                ) : hasRules ? (
                  `${matchCount} ${matchCount === 1 ? "game matches" : "games match"} right now.`
                ) : (
                  <InterfaceText source={"interface.set_at_least_one_rule_3612689d"} />
                )}
                {gamesError && (
                  <Button type="button" size="sm" variant="link" onClick={retry}>
                    <InterfaceText source={"interface.retry_8036af59"} />
                  </Button>
                )}
              </p>
            </fieldset>
          )}

          <DialogFooter className="gap-2 sm:gap-0">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              <InterfaceText source={"interface.cancel_35afca3b"} />
            </Button>
            <Button type="submit" disabled={!canSave}>
              {isEdit ? (
                <InterfaceText source={"interface.save_4d2d5d68"} />
              ) : (
                <InterfaceText source={"interface.create_990de47d"} />
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
