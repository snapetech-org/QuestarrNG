import { Badge } from "@/components/ui/badge";
import { InterfaceText } from "@/components/InterfaceText";
import { useInterfaceLanguage } from "@/lib/interface-locale";
import { cn } from "@/lib/utils";
import type { GrabbedState, VersionMarker } from "@/lib/release-markers";

const GRABBED: Record<GrabbedState, { label: string; hint: string; className: string }> = {
  downloaded: {
    label: "interface.downloaded_36a229f0",
    hint: "interface.this_release_was_already_downloa_2417445b",
    className: "border-emerald-500/50 text-emerald-500",
  },
  downloading: {
    label: "interface.downloading_8d063a47",
    hint: "interface.this_release_is_being_downloaded_c627be01",
    className: "border-blue-500/50 text-blue-500",
  },
  grabbed: {
    label: "interface.grabbed_5a234b86",
    hint: "interface.this_release_was_already_sent_to_c7ab6119",
    className: "border-muted-foreground/40 text-muted-foreground",
  },
  aborted: {
    label: "interface.aborted_e9e04770",
    hint: "interface.this_release_was_grabbed_for_thi_1a7c1b32",
    className: "border-destructive/50 text-destructive",
  },
};

const VERSION: Record<VersionMarker, { label: string; hint: string; className: string }> = {
  newer: {
    label: "interface.newer_3555f04a",
    hint: "interface.its_version_is_newer_than_the_in_d5818544",
    className: "border-emerald-500/50 text-emerald-500",
  },
  maybe_newer: {
    label: "interface.maybe_newer_2b6891ee",
    hint: "interface.an_update_whose_version_can_t_be_d4c22e6d",
    className: "border-amber-500/50 text-amber-500",
  },
};

/** Whether a search result was grabbed already and how it compares to the installed version. */
export default function ReleaseStatusBadges({
  grabbed,
  version,
  className,
}: Readonly<{
  grabbed: GrabbedState | null;
  version: VersionMarker | null;
  className?: string;
}>) {
  const { t } = useInterfaceLanguage();
  if (!grabbed && !version) return null;
  return (
    <div className={cn("flex flex-wrap items-center gap-1", className)}>
      {grabbed && (
        <Badge
          variant="outline"
          title={t(GRABBED[grabbed].hint)}
          data-i18n-title={GRABBED[grabbed].hint}
          className={cn("h-5 px-1.5 text-[10px]", GRABBED[grabbed].className)}
        >
          <InterfaceText source={GRABBED[grabbed].label} />
        </Badge>
      )}
      {version && (
        <Badge
          variant="outline"
          title={t(VERSION[version].hint)}
          data-i18n-title={VERSION[version].hint}
          className={cn("h-5 px-1.5 text-[10px]", VERSION[version].className)}
        >
          <InterfaceText source={VERSION[version].label} />
        </Badge>
      )}
    </div>
  );
}
