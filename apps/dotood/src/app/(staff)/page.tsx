import { redirect } from "next/navigation";
import { Suspense } from "react";
import { BodySkeleton } from "@/components/page-header";
import { homeFor, requireAccount } from "@/lib/auth";

/**
 * "/" has no screen of its own: everyone goes to their role's home (homeFor in @eam/core). The proxy usually does this
 * before the page runs, from the session token; this is the authoritative fallback, from the database.
 */
export default function Home() {
  return (
    <Suspense fallback={<BodySkeleton height={640} />}>
      <GoHome />
    </Suspense>
  );
}

async function GoHome(): Promise<never> {
  const user = await requireAccount({ allowPasswordChange: true });
  redirect(homeFor(user.role));
}
