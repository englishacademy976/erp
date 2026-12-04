import "server-only";
import type { CurrentUser } from "@eam/server/auth";
import { redirect } from "next/navigation";

const DEMO = "http://localhost:4002"; // `npm run demo`

/**
 * On a developer's computer one account can open the invented academy of `npm run demo` in place of the real one, as the demo's own
 * person of the same role: DEMO_ACCOUNT holds its id (.env.local). The two databases never mix. While the demo is not running, or
 * without the variable, the account opens the real pages.
 */
export async function openDemo(user: CurrentUser) {
  if (!process.env.DEMO_ACCOUNT || user.id !== process.env.DEMO_ACCOUNT) return;
  const entrance = `${DEMO}/enter/${user.role}`;
  // Ready only when it lets this role in: while it starts it answers with a page to wait on.
  const ready = await fetch(entrance, { redirect: "manual", signal: AbortSignal.timeout(2000) }).then(
    (response) => response.status === 302,
    () => false,
  );
  if (ready) redirect(entrance);
}
