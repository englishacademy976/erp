import { handleCspReport } from "@eam/server/error-routes";

export async function POST(request: Request) {
  return handleCspReport("portal", request);
}
