"use client";

import { cn, focusRing } from "@eam/ui";
import { Check, ChevronRight, Download, EllipsisVertical, ExternalLink, Menu, Share, SquarePlus, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useState, useSyncExternalStore, type ReactNode } from "react";
import { Logo } from "./brand";

// Putting the site on a phone's home screen, where it opens like an app (app/manifest.ts holds its name and icons). Chrome on Android
// can do it in one press when it offers to; everywhere else the browser does it from its own menu, so the steps are shown for the
// browser at hand. Browsers inside other apps (Facebook, Messenger, Instagram...) cannot do it at all: they hand over to a real one.

type InstallEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };
export type Phone = "android" | "iphone";
type Browser = "chrome" | "samsung" | "firefox" | "safari" | "inapp" | "other";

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
const phoneOf = (): Phone | "" => {
  const ua = navigator.userAgent;
  if (/iphone|ipad|ipod/i.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)) return "iphone";
  return /android/i.test(ua) ? "android" : "";
};
const browserOf = (): Browser => {
  const ua = navigator.userAgent;
  if (/FBAN|FBAV|FB_IAB|Instagram|Messenger|MicroMessenger|Line\/|TikTok|musical_ly|Snapchat|KAKAOTALK|Zalo|Twitter/i.test(ua)) return "inapp";
  if (/SamsungBrowser/i.test(ua)) return "samsung";
  if (/Firefox|FxiOS/i.test(ua)) return "firefox";
  if (/EdgA|EdgiOS|OPR|OPT\/|Opera|YaBrowser/i.test(ua)) return "other";
  if (/CriOS|Chrome/i.test(ua)) return "chrome";
  return /Safari/i.test(ua) ? "safari" : "other";
};
const DISMISSED = "eam-install-dismissed";
const dismissed = () => {
  try {
    return localStorage.getItem(DISMISSED) === "1";
  } catch {
    return false;
  }
};

/** Whether the site already runs as the app, which phone and browser this is, and Chrome's offer to install, while it lasts. */
function useInstall() {
  const [offer, setOffer] = useState<InstallEvent | null>(null);
  const [done, setDone] = useState(false);
  const app = useSyncExternalStore(subscribe, installed, () => false);
  const phone = useSyncExternalStore(subscribe, phoneOf, () => "" as const);
  const browser = useSyncExternalStore(subscribe, browserOf, () => "other" as const);
  useEffect(() => {
    const keep = (event: Event) => {
      event.preventDefault(); // offered on our own button instead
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
  const install = async () => {
    if (!offer) return;
    await offer.prompt();
    if ((await offer.userChoice).outcome === "accepted") setDone(true);
    setOffer(null);
  };
  return { installed: app || done, phone, browser, offer, install };
}

/** The page behind "Апп татах": choose the phone, then one press or a few steps for the browser at hand. */
export function AppDownload() {
  const { installed, phone, browser, offer, install } = useInstall();
  const [chosen, setChosen] = useState<Phone | null>(null);
  const shown = chosen ?? (phone || "android");
  const here = phone === shown; // the steps are for this very phone, so its browser decides them

  if (installed) {
    return (
      <Panel>
        <span className="grid size-14 place-items-center rounded-full bg-accent-mid text-accent-ink">
          <Check className="size-7" aria-hidden />
        </span>
        <p className="mt-4 text-[18px] font-semibold text-ink">Апп суулгагдсан байна</p>
        <p className="mt-1 text-[15px] text-ink-muted">Утасныхаа нүүр дэлгэц дээрх EAM дүрсээр нээгээрэй.</p>
      </Panel>
    );
  }
  return (
    <div className="flex flex-col gap-4 lg:max-w-2xl">
      <div role="radiogroup" aria-label="Утасны төрөл" className="grid grid-cols-2 gap-3">
        {(["android", "iphone"] as const).map((p) => (
          <button
            key={p}
            type="button"
            role="radio"
            aria-checked={shown === p}
            onClick={() => setChosen(p)}
            className={cn(
              "flex h-[72px] cursor-pointer items-center justify-center gap-3 rounded-[22px] border-2 text-[17px] font-semibold transition-colors",
              focusRing,
              shown === p ? "border-accent bg-accent-soft text-accent-ink" : "border-line bg-card text-ink hover:border-line-strong",
            )}
          >
            {p === "android" ? <AndroidMark /> : <AppleMark />}
            {p === "android" ? "Android" : "iPhone"}
          </button>
        ))}
      </div>

      <Panel>
        <span className="grid size-20 place-items-center rounded-[22px] bg-surface shadow-[0_6px_20px_-8px_rgb(17_50_40/0.25)]">
          <Logo className="size-16" />
        </span>
        <p className="mt-3 text-[18px] font-semibold text-ink">EAM</p>
        <p className="text-[14px] text-ink-muted">Нүүр дэлгэцээсээ апп шиг нэг дараад нээгдэнэ. Апп дэлгүүр хэрэггүй.</p>
        {shown === "android" && here && offer && browser !== "inapp" ? (
          <button
            type="button"
            onClick={install}
            className={cn(
              "mt-6 inline-flex h-14 w-full items-center justify-center gap-2.5 rounded-full bg-accent text-[17px] font-semibold text-white",
              focusRing,
            )}
          >
            <Download className="size-5" aria-hidden />
            Татаж суулгах
          </button>
        ) : (
          <Steps phone={shown} browser={here ? browser : shown === "iphone" ? "safari" : "chrome"} />
        )}
      </Panel>
      {!here && phone ? <p className="px-1 text-[13px] text-ink-muted">Энэ заавар {shown === "iphone" ? "iPhone" : "Android"} утсанд зориулагдсан.</p> : null}
      {!phone ? <p className="px-1 text-[13px] text-ink-muted">Утаснаасаа энэ хуудсыг нээгээд суулгана уу.</p> : null}
    </div>
  );
}

function Steps({ phone, browser }: { phone: Phone; browser: Browser }) {
  if (browser === "inapp") return <ElsewhereFirst phone={phone} />;
  const icon = (Icon: typeof Share, label: string) => <Icon className="mx-0.5 inline size-[18px] align-[-4px] text-accent-ink" aria-label={label} />;
  const steps: ReactNode[] =
    phone === "iphone"
      ? [
          browser === "chrome" ? (
            <>Хаягийн мөрний баруун талын {icon(Share, "Хуваалцах")} товчийг дарна.</>
          ) : browser === "safari" ? (
            <>Safari-ийн доод талын {icon(Share, "Хуваалцах")} товчийг дарна.</>
          ) : (
            <>Хөтчийн {icon(Share, "Хуваалцах")} товчийг дарна. Олдохгүй бол энэ хуудсыг Safari-аар нээнэ.</>
          ),
          <>
            Доош гүйлгээд {icon(SquarePlus, "")} <b className="font-semibold text-ink">«Add to Home Screen»</b>-ийг сонгоно.
          </>,
          <>
            Баруун дээд талын <b className="font-semibold text-ink">«Add»</b>-ийг дарна.
          </>,
        ]
      : browser === "samsung"
        ? [
            <>Доод талын {icon(Menu, "Цэс")} цэсийг дарна.</>,
            <>
              <b className="font-semibold text-ink">«Add page to»</b> (Хуудас нэмэх), дараа нь <b className="font-semibold text-ink">«Home screen»</b>-ийг
              сонгоно.
            </>,
            <>
              <b className="font-semibold text-ink">«Add»</b>-ийг дарна.
            </>,
          ]
        : [
            <>Баруун дээд талын {icon(EllipsisVertical, "Цэс")} цэсийг дарна.</>,
            <>
              <b className="font-semibold text-ink">«Install app»</b> (Апп суулгах) эсвэл <b className="font-semibold text-ink">«Add to Home screen»</b>-ийг
              сонгоно.
            </>,
            <>
              <b className="font-semibold text-ink">«Install»</b>-ийг дарна.
            </>,
          ];
  return (
    <ol className="mt-6 flex w-full flex-col gap-3 text-left">
      {steps.map((step, i) => (
        <li key={i} className="flex items-start gap-3.5 rounded-[18px] bg-surface p-4 text-[15px] leading-relaxed text-ink">
          <span className="grid size-7 shrink-0 place-items-center rounded-full bg-accent text-[14px] font-semibold text-white">{i + 1}</span>
          <span className="min-w-0 pt-0.5">{step}</span>
        </li>
      ))}
    </ol>
  );
}

/** Inside Facebook, Messenger or Instagram nothing can be installed: the page goes to Chrome or Safari first. */
function ElsewhereFirst({ phone }: { phone: Phone }) {
  const host = useSyncExternalStore(
    () => () => {},
    () => location.host,
    () => "",
  );
  const address = host && `${host}/me/app`;
  const open = phone === "android" ? `intent://${address}#Intent;scheme=https;package=com.android.chrome;end` : `x-safari-https://${address}`;
  return (
    <div className="mt-6 flex w-full flex-col gap-3 text-left">
      <p className="rounded-[18px] bg-warning-soft p-4 text-[15px] leading-relaxed text-ink">
        Та Facebook, Messenger зэрэг апп дотроос нээсэн байна. Эндээс суулгах боломжгүй тул эхлээд {phone === "android" ? "Chrome" : "Safari"}-аар нээнэ үү.
      </p>
      {address ? (
        <a
          href={open}
          className={cn("inline-flex h-14 items-center justify-center gap-2.5 rounded-full bg-accent text-[17px] font-semibold text-white", focusRing)}
        >
          <ExternalLink className="size-5" aria-hidden />
          {phone === "android" ? "Chrome-оор нээх" : "Safari-д нээх"}
        </a>
      ) : null}
      <p className="text-[14px] leading-relaxed text-ink-muted">
        Товч ажиллахгүй бол баруун дээд талын <b className="font-semibold text-ink">⋯</b> цэснээс{" "}
        <b className="font-semibold text-ink">{phone === "android" ? "«Open in browser»" : "«Open in Safari»"}</b>-ийг сонгоод энэ хуудсыг дахин нээгээрэй.
      </p>
    </div>
  );
}

const Panel = ({ children }: { children: ReactNode }) => (
  <section className="flex flex-col items-center rounded-[28px] bg-card p-6 text-center sm:p-8">{children}</section>
);

const AndroidMark = () => (
  <svg aria-hidden viewBox="0 0 24 24" className="size-7 fill-[#34a853]">
    <path
      d={
        "M17.6 9.48 19.44 6.3a.38.38 0 0 0-.66-.38l-1.86 3.22A11.5 11.5 0 0 0 12 8.1c-1.77 0-3.43.38-4.92 1.04" +
        "L5.22 5.92a.38.38 0 0 0-.66.38L6.4 9.48A10.8 10.8 0 0 0 1 18h22a10.8 10.8 0 0 0-5.4-8.52ZM7 15.25" +
        "a1.25 1.25 0 1 1 0-2.5 1.25 1.25 0 0 1 0 2.5Zm10 0a1.25 1.25 0 1 1 0-2.5 1.25 1.25 0 0 1 0 2.5Z"
      }
    />
  </svg>
);

const AppleMark = () => (
  <svg aria-hidden viewBox="0 0 24 24" className="size-7 fill-ink">
    <path
      d={
        "M16.37 12.6c-.02-2.2 1.8-3.26 1.88-3.31a4.05 4.05 0 0 0-3.18-1.72" +
        "c-1.35-.14-2.64.8-3.33.8-.68 0-1.74-.78-2.86-.76a4.24 4.24 0 0 0-3.58 2.17" +
        "c-1.53 2.65-.39 6.57 1.1 8.72.73 1.05 1.6 2.23 2.73 2.19 1.1-.05 1.51-.71 2.84-.71s1.7.71 2.86.69" +
        "c1.18-.02 1.93-1.07 2.65-2.12a9.4 9.4 0 0 0 1.2-2.47 3.83 3.83 0 0 1-2.31-3.48ZM14.2 6.13" +
        "A3.83 3.83 0 0 0 15.1 3.4a3.9 3.9 0 0 0-2.52 1.3 3.64 3.64 0 0 0-.92 2.64 3.22 3.22 0 0 0 2.55-1.21Z"
      }
    />
  </svg>
);

/** On a phone's home page: a short invitation to the steps, until it is closed or the site runs as the app. */
export function InstallApp({ className }: { className?: string }) {
  const { installed, phone, browser, offer, install } = useInstall();
  const closed = useSyncExternalStore(subscribe, dismissed, () => true);
  if (installed || closed || !phone) return null;
  return (
    <section className={cn("relative flex items-center gap-4 rounded-[24px] bg-accent-soft p-4 pr-12", className)}>
      <span className="grid size-14 shrink-0 place-items-center rounded-[16px] bg-surface">
        <Logo className="size-11" />
      </span>
      <div className="min-w-0">
        <p className="text-[15px] font-semibold text-ink">Утсандаа апп болгож суулгаарай</p>
        {phone === "android" && offer && browser !== "inapp" ? (
          <button type="button" onClick={install} className={cn("mt-1 rounded text-[14px] font-semibold text-accent-ink", focusRing)}>
            Татаж суулгах
          </button>
        ) : (
          <Link href="/me/app" className={cn("mt-1 inline-flex items-center gap-0.5 rounded text-[14px] font-semibold text-accent-ink", focusRing)}>
            Хэрхэн суулгах вэ
            <ChevronRight className="size-4" aria-hidden />
          </Link>
        )}
      </div>
      <button
        type="button"
        aria-label="Хаах"
        onClick={() => {
          try {
            localStorage.setItem(DISMISSED, "1");
            window.dispatchEvent(new StorageEvent("storage"));
          } catch {
            // Storage is blocked: it shows again next time.
          }
        }}
        className={cn("absolute top-3 right-3 grid size-8 place-items-center rounded-full text-ink-muted hover:bg-surface", focusRing)}
      >
        <X className="size-4" aria-hidden />
      </button>
    </section>
  );
}
