/* Intro "Horizonte" — Malama Digital
   La animación sigue una línea de tiempo (en segundos) y el scroll decide
   hasta qué punto de esa línea llegar:
   - al entrar en pantalla se dibuja el horizonte y sube el título
   - el primer tramo de scroll se va la portada y los orbes despegan al riel
   - después, cada tramo de scroll cambia de problema; el cambio se reproduce
     completo aunque el usuario deje de scrollear a mitad de camino.
   Si el sistema pide menos movimiento, los cambios son instantáneos. */

(function () {
  const raiz = document.querySelector('[data-hz]');
  if (!raiz) return;

  const NS = 'http://www.w3.org/2000/svg';
  const COLORES = ['#AB05F2', '#7D07F2', '#5207F2', '#23D9B7'];
  const CORTOS = (raiz.dataset.hzCortos || 'Web|Tienda|Mails|Marca').split('|');

  const escena = raiz.querySelector('.hz-escena');
  const svg = raiz.querySelector('.hz-svg');
  const hero = raiz.querySelector('.hz-hero');
  const titulo = hero.querySelector('h2');
  const lineas = Array.from(raiz.querySelectorAll('.hz-l > span'));
  const sub = raiz.querySelector('.hz-sub');
  const baja = raiz.querySelector('.hz-baja');
  const amb = raiz.querySelector('.hz-amb');
  const etiquetas = Array.from(raiz.querySelectorAll('.hz-labs li'));
  const pasos = Array.from(raiz.querySelectorAll('.hz-paso')).map((el) => ({
    el,
    num: el.querySelector('.dx-num'),
    tit: el.querySelector('.hz-m > span'),
    det: el.querySelector('.dx-det'),
    sol: el.querySelector('.dx-sol'),
  }));
  const nav = document.querySelector('.nav');
  const reducido = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ---------- curvas ----------
  const cl = (v) => Math.max(0, Math.min(1, v));
  const bez = (x1, y1, x2, y2) => {
    const f = (t, a, b) => 3 * a * (1 - t) ** 2 * t + 3 * b * (1 - t) * t * t + t ** 3;
    return (x) => {
      if (x <= 0) return 0;
      if (x >= 1) return 1;
      let lo = 0, hi = 1;
      for (let i = 0; i < 22; i++) { const m = (lo + hi) / 2; f(m, x1, x2) < x ? (lo = m) : (hi = m); }
      return f((lo + hi) / 2, y1, y2);
    };
  };
  const expo = bez(0.16, 1, 0.3, 1), inout = bez(0.65, 0, 0.35, 1), soft = bez(0.33, 0, 0.15, 1);
  const k = (t, a, d, e = expo) => e(cl((t - a) / d));
  const cubic = (p, t) => {
    const m = 1 - t;
    return [0, 1].map((j) => m * m * m * p[0][j] + 3 * m * m * t * p[1][j] + 3 * m * t * t * p[2][j] + t * t * t * p[3][j]);
  };

  // ---------- línea de tiempo ----------
  // Cada problema tiene tres momentos: entra el texto (ENT), entra la solución
  // (SOL) y se va para dar paso al siguiente (SAL). Tiempos en segundos.
  const ENT = [], SOL = [], SAL = [];
  for (let i = 0, e = 4.35; i < 4; i++) {
    ENT.push(e); SOL.push(e + 1.35); SAL.push(i < 3 ? e + 2.65 : 99); e += 3.15;
  }
  const SW = SAL.slice(0, 3);
  // El pintado de "no existe" dura PINTA segundos y va antes de todo lo demás
  const PINTA = 1.1;
  // Pasos de scroll: portada en blanco, "no existe" pintado, y por cada
  // problema: texto solo, texto + solución. Cada scroll lleva al paso siguiente.
  const PASOS = [1.9, 1.9 + PINTA];
  for (let i = 0; i < 4; i++) PASOS.push(SOL[i] - 0.05 + PINTA, (i < 3 ? SAL[i] - 0.05 : SOL[i] + 1.3) + PINTA);
  // pantallas de scroll por paso (la altura de la sección en el CSS sale de esto)
  const TRAMO = 0.85, PRIMERO = 0.12;
  // ritmo de reproducción: VEL_BASE = velocidad normal (1 = tiempo real);
  // si el destino queda a más de VEL_UMBRAL segundos, acelera VEL_ALCANCE por segundo de diferencia
  const VEL_BASE = 1, VEL_UMBRAL = 4, VEL_ALCANCE = 1.2;

  // ---------- SVG ----------
  const el = (tag, attrs, padre) => {
    const n = document.createElementNS(NS, tag);
    for (const a in attrs) n.setAttribute(a, attrs[a]);
    if (padre) padre.appendChild(n);
    return n;
  };
  const set = (n, attrs) => { for (const a in attrs) n.setAttribute(a, attrs[a]); };

  const defs = el('defs', {}, svg);
  const gRim = el('linearGradient', { id: 'hzRim', gradientUnits: 'userSpaceOnUse', x1: 0, y1: 0, y2: 0 }, defs);
  [['0', '#AB05F2', 0], ['.18', '#AB05F2', 1], ['.5', '#5207F2', 1], ['.8', '#23D9B7', 1], ['1', '#D7F205', 0]]
    .forEach(([o, c, a]) => el('stop', { offset: o, 'stop-color': c, 'stop-opacity': a }, gRim));
  const gPlaneta = el('radialGradient', { id: 'hzPlaneta', gradientUnits: 'userSpaceOnUse' }, defs);
  [['.86', '#2A0A55', 0], ['.985', '#5207F2', 0.22], ['1', '#7D07F2', 0.35]]
    .forEach(([o, c, a]) => el('stop', { offset: o, 'stop-color': c, 'stop-opacity': a }, gPlaneta));
  const gProg = el('linearGradient', { id: 'hzProg', gradientUnits: 'userSpaceOnUse' }, defs);
  COLORES.forEach((c, i) => el('stop', { offset: i / 3, 'stop-color': c }, gProg));
  const fSoft = el('filter', { id: 'hzSoft', x: '-50%', y: '-50%', width: '200%', height: '200%' }, defs);
  const fsb = el('feGaussianBlur', { stdDeviation: 10 }, fSoft);
  const fGlow = el('filter', { id: 'hzGlow', x: '-200%', y: '-200%', width: '500%', height: '500%' }, defs);
  el('feGaussianBlur', { stdDeviation: 6 }, fGlow);

  const horizonte = el('g', {}, svg);
  const planeta = el('circle', { fill: 'url(#hzPlaneta)' }, horizonte);
  const brillo = el('circle', { fill: 'none', stroke: 'url(#hzRim)', 'stroke-width': 10, filter: 'url(#hzSoft)' }, horizonte);
  const borde = el('path', { fill: 'none', stroke: 'url(#hzRim)', 'stroke-width': 1.6 }, horizonte);
  const rielBase = el('line', { stroke: 'rgba(241,241,241,.12)', 'stroke-width': 1.5, 'stroke-linecap': 'round' }, svg);
  const rielLleno = el('line', { stroke: 'url(#hzProg)', 'stroke-width': 2, 'stroke-linecap': 'round' }, svg);
  const gOrbes = el('g', {}, svg);
  const orbes = COLORES.map((c, i) => ({
    estela: Array.from({ length: 6 }, () => el('circle', { fill: c, opacity: 0, r: 0 }, gOrbes)),
    aro: el('circle', { r: 6, fill: '#0C0A11', 'stroke-width': 1.5, opacity: 0 }, gOrbes),
    halo: el('circle', { fill: c, opacity: 0, r: 0, filter: 'url(#hzGlow)' }, gOrbes),
    cuerpo: el('circle', { fill: c, opacity: 0, r: 0 }, gOrbes),
    nombre: (() => { const n = el('text', { 'text-anchor': 'middle', 'font-family': 'Nunito, sans-serif', 'font-weight': 600, fill: '#C5C5C5', opacity: 0 }, gOrbes); n.textContent = CORTOS[i] || ''; return n; })(),
  }));

  // ---------- medidas (se recalculan al cambiar el tamaño) ----------
  let G = null;
  let largoBorde = 1;
  function medir() {
    const navH = nav ? nav.offsetHeight : 0;
    document.documentElement.style.setProperty('--nav-h', navH + 'px');
    const W = escena.clientWidth, H = escena.clientHeight;
    const movil = W <= 900;
    const R = movil ? W * 1.64 : Math.max(W * 0.875, 900);
    const tope = H * (movil ? 0.77 : 0.69);
    const CX = W / 2, CY = tope + R;
    const hy = (x) => CY - Math.sqrt(Math.max(0, R * R - (x - CX) ** 2));
    const HX = (movil ? [0.16, 0.385, 0.615, 0.84] : [0.25, 0.4167, 0.5833, 0.75]).map((f) => f * W);
    let P;
    if (movil) {
      const y = navH + 36, sp = (W - 88) * 0.268;
      P = [0, 1, 2, 3].map((i) => [44 + i * sp, y]);
    } else {
      const caja = Math.min(W, 1240), x = (W - caja) / 2 + 40 + 12;
      const cy = navH + (H - navH) / 2, sp = Math.max(84, Math.min(130, (H - navH) * 0.16));
      P = [0, 1, 2, 3].map((i) => [x, cy + (i - 1.5) * sp]);
    }
    const hund = movil ? 240 : 260;
    const caminos = HX.map((x, i) => {
      const s = [x, hy(x)], e = P[i];
      return movil
        ? [s, [s[0] + (i - 1.5) * -30, s[1] - 300], [e[0], e[1] + 220], e]
        : [s, [s[0] - 20, s[1] - 330 + i * 10], [e[0] + 420, e[1] - 30], e];
    });
    G = { W, H, movil, R, CX, CY, hy, HX, P, hund, caminos };

    raiz.style.setProperty('--hz-horizonte', (tope / H * 100).toFixed(2) + '%');
    set(svg, { viewBox: `0 0 ${W} ${H}` });
    set(gRim, { x2: W });
    set(gPlaneta, { cx: CX, cy: CY, r: R });
    set(planeta, { cx: CX, cy: CY, r: R });
    set(brillo, { cx: CX, cy: CY, r: R });
    fsb.setAttribute('stdDeviation', movil ? 8 : 10);
    const pts = [];
    for (let x = -40; x <= W + 40; x += movil ? 6 : 10) pts.push(x.toFixed(1) + ' ' + hy(x).toFixed(1));
    borde.setAttribute('d', 'M' + pts.join('L'));
    largoBorde = borde.getTotalLength();
    borde.style.strokeDasharray = largoBorde;
    if (movil) set(gProg, { x1: P[0][0], y1: 0, x2: P[3][0], y2: 0 });
    else set(gProg, { x1: 0, y1: P[0][1], x2: 0, y2: P[3][1] });
    orbes.forEach((o) => o.nombre.setAttribute('font-size', movil ? 12 : 14));
    etiquetas.forEach((lb, i) => {
      lb.style.left = (movil ? P[i][0] : P[i][0] + 28) + 'px';
      lb.style.top = (movil ? P[i][1] + 22 : P[i][1]) + 'px';
    });
  }

  // ---------- dibujo de un instante ----------
  const indice = (t) => SW.reduce((a, s) => a + k(t, s, 0.9, inout), 0);
  function dibujar(tReal) {
    const { movil, hy, HX, P, hund, caminos } = G;
    // "no existe" se pinta entre 1,9 y 1,9 + PINTA; mientras tanto el resto queda quieto
    const pinta = k(tReal, 1.9, PINTA, inout);
    titulo.style.setProperty('--hz-pinta', pinta.toFixed(4));
    const t = tReal <= 1.9 ? tReal : Math.max(1.9, tReal - PINTA);
    // portada
    const sale = k(t, 2.4, 1.1, inout);
    lineas.forEach((s, j) => { s.style.transform = `translateY(${((1 - k(t, 0.05 + j * 0.1, 0.9)) * 105).toFixed(2)}%)`; });
    const so = k(t, 0.5, 0.8), bo = k(t, 0.65, 0.8);
    sub.style.opacity = so; sub.style.transform = `translateY(${((1 - so) * 12).toFixed(2)}px)`;
    baja.style.opacity = bo; baja.style.transform = `translateY(${((1 - bo) * 12).toFixed(2)}px)`;
    hero.style.transform = `translateY(${(-(movil ? 110 : 140) * sale).toFixed(1)}px) scale(${(1 - 0.06 * sale).toFixed(4)})`;
    hero.style.opacity = 1 - sale;
    hero.style.filter = sale > 0.001 ? `blur(${(8 * sale).toFixed(2)}px)` : 'none';
    hero.style.visibility = sale >= 1 ? 'hidden' : 'visible';
    // horizonte
    const traza = k(t, 0.2, 1.4, soft), baja2 = k(t, 2.5, 1.3, inout);
    borde.style.strokeDashoffset = largoBorde * (1 - traza);
    horizonte.style.transform = `translateY(${(baja2 * hund).toFixed(1)}px)`;
    horizonte.style.opacity = (0.25 + 0.75 * traza) * (1 - baja2);
    brillo.style.opacity = 0.55 * traza * (0.85 + 0.15 * Math.sin(t * 1.6));
    amb.style.opacity = k(t, 3.4, 1.2, soft);
    // riel
    const base = k(t, 3.75, 0.8, inout), st = indice(t), entra = k(t, 4.2, 0.6, inout);
    const a = P[0], z = P[3];
    const punto = (f) => [a[0] + (z[0] - a[0]) * f, a[1] + (z[1] - a[1]) * f];
    const pb = punto(base), pl = punto((st / 3) * entra);
    set(rielBase, { x1: a[0], y1: a[1], x2: pb[0], y2: pb[1], opacity: base > 0 ? 1 : 0 });
    set(rielLleno, { x1: a[0], y1: a[1], x2: pl[0], y2: pl[1], opacity: entra });
    // orbes
    const enRiel = k(t, 3.9, 0.7);
    orbes.forEach((o, i) => {
      const ini = 2.75 + i * 0.09, tr = k(t, ini, 1.35, inout);
      const cam = caminos[i];
      const c0 = [[cam[0][0], cam[0][1] + baja2 * hund], cam[1], cam[2], cam[3]];
      const p = tr <= 0 ? [HX[i], hy(HX[i]) + baja2 * hund] : tr >= 1 ? P[i] : cubic(c0, tr);
      const pop = k(t, 1.0 + i * 0.08, 0.6);
      const act = Math.max(0, 1 - Math.abs(st - i)), visto = cl(st - i), pend = 1 - cl(st - i + 1);
      const esc = movil ? 0.85 : 1;
      const r = ((6.5 * pop) * (1 - enRiel) + enRiel * (6 + 2.5 * act - 1.5 * pend * (1 - act))) * esc;
      const halo = (14 * (1 - enRiel) + enRiel * act * (20 + 3 * Math.sin(t * 3.2))) * pop * esc;
      const op = enRiel ? (1 - enRiel) + enRiel * (act + visto * (1 - act) * 0.55) : 1;
      o.estela.forEach((c, g) => {
        let ok = false;
        if (tr > 0 && tr < 1) {
          const tg = k(t - (g + 1) * 0.022, ini, 1.35, inout);
          if (tg > 0) { const q = cubic(c0, tg); set(c, { cx: q[0], cy: q[1], r: (5.5 - (g + 1) * 0.6) * esc, opacity: 0.35 * (1 - (g + 1) / 7) }); ok = true; }
        }
        if (!ok) c.setAttribute('opacity', 0);
      });
      const anillo = enRiel * pend * (1 - act);
      set(o.aro, { cx: p[0], cy: p[1], r: 6 * esc, stroke: `rgba(241,241,241,${(0.4 * anillo).toFixed(3)})`, opacity: anillo > 0.01 ? 1 : 0 });
      set(o.halo, { cx: p[0], cy: p[1], r: Math.max(halo, 0), opacity: halo > 0.5 ? 0.28 * pop : 0 });
      set(o.cuerpo, { cx: p[0], cy: p[1], r: Math.max(r, 0), opacity: pop > 0 ? Math.max(op, 0) : 0 });
      set(o.nombre, { x: p[0], y: p[1] + (movil ? 30 : 38), opacity: pop * (1 - k(t, 2.45, 0.5, inout)) });
      const lr = k(t, 4.15 + i * 0.07, 0.7), lb = etiquetas[i];
      if (lb) {
        lb.style.opacity = lr * (0.45 + 0.55 * act);
        lb.style.color = act > 0.5 ? '#F1F1F1' : '';
        lb.style.transform = movil ? `translate(-50%, ${((1 - lr) * 6).toFixed(1)}px)` : `translate(${((1 - lr) * -10).toFixed(1)}px, -50%)`;
      }
    });
    // problemas
    pasos.forEach((ps, i) => {
      const ent = ENT[i], sal = SAL[i];
      const ein = k(t, ent, 1.0), eout = k(t, sal, 0.55, inout);
      const visible = ein > 0 && eout < 1;
      ps.el.classList.toggle('visible', visible);
      if (!visible) { ps.el.classList.remove('revelado'); return; }
      ps.num.style.opacity = ein * (1 - eout);
      ps.num.style.transform = `translateY(${((1 - ein) * 16 - eout * 30).toFixed(1)}px)`;
      ps.tit.style.transform = `translateY(${((1 - k(t, ent + 0.06, 1.0)) * 105 - eout * 40).toFixed(2)}%)`;
      ps.tit.style.opacity = 1 - eout;
      ps.tit.style.filter = eout > 0.001 ? `blur(${(eout * 6).toFixed(2)}px)` : 'none';
      const dIn = k(t, ent + 0.2, 1.0);
      ps.det.style.opacity = dIn * (1 - eout);
      ps.det.style.transform = `translateY(${((1 - dIn) * 18 - eout * 24).toFixed(1)}px)`;
      ps.det.style.filter = eout > 0.001 ? `blur(${(eout * 6).toFixed(2)}px)` : 'none';
      const cIn = k(t, SOL[i], 1.1);
      ps.sol.style.opacity = cIn * (1 - eout);
      ps.sol.style.transform = `translateY(${((1 - cIn) * 40 - eout * 40).toFixed(1)}px) scale(${(0.97 + 0.03 * cIn).toFixed(4)})`;
      const bl = (1 - cIn) * 10 + eout * 8;
      ps.sol.style.filter = bl > 0.01 ? `blur(${bl.toFixed(2)}px)` : 'none';
      ps.el.classList.toggle('revelado', cIn > 0.35 && eout < 0.5);
    });
  }

  // ---------- scroll → destino en la línea de tiempo ----------
  let arranco = false;
  function destino() {
    const r = raiz.getBoundingClientRect();
    const H = G.H;
    if (!arranco && r.top < window.innerHeight * 0.55 && r.bottom > 0) arranco = true;
    const u = -r.top / H; // pantallas recorridas desde que la escena se fija
    if (u < PRIMERO) return arranco || reducido ? PASOS[0] : 0;
    return PASOS[Math.min(PASOS.length - 1, 1 + Math.floor((u - PRIMERO) / TRAMO))];
  }

  // ---------- bucle ----------
  let t = reducido ? PASOS[0] : 0, ultimo = 0, corriendo = false, visible = false;
  function cuadro(ahora) {
    const dt = ultimo ? Math.min(0.05, (ahora - ultimo) / 1000) : 0.016;
    ultimo = ahora;
    const meta = destino();
    const dif = meta - t;
    if (reducido) t = meta;
    else if (Math.abs(dif) > 0.0005) {
      // Velocidad de reproducción (segundos de línea de tiempo por segundo real).
      // En un paso normal va casi a tiempo real; solo acelera si el usuario
      // saltó varios pasos de golpe, para no quedar muy atrás del scroll.
      const a = Math.abs(dif);
      const vel = a > VEL_UMBRAL ? VEL_BASE + (a - VEL_UMBRAL) * VEL_ALCANCE : VEL_BASE;
      t += Math.sign(dif) * Math.min(Math.abs(dif), vel * dt);
    } else t = meta;
    dibujar(t);
    // el brillo del horizonte y el halo activo respiran: seguimos mientras la escena se vea
    if (visible) requestAnimationFrame(cuadro);
    else { corriendo = false; ultimo = 0; }
  }
  const arrancar = () => { if (!corriendo) { corriendo = true; ultimo = 0; requestAnimationFrame(cuadro); } };

  raiz.classList.add('hz-on');
  medir();
  dibujar(t);
  window.addEventListener('resize', () => { medir(); dibujar(t); });
  if ('IntersectionObserver' in window) {
    new IntersectionObserver((e) => { visible = e[0].isIntersecting; if (visible) arrancar(); }).observe(raiz);
  } else { visible = true; arrancar(); }
})();
