import type { RequestStatus, Role } from "./types";

/**
 * Centralized status-transition validation (PRD section 9 requires a
 * single function for this). Every state change in the system — API or
 * otherwise — must go through `validateTransition`. The UI also uses
 * `allowedActions` to decide which buttons to show, so the client and
 * the server can never disagree about what is permitted.
 *
 * Rules (PRD sections 5–6):
 * - Draft     -> Submitted : Creator only
 * - Submitted -> Approved  : Reviewer only
 * - Submitted -> Rejected  : Reviewer only
 * - *         -> Cancelled : Creator only, and only if not Approved.
 *   In practice that means Draft, Submitted and Rejected may be
 *   cancelled; Approved and Cancelled are terminal.
 * - Every other combination is an invalid transition.
 */

export type TransitionTarget = "Submitted" | "Approved" | "Rejected" | "Cancelled";

/**
 * Which role owns each target status. Checked FIRST, before the state
 * machine: a Creator asking for Approved/Rejected is a role error (403)
 * no matter what state the request is in, and a Reviewer asking for
 * Submitted/Cancelled is likewise a role error. Only when the actor
 * owns the target status do we ask whether the current state allows it.
 */
export const TARGET_ROLES: Record<TransitionTarget, Role> = {
  Submitted: "creator",
  Approved: "reviewer",
  Rejected: "reviewer",
  Cancelled: "creator",
};

export interface TransitionRule {
  from: RequestStatus;
  to: TransitionTarget;
  role: Role;
}

export const TRANSITION_RULES: TransitionRule[] = [
  { from: "Draft", to: "Submitted", role: "creator" },
  { from: "Submitted", to: "Approved", role: "reviewer" },
  { from: "Submitted", to: "Rejected", role: "reviewer" },
  { from: "Draft", to: "Cancelled", role: "creator" },
  { from: "Submitted", to: "Cancelled", role: "creator" },
  { from: "Rejected", to: "Cancelled", role: "creator" },
];

export type TransitionCheck =
  | { ok: true; rule: TransitionRule }
  | { ok: false; reason: "wrong-role" | "invalid-transition" };

/**
 * Single source of truth for whether `role` may move a request from
 * `from` to `to`.
 * 1. If the target status belongs to the other role -> wrong-role (403).
 * 2. Else if no rule covers the (from -> to) pair -> invalid-transition (400).
 * 3. Else allowed.
 */
export function validateTransition(
  from: RequestStatus,
  to: TransitionTarget,
  role: Role,
): TransitionCheck {
  if (TARGET_ROLES[to] !== role) return { ok: false, reason: "wrong-role" };
  const rule = TRANSITION_RULES.find((r) => r.from === from && r.to === to);
  if (!rule) return { ok: false, reason: "invalid-transition" };
  return { ok: true, rule };
}

/** Actions the given role may currently perform on a request in `status`.
 *  Used by the UI so buttons only appear for permitted actions. */
export function allowedActions(
  status: RequestStatus,
  role: Role,
): TransitionTarget[] {
  return TRANSITION_RULES.filter(
    (r) => r.from === status && r.role === role,
  ).map((r) => r.to);
}

/** Human-readable explanation for a failed transition, used in the
 *  structured API error body. */
export function transitionErrorMessage(
  from: RequestStatus,
  to: TransitionTarget,
  check: Extract<TransitionCheck, { ok: false }>,
  actingRole: Role,
): string {
  if (check.reason === "wrong-role") {
    const needed = TARGET_ROLES[to] === "reviewer" ? "Reviewer" : "Creator";
    const acting = actingRole === "reviewer" ? "Reviewer" : "Creator";
    return (
      `Only a ${needed} can move a request to ${to} ` +
      `(you are acting as ${acting}).`
    );
  }
  if (from === "Approved" && to === "Cancelled") {
    return "An Approved request cannot be cancelled.";
  }
  return `Cannot move a request from ${from} to ${to}.`;
}
