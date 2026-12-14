/* Guama Pastelería — pedido por WhatsApp + animaciones de scroll */
(() => {
  'use strict';

  /* ------------------------------------------------------------------
     CONFIGURACIÓN — lo único que hay que editar para publicar
     ------------------------------------------------------------------ */
  const CONFIG = {
    // Número de WhatsApp con código de país, sin + ni espacios. Ej: '5493511234567'
    whatsapp: '',
    storageKey: 'guama-pedido-v1'
  };

  // Catálogo: completá price con el número real (ej. 18500). Con null se muestra "$ [PRECIO]".
  const PRODUCTS = [
    { id: 'tarta', name: 'Tarta de coco y dulce de leche', price: null },
    { id: 'brownies', name: 'Brownies', price: null },
    { id: 'budin', name: 'Budín de limón', price: null },
    { id: 'cuadrados', name: 'Cuadrados de limón', price: null },
    { id: 'pavlova', name: 'Pavlova de frutillas y kiwi', price: null },
    { id: 'alfajores', name: 'Alfajores', price: null }
  ];

  const MAX_QTY = 20;
  const MAX_LINE = 99;

  const root = document.documentElement;
  const $ = (sel, ctx = document) => ctx.querySelector(sel);
  const $$ = (sel, ctx = document) => Array.from(ctx.querySelectorAll(sel));
  const clamp = (n, min, max) => Math.max(min, Math.min(max, n));
  const money = (n) => '$ ' + Math.round(n).toLocaleString('es-AR');
  const byId = (id) => PRODUCTS.find((p) => p.id === id);

  /* ==================================================================
     PEDIDO
     ================================================================== */

  const state = { qty: {}, cart: loadCart(), open: false };

  const el = {
    counts: $$('[data-count]'),
    empties: $$('[data-empty]'),
    haves: $$('[data-has]'),
    linesFull: $('[data-lines="full"]'),
    linesMini: $('[data-lines="mini"]'),
    totals: $$('[data-total]'),
    waOrder: $$('[data-wa-order]'),
    waDirect: $$('[data-wa-direct]'),
    waLabel: $('[data-wa-label]'),
    pop: $('[data-pop]'),
    pill: $('[data-pill]'),
    live: $('[data-live]'),
    nombre: $('#nombre'),
    fecha: $('#fecha'),
    nota: $('#nota')
  };

  function loadCart() {
    try {
      const raw = JSON.parse(localStorage.getItem(CONFIG.storageKey) || '{}');
      const cart = {};
      PRODUCTS.forEach((p) => {
        const n = Math.floor(Number(raw[p.id]));
        if (n > 0) cart[p.id] = Math.min(MAX_LINE, n);
      });
      return cart;
    } catch (e) {
      return {};
    }
  }

  function saveCart() {
    try {
      localStorage.setItem(CONFIG.storageKey, JSON.stringify(state.cart));
    } catch (e) { /* almacenamiento no disponible: el pedido vive solo en esta visita */ }
  }

  function announce(text) {
    if (!el.live) return;
    el.live.textContent = '';
    // Vaciar y volver a escribir hace que el lector de pantalla repita mensajes iguales
    setTimeout(() => { el.live.textContent = text; }, 30);
  }

  function summary() {
    const inCart = PRODUCTS.filter((p) => state.cart[p.id] > 0);
    const allPriced = inCart.every((p) => p.price != null);
    let total = 0;
    let count = 0;
    const lines = inCart.map((p) => {
      const n = state.cart[p.id];
      count += n;
      if (p.price != null) total += p.price * n;
      return {
        id: p.id,
        name: p.name,
        qty: n,
        priced: p.price != null,
        subtotal: p.price == null ? 'Precio a confirmar' : money(p.price * n)
      };
    });
    return { lines, count, total, allPriced };
  }

  function waBase() {
    return 'https://wa.me/' + String(CONFIG.whatsapp || '').replace(/\D/g, '');
  }

  function orderMessage(sum) {
    const nombre = el.nombre.value.trim();
    const nota = el.nota.value.trim();
    const fecha = el.fecha.value;
    const entrega = ($('input[name="entrega"]:checked') || {}).value;
    let msg = '¡Hola Guama! Quiero hacer este pedido:\n\n';
    sum.lines.forEach((l) => {
      msg += '• ' + l.qty + ' × ' + l.name + (l.priced ? ' — ' + l.subtotal : '') + '\n';
    });
    msg += '\nTotal estimado: ' + (sum.allPriced ? money(sum.total) : 'a confirmar') + '\n';
    if (nombre) msg += '\nNombre: ' + nombre;
    if (fecha) msg += '\nPara el: ' + fecha.split('-').reverse().join('/');
    msg += '\nEntrega: ' + (entrega === 'envio' ? 'Envío' : 'Retiro');
    if (nota) msg += '\nNota: ' + nota;
    return msg;
  }

  function updateLinks(sum) {
    const href = waBase() + '?text=' + encodeURIComponent(orderMessage(sum || summary()));
    el.waOrder.forEach((a) => { a.href = href; });
  }

  function make(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text != null) node.textContent = text;
    return node;
  }

  function lineButton(id, act, label, content, extraClass) {
    const b = make('button', 'icon-btn' + (extraClass ? ' ' + extraClass : ''));
    b.type = 'button';
    b.dataset.line = id;
    b.dataset.act = act;
    b.setAttribute('aria-label', label);
    if (typeof content === 'string') b.textContent = content; else b.appendChild(content);
    return b;
  }

  function closeIcon() {
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    const attrs = { 'aria-hidden': 'true', width: 20, height: 20, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', 'stroke-width': 1.5, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' };
    Object.keys(attrs).forEach((k) => svg.setAttribute(k, attrs[k]));
    const path = document.createElementNS(ns, 'path');
    path.setAttribute('d', 'M6 6l12 12M18 6L6 18');
    svg.appendChild(path);
    return svg;
  }

  function renderLines(sum) {
    // Si el foco estaba en un control de la lista, lo recuperamos después de redibujar
    const active = document.activeElement;
    const keep = active && active.dataset && active.dataset.line
      ? { id: active.dataset.line, act: active.dataset.act }
      : null;

    el.linesFull.textContent = '';
    el.linesMini.textContent = '';

    sum.lines.forEach((l) => {
      const li = make('li', 'line');
      const info = make('div', 'line__info');
      info.appendChild(make('span', 'line__name', l.name));
      info.appendChild(make('span', 'line__sub small muted', l.subtotal));
      const ctrl = make('div', 'line__ctrl');
      const stepper = make('div', 'stepper');
      stepper.appendChild(lineButton(l.id, 'line-dec', 'Quitar uno de ' + l.name, '−'));
      stepper.appendChild(make('span', 'stepper__val', String(l.qty)));
      stepper.appendChild(lineButton(l.id, 'line-inc', 'Sumar uno de ' + l.name, '+'));
      ctrl.appendChild(stepper);
      ctrl.appendChild(lineButton(l.id, 'line-remove', 'Eliminar ' + l.name + ' del pedido', closeIcon(), 'icon-btn--muted'));
      li.appendChild(info);
      li.appendChild(ctrl);
      el.linesFull.appendChild(li);

      const mini = make('li', 'line line--mini');
      mini.appendChild(make('span', 'line__name', l.qty + ' × ' + l.name));
      mini.appendChild(make('span', 'line__sub small muted', l.subtotal));
      el.linesMini.appendChild(mini);
    });

    if (keep) {
      const again = $('[data-line="' + keep.id + '"][data-act="' + keep.act + '"]', el.linesFull);
      if (again) again.focus({ preventScroll: true });
      else if (el.linesFull.contains(active) || !document.contains(active)) {
        const next = $('[data-line]', el.linesFull) || $('#pedido [data-empty] a');
        if (next) next.focus({ preventScroll: true });
      }
    }
  }

  function render() {
    const sum = summary();
    const has = sum.lines.length > 0;

    el.counts.forEach((n) => { n.textContent = String(sum.count); });
    el.empties.forEach((n) => { n.hidden = has; });
    el.haves.forEach((n) => { n.hidden = !has; });
    el.totals.forEach((n) => { n.textContent = sum.allPriced ? money(sum.total) : 'A confirmar'; });

    renderLines(sum);
    updateLinks(sum);
    saveCart();
    requestTick(); // cambió el alto de la página
  }

  function renderCard(card) {
    const id = card.dataset.product;
    const q = $('[data-qty]', card);
    if (q) q.textContent = String(state.qty[id] || 1);
  }

  function setQty(card, delta) {
    const id = card.dataset.product;
    state.qty[id] = clamp((state.qty[id] || 1) + delta, 1, MAX_QTY);
    renderCard(card);
    announce('Cantidad: ' + state.qty[id]);
  }

  const addedTimers = {};

  function addToCart(card) {
    const id = card.dataset.product;
    const product = byId(id);
    if (!product) return;
    const n = state.qty[id] || 1;
    state.cart[id] = Math.min(MAX_LINE, (state.cart[id] || 0) + n);
    state.qty[id] = 1;
    renderCard(card);
    render();

    const btn = $('[data-act="add"]', card);
    if (btn) {
      btn.textContent = 'Agregado';
      clearTimeout(addedTimers[id]);
      addedTimers[id] = setTimeout(() => { btn.textContent = 'Agregar al pedido'; }, 1600);
    }
    if (el.pill && el.pill.animate && !reduce) {
      el.pill.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.07)' }, { transform: 'scale(1)' }], { duration: 520, easing: 'ease-out' });
    }
    announce('Agregaste ' + n + ' × ' + product.name + ' al pedido.');
  }

  function setLine(id, delta) {
    const product = byId(id);
    if (!product) return;
    const n = (state.cart[id] || 0) + delta;
    if (n <= 0) {
      delete state.cart[id];
      announce(product.name + ' eliminado del pedido.');
    } else {
      state.cart[id] = Math.min(MAX_LINE, n);
      announce(product.name + ': ' + state.cart[id]);
    }
    render();
  }

  function setOpen(open, returnFocus) {
    state.open = open;
    el.pop.hidden = !open;
    el.pill.setAttribute('aria-expanded', String(open));
    if (open) {
      const close = $('[data-close]', el.pop);
      if (close) close.focus({ preventScroll: true });
    } else if (returnFocus) {
      el.pill.focus({ preventScroll: true });
    }
  }

  document.addEventListener('click', (e) => {
    const target = e.target instanceof Element ? e.target : null;
    if (!target) return;

    const actEl = target.closest('[data-act]');
    if (actEl) {
      const act = actEl.dataset.act;
      const card = actEl.closest('[data-product]');
      if (card && act === 'inc') setQty(card, 1);
      else if (card && act === 'dec') setQty(card, -1);
      else if (card && act === 'add') addToCart(card);
      else if (act === 'line-inc') setLine(actEl.dataset.line, 1);
      else if (act === 'line-dec') setLine(actEl.dataset.line, -1);
      else if (act === 'line-remove') setLine(actEl.dataset.line, -MAX_LINE);
      return;
    }

    if (target.closest('[data-pill]')) {
      setOpen(!state.open, false);
      return;
    }

    if (target.closest('[data-close]')) {
      // El link "Revisar y completar datos" además navega a #pedido
      setOpen(false, !target.closest('a'));
      return;
    }

    // Clic afuera del resumen: se cierra
    if (state.open && !target.closest('[data-pop]')) setOpen(false, false);
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && state.open) setOpen(false, true);
  });

  // Los datos del formulario viajan en el mensaje de WhatsApp
  [el.nombre, el.fecha, el.nota].forEach((input) => {
    input.addEventListener('input', () => updateLinks());
    input.addEventListener('change', () => updateLinks());
  });
  $$('input[name="entrega"]').forEach((r) => r.addEventListener('change', () => updateLinks()));

  // No se puede pedir para una fecha pasada
  (() => {
    const d = new Date();
    const pad = (n) => String(n).padStart(2, '0');
    el.fecha.min = d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  })();

  /* ==================================================================
     ANIMACIONES DE SCROLL
     ================================================================== */

  const reduce = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const fine = !!(window.matchMedia && window.matchMedia('(hover: hover) and (pointer: fine)').matches);

  const fxEl = {
    header: $('.site-header'),
    mscene: $('[data-mscene]'),
    scene: $('[data-scene]'),
    pin: $('[data-pin]'),
    hero: $('[data-hero]'),
    slot: $('[data-slot]'),
    bg: $('[data-herobg]'),
    img: $('[data-heroimg]'),
    copy: $('[data-herocopy]'),
    shade: $('[data-heroshade]'),
    cap: $('[data-herocap]'),
    manifesto: $('[data-manifesto]'),
    words: $$('[data-manifesto] [data-w]'),
    marq: $('[data-marq]'),
    parallax: $$('[data-parallax]'),
    steps: $$('[data-step]'),
    pimgs: $$('[data-pimg]'),
    pbars: $$('[data-pbar]')
  };

  let fx = false;   // escenas con scroll activas
  let vw = 0;
  let vh = 0;
  let mx = 0;       // posición del mouse, de -1 a 1
  let my = 0;
  let raf = 0;
  let tilted = null;

  function requestTick() {
    if (raf) return;
    raf = requestAnimationFrame(() => { raf = 0; tick(); });
  }

  function resetFx() {
    [fxEl.bg, fxEl.img, fxEl.copy, fxEl.shade, fxEl.cap, fxEl.marq].forEach((n) => { if (n) n.removeAttribute('style'); });
    fxEl.words.forEach((w) => w.removeAttribute('style'));
  }

  function measure() {
    const h = window.innerHeight || 800;
    const w = window.innerWidth || 1200;
    // En celulares la barra del navegador cambia el alto al scrollear: ignoramos saltos chicos
    if (vw !== w || Math.abs(vh - h) > 120) {
      vw = w;
      vh = h;
      root.style.setProperty('--gvh', h + 'px');
    }

    let on = !reduce && h >= 480 && h <= 2200;
    if (on) {
      root.setAttribute('data-fx', 'on');
      // Si el contenido del hero no entra en la ventana, se usa el hero estático
      if (fxEl.hero && fxEl.pin && Math.max(fxEl.hero.scrollHeight, fxEl.hero.offsetHeight) > fxEl.pin.clientHeight + 8) on = false;
    }
    if (!on) {
      root.removeAttribute('data-fx');
      if (fx) resetFx();
    }
    fx = on;
  }

  function heroScene() {
    const { scene, pin, slot, bg, img, copy, shade, cap } = fxEl;
    if (!scene || !pin || !slot || !bg || !img) return;
    const sr = scene.getBoundingClientRect();
    const pr = pin.getBoundingClientRect();
    const travel = sr.height - pr.height;
    if (travel < 20) return;

    const sc = clamp(pr.top - sr.top, 0, travel);
    const a = Math.min(1, sc / (travel * 0.5));               // 1ª mitad: la foto crece
    const b = Math.max(0, (sc - travel * 0.5) / (travel * 0.5)); // 2ª mitad: entra la sección siguiente
    const e = a < 0.5 ? 4 * a * a * a : 1 - Math.pow(-2 * a + 2, 3) / 2;
    const k = 1 - e;

    const sl = slot.getBoundingClientRect();
    const t = Math.max(0, sl.top - pr.top);
    const l = Math.max(0, sl.left - pr.left);
    const r = Math.max(0, pr.right - sl.right);
    const bt = Math.max(0, pr.bottom - sl.bottom);
    bg.style.clipPath = 'inset(' + (t * k).toFixed(1) + 'px ' + (r * k).toFixed(1) + 'px ' + (bt * k).toFixed(1) + 'px ' + (l * k).toFixed(1) + 'px round ' + (14 * k).toFixed(1) + 'px)';

    let tx = (sl.left + sl.width / 2 - pr.left) - pr.width * 0.62;
    let ty = (sl.top + sl.height / 2 - pr.top) - pr.height * 0.5;
    tx = clamp(tx, -r, l);
    ty = clamp(ty, -bt, t);
    img.style.transform = 'translate3d(' + (tx * k - mx * 10).toFixed(1) + 'px,' + (ty * k - my * 8).toFixed(1) + 'px,0) scale(' + (1.04 + 0.06 * b).toFixed(4) + ')';

    if (copy) {
      copy.style.transform = 'translate3d(0,' + (-80 * e).toFixed(1) + 'px,0)';
      copy.style.opacity = Math.max(0, 1 - a * 1.8).toFixed(3);
      copy.style.pointerEvents = a > 0.5 ? 'none' : '';
      // Sin esto, el teclado podría enfocar botones invisibles
      copy.style.visibility = a >= 0.56 ? 'hidden' : '';
    }
    if (shade) shade.style.opacity = (0.4 * b).toFixed(3);
    if (cap) cap.style.opacity = (clamp((a - 0.8) / 0.2, 0, 1) * (1 - Math.min(1, b * 2))).toFixed(3);
  }

  function tick() {
    const h = window.innerHeight || 800;

    if (fx) {
      heroScene();

      if (fxEl.manifesto && fxEl.mscene) {
        // El bloque queda fijo: las palabras se encienden mientras se scrollea la escena
        const r = fxEl.mscene.getBoundingClientRect();
        const headerH = fxEl.header ? fxEl.header.offsetHeight : 0;
        const travel = Math.max(1, r.height - (h - headerH));
        const start = h * 0.7;
        const end = headerH - travel * 0.85;
        const p = clamp((start - r.top) / (start - end), 0, 1);
        const total = fxEl.words.length;
        fxEl.words.forEach((w, i) => {
          w.style.opacity = (0.16 + 0.84 * clamp(p * (total + 3) - i, 0, 1)).toFixed(3);
        });
      }

      if (fxEl.marq) {
        const r = fxEl.marq.parentElement.getBoundingClientRect();
        if (r.bottom > -100 && r.top < h + 100) {
          fxEl.marq.style.transform = 'translate3d(' + (-(h - r.top) * 0.7).toFixed(1) + 'px,0,0)';
        }
      }
    }

    if (!reduce) {
      fxEl.parallax.forEach((img) => {
        const box = img.parentElement.getBoundingClientRect();
        if (box.bottom < -200 || box.top > h + 200) return;
        const c = clamp((box.top + box.height / 2 - h / 2) / h * 2, -1, 1);
        img.style.transform = 'translate3d(0,' + (c * box.height * 0.13).toFixed(1) + 'px,0)';
      });
    }

    // Proceso: el paso más cercano al centro de la ventana es el activo
    if (fxEl.steps.length) {
      let active = 0;
      let best = Infinity;
      fxEl.steps.forEach((s, i) => {
        const r = s.getBoundingClientRect();
        const d = Math.abs(r.top + r.height / 2 - h * 0.55);
        if (d < best) { best = d; active = i; }
      });
      if (h > 2400) active = 0;
      fxEl.steps.forEach((s, i) => s.toggleAttribute('data-on', i === active));
      fxEl.pimgs.forEach((im, i) => im.toggleAttribute('data-on', i <= active));
      fxEl.pbars.forEach((bar, i) => bar.toggleAttribute('data-on', i <= active));
    }
  }

  function refresh() {
    measure();
    tick();
  }

  // Aparición de los bloques al entrar en pantalla
  function initReveal() {
    const items = $$('[data-reveal]');
    if (reduce || !('IntersectionObserver' in window)) {
      items.forEach((n) => n.setAttribute('data-in', ''));
      return;
    }
    const io = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.setAttribute('data-in', '');
          io.unobserve(entry.target);
        }
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -6% 0px' });
    items.forEach((n) => io.observe(n));
  }

  // Mouse: leve desplazamiento de la foto del hero e inclinación de las tarjetas
  function onPointerMove(e) {
    if (e.pointerType !== 'mouse') return;
    mx = (e.clientX / window.innerWidth - 0.5) * 2;
    my = (e.clientY / window.innerHeight - 0.5) * 2;

    const card = e.target instanceof Element ? e.target.closest('.card') : null;
    if (tilted && tilted !== card) {
      tilted.style.transform = '';
      tilted = null;
    }
    if (card && card.hasAttribute('data-in')) {
      const r = card.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width - 0.5;
      const y = (e.clientY - r.top) / r.height - 0.5;
      card.style.transform = 'perspective(900px) rotateX(' + (-y * 4).toFixed(2) + 'deg) rotateY(' + (x * 4).toFixed(2) + 'deg) translateY(-4px)';
      tilted = card;
    }
    if (fx) requestTick();
  }

  /* ==================================================================
     INICIO
     ================================================================== */

  const phone = String(CONFIG.whatsapp || '').replace(/\D/g, '');
  const directHref = waBase() + '?text=' + encodeURIComponent('¡Hola Guama! Quiero hacer una consulta.');
  el.waDirect.forEach((a) => { a.href = directHref; });
  if (el.waLabel && phone) el.waLabel.textContent = '+' + phone;

  $$('[data-product]').forEach((card) => {
    const product = byId(card.dataset.product);
    const price = $('[data-price]', card);
    if (product && price) price.textContent = product.price == null ? '$ [PRECIO]' : money(product.price);
    renderCard(card);
  });

  root.setAttribute('data-anim', 'on');
  measure();
  render();
  tick();
  initReveal();

  window.addEventListener('scroll', requestTick, { passive: true });
  window.addEventListener('resize', refresh);
  window.addEventListener('load', refresh);
  window.addEventListener('pageshow', refresh);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(refresh);
  if (fine && !reduce) {
    document.addEventListener('pointermove', onPointerMove, { passive: true });
    document.addEventListener('pointerleave', () => {
      if (tilted) { tilted.style.transform = ''; tilted = null; }
    });
  }
})();
