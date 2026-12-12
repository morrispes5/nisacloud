import { getTranslations } from "next-intl/server";
export default async function Loading() {
  const t = await getTranslations();
  return (
    <main role="status" className="skeleton">
      {t("pending")}
    </main>
  );
}
