import { beforeEach, describe, expect, it, vi } from "vitest";
import { isPasswordRejection } from "./auth-logic";

const mocks = vi.hoisted(() => ({ createUser: vi.fn(), insert: vi.fn(), audit: vi.fn(), rpc: vi.fn(), deleteUser: vi.fn() }));
vi.mock("@tanstack/react-start", () => ({
  createServerFn: () => {
    const chain = { middleware: () => chain, inputValidator: () => chain, handler: (fn: unknown) => fn };
    return chain;
  },
}));
vi.mock("@/integrations/supabase/auth-middleware", () => ({ requireSupabaseAuth: {} }));
vi.mock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: {
  auth: { admin: { createUser: mocks.createUser, deleteUser: mocks.deleteUser } },
  from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: null }) }) }), insert: mocks.insert }),
} }));
vi.mock("./auth.server", () => ({ audit: mocks.audit }));
import { createStaffAccount } from "./auth.functions";

// The mock above exposes the actual handler, without networking or database writes.
const handler = createStaffAccount as unknown as (input: {
  data: { username: string; displayName: string; temporaryPassword: string };
  context: { userId: string; supabase: { rpc: typeof mocks.rpc } };
}) => Promise<{ error?: string; id?: string }>;
const input = () => ({ data: { username: "test_staff", displayName: "Test Staff", temporaryPassword: "synthetic-test-only" }, context: { userId: "test-owner", supabase: { rpc: mocks.rpc } } });

describe("focused staff creation", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.rpc.mockResolvedValue({ data: true, error: null });
    mocks.insert.mockResolvedValue({ error: null });
    mocks.audit.mockResolvedValue(undefined);
  });
  it("returns safe password feedback and never inserts a rejected account", async () => {
    mocks.createUser.mockResolvedValue({ data: { user: null }, error: { code: "weak_password", message: "Password is known to be weak and easy to guess, please choose a different one." } });
    await expect(handler(input())).resolves.toEqual({ error: "PASSWORD_REJECTED" });
    expect(mocks.insert).not.toHaveBeenCalled();
    expect(mocks.audit).not.toHaveBeenCalled();
  });
  it("recognizes the logged rejection without relying on an error code", () => {
    expect(isPasswordRejection({ message: "Password is known to be weak and easy to guess, please choose a different one." })).toBe(true);
    expect(isPasswordRejection({ message: "permission denied for table profiles" })).toBe(false);
  });
  it("creates an accepted account as Staff and audits it", async () => {
    mocks.createUser.mockResolvedValue({ data: { user: { id: "test-staff" } }, error: null });
    await expect(handler(input())).resolves.toEqual({ id: "test-staff" });
    expect(mocks.insert).toHaveBeenCalledWith({ user_id: "test-staff", role: "staff", assigned_by: "test-owner" });
    expect(mocks.insert).toHaveBeenCalledWith(expect.objectContaining({ must_change_password: true }));
    expect(mocks.audit).toHaveBeenCalledWith(expect.objectContaining({ action: "staff_created" }));
  });
  it("retains the owner check before attempting creation", async () => {
    mocks.rpc.mockResolvedValue({ data: false, error: null });
    await expect(handler(input())).rejects.toThrow("Forbidden");
    expect(mocks.createUser).not.toHaveBeenCalled();
  });
  it("does not misclassify unrelated creation failures", async () => {
    mocks.createUser.mockResolvedValue({ data: { user: null }, error: { message: "Service unavailable" } });
    await expect(handler(input())).rejects.toThrow("Service unavailable");
  });
});