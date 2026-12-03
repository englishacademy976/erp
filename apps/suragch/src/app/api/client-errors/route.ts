import { handleClientError } from "@eam/server/error-routes";

export async function POST(request: Request) {
  return handleClientError("portal", request);
}
