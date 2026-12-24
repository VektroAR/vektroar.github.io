/* Probala: seis negocios inventados. Cada uno tiene su página (en el celular) y lo que le llega al dueño (la tarjeta).
   Un negocio se arma recién cuando lo eligen, así la página no carga lo que nadie mira.
   Para sumar otro: agregarlo en NEGOCIOS, su solapa en index.html y sus colores en estilo.css. */
const Taller = (() => {
  "use strict";
  const raiz = document.documentElement;
  const $ = (s, d = document) => d.querySelector(s), $$ = (s, d = document) => [...d.querySelectorAll(s)];
  const quieta = () => raiz.classList.contains("quieta"), celular = matchMedia("(max-width: 699px)");
  const espera = (ms) => new Promise((r) => setTimeout(r, ms));
  const animar = (el, cuadros, op) => { if (quieta() || !el.animate) return { finished: Promise.resolve(), cancel() {} }; const a = el.animate(cuadros, op); a.finished.catch(() => {}); return a; };
  // Todo el HTML de acá es fijo, escrito por nosotros. Nada de lo que escribe la persona pasa por acá
  const nodo = (html) => { const t = document.createElement("template"); t.innerHTML = html.trim(); return t.content.firstElementChild; };
  const pesos = (n) => "$ " + String(n).replace(/\B(?=(\d{3})+$)/g, ".");
  const SALE = "cubic-bezier(.16,1,.3,1)", SALTA = "cubic-bezier(.34,1.56,.64,1)";

  const DIAS = ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"], LARGOS = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];
  const dentroDe = (n) => { const f = new Date(); f.setHours(12, 0, 0, 0); f.setDate(f.getDate() + n); return f; };
  const corto = (f) => `${DIAS[f.getDay()]} ${f.getDate()}`, largo = (f) => `${LARGOS[f.getDay()]} ${f.getDate()}`, mayus = (t) => t[0].toUpperCase() + t.slice(1);
  const ahora = () => { const t = new Date(); return `${t.getHours()}:${String(t.getMinutes()).padStart(2, "0")}`; };

  const taller = $("#taller"), pantalla = $("#pantalla"), lado = $("#lado"), ayuda = $("#ayuda"), solapas = $$(".rubros button");
  const MARCAS = { lumbre: [1299, 300], mechon: [1417, 300], bruma: [1618, 300], molar: [1067, 300], bujia: [246, 126] };
  const NOMBRES = { lumbre: "Lumbre", mechon: "Mechón", bruma: "Bruma", molar: "Molar", bujia: "Bujía" };
  const mk = (id) => id === "nogal" ? '<strong class="mk nogal">Nogal</strong>' : `<svg class="mk" viewBox="0 0 ${MARCAS[id].join(" ")}" role="img" aria-label="${NOMBRES[id]}"><use href="#m-${id}"/></svg>`;
  const foto = (src, alt, w, h) => `<img src="img/${src}.webp" alt="${alt}" width="${w}" height="${h}" decoding="async"${actual ? "" : ' loading="lazy"'}>`; // la primera espera su turno
  const CHECK = '<svg class="tilde" viewBox="0 0 48 48" aria-hidden="true"><path d="M8 25l11 11L41 12"/></svg>';

  let actual = null, usado = false, elegido = null, alElegir = () => {};
  const usar = () => { usado = true; };

  // Fila de opciones: se elige una. Devuelve cómo marcar otra desde afuera
  function opciones(caja, textos, cual, alTocar) {
    const bs = textos.map((t, i) => { const b = nodo(`<button type="button">${t}</button>`); b.addEventListener("click", () => { usar(); poner(i); alTocar(i); }); caja.append(b); return b; });
    const poner = (i) => bs.forEach((b, k) => b.setAttribute("aria-pressed", k === i));
    poner(cual); return { bs, poner };
  }

  // La pieza violeta lleva el dato desde el celular hasta tu tarjeta
  async function llevar(de, a) {
    if (quieta()) return;
    const A = de.getBoundingClientRect(), B = a.getBoundingClientRect(), T = taller.getBoundingClientRect(), p = nodo('<i class="pieza" aria-hidden="true"></i>');
    const x0 = A.left + A.width / 2 - T.left, y0 = A.top + A.height / 2 - T.top, x1 = B.left + Math.min(60, B.width / 2) - T.left, y1 = B.top + B.height / 2 - T.top;
    taller.append(p);
    const v = animar(p, [{ transform: `translate(${x0}px,${y0}px) scale(.3)`, opacity: 0 }, { opacity: 1, offset: .18 }, { transform: `translate(${(x0 + x1) / 2 + 34}px,${Math.min(y0, y1) - 34}px) scale(1.5)`, offset: .48 }, { transform: `translate(${x1}px,${y1}px) scale(1)`, opacity: 1 }], { duration: 620, easing: "cubic-bezier(.45,0,.25,1)", fill: "both" });
    await Promise.race([v.finished, espera(900)]); p.remove();
  }
  // En pantallas bajas acompaña: si tu tarjeta quedó debajo del borde, la página baja lo justo para que se vea
  function asegurar() {
    if (!celular.matches) return; const r = taller.getBoundingClientRect(), arriba = 70, falta = Math.min(r.bottom + 14 - innerHeight, r.top - arriba + 34);
    if (falta > 24) scrollBy({ top: falta, behavior: quieta() ? "instant" : "smooth" });
  }
  const aparece = (el, y = 14) => animar(el, [{ transform: `translateY(${y}px)`, opacity: 0 }, { transform: "none", opacity: 1 }], { duration: 420, easing: SALE });

  /* ================= Los seis negocios ================= */
  const NEGOCIOS = {
    // ---------- Tienda: cambiás el precio y se ve al instante ----------
    tienda: { marca: "lumbre", armar() {
      let precio = 48000, borrador = precio, hay = true, carro = 0;
      const app = nodo(`<div class="app lumbre">
        <header>${mk("lumbre")}<span class="bolsa"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 8h14l1 13H4zM8.500 8V6.500a3.500 3.500 0 0 1 7 0V8"/></svg><i hidden></i></span></header>
        <div class="foto">${foto("lampara", "Lámpara blanca con forma de hongo, prendida", 760, 640)}<em>Sin stock por ahora</em></div>
        <div class="dato"><b>Lámpara Hongo</b><b class="precio"><span>${pesos(precio)}</span></b></div>
        <p>Cerámica esmaltada, luz cálida</p>
        <button type="button" class="b1">Agregar al carrito</button>
        ${celular.matches ? "" : `<div class="otros"><p><span>${foto("florero", "Florero blanco con flores amarillas", 480, 404)}</span><b>Florero</b></p><p><span>${foto("sillon", "Sillón verde de corderoy", 480, 404)}</span><b>Sillón</b></p></div>`}
      </div>`);
      const dueno = nodo(`<form class="tarjeta panel" aria-label="Tu panel: Lámpara Hongo">
        <h3>Lámpara Hongo</h3>
        <div class="hay"><span id="p-hay-l">En stock</span><button type="button" class="llave" role="switch" aria-checked="true" aria-labelledby="p-hay-l"><i></i></button></div>
        <div class="paso"><button type="button" aria-label="Bajar 1.000 pesos">−</button><input id="p-precio" inputmode="numeric" autocomplete="off" maxlength="9" aria-label="Precio"><button type="button" aria-label="Subir 1.000 pesos">+</button></div>
        <button class="guardar"><span>Guardar</span></button>
      </form>`);
      const campo = $("input", dueno), [menos, mas] = $$(".paso button", dueno), llave = $(".llave", dueno), guardar = $(".guardar", dueno), lugar = $(".precio", app), boton = $(".b1", app), cuenta = $(".bolsa i", app);
      const sinGuardar = () => { guardar.classList.remove("bien"); guardar.firstChild.textContent = "Guardar"; };
      const proponer = (n) => { borrador = Math.max(0, Math.min(999000, n)); campo.value = pesos(borrador); sinGuardar(); };
      const conHay = () => llave.getAttribute("aria-checked") === "true";
      function grabar() {
        if (borrador !== precio) {
          const sube = borrador > precio, viejo = lugar.firstChild, nuevo = nodo(`<span>${pesos(borrador)}</span>`); precio = borrador;
          if (quieta()) lugar.replaceChildren(nuevo);
          else {
            lugar.append(nuevo); const op = { duration: 480, easing: SALE }, y = sube ? 105 : -105;
            animar(viejo, [{ transform: "none" }, { transform: `translateY(${-y}%)` }], op);
            animar(nuevo, [{ transform: `translateY(${y}%)` }, { transform: "none" }], op).finished.then(() => lugar.replaceChildren(nuevo), () => {});
            animar(lugar, [{ backgroundColor: "#C9B4FF" }, { backgroundColor: "#C9B4FF", offset: .5 }, { backgroundColor: "rgba(201,180,255,0)" }], { duration: 1600 });
          }
        }
        hay = conHay(); app.classList.toggle("sin", !hay); boton.disabled = !hay; boton.textContent = hay ? "Agregar al carrito" : "Vuelve pronto";
        guardar.classList.add("bien"); guardar.firstChild.textContent = "Guardado";
      }
      menos.addEventListener("click", () => { usar(); proponer(borrador - 1000); }); mas.addEventListener("click", () => { usar(); proponer(borrador + 1000); });
      campo.addEventListener("focus", () => { usar(); campo.value = borrador || ""; campo.select(); }); campo.addEventListener("blur", () => { campo.value = pesos(borrador); });
      campo.addEventListener("input", () => { const v = campo.value; proponer(parseInt(v.replace(/\D/g, "").slice(0, 6), 10) || 0); campo.value = v; });
      llave.addEventListener("click", () => { usar(); llave.setAttribute("aria-checked", !conHay()); sinGuardar(); });
      dueno.addEventListener("submit", (e) => { e.preventDefault(); usar(); campo.blur(); grabar(); });
      boton.addEventListener("click", () => { usar(); cuenta.hidden = false; cuenta.textContent = ++carro; animar(cuenta, [{ transform: "scale(.3)" }, { transform: "none" }], { duration: 380, easing: SALTA }); });
      proponer(precio);
      const tocar = async (b) => { b.classList.add("toque"); await espera(150); b.classList.remove("toque"); };
      // Se muestra solo una vez, para que se entienda. Si la persona toca algo, no se mueve más
      return { app, dueno, clave: mas, async demo() {
        for (let i = 0; i < 3; i++) { if (usado) return; proponer(borrador + 1000); tocar(mas); await espera(280); }
        await espera(380); if (usado) return; tocar(guardar); grabar();
      } };
    } },

    // ---------- Peluquería: el turno se anota solo en la agenda ----------
    peluqueria: { marca: "mechon", armar() {
      const HORAS = ["10:00", "11:30", "17:00"], SERVICIOS = [["Corte", 14000], ["Color", 32000], ["Barba", 9000]], dias = [];
      for (let n = 1; dias.length < 3; n++) { const f = dentroDe(n); if (f.getDay() > 1) dias.push(f); } // domingo y lunes, cerrado
      const agenda = [{ "10:00": "Carla, color" }, { "17:00": "Nico, barba" }, { "10:00": "Juli, corte", "17:00": "Fer, color" }]; let s = 0, d = 1, h = 1;
      const app = nodo(`<div class="app mechon"><header>${foto("tijera", "Tijera y peine sobre fondo rosa", 900, 380)}${mk("mechon")}</header>
        <form><fieldset><legend>¿Qué te hacés?</legend><div class="ops"></div></fieldset><fieldset><legend>¿Qué día?</legend><div class="ops"></div></fieldset><fieldset><legend>¿A qué hora?</legend><div class="ops"></div></fieldset><button class="b1"></button></form>
        <div class="hecho" hidden>${CHECK}<h3>Turno confirmado</h3><p></p><button type="button">Sacar otro</button></div></div>`);
      const dueno = nodo('<div class="tarjeta agenda"><header><h3>Tu agenda</h3><span></span></header><ol></ol></div>');
      const [cs, cd, ch] = $$(".ops", app), form = $("form", app), boton = $(".b1", app), hecho = $(".hecho", app), lista = $("ol", dueno);
      const verHoras = () => { oh.bs.forEach((b, i) => { b.disabled = HORAS[i] in agenda[d]; }); if (HORAS[h] in agenda[d]) h = HORAS.findIndex((x) => !(x in agenda[d])); oh.poner(h); boton.disabled = h < 0; boton.textContent = h < 0 ? "Ese día está completo" : `Sacar turno, ${pesos(SERVICIOS[s][1])}`; };
      const verAgenda = () => { $("header span", dueno).textContent = mayus(largo(dias[d])); lista.replaceChildren(...HORAS.map((x) => { const q = agenda[d][x]; return nodo(`<li class="${q ? (q.startsWith("Lucía") ? "nuevo" : "") : "libre"}"><time>${x}</time><span>${q || "Libre"}</span></li>`); })); };
      opciones(cs, SERVICIOS.map((x) => x[0]), s, (i) => { s = i; verHoras(); });
      const od = opciones(cd, dias.map(corto), d, (i) => { d = i; verHoras(); verAgenda(); }), oh = opciones(ch, HORAS, h, (i) => { h = i; verHoras(); });
      form.addEventListener("submit", async (e) => {
        e.preventDefault(); usar(); const x = HORAS[h], fila = lista.children[h]; agenda[d][x] = `Lucía, ${SERVICIOS[s][0].toLowerCase()}`;
        $("p", hecho).textContent = `${mayus(largo(dias[d]))} a las ${x}. El día antes te llega un recordatorio.`; hecho.hidden = false; form.inert = true; aparece(hecho, 24); asegurar();
        await llevar(boton, fila); verAgenda(); animar(lista.children[HORAS.indexOf(x)], [{ transform: "scale(.94)" }, { transform: "none" }], { duration: 420, easing: SALTA });
      });
      $("button", hecho).addEventListener("click", () => { hecho.hidden = true; form.inert = false; const q = agenda.findIndex((a) => Object.keys(a).length < 3); if (Object.keys(agenda[d]).length > 2 && q >= 0) { d = q; od.poner(d); } verHoras(); verAgenda(); });
      verHoras(); verAgenda(); return { app, dueno, clave: boton };
    } },

    // ---------- Cabañas: las noches se ocupan solas en el calendario ----------
    cabanas: { marca: "bruma", armar() {
      const NOCHE = 95000, N = 10, FILAS = ["Río", "Monte"], dias = Array.from({ length: N }, (_, i) => dentroDe(i + 1));
      const ocupa = [[[0, 2, 0], [7, 3, 0]], [[3, 3, 0]]]; let a = 2, n = 3; // [desde, noches, 1 si es la reserva nueva]
      const app = nodo(`<div class="app bruma"><header>${foto("cabana", "Cabaña alpina iluminada al anochecer, entre pinos", 1120, 760)}${mk("bruma")}<h3>Cabaña con hogar, para&nbsp;4</h3></header>
        <form><fieldset><legend>¿Cuándo llegás?</legend><div class="ops"></div></fieldset><div class="noches"><span id="n-l">Noches</span><div role="group" aria-labelledby="n-l"><button type="button" aria-label="Una noche menos">−</button><output></output><button type="button" aria-label="Una noche más">+</button></div></div><button class="b1"></button></form>
        <div class="hecho" hidden>${CHECK}<h3>Reserva confirmada</h3><p></p><button type="button">Hacer otra</button></div></div>`);
      const dueno = nodo(`<div class="tarjeta calendario"><header><h3>Tus cabañas</h3><span></span></header><div class="cal"><div class="dias">${dias.map((f) => `<i>${f.getDate()}</i>`).join("")}</div>${FILAS.map((f) => `<b>${f}</b><div class="carril"></div>`).join("")}</div></div>`);
      const form = $("form", app), boton = $(".b1", app), salida = $("output", app), hecho = $(".hecho", app), [menos, mas] = $$(".noches button", app), carriles = $$(".carril", dueno), pie = $("header span", dueno);
      const donde = () => FILAS.findIndex((_, i) => ocupa[i].every(([x, k]) => a + n <= x || a >= x + k));
      const ver = () => { salida.textContent = n; menos.disabled = n < 2; mas.disabled = n > 4; const hay = donde() >= 0; boton.disabled = !hay; boton.textContent = hay ? `Reservar por ${pesos(n * NOCHE)}` : "Esas noches están ocupadas"; };
      const barra = ([x, k, nueva]) => nodo(`<i class="${nueva ? "nueva" : ""}" style="left:${(x + .3) / N * 100}%;width:${Math.min(k + .4, N - x - .3) / N * 100}%"></i>`);
      const verCal = () => { carriles.forEach((c, i) => c.replaceChildren(...ocupa[i].map(barra))); };
      opciones($(".ops", app), dias.slice(1, 5).map(corto), a - 1, (i) => { a = i + 1; ver(); });
      menos.addEventListener("click", () => { usar(); n--; ver(); }); mas.addEventListener("click", () => { usar(); n++; ver(); });
      form.addEventListener("submit", async (e) => {
        e.preventDefault(); usar(); const f = donde(); if (f < 0) return; const r = [a, n, 1], total = pesos(n * NOCHE); ocupa[f].push(r);
        $("p", hecho).textContent = `${n === 1 ? "Una noche" : n + " noches"} desde el ${largo(dias[a])}, en la cabaña ${FILAS[f]}.`; hecho.hidden = false; form.inert = true; aparece(hecho, 24); asegurar();
        await llevar(boton, carriles[f]); const b = barra(r); carriles[f].append(b); animar(b, [{ transform: "scaleX(0)" }, { transform: "none" }], { duration: 560, easing: SALE }); pie.textContent = `Lucía, ${total}`; pie.classList.add("si"); aparece(pie, 8);
      });
      $("button", hecho).addEventListener("click", () => { hecho.hidden = true; form.inert = false; ver(); });
      pie.textContent = "Próximos 10 días"; ver(); verCal(); return { app, dueno, clave: boton };
    } },

    // ---------- Consultorio: las consultas las contesta la página ----------
    consultorio: { marca: "molar", armar() {
      const PREGUNTAS = [["¿Toman obra social?", "obras"], ["¿Dónde queda?", "mapa"], ["¿Qué horario tienen?", "hora"], ["¿Dan turnos?", "turno"]]; let faltan = 0;
      const app = nodo(`<div class="app molar"><header>${foto("muela", "Una muela blanca sobre fondo verde agua", 900, 420)}${mk("molar")}<h3>Odontología para toda la&nbsp;familia</h3></header>
        <div class="cuerpo"><span class="b1" data-r="turno">Sacar turno</span>
        <p data-r="hora"><span>Lunes a viernes</span><b>9 a 19 h</b></p><p data-r="obras"><span>Obras sociales</span><b>Sí, 12 convenios</b></p>
        <div class="mapa" data-r="mapa"><svg viewBox="0 0 252 92" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><rect width="252" height="92" fill="#DCEBE6"/><rect x="118" y="34" width="50" height="26" fill="#B4DFC9"/><path d="M0 24H252M0 66H252M44 0V92M108 0V92M174 0V92M8 92 92 0" stroke="#fff" stroke-width="8"/><path d="M142 18c-8 0-14 6-14 13.500 0 9.500 14 22 14 22s14-12.500 14-22C156 24 150 18 142 18z" fill="#00796B"/><circle cx="142" cy="31.500" r="5" fill="#fff"/></svg><b>San Martín 320</b></div></div>
        <i class="aro" aria-hidden="true"></i></div>`);
      const dueno = nodo('<div class="tarjeta preguntas"><header><h3>Te preguntan</h3><span></span></header><div></div></div>');
      const caja = $("div", dueno), pie = $("header span", dueno), aro = $(".aro", app);
      const contar = () => { pie.textContent = faltan ? `${faltan} sin contestar` : ""; };
      function repartir(ya) {
        faltan = PREGUNTAS.length; contar(); $("h3", dueno).textContent = "Te preguntan"; aro.style.opacity = 0;
        caja.replaceChildren(...PREGUNTAS.map(([t, r], i) => { const b = nodo(`<button type="button">${t}</button>`); b.addEventListener("click", () => { usar(); contestar(b, r); }, { once: true }); if (!ya) animar(b, [{ transform: "translateY(18px) scale(.8)", opacity: 0 }, { transform: "none", opacity: 1 }], { duration: 420, delay: 80 + i * 90, easing: SALTA, fill: "backwards" }); return b; }));
      }
      async function contestar(b, r) {
        const blanco = $(`[data-r="${r}"]`, app), A = b.getBoundingClientRect(), Z = blanco.getBoundingClientRect(); b.style.pointerEvents = "none"; b.style.zIndex = 5;
        await animar(b, [{ transform: "none", opacity: 1 }, { opacity: 1, offset: .72 }, { transform: `translate(${Z.left + Z.width / 2 - A.left - A.width / 2}px,${Z.top + Z.height / 2 - A.top - A.height / 2}px) scale(.5)`, opacity: 0 }], { duration: 520, easing: "cubic-bezier(.5,0,.3,1)", fill: "forwards" }).finished.catch(() => {});
        b.style.visibility = "hidden"; let x = 0, y = 0, q = blanco; while (q && q !== app) { x += q.offsetLeft; y += q.offsetTop; q = q.offsetParent; }
        Object.assign(aro.style, { left: x - 5 + "px", top: y - 5 + "px", width: blanco.offsetWidth + 10 + "px", height: blanco.offsetHeight + 10 + "px", opacity: 1 });
        animar(aro, [{ transform: "scale(1.16)", opacity: 0 }, { transform: "none", opacity: 1 }], { duration: 380, easing: SALTA });
        faltan--; contar(); if (faltan) return;
        await espera(quieta() ? 0 : 650); $("h3", dueno).textContent = "Cuatro consultas contestadas";
        const fin = nodo('<p>Las respondió la página. Vos seguiste con lo tuyo. <button type="button">Que pregunten de nuevo</button></p>'); caja.replaceChildren(fin); aparece(fin);
        $("button", fin).addEventListener("click", () => repartir());
      }
      repartir(true); return { app, dueno, clave: null };
    } },

    // ---------- Taller mecánico: el cliente sigue su auto ----------
    taller: { marca: "bujia", armar() {
      const PASOS = [["Ingresó", "Tu auto ya está en el taller"], ["En arreglo", "Lo estamos arreglando"], ["Listo", "Tu auto está listo"]]; let e = 1, plazo = 0;
      const app = nodo(`<div class="app bujia">${foto("bujia", "Una bujía metálica sobre fondo amarillo", 720, 940)}${mk("bujia")}
        <div class="cuerpo"><h3></h3><div class="avance"><i></i><i></i><i></i></div><p><span>Cambio de bujías y aceite</span><b>$ 86.000</b></p></div>
        <div class="empuje" hidden><b>Bujía</b><span>Tu auto está listo. Pasá hasta las 18.</span></div></div>`);
      const dueno = nodo('<div class="tarjeta estados"><header><h3>El auto de Martín</h3><span>AB 123 CD</span></header><div class="tramos" role="group" aria-label="Estado del auto"></div><p>Con cada cambio, a Martín le llega un aviso.</p></div>');
      const titulo = $("h3", app), tramos = $$(".avance i", app), empuje = $(".empuje", app);
      const ver = () => { titulo.textContent = PASOS[e][1]; tramos.forEach((t, i) => t.classList.toggle("si", i <= e)); };
      const op = opciones($(".tramos", dueno), PASOS.map((p) => p[0]), e, (i) => {
        if (i === e) return; e = i; ver(); aparece(titulo, 18); clearTimeout(plazo);
        if (i < 2) { empuje.hidden = true; return; }
        empuje.hidden = false; animar(empuje, [{ transform: "translateY(-160%)" }, { transform: "none" }], { duration: 560, easing: SALE });
        plazo = setTimeout(() => animar(empuje, [{ transform: "none" }, { transform: "translateY(-160%)" }], { duration: 320, easing: "cubic-bezier(.5,0,.8,.4)" }).finished.then(() => { empuje.hidden = true; }, () => {}), 5200);
      });
      ver(); return { app, dueno, clave: op.bs[2] };
    } },

    // ---------- Restaurante: el pedido llega escrito ----------
    restaurante: { marca: "nogal", armar() {
      const PLATOS = [["Doble cheddar", "Doble carne, tomate y pepino", 14500, "hamburguesa"], ["Margarita", "Muzzarella y albahaca", 16200, "pizza"], ["Negroni", "Gin, vermut y bitter", 9800, "negroni"]], cuantos = [1, 0, 1];
      const app = nodo(`<div class="app nogal-app"><header>${mk("nogal")}<span>Mesa 4</span></header>
        <ul>${PLATOS.map(([t, x, p, f]) => `<li>${foto(f, t, 240, 240)}<div><b>${t}</b><small>${x}</small><b>${pesos(p)}</b></div><button type="button" aria-label="Sumar ${t}"><span></span></button></li>`).join("")}</ul>
        <button type="button" class="b1"><span></span><b></b></button></div>`);
      const dueno = nodo('<div class="tarjeta comanda"><header><h3>Pedidos</h3><span></span></header><p class="vacio">Acá te llega el pedido, escrito y con el total. Nadie tiene que anotar.</p></div>');
      const botones = $$("li button", app), pedir = $(".b1", app);
      const ver = () => { const n = cuantos.reduce((x, y) => x + y, 0), t = cuantos.reduce((x, y, i) => x + y * PLATOS[i][2], 0); botones.forEach((b, i) => { b.classList.toggle("si", cuantos[i] > 0); b.firstChild.textContent = cuantos[i] || "+"; }); pedir.disabled = !n; pedir.firstChild.textContent = n ? `Pedir ${n}` : "Elegí algo"; pedir.lastChild.textContent = n ? pesos(t) : ""; return t; };
      botones.forEach((b, i) => b.addEventListener("click", () => { usar(); cuantos[i] = cuantos[i] > 8 ? 0 : cuantos[i] + 1; ver(); animar(b, [{ transform: "scale(.8)" }, { transform: "none" }], { duration: 340, easing: SALTA }); }));
      pedir.addEventListener("click", async () => {
        usar(); const total = ver(), lineas = PLATOS.map((p, i) => cuantos[i] ? `<li><b>${cuantos[i]}</b>${p[0]}</li>` : "").join(""); cuantos.fill(0); ver(); pedir.firstChild.textContent = "Pedido enviado"; asegurar();
        await llevar(pedir, $("h3", dueno)); $("h3", dueno).textContent = "Pedido de la mesa 4"; $("header span", dueno).textContent = ahora();
        const hoja = nodo(`<div class="hoja"><ul>${lineas}</ul><p><span>Total</span><b>${pesos(total)}</b></p></div>`); $(".vacio, .hoja", dueno).replaceWith(hoja); animar(hoja, [{ transform: "translateY(-22px)", opacity: 0 }, { transform: "none", opacity: 1 }], { duration: 460, easing: SALE });
      });
      ver(); return { app, dueno, clave: pedir };
    } }
  };

  /* ================= Cambio de negocio ================= */
  const ORDEN = Object.keys(NEGOCIOS), armados = {}; let vez = 0;
  function armado(id) {
    if (armados[id]) return armados[id];
    const x = NEGOCIOS[id].armar(); x.app.hidden = x.dueno.hidden = true; pantalla.append(x.app); lado.append(x.dueno);
    x.fotos = Promise.race([Promise.all($$("img", x.app).map((i) => i.decode().catch(() => {}))), espera(1200)]);
    return (armados[id] = x);
  }
  // Telón con el color y la marca del negocio: tapa la pantalla en diagonal y descubre la página nueva
  const velo = (id) => nodo(`<div class="velo v-${NEGOCIOS[id].marca}" aria-hidden="true"><div>${mk(NEGOCIOS[id].marca)}</div></div>`);
  const entra = (v, op) => animar(v, [{ transform: "translateX(-101%)" }, { transform: "none" }], { duration: 300, easing: "cubic-bezier(.5,0,.25,1)", fill: "both", ...op });
  const sale = (v) => animar(v, [{ transform: "none" }, { transform: "translateX(101%)" }], { duration: 400, easing: "cubic-bezier(.55,0,.2,1)", fill: "both" }).finished.then(() => v.remove(), () => v.remove());
  const marcar = (id) => solapas.forEach((b) => { const si = b.dataset.rubro === id; b.setAttribute("aria-selected", si); b.tabIndex = si ? 0 : -1; if (si) { taller.setAttribute("aria-labelledby", b.id); ayuda.textContent = $("span", b).textContent; } });
  function cambiar(id) {
    for (const k in armados) armados[k].app.hidden = armados[k].dueno.hidden = k !== id;
    taller.dataset.rubro = id;
  }
  async function mostrar(id, deUna) {
    if (id === actual) return;
    const mia = ++vez, x = armado(id); actual = id; marcar(id);
    solapas[0].parentNode.classList.remove("desfila"); solapas.forEach((b) => b.classList.remove("pasa"));
    if (deUna || quieta()) { $$(".velo", pantalla).forEach((v) => v.remove()); cambiar(id); return; }
    const v = velo(id), viejos = $$(".velo", pantalla); pantalla.append(v);
    await Promise.all([Promise.race([entra(v).finished, espera(500)]), espera(560), x.fotos]);
    if (mia !== vez) return;
    viejos.forEach((q) => q.remove()); cambiar(id); sale(v);
    // La tarjeta no se va: queda en su lugar y cambia lo que tiene adentro
    [...x.dueno.children].forEach((n, i) => animar(n, [{ transform: "translateY(16px)", opacity: 0 }, { transform: "none", opacity: 1 }], { duration: 440, delay: 60 + i * 70, easing: SALE, fill: "backwards" }));
    // Un solo guiño sobre lo que hay que tocar, si la persona no lo tocó antes
    if (x.clave && !x.guino) { x.guino = true; usado = false; await espera(1100); if (mia === vez && !usado) { x.clave.classList.add("guino"); setTimeout(() => x.clave.classList.remove("guino"), 1700); } }
  }
  solapas.forEach((b, i) => {
    const ir = (foco) => { usar(); elegido = b.dataset.rubro; alElegir(elegido); mostrar(elegido); if (foco) b.focus(); };
    b.addEventListener("click", () => ir());
    b.addEventListener("keydown", (e) => { const d = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key]; if (d) { e.preventDefault(); const o = solapas[(i + d + 6) % 6]; o.click(); o.focus(); } });
  });

  // La primera vez que se ve: desfilan las otras cinco marcas y vuelve a la primera
  async function presentar(deUna) {
    if (quieta() || deUna) return;
    const fila = solapas[0].parentNode;
    const mia = ++vez, resto = ORDEN.filter((k) => k !== actual); await espera(480); if (mia !== vez) return; let ultimo = null; fila.classList.add("desfila");
    for (const id of resto) {
      if (mia !== vez) return;
      const v = velo(id); pantalla.append(v); entra(v, { duration: 280 }); const tapado = ultimo; if (tapado) setTimeout(() => tapado.remove(), 300); ultimo = v;
      solapas.forEach((b) => b.classList.toggle("pasa", b.dataset.rubro === id)); await espera(250);
    }
    await espera(160); if (mia !== vez) return;
    fila.classList.remove("desfila"); solapas.forEach((b) => b.classList.remove("pasa")); sale(ultimo);
    await espera(900); if (mia === vez && !usado && armados[actual].demo) armados[actual].demo();
  }
  mostrar("tienda", true);

  return { presentar, mostrar, get elegido() { return elegido; }, set alElegir(f) { alElegir = f; } };
})();
