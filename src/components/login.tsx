"use client";
import { useState } from "react";
import { useTranslations, useLocale } from "next-intl";
import {
  ArrowRight,
  Eye,
  EyeOff,
  LoaderCircle,
  Mail,
  LockKeyhole,
} from "lucide-react";
import { Button } from "./ui/button";
export function AuthForm({ logout = false }: { logout?: boolean }) {
  const t = useTranslations(),
    locale = useLocale();
  const [visible, setVisible] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [field, setField] = useState("");
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const form = event.currentTarget;
    setField("");
    setError("");
    for (const name of ["email", "password"]) {
      const input = form.elements.namedItem(name);
      if (input instanceof HTMLInputElement && !input.validity.valid) {
        setField(name);
        setError(name === "email" ? "badEmail" : "required");
        input.focus();
        return;
      }
    }
    setBusy(true);
    try {
      const response = await fetch(
        "/api/v1/auth/" + (logout ? "logout" : "login"),
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(Object.fromEntries(new FormData(form))),
        },
      );
      if (response.ok || (logout && response.status === 401)) {
        window.location.replace(
          "/" + locale + (logout ? "/login" : "/overview"),
        );
        return;
      }
      setError(
        response.status === 429
          ? "limit"
          : response.status === 401 || response.status === 400
            ? "invalid"
            : "failed",
      );
    } catch {
      setError("failed");
    }
    setBusy(false);
  }
  return (
    <form method="post" onSubmit={submit} noValidate>
      {!logout && (
        <>
          <label htmlFor="email">{t("email")}</label>
          <div className="field">
            <Mail size={17} />
            <input
              type="email"
              id="email"
              name="email"
              autoComplete="username"
              required
              maxLength={254}
              aria-invalid={field === "email"}
              aria-describedby={field === "email" ? "notice" : undefined}
            />
          </div>
          <label htmlFor="password">{t("password")}</label>
          <div className="field">
            <LockKeyhole size={17} />
            <input
              id="password"
              type={visible ? "text" : "password"}
              name="password"
              autoComplete="current-password"
              maxLength={1024}
              required
              aria-invalid={field === "password"}
              aria-describedby={field === "password" ? "notice" : undefined}
            />
            <button
              type="button"
              aria-label={t(visible ? "hide" : "show")}
              onClick={() => setVisible(!visible)}
            >
              {visible ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
          </div>
        </>
      )}
      {error && (
        <p role="alert" id="notice">
          {t(error)}
        </p>
      )}
      <Button
        type="submit"
        disabled={busy}
        className="submit"
        variant={logout ? "outline" : "default"}
      >
        {busy && <LoaderCircle size={17} className="animate-spin" />}
        {t(logout ? "logout" : busy ? "pending" : "login")}
        {!busy && !logout && <ArrowRight size={17} />}
      </Button>
    </form>
  );
}
