/* Стоимость поездки и чаевые от заказчика, напоминание курьеру про чек. */
(function () {
  'use strict';
  function num(v) { return Number(v) || 0; }
  function priceLine(o) {
    var p = num(o.delivery_price), t = num(o.tip);
    return '<div class="row wrap" style="justify-content:flex-start;gap:8px">' +
      '<span class="chip">' + (p > 0 ? 'Поездка: ' + p + ' ₽' : 'Цена поездки не указана') + '</span>' +
      (t > 0 ? '<span class="chip ok">Чаевые: ' + t + ' ₽</span>' : '') + '</div>';
  }
  var RECEIPT = '<div class="info"><div><b>Обязательно берите чек от товара.</b> Отдайте чек заказчику вместе с заказом.</div></div>';

  // --- форма заказа: цена поездки и чаевые ---
  var origNew = vNewOrder;
  vNewOrder = function () {
    var fields =
      '<div class="field"><label for="o-p">Стоимость поездки, ₽</label><input id="o-p" type="number" inputmode="numeric" min="1" max="100000" step="1" placeholder="Например, 150" required></div>' +
      '<div class="field"><label for="o-tip">Чаевые курьеру, ₽ (необязательно)</label><input id="o-tip" type="number" inputmode="numeric" min="0" max="100000" step="1" placeholder="0"></div>' +
      '<p class="muted">Курьер увидит эти суммы и сам решит, принимать заказ или нет.</p>';
    return origNew().replace('<div class="info">', fields + '<div class="info">');
  };
  // смена категории перерисовывает форму: возвращаем введённые суммы
  var origCat = acts.cat;
  acts.cat = async function (d) {
    var p = $('#o-p') ? $('#o-p').value : '', t = $('#o-tip') ? $('#o-tip').value : '';
    await origCat(d);
    if ($('#o-p')) $('#o-p').value = p;
    if ($('#o-tip')) $('#o-tip').value = t;
  };
  // отправка заказа с суммами (раньше обычного обработчика)
  document.addEventListener('submit', async function (e) {
    var f = e.target;
    if (!f || f.id !== 'orderForm') return;
    e.preventDefault();
    e.stopImmediatePropagation();
    var btn = f.querySelector('button[type=submit]');
    if (btn) btn.disabled = true;
    try {
      var street = $('#o-a').value.trim(), land = $('#o-l').value.trim(), text = $('#o-t').value.trim();
      var price = parseInt($('#o-p').value, 10), tip = parseInt($('#o-tip').value, 10) || 0;
      if (!street || !text) return toast('Заполните адрес и что привезти');
      if (!(price >= 1)) return toast('Укажите стоимость поездки');
      if (tip < 0) return toast('Чаевые не могут быть меньше нуля');
      var sid = Number($('#o-s').value);
      var res = await sb.from('orders').insert({
        customer_id: S.profile.id, settlement_id: sid,
        address: street + (land ? ' (' + land + ')' : ''),
        details: S.cat + ': ' + text, delivery_price: price, tip: tip
      });
      if (res.error) throw res.error;
      village.set(sid);
      S.view = null; S.tab = 'home';
      await refresh(); render();
      toast('Заказ отправлен');
    } catch (err) {
      toast(errText(err));
    } finally {
      if (btn) btn.disabled = false;
    }
  }, true);

  // --- показ сумм ---
  var origCard = orderCard;
  orderCard = function (o, mode) {
    return origCard(o, mode).replace('<div class="card">', '<div class="card">' + priceLine(o));
  };
  var origWork = vWork;
  vWork = function () {
    var h = origWork();
    if (!S.profile.is_working) return h;
    var open = S.cOrders.filter(function (o) { return o.status === 'new'; });
    var i = -1;
    return h.replace(/<div class="card">/g, function (m) {
      i++;
      return open[i] ? m + priceLine(open[i]) : m;
    });
  };
  var origMine = vMine;
  vMine = function () {
    var h = origMine();
    var mine = S.cOrders.filter(function (o) { return o.status !== 'new'; });
    var i = -1;
    return h.replace(/<div class="card">/g, function (m) {
      i++;
      var o = mine[i];
      return o ? m + priceLine(o) + (o.status === 'accepted' ? RECEIPT : '') : m;
    });
  };

  // --- напоминание про чек при принятии заказа ---
  function closeRcpt() {
    var el = document.getElementById('rcptBg');
    if (el) el.remove();
  }
  var origAccept = acts.accept;
  acts.accept = async function (d) {
    var id = Number(d.id);
    var o = S.cOrders.filter(function (x) { return Number(x.id) === id; })[0] || {};
    closeRcpt();
    var el = document.createElement('div');
    el.className = 'modal';
    el.id = 'rcptBg';
    el.innerHTML = '<div class="box" role="dialog" aria-modal="true" aria-label="Напоминание про чек">' +
      '<h2 class="h2">Перед тем как принять</h2>' + priceLine(o) + RECEIPT +
      '<button class="btn" data-act="acceptOk" data-id="' + id + '">Понял, принять заказ</button>' +
      '<button class="btn ghost" data-act="acceptCancel">Отмена</button></div>';
    document.body.appendChild(el);
  };
  acts.acceptOk = async function (d) {
    closeRcpt();
    return origAccept(d);
  };
  acts.acceptCancel = async function () { closeRcpt(); };
})();
