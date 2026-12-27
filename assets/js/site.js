(() => {
  const { esc, safeImg, money, digits, wa } = UI;
  const $ = id => document.getElementById(id);
  const DAYS = ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"];
  const KIND = { promocion: "Promoción", novedad: "Novedad" };
  let site = null, me = null, cat = "", cart = {};
  try { cart = JSON.parse(localStorage.getItem("cuares_cart")) || {}; } catch { cart = {}; }

  let toastTimer;
  const toast = t => { const e = $("toast"); e.textContent = t; e.classList.add("on"); clearTimeout(toastTimer); toastTimer = setTimeout(() => e.classList.remove("on"), 3200); };
  const img = (u, alt = "") => safeImg(u) ? `<img src="${esc(u)}" alt="${esc(alt)}" loading="lazy">` : "";
  const cur = () => site.settings.currency;

  function openWa(text) {
    if (!site) return;
    const s = site.settings;
    if (!digits(s.whatsapp)) return toast("La barbería aún no configuró su número de WhatsApp.");
    const url = wa(s, s.whatsapp, text), w = window.open(url, "_blank");
    if (w) w.opener = null; else location.href = url; // iOS puede bloquear la ventana nueva
  }

  // ---------- Pintar la página ----------
  function hoursText(h) { return h.closed ? "Cerrado" : `${h.open} – ${h.close}`; }
  function status() {
    if (!site) return;
    const n = DB.now(), H = site.settings.hours, h = H[n.day], e = $("status");
    const open = !h.closed && n.time >= h.open && n.time < h.close;
    e.classList.toggle("open", open);
    if (open) return void (e.textContent = `Abierto ahora, hasta las ${h.close}`);
    if (!h.closed && n.time < h.open) return void (e.textContent = `Cerrado. Abrimos hoy a las ${h.open}`);
    for (let i = 1; i <= 7; i++) {
      const d = (n.day + i) % 7;
      if (!H[d].closed) return void (e.textContent = `Cerrado. Abrimos ${i === 1 ? "mañana" : "el " + DAYS[d].toLowerCase()} a las ${H[d].open}`);
    }
    e.textContent = "Cerrado temporalmente";
  }
  const show = (section, on) => {
    $(section).hidden = !on;
    document.querySelector(`nav a[href="#${section}"]`).hidden = !on;
  };

  function products() {
    const cats = [...new Set(site.products.map(p => p.category).filter(Boolean))];
    if (!cats.includes(cat)) cat = "";
    $("cats").innerHTML = cats.length > 1 ? ["", ...cats].map(c => `<button type="button" data-cat="${esc(c)}" aria-pressed="${c === cat}">${esc(c || "Todo")}</button>`).join("") : "";
    const norm = t => t.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    const q = norm($("search").value.trim());
    const list = site.products.filter(p => (!cat || p.category === cat) && norm(`${p.title} ${p.description} ${p.category}`).includes(q));
    $("products-list").innerHTML = list.map(p => `<article class="item${p.in_stock ? "" : " out"}">
      <div class="im" data-tilt>${img(p.image_url, p.title)}</div><h3>${esc(p.title)}</h3><p>${esc(p.description)}</p>
      <div class="price">${esc(money(p.price, cur()))}${p.old_price > p.price && p.price != null ? `<s>${esc(money(p.old_price, cur()))}</s>` : ""}</div>
      <button class="btn" type="button" data-add="${esc(p.id)}" ${p.in_stock ? "" : "disabled"}>${p.in_stock ? "Añadir al pedido" : "Agotado"}</button></article>`).join("")
      || "<p>No encontramos productos con esa búsqueda.</p>";
  }

  function render() {
    const s = site.settings;
    document.title = `${s.name} | Barbería y artículos de barbería`;
    for (const id of ["logo", "logo2"]) $(id).src = safeImg(s.logo_url);
    $("logo").alt = s.name;
    $("hero-title").textContent = s.hero_title;
    $("hero-text").textContent = s.hero_text;
    $("hero-image").src = safeImg(s.hero_image);
    $("about-image").src = safeImg(s.about_image);
    $("about-title").textContent = s.about_title;
    $("about-text").textContent = s.about_text;
    status();

    show("promos", site.posts.length);
    $("posts-list").innerHTML = site.posts.map(p => `<article class="poster"><div class="im">${img(p.image_url)}</div>
      <div class="tx"><span class="kind">${KIND[p.kind] || ""}</span><h3>${esc(p.title)}</h3><p class="pre">${esc(p.description)}</p></div>
      <button class="btn" type="button" data-ask="${esc(p.title)}">Consultar por WhatsApp</button></article>`).join("");

    show("servicios", site.services.length);
    $("services-list").innerHTML = site.services.map(v => `<li><button type="button" data-book="${esc(v.title)}"><strong>${esc(v.title)}</strong>
      <b class="pr">${esc(money(v.price, cur()))}</b><span>${esc(v.description)}</span><span>${v.minutes ? esc(v.minutes) + " min" : ""}</span></button></li>`).join("");

    show("productos", site.products.length);
    products();

    show("barberos", site.barbers.length);
    $("barbers-list").innerHTML = site.barbers.map(b => `<article class="mate${b.available ? "" : " off"}"><div class="im" data-tilt>${img(b.image_url, b.title)}</div>
      <h3>${esc(b.title)}</h3><p>${esc(b.description)}</p>
      <button class="btn" type="button" data-barber="${esc(b.title)}" ${b.available ? "" : "disabled"}>${b.available ? "Reservar" : "No disponible"}</button></article>`).join("");

    const pics = site.gallery.filter(g => safeImg(g.image_url));
    show("galeria", pics.length);
    $("gallery-list").innerHTML = pics.map(g => `<button type="button" data-shot="${esc(g.id)}" aria-label="Ampliar: ${esc(g.title)}">${img(g.image_url)}</button>`).join("");

    show("local", true);
    const today = DB.now().day;
    $("hours").innerHTML = [1, 2, 3, 4, 5, 6, 0].map(d => `<div class="${d === today ? "now" : ""}"><dt>${DAYS[d]}</dt><dd>${esc(hoursText(s.hours[d]))}</dd></div>`).join("");
    $("address").textContent = s.address || "Pronto publicaremos nuestra dirección.";
    const q = encodeURIComponent(s.address);
    // Solo se recarga el mapa si cambió la dirección
    if ($("map").dataset.q !== q) {
      $("map").dataset.q = q;
      $("map").innerHTML = q ? `<iframe title="Mapa" loading="lazy" referrerpolicy="no-referrer" src="https://maps.google.com/maps?q=${q}&output=embed"></iframe>
        <a href="https://www.google.com/maps/dir/?api=1&destination=${q}" target="_blank" rel="noopener">Cómo llegar</a>` : "";
    }
    $("foot-contact").textContent = [s.address, digits(s.whatsapp) && `WhatsApp +${digits(s.country_code)} ${s.whatsapp}`].filter(Boolean).join(" · ");
    $("social").innerHTML = ["instagram", "facebook", "tiktok"].filter(k => /^https:\/\//.test(s[k]))
      .map(k => `<a href="${esc(s[k])}" target="_blank" rel="noopener">${{ instagram: "Instagram", facebook: "Facebook", tiktok: "TikTok" }[k]}</a>`).join("");
    cartCount();
  }

  async function load() {
    try {
      site = await DB.site();
      $("load").hidden = true;
      render();
    } catch (e) {
      console.error(e);
      if (site) return; // se mantiene lo que ya se veía
      $("load").innerHTML = `No se pudo cargar la información.<br><button class="btn" type="button" id="retry">Reintentar</button>`;
      $("retry").onclick = load;
    }
  }

  // ---------- Ventanas ----------
  const dlg = $("dlg");
  function modal(title, html, big) {
    $("dlg-title").textContent = title; $("dlg-body").innerHTML = html;
    dlg.classList.toggle("big", !!big);
    if (!dlg.open) dlg.showModal();
  }
  $("dlg-x").onclick = () => dlg.close();
  dlg.addEventListener("click", e => { if (e.target === dlg) dlg.close(); });

  // Reserva
  function book(service = "", barber = "") {
    if (!site) return;
    const opts = (rows, sel, first) => `<option value="">${first}</option>` + rows.map(r => `<option ${r.title === sel ? "selected" : ""}>${esc(r.title)}</option>`).join("");
    modal("Reservar cita", `<form id="f-book">
      <label>Servicio<select name="service" required>${opts(site.services, service, "Elige un servicio")}</select></label>
      <label>Barbero<select name="barber">${opts(site.barbers.filter(b => b.available), barber, "Cualquiera disponible")}</select></label>
      <div class="two"><label>Día<input type="date" name="date" required min="${DB.now().date}" value="${DB.now().date}"></label>
      <label>Hora<select name="time" required></select></label></div>
      <p class="err" role="alert"></p>
      <button class="btn wide">Enviar por WhatsApp</button>
      <p class="note">La barbería te confirmará la hora por WhatsApp.</p></form>`);
    const f = $("f-book"), err = f.querySelector(".err");
    const slots = () => {
      const d = f.date.value, n = DB.now(); err.textContent = "";
      const out = [];
      if (d) {
        const h = site.settings.hours[new Date(d + "T12:00:00Z").getUTCDay()];
        if (!h.closed) {
          const m = t => +t.slice(0, 2) * 60 + +t.slice(3, 5);
          for (let t = m(h.open); t < m(h.close); t += 30) {
            const v = `${String(t / 60 | 0).padStart(2, "0")}:${String(t % 60).padStart(2, "0")}`;
            if (d > n.date || (d === n.date && v > n.time)) out.push(v);
          }
        }
        if (!out.length) err.textContent = h.closed ? "Ese día está cerrado. Elige otro." : "Ya no quedan horas ese día. Elige otro.";
      }
      f.time.innerHTML = `<option value="">Elige</option>` + out.map(v => `<option>${v}</option>`).join("");
    };
    f.date.onchange = slots; slots();
    f.onsubmit = e => {
      e.preventDefault();
      const [y, m, d] = f.date.value.split("-");
      openWa(`Hola ${site.settings.name}, quiero reservar una cita.\n\nServicio: ${f.service.value}\nBarbero: ${f.barber.value || "Cualquiera disponible"}\nDía: ${d}/${m}/${y}\nHora: ${f.time.value}`);
    };
  }

  // Pedido
  const lines = () => site.products.filter(p => p.in_stock && cart[p.id] > 0).map(p => ({ ...p, n: cart[p.id] }));
  const saveCart = () => { try { localStorage.setItem("cuares_cart", JSON.stringify(cart)); } catch { /* sin almacenamiento */ } cartCount(); };
  function cartCount() { $("cart-n").textContent = lines().reduce((a, p) => a + p.n, 0); }
  function showCart() {
    if (!site) return;
    const L = lines();
    if (!L.length) return modal("Tu pedido", `<div class="stack"><p>Aún no añadiste productos.</p><a class="btn" href="#productos" data-close>Ver productos</a></div>`);
    const total = L.reduce((a, p) => a + (Number(p.price) || 0) * p.n, 0), ask = L.some(p => p.price == null);
    modal("Tu pedido", L.map(p => `<div class="line-item">${img(p.image_url) || "<span></span>"}<div><b>${esc(p.title)}</b><br>${esc(money(p.price, cur()))}</div>
      <div class="qty"><button type="button" data-qty="${esc(p.id)}" data-d="-1" aria-label="Quitar uno de ${esc(p.title)}">−</button><b>${p.n}</b>
      <button type="button" data-qty="${esc(p.id)}" data-d="1" aria-label="Añadir uno de ${esc(p.title)}">+</button></div></div>`).join("") +
      `<div class="total"><span>Total</span><span>${esc(money(total, cur()))}${ask ? " + por consultar" : ""}</span></div>
      <button class="btn wide" type="button" id="send-cart">Pedir por WhatsApp</button>`);
    $("send-cart").onclick = () => openWa(`Hola ${site.settings.name}, quiero comprar:\n\n${L.map(p => `• ${p.n} x ${p.title} (${money(p.price, cur())} c/u)`).join("\n")}\n\nTotal: ${money(total, cur())}${ask ? " + productos por consultar" : ""}`);
  }

  // Cuenta: se entra con celular y PIN; para registrarse se añade la fecha de nacimiento
  const POLICY = "2026-12-27"; // cámbiala cuando cambie privacidad.html
  const onSubmit = (f, fn) => {
    const err = f.querySelector(".err"), btns = f.querySelectorAll("button");
    f.onsubmit = async e => {
      e.preventDefault(); err.textContent = ""; btns.forEach(b => b.disabled = true);
      try { await fn(); } catch (x) { err.textContent = x.message; } finally { btns.forEach(b => b.disabled = false); }
    };
  };
  const entered = async () => { await refreshMe(); if (me) profile(); };
  const phoneInput = v => `<label>Celular<input name="phone" type="tel" inputmode="numeric" autocomplete="username" maxlength="11" placeholder="9 dígitos" value="${esc(v)}" required></label>`;
  const pinInput = (name, label, auto) => `<label>${label}<input name="${name}" type="password" inputmode="numeric" autocomplete="${auto}" pattern="[0-9]{6}" title="6 números" maxlength="6" placeholder="6 números" required></label>`;
  const readPhone = f => {
    const phone = digits(f.phone.value);
    if (!/^9\d{8}$/.test(phone)) throw new Error("El celular debe tener 9 números y empezar con 9.");
    return phone;
  };
  const samePin = (a, b) => { if (a.value !== b.value) throw new Error("Los dos PIN no coinciden."); };
  function account() {
    if (me) return profile();
    signIn();
  }
  function signIn(phone = "") {
    modal("Entrar", `<form id="f-acc">${phoneInput(phone)}${pinInput("pin", "PIN", "current-password")}
      <p class="err" role="alert"></p><button class="btn wide">Entrar</button>
      <button class="btn line wide dark" type="button" id="go-new">Crear cuenta</button>
      <p class="note"><button class="link" type="button" id="forgot">Olvidé mi PIN</button></p></form>`);
    const f = $("f-acc");
    $("go-new").onclick = () => signUp(f.phone.value);
    $("forgot").onclick = () => site && openWa(`Hola ${site.settings.name}, olvidé el PIN de mi cuenta de la web. ¿Me ayudan a cambiarlo?`);
    onSubmit(f, async () => { await DB.login(readPhone(f), f.pin.value); await entered(); });
  }
  function signUp(phone = "") {
    modal("Crear cuenta", `<form id="f-new">${phoneInput(phone)}
      ${pinInput("pin", "Crea un PIN", "new-password")}${pinInput("pin2", "Repite el PIN", "new-password")}
      <label>Fecha de nacimiento<input name="birth" type="date" min="1900-01-02" max="${DB.now().date}" required></label>
      <p class="note">Solo para mayores de 18 años. No uses el PIN de tu banco ni de tu celular.</p>
      <label class="check"><input type="checkbox" name="consent" required><span>Acepto que la barbería guarde mi celular y fecha de nacimiento para gestionar mi cuenta, en servidores de Estados Unidos, según la <a href="privacidad.html" target="_blank" rel="noopener">política de privacidad</a>.</span></label>
      <label class="check"><input type="checkbox" name="promos"><span>Quiero recibir promociones y mi saludo de cumpleaños por WhatsApp (opcional).</span></label>
      <p class="err" role="alert"></p><button class="btn wide">Crear cuenta</button>
      <button class="btn line wide dark" type="button" id="go-in">Ya tengo cuenta</button></form>`);
    const f = $("f-new");
    $("go-in").onclick = () => signIn(f.phone.value);
    onSubmit(f, async () => {
      const phone = readPhone(f);
      samePin(f.pin, f.pin2);
      if (!DB.isAdult(f.birth.value)) throw new Error("Las cuentas son solo para mayores de 18 años.");
      await DB.register({ phone, pin: f.pin.value, birth: f.birth.value, consent: f.consent.checked, promos: f.promos.checked, policy: POLICY });
      await entered();
    });
  }
  function changePin() {
    modal("Cambiar PIN", `<form id="f-pin">${pinInput("old", "PIN actual", "current-password")}${pinInput("pin", "PIN nuevo", "new-password")}${pinInput("pin2", "Repite el PIN nuevo", "new-password")}
      <p class="err" role="alert"></p><button class="btn wide">Guardar PIN</button>
      <button class="btn line wide dark" type="button" id="pin-back">Volver</button></form>`);
    const f = $("f-pin");
    $("pin-back").onclick = profile;
    onSubmit(f, async () => { samePin(f.pin, f.pin2); await DB.changePin(f.old.value, f.pin.value); profile(); toast("PIN cambiado"); });
  }
  async function refreshMe() {
    me = await DB.me();
    $("open-account").textContent = me ? "Mi cuenta" : "Entrar";
    const b = $("birthday"); b.hidden = !me?.birthday;
    if (me?.birthday) b.innerHTML = `<div><h2>¡Feliz cumpleaños!</h2><p>${me.offers.length ? "Hoy tienes un regalo esperándote." : "Te deseamos un gran día."}</p></div>
      ${me.offers.length ? `<button class="btn" type="button" data-gift>Ver mi regalo</button>` : ""}`;
  }
  function profile() {
    const [m, d] = me.birth_md.split("-").map(Number);
    const when = new Intl.DateTimeFormat("es", { day: "numeric", month: "long", timeZone: "UTC" }).format(new Date(Date.UTC(2000, m - 1, d)));
    modal("Mi cuenta", `<div class="stack"><p>Celular terminado en <b>${esc(me.phone_end)}</b><br>Cumpleaños: <b>${when}</b></p>
      ${me.offers.map(o => `<div class="offer"><h3>${esc(o.title)}</h3><p class="pre">${esc(o.description)}</p><button class="btn line" type="button" data-ask="${esc(o.title)}">Usar por WhatsApp</button></div>`).join("")}
      ${me.birthday ? "" : "<p>Entra el día de tu cumpleaños para ver tus ofertas especiales.</p>"}
      <label class="check"><input type="checkbox" id="promos-on" ${me.promos ? "checked" : ""}><span>Recibir promociones por WhatsApp</span></label>
      <p class="note"><a href="privacidad.html" target="_blank" rel="noopener">Política de privacidad</a></p>
      <button class="btn line wide dark" type="button" id="new-pin">Cambiar PIN</button>
      <button class="btn wide" type="button" id="logout">Cerrar sesión</button></div>`);
    $("promos-on").onchange = async e => {
      const v = e.target.checked;
      try { await DB.setPromos(v); me.promos = v; toast("Preferencia guardada"); } catch (x) { e.target.checked = !v; toast(x.message); }
    };
    $("new-pin").onclick = changePin;
    $("logout").onclick = async () => {
      try { await DB.logout(); } catch (x) { console.error(x); }
      dlg.close(); await refreshMe(); toast("Sesión cerrada");
    };
  }

  // ---------- Eventos ----------
  $("open-account").onclick = () => account();
  $("open-cart").onclick = showCart;
  $("fab").onclick = () => site && openWa(`Hola ${site.settings.name}, tengo una consulta.`);
  $("search").oninput = () => site && products();
  const nav = $("nav"), burger = $("burger");
  const menu = on => { nav.classList.toggle("open", on); burger.setAttribute("aria-expanded", on); };
  burger.onclick = () => menu(!nav.classList.contains("open"));
  nav.onclick = () => menu(false);

  document.addEventListener("click", e => {
    const t = e.target.closest("[data-book],[data-barber],[data-ask],[data-cat],[data-add],[data-qty],[data-shot],[data-gift],[data-close]");
    if (!t) return;
    const D = t.dataset;
    if ("book" in D) book(D.book);
    else if ("barber" in D) book("", D.barber);
    else if ("ask" in D) openWa(`Hola ${site.settings.name}, quiero información sobre: ${D.ask}`);
    else if ("cat" in D) { cat = D.cat; products(); }
    else if ("add" in D) { cart[D.add] = (cart[D.add] || 0) + 1; saveCart(); toast("Añadido a tu pedido"); }
    else if ("qty" in D) { cart[D.qty] = Math.max(0, (cart[D.qty] || 0) + +D.d); if (!cart[D.qty]) delete cart[D.qty]; saveCart(); showCart(); }
    else if ("shot" in D) { const g = site.gallery.find(x => x.id === D.shot); modal(g.title, `<img class="shot" src="${esc(g.image_url)}" alt="${esc(g.title)}">`, true); }
    else if ("gift" in D) profile();
    else dlg.close();
  });

  // Movimiento: el poste gira con el scroll y las imágenes siguen al puntero
  if (!matchMedia("(prefers-reduced-motion:reduce)").matches) {
    let tick = false;
    addEventListener("scroll", () => {
      if (tick) return; tick = true;
      requestAnimationFrame(() => { document.documentElement.style.setProperty("--roll", scrollY * 0.6 + "px"); tick = false; });
    }, { passive: true });
    if (matchMedia("(hover:hover)").matches) {
      const pic = document.querySelector(".hero-pic");
      document.querySelector(".hero").addEventListener("pointermove", e => {
        pic.style.setProperty("--mx", (0.5 - e.clientX / innerWidth) * 22 + "px");
        pic.style.setProperty("--my", (0.5 - e.clientY / innerHeight) * 16 + "px");
      });
      document.addEventListener("pointermove", e => {
        const c = e.target.closest?.("[data-tilt]"); if (!c) return;
        const r = c.getBoundingClientRect();
        c.style.setProperty("--ry", ((e.clientX - r.left) / r.width - 0.5) * 14 + "deg");
        c.style.setProperty("--rx", (0.5 - (e.clientY - r.top) / r.height) * 14 + "deg");
      });
      document.addEventListener("pointerout", e => {
        const c = e.target.closest?.("[data-tilt]");
        if (c && !c.contains(e.relatedTarget)) { c.style.removeProperty("--rx"); c.style.removeProperty("--ry"); }
      });
    }
  }

  load();
  refreshMe().catch(console.error);
  DB.onChange(load);
  setInterval(status, 60000);
})();
