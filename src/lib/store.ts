import type { RequestItem } from "./types";

/**
 * In-memory storage (PRD permits this; no database is required and the
 * app must run locally with no extra infrastructure).
 *
 * A module-level Map is the store. Data lives for the lifetime of the
 * server process and resets on restart — documented in the README.
 * All access goes through these functions so the store can be swapped
 * for a real database later without touching the service layer.
 */
const requests = new Map<string, RequestItem>();

export function listRequests(): RequestItem[] {
  return [...requests.values()].sort((a, b) =>
    a.createdAt.localeCompare(b.createdAt),
  );
}

export function getRequest(id: string): RequestItem | undefined {
  return requests.get(id);
}

export function saveRequest(request: RequestItem): RequestItem {
  requests.set(request.id, request);
  return request;
}

export function clearRequests(): void {
  requests.clear();
}
