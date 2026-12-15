import { InterfaceText } from "@/components/InterfaceText";
import { useMemo, useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, Link2, Loader2, XCircle } from "lucide-react";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { extractHosterLinks } from "@shared/ddl-links";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { Game } from "@shared/schema";

interface LinkCheck {
  link: string;
  supported: boolean;
  host?: string;
  provider?: { id: string; type: string; name: string };
  filename?: string;
  filesize?: number;
  error?: string;
}

interface AddDdlLinksDialogProps {
  game: Pick<Game, "id" | "title">;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Links to start with (e.g. the ones a feed item carried). */
  initialLinks?: string[];
}

const formatSize = (bytes?: number) =>
  bytes === undefined ? "" : `${(bytes / 1024 / 1024).toFixed(bytes > 1024 ** 3 ? 0 : 1)} MB`;

/** Reads a File as base64 (the API takes the container file inside its JSON body). */
async function toBase64(file: File): Promise<string> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  let binary = "";
  for (let i = 0; i < bytes.length; i += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return btoa(binary);
}

export default function AddDdlLinksDialog({
  game,
  open,
  onOpenChange,
  initialLinks,
}: AddDdlLinksDialogProps) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const fileInput = useRef<HTMLInputElement>(null);
  const [text, setText] = useState(() => initialLinks?.join("\n") ?? "");
  const [password, setPassword] = useState("");
  const [container, setContainer] = useState<File | null>(null);
  const [checks, setChecks] = useState<LinkCheck[] | null>(null);
  const [split, setSplit] = useState(false);

  const pastedCount = useMemo(() => extractHosterLinks(text).length, [text]);
  const hasInput = pastedCount > 0 || container !== null;

  const buildBody = async () => ({
    links: text,
    ...(container ? { containerBase64: await toBase64(container) } : {}),
    ...(password ? { archivePassword: password } : {}),
  });

  const checkMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("POST", `/api/games/${game.id}/ddl/check`, await buildBody());
      return (await res.json()) as { links: LinkCheck[]; split?: boolean };
    },
    onSuccess: (data) => {
      setChecks(data.links);
      setSplit(data.split === true);
    },
    onError: (error: Error) =>
      toast({
        title: "Could not check the links",
        description: error.message,
        variant: "destructive",
      }),
  });

  const sendMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("POST", `/api/games/${game.id}/ddl/links`, await buildBody());
      return (await res.json()) as {
        links: number;
        jobs?: Array<{ provider: string; links: number }>;
        failures?: string[];
        failedLinks?: string[];
      };
    },
    onSuccess: (data) => {
      const providers = [...new Set((data.jobs ?? []).map((job) => job.provider))];
      toast({
        title: providers.length > 0 ? `Links sent to ${providers.join(" and ")}` : "Links sent",
        description: data.failures?.length
          ? `Some links could not be sent: ${data.failures.join("; ")}`
          : `${data.links} link${data.links === 1 ? "" : "s"} are being downloaded.`,
        ...(data.failures?.length ? { variant: "destructive" as const } : {}),
      });
      void queryClient.invalidateQueries({ queryKey: ["/api/downloads"] });
      void queryClient.invalidateQueries({ queryKey: ["/api/games"] });
      setChecks(null);
      setSplit(false);
      if (data.failedLinks?.length) {
        // Keep only what did not start (and the password), so a retry never repeats the rest.
        setText(data.failedLinks.join("\n"));
        setContainer(null);
        return;
      }
      setText("");
      setPassword("");
      setContainer(null);
      onOpenChange(false);
    },
    onError: (error: Error) =>
      toast({
        title: "Could not send the links",
        description: error.message,
        variant: "destructive",
      }),
  });

  const busy = checkMutation.isPending || sendMutation.isPending;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>
            <InterfaceText source={"interface.add_download_links_e5b8149d"} />
          </DialogTitle>
          <DialogDescription>
            <InterfaceText source={"interface.paste_the_file_hoster_links_for_9da5a479"} />{" "}
            {game.title}
            <InterfaceText source={"interface.or_attach_a_dlc_container_your_d_572797a9"} />
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="ddl-links">
              <InterfaceText source={"interface.links_9202088e"} />
            </Label>
            <Textarea
              id="ddl-links"
              value={text}
              onChange={(event) => {
                setText(event.target.value);
                setChecks(null);
              }}
              rows={6}
              placeholder="One link per line, or paste a whole post"
              data-i18n-placeholder={"interface.one_link_per_line_or_paste_a_who_0733bd90"}
              className="font-mono text-xs"
              data-testid="input-ddl-links"
            />
            <p className="text-xs text-muted-foreground" aria-live="polite">
              {pastedCount} link{pastedCount === 1 ? "" : "s"} found
            </p>
          </div>

          <div className="space-y-2">
            <Label htmlFor="ddl-container">
              <InterfaceText source={"interface.link_container_dlc_ccf_rsdf_9b68abf3"} />
            </Label>
            <div className="flex items-center gap-2">
              <input
                ref={fileInput}
                id="ddl-container"
                type="file"
                accept=".dlc,.ccf,.rsdf"
                className="sr-only"
                onChange={(event) => {
                  setContainer(event.target.files?.[0] ?? null);
                  setChecks(null);
                }}
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-10 sm:h-9"
                onClick={() => fileInput.current?.click()}
              >
                <InterfaceText source={"interface.choose_file_7ccb86d6"} />
              </Button>
              <span className="truncate text-sm text-muted-foreground">
                {container?.name ?? (
                  <InterfaceText source={"interface.no_file_selected_d1f08ab1"} />
                )}
              </span>
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="ddl-password">
              <InterfaceText source={"interface.archive_password_optional_d16d34b5"} />
            </Label>
            <Input
              id="ddl-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              autoComplete="off"
              data-testid="input-ddl-password"
            />
          </div>

          {split && (
            <p className="text-xs text-amber-500" role="status">
              <InterfaceText source={"interface.these_links_are_split_across_sev_5e96fe95"} />
            </p>
          )}
          {checks && (
            <ul className="max-h-48 space-y-1 overflow-y-auto rounded-md border p-2 text-sm">
              {checks.map((check) => (
                <li key={check.link} className="flex items-start gap-2">
                  {check.supported ? (
                    <CheckCircle2
                      className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500"
                      aria-label="OK"
                      data-i18n-aria-label={"OK"}
                    />
                  ) : (
                    <XCircle
                      className="mt-0.5 h-4 w-4 shrink-0 text-destructive"
                      aria-label="Problem"
                      data-i18n-aria-label={"interface.problem_448c5c7c"}
                    />
                  )}
                  <span className="min-w-0 break-all">
                    {check.filename ?? check.link}
                    {check.filesize ? ` (${formatSize(check.filesize)})` : ""}
                    {check.provider ? (
                      <span className="text-muted-foreground"> via {check.provider.name}</span>
                    ) : null}
                    {check.error ? (
                      <span className="text-destructive"> - {check.error}</span>
                    ) : null}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <DialogFooter className="gap-2 sm:gap-0">
          <Button
            type="button"
            variant="outline"
            className="h-10 sm:h-9"
            disabled={!hasInput || busy}
            onClick={() => checkMutation.mutate()}
            data-testid="button-ddl-check"
          >
            {checkMutation.isPending && <Loader2 className="me-2 h-4 w-4 animate-spin" />}

            <InterfaceText source={"interface.check_links_87edb26e"} />
          </Button>
          <Button
            type="button"
            className="h-10 gap-2 sm:h-9"
            disabled={!hasInput || busy}
            onClick={() => sendMutation.mutate()}
            data-testid="button-ddl-send"
          >
            {sendMutation.isPending ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Link2 className="h-4 w-4" />
            )}

            <InterfaceText source={"interface.send_links_c7343016"} />
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
