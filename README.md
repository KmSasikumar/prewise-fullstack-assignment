# Request Workflow — Prewise Digital Take-Home Assignment

A small full-stack web app that manages requests through a controlled
status workflow with role-based permissions and backend-enforced
transitions.

**Stack:** Next.js (App Router) + TypeScript + API routes + Zod validation.
In-memory storage — no database or extra infrastructure needed.

**Author:** K. Sasikumar Yadav — B.Tech CSE graduate, July 2026,
Vellore Institute of Technology.

## Workflow

```
Draft → Submitted → Approved / Rejected
  ↘ Cancelled (from Draft, Submitted or Rejected — never from Approved)
```

| Transition | Who |
|---|---|
| Draft → Submitted | Creator only |
| Submitted → Approved | Reviewer only |
| Submitted → Rejected | Reviewer only |
| Draft / Submitted / Rejected → Cancelled | Creator only |

Every other transition is rejected by the server with a structured
error. Approved and Cancelled are terminal states.

## Setup

Requires Node.js 18+ (developed and verified on Node 24).

```bash
npm install
npm run dev        # http://localhost:3000
```

Other commands:

```bash
npm run build      # production build
npm start          # serve the production build
npm run test:api   # API smoke test (needs the dev server running)
```

## How to use

1. Pick a role with the **Acting as** switcher (Creator / Reviewer).
   There is no login system — the switcher is the demo's way of
   choosing who you are; the server enforces the permissions.
2. As **Creator**, fill in the create form (title + description) and
   submit. The request starts as **Draft**. Validation errors appear
   under the fields.
3. As **Creator**, submit a draft for review, or cancel it.
4. As **Reviewer**, approve or reject requests that are **Submitted**.
5. Only the buttons your current role may use on a request in its
   current state are shown. The server re-checks every action, so the
   UI can never be used to bypass a rule.

## API

The client identifies itself with the `x-user-role` header
(`creator` or `reviewer`). Missing or unknown roles get `401`.

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/requests` | List all requests. Optional `?status=` filter. |
| `POST` | `/api/requests` | Create a request (Creator only). Body: `{ "title", "description" }`. Returns `201`. |
| `GET` | `/api/requests/:id` | Fetch one request. |
| `PATCH` | `/api/requests/:id` | Change status. Body: `{ "status": "Submitted" \| "Approved" \| "Rejected" \| "Cancelled" }`. |

Errors are structured and use proper HTTP status codes:

```json
{ "error": { "code": "INVALID_TRANSITION", "message": "An Approved request cannot be cancelled." } }
```

| Status | Meaning |
|---|---|
| `400` | Validation failed (bad/missing fields, invalid status value) or invalid transition |
| `401` | Missing or invalid `x-user-role` header |
| `403` | The role may not perform this action |
| `404` | Request not found |

## Project structure

```
src/
  app/
    layout.tsx                  # root layout + metadata
    page.tsx                    # client UI: role switcher, form, list
    globals.css                 # styling
    api/requests/route.ts       # GET list / POST create (thin handlers)
    api/requests/[id]/route.ts  # GET one / PATCH transition (thin handlers)
  lib/
    types.ts                    # Request, Role, Status, User types
    users.ts                    # demo users + role-header resolution
    store.ts                    # in-memory store (swap for a DB later)
    transitions.ts              # THE state machine: rules + validateTransition
    validation.ts               # Zod schemas for request payloads
    requests-service.ts         # business logic (no HTTP knowledge)
    errors.ts                   # ApiError + structured error responses
scripts/
  api-smoke-test.sh             # curl-based API test (happy paths + rejections)
```

Separation of concerns: route handlers only parse HTTP and translate
errors; all rules live in `lib/transitions.ts` (one centralized
validation function) and `lib/requests-service.ts`; the store is
isolated in `lib/store.ts`.

## Assumptions and design decisions

- **No authentication.** The PRD defines roles but no login. The
  role switcher selects one of two fixed demo users and the client
  sends `x-user-role`; the server enforces every permission from it.
  In production this header would be replaced by a session/JWT.
- **In-memory storage (PRD-permitted).** Data lives for the lifetime
  of the server process and resets on restart. The store is isolated
  behind `listRequests` / `getRequest` / `saveRequest`, so swapping in
  a database touches one file.
- **No seed data.** The list starts empty so automated checks see a
  clean state; the create → submit → review flow is one minute long.
- **Cancel from Rejected is allowed.** The PRD says a request "can
  move to Cancelled only if not Approved". Taken literally, that
  permits cancelling from Draft, Submitted and Rejected; Approved and
  Cancelled are terminal. This is the interpretation implemented.
- **Creating is Creator-only.** User Story 1 frames creation as a
  Creator action, so `POST /api/requests` as Reviewer returns `403`.
- **Check order on PATCH:** request must exist (`404`) → role must be
  allowed for the target status (`403`) → transition must be valid
  (`400`). So a Creator attempting Draft → Approved gets `403`
  (wrong role), while a Reviewer attempting the same gets `400`
  (invalid transition).
- **Extra fields:** `createdAt` / `updatedAt` are stored alongside
  the PRD's `id, title, description, status, createdBy` for
  auditability. `createdBy` holds the creator's user id
  (`user-creator`).
- **The PRD document itself** (`Full_Stack_Assignment_PRD.docx`) is
  not committed — see `.gitignore`.
