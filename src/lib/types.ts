/**
 * Core domain types for the Prewise request workflow.
 * Mirrors PRD section 4 (Entities) plus createdAt/updatedAt for auditability.
 */

export const ROLES = ["creator", "reviewer"] as const;
export type Role = (typeof ROLES)[number];

export const STATUSES = [
  "Draft",
  "Submitted",
  "Approved",
  "Rejected",
  "Cancelled",
] as const;
export type RequestStatus = (typeof STATUSES)[number];

/** A user in this demo system. There is no auth; the UI role switcher
 *  picks one of these two fixed users and the client sends its role
 *  in the `x-user-role` header. The server never trusts the client
 *  beyond that header — every transition re-checks role + state. */
export interface User {
  id: string;
  name: string;
  role: Role;
}

export interface RequestItem {
  id: string;
  title: string;
  description: string;
  status: RequestStatus;
  /** id of the user who created the request */
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

/** Structured error body returned by every API failure. */
export interface ApiErrorBody {
  error: {
    code: string;
    message: string;
    details?: unknown;
  };
}
