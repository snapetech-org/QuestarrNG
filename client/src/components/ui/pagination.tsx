import * as React from "react";
import { ChevronLeft, ChevronRight, MoreHorizontal } from "lucide-react";

import { cn } from "@/lib/utils";
import { ButtonProps, buttonVariants } from "@/components/ui/button";
import { useInterfaceLanguage } from "@/lib/interface-locale";
import { InterfaceText } from "@/components/InterfaceText";

const Pagination = ({ className, ...props }: React.ComponentProps<"nav">) => {
  const { t, languageFor, directionFor } = useInterfaceLanguage();
  return (
    <nav
      role="navigation"
      aria-label={t("interface.pagination_79fe6ce9")}
      data-i18n-aria-label={t("interface.pagination_79fe6ce9")}
      lang={languageFor("interface.pagination_79fe6ce9")}
      dir={directionFor("interface.pagination_79fe6ce9")}
      className={cn("mx-auto flex w-full justify-center", className)}
      {...props}
    />
  );
};
Pagination.displayName = "Pagination";

const PaginationContent = React.forwardRef<HTMLUListElement, React.ComponentProps<"ul">>(
  ({ className, ...props }, ref) => (
    <ul ref={ref} className={cn("flex flex-row items-center gap-1", className)} {...props} />
  )
);
PaginationContent.displayName = "PaginationContent";

const PaginationItem = React.forwardRef<HTMLLIElement, React.ComponentProps<"li">>(
  ({ className, ...props }, ref) => <li ref={ref} className={cn("", className)} {...props} />
);
PaginationItem.displayName = "PaginationItem";

type PaginationLinkProps = {
  isActive?: boolean;
} & Pick<ButtonProps, "size"> &
  React.ComponentProps<"a">;

const PaginationLink = ({ className, isActive, size = "icon", ...props }: PaginationLinkProps) => (
  <a
    aria-current={isActive ? "page" : undefined}
    className={cn(
      buttonVariants({
        variant: isActive ? "outline" : "ghost",
        size,
      }),
      className
    )}
    {...props}
  />
);
PaginationLink.displayName = "PaginationLink";

const PaginationPrevious = ({
  className,
  ...props
}: React.ComponentProps<typeof PaginationLink>) => {
  const { t, languageFor, directionFor } = useInterfaceLanguage();
  return (
    <PaginationLink
      aria-label={t("interface.previous_page_b3aa23a3")}
      data-i18n-aria-label={t("interface.previous_page_b3aa23a3")}
      lang={languageFor("interface.previous_page_b3aa23a3")}
      dir={directionFor("interface.previous_page_b3aa23a3")}
      size="default"
      className={cn("gap-1 ps-2.5", className)}
      {...props}
    >
      <ChevronLeft className="h-4 w-4 rtl:rotate-180" />
      <span
        lang={languageFor("interface.previous_ead1fb48")}
        dir={directionFor("interface.previous_ead1fb48")}
      >
        {t("interface.previous_ead1fb48")}
      </span>
    </PaginationLink>
  );
};
PaginationPrevious.displayName = "PaginationPrevious";

const PaginationNext = ({ className, ...props }: React.ComponentProps<typeof PaginationLink>) => {
  const { t, languageFor, directionFor } = useInterfaceLanguage();
  return (
    <PaginationLink
      aria-label={t("interface.next_page_6f88c1e3")}
      data-i18n-aria-label={t("interface.next_page_6f88c1e3")}
      lang={languageFor("interface.next_page_6f88c1e3")}
      dir={directionFor("interface.next_page_6f88c1e3")}
      size="default"
      className={cn("gap-1 pe-2.5", className)}
      {...props}
    >
      <span
        lang={languageFor("interface.next_dce2da08")}
        dir={directionFor("interface.next_dce2da08")}
      >
        {t("interface.next_dce2da08")}
      </span>
      <ChevronRight className="h-4 w-4 rtl:rotate-180" />
    </PaginationLink>
  );
};
PaginationNext.displayName = "PaginationNext";

const PaginationEllipsis = ({ className, ...props }: React.ComponentProps<"span">) => (
  <span
    aria-hidden
    className={cn("flex h-9 w-9 items-center justify-center", className)}
    {...props}
  >
    <MoreHorizontal className="h-4 w-4" />
    <span className="sr-only">
      <InterfaceText source={"interface.more_pages_3067a408"} />
    </span>
  </span>
);
PaginationEllipsis.displayName = "PaginationEllipsis";

export {
  Pagination,
  PaginationContent,
  PaginationEllipsis,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
};
