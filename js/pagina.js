/* Vektro: comportamiento de la página. Sin librerías.
   Regla de la casa: cada animación pasa una sola vez y queda fija. Al volver a subir no se deshace nada. */
(() => {
  "use strict";
  const raiz = document.documentElement;
  const $ = (s, d = document) => d.querySelector(s), $$ = (s, d = document) => [...d.querySelectorAll(s)];
  const espera = (ms) => new Promise((r) => setTimeout(r, ms));
  let quieta = raiz.classList.contains("quieta");
  const animar = (el, cuadros, op) => { if (quieta || !el.animate) return { finished: Promise.resolve() }; const a = el.animate(cuadros, op); a.finished.catch(() => {}); return a; };
  const crear = (etq, props = {}, ...hijos) => {
    const n = document.createElement(etq);
    for (const [k, v] of Object.entries(props)) k === "text" ? (n.textContent = v) : n.setAttribute(k, v);
    n.append(...hijos.filter((h) => h != null)); return n;
  };

  // Avisa cuando algo entra en pantalla. Con "root: document" los márgenes valen también si la página se ve dentro de otra
  const mirador = (avisar, op) => { try { return new IntersectionObserver(avisar, { ...op, root: document }); } catch (e) { return new IntersectionObserver(avisar, op); } };

  /* ================= Títulos por palabra ================= */
  for (const t of $$("[data-palabras]")) {
    const palabras = t.textContent.trim().split(/[ \n]+/); // el espacio duro no separa
    t.replaceChildren(...palabras.flatMap((p, i) => [crear("span", { class: "p" }, crear("span", { text: p, style: `--i:${i}` })), " "]));
  }

  /* ================= Aparición, una sola vez ================= */
  const alVer = new Map(); // elemento -> función que corre la primera vez que se ve
  const faltan = new Set(); // lo que ya está armado y todavía no se vio
  const listo = (el, deUna) => {
    if (!faltan.delete(el)) return;
    vigia.unobserve(el);
    if (deUna) { el.classList.add("ya"); el.style.transition = "none"; }
    el.classList.add("ve");
    const f = alVer.get(el); if (f) f(deUna);
  };
  // Lo que quedó arriba sin haberse visto (por un salto) se da por hecho: así no se anima al subir
  const barrerArriba = () => {
    for (const el of [...faltan]) if (el.getBoundingClientRect().bottom < 0) listo(el, true);
  };
  const vigia = mirador((es) => {
    for (const e of es) if (e.isIntersecting) listo(e.target, false);
    barrerArriba();
  }, { rootMargin: "0px 0px -14% 0px", threshold: .06 });

  // En pantallas anchas, cada tira del mosaico y los tres pasos entran completos y en orden. En celular, uno por uno
  const tiras = [...(matchMedia("(min-width: 1000px)").matches ? $$(".tira") : []), ...(matchMedia("(min-width: 700px)").matches ? $$(".pasos") : [])];
  const deTira = new Set(tiras.flatMap((t) => $$("[data-ve]", t)));

  /* ================= Arranque por partes ================= */
  // Primero la portada; el resto, de a una sección. Así un celular modesto muestra algo enseguida y no se traba
  const partes = $$("main > section + section, .pie"); let apuro = false;
  function sumarParte(medir) {
    const s = partes.shift(); if (!s) return;
    s.classList.add("armada");
    for (const el of $$("[data-ve]", s)) { faltan.add(el); if (!deTira.has(el)) vigia.observe(el); }
    tiras.forEach((t) => { if (s.contains(t)) vigiaTiras.observe(t); });
    if (medir) s.offsetHeight; // el cálculo se hace acá, en un rato libre, y no en medio de un movimiento
    if (s.id === "contacto") medirCampos();
    if (!partes.length) raiz.classList.remove("armando");
  }
  const sumarTodo = () => { while (partes.length) sumarParte(); };
  async function sumarDeAPoco() {
    while (partes.length) { await new Promise((r) => apuro ? requestAnimationFrame(r) : "requestIdleCallback" in window ? requestIdleCallback(r, { timeout: 400 }) : setTimeout(r, 90)); sumarParte(true); }
  }
  const vigiaTiras = mirador((es) => {
    for (const e of es) if (e.isIntersecting) { vigiaTiras.unobserve(e.target); $$("[data-ve]", e.target).forEach((x) => listo(x, false)); }
    barrerArriba();
  }, { rootMargin: "0px 0px -22% 0px" });

  /* ================= Barra, menú y saltos ================= */
  const barra = $("#barra"), menu = $("#menu"), abrir = $("#abrir"), telon = $("#telon");
  const enlaces = $$(".barra nav a");
  const tono = mirador((es) => {
    for (const e of es) if (e.isIntersecting) {
      barra.dataset.tono = e.target.dataset.tono;
      for (const a of enlaces) a.hash === "#" + e.target.id ? a.setAttribute("aria-current", "true") : a.removeAttribute("aria-current");
    }
  }, { rootMargin: "-4.5% 0px -95% 0px" });
  $$("main > section, .pie").forEach((s) => tono.observe(s));

  function abrirMenu(si) {
    if (si) { menu.hidden = false; menu.offsetWidth; }
    menu.classList.toggle("abierto", si); raiz.classList.toggle("con-menu", si);
    abrir.setAttribute("aria-expanded", si); abrir.firstChild.textContent = si ? "Cerrar" : "Menú";
    document.body.style.overflow = si ? "hidden" : "";
    $("main").inert = si; $(".pie").inert = si;
  }
  abrir.addEventListener("click", () => abrirMenu(!menu.classList.contains("abierto")));
  addEventListener("keydown", (e) => { if (e.key === "Escape" && menu.classList.contains("abierto")) { abrirMenu(false); abrir.focus(); } });

  let saltando = false, despues = null;
  async function saltar(id) {
    const meta = document.getElementById(id); if (!meta) return;
    if (saltando) { despues = id; return; } // si tocan dos enlaces seguidos, se va al último
    const conMenu = menu.classList.contains("abierto");
    const llegar = () => {
      sumarTodo();
      // El título queda siempre con aire debajo de la barra, tenga el margen que tenga la sección
      const t = $("h1, h2", meta), r = meta.getBoundingClientRect().top, falta = barra.offsetHeight + Math.max(34, innerHeight * .05) - (t ? t.getBoundingClientRect().top - r : 999);
      const y = id === "inicio" ? 0 : r + scrollY - Math.max(0, falta, /^(hacemos|contacto)$/.test(id) ? barra.offsetHeight * .35 : 0);
      scrollTo({ top: y, behavior: "instant" }); barrerArriba();
      try { history.replaceState(null, "", "#" + id); } catch (e) { /* sin historial, da igual */ }
      if (t) { t.tabIndex = -1; t.style.outline = "none"; t.focus({ preventScroll: true }); }
    };
    if (quieta) { if (conMenu) abrirMenu(false); llegar(); return; }
    saltando = true;
    const [a, b] = telon.children, de = "translateX(-104%) skewX(-30deg)", en = "translateX(0) skewX(-30deg)", hacia = "translateX(104%) skewX(-30deg)";
    telon.style.visibility = "visible";
    animar(a, [{ transform: de }, { transform: en }], { duration: 300, easing: "cubic-bezier(.6,0,.4,1)", fill: "forwards" });
    const cubre = animar(b, [{ transform: de }, { transform: en }], { duration: 320, delay: 90, easing: "cubic-bezier(.6,0,.4,1)", fill: "both" });
    await Promise.race([cubre.finished, espera(700)]);
    if (conMenu) { menu.style.transition = "none"; abrirMenu(false); menu.offsetWidth; menu.style.transition = ""; }
    llegar();
    await espera(40);
    a.getAnimations().forEach((x) => x.cancel());
    const sale = animar(b, [{ transform: en }, { transform: hacia }], { duration: 430, easing: "cubic-bezier(.5,0,.2,1)", fill: "forwards" });
    await Promise.race([sale.finished, espera(800)]);
    b.getAnimations().forEach((x) => x.cancel());
    telon.style.visibility = ""; saltando = false;
    if (despues) { const d = despues; despues = null; saltar(d); }
  }
  document.addEventListener("click", (e) => {
    const a = e.target.closest('a[href^="#"]'); if (!a || e.ctrlKey || e.metaKey) return;
    e.preventDefault(); saltar(a.hash.slice(1));
  });

  let pedido = false;
  const alDeslizar = () => {
    pedido = false;
    barra.classList.toggle("suelta", scrollY > 24);
    if (scrollY < innerHeight) Escena.bajar(scrollY / innerHeight);
  };
  addEventListener("scroll", () => { if (!pedido) { pedido = true; requestAnimationFrame(alDeslizar); } }, { passive: true });

  /* ================= La V en 3D ================= */
  const portada = $(".portada"), setNoche = $("#set-noche");
  const cta = $("#cta"), guia = $(".escalon-guia");
  // En el celular la V ocupa el lugar que queda entre el botón y el escalón, mida lo que mida la pantalla
  let hallado = null; // se mide una vez por tamaño de pantalla, no en cada cuadro
  const lugar = (h) => {
    if (hallado && hallado.h === h) return hallado;
    const a = cta.offsetTop + cta.offsetHeight, b = h - guia.offsetHeight;
    return (hallado = { h, medio: a + (b - a) * .485, alto: b - a });
  };
  const util = (w) => Math.min(w, w >= 1700 ? 1560 : 1320); // el mismo tope que --max en los estilos
  const deNoche = (w, h) => w < 700
    ? { x: w * .475, y: lugar(h).medio, alto: Math.min(w * .64, lugar(h).alto * .76), lejos: 7 }
    : { x: w / 2 + util(w) * .26, y: h * .487, alto: Math.min(h * .53, w * .302, util(w) * .33), lejos: 7 };
  const hay3d = Escena.iniciar(setNoche, deNoche, quieta);
  const sin3d = () => raiz.classList.add("sin-3d");
  if (!hay3d) sin3d(); else Escena.preparada.then((ok) => { if (!ok) sin3d(); });

  // La primera vez que hay que dibujar cada tipo de cosa (sombras, tramas, cortes en diagonal), la placa de video se frena.
  // Se le muestra una miniatura invisible en un rato libre, mientras la persona mira la portada. Después se baja sin tirones
  async function precalentar(cuales) {
    if (quieta) return;
    const caja = crear("div", { class: "tibio", "aria-hidden": "true" }, ...cuales.map((s) => crear("div", {}, $(s).cloneNode(true))), crear("div", { class: "contacto", style: "padding:0" })); // el último, por su fondo en degradado
    for (const x of $$("[id]", caja)) x.removeAttribute("id");
    for (const x of $$('[loading="lazy"]', caja)) x.remove(); // que no adelante la descarga de las fotos
    for (const x of $$(".cine", caja)) x.style.transform = "matrix3d(.9,.02,0,.0002,.01,.9,0,.0001,0,0,1,0,20,20,0,1)";
    caja.inert = true; document.body.append(caja);
    for (let i = 0; i < 4 && !apuro; i++) await new Promise((r) => { requestAnimationFrame(r); setTimeout(r, 400); }); // si ya está bajando, primero lo que falta
    caja.remove();
  }

  async function empezar() {
    // Al recargar o volver atrás la página tiene que estar entera desde el principio, para quedar donde estaba
    if (/reload|back/.test((performance.getEntriesByType("navigation")[0] || {}).type)) sumarTodo();
    // La letra expandida define el título: se la espera, pero no más de lo razonable
    try { await Promise.race([Promise.all([document.fonts.load('700 40px Archivo'), document.fonts.load('400 18px Archivo')]), espera(1400)]); } catch (e) { /* sigue con la de respaldo */ }
    hallado = null;
    // Si la pestaña se abrió atrás de otra, la V espera armada y hace su entrada recién cuando la miran
    if (document.hidden) { Escena.lista(); document.addEventListener("visibilitychange", () => Escena.entrada(), { once: true }); } else Escena.entrada();
    portada.classList.add("lista"); $("h1").classList.add("ve");
    const meta = location.hash.length > 1 && document.getElementById(location.hash.slice(1));
    if (meta) { sumarTodo(); meta.scrollIntoView({ behavior: "instant" }); }
    alDeslizar(); sumarParte(true);
    // Lo demás espera a que la V termine de entrar, salvo que la persona ya esté bajando
    for (const f of ["scroll", "touchmove", "wheel", "keydown"]) addEventListener(f, () => { apuro = true; }, { once: true, passive: true });
    for (let i = 0; i < 17 && !apuro; i++) await espera(100);
    if (!apuro) await precalentar([".cine", ".aparato", ".qr-escena", ".local", ".orden", ".tablero", "#lineas li"]);
    sumarDeAPoco();
  }

  // Mirar alrededor: con el mouse se mueve la luz; con el dedo, de costado, se gira
  addEventListener("pointermove", (e) => { if (e.pointerType === "mouse") Escena.mirar(e.clientX / innerWidth * 2 - 1, e.clientY / innerHeight * 2 - 1); }, { passive: true });
  let dedo = null;
  portada.addEventListener("pointerdown", (e) => { if (e.pointerType !== "mouse") dedo = e.clientX; }, { passive: true });
  portada.addEventListener("pointermove", (e) => { if (dedo !== null && e.pointerType !== "mouse") Escena.mirar((e.clientX - dedo) / innerWidth * 3.2, 0); }, { passive: true });
  for (const f of ["pointerup", "pointercancel", "pointerleave"]) portada.addEventListener(f, (e) => { if (dedo !== null && e.pointerType !== "mouse") { dedo = null; Escena.mirar(0, 0); } }, { passive: true });
  const sobreVioleta = (e) => { const r = setNoche.getBoundingClientRect(), q = deNoche(r.width, r.height), x = e.clientX - r.left - q.x, y = e.clientY - r.top - q.y; return x > -q.alto * .02 && x < q.alto * .86 && y > -q.alto * .62 && y < q.alto * .04; };
  portada.addEventListener("click", (e) => { if (!e.target.closest("a") && sobreVioleta(e)) Escena.salto(); });
  portada.addEventListener("pointermove", (e) => { if (e.pointerType === "mouse") portada.style.cursor = sobreVioleta(e) ? "pointer" : ""; }, { passive: true });
  for (const [ev, si] of [["pointerenter", true], ["pointerleave", false], ["focus", true], ["blur", false]]) cta.addEventListener(ev, (e) => { if (e.pointerType !== "touch") Escena.levantar(si); });

  /* ================= La demo: el video se ve en la pantalla del celular ================= */
  // Esquinas de esa pantalla en la foto, en fracción del ancho y del alto: arriba izquierda, arriba derecha, abajo derecha, abajo izquierda
  const ESQUINAS = { compu: [[.7428, .2574], [.9031, .2529], [.8970, .8985], [.7411, .8873]], celu: [[.4480, .1684], [.8813, .1611], [.8816, .8946], [.4633, .8810]] };
  const par = $("#par"), cine = $("#cine"), video = $("#video"), ver = $("#ver"), angosta = matchMedia("(max-width: 699px)");
  function encajar() {
    const w = par.clientWidth, h = par.clientHeight, a = cine.offsetWidth, b = cine.offsetHeight; if (!w || !h) return;
    const [p, q, r, s] = (angosta.matches ? ESQUINAS.celu : ESQUINAS.compu).map(([x, y]) => [x * w, y * h]);
    // Perspectiva que lleva un rectángulo derecho a esas cuatro esquinas
    const dx1 = q[0] - r[0], dx2 = s[0] - r[0], sx = p[0] - q[0] + r[0] - s[0], dy1 = q[1] - r[1], dy2 = s[1] - r[1], sy = p[1] - q[1] + r[1] - s[1];
    const den = dx1 * dy2 - dx2 * dy1, g = (sx * dy2 - dx2 * sy) / den, k = (dx1 * sy - sx * dy1) / den;
    cine.style.transform = `matrix3d(${[(q[0] - p[0] + g * q[0]) / a, (q[1] - p[1] + g * q[1]) / a, 0, g / a, (s[0] - p[0] + k * s[0]) / b, (s[1] - p[1] + k * s[1]) / b, 0, k / b, 0, 0, 1, 0, p[0], p[1], 0, 1].join()})`;
    ver.style.transform = `translate(${(p[0] + q[0] + r[0] + s[0]) / 4}px, ${(p[1] + q[1] + r[1] * 1.6 + s[1] * 1.6) / 5.2}px)`;
    cine.classList.add("lista");
  }
  new ResizeObserver(encajar).observe(par);
  // Se descarga un poco antes de que se vea, así arranca sin esperar. Anda sin sonido y sin fin mientras está a la vista, y descansa cuando no
  let frenado = false; // si lo frena la persona, no vuelve a andar solo
  const cargarVideo = () => { if (!video.src) { video.preload = "auto"; video.src = "video/cabanas.mp4"; video.load(); } };
  const correrVideo = () => { cargarVideo(); return video.play().catch(() => {}); };
  const alVideo = () => { ver.classList.toggle("anda", !video.paused); ver.setAttribute("aria-label", video.paused ? "Ver el video" : "Pausar el video"); };
  for (const f of ["play", "pause"]) video.addEventListener(f, alVideo);
  video.addEventListener("error", () => { ver.hidden = true; }); // si el equipo no puede con el video, queda la foto
  const alternar = () => { frenado = !video.paused; if (frenado) video.pause(); else correrVideo(); }; ver.addEventListener("click", alternar); cine.addEventListener("click", alternar);
  const ahorra = navigator.connection && navigator.connection.saveData;
  const cerca = mirador((es) => { if (es.some((e) => e.isIntersecting)) { cerca.disconnect(); if (!quieta && !ahorra) cargarVideo(); } }, { rootMargin: "40% 0px" }); cerca.observe(par);
  // Arranca cuando la página se queda quieta: prepararlo le cuesta un instante a la placa, y así no se siente al bajar
  let aMano = false, reloj = 0; // aMano: la pantalla del video está a la vista
  const arrancar = () => { clearTimeout(reloj); if (aMano && video.paused && !frenado && !quieta && !ahorra) reloj = setTimeout(correrVideo, 140); };
  mirador((es) => { aMano = es[es.length - 1].isIntersecting; if (!aMano && !video.paused) video.pause(); arrancar(); }, { threshold: .25 }).observe(cine);
  addEventListener("scroll", arrancar, { passive: true });

  /* ================= Mosaico ================= */
  // Lo que se anima solo espera a que lo estén mirando: casi entero en pantalla y con la página quieta un momento
  const aLaVista = (el, calma = 450) => new Promise((listo) => {
    let dentro = false, reloj = 0;
    const armar = () => { clearTimeout(reloj); if (dentro) reloj = setTimeout(() => { ojo.disconnect(); removeEventListener("scroll", armar); listo(); }, calma); };
    const ojo = mirador((es) => { const e = es[es.length - 1]; dentro = e.intersectionRatio >= .8 || e.intersectionRect.height > innerHeight * .55; armar(); }, { threshold: [0, .4, .8, 1] });
    addEventListener("scroll", armar, { passive: true }); ojo.observe(el);
  });
  // Páginas web: de compu a celular
  const aparato = $("#aparato"), regla = $("#ancho-web"); let tocada = false;
  const poner = (k) => aparato.style.setProperty("--k", k.toFixed(3));
  regla.addEventListener("input", () => { tocada = true; poner(regla.value / 100); });
  alVer.set($(".t-web"), async () => {
    if (quieta) return; await aLaVista(aparato); await espera(900); if (tocada || quieta) return;
    const tramo = (de, a, ms) => new Promise((fin) => { let t0; const paso = (t) => { if (tocada) return fin(); t0 = t0 ?? t; const q = Math.min(1, (t - t0) / ms), s = q < .5 ? 4 * q * q * q : 1 - Math.pow(-2 * q + 2, 3) / 2, k = de + (a - de) * s; regla.value = k * 100; poner(k); q < 1 ? requestAnimationFrame(paso) : fin(); }; requestAnimationFrame(paso); });
    await tramo(0, 1, 1150); await espera(1500); await tramo(1, 0, 1000);
  });

  // Tu nombre en internet
  const nombre = $("#d-nombre"), cNombre = $("#c-nombre"), url = $("#d-url"), pest = $("#d-pest"), inicial = $("#d-inicial");
  const llano = (t) => t.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/&/g, "y").replace(/[^a-z0-9]/g, "");
  function dominio(t) {
    const s = llano(t).slice(0, 30) || "tunegocio"; url.textContent = s; pest.textContent = t.trim() || "Tu negocio"; inicial.textContent = (t.trim()[0] || "T").toUpperCase();
    url.parentNode.style.setProperty("--q", Math.min(1, 22 / (s.length + 9)).toFixed(3)); // un nombre largo se achica para entrar entero
  }
  let escrito = false, nombreAMano = false;
  nombre.addEventListener("input", () => { escrito = true; dominio(nombre.value); if (!nombreAMano) { cNombre.value = nombre.value; frase(); } });
  nombre.addEventListener("focus", () => { if (!escrito) dominio(""); escrito = true; });
  alVer.set($(".t-dominio"), async () => {
    if (quieta) return; await aLaVista($(".nav-falsa")); await espera(300);
    const lista = ["Gimnasio El Galpón", "Hostel El Río", "Panadería La Esquina"];
    for (const [n, t] of lista.entries()) {
      for (let i = 1; i <= t.length; i++) { if (escrito) return; dominio(t.slice(0, i)); await espera(48); }
      await espera(1100); if (n === lista.length - 1) return;
      for (let i = t.length; i > 0; i -= 2) { if (escrito) return; dominio(t.slice(0, i)); await espera(18); }
    }
  });

  /* ================= Quiénes somos: una automatización que corre renglón por renglón ================= */
  // Cada caso: cuándo empieza y qué hace. Renglón: [función, texto, dibujo, qué pasó, detalle]
  const CASOS = [
    [["cuando", "entra un turno", "e-persona", "Ana pide un turno", "viernes, 10:30"], ["anotar", "en la agenda", "e-agenda", "Viernes 10:30, Ana", "queda reservado"], ["avisar", "por WhatsApp", "i-wa", "Tenés un turno nuevo", "te llega a vos"], ["recordar", "un día antes", "e-campana", "Mañana a las 10:30", "le llega a Ana"]],
    [["cuando", "llega un mensaje", "i-ig", "Sofi pregunta un precio", "por Instagram"], ["responder", "al instante", "e-papel", "Le llegó la lista de precios", "en segundos"], ["anotar", "en la planilla", "e-tabla", "Sofi, interesada", "queda guardada"], ["avisar", "por WhatsApp", "i-wa", "Sofi quiere hablar con vos", "te llega a vos"]],
    [["cuando", "se vende algo", "e-bolsa", "Martín compró una lámpara", "$ 48.000"], ["descontar", "del stock", "e-caja", "Quedan 4 lámparas", "había 5"], ["enviar", "el comprobante", "e-papel", "Comprobante enviado", "le llega a Martín"], ["avisar", "si queda poco", "i-wa", "Conviene reponer lámparas", "te llega a vos"]],
    [["cuando", "llega una factura", "e-papel", "Factura de la luz", "entra por mail"], ["leer", "el total", "e-lupa", "$ 46.120", "vence el día 10"], ["sumar", "a la planilla", "e-tabla", "Gastos del mes, $ 162.320", "ya está sumada"], ["avisar", "antes de que venza", "i-wa", "Mañana vence la luz", "te llega a vos"]]
  ];
  const lineas = $("#lineas"), programa = $("#programa"); let caso = 0, corrida = 0;
  const dibujo = (id) => { const s = document.createElementNS("http://www.w3.org/2000/svg", "svg"), u = document.createElementNS("http://www.w3.org/2000/svg", "use"); s.setAttribute("aria-hidden", "true"); if (id === "i-wa") s.setAttribute("class", "wa"); u.setAttribute("href", "#" + id); s.append(u); return s; };
  function escribir() {
    lineas.replaceChildren(...CASOS[caso].map(([f, t, d, b, x], i) => {
      const texto = `"${t}"`, ficha = i ? crear("em", { text: texto }) : crear("button", { type: "button", class: "ficha", text: texto, "aria-label": `${t}. Ver otro caso` });
      if (!i) ficha.addEventListener("click", () => { caso = (caso + 1) % CASOS.length; escribir(); correr(); $(".ficha", lineas).focus({ preventScroll: true }); });
      return crear("li", {}, crear("code", {}, crear("span", {}, i ? "  " : "", crear("i", { text: i ? "." : "" }), f, crear("i", { text: "(" }), ficha, crear("i", { text: i === 3 ? ");" : ")" }))), crear("p", { class: "efecto" }, dibujo(d), crear("b", { text: b }), crear("span", { text: x })));
    }));
  }
  async function correr(deUna) {
    const mia = ++corrida, li = [...lineas.children];
    if (quieta || deUna) { li.forEach((l) => l.classList.add("ok")); return; }
    await espera(140);
    for (const l of li) { if (mia !== corrida) return; l.classList.add("ok"); await espera(430); }
  }
  escribir(); alVer.set(programa, async (deUna) => { if (!deUna) await espera(420); correr(deUna); });

  /* ================= Contacto: la frase arma el mensaje ================= */
  const rubro = $("#c-rubro"), quiero = $("#c-quiero"), enviar = $("#enviar");
  const vara = crear("span", { "aria-hidden": "true", style: "position:absolute;left:0;top:0;visibility:hidden;white-space:pre;pointer-events:none" }); $(".frase p").append(vara);
  const ajustar = (el, texto, mas) => { vara.textContent = texto; const s = getComputedStyle(el); vara.style.cssText += `;font:${s.font};letter-spacing:${s.letterSpacing};font-stretch:${s.fontStretch}`; el.style.width = Math.ceil(vara.getBoundingClientRect().width + mas * parseFloat(s.fontSize)) + "px"; };
  const medirCampos = () => { ajustar(rubro, rubro.value, .8); ajustar(quiero, quiero.value, .8); ajustar(cNombre, cNombre.value || cNombre.placeholder, .12); };
  function frase(sinMedir) {
    if (sinMedir !== true) medirCampos();
    const n = cNombre.value.trim();
    enviar.href = "https://wa.me/5493546562197?text=" + encodeURIComponent(`Hola, tengo ${rubro.value} y quiero ${quiero.value}.${n ? ` Se llama ${n}.` : ""} ¿Me hacen la demo sin costo?`);
  }
  rubro.addEventListener("change", () => frase()); quiero.addEventListener("change", () => frase());
  cNombre.addEventListener("input", () => { nombreAMano = true; frase(); });
  $("#mensaje").addEventListener("submit", (e) => { e.preventDefault(); enviar.click(); });
  frase(true); if (document.fonts) document.fonts.ready.then(() => setTimeout(() => { if (!partes.some((s) => s.id === "contacto")) medirCampos(); }, 60));
  let ancho = 0; addEventListener("resize", () => { if (innerWidth !== ancho) { ancho = innerWidth; if (!partes.length) medirCampos(); } });

  /* ================= Ver sin animaciones ================= */
  const mov = $("#movimiento"); const rotulo = () => { mov.textContent = quieta ? "Ver con animaciones" : "Ver sin animaciones"; }; rotulo();
  mov.addEventListener("click", () => {
    quieta = !quieta; raiz.classList.toggle("quieta", quieta); raiz.classList.toggle("anima", !quieta); Escena.quieta = quieta; if (quieta) { correr(); video.pause(); }
    try { quieta ? localStorage.setItem("mov", "no") : localStorage.removeItem("mov"); } catch (e) { /* no se recuerda */ }
    rotulo();
  });

  empezar();
})();
