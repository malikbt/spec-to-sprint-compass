import { describe, expect, it } from "vitest";
import {
  afterFailure,
  afterSuccess,
  internalEmailFor,
  isLocked,
  isValidUsername,
  type LoginAttemptState,
} from "./auth-logic";

const t0 = new Date("2026-10-20T08:00:00Z");

function failTimes(n: number, start: LoginAttemptState | null = null, at = t0) {
  let s: LoginAttemptState | null = start;
  let justLocked = false;
  for (let i = 0; i < n; i++) {
    const r = afterFailure(s, at);
    s = r;
    justLocked = r.justLocked;
  }
  return { state: s!, justLocked };
}

describe("login lockout", () => {
  it("does not lock after four consecutive failures", () => {
    const { state } = failTimes(4);
    expect(isLocked(state, t0)).toBe(false);
    expect(state.consecutiveFailures).toBe(4);
  });

  it("locks on the fifth consecutive failure", () => {
    const { state, justLocked } = failTimes(5);
    expect(justLocked).toBe(true);
    expect(isLocked(state, t0)).toBe(true);
  });

  it("lock lasts 15 minutes", () => {
    const { state } = failTimes(5);
    expect(isLocked(state, new Date(t0.getTime() + 14 * 60_000 + 59_000))).toBe(true);
    expect(isLocked(state, new Date(t0.getTime() + 15 * 60_000))).toBe(false);
  });

  it("a success resets the consecutive count", () => {
    const { state } = failTimes(4);
    expect(state.consecutiveFailures).toBe(4);
    const reset = afterSuccess();
    const { state: after } = failTimes(4, reset);
    expect(isLocked(after, t0)).toBe(false);
  });

  it("after the lock expires, counting starts again from zero", () => {
    const { state } = failTimes(5);
    const later = new Date(t0.getTime() + 16 * 60_000);
    const r = afterFailure(state, later);
    expect(r.consecutiveFailures).toBe(1);
    expect(isLocked(r, later)).toBe(false);
  });
});

describe("usernames", () => {
  it("maps a username to a private internal address", () => {
    expect(internalEmailFor("  Ali ")).toBe("ali@dayday.internal");
  });
  it("rejects too short or unsafe usernames", () => {
    expect(isValidUsername("ab")).toBe(false);
    expect(isValidUsername("ali@x")).toBe(false);
    expect(isValidUsername("ali.ben")).toBe(true);
  });
});
