// Capa de datos: misma interfaz para Supabase y para el modo demo.
(() => {
  const { supabaseUrl, supabaseKey, timezone } = window.CONFIG;
  const demo = !(supabaseUrl && supabaseKey);
  const TABLES = ["posts", "products", "services", "barbers", "gallery"];
  const IMG = "assets/img/";

  const DEFAULTS = {
    name: "Cuares",
    logo_url: IMG + "logo.png",
    hero_title: "Tu corte. Tus herramientas. Un solo lugar.",
    hero_text: "Barbería y artículos para barberos. Reserva tu cita o pide tus productos por WhatsApp.",
    hero_image: IMG + "hero.svg",
    about_title: "La barbería",
    about_text: "En Cuares cortamos, perfilamos y también equipamos. Ven por tu corte y tu barba, o llévate máquinas, navajas, ceras y accesorios para trabajar como en la silla.\n\nCuéntanos qué buscas y te ayudamos a elegir.",
    about_image: IMG + "local.svg",
    country_code: "51", whatsapp: "", address: "", currency: "S/",
    instagram: "", facebook: "", tiktok: "",
    hours: [ // 0 = domingo
      { open: "10:00", close: "14:00", closed: true },
      ...Array.from({ length: 5 }, () => ({ open: "09:00", close: "20:00", closed: false })),
      { open: "09:00", close: "21:00", closed: false }
    ]
  };

  const SAMPLES = {
    posts: [
      { title: "Corte + barba en combo", description: "Reserva los dos servicios juntos y paga menos. Pregunta por el combo al escribirnos.", image_url: IMG + "promo-1.svg", kind: "promocion" },
      { title: "Llegaron ceras y brochas", description: "Nuevos productos para peinar y afeitar, ya disponibles en tienda.", image_url: IMG + "promo-2.svg", kind: "novedad" },
      { title: "Equipa tu barbería", description: "¿Abres local o renuevas herramientas? Escríbenos y armamos tu pedido.", image_url: IMG + "promo-3.svg", kind: "novedad" },
      { title: "Tu regalo de cumpleaños", description: "Hoy tienes un descuento especial en tu corte. Muéstranos este mensaje al llegar.", image_url: IMG + "promo-2.svg", kind: "cumple" }
    ],
    products: [
      { title: "Máquina de corte", description: "Inalámbrica, con cuchilla ajustable.", image_url: IMG + "p-maquina.svg", category: "Máquinas", price: 189, old_price: 220 },
      { title: "Navaja clásica", description: "Para perfilados limpios y precisos.", image_url: IMG + "p-navaja.svg", category: "Herramientas", price: 35 },
      { title: "Tijeras profesionales", description: "Filo suave para corte y texturizado.", image_url: IMG + "p-tijeras.svg", category: "Herramientas", price: 79 },
      { title: "Peine de barbero", description: "Doble dentado, resistente al calor.", image_url: IMG + "p-peine.svg", category: "Accesorios", price: 12 },
      { title: "Cera mate", description: "Fijación fuerte sin brillo.", image_url: IMG + "p-cera.svg", category: "Cuidado", price: 28 },
      { title: "Brocha de afeitar", description: "Espuma densa y pareja.", image_url: IMG + "p-brocha.svg", category: "Cuidado", price: 32, in_stock: false }
    ],
    services: [
      { title: "Corte clásico", description: "Tijera o máquina, con lavado.", price: 25, minutes: 40 },
      { title: "Degradado", description: "Bajo, medio o alto, con acabado a navaja.", price: 30, minutes: 45 },
      { title: "Barba", description: "Perfilado, toalla caliente y aceite.", price: 20, minutes: 30 },
      { title: "Corte + barba", description: "El servicio completo.", price: 42, minutes: 70 },
      { title: "Corte infantil", description: "Con paciencia, hasta los 12 años.", price: 20, minutes: 30 }
    ],
    barbers: [
      { title: "Barbero 1", description: "Degradados y diseños", image_url: IMG + "b-1.svg" },
      { title: "Barbero 2", description: "Cortes clásicos a tijera", image_url: IMG + "b-2.svg" },
      { title: "Barbero 3", description: "Barba y afeitado", image_url: IMG + "b-3.svg", available: false }
    ],
    gallery: [
      { title: "Degradado con líneas", image_url: IMG + "g-1.svg" },
      { title: "Nuestro local", image_url: IMG + "local.svg" },
      { title: "Peinado hacia atrás", image_url: IMG + "g-2.svg" },
      { title: "Rizos con degradado", image_url: IMG + "g-3.svg" }
    ]
  };
  const BASE = {
    posts: { description: "", image_url: "", kind: "novedad", starts_on: null, ends_on: null },
    products: { description: "", image_url: "", category: "", price: null, old_price: null, in_stock: true },
    services: { description: "", price: null, minutes: null },
    barbers: { description: "", image_url: "", available: true },
    gallery: { image_url: "" }
  };
  const samplesFor = t => SAMPLES[t].map((r, i) => ({ ...BASE[t], active: true, sort: i, ...r }));

  // ---------- Utilidades ----------
  const now = () => { // fecha y hora en la barbería
    const p = Object.fromEntries(new Intl.DateTimeFormat("en-CA", {
      timeZone: timezone, year: "numeric", month: "2-digit", day: "2-digit",
      hour: "2-digit", minute: "2-digit", hourCycle: "h23"
    }).formatToParts(new Date()).map(x => [x.type, x.value]));
    const date = `${p.year}-${p.month}-${p.day}`;
    return { date, time: `${p.hour}:${p.minute}`, day: new Date(date + "T12:00:00Z").getUTCDay() };
  };
  const isAdult = birth => { const d = now().date; return birth <= `${d.slice(0, 4) - 18}${d.slice(4)}`; };
  const isBirthday = (md, date = now().date) => {
    const y = +date.slice(0, 4), leap = (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
    return md === date.slice(5) || (md === "02-29" && !leap && date.slice(5) === "02-28");
  };
  const inDates = p => { const d = now().date; return (!p.starts_on || p.starts_on <= d) && (!p.ends_on || p.ends_on >= d); };
  const withDefaults = d => {
    const s = { ...DEFAULTS, ...d };
    for (const k of ["logo_url", "hero_image", "about_image", "name"]) if (!s[k]) s[k] = DEFAULTS[k];
    if (!Array.isArray(s.hours) || s.hours.length !== 7) s.hours = DEFAULTS.hours;
    return s;
  };
  const bySort = (a, b) => a.sort - b.sort || (b.created_at || "").localeCompare(a.created_at || "");
  const TOKEN = "cuares_token";
  const store = {
    get: k => { try { return localStorage.getItem(k); } catch { return null; } },
    set: (k, v) => localStorage.setItem(k, v),
    del: k => { try { localStorage.removeItem(k); } catch { /* sin almacenamiento */ } }
  };
  const uid = () => crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2);

  // Reduce la foto en el navegador antes de guardarla
  async function shrink(file, max) {
    if (!/^image\/(png|jpe?g|webp|heic|heif|avif)$/.test(file.type)) throw new Error("Usa una imagen JPG, PNG o WebP.");
    const url = URL.createObjectURL(file);
    try {
      const img = new Image();
      await new Promise((ok, no) => {
        img.onload = ok;
        img.onerror = () => no(new Error("No se pudo leer esa imagen. Prueba con JPG o PNG."));
        img.src = url;
      });
      const k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
      const cv = document.createElement("canvas");
      cv.width = Math.max(1, Math.round(img.naturalWidth * k));
      cv.height = Math.max(1, Math.round(img.naturalHeight * k));
      cv.getContext("2d").drawImage(img, 0, 0, cv.width, cv.height);
      const make = type => new Promise(r => cv.toBlob(r, type, 0.85));
      let blob = await make("image/webp");
      // Safari antiguo no crea WebP: usa JPG para fotos y PNG si había transparencia
      if (!blob || blob.type !== "image/webp") blob = await make(/jpe?g|hei[cf]/.test(file.type) ? "image/jpeg" : "image/png");
      if (!blob) throw new Error("No se pudo procesar la imagen.");
      return blob;
    } finally { URL.revokeObjectURL(url); }
  }

  // ---------- Modo demo ----------
  function demoApi() {
    const KEY = "cuares_demo";
    const read = () => {
      try { const d = JSON.parse(store.get(KEY)); if (d) return d; } catch { /* se crea de nuevo */ }
      const d = { settings: {}, customers: [], collaborators: [], audit: [] };
      for (const t of TABLES) d[t] = samplesFor(t).map(r => ({ id: uid(), created_at: new Date().toISOString(), ...r }));
      try { store.set(KEY, JSON.stringify(d)); } catch { /* solo lectura */ }
      return d;
    };
    const write = d => {
      try { store.set(KEY, JSON.stringify(d)); }
      catch { throw new Error("El modo demo se quedó sin espacio. Conecta Supabase para guardar más imágenes."); }
    };
    // Misma información que guarda audit_row() en la base real
    const log = (d, action, section, label, before, after) => {
      const keys = Object.keys({ ...before, ...after }).filter(k => !["id", "user_id", "created_at", "barber_id", "service_id"].includes(k)), changes = {};
      for (const k of keys) {
        if (action !== "modificar") changes[k] = (after || before)[k];
        else if (JSON.stringify(before[k]) !== JSON.stringify(after[k])) changes[k] = { antes: before[k], despues: after[k] };
      }
      if (action === "modificar" && section !== "customers" && !Object.keys(changes).length) return;
      const short = JSON.parse(JSON.stringify(changes, (k, v) => typeof v === "string" && v.startsWith("data:") ? "(imagen)" : v));
      d.audit = [{ id: Date.now() + Math.random(), at: new Date().toISOString(), day: now().date, actor: "Modo demo", actor_role: "admin", action, section, label, changes: short }, ...(d.audit || [])].slice(0, 500);
    };
    const mine = () => { const t = store.get(TOKEN); return t && read().customers.find(c => c.id === t && c.active !== false); };
    return {
      async site() {
        const d = read(), out = { settings: withDefaults(d.settings) };
        for (const t of TABLES) out[t] = d[t].filter(r => r.active && (t !== "posts" || (r.kind !== "cumple" && inDates(r)))).sort(bySort);
        return out;
      },
      onChange(cb) { addEventListener("storage", e => { if (e.key === KEY) cb(); }); },
      // En la demo el PIN queda en este navegador; en la base real solo se guarda su huella
      async login(phone, pin) {
        const d = read(), c = d.customers.find(x => x.phone === phone && x.pin === pin);
        if (!c) throw new Error("El celular o el PIN no son correctos.");
        if (c.active === false) throw new Error("Tu cuenta está suspendida. Escríbenos por WhatsApp.");
        c.last_login_at = new Date().toISOString(); write(d); store.set(TOKEN, c.id);
      },
      async register(c) {
        if (!isAdult(c.birth)) throw new Error("Las cuentas son solo para mayores de 18 años.");
        const d = read(), row = { id: uid(), phone: c.phone, pin: c.pin, birth_date: c.birth, promos: c.promos, active: true, created_at: new Date().toISOString(), last_login_at: new Date().toISOString() };
        if (d.customers.some(x => x.phone === c.phone)) throw new Error("Ese celular ya tiene una cuenta. Entra con tu PIN o pulsa «Olvidé mi PIN».");
        d.customers.push(row); write(d); store.set(TOKEN, row.id);
      },
      async changePin(old, pin) {
        const d = read(), c = d.customers.find(x => x.id === store.get(TOKEN));
        if (c?.pin !== old) throw new Error("Tu PIN actual no es correcto.");
        c.pin = pin; write(d);
      },
      async me() {
        const c = mine(); if (!c) return null;
        const md = c.birth_date.slice(5), birthday = isBirthday(md);
        return { phone_end: c.phone.slice(-3), birth_md: md, promos: c.promos, birthday,
          offers: birthday ? read().posts.filter(p => p.kind === "cumple" && p.active && inDates(p)).sort(bySort) : [] };
      },
      async setPromos(v) { const d = read(), c = d.customers.find(x => x.id === store.get(TOKEN)); if (c) { c.promos = v; write(d); } },
      async logout() { store.del(TOKEN); },
      admin: {
        // admin.html?rol=colaborador muestra cómo ve el panel un colaborador
        async session() { return { email: "Modo demo", role: new URLSearchParams(location.search).get("rol") === "colaborador" ? "colaborador" : "admin" }; },
        async signIn() {}, async signOut() {},
        async list(t) { return read()[t].sort(bySort); },
        async save(t, row) {
          const d = read(), i = d[t].findIndex(r => r.id === row.id);
          const old = d[t][i], next = old ? { ...old, ...row } : { ...BASE[t], active: true, sort: 0, ...row, id: uid(), created_at: new Date().toISOString() };
          if (old) d[t][i] = next; else d[t].push(next);
          log(d, old ? "modificar" : "crear", t, next.title, old, next);
          write(d);
        },
        async remove(t, id) {
          const d = read(), old = d[t].find(r => r.id === id); if (!old) return;
          d[t] = d[t].filter(r => r.id !== id);
          log(d, "eliminar", t, t === "customers" ? `Celular terminado en ${old.phone.slice(-3)}` : old.title ?? `${old.service} · ${old.barber}`, t === "customers" ? {} : old);
          write(d);
        },
        async settings() { return withDefaults(read().settings); },
        async saveSettings(s) { const d = read(); log(d, "modificar", "settings", "Configuración", withDefaults(d.settings), s); d.settings = s; write(d); },
        async collaborators() { return read().collaborators || []; },
        async staff(action, p) {
          const d = read(), all = d.collaborators ||= [], i = all.findIndex(c => c.user_id === p.id), old = all[i];
          if (action !== "delete" && all.some(c => c.email === p.email && c !== old)) throw new Error("Ya existe un usuario con ese correo.");
          // En la demo la contraseña no se guarda
          const next = action === "delete" ? null : { user_id: old?.user_id || uid(), name: p.name, email: p.email, active: p.active !== false };
          if (!next) all.splice(i, 1); else if (old) all[i] = next; else all.push(next);
          const c = next || old;
          log(d, { create: "crear", update: "modificar", delete: "eliminar" }[action], "collaborators", `${c.name} (${c.email})`, old, next);
          write(d);
        },
        async audit(from, to) { return (read().audit || []).filter(r => r.day >= from && r.day <= to); },
        async upload(file) {
          const blob = await shrink(file, 800);
          return new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = no; r.readAsDataURL(blob); });
        },
        async dropImage() {},
        async cuts(from, to) { return (read().cuts || []).filter(c => c.day >= from && c.day <= to).sort((a, b) => b.day.localeCompare(a.day) || b.created_at.localeCompare(a.created_at)); },
        async addCut(c) {
          const d = read(), name = (t, id) => d[t].find(r => r.id === id).title;
          const row = { id: uid(), ...c, barber: name("barbers", c.barber_id), service: name("services", c.service_id), created_at: new Date().toISOString() };
          (d.cuts ||= []).push(row); log(d, "crear", "cuts", `${row.service} · ${row.barber}`, null, row); write(d);
        },
        async customers() { return read().customers; },
        async updateCustomer(id, v) {
          const d = read(), c = d.customers.find(x => x.id === id), old = { ...c };
          if (!isAdult(v.birth_date)) throw new Error("Revisa la fecha de nacimiento: las cuentas son solo para mayores de 18 años.");
          if (d.customers.some(x => x.phone === v.phone && x !== c)) throw new Error("Ya hay otra cuenta con ese celular.");
          Object.assign(c, v, { promos: c.promos && v.promos });
          if (JSON.stringify(old) === JSON.stringify(c)) return;
          log(d, "modificar", "customers", `Celular terminado en ${c.phone.slice(-3)}`, { promos: old.promos, active: old.active !== false }, { promos: c.promos, active: c.active });
          write(d);
        },
        async resetPin(id) {
          const d = read(), c = d.customers.find(x => x.id === id);
          c.pin = String(Math.floor(Math.random() * 1e6)).padStart(6, "0");
          log(d, "modificar", "customers", `PIN del celular terminado en ${c.phone.slice(-3)}`, {}, {});
          write(d); return c.pin;
        }
      }
    };
  }

  // ---------- Supabase ----------
  function supaApi() {
    const sb = window.supabase.createClient(supabaseUrl, supabaseKey);
    const run = async q => {
      const { data, error } = await q;
      if (error) { console.error(error); throw new Error("No se pudo completar la acción. Revisa tu conexión e inténtalo de nuevo."); }
      return data;
    };
    const invoke = async (fn, body) => { // funciones del servidor: devuelven su propio mensaje de error
      const { data, error } = await sb.functions.invoke(fn, { body });
      if (!error) return data;
      console.error(error);
      const info = await error.context?.json?.().catch(() => null);
      throw new Error(info?.error || "No se pudo completar la acción. Inténtalo de nuevo.");
    };
    const all = async (t, publicOnly) => {
      let q = sb.from(t).select("*");
      if (publicOnly) { q = q.eq("active", true); if (t === "posts") q = q.neq("kind", "cumple"); }
      const rows = (await run(q)).sort(bySort);
      return publicOnly && t === "posts" ? rows.filter(inDates) : rows;
    };
    const settings = async () => withDefaults((await run(sb.from("settings").select("data").eq("id", 1).maybeSingle()))?.data);
    const session = async () => {
      const { data } = await sb.auth.getSession();
      if (!data.session) return null;
      const role = await run(sb.rpc("my_role"));
      if (!role) return null;
      // El administrador necesita además el código de su aplicación (aal2); la base también lo exige
      let mfa = false;
      if (role === "admin") {
        const { data: level, error } = await sb.auth.mfa.getAuthenticatorAssuranceLevel();
        if (error) throw new Error("No se pudo comprobar la verificación en dos pasos.");
        mfa = level.currentLevel !== "aal2";
      }
      return { email: data.session.user.email, role, mfa };
    };
    const paged = async query => { // Supabase entrega 1000 filas por consulta
      const out = [];
      for (let i = 0; ; i += 1000) {
        const part = await run(query().range(i, i + 999));
        out.push(...part);
        if (part.length < 1000) return out;
      }
    };
    return {
      async site() {
        const [s, ...lists] = await Promise.all([settings(), ...TABLES.map(t => all(t, true))]);
        return { settings: s, ...Object.fromEntries(TABLES.map((t, i) => [t, lists[i]])) };
      },
      onChange(cb) {
        let timer; const soon = () => { clearTimeout(timer); timer = setTimeout(cb, 400); };
        sb.channel("site").on("postgres_changes", { event: "UPDATE", schema: "public", table: "site_version" }, soon).subscribe();
        document.addEventListener("visibilitychange", () => { if (!document.hidden) soon(); });
      },
      async login(phone, pin) { store.set(TOKEN, (await invoke("cliente", { action: "login", phone, pin })).token); },
      async register(c) { store.set(TOKEN, (await invoke("cliente", { action: "register", ...c })).token); },
      async changePin(old, pin) {
        const r = await run(sb.rpc("customer_change_pin", { p_token: store.get(TOKEN), p_old: old, p_new: pin }));
        if (!r.ok) throw new Error(r.error);
      },
      async me() {
        const t = store.get(TOKEN); if (!t) return null;
        const c = await run(sb.rpc("customer_me", { p_token: t }));
        if (!c) store.del(TOKEN);
        return c;
      },
      setPromos: v => run(sb.rpc("customer_set_promos", { p_token: store.get(TOKEN), p_promos: v })),
      async logout() {
        const t = store.get(TOKEN); store.del(TOKEN);
        if (t) await run(sb.rpc("customer_logout", { p_token: t }));
      },
      admin: {
        session,
        async signIn(email, password) {
          const { error } = await sb.auth.signInWithPassword({ email, password });
          if (error) throw new Error(error.status === 400 ? "Correo o contraseña incorrectos." : "No se pudo entrar. Inténtalo de nuevo.");
          if (!await session()) { await sb.auth.signOut(); throw new Error("Esta cuenta no tiene acceso al panel o está desactivada."); }
        },
        signOut: () => sb.auth.signOut(),
        // Primera vez: devuelve el QR para la aplicación de códigos. Después, solo el id.
        async mfaStart() {
          const { data, error } = await sb.auth.mfa.listFactors();
          if (error) throw new Error("No se pudo cargar la verificación en dos pasos.");
          if (data.totp.length) return { id: data.totp[0].id };
          for (const f of data.all) if (f.status !== "verified") await sb.auth.mfa.unenroll({ factorId: f.id });
          const { data: n, error: e2 } = await sb.auth.mfa.enroll({ factorType: "totp", friendlyName: "Panel Cuares", issuer: "Panel Cuares" });
          if (e2) { console.error(e2); throw new Error("No se pudo activar la verificación en dos pasos."); }
          return { id: n.id, qr: n.totp.qr_code, secret: n.totp.secret };
        },
        async mfaVerify(factorId, code) {
          const { error } = await sb.auth.mfa.challengeAndVerify({ factorId, code });
          if (error) throw new Error("El código no es correcto o ya cambió. Prueba con el nuevo.");
        },
        list: t => all(t, false),
        save: (t, { id, created_at, ...row }) => run(id ? sb.from(t).update(row).eq("id", id).select("id").single() : sb.from(t).insert(row)),
        remove: (t, id) => run(sb.from(t).delete().eq("id", id)),
        settings,
        saveSettings: s => run(sb.from("settings").update({ data: s }).eq("id", 1).select("id").single()),
        async upload(file) {
          const blob = await shrink(file, 1600);
          const path = `${uid()}.${blob.type.split("/")[1].replace("jpeg", "jpg")}`;
          await run(sb.storage.from("media").upload(path, blob, { contentType: blob.type, cacheControl: "31536000" }));
          return sb.storage.from("media").getPublicUrl(path).data.publicUrl;
        },
        async dropImage(url) {
          const i = (url || "").indexOf("/object/public/media/");
          if (i > 0) await sb.storage.from("media").remove([url.slice(i + 21)]);
        },
        cuts: (from, to) => paged(() => sb.from("cuts").select("id,day,barber_id,barber,service,price,created_at").gte("day", from).lte("day", to).order("day", { ascending: false }).order("id", { ascending: false })),
        addCut: c => run(sb.from("cuts").insert(c)),
        customers: () => run(sb.rpc("customers_list")), // queda anotado en la auditoría
        async updateCustomer(id, v) {
          const r = await run(sb.rpc("customer_update", { p_id: id, p_phone: v.phone, p_birth: v.birth_date, p_promos: v.promos, p_active: v.active }));
          if (!r.ok) throw new Error(r.error);
        },
        resetPin: id => run(sb.rpc("customer_reset_pin", { p_id: id })), // también queda anotado
        collaborators: () => run(sb.from("collaborators").select("user_id,name,email,active").order("name")),
        staff: (action, p) => invoke("staff", { action, ...p }),
        audit: (from, to) => paged(() => sb.from("audit_log").select("*").gte("day", from).lte("day", to).order("id", { ascending: false }))
      }
    };
  }

  const api = demo ? demoApi() : supaApi();
  api.admin.loadSamples = async t => { for (const r of samplesFor(t)) await api.admin.save(t, r); };

  // ---------- Ayudas compartidas ----------
  const esc = v => String(v ?? "").replace(/[&<>"']/g, m => `&#${m.charCodeAt(0)};`);
  const safeImg = u => /^(https:\/\/|assets\/|data:image\/(webp|png|jpeg);)/.test(u || "") ? u : "";
  const money = (n, cur) => n == null || n === "" ? "Consultar" : `${cur} ${Number(n).toFixed(2).replace(/\.00$/, "")}`;
  const digits = v => String(v || "").replace(/\D/g, "");
  const wa = (s, phone, text) => `https://wa.me/${digits(s.country_code)}${digits(phone)}?text=${encodeURIComponent(text)}`;
  window.DB = { demo, now, isAdult, isBirthday, ...api };
  window.UI = { esc, safeImg, money, digits, wa };
})();
