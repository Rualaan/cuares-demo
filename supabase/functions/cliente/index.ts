// Acceso de clientes: crea la cuenta y entra con celular y PIN.
// Pasa por aquí, y no directo a la base, para limitar los intentos por conexión.
import { createClient } from "npm:@supabase/supabase-js@2.50.0";

// Límites: [máximo, minutos]
const LIMITS = {
  loginIp: [15, 15],      // intentos de entrar por conexión
  loginIpDay: [60, 1440],
  loginPhone: [5, 15],    // intentos sobre un mismo celular; vuelven a cero al entrar
  loginPhoneDay: [20, 1440],
  registerIp: [10, 15],   // intentos de registro por conexión
  registerIpDay: [30, 1440],
  registerAll: [300, 1440], // total de la web: frena registros masivos falsos
};

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const send = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });
const fail = (status: number, error: string) => send(status, { ok: false, error });
const TOO_MANY = "Demasiados intentos. Espera 15 minutos y vuelve a probar.";
const TOO_MANY_DAY = "Demasiados intentos por hoy. Prueba mañana o escríbenos por WhatsApp.";

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return fail(405, "Método no permitido.");
  try {
    const secret = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const db = createClient(Deno.env.get("SUPABASE_URL")!, secret, { auth: { persistSession: false, autoRefreshToken: false } });
    const body = await req.json().catch(() => null);
    const phone = body?.phone, pin = body?.pin, action = body?.action;
    if (action !== "login" && action !== "register") return fail(400, "La página cambió. Recárgala e inténtalo de nuevo.");
    if (typeof phone !== "string" || !/^9\d{8}$/.test(phone)) return fail(400, "El celular debe tener 9 números y empezar con 9.");
    if (typeof pin !== "string" || !/^\d{6}$/.test(pin)) return fail(400, "El PIN debe tener 6 números.");

    const within = async (key: string, [max, minutes]: number[]) => {
      const { data, error } = await db.rpc("take_hit", { p_key: key, p_max: max, p_minutes: minutes });
      if (error) throw error;
      return data === true;
    };
    // cf-connecting-ip lo escribe la red de Supabase; el visitante no puede falsearlo
    const ip = req.headers.get("cf-connecting-ip") || req.headers.get("x-forwarded-for")?.split(",")[0].trim() || "desconocida";
    const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(secret + ip));
    const who = Array.from(new Uint8Array(hash), b => b.toString(16).padStart(2, "0")).join("").slice(0, 32);

    if (action === "login") {
      if (!await within(`login-ip:${who}`, LIMITS.loginIp)) return fail(429, TOO_MANY);
      if (!await within(`login-ip-day:${who}`, LIMITS.loginIpDay)) return fail(429, TOO_MANY_DAY);
      if (!await within(`login-phone:${phone}`, LIMITS.loginPhone)) return fail(429, TOO_MANY);
      if (!await within(`login-phone-day:${phone}`, LIMITS.loginPhoneDay)) return fail(429, TOO_MANY_DAY);
      const { data, error } = await db.rpc("customer_login", { p_phone: phone, p_pin: pin });
      if (error) throw error;
      return send(data.ok ? 200 : 401, data);
    }

    const birth = body.birth;
    if (typeof birth !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(birth) || isNaN(Date.parse(birth))) return fail(400, "Revisa tu fecha de nacimiento.");
    if (!await within(`register-ip:${who}`, LIMITS.registerIp)) return fail(429, TOO_MANY);
    if (!await within(`register-ip-day:${who}`, LIMITS.registerIpDay)) return fail(429, TOO_MANY_DAY);
    if (!await within("register-all", LIMITS.registerAll)) {
      console.error("Se alcanzó el máximo diario de registros");
      return fail(429, "Hoy no podemos crear más cuentas. Inténtalo mañana.");
    }
    const { data, error } = await db.rpc("customer_create", {
      p_phone: phone, p_pin: pin, p_birth: birth,
      p_consent: body.consent === true, p_promos: body.promos === true, p_policy: String(body.policy ?? ""),
    });
    if (error) throw error;
    return send(data.ok ? 200 : 400, data);
  } catch (e) {
    console.error(e);
    return fail(500, "No se pudo completar la acción. Inténtalo de nuevo.");
  }
});
