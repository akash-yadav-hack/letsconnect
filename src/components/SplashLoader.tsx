"use client";

import { useEffect, useState } from "react";

export function SplashLoader() {
  const [visible, setVisible] = useState(false);
  const [fading, setFading] = useState(false);

  useEffect(() => {
    try {
      if (sessionStorage.getItem("baatcheet_splash_seen")) {
        return;
      }
      setVisible(true);
    } catch {
      return;
    }

    const fallback = setTimeout(() => {
      handleSplashDone();
    }, 3200);

    return () => clearTimeout(fallback);
  }, []);

  function handleSplashDone() {
    setFading(true);
    try {
      sessionStorage.setItem("baatcheet_splash_seen", "1");
    } catch {
      // ignore storage errors
    }
    setTimeout(() => {
      setVisible(false);
    }, 500);
  }

  if (!visible) return null;

  return (
    <div
      className={`fixed inset-0 z-50 flex items-center justify-center bg-[#0D0E12] transition-opacity duration-500 ${
        fading ? "opacity-0 pointer-events-none" : "opacity-100"
      }`}
    >
      <div className="relative w-full max-w-[460px] overflow-hidden rounded-2xl">
        <video
          src="/videos/baatcheet-intro.mp4"
          autoPlay
          muted
          playsInline
          preload="auto"
          onLoadedMetadata={(e) => {
            e.currentTarget.playbackRate = 1.75;
          }}
          onEnded={handleSplashDone}
          className="w-full h-auto object-contain"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute bottom-0 right-0 h-14 w-16 bg-[#0D0E12]"
        />
      </div>
    </div>
  );
}
