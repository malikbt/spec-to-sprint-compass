import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import {
  afterFailure,
  internalEmailFor,
  isLocked,
  isPasswordRejection,
  MIN_PASSWORD_LENGTH,
  normalizeUsername,
} from "./auth-logic";

const usernameSchema = z
  .string()
  .transform(normalizeUsername)
  .pipe(z.string().regex(/^[a-z0-9._-]{3,32}$/));
const passwordSchema = z.string().min(MIN_PASSWORD_LENGTH).max(128);
const displayNameSchema = z.string().trim().min(1).max(80);

type SupabaseCtx = { supabase: { rpc: (fn: "is_owner" | "is_active_session") => PromiseLike<{ data: unknown; error: unknown }> } };

async function assertOwner(ctx: SupabaseCtx) {
  const { data, error } = await ctx.supabase.rpc("is_owner");
  if (error || data !== true) throw new Error("Forbidden");
}
async function assertActive(ctx: SupabaseCtx) {
  const { data, error } = await ctx.supabase.rpc("is_active_session");
  if (error || data !== true) throw new Error("Forbidden");
}

/* ---------------- public: setup + sign-in ---------------- */

export const getSetupStatus = createServerFn({ method: "GET" }).handler(async () => {
  const { ownerExists } = await import("./auth.server");
  return { ownerExists: await ownerExists() };
});

export const setupOwner = createServerFn({ method: "POST" })
  .inputValidator((d) =>
    z
      .object({
        username: usernameSchema,
        displayName: displayNameSchema,
        email: z.string().trim().toLowerCase().email(),
        password: passwordSchema,
      })
      .parse(d),
  )
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { ownerExists, audit } = await import("./auth.server");
    if (await ownerExists()) throw new Error("Setup already completed");
    if (data.email.endsWith("@dayday.internal")) throw new Error("A real email is required");

    const { data: created, error } = await supabaseAdmin.auth.admin.createUser({
      email: data.email,
      password: data.password,
      email_confirm: true,
    });
    if (error || !created.user) throw new Error(error?.message ?? "Could not create owner");
    const uid = created.user.id;
    const p = await supabaseAdmin.from("profiles").insert({ id: uid, username: data.username, display_name: data.displayName });
    const r = p.error ? p : await supabaseAdmin.from("user_roles").insert({ user_id: uid, role: "owner" });
    if (p.error || r.error) {
      await supabaseAdmin.auth.admin.deleteUser(uid);
      throw new Error((p.error ?? r.error)!.message);
    }
    await audit({ actor: uid, category: "account", action: "owner_created", entityType: "user", entityId: uid, summary: `Owner account ${data.username} created` });
    return { ok: true };
  });

export type SignInResult =
  | { ok: true; accessToken: string; refreshToken: string }
  | { ok: false; reason: "invalid" | "locked" | "disabled"; lockedUntil?: string };

export const signInWithUsername = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ username: z.string().max(64), password: z.string().max(128) }).parse(d))
  .handler(async ({ data }): Promise<SignInResult> => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { publicAuthClient, audit } = await import("./auth.server");
    const username = normalizeUsername(data.username);
    const now = new Date();

    const { data: row } = await supabaseAdmin.from("login_attempts").select("*").eq("username", username).maybeSingle();
    const state = row
      ? { consecutiveFailures: row.consecutive_failures, lockedUntil: row.locked_until ? new Date(row.locked_until) : null }
      : null;
    if (isLocked(state, now)) {
      return { ok: false, reason: "locked", lockedUntil: state!.lockedUntil!.toISOString() };
    }

    // Resolve the sign-in address: owner uses their real email, staff use the internal one.
    const { data: profile } = await supabaseAdmin
      .from("profiles")
      .select("id, is_active")
      .eq("username", username)
      .maybeSingle();
    let email = internalEmailFor(username);
    if (profile) {
      const { data: u } = await supabaseAdmin.auth.admin.getUserById(profile.id);
      if (u?.user?.email) email = u.user.email;
    }

    const client = publicAuthClient();
    const { data: auth, error } = await client.auth.signInWithPassword({ email, password: data.password });

    if (error || !auth.session) {
      const banned = /banned/i.test(error?.message ?? "") || (profile && !profile.is_active);
      if (banned && profile) {
        await audit({ actor: profile.id, category: "security", action: "login_disabled_account", entityType: "user", entityId: profile.id, summary: `Sign-in attempt on disabled account ${username}` });
        return { ok: false, reason: "disabled" };
      }
      const next = afterFailure(state, now);
      await supabaseAdmin.from("login_attempts").upsert({
        username,
        consecutive_failures: next.consecutiveFailures,
        locked_until: next.lockedUntil?.toISOString() ?? null,
        last_failed_at: now.toISOString(),
        updated_at: now.toISOString(),
      });
      if (next.justLocked) {
        await audit({ actor: profile?.id ?? null, category: "security", action: "login_locked", entityType: "username", entityId: username, summary: `Sign-in locked for 15 minutes after 5 failed attempts (${username})`, metadata: { locked_until: next.lockedUntil!.toISOString() } });
        return { ok: false, reason: "locked", lockedUntil: next.lockedUntil!.toISOString() };
      }
      return { ok: false, reason: "invalid" };
    }

    if (profile && !profile.is_active) {
      await supabaseAdmin.rpc("revoke_all_sessions", { _user_id: profile.id });
      return { ok: false, reason: "disabled" };
    }
    await supabaseAdmin.from("login_attempts").delete().eq("username", username);
    return { ok: true, accessToken: auth.session.access_token, refreshToken: auth.session.refresh_token };
  });

/* ---------------- signed-in: own password ---------------- */

export const changeOwnPassword = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ currentPassword: z.string().min(1).max(128), newPassword: passwordSchema }).parse(d))
  .handler(async ({ data, context }) => {
    await assertActive(context as unknown as SupabaseCtx);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { audit } = await import("./auth.server");
    // Change the password as the user (keeps this session; the auth service ends the user's other sessions).
    const { getRequest } = await import("@tanstack/react-start/server");
    const bearer = getRequest().headers.get("authorization") ?? "";
    const key = process.env["SUPABASE_PUBLISHABLE_KEY"]!;
    const res = await fetch(`${process.env["SUPABASE_URL"]}/auth/v1/user`, {
      method: "PUT",
      headers: { apikey: key, Authorization: bearer, "Content-Type": "application/json" },
      body: JSON.stringify({ password: data.newPassword, current_password: data.currentPassword }),
    });
    if (!res.ok) throw new Error(`Password change failed [${res.status}]: ${await res.text()}`);
    await supabaseAdmin.from("profiles").update({ must_change_password: false, updated_at: new Date().toISOString() }).eq("id", context.userId);
    await audit({ actor: context.userId, category: "security", action: "password_changed", entityType: "user", entityId: context.userId, summary: "User changed their password" });
    return { ok: true };
  });

/* ---------------- owner: user management ---------------- */

export const createStaffAccount = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z.object({ username: usernameSchema, displayName: displayNameSchema, temporaryPassword: passwordSchema }).parse(d),
  )
  .handler(async ({ data, context }) => {
    await assertOwner(context as unknown as SupabaseCtx);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { audit } = await import("./auth.server");

    const { data: taken } = await supabaseAdmin.from("profiles").select("id").eq("username", data.username).maybeSingle();
    if (taken) throw new Error("USERNAME_TAKEN");

    const { data: created, error } = await supabaseAdmin.auth.admin.createUser({
      email: internalEmailFor(data.username),
      password: data.temporaryPassword,
      email_confirm: true,
    });
    if (error && isPasswordRejection(error)) return { error: "PASSWORD_REJECTED" as const };
    if (error || !created.user) throw new Error(error?.message ?? "Could not create account");
    const uid = created.user.id;
    const p = await supabaseAdmin.from("profiles").insert({
      id: uid,
      username: data.username,
      display_name: data.displayName,
      must_change_password: true,
      created_by: context.userId,
    });
    const r = p.error ? p : await supabaseAdmin.from("user_roles").insert({ user_id: uid, role: "staff", assigned_by: context.userId });
    if (p.error || r.error) {
      await supabaseAdmin.auth.admin.deleteUser(uid);
      throw new Error((p.error ?? r.error)!.message);
    }
    await audit({ actor: context.userId, category: "account", action: "staff_created", entityType: "user", entityId: uid, summary: `Staff account ${data.username} created`, after: { username: data.username, display_name: data.displayName, role: "staff" } });
    return { id: uid };
  });

export const resetStaffPassword = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ userId: z.string().uuid(), temporaryPassword: passwordSchema }).parse(d))
  .handler(async ({ data, context }) => {
    await assertOwner(context as unknown as SupabaseCtx);
    if (data.userId === context.userId) throw new Error("Use change password for your own account");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { audit } = await import("./auth.server");
    const { error } = await supabaseAdmin.auth.admin.updateUserById(data.userId, { password: data.temporaryPassword });
    if (error) throw new Error(error.message);
    await supabaseAdmin.from("profiles").update({ must_change_password: true, updated_at: new Date().toISOString() }).eq("id", data.userId);
    await audit({ actor: context.userId, category: "security", action: "password_reset_by_owner", entityType: "user", entityId: data.userId, summary: "Owner reset a staff password; change required at next login" });
    return { ok: true };
  });

export const setUserActive = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ userId: z.string().uuid(), active: z.boolean() }).parse(d))
  .handler(async ({ data, context }) => {
    await assertOwner(context as unknown as SupabaseCtx);
    if (data.userId === context.userId) throw new Error("You cannot disable your own account");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { audit } = await import("./auth.server");
    const now = new Date().toISOString();

    if (!data.active) {
      // 1) mark inactive: every protected rule checks this, so access stops at the next request
      const { error } = await supabaseAdmin
        .from("profiles")
        .update({ is_active: false, disabled_at: now, disabled_by: context.userId, updated_at: now })
        .eq("id", data.userId);
      if (error) throw new Error(error.message);
      // 2) block new sign-ins and token refresh
      await supabaseAdmin.auth.admin.updateUserById(data.userId, { ban_duration: "876000h" });
      // 3) remove every live session
      const { data: n } = await supabaseAdmin.rpc("revoke_all_sessions", { _user_id: data.userId });
      await audit({ actor: context.userId, category: "security", action: "account_disabled", entityType: "user", entityId: data.userId, summary: "Account disabled and all sessions revoked", metadata: { sessions_revoked: n ?? 0 } });
    } else {
      await supabaseAdmin.auth.admin.updateUserById(data.userId, { ban_duration: "none" });
      const { error } = await supabaseAdmin
        .from("profiles")
        .update({ is_active: true, disabled_at: null, disabled_by: null, updated_at: now })
        .eq("id", data.userId);
      if (error) throw new Error(error.message);
      await audit({ actor: context.userId, category: "security", action: "account_enabled", entityType: "user", entityId: data.userId, summary: "Account re-enabled" });
    }
    return { ok: true };
  });
