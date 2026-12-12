import { Brand } from "@/components/brand";
import { Preferences } from "@/components/preferences";
import Image from "next/image";
import { getTranslations } from "next-intl/server";
import { AuthForm } from "@/components/login";
export default async function Login() {
  const t = await getTranslations();
  return (
    <>
      <header>
        <Brand />
        <Preferences />
      </header>
      <main className="login-page">
        <section className="panel">
          <Image
            src="/brand/logo.png"
            alt="NisaCloud"
            width={48}
            height={48}
            unoptimized
            priority
          />
          <h1>{t("heading")}</h1>
          <p>{t("subtitle")}</p>
          <AuthForm />
        </section>
      </main>
      <footer>{t("tagline")}</footer>
    </>
  );
}
