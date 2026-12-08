// Pure, testable rules for DayDay sign-in. No I/O here.

export const INTERNAL_EMAIL_DOMAIN = "dayday.internal";
export const MAX_FAILED_LOGINS = 5;
export const LOCKOUT_MINUTES = 15;
export const MIN_PASSWORD_LENGTH = 10;

const USERNAME_RE = /^[a-z0-9._-]{3,32}$/;

export function normalizeUsername(raw: string): string {
  return raw.trim().toLowerCase();
}

export function isValidUsername(raw: string): boolean {
  return USERNAME_RE.test(normalizeUsername(raw));
}

/** Staff accounts sign in with a username only; auth needs an address, so we derive a private one. */
export function internalEmailFor(username: string): string {
  return `${normalizeUsername(username)}@${INTERNAL_EMAIL_DOMAIN}`;
}

export function isValidPassword(pw: string): boolean {
  return typeof pw === "string" && pw.length >= MIN_PASSWORD_LENGTH && pw.length <= 128;
}

/** Only classify provider password rejections; unrelated failures remain generic. */
export function isPasswordRejection(error: { code?: string | undefined; message: string }): boolean {
  return error.code === "weak_password" || /password.*(?:weak|easy to guess|breach|leaked|at least|should contain|must contain)/i.test(error.message);
}

export interface LoginAttemptState {
  consecutiveFailures: number;
  lockedUntil: Date | null;
}

export function isLocked(state: LoginAttemptState | null, now: Date): boolean {
  return !!state?.lockedUntil && state.lockedUntil.getTime() > now.getTime();
}

/** Next state after a failed password check. The 5th consecutive failure locks for 15 minutes. */
export function afterFailure(
  state: LoginAttemptState | null,
  now: Date,
): LoginAttemptState & { justLocked: boolean } {
  // An expired lock starts a fresh count.
  const prior = state && !isLocked(state, now) && state.lockedUntil ? 0 : (state?.consecutiveFailures ?? 0);
  const failures = prior + 1;
  if (failures >= MAX_FAILED_LOGINS) {
    return {
      consecutiveFailures: 0,
      lockedUntil: new Date(now.getTime() + LOCKOUT_MINUTES * 60_000),
      justLocked: true,
    };
  }
  return { consecutiveFailures: failures, lockedUntil: null, justLocked: false };
}

/** A successful sign-in clears the counter. */
export function afterSuccess(): LoginAttemptState {
  return { consecutiveFailures: 0, lockedUntil: null };
}
