"use client";

import { useEffect, useRef, useState } from "react";
import "./sky-background.css";

const ROOT_CLASS = "sky-bg-on";

// Winter clips from Pexels (Pexels licence, free for commercial use), re-encoded to 720p without sound, 18 seconds,
// with the end cross-faded into the start so the loop has no jump (snow must keep falling downward, so no reversing).
//  - night: clip 5485148, snow falling on black (blended with "screen", so the black drops out and only the snow shows)
//  - day:   clip 6868563, soft snowfall in front of blurred snowy trees
// After the holidays, swap these four files to change the look.
const SKY = {
  dark: { video: "/videos/snow-night.mp4", poster: "/images/snow-night-poster.jpg" },
  light: { video: "/videos/snow-day.mp4", poster: "/images/snow-day-poster.jpg" },
} as const;

/**
 * A looping snowfall video behind the app: snow on the dark page in dark mode, a soft snowy scene in light mode.
 * Skipped (so nothing is downloaded) when the visitor prefers reduced motion or has Data Saver on.
 */
export function SkyBackground() {
  const [mode, setMode] = useState<"dark" | "light" | null>(null);

  useEffect(() => {
    const root = document.documentElement;
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => {
      const saveData = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData === true;
      if (reduceMotion.matches || saveData) return setMode(null);
      setMode(root.classList.contains("dark") ? "dark" : "light");
    };
    sync();
    // The theme toggle only flips the "dark" class on <html>, so watch for that.
    const observer = new MutationObserver(sync);
    observer.observe(root, { attributes: true, attributeFilter: ["class"] });
    reduceMotion.addEventListener("change", sync);
    return () => {
      observer.disconnect();
      reduceMotion.removeEventListener("change", sync);
    };
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle(ROOT_CLASS, mode !== null);
    return () => document.documentElement.classList.remove(ROOT_CLASS);
  }, [mode]);

  // iPadOS/iOS blocks autoplay in Low Power Mode (the video would stay on its poster). A tap counts as a user gesture,
  // so if the first play() is refused, retry on the next touch/click/key until it works.
  const videoRef = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const el = videoRef.current;
    if (!mode || !el) return;
    let cancelled = false;
    const events = ["pointerdown", "touchend", "click", "keydown"] as const;
    const detach = () => events.forEach((e) => document.removeEventListener(e, retry, true));
    function retry() {
      el!.play().then(detach, () => {});
    }
    el.play().catch(() => {
      if (!cancelled) events.forEach((e) => document.addEventListener(e, retry, true));
    });
    return () => {
      cancelled = true;
      detach();
    };
  }, [mode]);

  if (!mode) return null;
  const { video, poster } = SKY[mode];
  return (
    <div className="sky-bg" aria-hidden="true" data-testid="sky-bg" data-mode={mode}>
      {/* key: switching theme swaps the clip instead of reusing the old element */}
      <video ref={videoRef} key={mode} className="sky-bg-video" src={video} poster={poster} autoPlay muted loop playsInline preload="auto" tabIndex={-1} />
    </div>
  );
}
