import { InterfaceText } from "@/components/InterfaceText";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ShieldAlert, ShieldCheck, Loader2 } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import {
  INTEGRITY_LABELS,
  integrityTone,
  type IntegrityFile,
  type IntegrityStatus,
} from "./integrity-status";

interface GameIntegrity {
  status: IntegrityStatus | null;
  needsRepair: boolean;
  unchecked: number;
  files: IntegrityFile[];
}

interface GameIntegrityNoticeProps {
  gameId: string;
  enabled: boolean;
}

/** Result of the last integrity check of a game's files, with the repair action. */
export function GameIntegrityNotice({ gameId, enabled }: Readonly<GameIntegrityNoticeProps>) {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const queryKey = [`/api/integrity/games/${gameId}`];
  const { data } = useQuery<GameIntegrity>({
    queryKey,
    queryFn: async () => (await apiRequest("GET", `/api/integrity/games/${gameId}`)).json(),
    enabled,
    staleTime: 60_000,
    refetchInterval: 5 * 60_000,
  });
  const repair = useMutation({
    mutationFn: async () => apiRequest("POST", `/api/integrity/games/${gameId}/repair`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey });
      queryClient.invalidateQueries({ queryKey: ["/api/games"] });
      toast({
        title: "Searching for a new copy",
        description: "The game is wanted again, so the next search will look for a clean release.",
      });
    },
    onError: (error: Error) =>
      toast({
        title: "Repair failed",
        description: error.message,
        variant: "destructive",
      }),
  });

  if (!data?.status) return null;
  const problems = data.files.filter((file) => file.status !== "ok");

  if (data.status === "ok") {
    return (
      <p className="mb-4 flex items-center gap-2 text-sm text-emerald-700 in-[.dark]:text-emerald-400">
        <ShieldCheck className="h-4 w-4" aria-hidden="true" />
        <InterfaceText source={"interface.all_75afe364"} /> {data.files.length}{" "}
        <InterfaceText source={"interface.checked_file_83705a94"} />
        {data.files.length === 1 ? "" : "s"}{" "}
        <InterfaceText source={"interface.passed_the_integrity_check_bc229cb9"} />
      </p>
    );
  }

  return (
    <Alert variant={data.needsRepair ? "destructive" : "default"} className="mb-4">
      <ShieldAlert className="h-4 w-4" aria-hidden="true" />
      <AlertTitle>
        <InterfaceText source={"interface.integrity_check_1bf0ed12"} />{" "}
        {INTEGRITY_LABELS[data.status]}
      </AlertTitle>
      <AlertDescription>
        <ul className="mt-1 space-y-1 text-xs">
          {problems.map((file) => (
            <li key={file.gameFileId}>
              <span className={`font-medium ${integrityTone(file.status)}`}>{file.fileName}</span>
              {file.detail ? `: ${file.detail}` : null}
            </li>
          ))}
        </ul>
        {data.needsRepair && (
          <Button
            size="sm"
            variant="outline"
            className="mt-3 gap-2"
            disabled={repair.isPending}
            onClick={() => repair.mutate()}
          >
            {repair.isPending && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}

            <InterfaceText source={"interface.search_for_a_new_copy_55957130"} />
          </Button>
        )}
      </AlertDescription>
    </Alert>
  );
}
