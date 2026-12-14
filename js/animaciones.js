/* Malama Digital — apariciones al hacer scroll (GSAP + ScrollTrigger), en todo el sitio.
   Antes estas apariciones iban atadas linealmente al scroll (CSS animation-timeline):
   si el usuario frenaba, el contenido quedaba a medio aparecer. Ahora cada elemento
   entra una sola vez, con su propio tiempo y curva, cuando asoma en pantalla.
   - Lo que ya se ve al cargar la página no se anima (sin parpadeos).
   - Sin JS, sin GSAP o con "reducir movimiento" quedan las animaciones CSS de siempre.
   - Las barras de progreso y el parallax (.progress, .vpar) siguen en CSS:
     esos sí tienen que ir atados al scroll. */
(function () {
  'use strict';

  if (!window.gsap || !window.ScrollTrigger) return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  gsap.registerPlugin(ScrollTrigger);

  var root = document.documentElement;
  var EXPO = 'expo.out';
  var INICIO = 'top 90%';

  /* apaga las versiones CSS atadas al scroll y prepara las líneas (pseudo-elementos) */
  var css = document.createElement('style');
  css.textContent =
    'html.gsap .reveal,html.gsap .stagger > *,html.gsap .stack-row,html.gsap .section h2,html.gsap .cta h2,' +
    'html.gsap .item i,html.gsap .step span{animation:none;}' +
    'html.gsap .section .eyebrow::after,html.gsap .item::after,html.gsap .step::before{animation:none;scale:0 1;' +
    'transition:scale 1.1s cubic-bezier(.16,1,.3,1);}' +
    'html.gsap .section .eyebrow.visto::after,html.gsap .item.visto::after,html.gsap .step.visto::before{scale:1 1;}' +
    /* animaciones decorativas en loop: se pausan mientras están fuera de pantalla */
    '.fuera-de-vista,.fuera-de-vista::before,.fuera-de-vista::after,.fuera-de-vista *,.fuera-de-vista *::before,' +
    '.fuera-de-vista *::after{animation-play-state:paused!important;}';
  document.head.appendChild(css);

  /* Las animaciones CSS infinitas (brillos, anillos, degradados que se desplazan) siguen
     corriendo aunque no se vean, y algunas obligan a repintar la página en cada cuadro.
     Se pausan cuando salen de pantalla (con un margen para que no se note): se vigila
     cada sección y, además, cada elemento que tenga una animación infinita. */
  if ('IntersectionObserver' in window) {
    var pausa = new IntersectionObserver(function (entradas) {
      entradas.forEach(function (e) { e.target.classList.toggle('fuera-de-vista', !e.isIntersecting); });
    }, { rootMargin: '200px 0px' });
    var vigilados = [];
    var vigilar = function (el) {
      if (!el || el.nodeType !== 1 || vigilados.indexOf(el) !== -1) return;
      vigilados.push(el);
      pausa.observe(el);
    };
    Array.prototype.forEach.call(document.querySelectorAll('section, footer, .hz'), vigilar);
    if (document.getAnimations) {
      document.getAnimations().forEach(function (a) {
        if (a.animationName && a.effect && a.effect.getTiming().iterations === Infinity) vigilar(a.effect.target);
      });
    }
  }

  var todos = function (sel) { return Array.prototype.slice.call(document.querySelectorAll(sel)); };
  var alto = window.innerHeight;
  var yaVisible = function (el) {
    var r = el.getBoundingClientRect();
    return r.top < alto * 0.9 && r.bottom > 0;
  };
  /* separa lo que ya está en pantalla (no se anima) de lo que falta */
  var pendientes = function (sel) { return todos(sel).filter(function (el) { return !yaVisible(el); }); };

  /* líneas decorativas: se marcan con .visto y la transición CSS hace el resto */
  var lineas = todos('.section .eyebrow, .item, .step');
  lineas.filter(yaVisible).forEach(function (el) { el.classList.add('visto'); });
  var lineasPend = lineas.filter(function (el) { return !el.classList.contains('visto'); });

  var grupos = {
    reveal: pendientes('.reveal'),
    tiles: pendientes('.grid-3.stagger > *'),
    stagger: pendientes('.stagger > *').filter(function (el) { return !el.parentNode.classList.contains('grid-3'); }),
    stack: pendientes('.stack-row'),
    titulos: pendientes('.section h2, .cta h2'),
    puntos: pendientes('.item i'),
    numeros: pendientes('.step span')
  };

  root.classList.add('gsap');

  /* estado inicial de lo que todavía no se vio (GSAP avisa si la lista está vacía: se saltea) */
  var inicial = function (els, vars) { if (els.length) gsap.set(els, vars); };
  inicial(grupos.reveal, { opacity: 0, y: 28 });
  inicial(grupos.stagger, { opacity: 0, y: 26 });
  inicial(grupos.tiles, { opacity: 0, y: 48, scale: 0.94, rotationX: 14, transformPerspective: 900, transformOrigin: '50% 100%' });
  inicial(grupos.stack, { opacity: 0, y: 20 });
  inicial(grupos.titulos, { clipPath: 'inset(0 100% 0 0)' });
  inicial(grupos.puntos, { scale: 0 });
  inicial(grupos.numeros, { opacity: 0, y: 16 });

  var lote = function (els, vars, intervalo) {
    if (!els.length) return;
    ScrollTrigger.batch(els, {
      start: INICIO,
      once: true,
      onEnter: function (b) {
        gsap.to(b, Object.assign({ stagger: intervalo || 0.09, overwrite: true }, vars));
      }
    });
  };

  lote(grupos.reveal, { opacity: 1, y: 0, duration: 1.1, ease: EXPO });
  lote(grupos.stagger, { opacity: 1, y: 0, duration: 1, ease: EXPO });
  lote(grupos.tiles, { opacity: 1, y: 0, scale: 1, rotationX: 0, duration: 1.2, ease: EXPO }, 0.12);
  lote(grupos.stack, { opacity: 1, y: 0, duration: 1, ease: EXPO });
  lote(grupos.titulos, { clipPath: 'inset(0 -10% 0 0)', duration: 1.3, ease: 'power4.out' });
  lote(grupos.puntos, { scale: 1, duration: 0.7, ease: 'back.out(3)', delay: 0.15 }, 0.08);
  lote(grupos.numeros, { opacity: 1, y: 0, duration: 0.9, ease: EXPO, delay: 0.1 }, 0.1);

  if (lineasPend.length) {
    ScrollTrigger.batch(lineasPend, {
      start: INICIO,
      once: true,
      onEnter: function (b) {
        b.forEach(function (el, i) { gsap.delayedCall(i * 0.09, function () { el.classList.add('visto'); }); });
      }
    });
  }
})();
