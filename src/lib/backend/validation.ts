import { normalizeAppError } from "./errors";

export function assertMaxLength(
  value: string | null | undefined,
  maxLength: number,
  fieldLabel: string,
): void {
  if (value && value.length > maxLength) {
    throw normalizeAppError(
      { message: `${fieldLabel} exceeds maximum length of ${maxLength} characters` },
      "Validation error",
    );
  }
}
