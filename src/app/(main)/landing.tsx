import { Fragment, type CSSProperties } from "react";
import Link from "next/link";
import { sql } from "@/lib/db";
import { Spine } from "@/components/spine";
import { PlzExplorer } from "./plz-explorer";
import { Film } from "./landing-film";
import { IconArrowRight, IconCheck } from "@/components/icons";
import { CalendarView } from "@/components/calendar";
import { demoCalendar } from "@/lib/loans/calendar-demo";
import { addDays, todayCH } from "@/lib/dates";
import { getLocale } from "@/lib/i18n/server";
import { PUBLIC } from "@/lib/i18n/messages/public";
import type { Locale } from "@/lib/i18n/locale";

/**
 * Startseite abgemeldet (PRD 8.4) als Scroll-Seite: Bühne mit Film, die Idee in einem Satz,
 * der Ablauf als Bildfolge, die Nachbarschaft mit Postleitzahl-Suche, Vertrauen, Abschluss.
 * Zahlen und Buchtitel kommen aus der Datenbank, die Vorschauen sind echte Bausteine der App.
 * Fotos und Film sind Symbolbilder (public/landing, siehe README) – keine erfundenen Mitglieder,
 * keine Testimonials. Scroll-Effekte: globals.css, Abschnitt «Startseite».
 */

/** Medien liegen versioniert unter public/landing/v1 und werden lange zwischengespeichert (next.config.ts) */
const MEDIA = "/landing/v1";

// Zierband, solange die Region noch wenig Bestand hat (dekorativ, ohne Verfügbarkeitsangabe)
const CLASSICS: [string, string][] = [
  ["Homo faber", "Max Frisch"], ["Der Process", "Franz Kafka"], ["Effi Briest", "Theodor Fontane"], ["Die Physiker", "Friedrich Dürrenmatt"],
  ["Siddhartha", "Hermann Hesse"], ["Momo", "Michael Ende"], ["Der grüne Heinrich", "Gottfried Keller"], ["Heidi", "Johanna Spyri"],
  ["Schachnovelle", "Stefan Zweig"], ["Die Wand", "Marlen Haushofer"], ["Stiller", "Max Frisch"], ["Der Zauberberg", "Thomas Mann"],
  ["Middlemarch", "George Eliot"], ["Le Petit Prince", "Antoine de Saint-Exupéry"], ["Woyzeck", "Georg Büchner"], ["Buddenbrooks", "Thomas Mann"],
  ["Der Steppenwolf", "Hermann Hesse"], ["Wilhelm Tell", "Friedrich Schiller"], ["Frankenstein", "Mary Shelley"], ["Il Gattopardo", "Tomasi di Lampedusa"],
];

const WRAP = "w-full max-w-[1320px] mx-auto px-4 md:px-10";
/** Hochformat-Motive (Foto und Film) nur auf dem Handy im Hochformat – muss zu landing-film.tsx passen */
const NARROW = "(max-width: 767px) and (orientation: portrait)";

export async function Landing() {
  const today = todayCH();
  const loc = await getLocale();
  const m = PUBLIC[loc].landing;
  const [[stats], titles] = await Promise.all([
    sql<{ copies: number; members: number; places: number }[]>`
      select (select count(*)::int from copies c join users u on u.id = c.owner_id where c.removed_at is null and cardinality(c.offers) > 0 and c.visibility = 'all' and u.deleted_at is null) as copies,
             (select count(*)::int from users where onboarded_at is not null and deleted_at is null) as members,
             (select count(distinct municipality)::int from users where onboarded_at is not null and deleted_at is null) as places`,
    sql<{ title: string; author: string | null }[]>`
      select w.title, w.authors[1] as author from works w
       where exists (select 1 from editions e join copies c on c.edition_id = e.id where e.work_id = w.id and c.removed_at is null)
       order by w.created_at desc limit 30`,
  ]);
  const spines = titles.length >= 14 ? titles.map((t) => [t.title, t.author ?? ""] as [string, string]) : CLASSICS;
  const band = [...spines, ...spines, ...spines].slice(0, 64);
  const words = m.idea.split(" ");
  const film = { pause: m.filmPause, play: m.filmPlay };

  return (
    <div className="lp">
      <span className="lp-progress" aria-hidden />

      {/* ------------------------------------------------------------ Bühne */}
      <section className="lp-stage full-bleed surface-night">
        <Photo name="stage" widths={[1280, 1920, 2560]} w={2560} h={1440} sizes="(max-aspect-ratio: 16/9) 178vh, 100vw" className="lp-poster" eager
          narrow={{ name: "stage-hoch", widths: [720, 1080], sizes: "(max-aspect-ratio: 9/16) 57vh, 100vw" }} />
        <Film src={`${MEDIA}/stage-1080.mp4`} srcSmall={`${MEDIA}/stage-hoch.mp4`} labels={film} />
        <span className="lp-scrim" aria-hidden />
        <div className={`lp-stage-copy ${WRAP} pb-6 md:pb-9`}>
          <p className="lp-on-photo inline-flex items-center gap-2 h-8 px-3.5 rounded-sm border border-night-ink/30 text-meta font-medium">
            <span className="h-1.5 w-1.5 rounded-full bg-accent" /> {m.beta}
          </p>
          <h1 className="display text-hero mt-5 md:mt-7">{/* grösstes Textelement der Seite: steht sofort, ohne Eintritt */}
            {m.hero[0]}<em>{m.hero[1]}</em>
          </h1>
          <div className="mt-6 md:mt-9 grid gap-7 lg:grid-cols-[minmax(0,36rem)_auto] lg:items-end lg:justify-between">
            <p className="lp-on-photo text-lead leading-relaxed max-w-xl">{m.lead}</p>
            <div className="flex flex-col sm:flex-row gap-3">
              <Link href="/anmelden?next=/regal/neu" className="press h-14 px-8 rounded-sm bg-accent text-accent-ink font-semibold inline-flex items-center justify-center gap-2 hover:bg-accent-hover">
                {m.ctaStart} <IconArrowRight width={18} height={18} />
              </Link>
              <a href="#naehe" className="press h-14 px-7 rounded-sm border border-night-ink/45 font-semibold inline-flex items-center justify-center hover:border-night-ink hover:bg-night-ink/10">
                {m.heroNear}
              </a>
            </div>
          </div>
          <dl className="mt-9 md:mt-14 pt-5 pr-14 border-t border-night-ink/20 flex gap-8 md:gap-14">
            {([[stats.copies, m.stats.books], [stats.members, m.stats.members], ["0", m.stats.fee]] as const).map(([n, l]) => (
              <div key={l} className="flex flex-col-reverse">
                <dt className="lp-on-photo text-meta mt-1.5">{l}</dt>
                <dd className="font-title tracking-display text-title leading-none tnum">{n}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      {/* ------------------------------------------------------------- Idee */}
      <section className="lp-idea pt-20 md:pt-36">
        <h2 className="eyebrow">{m.ideaEyebrow}</h2>
        <p className="lp-statement display text-display mt-4 md:mt-6 max-w-[30ch]">
          {words.map((w, i) => (
            <Fragment key={i}>
              <span className="lp-word" style={{ "--w": (i / Math.max(1, words.length - 1)).toFixed(3) } as CSSProperties}>{w}</span>{" "}
            </Fragment>
          ))}
        </p>
      </section>

      {/* Regal aus Buchrücken: Titel aus der Region, wandert mit dem Bildlauf */}
      <div className="lp-band shelf-wall full-bleed mt-14 md:mt-24 pt-6" aria-hidden>
        <div className="lp-band-row h-[250px]">
          {band.map(([t, a], i) => <Spine key={i} title={t} author={a} height={240} />)}
        </div>
        <div className="shelf-plank" />
      </div>

      <ul className="grid md:grid-cols-3 gap-x-10 mt-12 md:mt-20">
        {m.ways.map(([t, d]) => (
          <li key={t} className="border-t border-line-strong pt-5 pb-8 md:pb-0">
            <h3 className="ui-title text-title">{t}</h3>
            <p className="text-ink-2 text-lead leading-relaxed mt-2 max-w-sm">{d}</p>
          </li>
        ))}
      </ul>

      {/* ----------------------------------------------------------- Ablauf */}
      <section className="pt-20 md:pt-36">
        <div className="lp-steps">
          <div className="lp-steps-head">
            <p className="eyebrow">{m.flowEyebrow}</p>
            <h2 className="display text-display mt-2 max-w-[18ch]">{m.flowTitle[0]}<em>{m.flowTitle[1]}</em>{m.flowTitle[2]}</h2>
            <p className="text-ink-2 text-lead leading-relaxed mt-5 max-w-lg">{m.flowLead}</p>
          </div>
          <span className="lp-rail" aria-hidden><span className="lp-rail-fill" /></span>
          {m.steps.map(([title, text], i) => (
            <Fragment key={title}>
              <article className="lp-step" style={{ "--n": i + 1 } as CSSProperties}>
                <p className="font-title tracking-title text-title-sm text-muted tnum" aria-hidden>0{i + 1}</p>
                <h3 className="display text-display mt-1">{title}</h3>
                <p className="text-ink-2 text-lead leading-relaxed mt-4 max-w-md">{text}</p>
                <div className="panel-quiet p-5 mt-7 max-w-sm">
                  {i === 0 && <MiniCalendar today={today} loc={loc} />}
                  {i === 1 && <MiniQr hint={m.orDigits} />}
                  {i === 2 && (
                    <div className="space-y-2">
                      <span className="chip !bg-paper"><span className="h-1.5 w-1.5 rounded-full bg-lent" /> {m.lentChip}</span>
                      <p className="font-serif text-title leading-none">{m.sampleDue}</p>
                      <p className="text-meta text-muted">{m.sampleLeft}</p>
                    </div>
                  )}
                  {i === 3 && (
                    <div className="flex items-center gap-3">
                      <span className="h-12 w-12 rounded-full bg-accent-soft text-accent-hover grid place-items-center"><IconCheck width={22} height={22} /></span>
                      <div className="leading-tight"><p className="font-semibold">{m.back}</p><p className="text-meta text-muted">{m.bothConfirmed}</p></div>
                    </div>
                  )}
                </div>
              </article>
              <figure className="lp-shot lp-parallax" style={{ "--n": i + 1 } as CSSProperties}>
                <Photo name={`schritt-${i + 1}`} widths={[720, 1200]} w={1200} h={1500} sizes="(min-width: 1024px) 42vw, 100vw" />
                <figcaption aria-hidden><span className="tnum opacity-70">0{i + 1}</span> {title}</figcaption>
              </figure>
            </Fragment>
          ))}
        </div>
      </section>

      {/* ----------------------------------------------------- Nachbarschaft */}
      <section className="lp-near full-bleed surface-night mt-20 md:mt-36">
        <div className="lp-near-pin">
          <Photo name="nachbarschaft" widths={[1280, 1920, 2560]} w={2560} h={1440} sizes="(max-aspect-ratio: 16/9) 178vh, 100vw" className="lp-poster" />
          <Film src={`${MEDIA}/nachbarschaft-1080.mp4`} srcSmall={`${MEDIA}/nachbarschaft-720.mp4`} labels={film} />
        </div>
        <div id="naehe" className="lp-near-sheet">
          <div className={`${WRAP} pt-12 pb-14 md:pt-20 md:pb-24`}>
            <div className="lp-near-copy grid gap-6 lg:grid-cols-12 lg:gap-10 lg:items-end">
              <div className="lg:col-span-8">
                <p className="eyebrow !text-night-muted">{m.nearEyebrow}</p>
                <h2 className="display text-hero mt-3 md:mt-4">{m.nearTitle[0]}<em>{m.nearTitle[1]}</em></h2>
              </div>
              <p className="text-lead leading-relaxed text-night-muted lg:col-span-4 lg:pb-3 max-w-md">{m.nearText}</p>
            </div>
            <div className="mt-10 md:mt-14 pt-10 md:pt-12 border-t border-night-line">
              <PlzExplorer />
            </div>
          </div>
        </div>
      </section>

      {/* -------------------------------------------------- Vertrauen (Bento) */}
      <section className="pt-20 md:pt-36">
        <p className="eyebrow">{m.trustEyebrow}</p>
        <h2 className="display text-display mt-2 max-w-[20ch]">{m.trustTitle[0]}<em>{m.trustTitle[1]}</em></h2>
        <div className="mt-10 md:mt-14 grid gap-4 md:grid-cols-6">
          <article className="reveal surface-night rounded-md p-7 md:p-9 md:col-span-4 flex flex-col">
            <p className="eyebrow !text-night-muted">{m.calEyebrow}</p>
            <h3 className="text-title font-title tracking-title mt-2 max-w-md">{m.calTitle}</h3>
            <p className="text-night-muted mt-3 max-w-md">{m.calText}</p>
            <div className="mt-auto pt-8">
              {/* Derselbe Verleihkalender wie in der App, mit Beispieldaten */}
              <div className="rounded-md bg-paper text-ink p-4 md:p-5" aria-label={m.calAria}>
                <CalendarView cal={demoCalendar(today, loc)} fit />
              </div>
            </div>
          </article>
          <article className="reveal rounded-md p-7 md:p-9 md:col-span-2 bg-accent text-accent-ink flex flex-col justify-between gap-10">
            <p className="eyebrow !text-accent-ink">{m.moneyEyebrow}</p>
            <div>
              <p className="font-title tracking-display text-hero leading-none tnum">0.–</p>
              <p className="mt-3 text-lead font-medium">{m.moneyText}</p>
            </div>
          </article>
          <article className="reveal panel-quiet rounded-md p-7 md:p-9 md:col-span-3">
            <p className="eyebrow">{m.levelsEyebrow}</p>
            <h3 className="text-title font-title tracking-title leading-tight mt-2">{m.levelsTitle}</h3>
            <div className="mt-7 space-y-3">
              {m.levels.map(([l, d], i) => [l, [2, 5, 10][i], d] as const).map(([l, n, d], i) => (
                <div key={l} className="grid grid-cols-[88px_1fr_auto] items-center gap-3">
                  <span className="font-semibold">{l}</span>
                  <span className="h-3 rounded-full bg-paper-3 overflow-hidden"><span className="block h-full rounded-full bg-accent" style={{ width: `${(n / 10) * 100}%`, opacity: 0.55 + i * 0.22 }} /></span>
                  <span className="text-meta text-muted tnum w-36 text-right hidden sm:block">{n} {m.atOnce} · {d}</span>
                </div>
              ))}
            </div>
            <p className="text-meta text-muted mt-5">{m.levelsNote}</p>
          </article>
          <article className="reveal panel rounded-md p-7 md:p-9 md:col-span-3 flex flex-col">
            <p className="eyebrow">{m.escEyebrow}</p>
            <h3 className="text-title font-title tracking-title leading-tight mt-2">{m.escTitle}</h3>
            <p className="text-ink-2 mt-3 max-w-md">{m.escText}</p>
            <ol className="mt-auto pt-7 grid grid-cols-2 gap-px">
              {m.esc.map(([d, t], i) => (
                <li key={d} className="bg-paper-2 p-4 first:rounded-tl-lg nth-2:rounded-tr-lg nth-3:rounded-bl-lg last:rounded-br-lg">
                  <span className={`block font-title tracking-title text-title leading-none tnum ${i === 3 ? "text-late" : ""}`}>{d}</span>
                  <span className="block text-meta text-ink-2 mt-2 leading-snug">{t}</span>
                </li>
              ))}
            </ol>
          </article>
          <article className="reveal panel rounded-md overflow-clip md:col-span-6 grid md:grid-cols-2">
            <div className="lp-parallax relative overflow-clip aspect-[3/2] md:aspect-auto md:min-h-[380px] bg-paper-3">
              <Photo name="kreise" widths={[800, 1400]} w={1400} h={933} sizes="(min-width: 768px) 50vw, 100vw" className="absolute inset-x-0 top-0 block w-full h-full object-cover" />
            </div>
            <div className="p-7 md:p-10 flex flex-col">
              <p className="eyebrow">{m.circlesEyebrow}</p>
              <h3 className="text-title font-title tracking-title leading-tight mt-2">{m.circlesTitle}</h3>
              <p className="text-ink-2 mt-3 max-w-md">{m.circlesText}</p>
              <div className="mt-auto pt-8">
                <Link href="/anmelden?next=/kreise/neu" className="inline-flex items-center gap-2 font-semibold link-grow">{m.newCircle} <IconArrowRight width={18} height={18} /></Link>
              </div>
            </div>
          </article>
        </div>
        <p className="text-caption text-muted mt-5">{m.imageNote}</p>
      </section>

      {/* ------------------------------------------------------- Abschluss */}
      <section className="full-bleed surface-night overflow-clip mt-20 md:mt-36">
        <div className={`${WRAP} pt-16 md:pt-28 grid lg:grid-cols-[1fr_auto] gap-8 lg:items-end`}>
          <h2 className="display text-hero max-w-[13ch]">{m.ctaTitle[0]}<em>{m.ctaTitle[1]}</em></h2>
          <div className="flex flex-col sm:flex-row gap-3">
            <Link href="/anmelden?next=/regal/neu" className="press h-14 px-8 rounded-sm bg-accent text-accent-ink font-semibold inline-flex items-center justify-center gap-2 hover:bg-accent-hover">
              {m.ctaStart} <IconArrowRight width={18} height={18} />
            </Link>
            <Link href="/hilfe" className="press h-14 px-7 rounded-sm border border-night-ink/45 font-semibold inline-flex items-center justify-center hover:border-night-ink hover:bg-night-ink/10">
              {m.ctaHow}
            </Link>
          </div>
        </div>
        {/* Regal mit einer Lücke: das eigene Buch (Akzent = nächster Schritt) setzt sich hinein */}
        <div className="lp-shelf mt-24 md:mt-32" aria-hidden>
          {band.slice(0, 30).map(([t, a], i) => <Spine key={`l${i}`} title={t} author={a} height={220} />)}
          <span className="lp-own spine spine-cloth"><span><span className="spine-title">{m.yourBook}</span></span></span>
          {band.slice(30, 60).map(([t, a], i) => <Spine key={`r${i}`} title={t} author={a} height={220} />)}
        </div>
        <div className="shelf-plank" aria-hidden />
      </section>
    </div>
  );
}

/**
 * Foto in zwei Formaten (AVIF, JPEG) und mehreren Breiten. Die Bilder sind Stimmung, der Inhalt steht
 * im Text daneben – deshalb ohne Alternativtext. `narrow` liefert ein Hochformat für schmale Bildschirme.
 */
function Photo({ name, widths, w, h, sizes, className, eager, narrow }: {
  name: string; widths: number[]; w: number; h: number; sizes: string; className?: string; eager?: boolean;
  narrow?: { name: string; widths: number[]; sizes: string };
}) {
  const set = (n: string, ws: number[], ext: string) => ws.map((x) => `${MEDIA}/${n}-${x}.${ext} ${x}w`).join(", ");
  return (
    <picture>
      {narrow && <source media={NARROW} type="image/avif" srcSet={set(narrow.name, narrow.widths, "avif")} sizes={narrow.sizes} />}
      {narrow && <source media={NARROW} srcSet={set(narrow.name, narrow.widths, "jpg")} sizes={narrow.sizes} />}
      <source type="image/avif" srcSet={set(name, widths, "avif")} sizes={sizes} />
      <img src={`${MEDIA}/${name}-${widths[0]}.jpg`} srcSet={set(name, widths, "jpg")} sizes={sizes} width={w} height={h} alt="" className={className}
        loading={eager ? "eager" : "lazy"} fetchPriority={eager ? "high" : undefined} decoding="async" />
    </picture>
  );
}

/** Vorschau im Schritt «Anfragen»: derselbe Kalender wie in der App, mit gewähltem Zeitraum */
function MiniCalendar({ today, loc }: { today: string; loc: Locale }) {
  return (
    <div aria-hidden className="rounded-md bg-paper p-3">
      <CalendarView cal={demoCalendar(today, loc)} compact fit showLegend={false} selection={{ start: addDays(today, 66), end: addDays(today, 80), ok: true }} />
    </div>
  );
}

function MiniQr({ hint }: { hint: string }) {
  const cells = "1110111010110100101111010011101101001011100101101011110010111011";
  return (
    <div className="flex items-center gap-4" aria-hidden>
      <div className="grid grid-cols-8 gap-[2px] p-2 bg-white rounded-sm w-[86px]">
        {cells.split("").map((c, i) => <span key={i} className={`aspect-square ${c === "1" ? "bg-black" : ""}`} />)}
      </div>
      <div><p className="font-sans font-semibold text-title-sm tracking-caps tnum">420 350</p><p className="text-caption text-muted">{hint}</p></div>
    </div>
  );
}
