import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { I18nProvider, __dicts, type Lang } from "@/lib/i18n";

const mocks = vi.hoisted(() => ({ create: vi.fn(), success: vi.fn() }));
vi.mock("@tanstack/react-router", () => ({ createFileRoute: () => (options: unknown) => ({ options }) }));
vi.mock("@tanstack/react-start", () => ({ useServerFn: (fn: unknown) => fn }));
vi.mock("@/lib/auth.functions", () => ({ createStaffAccount: mocks.create, resetStaffPassword: vi.fn(), setUserActive: vi.fn() }));
vi.mock("@/components/app-shell", () => ({ OwnerOnly: ({ children }: { children: React.ReactNode }) => children }));
vi.mock("@/hooks/use-session", () => ({ useSession: () => ({ me: { id: "test-owner" } }) }));
vi.mock("@/components/form-tools", () => ({ OfflineBanner: () => null, UnsavedChangesGuard: () => null, FieldError: ({ msg }: { msg: string }) => <span>{msg}</span> }));
vi.mock("sonner", () => ({ toast: { success: mocks.success, error: vi.fn() } }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: (table: string) => ({ select: () => table === "profiles" ? { order: async () => ({ data: [], error: null }) } : Promise.resolve({ data: [], error: null }) }) } }));
import { Route } from "@/routes/_authenticated/users";
const Page = (Route as unknown as { options: { component: React.ComponentType } }).options.component;

beforeEach(() => { vi.clearAllMocks(); localStorage.clear(); });
afterEach(cleanup);

async function openForm(lang: Lang) {
  localStorage.setItem("dayday.lang", lang);
  render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><I18nProvider><Page /></I18nProvider></QueryClientProvider>);
  fireEvent.click(await screen.findByRole("button", { name: __dicts[lang].addStaff }));
  fireEvent.change(screen.getByLabelText(__dicts[lang].username), { target: { value: "test_staff" } });
  fireEvent.change(screen.getByLabelText(__dicts[lang].displayName), { target: { value: "Test Staff" } });
  fireEvent.change(screen.getByLabelText(__dicts[lang].temporaryPassword), { target: { value: "synthetic-test-only" } });
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name: __dicts[lang].create }));
  });
}

it.each(["en", "fr", "ar"] as const)("shows rejected-password feedback in %s without success or closing the form", async (lang) => {
  mocks.create.mockResolvedValue({ error: "PASSWORD_REJECTED" });
  await openForm(lang);
  expect(await screen.findByRole("alert")).toHaveTextContent(__dicts[lang].passwordRejected);
  expect(mocks.success).not.toHaveBeenCalled();
  expect(screen.getByLabelText(__dicts[lang].username)).toHaveValue("test_staff");
});

it("closes the form only after accepted account creation", async () => {
  mocks.create.mockResolvedValue({ id: "test-staff" });
  await openForm("en");
  await waitFor(() => expect(mocks.success).toHaveBeenCalledWith(__dicts.en.staffCreated));
  await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
});