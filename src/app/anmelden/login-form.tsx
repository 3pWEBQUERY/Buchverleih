"use client";
import { useState } from "react";
import { safeNext } from "@/lib/safe-next";
import { useRouter } from "next/navigation";
import { startAuthentication } from "@simplewebauthn/browser";
import { api } from "@/lib/client";
import { Button, Field, Input, Notice, Segmented } from "@/components/ui";
import { IconArrowRight, IconCheck } from "@/components/icons";
import { useLocale } from "@/components/locale-provider";
import { PUBLIC } from "@/lib/i18n/messages/public";

/**
 * Anmelden oder Konto anlegen mit E-Mail und Passwort (funktioniert ohne Mail- und SMS-Versand).
 * Anmeldelink per E-Mail nur, wenn der Mailversand eingerichtet ist; Passkey immer.
 */
export function LoginForm({ next, mailEnabled }: { next: string | null; mailEnabled: boolean }) {
  const router = useRouter();
  const a = PUBLIC[useLocale()].auth;
  const [mode, setMode] = useState<"login" | "register">("login");
  const [useLink, setUseLink] = useState(false);
  const [password, setPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState<null | { devLink?: string }>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submitPassword(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const r = await api<{ created: boolean }>(mode === "register" ? "/auth/register" : "/auth/password", { body: { email, password } });
      const target = safeNext(next);
      router.replace(r.created ? `/willkommen${target ? `?next=${encodeURIComponent(target)}` : ""}` : target || "/");
      router.refresh();
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      setSent(await api<{ devLink?: string }>("/auth/email", { body: { email, next } }));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function passkey() {
    setError(null);
    try {
      const { options, challengeId } = await api<{ options: Parameters<typeof startAuthentication>[0]["optionsJSON"]; challengeId: string }>("/auth/passkey/options", { method: "POST" });
      const response = await startAuthentication({ optionsJSON: options });
      await api("/auth/passkey/verify", { body: { challengeId, response } });
      router.replace(safeNext(next) || "/");
      router.refresh();
    } catch (e) {
      const msg = (e as Error).message;
      if (!/abort|cancel|NotAllowed/i.test(msg)) setError(msg);
    }
  }

  if (sent) {
    return (
      <div className="rounded-md border border-line p-6 md:p-7 anim-rise" aria-live="polite">
        <span className="h-11 w-11 rounded-full bg-accent-soft text-accent-hover grid place-items-center anim-pop"><IconCheck width={20} height={20} /></span>
        <p className="text-title font-title tracking-title leading-tight mt-5">{a.checkMail}</p>
        <p className="text-ink-2 mt-3">{a.sent[0]}<strong className="font-medium text-ink break-all">{email}</strong>{a.sent[1]}</p>
        {sent.devLink && (
          <Notice tone="accent" className="mt-6 text-body-sm">
            {a.devLink[0]}<a className="underline underline-offset-4 font-semibold" href={sent.devLink}>{a.devLink[1]}</a>
          </Notice>
        )}
        <Button variant="quiet" className="mt-4 h-11 text-body-sm" onClick={() => setSent(null)}>{a.other}</Button>
      </div>
    );
  }

  return (
    <div className="anim-rise">
      {useLink && mailEnabled ? (
        <form onSubmit={submit} className="space-y-4">
          <Field label={a.email} error={error}>
            <Input type="email" required autoComplete="email webauthn" autoFocus value={email} onChange={(e) => { setEmail(e.target.value); setError(null); }} placeholder={a.emailPlaceholder} />
          </Field>
          <Button type="submit" variant="primary" size="lg" className="w-full" disabled={busy}>
            {busy ? a.sending : <>{a.send} <IconArrowRight width={18} height={18} /></>}
          </Button>
          <Button type="button" variant="quiet" className="w-full text-body-sm" onClick={() => { setUseLink(false); setError(null); }}>{a.passwordInstead}</Button>
        </form>
      ) : (
        <form onSubmit={submitPassword} className="space-y-4">
          <Segmented name={a.modes.aria} value={mode} onChange={(m) => { setMode(m); setError(null); }}
            options={[{ value: "login", label: a.modes.login }, { value: "register", label: a.modes.register }]} />
          <Field label={a.email}>
            <Input type="email" required autoComplete={mode === "login" ? "email webauthn" : "email"} autoFocus value={email}
              onChange={(e) => { setEmail(e.target.value); setError(null); }} placeholder={a.emailPlaceholder} />
          </Field>
          <Field label={mode === "register" ? a.passwordNew : a.password} hint={mode === "register" ? a.passwordHint : undefined} error={error}>
            <div className="relative">
              <Input type={showPw ? "text" : "password"} required minLength={mode === "register" ? 8 : 1} maxLength={200}
                autoComplete={mode === "register" ? "new-password" : "current-password"} value={password}
                onChange={(e) => { setPassword(e.target.value); setError(null); }} className="pr-24" />
              <button type="button" onClick={() => setShowPw((v) => !v)}
                className="absolute right-2 top-1/2 -translate-y-1/2 h-9 px-3 text-meta font-medium text-muted hover:text-ink rounded-sm">
                {showPw ? a.hide : a.show}
              </button>
            </div>
          </Field>
          <Button type="submit" variant="primary" size="lg" className="w-full" disabled={busy}>
            {busy ? a.busy : <>{mode === "register" ? a.submitRegister : a.submitLogin} <IconArrowRight width={18} height={18} /></>}
          </Button>
          {mailEnabled && (
            <Button type="button" variant="quiet" className="w-full text-body-sm" onClick={() => { setUseLink(true); setError(null); }}>{a.linkInstead}</Button>
          )}
        </form>
      )}
      <div className="auth-or flex items-center gap-4 my-7 text-meta text-muted">
        <span className="h-px flex-1 bg-line" /> {a.or} <span className="h-px flex-1 bg-line" />
      </div>
      <Button variant="secondary" size="lg" className="w-full" onClick={passkey}>
        <IconKey /> {a.passkey}
      </Button>
      <ul className="auth-chips mt-8 flex flex-wrap gap-2 text-meta text-ink-2">
        {a.chips.map((t) => (
          <li key={t} className="rounded-sm bg-paper-2 px-3 py-2 flex items-center gap-1.5 whitespace-nowrap"><IconCheck width={14} height={14} className="text-ok flex-none" />{t}</li>
        ))}
      </ul>
      <p className="auth-consent text-meta text-muted mt-5 leading-relaxed">{a.consent[0]}<a href="/nutzungsbedingungen" className="text-accent-hover hover:underline underline-offset-4">{a.consent[1]}</a>{a.consent[2]}<a href="/regeln" className="text-accent-hover hover:underline underline-offset-4">{a.consent[3]}</a>{a.consent[4]}</p>
    </div>
  );
}

function IconKey() {
  return (
    <svg viewBox="0 0 24 24" width={19} height={19} fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <circle cx="8" cy="15" r="4" /><path d="m11 12 8-8" /><path d="m16 7 2.5 2.5" /><path d="m14 9 2 2" />
    </svg>
  );
}
