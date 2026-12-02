/* Исправления.
   1) Окно оплаты курьера: у окна был onclick="event.stopPropagation()", из-за него клики по кнопкам
      внутри (скопировать номер, банк, «Я оплатил») не доходили до общего обработчика.
   2) Админ: таблицы на телефоне шире экрана, кнопки в последней колонке были за краем.
      Оплаты и людей показываем карточками. */
(function () {
  'use strict';
  var origModal = payModal;
  payModal = function () {
    return origModal()
      .replace(' onclick="event.stopPropagation()"', '')
      .replace('<div class="modal" data-act="closePay">', '<div class="modal" id="payBg">');
  };
  // тап по тёмному фону закрывает окно, тап внутри окна — нет
  document.addEventListener('click', function (e) {
    if (e.target && e.target.id === 'payBg') acts.closePay();
  });
  // пока окно оплаты открыто, не перерисовываем экран по таймеру
  var origRefresh = refresh;
  refresh = function () {
    if (S.payModal) return Promise.resolve();
    return origRefresh();
  };
  // кнопка «Я оплатил» сразу на экране, если курьер вернулся из банка и окно закрылось
  var origPayBlock = payBlock;
  payBlock = function () {
    var h = origPayBlock();
    return h.replace('data-act="openPay">Оплатить ' + DAY_PRICE + ' ₽</button>',
      'data-act="openPay">Оплатить ' + DAY_PRICE + ' ₽</button> <button class="btn sm ghost" data-act="paid">Я уже оплатил(а)</button>');
  };

  // --- админ: оплаты карточками ---
  vAPay = function () {
    var a = S.adm;
    var cards = a.payments.map(function (p) {
      var pending = p.status === 'pending';
      var st = pending
        ? '<span class="chip warn">Ждёт подтверждения</span>'
        : '<span class="chip ok">Подтверждено</span>' + (p.code_used_at ? ' <span class="chip">код использован</span>' : '');
      var act = pending
        ? '<button class="btn" data-act="confirmPay" data-id="' + p.id + '">Подтвердить оплату</button>'
        : '<div class="code">' + esc(p.code || '') + '</div>' + (p.code_used_at ? '' : '<div class="muted">Назовите этот код курьеру</div>');
      return '<div class="card"><div class="row wrap"><div class="strong">' + esc(p.courier_name || '') + '</div>' + st + '</div>' +
        '<div class="muted">' + esc(p.courier_phone || '') + ' · ' + fmtDate(p.work_date) + ' · ' + p.amount + ' ₽</div>' + act + '</div>';
    }).join('');
    var filters = [['pending', 'Ждут подтверждения'], ['confirmed', 'Подтверждены'], ['all', 'Все']].map(function (f) {
      return '<button data-act="payFilter" data-f="' + f[0] + '" class="' + (a.payFilter === f[0] ? 'on' : '') + '">' + f[1] + '</button>';
    }).join('');
    return '<div class="screen">' + adminHead('Оплаты курьеров') +
      '<p class="sub">Подтвердите оплату, и курьер получит одноразовый код на этот день.</p>' +
      '<div class="chips">' + filters + '</div>' +
      (cards || '<div class="empty">Нет записей</div>') + '</div>';
  };

  // --- админ: люди карточками ---
  vAPeople = function () {
    var cards = S.adm.people.map(function (u) {
      var courier = u.role === 'courier';
      var chips = (courier ? '<span class="chip">Курьер</span>' : '<span class="chip">Заказчик</span>') +
        (courier && u.is_working ? ' <span class="chip ok">на линии</span>' : '') +
        (u.is_blocked ? ' <span class="chip bad">заблокирован</span>' : '');
      var period = courier ? '<div class="muted">' + (u.free_until >= S.today ? 'бесплатно до ' + fmtDate(u.free_until) : 'платный') + '</div>' : '';
      var btns = '<button class="btn sm ghost" data-act="block" data-id="' + u.id + '" data-v="' + (u.is_blocked ? 0 : 1) + '">' + (u.is_blocked ? 'Разблокировать' : 'Заблокировать') + '</button>' +
        (courier ? '<button class="btn sm ghost" data-act="free7" data-id="' + u.id + '" data-d="' + (u.free_until || '') + '">+7 дней бесплатно</button><button class="btn sm ghost" data-act="freeEnd" data-id="' + u.id + '">Убрать бесплатные дни</button>' : '') +
        '<button class="btn sm ghost" data-act="makeAdmin" data-id="' + u.id + '" data-n="' + esc(u.full_name) + '">Сделать админом</button>';
      return '<div class="card"><div class="row wrap"><div class="strong">' + esc(u.full_name) + '</div><div>' + chips + '</div></div>' +
        '<div class="muted">' + esc(u.phone || '') + '</div>' + period +
        '<div class="row wrap" style="justify-content:flex-start">' + btns + '</div></div>';
    }).join('');
    return '<div class="screen">' + adminHead('Люди') + (cards || '<div class="empty">Пока никого</div>') + '</div>';
  };
})();
