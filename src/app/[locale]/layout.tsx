import Image from "next/image";
import { GeistSans } from "geist/font/sans";
import { NextIntlClientProvider, hasLocale } from "next-intl";
import { getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { routing } from "@/i18n/routing";
import { Preferences } from "@/components/preferences";
import { ThemeProvider } from "next-themes";
import "../globals.css";
export const metadata = {
  title: "NisaCloud",
  icons: { icon: "/brand/logo.png" },
};
export default async function Layout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  const t = await getTranslations();
  return (
    <html
      lang={locale}
      className={GeistSans.className}
      suppressHydrationWarning
    >
      <body>
        <NextIntlClientProvider>
          <ThemeProvider
            attribute="class"
            defaultTheme="system"
            enableSystem
            disableTransitionOnChange
          >
            <header>
              <div className="brand">
                <Image
                  src="/brand/logo.png"
                  unoptimized
                  alt=""
                  width={32}
                  height={32}
                />
                NisaCloud
              </div>
              <Preferences />
            </header>
            <main>{children}</main>
            <footer>{t("tagline")}</footer>
          </ThemeProvider>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
