// Simulador Divination · extras de la app publicada (GitHub Pages).
// 1) "Cargar desde aquí": lee un club de Sorare desde la propia app (también en el celular)
//    a través del intermediario de config.js, sin consola ni computadora.
// 2) Actualización diaria de las cuentas agregadas: si los datos de la cuenta abierta tienen
//    más de un día, la app ofrece actualizarlos (cartas nuevas, estado y calendario).
(function () {
  // estilos para celular (por si index.html no los enlaza todavía)
  if (!document.querySelector('link[href*="app-extra.css"]')) {
    var l = document.createElement('link'); l.rel = 'stylesheet'; l.href = 'app-extra.css'; document.head.appendChild(l);
  }
})();

// Celular: botón «Ajustar» en cada carta de la tirada (muestra partido, rival, localía y edición)
// y modo selección para el mazo.
(function () {
  function ready(fn) { if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', fn); else fn(); }
  ready(function () {
    var host = document.getElementById('slots');
    function addTune() {
      if (!host) return;
      host.querySelectorAll('.tcard').forEach(function (card) {
        var top = card.querySelector('.top');
        if (!top || top.querySelector('.tune')) return;
        var b = document.createElement('button');
        b.type = 'button'; b.className = 'tune'; b.setAttribute('aria-expanded', 'false');
        b.textContent = 'Ajustar ▾';
        b.addEventListener('click', function () {
          var open = card.classList.toggle('open');
          b.setAttribute('aria-expanded', open ? 'true' : 'false');
          b.textContent = open ? 'Listo ▴' : 'Ajustar ▾';
        });
        var cap = top.querySelector('.cap');
        top.insertBefore(b, cap || null);
      });
    }
    addTune();
    if (host && window.MutationObserver) new MutationObserver(addTune).observe(host, { childList: true });
    var tm = document.getElementById('tmode');
    function natMode() { document.body.classList.toggle('nat-mode', !!tm && tm.value === 'Selección'); }
    if (tm) { tm.addEventListener('change', natMode); natMode(); }
  });
})();

// Plan en el celular: filtro por día, barra flotante para armar la alineación del horario
// marcado y desplazamiento automático al resultado.
(function () {
  function ready(fn) { if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', fn); else fn(); }
  ready(function () {
    var pane = document.getElementById('pane-plan'), box = document.getElementById('hslots'), hbtn = document.getElementById('hbtn'), hres = document.getElementById('hres');
    if (!pane || !box || !hbtn || !hres) return;
    var dayKey = function (ts) { try { return (typeof tsDay === 'function') ? tsDay(ts) : ts.slice(0, 10); } catch (e) { return ts.slice(0, 10); } };
    var selected = function () { try { return HSEL; } catch (e) { return new Set(); } };

    // --- filtro por día ---
    var days = document.createElement('div');
    days.className = 'hdays'; days.setAttribute('role', 'tablist'); days.setAttribute('aria-label', 'Elegir día');
    box.parentNode.insertBefore(days, box);
    var curDay = null; // null = todos
    function applyDay() {
      var show = true;
      Array.prototype.forEach.call(box.children, function (el) {
        if (el.classList.contains('hday')) { show = !curDay || el.textContent.trim().toLowerCase() === curDay.toLowerCase(); el.hidden = !!curDay || !show; }
        else if (el.classList.contains('hslot')) el.hidden = !show;
      });
    }
    function buildDays() {
      var list = [], counts = {}, sel = selected();
      box.querySelectorAll('.hslot').forEach(function (b) {
        var d = dayKey(b.dataset.ts); if (!(d in counts)) { counts[d] = 0; list.push(d); }
        if (sel.has(b.dataset.ts)) counts[d]++;
      });
      if (curDay && list.indexOf(curDay) < 0) curDay = null;
      if (curDay === null && list.length && !days.dataset.init) { curDay = list[0]; }
      days.dataset.init = '1';
      var html = '<button type="button" role="tab" data-d="" aria-selected="' + (!curDay) + '">Todos</button>';
      list.forEach(function (d) {
        var short = d.replace(/^([^\s,]+),?\s*(\d+).*$/, function (m, w, n) { return w.slice(0, 3) + ' ' + n; });
        html += '<button type="button" role="tab" data-d="' + d.replace(/"/g, '&quot;') + '" aria-selected="' + (d === curDay) + '">' + short.charAt(0).toUpperCase() + short.slice(1) + (counts[d] ? ' <b>' + counts[d] + '</b>' : '') + '</button>';
      });
      days.innerHTML = html;
      applyDay();
    }
    days.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      curDay = b.dataset.d || null; buildDays();
      var a = days.querySelector('[aria-selected="true"]'); if (a && a.scrollIntoView) a.scrollIntoView({ block: 'nearest', inline: 'center' });
    });

    // --- barra flotante ---
    var bar = document.createElement('div');
    bar.id = 'hbar'; bar.hidden = true; bar.setAttribute('role', 'region'); bar.setAttribute('aria-label', 'Horarios marcados');
    bar.innerHTML = '<span id="hbtxt"></span><button type="button" id="hbgo" class="primary">Armar alineación</button><button type="button" id="hbclr">Quitar</button>';
    document.body.appendChild(bar);
    function games() {
      var n = 0, sel = selected();
      try { hourSlots().forEach(function (s) { if (sel.has(s.ts)) n += s.games.size; }); } catch (e) {}
      return n;
    }
    function updateBar() {
      var sel = selected(), on = !pane.hidden && sel.size > 0;
      bar.hidden = !on;
      if (on) {
        var g = games();
        document.getElementById('hbtxt').innerHTML = '<b>' + sel.size + '</b> horario' + (sel.size > 1 ? 's' : '') + (g ? ' · ' + g + ' partido' + (g > 1 ? 's' : '') : '');
        var tab = document.querySelector('.tabbar'), off = 12;
        if (tab) { var r = tab.getBoundingClientRect(); if (r.top > window.innerHeight / 2) off = Math.round(window.innerHeight - r.top) + 8; }
        var st = document.getElementById('astale'); if (st && !st.hidden) off += st.getBoundingClientRect().height + 8;
        bar.style.bottom = off + 'px';
      }
    }
    var wantScroll = false;
    document.getElementById('hbgo').addEventListener('click', function () { wantScroll = true; hbtn.click(); });
    hbtn.addEventListener('click', function () { wantScroll = true; });
    document.getElementById('hbclr').addEventListener('click', function () {
      try { HSEL.clear(); renderHours(); if (typeof hselNote === 'function') hselNote(); } catch (e) {}
      updateBar();
    });
    new MutationObserver(function () {
      if (!wantScroll || !hres.firstElementChild) return;
      wantScroll = false;
      setTimeout(function () { hres.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, 50);
    }).observe(hres, { childList: true });

    box.addEventListener('click', function (e) { if (e.target.closest('.hslot')) setTimeout(function () { buildDays(); updateBar(); }, 0); });
    new MutationObserver(function () { buildDays(); updateBar(); }).observe(box, { childList: true });
    new MutationObserver(updateBar).observe(pane, { attributes: true, attributeFilter: ['hidden'] });
    window.addEventListener('resize', updateBar);
    buildDays(); updateBar();
  });
})();

(function () {
  var STALE_HOURS = 20;
  function ready(fn) { if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', fn); else fn(); }
  function $id(id) { return document.getElementById(id); }

  ready(function () {
    var box = $id('aadd');
    if (!box || typeof LOADER !== 'string' || !window.DIV_API) return;
    // El cargador original guarda la fecha de cada partido pero no la hora: se le añade la hora (UTC)
    // en el mismo formato que usan los datos diarios, para que Plan pueda agrupar por horario.
    var code = LOADER
      .replace("fetch('https://api.sorare.com/graphql'", 'fetch(window.DIV_API')
      .replace("upcomingGames(first:3)", "upcomingGames(first:5)")
      .replace("(x.competition&&x.competition.name)||'')}).join(';')",
               "(x.competition&&x.competition.name)||'')+','+(isNaN(dt)?'':dt.toISOString().slice(0,16)+'Z')}).join(';')");
    var running = false;

    // ---------- carga común ----------
    function removeOverlay() {
      document.querySelectorAll('body > div').forEach(function (d) {
        if (d.style && d.style.zIndex === '2147483647' && /carga de cuenta/.test(d.textContent)) d.remove();
      });
    }
    async function runLoad(slug) {
      if (running) return { err: 'Ya hay una carga en curso.' };
      running = true; setBusy(true);
      window.__DIV_SLUG = slug; window.__DIV_OUT = null;
      try {
        // Sin eval: el código del cargador viene en js/loader.js (lo genera tools/build_app.py). La política de seguridad
        // de la app no permite eval; el respaldo solo funciona en versiones viejas de index.html.
        if (typeof window.__DIV_RUN === 'function') await window.__DIV_RUN(); else await (0, eval)(code);
        if (!window.__DIV_OUT) return { err: 'No se pudo cargar. Revisa el usuario o inténtalo de nuevo en unos minutos.' };
        $id('lpaste').value = window.__DIV_OUT;
        removeOverlay();
        if (typeof importAccount === 'function') await importAccount();
        return { ok: true };
      } catch (e) {
        return { err: 'Algo falló: ' + e };
      } finally {
        window.__DIV_SLUG = undefined; running = false; setBusy(false);
      }
    }
    function setBusy(b) {
      var g = $id('lgo'); if (g) { g.disabled = b; g.textContent = b ? 'Cargando…' : 'Cargar desde aquí'; }
      var u = $id('aupd'); if (u) { u.disabled = b; u.textContent = b ? 'Actualizando…' : 'Actualizar ahora'; }
      var r = $id('aref'); if (r) { r.disabled = b; r.textContent = b ? 'Actualizando…' : 'Actualizar esta cuenta'; }
    }

    // ---------- "Cargar desde aquí" ----------
    var steps = box.querySelector('ol.steps');
    var wrap = document.createElement('div');
    wrap.style.cssText = 'display:grid;gap:8px;margin:10px 0 14px';
    wrap.innerHTML =
      '<p class="note" style="margin:0">Escribe el usuario de Sorare del club (lo que aparece en <code>sorare.com/football/my-club/<b>usuario</b></code>) y pulsa el botón. Tarda unos 5 a 10 minutos: deja la app abierta.</p>' +
      '<div class="acctrow"><input id="lslug" type="text" autocomplete="off" autocapitalize="none" spellcheck="false" placeholder="Usuario o enlace del club" aria-label="Usuario de Sorare" style="flex:1 1 220px;min-width:0;box-sizing:border-box;font:inherit;padding:9px 10px;border:1px solid var(--line);border-radius:10px;background:var(--night-2);color:var(--text)">' +
      '<button type="button" id="lgo" class="primary">Cargar desde aquí</button></div>' +
      '<span class="note" id="lgomsg" role="status"></span>';
    if (steps) {
      steps.parentNode.insertBefore(wrap, steps);
      var p = document.createElement('p');
      p.className = 'note'; p.style.margin = '6px 0 0';
      p.innerHTML = '<b>Método manual</b> (solo si lo anterior falla, desde una computadora):';
      steps.parentNode.insertBefore(p, steps);
    } else {
      box.appendChild(wrap);
    }
    function cleanSlug(v) {
      return String(v || '').trim().toLowerCase().replace(/^.*my-club\//, '').replace(/[/?#].*$/, '');
    }
    $id('lgo').addEventListener('click', async function () {
      var inp = $id('lslug'), msg = $id('lgomsg');
      var slug = cleanSlug(inp.value);
      if (!slug) { msg.textContent = 'Escribe primero el usuario de Sorare.'; inp.focus(); return; }
      msg.textContent = '';
      var r = await runLoad(slug);
      if (r.ok) inp.value = ''; else msg.textContent = r.err;
    });

    // ---------- actualización de cuentas agregadas ----------
    var adel = $id('adel');
    var refBtn = document.createElement('button');
    refBtn.type = 'button'; refBtn.id = 'aref'; refBtn.hidden = true; refBtn.textContent = 'Actualizar esta cuenta';
    if (adel && adel.parentNode) adel.parentNode.insertBefore(refBtn, adel);

    var bar = document.createElement('div');
    bar.id = 'astale'; bar.hidden = true; bar.setAttribute('role', 'status');
    bar.style.cssText = 'position:fixed;left:12px;right:12px;bottom:calc(12px + env(safe-area-inset-bottom,0px));z-index:50;max-width:640px;margin:0 auto;display:flex;flex-wrap:wrap;gap:8px 12px;align-items:center;padding:10px 12px;border:1px solid var(--gold);border-radius:12px;background:var(--night-2);color:var(--text);box-shadow:0 6px 24px rgba(0,0,0,.45)';
    bar.innerHTML = '<span id="astxt" style="flex:1 1 200px"></span><button type="button" id="aupd" class="primary" style="flex:0 0 auto;min-height:0">Actualizar ahora</button><button type="button" id="ax" aria-label="Cerrar aviso" style="flex:0 0 auto;background:none;border:0;color:var(--muted);font-size:1.2rem;cursor:pointer">×</button>';
    document.body.appendChild(bar);

    var dismissed = {};
    function curAcct() { try { return (typeof ACCT === 'string' && ACCT !== 'own' && ACCTS[ACCT]) ? ACCTS[ACCT] : null; } catch (e) { return null; } }
    function ageHours(a) { var t = Date.parse(a.iso); return isNaN(t) ? 1e9 : (Date.now() - t) / 36e5; }
    function ageText(h) { var d = Math.floor(h / 24); return d >= 1 ? 'hace ' + d + (d === 1 ? ' día' : ' días') : 'hace ' + Math.max(1, Math.round(h)) + ' h'; }
    var TSRE = /\d{4}-\d\d-\d\dT\d\d:\d\dZ/;
    function noHours(a) {
      if (!a) return false;
      var f = String(a.text || a.fx || '').split('\n').filter(function (l) { return l.indexOf('F|') === 0; });
      return f.length > 0 && !f.some(function (l) { return TSRE.test(l); });
    }
    function refreshUI() {
      var a = curAcct();
      refBtn.hidden = !a;
      var info = $id('ainfo');
      if (a && info) info.textContent = 'Datos de ' + a.n + ' cartas, ' + ageText(ageHours(a)) + '. Se pueden actualizar una vez al día con «Actualizar esta cuenta».';
      var nh = noHours(a);
      var stale = a && (ageHours(a) >= STALE_HOURS || nh) && !dismissed[a.slug];
      bar.hidden = !stale;
      // se coloca encima de la barra de pestañas inferior (vista de celular)
      var tab = document.querySelector('[role=tab]'), nav = tab && tab.closest('nav,[role=tablist]'), off = 12;
      if (nav) { var r = nav.getBoundingClientRect(), cs = getComputedStyle(nav); if ((cs.position === 'fixed' || cs.position === 'sticky') && r.top > window.innerHeight / 2) off = Math.round(window.innerHeight - r.top) + 10; }
      bar.style.bottom = off + 'px';
      if (stale) $id('astxt').textContent = nh
        ? 'A ' + a.nick + ' le faltan las horas de los partidos (para elegir por horario en Plan). Actualiza el club una vez (5 a 10 min).'
        : 'Los datos de ' + a.nick + ' son de ' + ageText(ageHours(a)) + '. Actualízalos para ver las cartas nuevas y el estado de hoy (5 a 10 min).';
      planHint(a, nh);
    }
    function planHint(a, nh) {
      var hs = $id('hslots'); if (!hs) return;
      var p = hs.querySelector('p.note');
      if (a && nh && p && !hs.querySelector('.hslot') && !p.dataset.fix) {
        p.dataset.fix = '1';
        p.innerHTML = 'Este club se cargó sin las horas de los partidos. <button type="button" class="primary" id="hfix" style="margin-left:6px">Actualizar el club</button> y luego vuelve a esta pestaña (5 a 10 min).';
        $id('hfix').addEventListener('click', refreshCurrent);
      }
    }
    var hsBox = $id('hslots');
    if (hsBox) new MutationObserver(function () { var a = curAcct(); planHint(a, noHours(a)); }).observe(hsBox, { childList: true });
    async function refreshCurrent() {
      var a = curAcct(); if (!a) return;
      bar.hidden = true;
      var r = await runLoad(a.slug);
      if (!r.ok && typeof toast === 'function') toast(r.err);
      refreshUI();
    }
    refBtn.addEventListener('click', refreshCurrent);
    $id('aupd').addEventListener('click', refreshCurrent);
    $id('ax').addEventListener('click', function () { var a = curAcct(); if (a) dismissed[a.slug] = 1; bar.hidden = true; });

    if (typeof window.renderAcctSel === 'function') {
      var orig = window.renderAcctSel;
      window.renderAcctSel = function () { var r = orig.apply(this, arguments); try { refreshUI(); } catch (e) {} return r; };
    }
    var sel = $id('acct'); if (sel) sel.addEventListener('change', function () { setTimeout(refreshUI, 0); });
    // las cuentas guardadas se cargan de forma asíncrona al abrir la app
    window.addEventListener('resize', function () { if (!bar.hidden) refreshUI(); });
    var tries = 0; (function poll() { refreshUI(); if (++tries < 20 && !curAcct()) setTimeout(poll, 500); })();
  });
})();
