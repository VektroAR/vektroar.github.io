/* La V de Vektro en 3D, calculada en vivo por la placa de video.
   WebGL directo, sin librerías: todo el archivo pesa menos que una foto.
   Vive en la portada: un estudio negro con luz violeta de costado. Si nadie la toca, a los pocos segundos
   se queda quieta y deja de gastar batería. */
const Escena = (() => {
  "use strict";

  /* ---------- Forma: sale del isotipo, en unidades de la V (2 de alto) ---------- */
  const ESCALA = 2 / 317.5, PISO = -1, FONDO = .56, CANTO = .0125;
  const punto = ([x, y]) => [(x - 627) * ESCALA, (637.75 - y) * ESCALA];
  const BLANCA = [[404, 479], [523.5, 479], [687, 765], [669, 796.5], [583.5, 796.5]].map(punto);
  const VIOLETA = [[732, 479], [850, 479], [749, 655.5], [630, 655.5]].map(punto);

  function malla(pts) {
    const area = pts.reduce((s, [x, y], i) => { const [a, b] = pts[(i + 1) % pts.length]; return s + x * b - a * y; }, 0);
    if (area < 0) pts = [...pts].reverse();
    // Contorno con las esquinas apenas redondeadas: ahí es donde se engancha la luz
    const n = pts.length, vuelta = [];
    for (let i = 0; i < n; i++) {
      const p = pts[i], a = pts[(i + n - 1) % n], b = pts[(i + 1) % n];
      const u = ([x, y]) => { const l = Math.hypot(x, y); return [x / l, y / l]; };
      const d1 = u([p[0] - a[0], p[1] - a[1]]), d2 = u([b[0] - p[0], b[1] - p[1]]);
      const giro = Math.acos(Math.min(1, d1[0] * d2[0] + d1[1] * d2[1])), t = CANTO * Math.tan(giro / 2);
      const n1 = [d1[1], -d1[0]], c = [p[0] - d1[0] * t - n1[0] * CANTO, p[1] - d1[1] * t - n1[1] * CANTO];
      for (let k = 0; k <= 6; k++) {
        const g = giro * k / 6, nx = n1[0] * Math.cos(g) - n1[1] * Math.sin(g), ny = n1[0] * Math.sin(g) + n1[1] * Math.cos(g);
        vuelta.push([c[0] + nx * CANTO, c[1] + ny * CANTO, nx, ny]);
      }
    }
    const v = [], ind = [], N = vuelta.length, m = FONDO / 2;
    const anillo = (meter, z, nr, nz) => { const b = v.length / 6; for (const [x, y, nx, ny] of vuelta) v.push(x - nx * meter, y - ny * meter, z, nx * nr, ny * nr, nz); return b; };
    const coser = (a, b) => { for (let i = 0; i < N; i++) { const j = (i + 1) % N; ind.push(a + i, b + i, b + j, a + i, b + j, a + j); } };
    const tapa = (z, nz) => {
      const cx = vuelta.reduce((s, p) => s + p[0], 0) / N, cy = vuelta.reduce((s, p) => s + p[1], 0) / N;
      const b = v.length / 6; v.push(cx, cy, z, 0, 0, nz); const r = anillo(CANTO, z, 0, nz);
      for (let i = 0; i < N; i++) nz > 0 ? ind.push(b, r + i, r + (i + 1) % N) : ind.push(b, r + (i + 1) % N, r + i);
    };
    tapa(m, 1);
    let antes = null;
    for (const lado of [1, -1]) for (let k = 0; k <= 5; k++) {
      const g = (lado > 0 ? k : 5 - k) / 5 * Math.PI / 2;
      const a = anillo(CANTO * (1 - Math.sin(g)), lado * (m - CANTO * (1 - Math.cos(g))), Math.sin(g), lado * Math.cos(g));
      if (antes !== null) coser(antes, a);
      antes = a;
    }
    tapa(-m, -1);
    return { v: new Float32Array(v), i: new Uint16Array(ind) };
  }

  /* ---------- Programas de la placa de video ---------- */
  const VERT = `
    attribute vec3 aP, aN;
    uniform mat4 uVP, uM;
    uniform vec4 uProy;              // w: 0 normal, 1 espejo (el reflejo en el piso)
    varying vec3 vP, vN, vO;
    void main() {
      vec4 p = uM * vec4(aP, 1.);
      vP = p.xyz; vO = aP; vN = mat3(uM[0].xyz, uM[1].xyz, uM[2].xyz) * aN;
      if (uProy.w > .5) p.y = ${(2 * PISO).toFixed(1)} - p.y;
      gl_Position = uVP * p;
    }`;

  const FRAG = `
    precision highp float;
    varying vec3 vP, vN, vO;
    uniform vec3 uCam, uColor, uLlave;
    uniform vec4 uProy, uLuz;        // uLuz: principal, violeta, borde, destello
    uniform vec4 uPieza;             // x: 1 si es la violeta. yzw: cuánto se corrió la violeta de su lugar

    float corte(float q, float m, float k) { return (1. - smoothstep(m - k, m + k, q)) * m / max(m, k); }
    // Reflejo de una luz rectangular de estudio, más borroso cuanto más lejos
    float caja(vec3 R, vec3 C, vec3 U, vec3 W, vec2 m, float s) {
      vec3 n = cross(U, W);
      float t = dot(C - vP, n) / dot(R, n);
      if (t <= 0.) return 0.;
      vec3 h = vP + R * t - C;
      return corte(abs(dot(h, U)), m.x, s * t) * corte(abs(dot(h, W)), m.y, s * t);
    }
    float llega(vec3 N, vec3 C, float w) {
      vec3 L = C - vP; float d = dot(L, L);
      return max(0., (dot(N, L) / sqrt(d) + w) / (1. + w)) * dot(C, C) / d;
    }
    void main() {
      vec3 N = normalize(vN), V = normalize(uCam - vP), R = reflect(-V, N);
      float roce = pow(1. - max(dot(N, V), 0.), 5.), F = .042 + .34 * roce;

      // Luz principal: caja blanca, arriba a la izquierda. Sigue al puntero
      vec3 kU = normalize(cross(vec3(0., 1., 0.), uLlave)), kW = normalize(cross(uLlave, kU));
      vec3 tV = vec3(3.9, .7, 1.5), tU = normalize(vec3(-1.5, 0., 3.9)), tB = vec3(-1.6, 3.4, -2.4);
      vec3 violeta = vec3(.42, .27, 1.04);
      vec3 dif = vec3(1., .975, 1.015) * uLuz.x * 1.02 * llega(N, uLlave, .12)
               + violeta * (uLuz.y * .98 + uLuz.w * .9) * llega(N, tV, .1)
               + vec3(.55, .5, .8) * uLuz.z * .5 * llega(N, tB, .05)
               + vec3(.010, .007, .030)
               + vec3(.05, .01, .2) * max(0., -N.y) * .6;
      vec3 bri = vec3(1., .98, 1.) * uLuz.x * 9. * caja(R, uLlave, kU, kW, vec2(1.5, 1.05), .16)
               + vec3(.5, .3, 1.) * (uLuz.y + uLuz.w) * 9. * caja(R, tV, tU, vec3(0., 1., 0.), vec2(.5, 1.7), .12)
               + vec3(.9, .88, 1.) * uLuz.z * 8. * caja(R, tB, vec3(1., 0., 0.), normalize(vec3(0., .58, .82)), vec2(1.9, .5), .14);

      // Donde las dos piezas se tocan hay menos luz, y la que rebota es violeta
      vec2 p = vO.xy - (uPieza.x > .5 ? vec2(0.) : uPieza.yz);
      float junta = uPieza.x > .5 ? dot(vO.xy - vec2(-.0164, -.1118), vec2(.868, .4965))
                                  : -dot(p - vec2(.0189, -.1118), vec2(-.8658, .5004));
      junta = smoothstep(-.02, .46, abs(junta) + max(0., -.1118 - p.y) * .9 + abs(uPieza.w) * .6);
      float costado = 1. - smoothstep(.5, .95, abs(normalize(mat3(1.) * vN).z));
      dif *= mix(vec3(1.), mix(vec3(.42, .28, .62), vec3(1.), junta), costado);
      dif *= mix(.62, 1., smoothstep(0., .55, vP.y - ${PISO.toFixed(1)} + .5 * max(0., N.z)));

      vec3 c = uColor * dif + min(bri * F * mix(.55, 1., junta), vec3(1.1)) * mix(1., .62, uPieza.x);
      vec3 c4 = c * c; c4 *= c4; c = c / pow(1. + c4 * c4, vec3(.125));
      float a = uProy.w > .5 ? exp(-(vP.y - ${PISO.toFixed(1)}) * 1.25) : 1.;
      gl_FragColor = vec4(pow(max(c, 0.), vec3(.4545)) * a, a);
    }`;

  const PLANO = `attribute vec2 aQ; varying vec2 vQ; void main() { vQ = aQ; gl_Position = vec4(aQ, 0., 1.); }`;

  const BORRON = `
    precision mediump float;
    varying vec2 vQ;
    uniform sampler2D uT;
    uniform vec4 uB;                 // xy: dirección en texels. z: altura donde toca el piso. w: cuánto crece
    void main() {
      vec2 u = vQ * .5 + .5;
      float r = .6 + max(0., uB.z - u.y) * uB.w;
      vec4 s = texture2D(uT, u) * .2;
      for (int i = 1; i < 6; i++) {
        float f = float(i); vec2 d = uB.xy * f * r * .55;
        s += (texture2D(uT, u + d) + texture2D(uT, u - d)) * (.16 - .026 * (f - 1.));
      }
      gl_FragColor = s / 1.28;
    }`;

  const FONDOS = `
    precision highp float;
    varying vec2 vQ;
    uniform vec4 uRayo;              // tangentes y centro óptico
    uniform vec3 uCam;
    uniform vec4 uLuz;
    uniform sampler2D uT;
    float bulto(vec2 p, vec2 c, vec2 m, float s) {
      vec2 q = max(abs(p - c) - m, 0.) / s;
      return exp(-dot(q, q));
    }
    void main() {
      vec3 d = vec3((vQ - uRayo.zw) * uRayo.xy, -1.);
      vec4 r = texture2D(uT, vQ * .5 + .5);
      vec3 c;
      // Pared: una ventana de luz gris detrás de la V. El piso la refleja, estirada.
      // La pared y el piso se funden en curva, como el fondo sin fin de un estudio
      float zp = uCam.z + 5., borde = (${PISO.toFixed(1)} - uCam.y) / zp;
      vec3 q = uCam + d * zp, s = uCam + d * min((${PISO.toFixed(1)} - uCam.y) / min(d.y, -.0001), 60.);
      float k = smoothstep(borde + .035, borde - .045, d.y);
      float pared = bulto(q.xy, vec2(-1.45, .62), vec2(.4, .8), 1.2) * .8 + bulto(q.xy, vec2(-2.05, -1.15), vec2(1.3, .1), .62) * .5;
      float suelo = bulto(vec2(s.x * 1.1, s.z), vec2(-2.5, -5.), vec2(1.5, .4), 1.7) * .62;
      c = vec3(.142, .140, .150) * mix(pared, suelo, k) * uLuz.x;
      c += vec3(.012, .002, .055) * bulto(q.xy, vec2(2., -.2), vec2(.2, .3), 1.5) * (1. - k) * uLuz.y;
      float v = bulto(s.xz, vec2(4.9, 1.4), vec2(1.1, .7), 2.) + bulto(s.xz, vec2(-5.3, 2.3), vec2(.9, .5), 1.9) * .95;
      c += vec3(.066, .001, .46) * v * k * uLuz.y;
      c += vec3(.12, .015, .66) * bulto(s.xz, vec2(.9, .2), vec2(.3, .1), 1.7) * k * uLuz.w;
      c *= 1. - .85 * k * bulto(s.xz, vec2(0., -.05), vec2(.2, .12), .34);
      c += vec3(.0006, .0004, .0021) * uLuz.y;
      c = pow(max(c, 0.), vec3(.4545));
      c = c * (1. - r.a * .55) + r.rgb * .34;
      float g = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))));
      gl_FragColor = vec4(c + (g - .5) / 200., 1.);
    }`;

  /* ---------- Motor ---------- */
  let gl, lienzo, P = {}, B = {}, F = [], listo = false;
  let W = 0, H = 0, dpr = 1, tope = 2, casa = null, plano = null;

  function programa(vs, fs) {
    const p = gl.createProgram();
    for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
      const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); gl.attachShader(p, x);
      p.partes = (p.partes || []).concat(x);
    }
    gl.bindAttribLocation(p, 0, "aP"); gl.bindAttribLocation(p, 1, "aN"); gl.bindAttribLocation(p, 0, "aQ");
    gl.linkProgram(p);
    return p;
  }
  function revisar(p) {
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(p.partes.map((x) => gl.getShaderInfoLog(x)).join("\n") || gl.getProgramInfoLog(p));
    const u = {};
    for (let i = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) - 1; i >= 0; i--) { const { name } = gl.getActiveUniform(p, i); u[name] = gl.getUniformLocation(p, name); }
    return { p, u };
  }
  const bufer = (tipo, datos) => { const b = gl.createBuffer(); gl.bindBuffer(tipo, b); gl.bufferData(tipo, datos, gl.STATIC_DRAW); return b; };

  // La placa compila en paralelo mientras la página sigue: solo se pregunta cada tanto si ya terminó
  function preparar() {
    const crudos = { solido: programa(VERT, FRAG), borron: programa(PLANO, BORRON), fondo: programa(PLANO, FONDOS) };
    const ext = gl.getExtension("KHR_parallel_shader_compile"), tope = performance.now() + 4000; gl.flush();
    return new Promise((bien, mal) => {
      const ver = () => {
        if (ext && performance.now() < tope && !Object.values(crudos).every((p) => gl.getProgramParameter(p, ext.COMPLETION_STATUS_KHR))) return setTimeout(ver, 24);
        try { for (const k in crudos) P[k] = revisar(crudos[k]); armar(); bien(true); } catch (e) { mal(e); }
      };
      setTimeout(ver, 420); // preguntar antes de tiempo traba la página: se le da un rato
    });
  }
  function armar() {
    const subir = (m) => ({ v: bufer(gl.ARRAY_BUFFER, m.v), i: bufer(gl.ELEMENT_ARRAY_BUFFER, m.i), n: m.i.length });
    B = { blanca: subir(malla(BLANCA)), violeta: subir(malla(VIOLETA)), hoja: bufer(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3])) };
    F = [0, 1].map(() => ({ t: gl.createTexture(), f: gl.createFramebuffer(), w: 0, h: 0 }));
    gl.enable(gl.CULL_FACE);
    listo = true;
  }

  function medir() {
    if (!casa || !gl || !F.length) return;
    const w = casa.clientWidth, h = casa.clientHeight;
    if (!w || !h) return;
    dpr = Math.min(window.devicePixelRatio || 1, tope);
    const a = Math.round(w * dpr), b = Math.round(h * dpr);
    if (lienzo.width !== a || lienzo.height !== b) { lienzo.width = a; lienzo.height = b; }
    W = w; H = h;
    const fw = Math.max(64, Math.round(w / 3)), fh = Math.max(64, Math.round(h / 3));
    for (const o of F) {
      if (o.w === fw && o.h === fh) continue;
      o.w = fw; o.h = fh;
      gl.bindTexture(gl.TEXTURE_2D, o.t);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, fw, fh, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      for (const [k, x] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, x);
      gl.bindFramebuffer(gl.FRAMEBUFFER, o.f);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, o.t, 0);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }

  /* ---------- Movimiento ---------- */
  // Resorte: va a su lugar solo, a cualquier velocidad de pantalla
  const resorte = (v, k, r) => ({ v, x: v, vel: 0, k, r, paso(dt) { for (let q = dt; q > 0; q -= .008) { const h = Math.min(q, .008); this.vel += ((this.v - this.x) * this.k - this.vel * this.r) * h; this.x += this.vel * h; } return this.x; }, ya(v) { this.v = this.x = v; this.vel = 0; } });
  const m = {
    giroX: resorte(0, 60, 13), giroY: resorte(0, 60, 13), luzX: resorte(0, 40, 11), luzY: resorte(0, 40, 11),
    bx: resorte(0, 95, 15), by: resorte(0, 95, 15), bz: resorte(0, 70, 13), bg: resorte(0, 70, 13),
    vx: resorte(0, 120, 13), vy: resorte(0, 150, 13), vz: resorte(0, 80, 13), vg: resorte(0, 60, 11), vc: resorte(0, 80, 12),
    bajada: resorte(0, 40, 13)
  };
  const luz = { x: 0, y: 0, z: 0, w: 0 }, meta = { x: 1, y: 1, z: 1 };
  let animo = 1, tocado = 0, reloj = 0, vivo = false, ultimo = 0, quieta = false, enVista = true, alTerminar = null, cuadros = [], prendido = 0;

  function matriz(ry, rx, rz, x, y, z, px = 0, py = 0) {
    const a = Math.cos(ry), b = Math.sin(ry), c = Math.cos(rx), d = Math.sin(rx), e = Math.cos(rz), f = Math.sin(rz);
    const M = [a * e + b * d * f, c * f, -b * e + a * d * f, 0, -a * f + b * d * e, c * e, b * f + a * d * e, 0, b * c, -d, a * c, 0, 0, 0, 0, 1];
    // Gira alrededor de (px, py), no del centro de la V
    for (let i = 0; i < 3; i++) M[12 + i] = -(M[i] * px + M[4 + i] * py) + [px + x, py + y, z][i];
    return M;
  }
  function por(A, C) { const o = new Array(16); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) o[j * 4 + i] = A[i] * C[j * 4] + A[4 + i] * C[j * 4 + 1] + A[8 + i] * C[j * 4 + 2] + A[12 + i] * C[j * 4 + 3]; return o; }

  function dibujar() {
    const q = plano(W, H), lejos = q.lejos || 7, tan = H / (q.alto * lejos), asp = W / H, camY = q.camara ?? .12;
    const ox = q.x / W * 2 - 1, oy = 1 - q.y / H * 2 + camY / (tan * lejos);
    const cerca = 1.2, atras = 30;
    const VP = [1 / (tan * asp), 0, 0, 0, 0, 1 / tan, 0, 0, -ox, -oy, -(atras + cerca) / (atras - cerca), -1, 0, -camY / tan + oy * lejos - oy * 0, 0, 0];
    // La cámara está en (0, camY, lejos): se corre el mundo y después se proyecta
    VP[12] = ox * lejos; VP[13] = -camY / tan + oy * lejos; VP[14] = (atras + cerca) / (atras - cerca) * lejos - 2 * atras * cerca / (atras - cerca); VP[15] = lejos;
    const vaiven = quieta ? 0 : animo, t = reloj;
    const giro = (q.giro ?? -.44) + m.giroX.x + Math.sin(t * .55) * .075 * vaiven + m.bajada.x * .5, cabeceo = m.giroY.x + Math.sin(t * .41 + 1) * .012 * vaiven;
    const base = matriz(giro, 0, 0, 0, 0, 0), incl = matriz(0, cabeceo, 0, 0, 0, 0, 0, PISO), G = por(incl, base);
    const Mb = por(G, matriz(m.bg.x, 0, 0, m.bx.x, m.by.x, m.bz.x, -.25, 0));
    const Mv = por(G, matriz(m.vg.x, 0, m.vc.x, m.vx.x, m.vy.x, m.vz.x, .71, .44));
    const llave = [-2.7 + m.luzX.x * 2.6, 2.3 + m.luzY.x * 1.5, 4.6], cam = [0, camY, lejos];
    const L = [luz.x, luz.y, luz.z, luz.w];

    const pieza = (cual, M, color, esVio, proy) => {
      const u = P.solido.u, b = B[cual];
      gl.uniformMatrix4fv(u.uM, false, M); gl.uniform3fv(u.uColor, color); gl.uniform4f(u.uPieza, esVio, m.vx.x, m.vy.x, m.vz.x);
      gl.bindBuffer(gl.ARRAY_BUFFER, b.v); gl.enableVertexAttribArray(0); gl.enableVertexAttribArray(1);
      gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 24, 12);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, b.i); gl.drawElements(gl.TRIANGLES, b.n, gl.UNSIGNED_SHORT, 0);
    };
    const solidos = (proy) => {
      const u = P.solido.u; gl.useProgram(P.solido.p);
      gl.uniformMatrix4fv(u.uVP, false, VP); gl.uniform4f(u.uProy, 0, 0, 0, proy); gl.uniform4fv(u.uLuz, L);
      gl.uniform3f(u.uCam, cam[0], proy === 1 ? 2 * PISO - camY : camY, lejos); gl.uniform3fv(u.uLlave, llave);
      pieza("blanca", Mb, [.87, .85, .885], 0);
      pieza("violeta", Mv, [.188, .0415, .98], 1);
    };
    const hoja = () => { gl.bindBuffer(gl.ARRAY_BUFFER, B.hoja); gl.disableVertexAttribArray(1); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); gl.drawArrays(gl.TRIANGLES, 0, 3); };

    // 1. Reflejo en el piso, chico y después borroneado
    gl.disable(gl.BLEND); gl.bindFramebuffer(gl.FRAMEBUFFER, F[0].f); gl.viewport(0, 0, F[0].w, F[0].h);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    gl.cullFace(gl.FRONT); solidos(1); gl.cullFace(gl.BACK);
    const toca = (((PISO - camY) / (tan * lejos)) + oy) * .5 + .5;
    gl.useProgram(P.borron.p); gl.uniform1i(P.borron.u.uT, 0); gl.activeTexture(gl.TEXTURE0);
    for (const [de, a, dx, dy] of [[0, 1, 1 / F[0].w, 0], [1, 0, 0, 1 / F[0].h]]) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, F[a].f); gl.bindTexture(gl.TEXTURE_2D, F[de].t);
      gl.uniform4f(P.borron.u.uB, dx, dy, toca, 26); hoja();
    }
    // 2. Fondo
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, lienzo.width, lienzo.height);
    const f = P.fondo.u; gl.useProgram(P.fondo.p); gl.bindTexture(gl.TEXTURE_2D, F[0].t); gl.uniform1i(f.uT, 0);
    gl.uniform4f(f.uRayo, tan * asp, tan, ox, oy); gl.uniform3fv(f.uCam, cam); gl.uniform4fv(f.uLuz, L);
    gl.disable(gl.DEPTH_TEST); hoja();
    // 3. La V
    gl.enable(gl.DEPTH_TEST); gl.clear(gl.DEPTH_BUFFER_BIT); solidos(0); gl.disable(gl.DEPTH_TEST);
  }

  function cuadro(ahora) {
    vivo = false;
    const dt = Math.max(0, Math.min(.05, (ahora - ultimo) / 1000)); ultimo = ahora;
    if (!quieta) reloj += dt;
    const descansa = ahora - tocado > 9000; animo += ((descansa ? 0 : 1) - animo) * (1 - Math.exp(-dt * (descansa ? 1.1 : 2.4)));
    for (const k in m) m[k].paso(dt);
    const s = 1 - Math.exp(-dt * 5.5);
    for (const k of ["x", "y", "z"]) luz[k] += (meta[k] - luz[k]) * s;
    luz.w *= Math.exp(-dt * 3.2);
    dibujar();
    // Si el celular no llega, se dibuja con menos puntos. No se saca nada
    if (++prendido > 30 && cuadros.push(ahora) > 40) {
      const ms = (cuadros[40] - cuadros[0]) / 40; cuadros = [];
      if (ms > 21 && tope > 1) { tope = Math.max(1, tope - .35); medir(); }
    }
    if (!quieta && !(descansa && animo < .004 && luz.w < .004 && Object.values(m).every((r) => Math.abs(r.vel) < .001 && Math.abs(r.x - r.v) < .001))) seguir();
  }
  const tocar = () => { tocado = performance.now(); if (!vivo) despertar(); };
  function seguir() { if (!vivo && listo && enVista && !document.hidden) { vivo = true; requestAnimationFrame(cuadro); } }
  function despertar() { ultimo = tocado = performance.now(); cuadros = []; seguir(); }

  document.addEventListener("visibilitychange", despertar);
  const vigia = "IntersectionObserver" in window && new IntersectionObserver((e) => { enVista = e[e.length - 1].isIntersecting; if (enVista) despertar(); }, { rootMargin: "60px" });
  const regla = "ResizeObserver" in window && new ResizeObserver(() => { medir(); if (listo && W) dibujar(); });

  const espera = (ms) => new Promise((r) => setTimeout(r, ms));
  // Antes de la entrada: luz apagada, la blanca fuera de cuadro y la violeta apoyada en el piso
  function aOscuras() {
    Object.assign(luz, { x: 0, y: 0, z: 0, w: 0 }); Object.assign(meta, { x: 0, y: 0, z: 0 });
    m.bx.ya(-1.25); m.by.ya(2.3); m.vx.ya(.42); m.vy.ya(-.888); m.vz.ya(.5); m.vg.ya(-.5); m.giroX.ya(-.34);
  }

  return {
    /** Arranca. Devuelve false si el navegador no tiene WebGL: ahí queda la foto de respaldo. */
    iniciar(donde, medidas, sinMovimiento) {
      lienzo = document.createElement("canvas"); lienzo.setAttribute("aria-hidden", "true"); lienzo.className = "lienzo";
      gl = lienzo.getContext("webgl", { alpha: false, antialias: true, powerPreference: "high-performance", stencil: false });
      if (!gl) return false;
      quieta = !!sinMovimiento;
      lienzo.addEventListener("webglcontextlost", (e) => { e.preventDefault(); listo = false; });
      lienzo.addEventListener("webglcontextrestored", () => preparar().then(() => { medir(); despertar(); }, () => {}));
      casa = donde; plano = medidas; donde.append(lienzo); medir();
      if (vigia) vigia.observe(donde);
      if (regla) regla.observe(donde);
      if (quieta) Object.assign(luz, { x: 1, y: 1, z: 1 }); else aOscuras();
      this.preparada = preparar().then(() => { medir(); dibujar(); despertar(); return true; }, (e) => { console.warn("Sin 3D:", e.message); gl = null; lienzo.remove(); return false; });
      return true;
    },
    /** Entrada: se prende la luz, cae la pieza blanca y la violeta sube a su lugar. */
    async entrada() {
      if (!gl || quieta) return;
      await this.preparada; if (!gl) return;
      aOscuras(); meta.y = .25;
      despertar(); await espera(60);
      Object.assign(meta, { x: .75, z: .6 }); m.bx.v = 0; m.by.v = 0; m.giroX.v = 0; await espera(430);
      Object.assign(meta, { x: 1, y: 1, z: 1 }); m.vx.v = m.vy.v = m.vz.v = m.vg.v = 0; m.vy.vel = 5.5; await espera(260);
      luz.w = 1.15;
    },
    /** La violeta salta un nivel, da una vuelta y vuelve a encajar. */
    salto() {
      if (!gl || quieta) return;
      tocar(); m.vy.vel = 9.5; m.vx.vel = 2.4; m.vg.x -= Math.PI * 2; luz.w = Math.max(luz.w, .7);
      setTimeout(() => { luz.w = 1.2; }, 520);
    },
    mirar(x, y) { if (quieta || !enVista) return; tocar(); m.giroX.v = x * .38; m.giroY.v = y * .07; m.luzX.v = x; m.luzY.v = -y; },
    /** La violeta se asoma: lo usa el botón de WhatsApp, que es la misma pieza. */
    levantar(si) { if (quieta) return; tocar(); m.vy.v = si ? .13 : 0; m.vx.v = si ? .075 : 0; if (si) luz.w = Math.max(luz.w, .45); },
    set quieta(v) { quieta = v; if (v) for (const k in m) m[k].ya(m[k].v); despertar(); },
    bajar(p) { m.bajada.v = quieta ? 0 : p; if (!quieta && enVista) tocar(); },
    /** Sin entrada: la V armada y con todas las luces. */
    async lista() {
      if (!gl) return;
      await this.preparada; if (!gl) return;
      for (const k of ["bx", "by", "bz", "bg", "vx", "vy", "vz", "vg", "vc", "giroX", "giroY"]) m[k].ya(0);
      Object.assign(luz, { x: 1, y: 1, z: 1, w: 0 }); Object.assign(meta, { x: 1, y: 1, z: 1 }); medir(); dibujar();
    },
    get estado() { return { listo, dpr, tope, W, H, enVista, dibujando: vivo }; },
    dibujar() { if (listo) dibujar(); }
  };
})();
