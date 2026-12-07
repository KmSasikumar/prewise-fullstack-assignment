import { NextResponse, type NextRequest } from "next/server";
import { errorResponse, validationError } from "@/lib/errors";
import {
  createRequest,
  getAllRequests,
} from "@/lib/requests-service";
import { STATUSES } from "@/lib/types";
import { userFromRoleHeader } from "@/lib/users";
import {
  createRequestSchema,
  flattenIssues,
} from "@/lib/validation";

/** GET /api/requests — list all requests, optionally filtered by ?status=. */
export async function GET(request: NextRequest) {
  try {
    const statusParam = request.nextUrl.searchParams.get("status");
    const status =
      statusParam && (STATUSES as readonly string[]).includes(statusParam)
        ? (statusParam as (typeof STATUSES)[number])
        : undefined;
    return NextResponse.json({ requests: getAllRequests(status) });
  } catch (err) {
    return errorResponse(err);
  }
}

/** POST /api/requests — create a draft request (Creator only). */
export async function POST(request: NextRequest) {
  try {
    const actor = userFromRoleHeader(request.headers.get("x-user-role"));
    const body: unknown = await request.json().catch(() => undefined);
    const parsed = createRequestSchema.safeParse(body);
    if (!parsed.success) {
      throw validationError(flattenIssues(parsed.error));
    }
    const created = createRequest(parsed.data, actor);
    return NextResponse.json({ request: created }, { status: 201 });
  } catch (err) {
    return errorResponse(err);
  }
}
