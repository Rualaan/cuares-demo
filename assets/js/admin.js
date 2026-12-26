(() => {
  const { esc, safeImg, money, digits, wa } = UI, A = DB.admin;
  const $ = id => document.getElementById(id);
  const DAYS = ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"];
  const KINDS = { promocion: "Promoción", novedad: "Novedad", cumple: "Regalo de cumpleaños" };
  const title = { k: "title", l: "Título", max: 120, req: true }, desc = { k: "description", l: "Descripción", t: "area" }, image = { k: "image_url", l: "Imagen", t: "img" };
  // Cada sección se describe aquí; la lista y el formulario se generan solos
  const TABS = {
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
    customers: { n: "Clientes" }, settings: { n: "Configuración" }
  };
  let tab = "posts", rows = [], S = {}, people = [];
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
    i.src = URL.createObjectURL(e.target.files[0]); i.hidden = false; i.nextElementSibling?.remove();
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
        <button type="button" data-a="edit">Editar</button><button type="button" class="del" data-a="del">Eliminar</button></div></div>`).join("")
      || `<div class="empty"><p>Aún no hay nada en esta sección.</p><button class="btn line" type="button" id="samples">Cargar ejemplos para empezar</button></div>`;
    if ($("samples")) $("samples").onclick = async e => { e.target.disabled = true; await attempt(() => A.loadSamples(tab), "Ejemplos cargados. Edítalos con tus datos."); open(tab); };
  }
  $("view").addEventListener("click", async e => {
    const b = e.target.closest("[data-a]"); if (!b) return;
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

  // ---------- Clientes ----------
  function customers() {
    const posts = rows.filter(p => p.active);
    $("view").innerHTML = `<div class="filters"><label>Mostrar<select id="who"><option value="today">Cumplen años hoy</option><option value="month">Cumplen años este mes</option><option value="promos">Aceptan promociones</option><option value="all">Todos</option></select></label>
      <label>Buscar por celular o DNI<input id="q" inputmode="numeric"></label></div>
      <label>Plantilla del mensaje<select id="tpl"><option value="">Saludo de cumpleaños</option>${posts.map((p, i) => `<option value="${i}">${esc(KINDS[p.kind])}: ${esc(p.title)}</option>`).join("")}</select></label>
      <label style="display:block;margin-top:14px">Mensaje<textarea id="msg"></textarea><small>Al pulsar «Enviar» se abre WhatsApp con este mensaje escrito. Solo puedes escribir a quienes aceptaron promociones.</small></label>
      <p id="count" style="margin:18px 0 4px;font-weight:700"></p><div id="people"></div>`;
    const tpl = () => {
      const p = posts[$("tpl").value];
      $("msg").value = $("tpl").value === "" ? `¡Feliz cumpleaños! Te saluda ${S.name}. Entra hoy a tu cuenta en nuestra web para ver tu regalo.` : `Hola, te saluda ${S.name}.\n\n*${p.title}*\n${p.description}`;
    };
    const draw = () => {
      const w = $("who").value, q = digits($("q").value), mm = DB.now().date.slice(5, 7);
      const L = people.filter(c => (w === "all" || (w === "promos" && c.promos) || (w === "month" && c.birth_date.slice(5, 7) === mm) || (w === "today" && DB.isBirthday(c.birth_date.slice(5)))) && (c.phone.includes(q) || c.dni.includes(q)));
      $("count").textContent = `${L.length} de ${people.length} clientes${L.length > 200 ? " (se muestran 200; usa el buscador)" : ""}`;
      $("people").innerHTML = L.slice(0, 200).map(c => `<div class="rowi noimg"><div><h3>${esc(c.phone)}</h3><p>DNI ${esc(c.dni)} · nació el ${esc(dmy(c.birth_date))} · ${c.promos ? "acepta promociones" : "no acepta promociones"}</p></div>
        <div class="acts"><button type="button" data-send="${esc(c.id)}" ${c.promos ? "" : "disabled"}>Enviar WhatsApp</button><button type="button" class="del" data-drop="${esc(c.id)}">Eliminar</button></div></div>`).join("") || "<p>No hay clientes en este filtro.</p>";
    };
    $("tpl").onchange = tpl; $("who").onchange = draw; $("q").oninput = draw; tpl(); draw();
    $("people").onclick = e => {
      const s = e.target.closest("[data-send]"), d = e.target.closest("[data-drop]");
      if (s) { window.open(wa(S, people.find(c => c.id === s.dataset.send).phone, $("msg").value), "_blank", "noopener"); s.textContent = "Abierto ✓"; }
      if (d) { const c = people.find(x => x.id === d.dataset.drop); confirmDelete(`la cuenta ${c.phone}`, () => A.remove("customers", c.id)); }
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

  // ---------- Navegación ----------
  async function open(t) {
    tab = t; const T = TABS[t];
    $("title").textContent = T.n;
    $("add").hidden = !T.f; if (T.f) $("add").textContent = `Añadir ${T.one}`;
    document.querySelectorAll("#tabs button").forEach(b => {
      if (b.dataset.t !== t) return b.removeAttribute("aria-current");
      b.setAttribute("aria-current", "page");
      b.parentElement.scrollLeft = b.offsetLeft - b.parentElement.offsetLeft - 40; // visible en móvil
    });
    try {
      const got = await (t === "settings" ? A.settings() : t === "customers" ? Promise.all([A.customers(), A.list("posts")]) : A.list(t));
      if (tab !== t) return; // el usuario ya cambió de sección
      if (t === "settings") { S = got; settings(); }
      else if (t === "customers") { [people, rows] = got; customers(); }
      else { rows = got; list(); }
    } catch (e) { if (tab === t) $("view").innerHTML = `<p class="err" style="padding:24px 0">${esc(e.message)}</p>`; }
  }
  $("tabs").innerHTML = Object.entries(TABS).map(([k, T]) => `<button type="button" data-t="${k}">${T.n}</button>`).join("");
  $("tabs").onclick = e => { const b = e.target.closest("button"); if (b) { $("view").innerHTML = ""; open(b.dataset.t); } };
  $("add").onclick = () => edit(null);

  async function start() {
    let s = null;
    try { s = await A.session(); } catch (e) { toast(e.message); }
    $("login").hidden = !!s; $("app").hidden = !s;
    if (!s) return;
    $("demo").hidden = !DB.demo; $("out").hidden = DB.demo;
    try { S = await A.settings(); } catch (e) { toast(e.message); }
    open(TABS[location.hash.slice(1)] ? location.hash.slice(1) : "posts");
  }
  $("out").onclick = async () => { await A.signOut(); location.reload(); };
  $("f-login").onsubmit = async e => {
    e.preventDefault();
    const f = e.target, err = f.querySelector(".err"), b = f.querySelector(".btn");
    err.textContent = ""; b.disabled = true;
    try { await A.signIn(f.email.value.trim(), f.password.value); f.reset(); await start(); } catch (x) { err.textContent = x.message; } finally { b.disabled = false; }
  };
  start();
})();
