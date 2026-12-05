import { handleCspReport } from "@eam/server/error-routes";

export async function POST(request: Request) {
  return handleCspReport("elselt", request);
}
