(() => {
  if (window.top !== window.self) return; // no funciona dentro de otra página, para que no puedan engañarte con clics ocultos
  const { esc, safeImg, money, digits, wa } = UI, A = DB.admin;
  const $ = id => document.getElementById(id);
  const DAYS = ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"];
  const KINDS = { promocion: "Promoción", novedad: "Novedad", cumple: "Regalo de cumpleaños" };
  const title = { k: "title", l: "Título", max: 120, req: true }, desc = { k: "description", l: "Descripción", t: "area" }, image = { k: "image_url", l: "Imagen", t: "img" };
  // Cada sección se describe aquí; la lista y el formulario se generan solos
  const TABS = {
    cuts: { n: "Cortes", one: "corte", load: () => Promise.all([A.list("barbers"), A.list("services")]), show: got => { [team, menu] = got; cuts(); } },
    posts: { n: "Publicaciones", one: "publicación", f: [
      { k: "kind", l: "Tipo", t: "sel", o: KINDS, help: "Los regalos de cumpleaños solo los ve el cliente que cumple años ese día." }, title, desc, image,
      { k: "starts_on", l: "Mostrar desde (opcional)", t: "date" }, { k: "ends_on", l: "Mostrar hasta (opcional)", t: "date" }],
      sub: r => [KINDS[r.kind], r.starts_on && `desde ${dmy(r.starts_on)}`, r.ends_on && `hasta ${dmy(r.ends_on)}`, r.ends_on && r.ends_on < DB.now().date && "vencida"] },
    products: { n: "Productos", one: "producto", f: [{ ...title, l: "Nombre" }, desc, image, { k: "category", l: "Categoría", max: 40 },
      { k: "price", l: "Precio", t: "num", help: "Déjalo vacío para mostrar «Consultar»." }, { k: "old_price", l: "Precio anterior (opcional)", t: "num" }, { k: "in_stock", l: "Hay stock", t: "bool" }],
      sub: r => [money(r.price, S.currency), r.category, !r.in_stock && "agotado"] },
    services: { n: "Servicios", one: "servicio", f: [{ ...title, l: "Nombre" }, desc, { k: "price", l: "Precio", t: "num" }, { k: "minutes", l: "Duración en minutos", t: "int" }],
      sub: r => [money(r.price, S.currency), r.minutes && `${r.minutes} min`] },
    barbers: { n: "Barberos", one: "barbero", f: [{ ...title, l: "Nombre" }, { ...desc, l: "Especialidad" }, { ...image, l: "Foto" }],
      sub: r => [r.description], extra: { k: "available", on: "Disponible", off: "No disponible" } },
    gallery: { n: "Galería", one: "imagen", f: [title, { ...image, req: true }], sub: () => [] },
    customers: { n: "Clientes", admin: true, load: () => Promise.all([A.customers(), A.list("posts")]), show: got => { [people, rows] = got; customers(); } },
    settings: { n: "Configuración", admin: true, load: () => A.settings(), show: got => { S = got; settings(); } },
    collaborators: { n: "Colaboradores", one: "colaborador", admin: true, load: () => A.collaborators(), show: got => { rows = got; staff(); } },
    audit: { n: "Auditoría", admin: true, load: async () => null, show: () => audit() }
  };
  let isAdmin = false;
  const allowed = t => TABS[t] && (isAdmin || !TABS[t].admin);
  let tab = "posts", rows = [], S = {}, people = [], team = [], menu = [];
  const dmy = d => d.split("-").reverse().join("/");
  let timer;
  const toast = t => { const e = $("toast"); e.textContent = t; e.classList.add("on"); clearTimeout(timer); timer = setTimeout(() => e.classList.remove("on"), 3500); };
  const attempt = async (fn, ok) => { try { await fn(); if (ok) toast(ok); return true; } catch (e) { console.error(e); toast(e.message); return false; } };

  const dlg = $("dlg");
  const modal = (t, html) => { $("dlg-title").textContent = t; $("dlg-body").innerHTML = html; if (!dlg.open) dlg.showModal(); };
  $("dlg-x").onclick = () => dlg.close();

  // ---------- Formularios ----------
  const picker = (k, l, url, req) => `<label>${l}<span class="pic">${safeImg(url) ? `<img data-prev="${k}" src="${esc(url)}" alt="">` : `<img data-prev="${k}" alt="" hidden><span class="none"></span>`}
    <span><input type="file" name="${k}" accept="image/png,image/jpeg,image/webp" ${req && !url ? "required" : ""}><small>JPG, PNG o WebP. Se ajusta el tamaño automáticamente.</small></span></span></label>`;
  function field(f, v) {
    if (f.t === "img") return picker(f.k, f.l, v, f.req);
    if (f.t === "bool") return `<label class="chk"><input type="checkbox" name="${f.k}" ${v !== false ? "checked" : ""}>${f.l}</label>`;
    const a = `name="${f.k}" ${f.req ? "required" : ""} ${f.max ? `maxlength="${f.max}"` : ""}`, help = f.help ? `<small>${f.help}</small>` : "";
    const val = esc(v);
    if (f.t === "area") return `<label>${f.l}<textarea ${a}>${val}</textarea>${help}</label>`;
    if (f.t === "sel") return `<label>${f.l}<select ${a}>${Object.entries(f.o).map(([k, n]) => `<option value="${k}" ${k === v ? "selected" : ""}>${n}</option>`).join("")}</select>${help}</label>`;
    const type = { num: `type="number" min="0" max="99999999" step="0.01" inputmode="decimal"`, int: `type="number" min="1" max="1440" step="1" inputmode="numeric"`, date: `type="date"` }[f.t] || "";
    return `<label>${f.l}<input ${a} ${type} value="${val}">${help}</label>`;
  }
  const preview = root => root.addEventListener("change", e => {
    if (e.target.type !== "file" || !e.target.files[0]) return;
    const i = root.querySelector(`[data-prev="${e.target.name}"]`);
    i.src = URL.createObjectURL(e.target.files[0]); i.hidden = false; i.parentElement.querySelector(".none")?.remove();
  });

  function edit(row) {
    const T = TABS[tab], t = tab;
    modal(`${row ? "Editar" : "Añadir"} ${T.one}`, `<form id="f">${T.f.map(f => field(f, row?.[f.k])).join("")}<p class="err" role="alert"></p>
      <div class="two"><button class="btn">Guardar</button><button class="btn line" type="button" id="cancel">Cancelar</button></div></form>`);
    const form = $("f"), err = form.querySelector(".err"), btn = form.querySelector(".btn");
    preview(form);
    $("cancel").onclick = () => dlg.close();
    form.onsubmit = async e => {
      e.preventDefault();
      const out = row ? { id: row.id } : { sort: rows.length ? Math.min(...rows.map(r => r.sort)) - 1 : 0 };
      const files = [];
      for (const f of T.f) {
        const el = form.elements[f.k];
        if (f.t === "img") { if (el.files[0]) files.push([f.k, el.files[0]]); }
        else if (f.t === "bool") out[f.k] = el.checked;
        else if (["num", "int"].includes(f.t)) out[f.k] = el.value === "" ? null : Number(el.value);
        else if (f.t === "date") out[f.k] = el.value || null;
        else out[f.k] = el.value.trim();
      }
      if (!out.title) return void (err.textContent = "Escribe un nombre o título.");
      if (out.starts_on && out.ends_on && out.ends_on < out.starts_on) return void (err.textContent = "La fecha final debe ser posterior a la inicial.");
      btn.disabled = true; btn.textContent = "Guardando…"; err.textContent = "";
      try {
        for (const [k, file] of files) out[k] = await A.upload(file);
        await A.save(t, out);
        if (row) for (const [k] of files) A.dropImage(row[k]).catch(console.error);
        dlg.close(); toast("Guardado. Ya se ve en la página."); await open(t);
      } catch (x) { err.textContent = x.message; } finally { btn.disabled = false; btn.textContent = "Guardar"; }
    };
  }

  function confirmDelete(name, action) {
    modal("¿Eliminar?", `<form><p>Se eliminará <b>${esc(name)}</b>. No se puede deshacer.</p><div class="two"><button class="btn" type="button" id="yes">Eliminar</button><button class="btn line" type="button" id="no">Cancelar</button></div></form>`);
    $("no").onclick = () => dlg.close();
    $("yes").onclick = async () => { $("yes").disabled = true; await attempt(action, "Eliminado"); dlg.close(); open(tab); };
  }

  // ---------- Listas ----------
  function list() {
    const T = TABS[tab], pics = T.f.some(f => f.t === "img");
    $("view").innerHTML = rows.map((r, i) => `<div class="rowi${pics ? "" : " noimg"}${r.active ? "" : " off"}">
      ${pics ? (safeImg(r.image_url) ? `<img class="th" src="${esc(r.image_url)}" alt="" loading="lazy">` : `<span class="th"></span>`) : ""}
      <div class="inf"><h3>${esc(r.title)}</h3><p>${T.sub(r).filter(Boolean).map(esc).join(" · ")}</p></div>
      <div class="acts" data-i="${i}">
        ${T.extra ? `<button class="sw" type="button" role="switch" data-a="${T.extra.k}" aria-checked="${!!r[T.extra.k]}">${r[T.extra.k] ? T.extra.on : T.extra.off}</button>` : ""}
        <button class="sw" type="button" role="switch" data-a="active" aria-checked="${r.active}">${r.active ? "Visible" : "Oculto"}</button>
        <button type="button" data-a="up" aria-label="Subir ${esc(r.title)}" ${i ? "" : "disabled"}>↑</button>
        <button type="button" data-a="down" aria-label="Bajar ${esc(r.title)}" ${i < rows.length - 1 ? "" : "disabled"}>↓</button>
        <button type="button" data-a="edit">Editar</button>${isAdmin ? `<button type="button" class="del" data-a="del">Eliminar</button>` : ""}</div></div>`).join("")
      || `<div class="empty"><p>Aún no hay nada en esta sección.</p><button class="btn line" type="button" id="samples">Cargar ejemplos para empezar</button></div>`;
    if ($("samples")) $("samples").onclick = async e => { e.target.disabled = true; await attempt(() => A.loadSamples(tab), "Ejemplos cargados. Edítalos con tus datos."); open(tab); };
  }
  $("view").addEventListener("click", async e => {
    const b = e.target.closest("[data-i] [data-a]"); if (!b) return;
    const i = +b.closest("[data-i]").dataset.i, r = rows[i], a = b.dataset.a, t = tab;
    if (a === "edit") return edit(r);
    if (a === "del") return confirmDelete(r.title, async () => { await A.remove(t, r.id); if (r.image_url) A.dropImage(r.image_url).catch(console.error); });
    b.disabled = true;
    if (a === "up" || a === "down") {
      const next = [...rows], j = i + (a === "up" ? -1 : 1);
      [next[i], next[j]] = [next[j], next[i]];
      await attempt(async () => { for (const [n, x] of next.entries()) if (x.sort !== n) await A.save(t, { id: x.id, sort: n }); });
    } else await attempt(() => A.save(t, { id: r.id, [a]: !r[a] }), "Cambio publicado");
    open(t);
  });

  // El apóstrofo evita que Excel ejecute como fórmula un texto que empiece con = + - @
  function excel(name, rows) {
    const cell = v => `"${String(v).replace(/^[=+\-@\t\r]/, "'$&").replace(/"/g, '""')}"`;
    const table = rows.map(x => x.map(cell).join("\t")).join("\r\n");
    // UTF-16 con tabulaciones: Excel separa bien las columnas y conserva las tildes en cualquier país
    const u = new Uint16Array(table.length + 1); u[0] = 0xFEFF;
    for (let i = 0; i < table.length; i++) u[i + 1] = table.charCodeAt(i);
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([u], { type: "text/csv" }));
    a.download = `${name}.csv`; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  }

  // ---------- Cortes ----------
  const soles = n => money(n, S.currency), count = n => `${n} ${n === 1 ? "corte" : "cortes"}`;
  const income = L => L.reduce((a, c) => a + Number(c.price), 0);
  const groupBy = (L, key) => { const m = new Map(); for (const c of L) { const k = key(c); m.has(k) ? m.get(k).push(c) : m.set(k, [c]); } return [...m.values()].sort((a, b) => income(b) - income(a) || b.length - a.length); };
  const byType = L => `<table class="tbl"><thead><tr><th>Tipo de corte</th><th>Cantidad</th><th>Ingresos</th></tr></thead><tbody>${groupBy(L, c => c.service).map(g => `<tr><td>${esc(g[0].service)}</td><td>${g.length}</td><td>${esc(soles(income(g)))}</td></tr>`).join("")}</tbody></table>`;
  // El nombre actual del barbero, o el que tenía si ya se eliminó
  const nameOf = c => team.find(b => b.id === c.barber_id)?.title || c.barber;
  const cutRow = c => `<div class="rowi noimg"><div class="inf"><h3>${esc(c.service)}</h3><p>${esc(nameOf(c))} · ${esc(soles(c.price))} · ${esc(dmy(c.day))}</p></div>${isAdmin ? `<div class="acts noprint"><button type="button" class="del" data-cut="${esc(c.id)}">Eliminar</button></div>` : ""}</div>`;
  const period = { k: "today", from: "", to: "", who: "" }; // se conserva al registrar o eliminar
  function range(k) {
    const t = DB.now().date, d = new Date(t + "T12:00:00Z"), iso = x => x.toISOString().slice(0, 10), y = d.getUTCFullYear(), m = d.getUTCMonth();
    if (k === "week") { d.setUTCDate(d.getUTCDate() - (d.getUTCDay() + 6) % 7); return [iso(d), t]; } // desde el lunes
    if (k === "month") return [t.slice(0, 8) + "01", t];
    if (k === "last") return [iso(new Date(Date.UTC(y, m - 1, 1))), iso(new Date(Date.UTC(y, m, 0)))];
    return [t, t];
  }
  function cuts() {
    const today = DB.now().date;
    if (!isAdmin) {
      $("view").innerHTML = `<p style="padding:14px 0">Anota cada corte al terminarlo. Aquí ves los que registraste hoy. Si te equivocas, avisa al administrador para que lo elimine.</p><p id="c-sum" class="sum" role="status">Cargando…</p><div id="c-list"></div>`;
      return void A.cuts(today, today).then(L => {
        if (!$("c-list")) return;
        $("c-sum").textContent = `Hoy registraste ${count(L.length)}`; $("c-list").innerHTML = L.map(cutRow).join("");
      }).catch(e => { if ($("c-sum")) $("c-sum").textContent = e.message; });
    }
    $("view").innerHTML = `<div class="filters"><label>Periodo<select id="c-per"><option value="today">Hoy</option><option value="week">Esta semana</option><option value="month">Este mes</option><option value="last">Mes pasado</option><option value="custom">Elegir fechas</option></select></label>
      <label>Desde<input type="date" id="c-from" max="${today}"></label><label>Hasta<input type="date" id="c-to" max="${today}"></label><label>Barbero<select id="c-who"></select></label></div>
      <div class="two noprint"><button class="btn line" type="button" id="c-csv">Descargar para Excel</button><button class="btn line" type="button" id="c-print">Imprimir o guardar PDF</button></div>
      <p id="c-sum" class="sum" role="status"></p><div id="c-report"></div>`;
    let all = [], L = [], turn = 0;
    const draw = full => {
      L = all.filter(c => !period.who || c.barber_id === period.who);
      const groups = groupBy(L, c => c.barber_id), cut = full ? L : L.slice(0, 100);
      $("c-sum").textContent = `Del ${dmy(period.from)} al ${dmy(period.to)}: ${count(L.length)} · ${soles(income(L))} de ingresos`;
      $("c-csv").disabled = $("c-print").disabled = !L.length;
      $("c-report").innerHTML = !L.length ? `<p class="empty">No hay cortes en este periodo. Usa «Añadir corte» para registrar uno.</p>` :
        groups.map(g => `<section class="rep"><h2>${esc(nameOf(g[0]))}</h2><p><b>${count(g.length)}</b> · <b>${esc(soles(income(g)))}</b> de ingresos</p>${byType(g)}</section>`).join("") +
        (groups.length > 1 ? `<section class="rep"><h2>Todos los barberos</h2><p><b>${count(L.length)}</b> · <b>${esc(soles(income(L)))}</b> de ingresos</p>${byType(L)}</section>` : "") +
        `<h2 style="padding-top:28px">Detalle</h2>${cut.map(cutRow).join("")}${cut.length < L.length ? `<button class="btn line noprint" type="button" id="c-all" style="margin-top:14px">Mostrar los ${L.length}</button>` : ""}`;
      if ($("c-all")) $("c-all").onclick = () => draw(true);
    };
    const load = async () => {
      const mine = ++turn;
      all = []; $("c-report").innerHTML = ""; $("c-csv").disabled = $("c-print").disabled = true;
      if (!period.from || !period.to || period.from > period.to) return void ($("c-sum").textContent = "Revisa las fechas: «Desde» debe ser anterior o igual a «Hasta».");
      $("c-sum").textContent = "Cargando…";
      try {
        const got = await A.cuts(period.from, period.to);
        if (mine !== turn || !$("c-report")) return;
        all = got;
        const opts = new Map([...team.map(b => [b.id, b.title]), ...all.map(c => [c.barber_id, nameOf(c)])]);
        if (!opts.has(period.who)) period.who = "";
        $("c-who").innerHTML = `<option value="">Todos</option>` + [...opts].map(([id, n]) => `<option value="${esc(id)}" ${id === period.who ? "selected" : ""}>${esc(n)}</option>`).join("");
        draw();
      } catch (e) { if (mine === turn && $("c-sum")) $("c-sum").textContent = e.message; }
    };
    const pick = k => { period.k = k; if (k !== "custom") [period.from, period.to] = range(k); $("c-per").value = k; $("c-from").value = period.from; $("c-to").value = period.to; load(); };
    $("c-per").onchange = e => pick(e.target.value);
    $("c-from").onchange = $("c-to").onchange = () => { period.from = $("c-from").value; period.to = $("c-to").value; pick("custom"); };
    $("c-who").onchange = e => { period.who = e.target.value; draw(); };
    $("c-print").onclick = () => { draw(true); window.print(); };
    $("c-csv").onclick = () => excel(`cortes-${period.from}-a-${period.to}`, [["Fecha", "Barbero", "Tipo de corte", "Precio"], ...L.map(c => [dmy(c.day), nameOf(c), c.service, Number(c.price).toFixed(2)])]);
    $("c-report").onclick = e => {
      const b = e.target.closest("[data-cut]"); if (!b) return;
      const c = all.find(x => String(x.id) === b.dataset.cut);
      confirmDelete(`${c.service} de ${nameOf(c)} (${soles(c.price)})`, () => A.remove("cuts", c.id));
    };
    pick(period.k);
  }
  let lastBarber = ""; // para anotar varios cortes seguidos del mismo barbero
  function cutForm() {
    const T = team.filter(b => b.active), M = menu.filter(s => s.active), today = DB.now().date;
    if (!T.length || !M.length) return toast("Primero añade al menos un barbero y un servicio visibles.");
    const opts = (L, sel, text) => `<option value="">Elige…</option>` + L.map(r => `<option value="${esc(r.id)}" ${r.id === sel ? "selected" : ""}>${esc(text(r))}</option>`).join("");
    modal("Añadir corte", `<form id="f"><label>Barbero<select name="barber" required>${opts(T, lastBarber, r => r.title)}</select></label>
      <label>Tipo de corte<select name="service" required>${opts(M, "", r => r.title)}</select><small>Son los de la sección Servicios.</small></label>
      <label>Precio cobrado (${esc(S.currency)})<input name="price" type="number" min="0" max="99999999" step="0.01" inputmode="decimal" required><small>Se llena con el precio del servicio. Cámbialo si cobraste otro monto.</small></label>
      ${isAdmin ? `<label>Fecha<input name="day" type="date" max="${today}" value="${today}" required></label>` : ""}
      <p class="err" role="alert"></p><div class="two"><button class="btn">Guardar</button><button class="btn line" type="button" id="cancel">Cancelar</button></div></form>`);
    const f = $("f"), el = f.elements, btn = f.querySelector(".btn");
    el.service.onchange = () => { el.price.value = M.find(s => s.id === el.service.value)?.price ?? ""; };
    $("cancel").onclick = () => dlg.close();
    f.onsubmit = async e => {
      e.preventDefault(); f.querySelector(".err").textContent = ""; btn.disabled = true;
      try {
        await A.addCut({ barber_id: el.barber.value, service_id: el.service.value, price: Number(el.price.value), day: isAdmin ? el.day.value : today });
        lastBarber = el.barber.value;
        dlg.close(); toast("Corte registrado"); if (tab === "cuts") cuts();
      } catch (x) { f.querySelector(".err").textContent = x.message; } finally { btn.disabled = false; }
    };
  }

  // ---------- Clientes ----------
  // Recuerda en este navegador, durante 30 días, a quién se le abrió cada mensaje. Solo guarda ids, no datos personales.
  const SENT = "cuares_sent";
  const sentAll = () => {
    const out = {}, min = Date.now() - 30 * 864e5;
    try { for (const [m, ids] of Object.entries(JSON.parse(localStorage.getItem(SENT)) || {})) { const live = Object.entries(ids).filter(x => x[1] > min); if (live.length) out[m] = Object.fromEntries(live); } } catch { /* se empieza de nuevo */ }
    return out;
  };
  const sentTo = msg => sentAll()[msg.trim()] || {};
  const markSent = (msg, id, on = true) => {
    const all = sentAll(), ids = all[msg.trim()] ||= {};
    if (on) ids[id] = Date.now(); else delete ids[id];
    try { localStorage.setItem(SENT, JSON.stringify(all)); } catch { /* solo se pierde el recordatorio */ }
  };
  const openChat = (c, msg) => { // reutiliza una sola pestaña de WhatsApp
    const w = window.open(wa(S, c.phone, msg), "cuares_wa");
    if (!w) { toast("El navegador bloqueó la ventana. Permite las ventanas emergentes de esta página."); return false; }
    try { w.opener = null; } catch { /* ya es de otro sitio */ }
    markSent(msg, c.id); return true;
  };

  function chain(targets, msg, group) {
    const done = sentTo(msg), again = targets.filter(c => done[c.id]).length;
    let queue = [], n = 0, opened = 0, hist = [];
    const quote = `<p class="quote">${esc(msg)}</p>`;
    const start = () => {
      modal("Enviar en cadena", `<form id="ch"><p><b>${targets.length}</b> ${targets.length === 1 ? "cliente acepta" : "clientes aceptan"} promociones en «${esc(group)}». Recibirán este mensaje:</p>${quote}
        ${again ? `<label class="chk"><input type="checkbox" name="again">Incluir también a los ${again} que ya abriste con este mensaje</label>` : ""}
        <p>Se abre un chat a la vez. En cada uno pulsa enviar en WhatsApp y vuelve aquí para seguir.</p><p class="err" role="alert"></p>
        <div class="two"><button class="btn">Empezar</button><button class="btn line" type="button" id="ch-x">Cancelar</button></div></form>`);
      $("ch-x").onclick = () => dlg.close();
      $("ch").onsubmit = e => {
        e.preventDefault();
        queue = targets.filter(c => e.target.elements.again?.checked || !done[c.id]);
        if (!queue.length) return void (e.target.querySelector(".err").textContent = "Ya abriste el chat de todos con este mensaje. Marca la casilla para repetirlo.");
        step();
      };
    };
    const step = () => {
      const c = queue[n];
      if (!c) {
        modal("Terminaste", `<form><p>Abriste <b>${opened}</b> de ${queue.length} chats.</p><div class="two"><button class="btn" type="button" id="ch-x">Listo</button>${hist.length ? `<button class="btn line" type="button" id="ch-back">Volver al anterior</button>` : ""}</div></form>`);
      } else {
        modal(`Cliente ${n + 1} de ${queue.length}`, `<form id="ch"><progress max="${queue.length}" value="${n}" aria-label="Avance"></progress><h3>${esc(c.phone)}</h3>${quote}
          <div class="two"><button class="btn">Abrir WhatsApp</button><button class="btn line" type="button" id="ch-skip">Saltar</button></div>
          <div class="two">${hist.length ? `<button class="btn line" type="button" id="ch-back">Volver al anterior</button>` : ""}<button class="btn line" type="button" id="ch-x">Terminar</button></div></form>`);
        const next = did => { hist.push(did); if (did) opened++; n++; step(); };
        $("ch").onsubmit = e => { e.preventDefault(); if (openChat(c, msg)) next(true); };
        $("ch-skip").onclick = () => next(false);
        $("ch").querySelector(".btn").focus();
      }
      $("ch-x").onclick = () => dlg.close();
      if ($("ch-back")) $("ch-back").onclick = () => { n--; if (hist.pop()) { opened--; markSent(msg, queue[n].id, false); } step(); };
    };
    start();
  }

  function customerForm(c) {
    modal("Editar cliente", `<form id="f" autocomplete="off"><label>Celular<input name="phone" type="tel" inputmode="numeric" maxlength="11" required value="${esc(c.phone)}"><small>Si lo cambias, entrará con el número nuevo y su mismo PIN.</small></label>
      <label>Fecha de nacimiento<input name="birth" type="date" min="1900-01-02" max="${DB.now().date}" required value="${esc(c.birth_date)}"></label>
      <label class="chk"><input type="checkbox" name="promos" ${c.promos ? "checked" : "disabled"}>Acepta promociones</label><small>Puedes quitarlas si te lo pide. Solo el cliente puede activarlas, desde «Mi cuenta».</small>
      <label class="chk"><input type="checkbox" name="active" ${c.active === false ? "" : "checked"}>Puede entrar a su cuenta</label><small>Desmárcalo para suspenderla sin borrarla.</small>
      <p class="err" role="alert"></p><div class="two"><button class="btn">Guardar</button><button class="btn line" type="button" id="cancel">Cancelar</button></div></form>`);
    const f = $("f"), el = f.elements, err = f.querySelector(".err"), btn = f.querySelector(".btn");
    $("cancel").onclick = () => dlg.close();
    f.onsubmit = async e => {
      e.preventDefault(); err.textContent = "";
      const phone = digits(el.phone.value);
      if (!/^9\d{8}$/.test(phone)) return void (err.textContent = "El celular debe tener 9 números y empezar con 9.");
      btn.disabled = true;
      try {
        await A.updateCustomer(c.id, { phone, birth_date: el.birth.value, promos: el.promos.checked, active: el.active.checked });
        const who = $("who").value, q = $("q").value;
        dlg.close(); toast("Cliente guardado"); await open("customers");
        if ($("who")) { $("who").value = who; $("q").value = q; $("who").onchange(); } // conserva el filtro
      } catch (x) { err.textContent = x.message; } finally { btn.disabled = false; }
    };
  }

  // PIN olvidado: se envía al celular de la cuenta, así solo lo recibe su dueño
  function resetPin(c) {
    modal("Restablecer PIN", `<form id="rp"><p>Se creará un PIN nuevo para <b>${esc(c.phone)}</b>. El anterior dejará de funcionar y se cerrarán sus sesiones.</p>
      <p class="err" role="alert"></p><div class="two"><button class="btn">Crear PIN nuevo</button><button class="btn line" type="button" id="rp-x">Cancelar</button></div></form>`);
    const f = $("rp"), btn = f.querySelector(".btn");
    $("rp-x").onclick = () => dlg.close();
    f.onsubmit = async e => {
      e.preventDefault(); btn.disabled = true;
      try {
        const pin = await A.resetPin(c.id), msg = `Hola, te saluda ${S.name}. Tu PIN nuevo para entrar a la web es ${pin}. Cámbialo en «Mi cuenta» y no lo compartas.`;
        modal("PIN nuevo", `<div><p>El PIN de <b>${esc(c.phone)}</b> es:</p><p style="font-size:32px;font-weight:700;letter-spacing:.15em">${esc(pin)}</p>
          <p>Envíalo solo a ese número. No se volverá a mostrar.</p><div class="two"><a class="btn" target="_blank" rel="noopener" href="${esc(wa(S, c.phone, msg))}">Enviar por WhatsApp</a><button class="btn line" type="button" id="rp-x">Listo</button></div></div>`);
        $("rp-x").onclick = () => dlg.close();
      } catch (x) { f.querySelector(".err").textContent = x.message; btn.disabled = false; }
    };
  }

  function customers() {
    const posts = rows.filter(p => p.active);
    $("view").innerHTML = `<div class="filters"><label>Mostrar<select id="who"><option value="all">Todos</option><option value="today">Cumplen años hoy</option><option value="month">Cumplen años este mes</option><option value="promos">Aceptan promociones</option><option value="off">Suspendidos</option></select></label>
      <label>Buscar por celular<input id="q" type="tel" inputmode="numeric"></label></div>
      <label>Plantilla del mensaje<select id="tpl"><option value="">Saludo de cumpleaños</option>${posts.map((p, i) => `<option value="${i}">${esc(KINDS[p.kind])}: ${esc(p.title)}</option>`).join("")}</select></label>
      <label style="display:block;margin-top:14px">Mensaje<textarea id="msg"></textarea><small>Al pulsar «Enviar» se abre WhatsApp con este mensaje escrito. Solo puedes escribir a quienes aceptaron promociones.</small></label>
      <button class="btn" type="button" id="chain" style="margin-top:14px"></button>
      <p id="count" style="margin:18px 0 4px;font-weight:700"></p><div id="people"></div>`;
    const tpl = () => {
      const p = posts[$("tpl").value];
      $("msg").value = $("tpl").value === "" ? `¡Feliz cumpleaños! Te saluda ${S.name}. Entra hoy a tu cuenta en nuestra web para ver tu regalo.` : `Hola, te saluda ${S.name}.\n\n*${p.title}*\n${p.description}`;
    };
    const canSend = c => c.promos && c.active !== false;
    const day = v => v ? when.format(new Date(v)).slice(0, 10) : "sin dato";
    let ready = [];
    const draw = () => {
      const w = $("who").value, q = digits($("q").value), mm = DB.now().date.slice(5, 7);
      const L = people.filter(c => (w === "all" || (w === "off" && c.active === false) || (w === "promos" && c.promos) || (w === "month" && c.birth_date.slice(5, 7) === mm) || (w === "today" && DB.isBirthday(c.birth_date.slice(5)))) && c.phone.includes(q));
      ready = L.filter(canSend);
      const msg = $("msg").value, sent = sentTo(msg);
      $("chain").textContent = `Enviar en cadena (${ready.length})`; $("chain").disabled = !ready.length || !msg.trim();
      $("count").textContent = `${L.length} de ${people.length} clientes${L.length > 200 ? " (se muestran 200; usa el buscador)" : ""}`;
      $("people").innerHTML = L.slice(0, 200).map(c => `<div class="rowi noimg${c.active === false ? " off" : ""}"><div class="inf"><h3>${esc(c.phone)}</h3><p>${c.active === false ? "<b>Cuenta suspendida</b> · " : ""}Nació el ${esc(dmy(c.birth_date))} · ${c.promos ? "acepta promociones" : "no acepta promociones"}<br>Se registró el ${esc(day(c.created_at))} · entró por última vez el ${esc(day(c.last_login_at))}</p></div>
        <div class="acts"><button type="button" data-send="${esc(c.id)}" ${canSend(c) ? "" : "disabled"}>${sent[c.id] ? "Abierto ✓" : "Enviar WhatsApp"}</button><button type="button" data-edit="${esc(c.id)}">Editar</button><button type="button" data-pin="${esc(c.id)}">Restablecer PIN</button><button type="button" class="del" data-drop="${esc(c.id)}">Eliminar</button></div></div>`).join("") || "<p>No hay clientes en este filtro.</p>";
    };
    $("tpl").onchange = () => { tpl(); draw(); }; $("who").onchange = $("q").oninput = $("msg").oninput = draw; tpl(); draw();
    $("chain").onclick = () => chain(ready, $("msg").value, $("who").selectedOptions[0].textContent + ($("q").value ? `, búsqueda ${$("q").value}` : ""));
    dlg.onclose = () => { if ($("chain")) draw(); };
    $("people").onclick = e => {
      const s = e.target.closest("[data-send]"), d = e.target.closest("[data-drop]"), r = e.target.closest("[data-pin]");
      const m = e.target.closest("[data-edit]");
      if (m) customerForm(people.find(c => c.id === m.dataset.edit));
      if (r) resetPin(people.find(c => c.id === r.dataset.pin));
      if (s && openChat(people.find(c => c.id === s.dataset.send), $("msg").value)) s.textContent = "Abierto ✓";
      if (d) { const c = people.find(x => x.id === d.dataset.drop); confirmDelete(`la cuenta de ${c.phone}`, () => A.remove("customers", c.id)); }
    };
  }

  // ---------- Configuración ----------
  function settings() {
    const i = (k, l, x = "", help = "") => `<label>${l}<input name="${k}" value="${esc(S[k])}" ${x}>${help && `<small>${help}</small>`}</label>`;
    const a = (k, l) => `<label>${l}<textarea name="${k}">${esc(S[k])}</textarea></label>`;
    const link = `type="url" pattern="https://.*" placeholder="https://"`;
    $("view").innerHTML = `<form id="fs">
      <div class="set"><h2>Logo y contacto</h2>${picker("logo_url", "Logo (mejor en PNG con fondo transparente)", S.logo_url)}
        <div class="g2">${i("name", "Nombre", "required maxlength=60")}${i("country_code", "Código de país", `required inputmode="numeric" maxlength="4"`, "Perú: 51")}
        ${i("whatsapp", "Celular de WhatsApp", `type="tel" inputmode="numeric" maxlength="15"`, "Aquí llegarán las reservas y pedidos.")}${i("currency", "Moneda", "required maxlength=5")}</div>
        ${i("address", "Dirección", "maxlength=200", "Con distrito y ciudad, para que el mapa la encuentre.")}</div>
      <div class="set"><h2>Horarios</h2>${[1, 2, 3, 4, 5, 6, 0].map(d => `<div class="day"><b>${DAYS[d]}</b><label class="chk"><input type="checkbox" name="on${d}" ${S.hours[d].closed ? "" : "checked"}>Abierto</label>
        <input type="time" name="o${d}" value="${esc(S.hours[d].open)}" required aria-label="${DAYS[d]}: abre"><input type="time" name="c${d}" value="${esc(S.hours[d].close)}" required aria-label="${DAYS[d]}: cierra"></div>`).join("")}</div>
      <div class="set"><h2>Portada</h2>${i("hero_title", "Título", "required maxlength=90")}${a("hero_text", "Texto")}${picker("hero_image", "Imagen de portada", S.hero_image)}</div>
      <div class="set"><h2>Sobre la barbería</h2>${i("about_title", "Título", "required maxlength=90")}${a("about_text", "Descripción")}${picker("about_image", "Imagen", S.about_image)}</div>
      <div class="set"><h2>Redes sociales</h2><div class="g2">${i("instagram", "Instagram", link)}${i("facebook", "Facebook", link)}${i("tiktok", "TikTok", link)}</div></div>
      <div class="save"><p class="err" role="alert"></p><button class="btn">Guardar cambios</button></div></form>`;
    const f = $("fs"), err = f.querySelector(".err"), btn = f.querySelector(".btn");
    preview(f);
    f.onsubmit = async e => {
      e.preventDefault(); err.textContent = "";
      const n = { ...S }, old = [];
      for (const k of ["name", "country_code", "whatsapp", "currency", "address", "hero_title", "hero_text", "about_title", "about_text", "instagram", "facebook", "tiktok"]) n[k] = f.elements[k].value.trim();
      n.country_code = digits(n.country_code); n.whatsapp = digits(n.whatsapp);
      n.hours = S.hours.map((_, d) => ({ open: f.elements["o" + d].value, close: f.elements["c" + d].value, closed: !f.elements["on" + d].checked }));
      const bad = n.hours.findIndex(h => !h.closed && h.close <= h.open);
      if (bad >= 0) return void (err.textContent = `${DAYS[bad]}: la hora de cierre debe ser posterior a la de apertura.`);
      btn.disabled = true; btn.textContent = "Guardando…";
      try {
        for (const k of ["logo_url", "hero_image", "about_image"]) if (f.elements[k].files[0]) { old.push(S[k]); n[k] = await A.upload(f.elements[k].files[0]); }
        await A.saveSettings(n); S = n;
        old.forEach(u => A.dropImage(u).catch(console.error));
        toast("Guardado. Ya se ve en la página."); settings();
      } catch (x) { err.textContent = x.message; btn.disabled = false; btn.textContent = "Guardar cambios"; }
    };
  }

  // ---------- Colaboradores ----------
  function staff() {
    $("view").innerHTML = `<p style="padding:14px 0">Pueden crear, editar y ocultar contenido. No pueden eliminar ni ver clientes, configuración, colaboradores o auditoría.</p>` +
      (rows.map((c, i) => `<div class="rowi noimg${c.active ? "" : " off"}"><div class="inf"><h3>${esc(c.name)}</h3><p>${esc(c.email)} · ${c.active ? "con acceso" : "sin acceso"}</p></div>
        <div class="acts"><button type="button" data-staff="${i}">Editar</button><button type="button" class="del" data-fire="${i}">Eliminar</button></div></div>`).join("") || `<p class="empty">Aún no hay colaboradores.</p>`);
    $("view").querySelectorAll("[data-staff]").forEach(b => b.onclick = () => staffForm(rows[b.dataset.staff]));
    $("view").querySelectorAll("[data-fire]").forEach(b => b.onclick = () => { const c = rows[b.dataset.fire]; confirmDelete(`a ${c.name} (${c.email})`, () => A.staff("delete", { id: c.user_id })); });
  }
  function staffForm(c) {
    modal(c ? "Editar colaborador" : "Añadir colaborador", `<form id="f" autocomplete="off"><label>Nombre<input name="name" required maxlength="80" value="${esc(c?.name)}"></label>
      <label>Correo<input name="email" type="email" required autocomplete="off" value="${esc(c?.email)}"><small>Con este correo entrará al panel.</small></label>
      <label>${c ? "Contraseña nueva (opcional)" : "Contraseña"}<input name="password" type="password" autocomplete="new-password" minlength="10" maxlength="72" ${c ? "" : "required"}><small>Mínimo 10 caracteres. ${c ? "Déjala vacía para no cambiarla." : "Entrégasela en persona o por un medio privado."}</small></label>
      ${c ? `<label class="chk"><input type="checkbox" name="active" ${c.active ? "checked" : ""}>Puede entrar al panel</label>` : ""}
      <p class="err" role="alert"></p><div class="two"><button class="btn">Guardar</button><button class="btn line" type="button" id="cancel">Cancelar</button></div></form>`);
    const f = $("f"), el = f.elements, err = f.querySelector(".err"), btn = f.querySelector(".btn");
    $("cancel").onclick = () => dlg.close();
    f.onsubmit = async e => {
      e.preventDefault(); err.textContent = ""; btn.disabled = true; btn.textContent = "Guardando…";
      try {
        await A.staff(c ? "update" : "create", { id: c?.user_id, name: el.name.value.trim(), email: el.email.value.trim().toLowerCase(), password: el.password.value, active: c ? el.active.checked : true });
        dlg.close(); toast("Colaborador guardado"); await open("collaborators");
      } catch (x) { err.textContent = x.message; } finally { btn.disabled = false; btn.textContent = "Guardar"; }
    };
  }

  // ---------- Auditoría ----------
  const ACTIONS = { crear: "Creó", modificar: "Modificó", eliminar: "Eliminó", consultar: "Consultó" };
  const LABELS = { title: "Título o nombre", active: "Visible o con acceso", sort: "Orden", available: "Disponible", email: "Correo", password_changed_at: "Contraseña cambiada",
    logo_url: "Logo", country_code: "Código de país", whatsapp: "WhatsApp", address: "Dirección", currency: "Moneda", hours: "Horarios", hero_title: "Título de portada", hero_text: "Texto de portada",
    hero_image: "Imagen de portada", about_title: "Título sobre la barbería", about_text: "Descripción de la barbería", about_image: "Imagen de la barbería", name: "Nombre", phone: "Celular", birth_date: "Fecha de nacimiento", promos: "Acepta promociones", barber: "Barbero", service: "Tipo de corte", day: "Fecha" };
  for (const T of Object.values(TABS)) for (const f of T.f || []) LABELS[f.k] ??= f.l.replace(" (opcional)", "");
  const when = new Intl.DateTimeFormat("es", { timeZone: window.CONFIG.timezone, day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" });
  const shown = (k, v) => {
    if (v == null || v === "") return "(vacío)";
    if (k === "hours" && Array.isArray(v)) return v.map((h, d) => `${DAYS[d].slice(0, 3)} ${h.closed ? "cerrado" : h.open + "–" + h.close}`).join(", ");
    if (k === "day") return dmy(v);
    if (k === "kind") return KINDS[v] || v;
    if (k === "password_changed_at") return when.format(new Date(v));
    return v === true ? "Sí" : v === false ? "No" : typeof v === "object" ? JSON.stringify(v) : String(v);
  };
  const details = r => Object.entries(r.changes).map(([k, v]) => `${LABELS[k] || k}: ${r.action === "modificar" ? `${shown(k, v.antes)} → ${shown(k, v.despues)}` : shown(k, v)}`);

  function audit() {
    const today = DB.now().date, d = new Date(today + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() - 29);
    const pick = (id, l, o) => `<label>${l}<select id="${id}"><option value="">Todos</option>${o.map(([v, n]) => `<option value="${esc(v)}">${esc(n)}</option>`).join("")}</select></label>`;
    $("view").innerHTML = `<div class="filters"><label>Desde<input type="date" id="a-from" value="${d.toISOString().slice(0, 10)}" max="${today}"></label><label>Hasta<input type="date" id="a-to" value="${today}" max="${today}"></label>
      ${pick("a-who", "Usuario", [])}${pick("a-act", "Acción", Object.entries(ACTIONS))}${pick("a-sec", "Sección", Object.entries(TABS).filter(([k]) => k !== "audit").map(([k, T]) => [k, T.n]))}</div>
      <div class="two noprint"><button class="btn" type="button" id="a-csv">Descargar para Excel</button><button class="btn line" type="button" id="a-print">Imprimir o guardar PDF</button></div>
      <p id="a-sum" class="sum" role="status"></p><div id="a-list"></div>`;
    let all = [], L = [], turn = 0;
    const draw = limit => {
      L = all.filter(r => (!$("a-who").value || r.actor === $("a-who").value) && (!$("a-act").value || r.action === $("a-act").value) && (!$("a-sec").value || r.section === $("a-sec").value));
      const n = a => L.filter(r => r.action === a).length;
      $("a-sum").textContent = `Del ${dmy($("a-from").value)} al ${dmy($("a-to").value)}: ${L.length} registros · ${n("crear")} creados · ${n("modificar")} modificados · ${n("eliminar")} eliminados · ${n("consultar")} consultas`;
      const cut = limit ? L.slice(0, limit) : L;
      $("a-list").innerHTML = cut.map(r => `<article class="log"><p><b>${esc(r.actor)}</b> <small>${esc(r.actor_role)} · ${esc(when.format(new Date(r.at)))}</small></p>
        <p>${ACTIONS[r.action] || esc(r.action)} en ${esc(TABS[r.section]?.n || r.section)}: <b>${esc(r.label)}</b></p>
        <ul>${details(r).map(t => `<li>${esc(t)}</li>`).join("")}</ul></article>`).join("") + (cut.length < L.length ? `<button class="btn line noprint" type="button" id="a-all">Mostrar los ${L.length}</button>` : "") || "<p>No hay cambios con estos filtros.</p>";
      if ($("a-all")) $("a-all").onclick = () => draw();
      $("a-csv").disabled = $("a-print").disabled = !L.length;
    };
    const fetchLog = async () => {
      const from = $("a-from").value, to = $("a-to").value, mine = ++turn;
      all = []; $("a-list").innerHTML = ""; $("a-csv").disabled = $("a-print").disabled = true;
      if (!from || !to || from > to) return void ($("a-sum").textContent = "Revisa las fechas: «Desde» debe ser anterior o igual a «Hasta».");
      $("a-sum").textContent = "Cargando…";
      try {
        const got = await A.audit(from, to);
        if (mine !== turn || !$("a-list")) return;
        all = got;
        const w = $("a-who").value, people = [...new Set(all.map(r => r.actor))].sort();
        $("a-who").innerHTML = `<option value="">Todos</option>` + people.map(p => `<option ${p === w ? "selected" : ""}>${esc(p)}</option>`).join("");
        draw(200);
      } catch (e) { if (mine === turn && $("a-sum")) $("a-sum").textContent = e.message; }
    };
    $("a-from").onchange = $("a-to").onchange = fetchLog;
    for (const id of ["a-who", "a-act", "a-sec"]) $(id).onchange = () => draw(200);
    $("a-print").onclick = () => { draw(); window.print(); };
    $("a-csv").onclick = () => excel(`auditoria-${$("a-from").value}-a-${$("a-to").value}`, [["Fecha", "Usuario", "Rol", "Acción", "Sección", "Elemento", "Detalle"],
      ...L.map(r => [when.format(new Date(r.at)), r.actor, r.actor_role, r.action, TABS[r.section]?.n || r.section, r.label, details(r).join(" | ")])]);
    fetchLog();
  }

  // ---------- Navegación ----------
  async function open(t) {
    tab = t; const T = TABS[t];
    $("title").textContent = T.n;
    $("add").hidden = !T.one; if (T.one) $("add").textContent = `Añadir ${T.one}`;
    document.querySelectorAll("#tabs button").forEach(b => {
      if (b.dataset.t !== t) return b.removeAttribute("aria-current");
      b.setAttribute("aria-current", "page");
      b.parentElement.scrollLeft = b.offsetLeft - b.parentElement.offsetLeft - 40; // visible en móvil
    });
    try {
      const got = await (T.load ? T.load() : A.list(t));
      if (tab !== t) return; // el usuario ya cambió de sección
      if (T.show) T.show(got);
      else { rows = got; list(); }
    } catch (e) { if (tab === t) $("view").innerHTML = `<p class="err" style="padding:24px 0">${esc(e.message)}</p>`; }
  }
  $("tabs").onclick = e => { const b = e.target.closest("button"); if (b) { $("view").innerHTML = ""; open(b.dataset.t); } };
  $("add").onclick = () => tab === "collaborators" ? staffForm(null) : tab === "cuts" ? cutForm() : edit(null);

  async function start() {
    let s = null;
    try { s = await A.session(); } catch (e) { toast(e.message); }
    const ready = s && !s.mfa;
    $("login").hidden = !!ready; $("app").hidden = !ready;
    $("f-login").hidden = !!s; $("f-mfa").hidden = !s?.mfa;
    if (s?.mfa) return mfa();
    if (!s) return;
    isAdmin = s.role === "admin";
    $("tabs").innerHTML = Object.entries(TABS).filter(([k]) => allowed(k)).map(([k, T]) => `<button type="button" data-t="${k}">${T.n}</button>`).join("");
    $("me").textContent = DB.demo ? "" : `${s.email} · ${s.role}`;
    $("demo").hidden = !DB.demo; $("out").hidden = DB.demo;
    try { S = await A.settings(); } catch (e) { toast(e.message); }
    const h = location.hash.slice(1);
    open(allowed(h) ? h : "posts");
  }
  async function mfa() {
    const f = $("f-mfa"), err = f.querySelector(".err"), b = f.querySelector(".btn");
    err.textContent = ""; b.disabled = true;
    try {
      const m = await A.mfaStart();
      $("mfa-new").hidden = !m.qr;
      if (m.qr) { $("mfa-qr").src = m.qr; $("mfa-secret").textContent = m.secret; }
      b.disabled = false; f.code.focus();
      f.onsubmit = async e => {
        e.preventDefault(); err.textContent = ""; b.disabled = true;
        try { await A.mfaVerify(m.id, digits(f.code.value)); f.reset(); $("mfa-qr").removeAttribute("src"); $("mfa-secret").textContent = ""; await start(); }
        catch (x) { err.textContent = x.message; } finally { b.disabled = false; }
      };
    } catch (x) { err.textContent = x.message; }
  }
  $("out").onclick = $("mfa-out").onclick = async () => { await A.signOut(); location.reload(); };
  $("f-login").onsubmit = async e => {
    e.preventDefault();
    const f = e.target, err = f.querySelector(".err"), b = f.querySelector(".btn");
    err.textContent = ""; b.disabled = true;
    try { await A.signIn(f.email.value.trim(), f.password.value); f.reset(); await start(); } catch (x) { err.textContent = x.message; } finally { b.disabled = false; }
  };
  start();
})();
