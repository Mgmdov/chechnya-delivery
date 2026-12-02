/* Приложение: без зума, свайп назад, установка на рабочий стол, заказы у админа карточками. */
(function () {
  'use strict';

  /* --- без зума (iOS Safari игнорирует user-scalable=no для щипка) --- */
  ['gesturestart', 'gesturechange', 'gestureend'].forEach(function (n) {
    document.addEventListener(n, function (e) { e.preventDefault(); }, { passive: false });
  });
  document.addEventListener('touchmove', function (e) {
    if (e.touches && e.touches.length > 1 && e.cancelable) e.preventDefault();
  }, { passive: false });

  /* --- назад: закрыть окно, выйти из формы, вернуться на главную вкладку --- */
  function rootTab() {
    var r = S.profile && S.profile.role;
    return r === 'courier' ? 'work' : r === 'admin' ? 'pay' : 'home';
  }
  function uiBack() {
    var rc = document.getElementById('rcptBg');
    if (rc) { rc.remove(); sync(); return true; }
    if (S.payModal) { S.payModal = false; render(); return true; }
    if (S.view === 'new') { S.view = null; render(); return true; }
    if (S.profile && S.tab !== rootTab()) {
      S.tab = rootTab(); S.view = null; render();
      Promise.resolve(refresh()).then(function () { render(); });
      return true;
    }
    return false;
  }

  /* История браузера: кнопка «назад» на телефоне работает так же, как свайп. */
  var depth = 0, pendingPops = 0;
  function need() {
    return (S.view === 'new' ? 1 : 0) + (S.payModal ? 1 : 0) + (document.getElementById('rcptBg') ? 1 : 0);
  }
  function sync() {
    var n = need();
    while (depth < n) {
      try { history.pushState({ d: 1 }, ''); } catch (e) { /* нет истории */ }
      depth++;
    }
    if (depth > n) {
      var k = depth - n;
      depth = n;
      pendingPops++;
      try { history.go(-k); } catch (e2) { pendingPops = 0; }
    }
  }
  window.addEventListener('popstate', function () {
    if (pendingPops > 0) { pendingPops--; return; }
    if (depth > 0) { depth--; uiBack(); }
  });
  var origRender = render;
  render = function () { origRender.apply(this, arguments); sync(); };
  ['accept', 'acceptOk', 'acceptCancel'].forEach(function (k) {
    var f = acts[k];
    if (!f) return;
    acts[k] = function () {
      var r = f.apply(this, arguments);
      sync();
      return r;
    };
  });
  window.__uiBack = uiBack;

  /* --- свайп влево = назад (также свайп вправо от левого края) --- */
  var sx = 0, sy = 0, st = 0, track = false;
  function blocked(t) {
    return t && t.closest && t.closest('input,textarea,.scroll,[data-noswipe]');
  }
  document.addEventListener('touchstart', function (e) {
    if (e.touches.length !== 1) { track = false; return; }
    var t = e.touches[0];
    sx = t.clientX; sy = t.clientY; st = Date.now();
    track = !blocked(e.target);
  }, { passive: true });
  document.addEventListener('touchend', function (e) {
    if (!track) return;
    track = false;
    var t = e.changedTouches[0], dx = t.clientX - sx, dy = t.clientY - sy;
    if (Date.now() - st > 700) return;
    if (Math.abs(dx) < 80 || Math.abs(dy) > 60 || Math.abs(dx) < Math.abs(dy) * 2) return;
    if (dx < 0 || sx < 30) uiBack();
  }, { passive: true });

  /* --- заказы у админа карточками (таблица не влезала в экран) --- */
  vAOrders = function () {
    var cards = S.adm.orders.map(function (o) {
      var p = Number(o.delivery_price) || 0, t = Number(o.tip) || 0;
      return '<div class="card"><div class="row wrap"><div class="strong">№' + o.id + ' · ' + esc((o.settlement && o.settlement.name) || '') + '</div>' + statusChip(o.status) + '</div>' +
        '<div class="muted">' + esc(o.address) + '</div><div>' + nl2(o.details) + '</div>' +
        '<div class="row wrap" style="justify-content:flex-start;gap:8px"><span class="chip">' + (p > 0 ? 'Поездка: ' + p + ' ₽' : 'Цена не указана') + '</span>' + (t > 0 ? '<span class="chip ok">Чаевые: ' + t + ' ₽</span>' : '') + '</div>' +
        '<div class="muted">Заказчик: ' + esc((o.customer && o.customer.full_name) || '') + ' ' + esc((o.customer && o.customer.phone) || '') + '</div>' +
        '<div class="muted">Курьер: ' + esc((o.courier && o.courier.full_name) || '—') + '</div>' +
        '<div class="muted">' + fmt(o.created_at) + '</div></div>';
    }).join('');
    return '<div class="screen">' + adminHead('Заказы') + (cards || '<div class="empty">Заказов пока нет</div>') + '</div>';
  };

  /* --- установка на рабочий стол --- */
  var deferred = null;
  function standalone() {
    return (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true;
  }
  function dismissed() {
    try { return localStorage.getItem('pwa_hint') === '1'; } catch (e) { return false; }
  }
  function hideBar(remember) {
    var b = document.getElementById('pwaBar');
    if (b) b.remove();
    if (remember) { try { localStorage.setItem('pwa_hint', '1'); } catch (e) { /* без памяти */ } }
  }
  function showBar(ios) {
    if (standalone() || dismissed() || document.getElementById('pwaBar')) return;
    var b = document.createElement('div');
    b.id = 'pwaBar';
    b.className = 'pwa-bar';
    b.innerHTML = '<div class="pwa-txt"><b>Установить приложение</b><span>' +
      (ios ? 'Нажмите «Поделиться», затем «На экран Домой»' : 'Откроется с рабочего стола, как обычное приложение') + '</span></div>' +
      (ios ? '' : '<button class="btn" id="pwaInstall" type="button">Установить</button>') +
      '<button class="pwa-x" id="pwaClose" type="button" aria-label="Закрыть">✕</button>';
    document.body.appendChild(b);
    document.getElementById('pwaClose').addEventListener('click', function () { hideBar(true); });
    var inst = document.getElementById('pwaInstall');
    if (inst) {
      inst.addEventListener('click', function () {
        if (!deferred) return hideBar(false);
        deferred.prompt();
        deferred.userChoice.then(function () { deferred = null; hideBar(false); });
      });
    }
  }
  window.addEventListener('beforeinstallprompt', function (e) {
    e.preventDefault();
    deferred = e;
    showBar(false);
  });
  window.addEventListener('appinstalled', function () { hideBar(false); });
  if (/iphone|ipad|ipod/i.test(navigator.userAgent) && !window.MSStream) {
    setTimeout(function () { showBar(true); }, 2000);
  }
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('/sw.js').catch(function () { /* без офлайн-режима */ });
    });
  }
})();
