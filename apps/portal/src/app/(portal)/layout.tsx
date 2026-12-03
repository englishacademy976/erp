import { Suspense } from "react";
import { BottomNav } from "@/components/bottom-nav";

/** The portal shell: a narrow phone-width column and the tab bar at the bottom (centred under the page on desktop). */
export default function PortalLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="min-h-dvh pb-24 md:pb-10">
      <main className="mx-auto max-w-xl px-4 pt-5">{children}</main>
      <Suspense fallback={null}>
        <BottomNav />
      </Suspense>
    </div>
  );
}
