import { NextResponse } from "next/server";
import type { ApiErrorBody } from "./types";

/** Error codes used across the API. */
export const ERROR_CODES = {
  VALIDATION_ERROR: "VALIDATION_ERROR",
  UNAUTHORIZED: "UNAUTHORIZED",
  FORBIDDEN: "FORBIDDEN",
  NOT_FOUND: "NOT_FOUND",
  INVALID_TRANSITION: "INVALID_TRANSITION",
} as const;

/** Lightweight typed error the service layer throws; route handlers
 *  translate it into a structured JSON response. */
export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details?: unknown;

  constructor(status: number, code: string, message: string, details?: unknown) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export function validationError(details: unknown): ApiError {
  return new ApiError(400, ERROR_CODES.VALIDATION_ERROR, "Validation failed.", details);
}

export function unauthorized(message = "Missing or invalid role. Send a valid `x-user-role` header (`creator` or `reviewer`)."): ApiError {
  return new ApiError(401, ERROR_CODES.UNAUTHORIZED, message);
}

export function forbidden(message: string): ApiError {
  return new ApiError(403, ERROR_CODES.FORBIDDEN, message);
}

export function notFound(what = "Request"): ApiError {
  return new ApiError(404, ERROR_CODES.NOT_FOUND, `${what} not found.`);
}

export function invalidTransition(message: string): ApiError {
  return new ApiError(400, ERROR_CODES.INVALID_TRANSITION, message);
}

/** Convert any thrown value into the structured error response.
 *  ApiError -> its status/code; anything else -> 500, no internals leaked. */
export function errorResponse(err: unknown): NextResponse<ApiErrorBody> {
  if (err instanceof ApiError) {
    return NextResponse.json(
      {
        error: {
          code: err.code,
          message: err.message,
          ...(err.details !== undefined ? { details: err.details } : {}),
        },
      },
      { status: err.status },
    );
  }
  console.error("Unexpected API error:", err);
  return NextResponse.json(
    {
      error: {
        code: "INTERNAL_ERROR",
        message: "An unexpected error occurred.",
      },
    },
    { status: 500 },
  );
}
