import type { AuthError, PostgrestError } from "@supabase/supabase-js";

export type AppErrorCode =
  | "UNAUTHORIZED"
  | "FORBIDDEN"
  | "NOT_FOUND"
  | "CONFLICT"
  | "VALIDATION"
  | "UNKNOWN";

export interface AppError {
  code: AppErrorCode;
  message: string;
  cause?: unknown;
}

const POSTGREST_CODE_MAP: Record<string, AppErrorCode> = {
  "42501": "FORBIDDEN",
  PGRST116: "NOT_FOUND",
  "23505": "CONFLICT",
  "23514": "VALIDATION",
};

function isPostgrestError(value: unknown): value is PostgrestError {
  if (!value || typeof value !== "object") return false;
  return "message" in value && "code" in value;
}

function isAuthError(value: unknown): value is AuthError {
  if (!value || typeof value !== "object") return false;
  return "message" in value && "status" in value;
}

const isProd =
  typeof import.meta !== "undefined" &&
  (import.meta.env?.PROD === true || import.meta.env?.MODE === "production");

function safeMessage(raw: string | undefined, fallback: string): string {
  if (!raw) return fallback;
  return isProd ? fallback : raw;
}

export function normalizeAppError(error: unknown, fallbackMessage = "Request failed"): AppError {
  if (!error) {
    return { code: "UNKNOWN", message: fallbackMessage };
  }

  if (isPostgrestError(error)) {
    return {
      code: POSTGREST_CODE_MAP[error.code] ?? "UNKNOWN",
      message: safeMessage(error.message, fallbackMessage),
      cause: error,
    };
  }

  if (isAuthError(error)) {
    const authCode: AppErrorCode =
      error.status === 401 ? "UNAUTHORIZED" :
      error.status === 403 ? "FORBIDDEN" :
      "UNKNOWN";

    return {
      code: authCode,
      message: safeMessage(error.message, fallbackMessage),
      cause: error,
    };
  }

  if (error instanceof Error) {
    return { code: "UNKNOWN", message: safeMessage(error.message, fallbackMessage), cause: error };
  }

  return { code: "UNKNOWN", message: fallbackMessage, cause: error };
}

