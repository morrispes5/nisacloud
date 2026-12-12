import { redirect } from "next/navigation";
import { getTranslations, getLocale } from "next-intl/server";
import { AuthForm } from "@/components/login";
import { currentProfile } from "@/server/auth";
export default async function Overview() {
  const [user, t, locale] = await Promise.all([
    currentProfile(),
    getTranslations(),
    getLocale(),
  ]);
  if (!user) redirect("/" + locale + "/login");
  return (
    <section className="panel">
      <p>{t("workspace")}</p>
      <h1>{t("welcome", { name: user.displayName })}</h1>
      <p>{t(user.role)}</p>
      <AuthForm logout />
    </section>
  );
}
