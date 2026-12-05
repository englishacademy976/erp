"use client";

import { cn, focusRing } from "@eam/ui";
import { Download, EllipsisVertical, Share, X } from "lucide-react";
import { useEffect, useState, useSyncExternalStore } from "react";
import { Logo } from "./brand";

// The button that puts the site on a phone's home screen, where it opens like an app (app/manifest.ts holds its name and icons).

type InstallEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };

const subscribe = (change: () => void) => {
  const query = window.matchMedia("(display-mode: standalone)");
  query.addEventListener("change", change);
  window.addEventListener("storage", change);
  return () => {
    query.removeEventListener("change", change);
    window.removeEventListener("storage", change);
  };
};
const installed = () => window.matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone === true;
const apple = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
const android = () => /android/i.test(navigator.userAgent);
const DISMISSED = "eam-install-dismissed";
const dismissed = () => {
  try {
    return localStorage.getItem(DISMISSED) === "1";
  } catch {
    return false;
  }
};

/**
 * Puts the site on the phone's home screen. Chrome on Android asks in one press, when it offers to; otherwise, and on an iPhone, which
 * never asks, it is shown where the browser keeps it. Nothing shows once the site runs as the app, or on a computer. `dismissible`: a
 * banner that can be closed.
 */
export function InstallApp({ dismissible = false, className }: { dismissible?: boolean; className?: string }) {
  const [offer, setOffer] = useState<InstallEvent | null>(null);
  const [done, setDone] = useState(false);
  const app = useSyncExternalStore(subscribe, installed, () => true);
  const iphone = useSyncExternalStore(subscribe, apple, () => false);
  const phone = useSyncExternalStore(subscribe, android, () => false);
  const closed = useSyncExternalStore(
    subscribe,
    () => dismissible && dismissed(),
    () => true,
  );

  useEffect(() => {
    const keep = (event: Event) => {
      event.preventDefault(); // shown on our own button instead
      setOffer(event as InstallEvent);
    };
    const finished = () => setDone(true);
    window.addEventListener("beforeinstallprompt", keep);
    window.addEventListener("appinstalled", finished);
    return () => {
      window.removeEventListener("beforeinstallprompt", keep);
      window.removeEventListener("appinstalled", finished);
    };
  }, []);

  if (app || done || closed || !(iphone || phone)) return null;
  return (
    <section className={cn("relative flex items-start gap-4 rounded-[24px] bg-accent-soft p-4 pr-12", className)}>
      <span className="grid size-14 shrink-0 place-items-center rounded-[16px] bg-surface">
        <Logo className="size-11" />
      </span>
      <div className="min-w-0">
        <p className="text-[15px] font-semibold text-ink">Утсандаа апп болгож суулгаарай</p>
        {offer ? (
          <>
            <p className="mt-0.5 text-[13px] text-ink-muted">Нүүр дэлгэцээсээ апп шиг нэг дараад нээгдэнэ.</p>
            <button
              type="button"
              onClick={async () => {
                await offer.prompt();
                if ((await offer.userChoice).outcome === "accepted") setDone(true);
                setOffer(null);
              }}
              className={cn("mt-3 inline-flex h-10 items-center gap-2 rounded-full bg-accent px-4 text-[14px] font-semibold text-white", focusRing)}
            >
              <Download className="size-4" aria-hidden />
              Суулгах
            </button>
          </>
        ) : phone ? (
          <p className="mt-0.5 text-[13px] leading-relaxed text-ink-muted">
            Chrome-ийн баруун дээд талын <EllipsisVertical className="inline size-4 align-[-3px] text-accent-ink" aria-label="Цэс" /> цэсийг дараад{" "}
            <b className="font-semibold text-ink">«Апп суулгах»</b> эсвэл <b className="font-semibold text-ink">«Add to Home screen»</b>-ийг сонгоно.
          </p>
        ) : (
          <p className="mt-0.5 text-[13px] leading-relaxed text-ink-muted">
            Safari-ийн доод талын <Share className="inline size-4 align-[-3px] text-accent-ink" aria-label="Хуваалцах" /> товчийг дараад{" "}
            <b className="font-semibold text-ink">«Add to Home Screen»</b> (Нүүр дэлгэцэнд нэмэх)-ийг сонгоно.
          </p>
        )}
      </div>
      {dismissible ? (
        <button
          type="button"
          aria-label="Хаах"
          onClick={() => {
            try {
              localStorage.setItem(DISMISSED, "1");
              window.dispatchEvent(new StorageEvent("storage"));
            } catch {
              setDone(true);
            }
          }}
          className={cn("absolute top-3 right-3 grid size-8 place-items-center rounded-full text-ink-muted hover:bg-surface", focusRing)}
        >
          <X className="size-4" aria-hidden />
        </button>
      ) : null}
    </section>
  );
}
