// Acceso de clientes: envía un código por SMS o WhatsApp y lo comprueba con Twilio Verify.
// Secretos necesarios (Supabase > Edge Functions > Secrets):
//   TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN y TWILIO_VERIFY_SID
import { createClient } from "npm:@supabase/supabase-js@2.50.0";

// Límites: [máximo, minutos]
const LIMITS = {
  sendIp: [5, 15],      // códigos pedidos por conexión
  sendIpDay: [20, 1440],
  sendPhone: [3, 15],   // códigos enviados a un mismo celular
  sendPhoneDay: [8, 1440],
  sendAll: [100, 1440], // total de la web: evita gastos inesperados en mensajes
  checkIp: [10, 15],    // códigos comprobados por conexión (Twilio admite además 5 por código)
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

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return fail(405, "Método no permitido.");
  try {
    const secret = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const db = createClient(Deno.env.get("SUPABASE_URL")!, secret, { auth: { persistSession: false, autoRefreshToken: false } });
    const body = await req.json().catch(() => null);
    const phone = body?.phone, action = body?.action;
    if (action !== "send" && action !== "check") return fail(400, "Solicitud no válida.");
    if (typeof phone !== "string" || !/^9\d{8}$/.test(phone)) return fail(400, "El celular debe tener 9 números y empezar con 9.");

    const within = async (key: string, [max, minutes]: number[]) => {
      const { data, error } = await db.rpc("take_hit", { p_key: key, p_max: max, p_minutes: minutes });
      if (error) throw error;
      return data === true;
    };
    // cf-connecting-ip lo escribe la red de Supabase; el visitante no puede falsearlo
    const ip = req.headers.get("cf-connecting-ip") || req.headers.get("x-forwarded-for")?.split(",")[0].trim() || "desconocida";
    const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(secret + ip));
    const who = Array.from(new Uint8Array(hash), b => b.toString(16).padStart(2, "0")).join("").slice(0, 32);

    if (action === "send") {
      if (!await within(`send-ip:${who}`, LIMITS.sendIp) || !await within(`send-ip-day:${who}`, LIMITS.sendIpDay)) return fail(429, TOO_MANY);
    } else if (!await within(`check-ip:${who}`, LIMITS.checkIp)) return fail(429, TOO_MANY);

    const sid = Deno.env.get("TWILIO_ACCOUNT_SID"), auth = Deno.env.get("TWILIO_AUTH_TOKEN"), service = Deno.env.get("TWILIO_VERIFY_SID");
    if (!sid || !auth || !service) return fail(503, "El acceso con código todavía no está activado. Escríbenos por WhatsApp.");
    const twilio = async (path: string, params: Record<string, string>) => {
      const r = await fetch(`https://verify.twilio.com/v2/Services/${service}/${path}`, {
        method: "POST", headers: { Authorization: "Basic " + btoa(`${sid}:${auth}`) }, body: new URLSearchParams(params),
      });
      return { status: r.status, data: await r.json().catch(() => ({})) };
    };

    if (action === "send") {
      if (!await within(`send-phone:${phone}`, LIMITS.sendPhone) || !await within(`send-phone-day:${phone}`, LIMITS.sendPhoneDay)) return fail(429, TOO_MANY);
      if (!await within("send-all", LIMITS.sendAll)) {
        console.error("Se alcanzó el máximo diario de códigos");
        return fail(429, "Hoy no podemos enviar más códigos. Inténtalo mañana.");
      }
      const channel = body.channel === "whatsapp" ? "whatsapp" : "sms";
      const r = await twilio("Verifications", { To: `+51${phone}`, Channel: channel, Locale: "es" });
      if (r.status >= 300) {
        console.error("Twilio no envió el código", r.status, r.data.code);
        return r.status === 429 ? fail(429, TOO_MANY) : fail(502, "No se pudo enviar el código. Inténtalo de nuevo en unos minutos.");
      }
      return send(200, { ok: true }); // la misma respuesta haya o no una cuenta con ese celular
    }

    const code = body.code;
    if (typeof code !== "string" || !/^\d{4,10}$/.test(code)) return fail(400, "Revisa el código.");
    const r = await twilio("VerificationCheck", { To: `+51${phone}`, Code: code });
    if (r.status === 429) return fail(429, "Demasiados intentos con este código. Pide otro.");
    if (r.status === 404) return fail(400, "El código caducó. Pide otro.");
    if (r.status >= 300) {
      console.error("Twilio no comprobó el código", r.status, r.data.code);
      return fail(502, "No se pudo comprobar el código. Inténtalo de nuevo.");
    }
    if (r.data.status !== "approved") return fail(400, "El código no es correcto.");
    const { data, error } = await db.rpc("customer_enter", { p_phone: phone });
    if (error) throw error;
    return send(data.ok ? 200 : 403, data); // "token" si ya tiene cuenta, "proof" si debe registrarse
  } catch (e) {
    console.error(e);
    return fail(500, "No se pudo completar la acción. Inténtalo de nuevo.");
  }
});
