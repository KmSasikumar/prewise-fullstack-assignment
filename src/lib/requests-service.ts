import { randomUUID } from "node:crypto";
import { getRequest, listRequests, saveRequest } from "./store";
import {
  transitionErrorMessage,
  validateTransition,
  type TransitionTarget,
} from "./transitions";
import type { RequestItem, RequestStatus, User } from "./types";
import type { CreateRequestInput } from "./validation";
import {
  forbidden,
  invalidTransition,
  notFound,
  unauthorized,
} from "./errors";

/**
 * Business logic for requests. Route handlers are thin: they parse and
 * validate the HTTP layer, then call these functions. Nothing here knows
 * about HTTP — it can be unit-tested or reused without Next.js.
 *
 * Role enforcement lives here (not in the UI): the UI hides buttons it
 * should not show, but the server re-checks every action.
 */

export function getAllRequests(status?: RequestStatus): RequestItem[] {
  const all = listRequests();
  return status ? all.filter((r) => r.status === status) : all;
}

export function getRequestById(id: string): RequestItem {
  const request = getRequest(id);
  if (!request) throw notFound("Request");
  return request;
}

/** Create a draft request. Only the Creator role may create. */
export function createRequest(
  input: CreateRequestInput,
  actor: User | null,
): RequestItem {
  if (!actor) throw unauthorized();
  if (actor.role !== "creator") {
    throw forbidden("Only a Creator can create requests.");
  }
  const now = new Date().toISOString();
  const request: RequestItem = {
    id: randomUUID(),
    title: input.title,
    description: input.description,
    status: "Draft",
    createdBy: actor.id,
    createdAt: now,
    updatedAt: now,
  };
  return saveRequest(request);
}

/** Move a request to a new status, enforcing role + transition rules
 *  through the single centralized validator. */
export function transitionRequest(
  id: string,
  to: TransitionTarget,
  actor: User | null,
): RequestItem {
  if (!actor) throw unauthorized();
  const request = getRequestById(id);
  const check = validateTransition(request.status, to, actor.role);
  if (!check.ok) {
    if (check.reason === "wrong-role") {
      throw forbidden(
        transitionErrorMessage(request.status, to, check, actor.role),
      );
    }
    throw invalidTransition(
      transitionErrorMessage(request.status, to, check, actor.role),
    );
  }
  const updated: RequestItem = {
    ...request,
    status: to,
    updatedAt: new Date().toISOString(),
  };
  return saveRequest(updated);
}
