// Crea, modifica y elimina colaboradores. Solo la puede usar un administrador.
// Vive en el servidor porque necesita la clave secreta, que Supabase le entrega sola.
import { createClient } from "npm:@supabase/supabase-js@2.50.0";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const reply = (status: number, error?: string) =>
  new Response(JSON.stringify(error ? { ok: false, error } : { ok: true }), {
    status, headers: { ...cors, "Content-Type": "application/json" },
  });

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return reply(405, "Método no permitido.");
  try {
    const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    // 1. ¿Quién llama? ¿Es administrador?
    const token = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
    if (!token) return reply(401, "Inicia sesión de nuevo.");
    const { data: who, error: whoError } = await db.auth.getUser(token);
    if (whoError || !who.user) return reply(401, "Inicia sesión de nuevo.");
    const me = who.user.id;
    const { data: admin, error: adminError } = await db.from("admins").select("user_id").eq("user_id", me).maybeSingle();
    if (adminError) throw adminError;
    if (!admin) return reply(403, "Solo un administrador puede gestionar colaboradores.");

    // El token ya se validó arriba; aquí solo se lee si entró con verificación en dos pasos
    const claims = JSON.parse(atob(token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/")));
    if (claims.aal !== "aal2") return reply(403, "Falta la verificación en dos pasos. Cierra sesión y entra de nuevo.");

    // 2. Datos recibidos
    const body = await req.json().catch(() => null);
    if (!body || typeof body !== "object") return reply(400, "Solicitud no válida.");
    const text = (v: unknown) => (typeof v === "string" ? v.trim() : "");
    const action = body.action, id = text(body.id), name = text(body.name), email = text(body.email).toLowerCase();
    const password = typeof body.password === "string" ? body.password : "";
    if (action === "create" || action === "update") {
      if (!name || name.length > 80) return reply(400, "Escribe un nombre de hasta 80 caracteres.");
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return reply(400, "Revisa el correo.");
      if ((action === "create" || password) && (password.length < 10 || password.length > 72)) return reply(400, "La contraseña debe tener entre 10 y 72 caracteres.");
    }
    const authMessage = (e: { code?: string }) =>
      e.code === "email_exists" ? "Ya existe un usuario con ese correo."
      : e.code === "weak_password" ? "Esa contraseña es muy débil. Usa otra."
      : "No se pudo guardar el usuario.";

    if (action === "create") {
      const { data, error } = await db.auth.admin.createUser({ email, password, email_confirm: true });
      if (error) { console.error(error); return reply(400, authMessage(error)); }
      const { error: e2 } = await db.from("collaborators").insert({ user_id: data.user.id, name, email, updated_by: me });
      if (e2) { await db.auth.admin.deleteUser(data.user.id); throw e2; }
      return reply(200);
    }

    // 3. Solo se tocan usuarios que estén en "collaborators": nunca a un administrador
    if (!/^[0-9a-f-]{36}$/i.test(id)) return reply(400, "Solicitud no válida.");
    const { data: row, error: rowError } = await db.from("collaborators").select("*").eq("user_id", id).maybeSingle();
    if (rowError) throw rowError;
    if (!row) return reply(404, "Ese colaborador ya no existe.");
    const { data: target, error: targetError } = await db.from("admins").select("user_id").eq("user_id", id).maybeSingle();
    if (targetError) throw targetError;
    if (target) return reply(403, "Ese usuario es administrador y no se modifica desde aquí.");

    if (action === "update") {
      const login: Record<string, unknown> = {};
      if (email !== row.email) { login.email = email; login.email_confirm = true; }
      if (password) login.password = password;
      if (Object.keys(login).length) {
        const { error } = await db.auth.admin.updateUserById(id, login);
        if (error) { console.error(error); return reply(400, authMessage(error)); }
      }
      const { error } = await db.from("collaborators").update({
        name, email, active: body.active !== false, updated_by: me,
        ...(password ? { password_changed_at: new Date().toISOString() } : {}),
      }).eq("user_id", id);
      if (error) throw error;
      return reply(200);
    }
    if (action === "delete") {
      // Deja anotado quién lo elimina; el borrado en cascada lo registra en la auditoría
      const { error } = await db.from("collaborators").update({ updated_by: me }).eq("user_id", id);
      if (error) throw error;
      const { error: e2 } = await db.auth.admin.deleteUser(id);
      if (e2) throw e2;
      return reply(200);
    }
    return reply(400, "Acción no válida.");
  } catch (e) {
    console.error(e);
    return reply(500, "No se pudo completar la acción. Inténtalo de nuevo.");
  }
});
