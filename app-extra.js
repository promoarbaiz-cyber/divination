// Simulador Divination · extras de la app publicada (GitHub Pages).
// Añade "Cargar desde aquí": lee un club de Sorare desde la propia app (también en el celular)
// a través del intermediario de config.js, sin consola ni computadora.
(function () {
  function ready(fn) { if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', fn); else fn(); }
  ready(function () {
    var box = document.getElementById('aadd');
    if (!box || typeof LOADER !== 'string' || !window.DIV_API) return;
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
      p.className = 'note';
      p.style.margin = '6px 0 0';
      p.innerHTML = '<b>Método manual</b> (solo si lo anterior falla, desde una computadora):';
      steps.parentNode.insertBefore(p, steps);
    } else {
      box.appendChild(wrap);
    }

    var btn = document.getElementById('lgo');
    var inp = document.getElementById('lslug');
    var msg = document.getElementById('lgomsg');
    var running = false;
    var code = LOADER.replace("fetch('https://api.sorare.com/graphql'", 'fetch(window.DIV_API');

    function cleanSlug(v) {
      return String(v || '').trim().toLowerCase().replace(/^.*my-club\//, '').replace(/[/?#].*$/, '');
    }
    function removeOverlay() {
      document.querySelectorAll('body > div').forEach(function (d) {
        if (d.style && d.style.zIndex === '2147483647' && /carga de cuenta/.test(d.textContent)) d.remove();
      });
    }

    btn.addEventListener('click', async function () {
      if (running) return;
      var slug = cleanSlug(inp.value);
      if (!slug) { msg.textContent = 'Escribe primero el usuario de Sorare.'; inp.focus(); return; }
      running = true; btn.disabled = true; btn.textContent = 'Cargando…'; msg.textContent = '';
      window.__DIV_SLUG = slug; window.__DIV_OUT = null;
      try {
        await (0, eval)(code);
        if (window.__DIV_OUT) {
          var ta = document.getElementById('lpaste');
          ta.value = window.__DIV_OUT;
          removeOverlay();
          if (typeof importAccount === 'function') await importAccount();
          inp.value = '';
          msg.textContent = '';
        } else {
          msg.textContent = 'No se pudo cargar. Revisa el usuario o inténtalo de nuevo en unos minutos.';
        }
      } catch (e) {
        msg.textContent = 'Algo falló: ' + e;
      } finally {
        window.__DIV_SLUG = undefined;
        running = false; btn.disabled = false; btn.textContent = 'Cargar desde aquí';
      }
    });
  });
})();
