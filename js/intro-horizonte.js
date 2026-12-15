/* Intro "Horizonte" — Malama Digital (GSAP + ScrollTrigger)
   - Al entrar en pantalla se reproduce sola la portada: sube el título,
     se dibuja el horizonte y aparecen los orbes.
   - Después, el scroll maneja una línea de tiempo (scrub suave):
     se pinta "no existe", se va la portada, los orbes vuelan al riel y
     cada problema entra con su solución. Cada tarjeta completa queda quieta
     un tramo de scroll para leerla; al soltar el scroll, la escena se acomoda
     sola en el paso más cercano (un toque chico no adelanta la placa).
   Rendimiento: solo se animan transform y opacity (las capas se mueven en
   la placa de video). Nada de desenfoques animados ni atributos de SVG por
   cuadro. Sin JS, sin GSAP o con "reducir movimiento", la sección queda como
   una lista simple de problemas. */

(function () {
  'use strict';

  const raiz = document.querySelector('[data-hz]');
  if (!raiz || !window.gsap || !window.ScrollTrigger || !window.MotionPathPlugin) return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  gsap.registerPlugin(ScrollTrigger, MotionPathPlugin);

  const NS = 'http://www.w3.org/2000/svg';
  const BLANCO = 'rgba(241,241,241,1)', SIN_BLANCO = 'rgba(241,241,241,0)';
  const COLORES = ['#AB05F2', '#7D07F2', '#5207F2', '#23D9B7'];
  const CORTOS = (raiz.dataset.hzCortos || 'Web|Tienda|Mails|Marca').split('|');

  const escena = raiz.querySelector('.hz-escena');
  const svg = raiz.querySelector('.hz-svg');
  const hero = raiz.querySelector('.hz-hero');
  const titulo = hero.querySelector('h2');
  const lineas = Array.from(raiz.querySelectorAll('.hz-l > span'));

  // "no existe": se separa en letras para pintarlas una a una. Las letras van ocultas
  // para lectores de pantalla y una copia invisible conserva la frase entera.
  const enfasis = titulo.querySelector('em');
  const letras = [];
  if (enfasis) {
    const frase = enfasis.textContent;
    enfasis.textContent = '';
    const copia = document.createElement('span');
    copia.className = 'hz-sr';
    copia.textContent = frase;
    const visibles = document.createElement('span');
    visibles.setAttribute('aria-hidden', 'true');
    frase.split(/(\s+)/).forEach((trozo) => {
      if (!trozo) return;
      if (/^\s+$/.test(trozo)) { visibles.appendChild(document.createTextNode(trozo)); return; }
      const palabra = document.createElement('span');
      palabra.className = 'hz-palabra'; // la palabra no se corta entre renglones
      Array.from(trozo).forEach((c) => {
        const l = document.createElement('span');
        l.textContent = c;
        palabra.appendChild(l);
        letras.push(l);
      });
      visibles.appendChild(palabra);
    });
    enfasis.append(copia, visibles);
  }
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
    // piezas de la ilustración, en orden del documento; la clase dice cómo entra cada una
    ilu: Array.from(el.querySelectorAll('.dx-ilu .g, .dx-ilu .r, .dx-ilu .p, .dx-ilu .s')),
  }));
  // cómo entra cada pieza de la ilustración (g: crece, r: sube, p: aparece, s: se desliza)
  const ILU = {
    g: { scaleX: 0, autoAlpha: 0.2, transformOrigin: '0% 50%' },
    r: { y: 14, autoAlpha: 0 },
    p: { scale: 0.4, autoAlpha: 0 },
    s: { x: 24, autoAlpha: 0 },
  };
  const tipoIlu = (n) => ['g', 'p', 's', 'r'].find((c) => n.classList.contains(c));
  const nav = document.querySelector('.nav');

  // ---------- capas (se crean una sola vez) ----------
  const el = (tag, attrs, padre) => {
    const n = document.createElementNS(NS, tag);
    for (const a in attrs) n.setAttribute(a, attrs[a]);
    if (padre) padre.appendChild(n);
    return n;
  };
  const div = (clase, padre) => {
    const n = document.createElement('div');
    n.className = clase;
    n.setAttribute('aria-hidden', 'true');
    padre.appendChild(n);
    return n;
  };

  // horizonte: el planeta y su borde en un SVG, el brillo desenfocado en otro.
  // Los dos viven en .hz-horizonte, que se mueve entero con transform.
  const capaH = div('hz-horizonte', escena);
  escena.insertBefore(capaH, svg);
  capaH.appendChild(svg);
  const svgBrillo = el('svg', { class: 'hz-svg hz-brillo', 'aria-hidden': 'true', focusable: 'false' });
  capaH.appendChild(svgBrillo);

  const defs = el('defs', {}, svg);
  const gRim = el('linearGradient', { id: 'hzRim', gradientUnits: 'userSpaceOnUse', x1: 0, y1: 0, y2: 0 }, defs);
  [['0', '#AB05F2', 0], ['.18', '#AB05F2', 1], ['.5', '#5207F2', 1], ['.8', '#23D9B7', 1], ['1', '#D7F205', 0]]
    .forEach(([o, c, a]) => el('stop', { offset: o, 'stop-color': c, 'stop-opacity': a }, gRim));
  const gPlaneta = el('radialGradient', { id: 'hzPlaneta', gradientUnits: 'userSpaceOnUse' }, defs);
  [['.86', '#2A0A55', 0], ['.985', '#5207F2', 0.22], ['1', '#7D07F2', 0.35]]
    .forEach(([o, c, a]) => el('stop', { offset: o, 'stop-color': c, 'stop-opacity': a }, gPlaneta));
  const planeta = el('circle', { fill: 'url(#hzPlaneta)' }, svg);
  const borde = el('path', { fill: 'none', stroke: 'url(#hzRim)', 'stroke-width': 1.6 }, svg);

  const bDefs = el('defs', {}, svgBrillo);
  const fSoft = el('filter', { id: 'hzSoft', x: '-50%', y: '-50%', width: '200%', height: '200%' }, bDefs);
  const fsb = el('feGaussianBlur', { stdDeviation: 10 }, fSoft);
  const brillo = el('circle', { fill: 'none', stroke: 'url(#hzRim)', 'stroke-width': 10, filter: 'url(#hzSoft)' }, svgBrillo);

  // riel y orbes: elementos HTML que se mueven con transform
  const capaO = div('hz-capa', escena);
  escena.insertBefore(capaO, capaH.nextSibling);
  const rielBase = div('hz-riel', capaO);
  const rielLleno = div('hz-riel hz-riel-lleno', capaO);
  const ESTELA = 3;
  const orbes = COLORES.map((c, i) => {
    const estela = Array.from({ length: ESTELA }, () => {
      const e = div('hz-estela', capaO);
      e.style.background = c;
      return e;
    });
    const o = div('hz-orbe', capaO);
    o.style.setProperty('--c', c);
    const halo = div('hz-orbe-halo', o);
    const aro = div('hz-orbe-aro', o);
    const nucleo = div('hz-orbe-nucleo', o);
    const nombre = div('hz-orbe-nombre', o);
    nombre.textContent = CORTOS[i] || '';
    return { o, halo, aro, nucleo, nombre, estela };
  });

  raiz.classList.add('hz-on');

  // ---------- medidas ----------
  let G = null;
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
    const caminos = HX.map((x, i) => {
      const s = [x, hy(x)], e = P[i];
      const c = movil
        ? [s, [s[0] + (i - 1.5) * -30, s[1] - 300], [e[0], e[1] + 220], e]
        : [s, [s[0] - 20, s[1] - 330 + i * 10], [e[0] + 420, e[1] - 30], e];
      return c.map(([x, y]) => ({ x, y }));
    });
    G = { W, H, movil, hund: movil ? 240 : 260, HX, hy, P, caminos };

    raiz.style.setProperty('--hz-horizonte', (tope / H * 100).toFixed(2) + '%');
    [svg, svgBrillo].forEach((s) => s.setAttribute('viewBox', `0 0 ${W} ${H}`));
    gRim.setAttribute('x2', W);
    [gPlaneta, planeta, brillo].forEach((n) => { n.setAttribute('cx', CX); n.setAttribute('cy', CY); n.setAttribute('r', R); });
    fsb.setAttribute('stdDeviation', movil ? 8 : 10);
    const pts = [];
    for (let x = -40; x <= W + 40; x += movil ? 6 : 10) pts.push(x.toFixed(1) + ' ' + hy(x).toFixed(1));
    borde.setAttribute('d', 'M' + pts.join('L'));
    G.largo = borde.getTotalLength();
    borde.style.strokeDasharray = G.largo;

    // riel: columna (escritorio) o fila (celular) entre el primer y el último orbe
    const a = P[0], z = P[3];
    [rielBase, rielLleno].forEach((r) => {
      r.style.left = a[0] + 'px';
      r.style.top = a[1] + 'px';
      r.style.width = movil ? (z[0] - a[0]) + 'px' : '';
      r.style.height = movil ? '' : (z[1] - a[1]) + 'px';
    });
    raiz.classList.toggle('hz-movil', movil);
    etiquetas.forEach((lb, i) => {
      lb.style.left = (movil ? P[i][0] : P[i][0] + 28) + 'px';
      lb.style.top = (movil ? P[i][1] + 22 : P[i][1]) + 'px';
    });
  }

  // ---------- estados de un orbe en el riel ----------
  const ORBE = {
    activo: { nucleo: { scale: 1.3, autoAlpha: 1 }, halo: { scale: 1, autoAlpha: 0.3 }, aro: { autoAlpha: 0 } },
    visto: { nucleo: { scale: 0.92, autoAlpha: 0.55 }, halo: { scale: 0.6, autoAlpha: 0 }, aro: { autoAlpha: 0 } },
    pendiente: { nucleo: { scale: 0.7, autoAlpha: 0 }, halo: { scale: 0.6, autoAlpha: 0 }, aro: { autoAlpha: 1 } },
    portada: { nucleo: { scale: 1, autoAlpha: 1 }, halo: { scale: 0.55, autoAlpha: 0.28 }, aro: { autoAlpha: 0 } },
  };
  function aEstado(tl, o, desde, hasta, pos, dur) {
    ['nucleo', 'halo', 'aro'].forEach((p) => {
      tl.fromTo(o[p], { ...ORBE[desde][p] }, { ...ORBE[hasta][p], duration: dur, ease: 'power2.inOut', immediateRender: false }, pos);
    });
  }
  function etiqueta(tl, i, activa, pos) {
    const lb = etiquetas[i];
    if (!lb) return;
    tl.to(lb, { opacity: activa ? 1 : 0.45, color: activa ? '#F1F1F1' : '#C5C5C5', duration: 0.6, ease: 'power2.inOut' }, pos);
  }

  // ---------- construcción de las animaciones ----------
  let ctx = null, intro = null, introHecha = false, tl = null, principal = null;

  function construir() {
    medir();
    const { movil, hund, HX, hy, P, caminos } = G;
    ctx = gsap.context(() => {
      // estado inicial
      gsap.set(letras, { color: BLANCO });
      gsap.set(lineas, { yPercent: 105 });
      gsap.set([sub, baja], { autoAlpha: 0, y: 12 });
      gsap.set(borde, { strokeDashoffset: G.largo });
      gsap.set(svg, { autoAlpha: 0.25 });
      gsap.set(svgBrillo, { autoAlpha: 0 });
      gsap.set(amb, { autoAlpha: 0 });
      gsap.set(rielBase, movil ? { scaleX: 0, scaleY: 1 } : { scaleY: 0, scaleX: 1 });
      gsap.set(rielLleno, movil ? { scaleX: 0, scaleY: 1, autoAlpha: 0 } : { scaleY: 0, scaleX: 1, autoAlpha: 0 });
      orbes.forEach((o, i) => {
        gsap.set([o.o, ...o.estela], { x: HX[i], y: hy(HX[i]) });
        gsap.set(o.estela, { autoAlpha: 0 });
        gsap.set(o.nucleo, { scale: 0, autoAlpha: 1 });
        gsap.set(o.halo, { scale: 0, autoAlpha: 0 });
        gsap.set(o.aro, { autoAlpha: 0 });
        gsap.set(o.nombre, { autoAlpha: 0 });
      });
      etiquetas.forEach((lb) => gsap.set(lb, movil ? { xPercent: -50, yPercent: 0, x: 0, y: 6, opacity: 0 } : { xPercent: 0, yPercent: -50, x: -10, y: 0, opacity: 0 }));
      pasos.forEach((ps) => {
        gsap.set(ps.el, { autoAlpha: 0 });
        gsap.set(ps.num, { autoAlpha: 0, y: 16 });
        gsap.set(ps.tit, { yPercent: 105, autoAlpha: 1 });
        gsap.set(ps.det, { autoAlpha: 0, y: 18 });
        gsap.set(ps.sol, { autoAlpha: 0, y: 40, scale: 0.97 });
        ps.ilu.forEach((n) => gsap.set(n, ILU[tipoIlu(n)]));
      });

      // el brillo del horizonte respira (solo opacidad: no repinta); se pausa fuera de pantalla
      const respiro = gsap.to(svgBrillo, { autoAlpha: 0.42, duration: 2.2, ease: 'sine.inOut', yoyo: true, repeat: -1, paused: true });
      ScrollTrigger.create({ trigger: raiz, start: 'top bottom', end: 'bottom top',
        onToggle: (s) => { if (introHecha) s.isActive ? respiro.play() : respiro.pause(); } });

      // ----- portada: se reproduce sola al entrar en pantalla -----
      intro = gsap.timeline({ paused: true, defaults: { ease: 'expo.out' }, onComplete: () => { introHecha = true; respiro.play(); } });
      intro
        .to(lineas, { yPercent: 0, duration: 1.1, stagger: 0.1 }, 0.05)
        .to(sub, { autoAlpha: 1, y: 0, duration: 0.9 }, 0.5)
        .to(baja, { autoAlpha: 1, y: 0, duration: 0.9 }, 0.65)
        .to(borde, { strokeDashoffset: 0, duration: 1.5, ease: 'power2.inOut' }, 0.2)
        .to(svg, { autoAlpha: 1, duration: 1.5, ease: 'power2.inOut' }, 0.2)
        .to(svgBrillo, { autoAlpha: 0.55, duration: 1.5, ease: 'power2.inOut' }, 0.2);
      orbes.forEach((o, i) => {
        intro
          .to(o.nucleo, { scale: 1, duration: 0.7, ease: 'back.out(2.2)' }, 1 + i * 0.08)
          .to(o.halo, { ...ORBE.portada.halo, duration: 0.9 }, 1 + i * 0.08)
          .to(o.nombre, { autoAlpha: 1, duration: 0.8 }, 1.1 + i * 0.08);
      });
      if (introHecha) { intro.progress(1); respiro.play(); }

      // ----- recorrido con scroll -----
      tl = gsap.timeline({ defaults: { ease: 'power2.inOut', immediateRender: false } });
      tl.addLabel('portada', 0);

      // 1. se pinta "no existe", letra a letra: cada una pasa del blanco al degradé
      //    (el degradé está debajo, en el <em>; la letra solo pierde su color blanco)
      tl.fromTo(letras, { color: BLANCO }, { color: SIN_BLANCO, duration: 0.55, ease: 'power1.inOut', stagger: 0.13 }, 0.1);
      const finPintado = 0.1 + 0.55 + Math.max(0, letras.length - 1) * 0.13;
      tl.addLabel('pintado', finPintado + 0.2);

      // 2. se va la portada, el horizonte baja y los orbes vuelan al riel
      const S = finPintado + 0.45; // un respiro con la frase ya pintada
      tl.fromTo(hero, { y: 0, scale: 1, autoAlpha: 1 }, { y: movil ? -110 : -140, scale: 0.94, autoAlpha: 0, duration: 1.1 }, S);
      tl.fromTo(capaH, { y: 0, autoAlpha: 1 }, { y: hund, autoAlpha: 0, duration: 1.3 }, S + 0.1);
      tl.fromTo(amb, { autoAlpha: 0 }, { autoAlpha: 1, duration: 1.2, ease: 'power1.inOut' }, S + 1.0);
      orbes.forEach((o, i) => {
        const t0 = S + 0.35 + i * 0.09, vuelo = 1.35;
        tl.fromTo(o.nombre, { autoAlpha: 1 }, { autoAlpha: 0, duration: 0.45 }, S + 0.05);
        tl.to(o.o, { motionPath: { path: caminos[i], type: 'cubic' }, duration: vuelo }, t0);
        o.estela.forEach((e, g) => {
          const off = (g + 1) * 0.035, alfa = 0.4 * (1 - (g + 1) / (ESTELA + 1));
          tl.to(e, { motionPath: { path: caminos[i], type: 'cubic' }, duration: vuelo }, t0 + off);
          tl.fromTo(e, { autoAlpha: 0 }, { autoAlpha: alfa, duration: 0.2, ease: 'none' }, t0 + off);
          tl.to(e, { autoAlpha: 0, duration: 0.3, ease: 'none' }, t0 + off + vuelo - 0.4);
        });
        aEstado(tl, o, 'portada', i === 0 ? 'activo' : 'pendiente', S + 1.45, 0.7);
      });
      tl.fromTo(rielBase, movil ? { scaleX: 0 } : { scaleY: 0 }, movil ? { scaleX: 1, duration: 0.8 } : { scaleY: 1, duration: 0.8 }, S + 1.35);
      tl.fromTo(rielLleno, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.4 }, S + 1.8);
      etiquetas.forEach((lb, i) => {
        tl.fromTo(lb, movil ? { y: 6, opacity: 0 } : { x: -10, opacity: 0 },
          { ...(movil ? { y: 0 } : { x: 0 }), opacity: i === 0 ? 1 : 0.45, color: i === 0 ? '#F1F1F1' : '#C5C5C5', duration: 0.7, ease: 'expo.out' },
          S + 1.75 + i * 0.07);
      });

      // 3. cada problema y su solución
      const entra = (ps, t) => {
        tl.set(ps.el, { autoAlpha: 1 }, t);
        tl.fromTo(ps.num, { autoAlpha: 0, y: 16 }, { autoAlpha: 1, y: 0, duration: 0.9, ease: 'expo.out' }, t);
        tl.fromTo(ps.tit, { yPercent: 105, autoAlpha: 1 }, { yPercent: 0, duration: 1, ease: 'expo.out' }, t + 0.06);
        tl.fromTo(ps.det, { autoAlpha: 0, y: 18 }, { autoAlpha: 1, y: 0, duration: 0.9, ease: 'expo.out' }, t + 0.2);
      };
      // la tarjeta entra como un bloque y su ilustración se arma con un escalonado corto
      // mientras termina de asentarse: todo en la misma línea de tiempo, siguiendo el scroll
      const solucion = (ps, t) => {
        tl.fromTo(ps.sol, { autoAlpha: 0, y: 40, scale: 0.97 }, { autoAlpha: 1, y: 0, scale: 1, duration: 0.9, ease: 'expo.out' }, t);
        ps.ilu.forEach((n, k) => {
          const desde = ILU[tipoIlu(n)];
          const hasta = { autoAlpha: 1, duration: 0.5, ease: tipoIlu(n) === 'p' ? 'back.out(1.8)' : 'expo.out' };
          if ('scaleX' in desde) hasta.scaleX = 1;
          if ('scale' in desde) hasta.scale = 1;
          if ('x' in desde) hasta.x = 0;
          if ('y' in desde) hasta.y = 0;
          tl.fromTo(n, { ...desde }, hasta, t + 0.15 + k * 0.04);
        });
      };
      const sale = (ps, t) => {
        const d = 0.55;
        tl.to(ps.num, { autoAlpha: 0, y: -30, duration: d }, t);
        tl.to(ps.tit, { yPercent: -40, autoAlpha: 0, duration: d }, t);
        tl.to(ps.det, { autoAlpha: 0, y: -24, duration: d }, t + 0.03);
        tl.to(ps.sol, { autoAlpha: 0, y: -40, duration: d }, t + 0.05);
        tl.set(ps.el, { autoAlpha: 0 }, t + d + 0.05);
      };

      const LECTURA = 1.3; // tramo quieto con la tarjeta completa, para leer
      let t = S + 1.95;
      pasos.forEach((ps, i) => {
        if (i > 0) {
          // pasa del problema anterior a este
          sale(pasos[i - 1], t);
          tl.to(rielLleno, movil ? { scaleX: i / 3, duration: 0.9 } : { scaleY: i / 3, duration: 0.9 }, t);
          aEstado(tl, orbes[i - 1], 'activo', 'visto', t + 0.1, 0.7);
          aEstado(tl, orbes[i], 'pendiente', 'activo', t + 0.2, 0.7);
          etiqueta(tl, i - 1, false, t + 0.1);
          etiqueta(tl, i, true, t + 0.2);
          t += 0.65;
        }
        // el problema entra y la solución lo sigue enseguida: una sola parada por problema
        entra(ps, t);
        solucion(ps, t + 0.45);
        const completa = t + 1.35;
        tl.to({}, { duration: LECTURA }, completa);
        // la parada va en el medio de la pausa: hay que pasar la pausa y media transición para cambiar de placa
        tl.addLabel('p' + (i + 1), completa + LECTURA / 2);
        t = completa + LECTURA;
      });
      tl.to({}, { duration: 0.5 }, t); // un respiro antes de soltar la escena

      principal = ScrollTrigger.create({
        trigger: raiz,
        start: 'top top',
        end: 'bottom bottom',
        animation: tl,
        scrub: 0.9,
        snap: { snapTo: 'labels', inertia: false, duration: { min: 0.4, max: 1.2 }, delay: 0.25, ease: 'power2.inOut' },
        // si se scrollea rápido y la portada no terminó, se completa ya: si no, sus tweens
        // vuelven a mostrar los nombres de los orbes después de que el scroll los ocultó
        onEnter: () => {
          if (intro.progress() === 1) return;
          intro.progress(1);
          const ahora = tl.time();
          tl.time(0, true).time(ahora, true);
        },
      });

      // la portada arranca sola cuando la sección asoma
      ScrollTrigger.create({
        trigger: raiz,
        start: 'top 55%',
        onEnter: () => intro.play(),
      });
    }, raiz);

    // si la página ya cargó con la escena pasada (recarga a mitad de página), la portada queda hecha
    if (!introHecha && raiz.getBoundingClientRect().top < 0) intro.progress(1);
  }

  construir();

  // al cambiar el ancho (o mucho el alto) se rearma todo, conservando el punto del recorrido.
  // El avance se guarda al primer evento de resize: unos milisegundos después GSAP ya lo recalcula.
  let ultimoAvance = 0;
  let anchoPrev = window.innerWidth, altoPrev = window.innerHeight, espera = null;
  window.addEventListener('resize', () => {
    if (!espera && principal) ultimoAvance = principal.progress;
    clearTimeout(espera);
    espera = setTimeout(() => {
      const w = window.innerWidth, h = window.innerHeight;
      // en celulares la barra del navegador cambia el alto al scrollear: eso no rearma
      espera = null;
      if (w === anchoPrev && Math.abs(h - altoPrev) < 120) return;
      anchoPrev = w; altoPrev = h;
      // paso más cercano al punto actual (los pasos están en la misma proporción tras rearmar)
      let avance = ultimoAvance;
      if (tl && avance > 0 && avance < 1) {
        const marcas = Object.values(tl.labels).map((v) => v / tl.duration());
        avance = marcas.reduce((a, b) => (Math.abs(b - avance) < Math.abs(a - avance) ? b : a));
      }
      ctx.revert();
      construir();
      ScrollTrigger.refresh();
      // vuelve al mismo punto del recorrido (la sección cambia de alto en píxeles)
      if (avance > 0 && avance < 1) window.scrollTo(0, principal.start + avance * (principal.end - principal.start));
    }, 200);
  });
})();
