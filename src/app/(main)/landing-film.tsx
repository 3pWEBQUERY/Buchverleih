"use client";
import { useEffect, useRef, useState } from "react";

/**
 * Stummer Film über einem Standbild (Startseite). Das Standbild steht im HTML und zählt für den
 * ersten Eindruck; der Film wird erst im Browser angehängt, läuft nur im Sichtbereich und blendet
 * ein, sobald er wirklich spielt. Bei «weniger Bewegung» oder Datensparmodus bleibt es beim Bild.
 * Ohne `loop` läuft er einmal und bleibt auf dem letzten Bild stehen. Der Knopf hält an (WCAG 2.2.2).
 */
export function Film({ src, srcSmall, loop = false, labels }: { src: string; srcSmall?: string; loop?: boolean; labels: { pause: string; play: string } }) {
  const ref = useRef<HTMLVideoElement>(null);
  const held = useRef(false); // von Hand angehalten oder zu Ende gelaufen: nicht von selbst wieder starten
  const [shown, setShown] = useState(false);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    const v = ref.current;
    if (!v) return;
    const saveData = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
    if (saveData || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    v.src = srcSmall && window.matchMedia("(max-width: 767px) and (orientation: portrait)").matches ? srcSmall : src;
    const io = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) v.pause();
      else if (!held.current) v.play().catch(() => {});
    }, { threshold: 0.3 });
    io.observe(v);
    return () => io.disconnect();
  }, [src, srcSmall]);

  function toggle() {
    const v = ref.current;
    if (!v) return;
    if (v.paused) {
      held.current = false;
      if (v.ended) v.currentTime = 0;
      v.play().catch(() => {});
    } else {
      held.current = true;
      v.pause();
    }
  }

  return (
    <>
      <video ref={ref} className="lp-film" data-on={shown ? "" : undefined} muted playsInline loop={loop} preload="none" aria-hidden tabIndex={-1}
        disablePictureInPicture disableRemotePlayback
        onPlaying={() => { setShown(true); setPlaying(true); }}
        onPause={() => setPlaying(false)}
        onEnded={() => { held.current = true; setPlaying(false); }} />
      {shown && (
        <button type="button" className="lp-film-toggle" onClick={toggle} aria-label={playing ? labels.pause : labels.play}>
          <svg viewBox="0 0 24 24" width={18} height={18} fill="currentColor" aria-hidden>
            {playing ? <path d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z" /> : <path d="M8 5.2v13.6L19 12z" />}
          </svg>
        </button>
      )}
    </>
  );
}
