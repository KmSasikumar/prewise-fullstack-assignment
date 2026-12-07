import type { Role, User } from "./types";

/**
 * Demo users. The app has no login system (out of scope for the PRD);
 * the role switcher in the UI selects one of these two users and the
 * client identifies itself with the `x-user-role` header. The server
 * resolves the header back to a User and enforces permissions from it.
 */
export const USERS: Record<Role, User> = {
  creator: { id: "user-creator", name: "Creator User", role: "creator" },
  reviewer: { id: "user-reviewer", name: "Reviewer User", role: "reviewer" },
};

export const ROLE_LABELS: Record<Role, string> = {
  creator: "Creator",
  reviewer: "Reviewer",
};

export function isRole(value: string | null | undefined): value is Role {
  return value === "creator" || value === "reviewer";
}

/** Resolve the acting user from the request header. Returns null when the
 *  header is missing or holds an unknown role. */
export function userFromRoleHeader(
  headerValue: string | null,
): User | null {
  if (!isRole(headerValue)) return null;
  return USERS[headerValue];
}
