import Image from "next/image";
import {
  ArrowRight,
  ArrowDown,
  GraduationCap,
  BookOpen,
  Archive,
  BriefcaseBusiness,
  Users,
  Database,
} from "lucide-react";
import { getTranslations } from "next-intl/server";
import { Brand, FileMark } from "@/components/brand";
import { Preferences } from "@/components/preferences";
import { Link } from "@/i18n/routing";
export default async function Home() {
  const t = await getTranslations();
  return (
    <div className="landing">
      <header>
        <Brand />
        <div className="tools">
          <Preferences />
          <Link href="/login" className="action">
            {t("login")}
          </Link>
        </div>
      </header>
      <main>
        <section className="hero">
          <div>
            <Image
              width={72}
              height={72}
              unoptimized
              src="/brand/logo.png"
              alt="NisaCloud"
              priority
            />
            <h1>
              {t("lead")} <em>{t("accent")}</em>
            </h1>
            <p>{t("intro")}</p>
            <div className="tools">
              <Link className="action solid" href="/login">
                {t("login")}
                <ArrowRight />
              </Link>
              <a className="action" href="#spaces">
                {t("explore")}
                <ArrowDown />
              </a>
            </div>
          </div>
          <figure>
            <div className="preview">
              <div>
                <Database />
                bucket-akademik
              </div>
              {[
                "Data_Mahasiswa",
                "Kartu_Rencana_Studi",
                "Nilai_Mahasiswa.pdf",
                "KRS.docx",
                "Data_Mahasiswa.xlsx",
              ].map((name, i) => (
                <div key={name}>
                  <FileMark name={name} folder={i < 2} />
                  {name}
                  <small>
                    {i < 2 ? "Folder" : name.split(".")[1].toUpperCase()}
                  </small>
                </div>
              ))}
            </div>
            <figcaption>{t("illustration")}</figcaption>
          </figure>
        </section>
        <section id="spaces">
          <h2>{t("spaces")}</h2>
          <div className="uses">
            {[GraduationCap, Users, BookOpen, BriefcaseBusiness, Archive].map(
              (Icon, i) => {
                const key = [
                  "akademik",
                  "dosen",
                  "materi",
                  "administrasi",
                  "arsip",
                ][i];
                return (
                  <div key={key}>
                    <Icon />
                    <strong>bucket-{key}</strong>
                    <p>{t(key)}</p>
                  </div>
                );
              },
            )}
          </div>
        </section>
        <section className="architecture">
          <h2>{t("architecture")}</h2>
          <p>{t("how")}</p>
        </section>
      </main>
      <footer>NisaCloud · {t("tagline")}</footer>
    </div>
  );
}
