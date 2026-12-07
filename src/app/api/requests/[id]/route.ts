import { NextResponse, type NextRequest } from "next/server";
import { errorResponse, validationError } from "@/lib/errors";
import {
  getRequestById,
  transitionRequest,
} from "@/lib/requests-service";
import { userFromRoleHeader } from "@/lib/users";
import {
  flattenIssues,
  transitionRequestSchema,
} from "@/lib/validation";

interface RouteContext {
  params: Promise<{ id: string }>;
}

/** GET /api/requests/:id — fetch one request. */
export async function GET(_request: NextRequest, context: RouteContext) {
  try {
    const { id } = await context.params;
    return NextResponse.json({ request: getRequestById(id) });
  } catch (err) {
    return errorResponse(err);
  }
}

/** PATCH /api/requests/:id — move a request to a new status.
 *  Body: { "status": "Submitted" | "Approved" | "Rejected" | "Cancelled" }.
 *  Role and transition rules are enforced in the service layer. */
export async function PATCH(request: NextRequest, context: RouteContext) {
  try {
    const { id } = await context.params;
    const actor = userFromRoleHeader(request.headers.get("x-user-role"));
    const body: unknown = await request.json().catch(() => undefined);
    const parsed = transitionRequestSchema.safeParse(body);
    if (!parsed.success) {
      throw validationError(flattenIssues(parsed.error));
    }
    const updated = transitionRequest(id, parsed.data.status, actor);
    return NextResponse.json({ request: updated });
  } catch (err) {
    return errorResponse(err);
  }
}
