import type { Metadata } from "next";
import { AppDownload } from "@/components/install-app";
import { PageHeader } from "@/components/page";

export const metadata: Metadata = { title: "Апп татах" };

/** The site on the phone's home screen: Android or iPhone, then one press or a few steps. */
export default function AppPage() {
  return (
    <>
      <PageHeader title="Апп татах" description="Утсаа сонгоод суулгаарай." back={{ href: "/me", label: "Профайл" }} />
      <AppDownload />
    </>
  );
}
