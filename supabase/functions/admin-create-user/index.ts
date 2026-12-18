import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "jsr:@supabase/supabase-js@2/cors";

type Role = "admin" | "hod" | "tl" | "junior";

interface CreatePayload {
  action?: "create";
  email: string;
  password: string;
  full_name: string;
  role: Role;
  department_id?: string | null;
  department_ids?: string[] | null;
  reports_to?: string | null;
  avatar_url?: string | null;
}

interface UpdatePayload {
  action: "update_user";
  user_id: string;
  full_name?: string;
  role?: Role;
  department_id?: string | null;
  department_ids?: string[] | null;
  reports_to?: string | null;
  is_active?: boolean;
  avatar_url?: string | null;
}

interface ResetPasswordPayload {
  action: "reset_password";
  user_id: string;
  password: string;
}

type RequestBody = CreatePayload | UpdatePayload | ResetPasswordPayload;

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

const ROLES: Role[] = ["admin", "hod", "tl", "junior"];
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Normalises department_ids (preferred) / department_id (legacy) into an ordered, de-duplicated list. */
function resolveDepartmentIds(
  ids: string[] | null | undefined,
  single: string | null | undefined,
): string[] | undefined {
  if (Array.isArray(ids)) {
    if (ids.some((id) => typeof id !== "string" || !UUID_RE.test(id))) {
      throw new Error("Invalid department id");
    }
    return [...new Set(ids)];
  }
  if (single === null || single === "") return [];
  if (typeof single === "string") {
    if (!UUID_RE.test(single)) throw new Error("Invalid department id");
    return [single];
  }
  return undefined;
}

function getSecretKey(): string {
  const direct =
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ??
    Deno.env.get("SUPABASE_SECRET_KEY");
  if (direct) return direct;

  const secretMapRaw = Deno.env.get("SUPABASE_SECRET_KEYS");
  if (secretMapRaw) {
    try {
      const secretMap = JSON.parse(secretMapRaw) as Record<string, string>;
      const envName = secretMap["default"] ?? Object.values(secretMap)[0];
      if (envName) {
        const val = Deno.env.get(envName);
        if (val) return val;
      }
    } catch {
      // fall through
    }
  }
  throw new Error("Missing service/secret key environment configuration");
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  if (req.method !== "POST") {
    return json({ error: "Method not allowed" }, 405);
  }

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return json({ error: "Missing authorization token" }, 401);
    }

    const token = authHeader.replace("Bearer ", "").trim();
    const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
    const secretKey = getSecretKey();

    const adminClient = createClient(supabaseUrl, secretKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    // Verify caller JWT and ensure caller is an active admin
    const {
      data: { user: caller },
      error: authError,
    } = await adminClient.auth.getUser(token);

    if (authError || !caller) {
      return json({ error: "Unauthorized caller" }, 401);
    }

    const { data: callerProfile, error: profileErr } = await adminClient
      .from("profiles")
      .select("id, role, is_active")
      .eq("id", caller.id)
      .single();

    if (profileErr || !callerProfile || callerProfile.role !== "admin" || !callerProfile.is_active) {
      return json({ error: "Forbidden: Admin access required" }, 403);
    }

    const body = (await req.json()) as RequestBody;
    const action = body.action ?? "create";

    if (action === "create") {
      const payload = body as CreatePayload;
      if (!payload.email || !payload.password || !payload.full_name || !payload.role) {
        return json({ error: "email, password, full_name, and role are required" }, 400);
      }
      if (payload.password.length < 8) {
        return json({ error: "Password must be at least 8 characters" }, 400);
      }
      if (!ROLES.includes(payload.role)) {
        return json({ error: "Invalid role" }, 400);
      }
      let departmentIds: string[];
      try {
        departmentIds = resolveDepartmentIds(payload.department_ids, payload.department_id) ?? [];
      } catch (e) {
        return json({ error: (e as Error).message }, 400);
      }
      if (payload.role !== "admin" && departmentIds.length === 0) {
        return json({ error: "Select at least one department" }, 400);
      }

      const { data: created, error: createErr } = await adminClient.auth.admin.createUser({
        email: payload.email.trim().toLowerCase(),
        password: payload.password,
        email_confirm: true,
        user_metadata: { full_name: payload.full_name.trim() },
      });

      if (createErr || !created.user) {
        return json({ error: createErr?.message ?? "Failed to create auth user" }, 400);
      }

      const { data: profile, error: insertErr } = await adminClient
        .from("profiles")
        .insert({
          id: created.user.id,
          email: payload.email.trim().toLowerCase(),
          full_name: payload.full_name.trim(),
          role: payload.role,
          department_ids: departmentIds,
          department_id: departmentIds[0] ?? null,
          reports_to: payload.reports_to || null,
          avatar_url: payload.avatar_url || null,
          is_active: true,
        })
        .select("*")
        .single();

      if (insertErr) {
        // Roll back auth user on profile failure
        await adminClient.auth.admin.deleteUser(created.user.id);
        return json({ error: insertErr.message }, 400);
      }

      return json({ user: profile }, 201);
    }

    if (action === "update_user") {
      const payload = body as UpdatePayload;
      if (!payload.user_id) {
        return json({ error: "user_id is required" }, 400);
      }

      if (payload.user_id === caller.id && payload.is_active === false) {
        return json({ error: "Cannot deactivate your own admin account" }, 400);
      }

      const updates: Record<string, unknown> = {};
      if (payload.full_name !== undefined) updates.full_name = payload.full_name.trim();
      if (payload.role !== undefined) {
        if (!ROLES.includes(payload.role)) return json({ error: "Invalid role" }, 400);
        updates.role = payload.role;
      }
      let departmentIds: string[] | undefined;
      try {
        departmentIds = resolveDepartmentIds(payload.department_ids, payload.department_id);
      } catch (e) {
        return json({ error: (e as Error).message }, 400);
      }
      if (departmentIds !== undefined) {
        updates.department_ids = departmentIds;
        updates.department_id = departmentIds[0] ?? null;
      }
      if (payload.user_id === caller.id && payload.role !== undefined && payload.role !== "admin") {
        return json({ error: "You cannot remove your own admin role" }, 400);
      }
      if (payload.reports_to !== undefined) updates.reports_to = payload.reports_to || null;
      if (payload.is_active !== undefined) updates.is_active = payload.is_active;
      if (payload.avatar_url !== undefined) updates.avatar_url = payload.avatar_url || null;

      const { data: updated, error: updateErr } = await adminClient
        .from("profiles")
        .update(updates)
        .eq("id", payload.user_id)
        .select("*")
        .single();

      if (updateErr) {
        return json({ error: updateErr.message }, 400);
      }

      // Reflect active status in auth user ban duration
      if (payload.is_active !== undefined) {
        await adminClient.auth.admin.updateUserById(payload.user_id, {
          ban_duration: payload.is_active ? "none" : "876000h",
        });
      }

      return json({ user: updated }, 200);
    }

    if (action === "reset_password") {
      const payload = body as ResetPasswordPayload;
      if (!payload.user_id || !payload.password || payload.password.length < 8) {
        return json({ error: "user_id and password (min 8 chars) are required" }, 400);
      }

      const { error: resetErr } = await adminClient.auth.admin.updateUserById(payload.user_id, {
        password: payload.password,
      });

      if (resetErr) {
        return json({ error: resetErr.message }, 400);
      }

      return json({ ok: true }, 200);
    }

    return json({ error: `Unsupported action: ${action}` }, 400);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unexpected error";
    return json({ error: message }, 500);
  }
});
