import { InterfaceText } from "@/components/InterfaceText";
import { useMemo, useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Loader2, Upload } from "lucide-react";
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { useLocalStorageState } from "@/hooks/use-local-storage-state";
import { apiRequest } from "@/lib/queryClient";
import { parseWishlistCsv, parseWishlistText } from "@/lib/wishlist-import";

type Store = "gog" | "epic" | "other";
interface ImportSummary {
  received: number;
  added: number;
  existing: number;
  notFound: number;
  truncated?: boolean;
  remaining?: number;
}

const STORE_LABELS: Record<Store, string> = { gog: "GOG", epic: "Epic Games", other: "Other" };

function summaryText(s: ImportSummary): string {
  const parts = [`${s.added} added`, `${s.existing} already in your library`];
  if (s.notFound > 0) parts.push(`${s.notFound} not found on IGDB`);
  return parts.join(", ");
}

interface WishlistImportDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export default function WishlistImportDialog({ open, onOpenChange }: WishlistImportDialogProps) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [username, setUsername] = useLocalStorageState<string>("gogWishlistUsername", "");
  const [store, setStore] = useState<Store>("epic");
  const [text, setText] = useState("");
  const [result, setResult] = useState<ImportSummary | null>(null);

  const titles = useMemo(() => parseWishlistText(text), [text]);

  const onSuccess = (data: ImportSummary) => {
    setResult(data);
    void queryClient.invalidateQueries({ queryKey: ["/api/games"] });
    toast({ title: "Wishlist imported", description: summaryText(data) });
  };
  const onError = (error: Error) =>
    toast({
      title: "Import failed",
      description: error.message,
      variant: "destructive",
    });

  const gogMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("POST", "/api/wishlist/gog/sync", { username: username.trim() });
      return (await res.json()) as ImportSummary;
    },
    onSuccess,
    onError,
  });

  const pasteMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("POST", "/api/wishlist/import", { store, titles });
      return (await res.json()) as ImportSummary;
    },
    onSuccess,
    onError,
  });

  const busy = gogMutation.isPending || pasteMutation.isPending;

  // A slow file read must not overwrite what the user typed or picked after it started.
  const readGeneration = useRef(0);
  const editText = (value: string) => {
    readGeneration.current += 1;
    setText(value);
  };
  const readFile = async (file: File | undefined) => {
    if (!file) return;
    readGeneration.current += 1;
    const generation = readGeneration.current;
    const content = await file.text();
    if (generation !== readGeneration.current) return;
    // A CSV file is reduced to its title column here, so the box always holds a plain list.
    const isCsv = file.name.toLowerCase().endsWith(".csv");
    setText((isCsv ? parseWishlistCsv(content) : parseWishlistText(content)).join("\n"));
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>
            <InterfaceText source={"interface.import_a_store_wishlist_46e1bf15"} />
          </DialogTitle>
          <DialogDescription>
            <InterfaceText source={"interface.new_games_are_added_as_wanted_ga_f29d4340"} />
          </DialogDescription>
        </DialogHeader>

        <Tabs defaultValue="gog" onValueChange={() => setResult(null)}>
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="gog">
              <InterfaceText source={"interface.gog_profile_c6b63699"} />
            </TabsTrigger>
            <TabsTrigger value="paste">
              <InterfaceText source={"interface.paste_or_file_cc906911"} />
            </TabsTrigger>
          </TabsList>

          <TabsContent value="gog" className="space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor="gog-username">
                <InterfaceText source={"interface.gog_username_8d47516c"} />
              </Label>
              <Input
                id="gog-username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="your-gog-name"
                data-i18n-placeholder={"your-gog-name"}
                autoComplete="off"
              />
              <p className="text-xs text-muted-foreground">
                <InterfaceText source={"interface.your_gog_profile_and_wishlist_mu_d9220802"} />
              </p>
            </div>
            <Button
              className="w-full"
              disabled={busy || !username.trim()}
              onClick={() => gogMutation.mutate()}
            >
              {gogMutation.isPending && <Loader2 className="me-2 h-4 w-4 animate-spin" />}

              <InterfaceText source={"interface.import_gog_wishlist_5bd7e0d2"} />
            </Button>
          </TabsContent>

          <TabsContent value="paste" className="space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor="wishlist-store">
                <InterfaceText source={"interface.store_6da32dce"} />
              </Label>
              <select
                id="wishlist-store"
                value={store}
                onChange={(e) => setStore(e.target.value as Store)}
                className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
              >
                {(Object.keys(STORE_LABELS) as Store[]).map((s) => (
                  <option key={s} value={s}>
                    {STORE_LABELS[s]}
                  </option>
                ))}
              </select>
              <p className="text-xs text-muted-foreground">
                <InterfaceText source={"interface.epic_has_no_public_wishlist_so_c_83b3b9f4"} />
              </p>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="wishlist-text">
                <InterfaceText source={"interface.game_titles_one_per_line_e38d8815"} />
              </Label>
              <Textarea
                id="wishlist-text"
                value={text}
                onChange={(e) => editText(e.target.value)}
                rows={6}
                placeholder={"Hades II\nCeleste"}
              />
              <Label
                htmlFor="wishlist-file"
                className="inline-flex cursor-pointer items-center gap-1.5 text-xs text-muted-foreground"
              >
                <Upload className="h-3 w-3" />{" "}
                <InterfaceText source={"interface.or_load_a_txt_csv_file_83c08092"} />
              </Label>
              <input
                id="wishlist-file"
                type="file"
                accept=".txt,.csv,text/plain,text/csv"
                className="sr-only"
                onChange={(e) => void readFile(e.target.files?.[0])}
              />
            </div>
            <Button
              className="w-full"
              disabled={busy || titles.length === 0 || titles.length > 200}
              onClick={() => pasteMutation.mutate()}
            >
              {pasteMutation.isPending && <Loader2 className="me-2 h-4 w-4 animate-spin" />}
              <InterfaceText source={"interface.import_573e0af4"} />{" "}
              {titles.length > 0 ? `${titles.length} game${titles.length === 1 ? "" : "s"}` : ""}
            </Button>
            {titles.length > 200 && (
              <p className="text-xs text-destructive">
                <InterfaceText source={"interface.import_at_most_200_titles_at_a_t_24d6a2e0"} />
              </p>
            )}
          </TabsContent>
        </Tabs>

        {result && (
          <p role="status" className="text-sm">
            {result.received} <InterfaceText source={"interface.received_b74c3818"} />{" "}
            {summaryText(result)}.
            {result.truncated && (
              <>
                {" "}
                {result.remaining}{" "}
                <InterfaceText source={"interface.more_wishlist_games_are_left_run_82da08b1"} />
              </>
            )}
          </p>
        )}
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            <InterfaceText source={"interface.close_cd86acc3"} />
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
