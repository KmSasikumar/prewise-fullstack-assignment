"use client";

import { useCallback, useEffect, useState } from "react";
import { allowedActions } from "@/lib/transitions";
import type { RequestItem, RequestStatus, Role } from "@/lib/types";
import { ROLE_LABELS } from "@/lib/users";

type TransitionTarget = "Submitted" | "Approved" | "Rejected" | "Cancelled";

const ACTION_LABELS: Record<TransitionTarget, string> = {
  Submitted: "Submit for review",
  Approved: "Approve",
  Rejected: "Reject",
  Cancelled: "Cancel",
};

const ACTION_STYLES: Record<TransitionTarget, string> = {
  Submitted: "btn",
  Approved: "btn approve",
  Rejected: "btn danger",
  Cancelled: "btn secondary",
};

const ROLE_DESCRIPTIONS: Record<Role, string> = {
  creator:
    "You can create requests, submit drafts for review, and cancel requests that are not approved.",
  reviewer:
    "You can approve or reject requests that have been submitted for review.",
};

interface FieldErrors {
  title?: string[];
  description?: string[];
  _form?: string[];
}

function errorMessage(details: unknown): string {
  if (details && typeof details === "object") {
    const parts: string[] = [];
    for (const [field, messages] of Object.entries(
      details as Record<string, unknown>,
    )) {
      if (Array.isArray(messages)) {
        parts.push(`${field}: ${messages.join(" ")}`);
      }
    }
    if (parts.length > 0) return parts.join(" ");
  }
  return "Something went wrong.";
}

export default function HomePage() {
  const [role, setRole] = useState<Role>("creator");
  const [requests, setRequests] = useState<RequestItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [banner, setBanner] = useState<{ kind: "error" | "info"; text: string } | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);

  const loadRequests = useCallback(async () => {
    try {
      const res = await fetch("/api/requests");
      const data = (await res.json()) as { requests?: RequestItem[] };
      setRequests(data.requests ?? []);
    } catch {
      setBanner({ kind: "error", text: "Could not load requests." });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadRequests();
  }, [loadRequests]);

  async function handleCreate(event: React.FormEvent) {
    event.preventDefault();
    setFieldErrors({});
    setBanner(null);
    setCreating(true);
    try {
      const res = await fetch("/api/requests", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-user-role": role,
        },
        body: JSON.stringify({ title, description }),
      });
      const data = (await res.json()) as {
        request?: RequestItem;
        error?: { message: string; details?: unknown };
      };
      if (!res.ok || !data.request) {
        if (res.status === 400 && data.error?.details) {
          setFieldErrors(data.error.details as FieldErrors);
        } else {
          setBanner({
            kind: "error",
            text: data.error?.message ?? "Could not create the request.",
          });
        }
        return;
      }
      setTitle("");
      setDescription("");
      setBanner({
        kind: "info",
        text: `Request “${data.request.title}” created as Draft.`,
      });
      await loadRequests();
    } catch {
      setBanner({ kind: "error", text: "Could not reach the server." });
    } finally {
      setCreating(false);
    }
  }

  async function handleTransition(id: string, target: TransitionTarget) {
    setBanner(null);
    setBusyId(id);
    try {
      const res = await fetch(`/api/requests/${id}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          "x-user-role": role,
        },
        body: JSON.stringify({ status: target }),
      });
      const data = (await res.json()) as {
        request?: RequestItem;
        error?: { message: string; details?: unknown };
      };
      if (!res.ok || !data.request) {
        setBanner({
          kind: "error",
          text:
            data.error?.message ??
            (data.error?.details
              ? errorMessage(data.error.details)
              : "Transition failed."),
        });
        return;
      }
      await loadRequests();
    } catch {
      setBanner({ kind: "error", text: "Could not reach the server." });
    } finally {
      setBusyId(null);
    }
  }

  return (
    <main>
      <h1>Request Workflow</h1>
      <p className="subtitle">
        Create requests and move them through Draft → Submitted → Approved /
        Rejected / Cancelled. Roles and transitions are enforced on the
        server; the buttons below only show what your current role may do.
      </p>

      <section className="card" aria-label="Role switcher">
        <div className="role-switcher">
          <span className="label">Acting as:</span>
          {(["creator", "reviewer"] as Role[]).map((r) => (
            <button
              key={r}
              type="button"
              className={`role-btn${role === r ? " active" : ""}`}
              onClick={() => {
                setRole(r);
                setBanner(null);
              }}
              aria-pressed={role === r}
            >
              {ROLE_LABELS[r]}
            </button>
          ))}
        </div>
        <p className="role-hint">{ROLE_DESCRIPTIONS[role]}</p>
      </section>

      {banner && (
        <div className={`alert ${banner.kind}`} role="alert">
          {banner.text}
        </div>
      )}

      <section className="card" aria-label="Create a request">
        <h2>Create a request</h2>
        {role !== "creator" && (
          <p className="role-hint">
            Only the Creator role can create requests. Switch roles above to
            create one.
          </p>
        )}
        <form onSubmit={handleCreate} noValidate>
          <label htmlFor="title">Title</label>
          <input
            id="title"
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className={fieldErrors.title ? "invalid" : undefined}
            disabled={role !== "creator" || creating}
            maxLength={200}
            placeholder="e.g. Laptop replacement for the design team"
          />
          {fieldErrors.title?.map((m) => (
            <p key={m} className="field-error">
              {m}
            </p>
          ))}

          <label htmlFor="description">Description</label>
          <textarea
            id="description"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className={fieldErrors.description ? "invalid" : undefined}
            disabled={role !== "creator" || creating}
            maxLength={2000}
            placeholder="Describe the request in detail…"
          />
          {fieldErrors.description?.map((m) => (
            <p key={m} className="field-error">
              {m}
            </p>
          ))}

          {fieldErrors._form?.map((m) => (
            <p key={m} className="field-error">
              {m}
            </p>
          ))}

          <button
            type="submit"
            className="btn"
            disabled={role !== "creator" || creating}
          >
            {creating ? "Creating…" : "Create draft request"}
          </button>
        </form>
      </section>

      <section className="card" aria-label="Requests">
        <h2>Requests ({requests.length})</h2>
        {loading ? (
          <p className="empty">Loading…</p>
        ) : requests.length === 0 ? (
          <p className="empty">
            No requests yet. Create your first draft above.
          </p>
        ) : (
          <ul className="request-list">
            {requests.map((request) => {
              const actions = allowedActions(
                request.status as RequestStatus,
                role,
              );
              return (
                <li key={request.id} className="request-item">
                  <header>
                    <h3>{request.title}</h3>
                    <span className={`badge ${request.status}`}>
                      {request.status}
                    </span>
                  </header>
                  <p>{request.description}</p>
                  <p className="meta">
                    Created by {request.createdBy} ·{" "}
                    {new Date(request.createdAt).toLocaleString()}
                  </p>
                  {actions.length > 0 ? (
                    <div className="actions">
                      {actions.map((target) => (
                        <button
                          key={target}
                          type="button"
                          className={ACTION_STYLES[target]}
                          disabled={busyId === request.id}
                          onClick={() => void handleTransition(request.id, target)}
                        >
                          {ACTION_LABELS[target]}
                        </button>
                      ))}
                    </div>
                  ) : (
                    <p className="meta">
                      No actions available for the {ROLE_LABELS[role]} role
                      while this request is {request.status}.
                    </p>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <footer>
        In-memory demo data — requests reset when the server restarts.
      </footer>
    </main>
  );
}
