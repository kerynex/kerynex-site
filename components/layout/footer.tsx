import { useTranslations } from "next-intl";
import { Link } from "@/lib/navigation";
import { Wordmark } from "./wordmark";

export function Footer() {
  const t = useTranslations("footer");

  return (
    <footer className="border-t border-border/50">
      <div className="mx-auto max-w-7xl px-6 py-8">
        <div className="flex flex-col items-start justify-between gap-6 md:flex-row md:items-center">
          <div className="flex items-center gap-6">
            <Wordmark size={24} />
            <span className="hidden text-[13px] text-muted-foreground md:inline">{t("tagline")}</span>
          </div>

          <nav className="flex flex-wrap items-center justify-center gap-6 text-[13px]">
            <Link href="/docs/distribution" className="text-muted-foreground hover:text-foreground">
              {t("signing")}
            </Link>
            <Link href="/help" className="text-muted-foreground hover:text-foreground">
              {t("help")}
            </Link>
            <Link href="/delete-account" className="text-muted-foreground hover:text-foreground">
              {t("deletion")}
            </Link>
            <Link href="/docs/support" className="text-muted-foreground hover:text-foreground">
              {t("support")}
            </Link>
            <Link href="/docs/service" className="text-muted-foreground hover:text-foreground">
              {t("service")}
            </Link>
            <Link
              href="/docs"
              className="text-muted-foreground transition-colors duration-150 hover:text-foreground focus-visible:text-foreground focus-visible:outline-none"
            >
              {t("docs")}
            </Link>
            <Link
              href="/api"
              className="text-muted-foreground transition-colors duration-150 hover:text-foreground focus-visible:text-foreground focus-visible:outline-none"
            >
              {t("api")}
            </Link>
            <Link
              href="/download"
              className="text-muted-foreground transition-colors duration-150 hover:text-foreground focus-visible:text-foreground focus-visible:outline-none"
            >
              {t("download")}
            </Link>
          </nav>
        </div>

        <p className="mt-6 text-[11px] text-muted-foreground/60">{t("copyright")}</p>
      </div>
    </footer>
  );
}
