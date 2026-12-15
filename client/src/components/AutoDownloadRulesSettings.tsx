import React, { useState, useEffect, useRef } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Filter, RotateCcw, Download, RefreshCw } from "lucide-react";
import { SettingRow } from "@/components/ui/setting-row";
import { InterfaceText } from "@/components/InterfaceText";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import type { DownloadRules } from "@shared/schema";
import type { DownloadCategory } from "@shared/download-categorizer";
import { ApiErrorDescription } from "@/components/ApiErrorDescription";

interface AutoDownloadRulesSettingsProps {
  rules: DownloadRules | null;
  onChange: (rules: DownloadRules) => void;
  onReset: () => void;
}

const CATEGORY_DEFINITIONS = [
  {
    value: "main",
    label: "Main Game",
    description: "Full game downloads",
  },
  {
    value: "update",
    label: "Updates & Patches",
    description: "Game updates, patches, and hotfixes",
  },
  {
    value: "dlc",
    label: "DLC & Expansions",
    description: "Downloadable content and season passes",
  },
  {
    value: "packs",
    label: "Packs/Addons",
    description: "Game packs and add-ons",
  },
  {
    value: "extra",
    label: "Extras",
    description: "Soundtracks, artbooks, and bonus content",
  },
] as const;

const DEFAULT_RULES: DownloadRules = {
  minSeeders: 0,
  sortBy: "seeders",
  visibleCategories: ["main", "update", "dlc", "extra", "packs"],
  hideRejected: true,
  autoPickBest: false,
  upgradeCutoffScore: null,
  upgradeMinScoreGain: 10,
  upgradePreferPatches: false,
  autoIncludeUpdates: false,
  bundleExtraMaxPercent: 25,
};

export default function AutoDownloadRulesSettings({
  rules,
  onChange,
  onReset,
}: AutoDownloadRulesSettingsProps) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const rulesRef = useRef(rules);
  const onChangeRef = useRef(onChange);
  rulesRef.current = rules;
  onChangeRef.current = onChange;

  const [minSeeders, setMinSeeders] = useState<number>(rules?.minSeeders ?? 0);
  const [sortBy, setSortBy] = useState<DownloadRules["sortBy"]>(rules?.sortBy ?? "seeders");
  const [visibleCategories, setVisibleCategories] = useState<Set<DownloadCategory>>(
    new Set(
      (rules?.visibleCategories ?? [
        "main",
        "update",
        "dlc",
        "extra",
        "packs",
      ]) as DownloadCategory[]
    )
  );
  const [autoPickBest, setAutoPickBest] = useState(rules?.autoPickBest ?? false);
  const [upgradeCutoffScore, setUpgradeCutoffScore] = useState<number | null>(
    rules?.upgradeCutoffScore ?? null
  );
  const [upgradeCutoffInput, setUpgradeCutoffInput] = useState(
    rules?.upgradeCutoffScore?.toString() ?? ""
  );
  const [upgradeMinScoreGain, setUpgradeMinScoreGain] = useState(
    rules?.upgradeMinScoreGain ?? DEFAULT_RULES.upgradeMinScoreGain
  );

  const saveRulesMutation = useMutation({
    mutationFn: async (rulesToSave: DownloadRules) => {
      const res = await apiRequest("PATCH", "/api/settings", {
        downloadRules: JSON.stringify(rulesToSave),
      });
      return res.json();
    },
    onSuccess: () => {
      toast({
        title: "Download Rules Saved",
        description: "Your download filter rules have been saved.",
      });
      queryClient.invalidateQueries({ queryKey: ["/api/settings"] });
    },
    onError: (error: Error) => {
      toast({
        title: "Save Failed",
        description: <ApiErrorDescription error={error} />,
        variant: "destructive",
      });
    },
  });

  // Update local state when rules prop changes from parent
  useEffect(() => {
    const source = rules ?? DEFAULT_RULES;
    setMinSeeders(source.minSeeders);
    setSortBy(source.sortBy);
    setAutoPickBest(source.autoPickBest);
    setUpgradeCutoffScore(source.upgradeCutoffScore);
    setUpgradeCutoffInput(source.upgradeCutoffScore?.toString() ?? "");
    setUpgradeMinScoreGain(source.upgradeMinScoreGain);

    // Only update set if the content has changed to avoid infinite loop
    setVisibleCategories((prev) => {
      const newSet = new Set(source.visibleCategories as DownloadCategory[]);
      if (prev.size === newSet.size && Array.from(newSet).every((val) => prev.has(val))) {
        return prev;
      }
      return newSet;
    });
  }, [rules]);

  // Automatically apply changes to parent component when local state changes
  useEffect(() => {
    onChangeRef.current({
      ...DEFAULT_RULES,
      ...rulesRef.current,
      minSeeders,
      sortBy,
      visibleCategories: Array.from(visibleCategories),
      autoPickBest,
      upgradeCutoffScore,
      upgradeMinScoreGain,
    });
  }, [
    minSeeders,
    sortBy,
    visibleCategories,
    autoPickBest,
    upgradeCutoffScore,
    upgradeMinScoreGain,
  ]);

  const handleCategoryChange = (category: DownloadCategory) => {
    setVisibleCategories((prev) => {
      const next = new Set(prev);
      if (next.has(category)) {
        next.delete(category);
      } else {
        next.add(category);
      }
      return next;
    });
  };

  const handleReset = () => {
    // The parent will set rules to null, which will trigger the useEffect to reset state.
    onReset();
  };

  const handleMinSeedersChange = (value: number) => {
    setMinSeeders(value);
  };

  const handleSortByChange = (value: DownloadRules["sortBy"]) => {
    setSortBy(value);
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center space-x-3">
          <Filter className="h-5 w-5 text-muted-foreground" />
          <CardTitle className="text-lg">
            <InterfaceText source={"interface.download_rules_e2ffd422"} />
          </CardTitle>
        </div>
        <CardDescription>
          <InterfaceText source={"interface.these_filters_will_be_used_as_defa_2bcc838e"} />
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="space-y-4">
          {/* Min Seeders */}
          <div className="space-y-2">
            <Label htmlFor="minSeeders" className="text-sm font-medium">
              <InterfaceText source={"interface.minimum_seeders_1e4679a8"} />
            </Label>
            <Input
              id="minSeeders"
              type="number"
              min="0"
              max="1000"
              value={minSeeders}
              onChange={(e) => handleMinSeedersChange(Number.parseInt(e.target.value) || 0)}
              className="w-full"
              placeholder="0"
              data-i18n-placeholder={"0"}
            />
            <p className="text-xs text-muted-foreground">
              <InterfaceText source={"interface.only_show_torrents_with_at_least_t_9a913a40"} />
            </p>
          </div>

          {/* Sort By */}
          <div className="space-y-2">
            <Label htmlFor="sortBy" className="text-sm font-medium">
              <InterfaceText source={"interface.default_sort_order_29fbe456"} />
            </Label>
            <Select
              value={sortBy}
              onValueChange={(v) => handleSortByChange(v as DownloadRules["sortBy"])}
            >
              <SelectTrigger id="sortBy">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="score">
                  <InterfaceText source={"interface.score_77eb0235"} />
                </SelectItem>
                <SelectItem value="seeders">
                  <InterfaceText source={"interface.seeders_high_to_low_c3b29f0a"} />
                </SelectItem>
                <SelectItem value="date">
                  <InterfaceText source={"interface.date_newest_first_68d10028"} />
                </SelectItem>
                <SelectItem value="size">
                  <InterfaceText source={"interface.size_largest_first_0b67b169"} />
                </SelectItem>
                <SelectItem value="priority">
                  <InterfaceText source={"interface.indexer_priority_acb636d0"} />
                </SelectItem>
              </SelectContent>
            </Select>
            <p className="text-xs text-muted-foreground">
              <InterfaceText source={"interface.how_to_sort_results_within_each_ca_a9b08aa8"} />
            </p>
          </div>

          {/* Categories */}
          <div className="space-y-2">
            <Label className="text-sm font-medium">
              <InterfaceText source={"interface.content_types_to_show_e2593fad"} />
            </Label>
            <div className="space-y-2">
              {CATEGORY_DEFINITIONS.map((cat) => (
                <div key={cat.value} className="flex items-start gap-3">
                  <Checkbox
                    id={`cat-${cat.value}`}
                    checked={visibleCategories.has(cat.value)}
                    onCheckedChange={() => handleCategoryChange(cat.value)}
                    className="mt-1"
                  />
                  <label
                    htmlFor={`cat-${cat.value}`}
                    className="flex-1 cursor-pointer text-sm leading-tight"
                  >
                    <div className="font-medium">
                      <InterfaceText source={cat.label} />
                    </div>
                    <div className="text-xs text-muted-foreground">
                      <InterfaceText source={cat.description} />
                    </div>
                  </label>
                </div>
              ))}
            </div>
            <p className="text-xs text-muted-foreground mt-2">
              <InterfaceText
                source={"interface.visible_of_total_categories_enable_1cb0ce7d"}
                values={{ visible: visibleCategories.size, total: CATEGORY_DEFINITIONS.length }}
              />
            </p>
          </div>

          <div className="space-y-3 border-t pt-4">
            <SettingRow
              id="auto-pick-best-release"
              label={
                <InterfaceText source={"interface.auto_download_the_best_scored_re_cd4244a8"} />
              }
              description={
                <InterfaceText source={"interface.when_several_acceptable_releases_4940da22"} />
              }
              checked={autoPickBest}
              onCheckedChange={setAutoPickBest}
            />
            <SettingRow
              id="replace-owned-better-score"
              label={
                <InterfaceText source={"interface.replace_owned_releases_with_bett_f5d7c72c"} />
              }
              description={
                <InterfaceText source={"interface.for_automatic_upgrades_replace_t_0116a3f2"} />
              }
              checked={upgradeCutoffScore !== null}
              onCheckedChange={(enabled) => {
                const nextScore = enabled ? (upgradeCutoffScore ?? 150) : null;
                setUpgradeCutoffScore(nextScore);
                setUpgradeCutoffInput(nextScore?.toString() ?? "");
              }}
            />
            {upgradeCutoffScore !== null && (
              <div className="grid gap-4 border-s-2 ps-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="upgrade-cutoff-score">
                    <InterfaceText source={"interface.score_cutoff_ca0db09a"} />
                  </Label>
                  <Input
                    id="upgrade-cutoff-score"
                    type="number"
                    value={upgradeCutoffInput}
                    onChange={(event) => {
                      const value = event.target.value;
                      setUpgradeCutoffInput(value);
                      if (value.trim() !== "") {
                        setUpgradeCutoffScore(
                          Math.max(-10000, Math.min(10000, Number(value) || 0))
                        );
                      }
                    }}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="upgrade-min-score-gain">
                    <InterfaceText source={"interface.minimum_score_improvement_55199c1d"} />
                  </Label>
                  <Input
                    id="upgrade-min-score-gain"
                    type="number"
                    min="1"
                    max="10000"
                    value={upgradeMinScoreGain}
                    onChange={(event) =>
                      setUpgradeMinScoreGain(
                        Math.max(1, Math.min(10000, Number(event.target.value) || 1))
                      )
                    }
                  />
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex justify-end gap-2 pt-4 border-t">
          <Button
            variant="outline"
            size="sm"
            onClick={handleReset}
            disabled={saveRulesMutation.isPending}
            className="gap-2"
          >
            <RotateCcw className="h-4 w-4" />
            <InterfaceText source={"interface.reset_to_defaults_4136fe9d"} />
          </Button>
          <Button
            onClick={() => {
              const rulesToSave = {
                ...DEFAULT_RULES,
                ...rules,
                minSeeders,
                sortBy,
                visibleCategories: Array.from(visibleCategories),
                autoPickBest,
                upgradeCutoffScore,
                upgradeMinScoreGain,
              };
              saveRulesMutation.mutate(rulesToSave);
            }}
            disabled={saveRulesMutation.isPending}
            className="gap-2"
          >
            {saveRulesMutation.isPending ? (
              <>
                <RefreshCw className="h-4 w-4 animate-spin" />
                <InterfaceText source={"interface.saving_1ee0c88f"} />
              </>
            ) : (
              <>
                <Download className="h-4 w-4" />
                <InterfaceText source={"interface.save_rules_b4482aaf"} />
              </>
            )}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
