"use client";
import { useSyncExternalStore } from "react";
import { useLocale, useTranslations } from "next-intl";
import { usePathname, useRouter } from "@/i18n/routing";
import { useTheme } from "next-themes";
import { Monitor, Moon, Sun } from "lucide-react";
const subscribe = () => () => {};
export function Preferences() {
  const locale = useLocale(),
    t = useTranslations(),
    path = usePathname(),
    router = useRouter();
  const { theme, setTheme } = useTheme();
  const activeTheme = useSyncExternalStore(
    subscribe,
    () => theme,
    () => "system",
  );
  return (
    <div className="prefs">
      <div role="group" aria-label={t("language")}>
        {(["id", "en"] as const).map((lang) => (
          <button
            key={lang}
            lang={lang}
            aria-pressed={locale === lang}
            onClick={() => router.replace(path, { locale: lang })}
          >
            {lang.toUpperCase()}
          </button>
        ))}
      </div>
      <div role="group" aria-label={t("theme")}>
        {Object.entries({ light: Sun, dark: Moon, system: Monitor }).map(
          ([mode, Icon]) => (
            <button
              key={mode}
              title={t(mode)}
              aria-label={t(mode)}
              aria-pressed={activeTheme === mode}
              onClick={() => setTheme(mode)}
            >
              <Icon size={17} />
            </button>
          ),
        )}
      </div>
    </div>
  );
}
