import { z } from "zod";

/** Payload for creating a request (PRD user story 1). */
export const createRequestSchema = z.object({
  title: z
    .string({ error: "Title is required." })
    .trim()
    .min(1, "Title is required.")
    .max(200, "Title must be 200 characters or fewer."),
  description: z
    .string({ error: "Description is required." })
    .trim()
    .min(1, "Description is required.")
    .max(2000, "Description must be 2000 characters or fewer."),
});

export type CreateRequestInput = z.infer<typeof createRequestSchema>;

/** Payload for a status change. Only the target status is accepted —
 *  clients cannot set arbitrary fields through this endpoint. */
export const transitionRequestSchema = z.object({
  status: z.enum(["Submitted", "Approved", "Rejected", "Cancelled"], {
    error: "Status must be one of Submitted, Approved, Rejected, Cancelled.",
  }),
});

export type TransitionRequestInput = z.infer<typeof transitionRequestSchema>;

/** Flatten Zod issues into a field -> messages map for the error body
 *  and the UI. Works with Zod v4 (`issues`) and v3 (`issues`). */
export function flattenIssues(error: z.ZodError): Record<string, string[]> {
  const out: Record<string, string[]> = {};
  for (const issue of error.issues) {
    const key = issue.path.length > 0 ? String(issue.path[0]) : "_form";
    (out[key] ??= []).push(issue.message);
  }
  return out;
}
