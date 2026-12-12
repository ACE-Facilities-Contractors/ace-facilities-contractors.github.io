/* نظام إدارة ومتابعة عقود الصيانة — مركز التميز للتوحد · إدارة المرافق
 * إعداد وتطوير: م. مشاري المطيري
 *
 * ملاحظات للتعديل:
 * - كل الشاشات تُبنى بالدالة h() اللي تكتب النصوص كنص فقط (textContent)،
 *   فأي شي يكتبه المستخدم ما يتنفذ ككود (حماية من XSS). لا تستخدم innerHTML مع بيانات.
 * - الكود متوافق مع Safari القديم (iOS 14): بدون ?. أو ?? أو ميزات حديثة.
 */
(function () {
  'use strict';

  var CFG = window.APP_CONFIG || {};
  var ROLES = { SUP: 'مشرف', TEAM: 'فريق صيانة', REP: 'مندوب شركة', PROC: 'مشتريات', MGMT: 'إدارة' };
  var WO = {
    PENDING: 'بانتظار اعتماد المشرف', NEW: 'جديد', WAIT_C: 'بانتظار المقاول', PROG: 'قيد التنفيذ',
    PARTS: 'بانتظار قطع الغيار', VERIFY: 'بانتظار التحقق', CLOSED: 'مغلق', REJECTED: 'مرفوض'
  };
  var ESC = ['مرسل للمشتريات', 'تم الاستلام', 'تم التواصل مع الشركة', 'تم الإجراء', 'مغلق'];
  var CATS = [['تكييف', 'snow'], ['كهرباء', 'bolt'], ['سباكة', 'drop'], ['أبواب', 'door'], ['مصاعد', 'lift'], ['أخرى', 'more']];
  var MONTHS = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
  var DAYS = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];

  var S = { token: null, user: null, data: null, view: null, param: null, busy: 0 };
  var root = document.getElementById('root');

  /* ---------------- أدوات عامة ---------------- */
  var ICONS = {
    home: '<path d="M3 10.5 12 3l9 7.5V21H3z"/>',
    wo: '<path d="M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.6 2.6-2.4-.6-.6-2.4z"/>',
    cal: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18"/>',
    doc: '<path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M14 3v6h6M8 13h8M8 17h5"/>',
    co: '<path d="M3 21h18M5 21V7l7-4 7 4v14M9 9h1M14 9h1M9 13h1M14 13h1"/>',
    kpi: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
    esc: '<path d="M12 19V5M5 12l7-7 7 7"/>',
    bell: '<path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.7 21a2 2 0 0 1-3.4 0"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 4-6 8-6s8 2 8 6"/>',
    users: '<circle cx="9" cy="8" r="3.5"/><path d="M2 20c0-3.5 3-5.5 7-5.5s7 2 7 5.5M16 4.5a3.5 3.5 0 0 1 0 7M22 20c0-2.6-1.6-4.4-4-5.1"/>',
    chat: '<path d="M21 12a8 8 0 0 1-11.6 7.1L3 21l1.9-6.4A8 8 0 1 1 21 12z"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    cam: '<path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/>',
    info: '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4M12 8h.01"/>',
    snow: '<path d="M12 2v20M4.9 6l14.2 12M19.1 6 4.9 18M2 12h20"/>',
    bolt: '<path d="M13 2 3 14h9l-1 8 10-12h-9z"/>',
    drop: '<path d="M12 2.7s7 7.3 7 12.3a7 7 0 0 1-14 0c0-5 7-12.3 7-12.3z"/>',
    door: '<path d="M4 21V3h12v18M16 21h4M12 12h.01"/>',
    lift: '<rect x="5" y="3" width="14" height="18" rx="1"/><path d="M9 9l3-3 3 3M9 15l3 3 3-3"/>',
    more: '<circle cx="5" cy="12" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="19" cy="12" r="1.5"/>',
    out: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/>'
  };
  function icon(name, size) {
    var s = size || 22;
    var span = document.createElement('span');
    span.style.display = 'inline-flex';
    // ثوابت داخلية فقط — لا تحتوي أي بيانات من المستخدم
    span.innerHTML = '<svg aria-hidden="true" width="' + s + '" height="' + s + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' + (ICONS[name] || '') + '</svg>';
    return span;
  }

  /** إنشاء عنصر بشكل آمن: النصوص كنص فقط */
  function h(tag, attrs) {
    var el = document.createElement(tag);
    var a = attrs || {};
    Object.keys(a).forEach(function (k) {
      var v = a[k];
      if (v === null || v === undefined || v === false) return;
      if (k === 'class') el.className = v;
      else if (k === 'text') el.textContent = v;
      else if (k === 'style') el.style.cssText = v; // عبر CSSOM: متوافق مع سياسة الأمان (CSP)
      else if (k.indexOf('on') === 0 && typeof v === 'function') el.addEventListener(k.slice(2), v);
      else if (k === 'value') el.value = v;
      else if (k === 'checked' || k === 'disabled' || k === 'selected') el[k] = !!v;
      else el.setAttribute(k, v === true ? '' : String(v));
    });
    for (var i = 2; i < arguments.length; i++) add(el, arguments[i]);
    return el;
  }
  function add(el, c) {
    if (c === null || c === undefined || c === false) return;
    if (Array.isArray(c)) { c.forEach(function (x) { add(el, x); }); return; }
    if (typeof c === 'string' || typeof c === 'number') { el.appendChild(document.createTextNode(String(c))); return; }
    el.appendChild(c);
  }
  function clear(el) { while (el.firstChild) el.removeChild(el.firstChild); }
  function byId(list, id) { for (var i = 0; i < (list || []).length; i++) if (String(list[i].id) === String(id)) return list[i]; return null; }
  function chip(text, kind) { return h('span', { class: 'chip c-' + (kind || 'p'), text: text }); }

  /* ---------------- التواريخ (ميلادي بأرقام لاتينية) ---------------- */
  function toDate(v) {
    if (!v) return null;
    if (v instanceof Date) return v;
    var s = String(v);
    var m = s.match(/^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{2}):(\d{2}))?$/);
    if (m) return new Date(+m[1], +m[2] - 1, +m[3], +(m[4] || 0), +(m[5] || 0));
    var d = new Date(s);
    return isNaN(d.getTime()) ? null : d;
  }
  function fDate(v) { var d = toDate(v); return d ? d.getDate() + ' ' + MONTHS[d.getMonth()] + ' ' + d.getFullYear() : '—'; }
  function fDay(v) { var d = toDate(v); return d ? DAYS[d.getDay()] + ' ' + d.getDate() + ' ' + MONTHS[d.getMonth()] : '—'; }
  function fTime(v) {
    var d = toDate(v); if (!d) return '';
    var hh = d.getHours(), mm = ('0' + d.getMinutes()).slice(-2);
    return (hh % 12 || 12) + ':' + mm + (hh < 12 ? ' ص' : ' م');
  }
  function fDT(v) { return v ? fDate(v) + ' · ' + fTime(v) : '—'; }
  function ymd(d) { return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  function sameDay(a, b) { a = toDate(a); b = toDate(b); return a && b && ymd(a) === ymd(b); }
  function startDay(d) { var x = new Date(d); x.setHours(0, 0, 0, 0); return x; }

  /* ---------------- الاتصال بالخادم ---------------- */
  function api(action, data) {
    if (!CFG.API_URL) return Promise.reject(new Error('لم يُضبط رابط الخادم في config.js'));
    if (!navigator.onLine) return Promise.reject(new Error('لا يوجد اتصال بالإنترنت. بياناتك ما زالت في الشاشة، أعد المحاولة بعد رجوع الاتصال'));
    busy(1);
    return fetch(CFG.API_URL, {
      method: 'POST', redirect: 'follow',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ action: action, token: S.token, data: data || {} })
    }).then(function (r) { return r.json(); }).then(function (res) {
      busy(-1);
      if (!res.ok) {
        var msg = res.error || 'حدث خطأ';
        if (/سجّل الدخول|جلسة|تغيّر الرمز|غير مفعّل/.test(msg)) { logout(true); }
        throw new Error(msg);
      }
      return res.data;
    }, function (e) {
      busy(-1);
      if (e && e.message && /^(لم يُضبط|لا يوجد)/.test(e.message)) throw e;
      throw new Error('تعذر الاتصال بالخادم. بياناتك ما زالت في الشاشة، أعد المحاولة');
    });
  }
  var loadingEl = null;
  function busy(n) {
    S.busy = Math.max(0, S.busy + n);
    if (S.busy && !loadingEl) { loadingEl = h('div', { class: 'loading', role: 'status', 'aria-label': 'جاري التحميل' }, h('div', { class: 'spinner' })); document.body.appendChild(loadingEl); }
    if (!S.busy && loadingEl) { loadingEl.parentNode.removeChild(loadingEl); loadingEl = null; }
  }
  var toastTimer;
  function toast(msg, err) {
    var old = document.querySelector('.toast'); if (old) old.parentNode.removeChild(old);
    var t = h('div', { class: 'toast' + (err ? ' err' : ''), role: 'alert', text: msg });
    document.body.appendChild(t);
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { if (t.parentNode) t.parentNode.removeChild(t); }, err ? 6000 : 3200);
  }
  function fail(e) { toast((e && e.message) || 'حدث خطأ', true); }

  function save(k, v) { try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) {} }
  function load(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }

  /* ---------------- ضغط الصور ورفعها ---------------- */
  function compressImage(file) {
    return new Promise(function (resolve, reject) {
      var reader = new FileReader();
      reader.onerror = function () { reject(new Error('تعذر قراءة الصورة')); };
      reader.onload = function () {
        var img = new Image();
        img.onerror = function () { reject(new Error('الملف ليس صورة')); };
        img.onload = function () {
          var max = 1280, w = img.width, hh = img.height;
          if (w > max || hh > max) { var k = Math.min(max / w, max / hh); w = Math.round(w * k); hh = Math.round(hh * k); }
          var c = document.createElement('canvas'); c.width = w; c.height = hh;
          var ctx = c.getContext('2d'); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, w, hh); ctx.drawImage(img, 0, 0, w, hh);
          resolve(c.toDataURL('image/jpeg', 0.7));
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }
  /** زر صورة: يفتح الكاميرا، يضغط الصورة، يرفعها، ويرجع رقم الملف */
  function photoInput(label, store) {
    var preview = h('span');
    var input = h('input', { type: 'file', accept: 'image/*', capture: 'environment', 'aria-label': label });
    var btn = h('label', { class: 'photo-btn' }, icon('cam', 26), h('span', { text: label }), preview, input);
    input.addEventListener('change', function () {
      var f = input.files && input.files[0]; if (!f) return;
      compressImage(f).then(function (dataUrl) {
        clear(preview); preview.appendChild(h('img', { src: dataUrl, alt: label }));
        return api('uploadPhoto', { base64: dataUrl });
      }).then(function (r) { store.push(r.fileId); toast('تم رفع الصورة'); }).catch(function (e) { clear(preview); fail(e); });
    });
    return btn;
  }

  /* ---------------- النوافذ ---------------- */
  function sheet(title, body) {
    var bg;
    function close() { if (bg && bg.parentNode) bg.parentNode.removeChild(bg); document.body.style.overflow = ''; }
    bg = h('div', { class: 'sheet-bg', onclick: function (e) { if (e.target === bg) close(); } },
      h('div', { class: 'sheet', role: 'dialog', 'aria-modal': 'true', 'aria-label': title },
        h('div', { class: 'head' }, h('h2', { text: title }), h('button', { class: 'x', 'aria-label': 'إغلاق', text: '×', onclick: close })),
        body));
    document.body.appendChild(bg); document.body.style.overflow = 'hidden';
    return close;
  }
  function field(label, input) { return h('label', { class: 'f' }, label, input); }
  function select(options, value) {
    var s = h('select', { class: 'in' });
    options.forEach(function (o) { s.appendChild(h('option', { value: o[0], text: o[1], selected: String(o[0]) === String(value) })); });
    return s;
  }

  /* ---------------- البيانات المشتقة ---------------- */
  function D() { return S.data || {}; }
  function coName(id) { var c = byId(D().companies, id); return c ? c.name : '—'; }
  function bName(id) { var b = byId(D().buildings, id); return b ? b.name : (id || '—'); }
  function contract(id) { return byId(D().contracts, id); }
  function woKind(st) {
    if (st === WO.PENDING) return 'p'; if (st === WO.CLOSED) return 'ok'; if (st === WO.REJECTED) return 'grey';
    if (st === WO.VERIFY) return 'ok'; return 'warn';
  }
  function visitKind(st) { return st === 'متأخرة' ? 'bad' : (st === 'منفذة' || st === 'معتمدة') ? 'ok' : st === 'جارية' ? 'warn' : 'p'; }
  function contractKind(st) { return st === 'ساري' ? 'ok' : st === 'قريب الانتهاء' ? 'warn' : 'grey'; }
  function contractChipText(c) { return c.state === 'قريب الانتهاء' ? 'باقي ' + c.daysLeft + ' يوماً' : c.state; }
  function pendingApprovals() { return (D().workOrders || []).filter(function (w) { return w.status === WO.PENDING; }); }
  function visitsToApprove() { return (D().visits || []).filter(function (v) { return v.status === 'منفذة'; }); }

  /* ---------------- القوائم حسب الدور ---------------- */
  function navItems() {
    var r = S.user.role;
    if (r === ROLES.SUP) return [
      ['home', 'الرئيسية', 'home'], ['orders', 'أوامر العمل', 'wo'], ['visits', 'الزيارات', 'cal'], ['contracts', 'العقود', 'doc'],
      ['escalations', 'التصعيدات', 'esc', true], ['companies', 'الشركات', 'co', true], ['kpis', 'أداء الشركات', 'kpi', true],
      ['users', 'المستخدمون', 'users', true], ['alerts', 'التنبيهات', 'bell', true], ['more', 'المزيد', 'more', 'mobile'], ['account', 'حسابي', 'user', true]
    ];
    if (r === ROLES.REP) return [['visits', 'زياراتي', 'cal'], ['orders', 'البلاغات', 'wo'], ['inquiries', 'الاستفسارات', 'chat'], ['account', 'حسابي', 'user']];
    if (r === ROLES.TEAM) return [['report', 'بلاغ جديد', 'plus'], ['orders', 'بلاغاتي', 'wo'], ['account', 'حسابي', 'user']];
    if (r === ROLES.PROC) return [['escalations', 'التصعيدات', 'esc'], ['contracts', 'العقود', 'doc'], ['kpis', 'أداء الشركات', 'kpi'], ['account', 'حسابي', 'user']];
    return [['home', 'الرئيسية', 'home'], ['contracts', 'العقود', 'doc'], ['kpis', 'أداء الشركات', 'kpi'], ['account', 'حسابي', 'user']];
  }
  function badgeFor(view) {
    if (S.user.role === ROLES.SUP) {
      if (view === 'home') return pendingApprovals().length + visitsToApprove().length;
      if (view === 'alerts' || view === 'more') return (D().alerts || []).length;
    }
    if (S.user.role === ROLES.REP && view === 'inquiries') return (D().inquiries || []).filter(function (q) { return q.status === 'بانتظار الرد'; }).length;
    if (S.user.role === ROLES.PROC && view === 'escalations') return (D().escalations || []).filter(function (e) { return e.status === ESC[0]; }).length;
    return 0;
  }

  /* ---------------- الهيكل ---------------- */
  function go(view, param) { S.view = view; S.param = param || null; render(); window.scrollTo(0, 0); }

  function shell(title, sub, body, opts) {
    opts = opts || {};
    var items = navItems();
    var side = h('aside', { class: 'side' },
      logoMark(),
      h('div', { class: 'brand' }, h('b', { text: 'إدارة عقود الصيانة' }), h('span', { text: 'إدارة المرافق' })),
      h('nav', { 'aria-label': 'القائمة' }, items.filter(function (i) { return i[3] !== 'mobile'; }).map(function (i) {
        var b = badgeFor(i[0]);
        return h('button', { class: S.view === i[0] ? 'on' : '', onclick: function () { go(i[0]); } }, icon(i[2], 18), i[1], b ? h('span', { class: 'badge', text: String(b) }) : null);
      })),
      h('div', { class: 'me' }, h('b', { text: S.user.name }), S.user.role, h('div', { class: 'credit', text: 'إعداد وتطوير: م. مشاري المطيري' })));
    var mobileItems = items.filter(function (i) { return i[3] !== true; });
    var bnav = h('nav', { class: 'bnav', 'aria-label': 'القائمة' }, mobileItems.map(function (i) {
      var b = badgeFor(i[0]);
      var on = S.view === i[0] || (i[0] === 'more' && ['escalations', 'companies', 'kpis', 'users', 'alerts', 'account', 'about'].indexOf(S.view) !== -1);
      return h('button', { class: on ? 'on' : '', onclick: function () { go(i[0]); } }, icon(i[2]), i[1], b ? h('span', { class: 'badge', text: String(b) }) : null);
    }));
    var alertsCount = (D().alerts || []).length;
    var top = h('header', { class: 'topbar' + (opts.tall ? ' tall' : '') },
      h('div', { class: 'row', style: 'margin-bottom:12px' }, logoMark(),
        S.user.role === ROLES.SUP ? h('button', { class: 'icon-btn', 'aria-label': 'التنبيهات', onclick: function () { go('alerts'); } }, icon('bell'), alertsCount ? h('span', { class: 'dot' }) : null) : null),
      sub ? h('div', { class: 'sub', text: sub }) : null, h('h1', { text: title }), opts.headExtra || null);
    return h('div', { class: 'app' }, side, h('div', { class: 'main' }, top, h('main', { class: 'content' }, body)), bnav);
  }
  function logoMark() {
    var wrap = h('div', { class: 'logo-mark' });
    var img = h('img', { src: 'icons/logo.png', alt: 'مركز التميز للتوحد' });
    img.onerror = function () { clear(wrap); wrap.appendChild(h('span', { class: 'logo-text', text: 'مركز التميز للتوحد' })); };
    wrap.appendChild(img);
    return wrap;
  }

  function render() {
    clear(root);
    if (!CFG.API_URL) { root.appendChild(h('div', { class: 'fatal' }, h('h1', { text: 'الإعداد غير مكتمل' }), h('p', { class: 'muted', text: 'أضف رابط الخادم في ملف config.js (API_URL).' }))); return; }
    if (!S.token) { root.appendChild(loginView()); return; }
    if (S.mustChange) { root.appendChild(changePinView(true)); return; }
    var fn = VIEWS[S.view] || VIEWS[navItems()[0][0]];
    root.appendChild(fn());
  }

  function refresh(msg) {
    return api('bootstrap').then(function (d) { S.data = d; render(); if (msg) toast(msg); });
  }

  /* ---------------- الدخول ---------------- */
  function loginView() {
    var names = h('select', { class: 'in', id: 'loginName' }, h('option', { value: '', text: 'اختر اسمك' }));
    var pin = h('input', { class: 'in', type: 'password', inputmode: 'numeric', autocomplete: 'current-password', maxlength: '8', placeholder: '••••', id: 'loginPin' });
    var btn = h('button', { class: 'btn block', type: 'submit', text: 'دخول' });
    var form = h('form', { class: 'card stack', onsubmit: function (e) {
      e.preventDefault();
      if (!names.value || !pin.value) { toast('اختر اسمك واكتب الرمز', true); return; }
      api('login', { userId: names.value, pin: pin.value }).then(function (r) {
        S.token = r.token; S.user = r.user; S.mustChange = !!r.mustChangePin;
        save('mc_token', r.token); save('mc_user', JSON.stringify(r.user));
        if (S.mustChange) { render(); return; }
        return refresh().then(showWhatsNew);
      }).catch(fail);
    } }, field('الاسم', names), field('الرمز', pin), btn);
    api('loginNames').then(function (list) {
      list.forEach(function (u) { names.appendChild(h('option', { value: u.id, text: u.name })); });
      var last = load('mc_last_user'); if (last) names.value = last;
    }).catch(fail);
    names.addEventListener('change', function () { save('mc_last_user', names.value); });
    return h('div', { class: 'login' },
      h('div', { class: 'top' }, logoMark(), h('h1', { text: 'إدارة ومتابعة عقود الصيانة' }), h('p', { text: 'مركز التميز للتوحد · إدارة المرافق' })),
      h('div', { class: 'box' }, form, h('div', { class: 'credit', text: 'إعداد وتطوير: م. مشاري المطيري — إدارة المرافق' })));
  }

  function changePinView(forced) {
    var o = h('input', { class: 'in', type: 'password', inputmode: 'numeric', maxlength: '8' });
    var n1 = h('input', { class: 'in', type: 'password', inputmode: 'numeric', maxlength: '8' });
    var n2 = h('input', { class: 'in', type: 'password', inputmode: 'numeric', maxlength: '8' });
    var min = [ROLES.SUP, ROLES.PROC, ROLES.MGMT].indexOf(S.user.role) !== -1 ? 6 : 4;
    var form = h('form', { class: 'card stack', onsubmit: function (e) {
      e.preventDefault();
      if (n1.value !== n2.value) { toast('الرمز الجديد غير متطابق', true); return; }
      api('changePin', { oldPin: o.value, newPin: n1.value }).then(function (r) {
        S.token = r.token; save('mc_token', r.token); S.mustChange = false;
        return refresh('تم تغيير الرمز').then(forced ? showWhatsNew : null);
      }).catch(fail);
    } },
      forced ? h('div', { class: 'note', text: 'لحمايتك، غيّر الرمز المؤقت قبل استخدام النظام.' }) : null,
      field('الرمز الحالي', o), field('الرمز الجديد (' + min + ' إلى 8 أرقام)', n1), field('تأكيد الرمز الجديد', n2),
      h('p', { class: 'muted small', style: 'margin:0', text: 'تجنب الرموز السهلة مثل 1111 أو 1234 أو تاريخ ميلادك.' }),
      h('button', { class: 'btn block', type: 'submit', text: 'حفظ الرمز' }),
      forced ? h('button', { class: 'btn ghost block', type: 'button', text: 'خروج', onclick: function () { logout(); } }) : null);
    if (!forced) return form;
    return h('div', { class: 'login' }, h('div', { class: 'top' }, logoMark(), h('h1', { text: 'تغيير الرمز المؤقت' }), h('p', { text: S.user.name })), h('div', { class: 'box' }, form));
  }

  function logout(silent) {
    S.token = null; S.user = null; S.data = null; S.view = null; S.mustChange = false;
    save('mc_token', null); save('mc_user', null);
    render(); if (silent) toast('انتهت الجلسة، سجّل الدخول من جديد', true);
  }

  function showWhatsNew() {
    var v = CFG.VERSION || '';
    if (!v || load('mc_seen_version') === v) return;
    save('mc_seen_version', v);
    var close = sheet('وش الجديد · الإصدار ' + v, h('div', { class: 'stack' },
      h('div', { class: 'card stack-sm' }, (CFG.WHATS_NEW || []).map(function (t) { return h('div', { text: '• ' + t }); })),
      h('div', { class: 'credit', text: 'إعداد وتطوير: م. مشاري المطيري' }),
      h('button', { class: 'btn block', text: 'تمام', onclick: function () { close(); } })));
  }

  /* ---------------- شاشات المشرف والإدارة ---------------- */
  function itemRow(dot, title, sub, onclick) {
    return h(onclick ? 'button' : 'div', { class: 'item', onclick: onclick || null },
      h('span', { class: 'dotc dot-' + dot }), h('span', { class: 'grow' }, h('span', { class: 't', text: title }), h('span', { class: 's', text: sub })),
      onclick ? h('span', { class: 'chev', text: '‹' }) : null);
  }

  function homeView() {
    var d = D(), now = new Date();
    var todayVisits = (d.visits || []).filter(function (v) { return sameDay(v.plannedDate, now) && v.status !== 'ملغاة'; });
    var weekEnd = new Date(now.getTime() + 7 * 864e5);
    var weekVisits = (d.visits || []).filter(function (v) { var x = toDate(v.plannedDate); return x && x >= startDay(now) && x <= weekEnd; });
    var near = (d.contracts || []).filter(function (c) { return c.state === 'قريب الانتهاء'; });
    var k = d.kpis || {};
    var isSup = S.user.role === ROLES.SUP;
    var pend = pendingApprovals(), toApprove = visitsToApprove();
    var tasks = pend.length + toApprove.length + todayVisits.length;
    var done = todayVisits.filter(function (v) { return v.status === 'منفذة' || v.status === 'معتمدة'; }).length;

    var attention = [];
    pend.forEach(function (w) { attention.push(itemRow(w.priority === 'عاجل' ? 'bad' : 'p', w.title + (w.buildingId ? ' · ' + bName(w.buildingId) : ''), 'بلاغ من فريق الصيانة · ' + w.priority + ' · بانتظار اعتمادك', function () { woSheet(w); })); });
    toApprove.forEach(function (v) { attention.push(itemRow('ok', 'زيارة منفذة · ' + coName(v.companyId), fDay(v.plannedDate) + ' · بانتظار اعتمادك', function () { visitSheet(v); })); });
    (d.alerts || []).slice(0, 5).forEach(function (a) { attention.push(itemRow(a.level === 'عالي' ? 'warn' : 'p', a.text, fDT(a.createdAt), function () { go('alerts'); })); });

    var body = h('div', { class: 'stack' },
      h('section', { class: 'card hero stack-sm' },
        h('span', { class: 'muted', text: 'مهام اليوم' }),
        h('div', null, h('span', { class: 'big', text: String(tasks) }), h('span', { class: 'muted', style: 'margin-right:8px', text: 'بانتظار الاعتماد: ' + pend.length + ' · زيارات اليوم: ' + todayVisits.length })),
        h('div', { class: 'bar' }, h('i', { style: 'width:' + (todayVisits.length ? Math.round(done * 100 / todayVisits.length) : 0) + '%' })),
        h('span', { class: 'muted small', text: 'زيارات اليوم المنفذة: ' + done + ' من ' + todayVisits.length })),
      h('div', { class: 'kpis' },
        kpiCard(k.openOrders || 0, 'أوامر عمل مفتوحة', function () { go('orders'); }),
        kpiCard(k.lateOrders || 0, 'تجاوزت مهلة الاستجابة', function () { go('orders'); }, (k.lateOrders ? 'color:#B42318' : '')),
        kpiCard(weekVisits.length, 'زيارات الأسبوع', function () { go('visits'); }),
        kpiCard(near.length, 'عقود قريبة الانتهاء', function () { go('contracts'); }, near.length ? 'color:#9A4A00' : '')),
      isSup ? h('h2', { style: 'font-size:17px;font-weight:800', text: 'تحتاج انتباهك' }) : null,
      isSup ? (attention.length ? h('div', { class: 'stack-sm' }, attention) : h('div', { class: 'card empty', text: 'ما فيه شي يحتاج انتباهك الحين 👌' })) : null,
      h('h2', { style: 'font-size:17px;font-weight:800', text: 'زيارات اليوم' }),
      todayVisits.length ? h('div', { class: 'stack-sm' }, todayVisits.map(function (v) {
        return h('button', { class: 'item', onclick: function () { visitSheet(v); } }, chip(contractTitle(v.contractId), 'p'), h('span', { class: 'grow', style: 'margin-right:10px' }, h('span', { class: 't', text: coName(v.companyId) })), chip(v.status, visitKind(v.status)));
      })) : h('div', { class: 'card empty', text: 'لا توجد زيارات مجدولة اليوم' }),
      contractsTable(d.contracts || []));
    var fab = isSup ? h('button', { class: 'btn', 'aria-label': 'أمر عمل جديد', style: 'position:fixed;left:18px;bottom:calc(84px + env(safe-area-inset-bottom,0px));width:56px;height:56px;border-radius:50%;padding:0;z-index:15;box-shadow:0 6px 16px rgba(81,72,214,.35)', onclick: newWoSheet }, icon('plus', 26)) : null;
    var now2 = new Date();
    return shell((now2.getHours() < 12 ? 'صباح الخير، ' : 'مساء الخير، ') + firstName(), fDay(now2), [body, fab], { tall: true });
  }
  function firstName() { return String(S.user.name || '').split(' ')[0]; }
  function contractTitle(id) { var c = contract(id); return c ? c.title : 'زيارة'; }
  function kpiCard(n, label, onclick, style) {
    return h('button', { class: 'card kpi', style: 'border:0;text-align:right', onclick: onclick }, h('b', { style: style || '', text: String(n) }), h('span', { text: label }));
  }
  function contractsTable(list) {
    return h('section', { class: 'card', style: 'padding:16px 0 6px' },
      h('div', { class: 'row', style: 'padding:0 16px 8px' }, h('h2', { text: 'العقود' }), h('button', { class: 'btn ghost', style: 'min-height:40px', text: 'عرض الكل', onclick: function () { go('contracts'); } })),
      h('div', { class: 'tbl-wrap' }, h('table', { class: 'tbl' },
        h('thead', null, h('tr', null, ['العقد', 'الشركة', 'رقم العقد', 'الزيارات', 'النهاية', 'الحالة'].map(function (t) { return h('th', { text: t }); }))),
        h('tbody', null, list.map(function (c) {
          return h('tr', { class: 'click', onclick: function () { go('contracts', c.id); } },
            h('td', { class: 'strong', text: c.title }), h('td', { text: coName(c.companyId) }), h('td', { class: 'muted', text: c.number || '—' }),
            h('td', { text: c.frequency || '—' }), h('td', { text: fDate(c.end) }), h('td', null, chip(contractChipText(c), contractKind(c.state))));
        })))));
  }

  /* ---------------- أوامر العمل ---------------- */
  function ordersView() {
    var r = S.user.role, list = (D().workOrders || []).slice().reverse();
    var filter = S.param || 'open';
    var tabs = [['open', 'المفتوحة'], ['urgent', 'العاجلة'], ['late', 'المتأخرة'], ['closed', 'المغلقة']];
    var f = list.filter(function (w) {
      if (filter === 'closed') return w.status === WO.CLOSED || w.status === WO.REJECTED;
      if (w.status === WO.CLOSED || w.status === WO.REJECTED) return false;
      if (filter === 'urgent') return w.priority === 'عاجل';
      if (filter === 'late') return w.overdue;
      return true;
    });
    var tabBar = h('div', { class: 'tabs', role: 'tablist' }, tabs.map(function (t) { return h('button', { class: filter === t[0] ? 'on' : '', onclick: function () { go('orders', t[0]); } }, t[1]); }));
    var content;
    if (r === ROLES.SUP && filter !== 'closed') {
      var cols = [['بانتظار الاعتماد', [WO.PENDING, WO.NEW]], ['بانتظار المقاول', [WO.WAIT_C]], ['قيد التنفيذ', [WO.PROG, WO.PARTS]], ['بانتظار التحقق', [WO.VERIFY]]];
      content = h('div', { class: 'board' }, cols.map(function (c) {
        var items = f.filter(function (w) { return c[1].indexOf(w.status) !== -1; });
        return h('div', { class: 'col' }, h('div', { class: 'row' }, h('b', { text: c[0] }), h('span', { class: 'cnt', text: String(items.length) })),
          items.length ? items.map(woCard) : h('div', { class: 'muted small', style: 'padding:6px 4px', text: 'لا يوجد' }));
      }));
    } else {
      content = f.length ? h('div', { class: 'stack-sm' }, f.map(woCard)) : h('div', { class: 'card empty', text: 'لا توجد أوامر عمل هنا' });
    }
    var actions = r === ROLES.SUP ? h('div', { class: 'btns' }, h('button', { class: 'btn', text: 'أمر عمل جديد', onclick: newWoSheet })) :
      r === ROLES.TEAM ? h('div', { class: 'btns' }, h('button', { class: 'btn', text: 'بلاغ جديد', onclick: function () { go('report'); } })) : null;
    var title = r === ROLES.TEAM ? 'بلاغاتي' : r === ROLES.REP ? 'بلاغات شركتك' : 'أوامر العمل';
    return shell(title, 'من البلاغ حتى التحقق من الإنجاز', h('div', { class: 'stack' }, actions, tabBar, content));
  }
  function woCard(w) {
    return h('button', { class: 'wo', onclick: function () { woSheet(w); } },
      h('div', { class: 'row' }, h('span', { class: 't', text: w.title }), chip(w.priority || 'عادي', w.priority === 'عاجل' ? 'bad' : 'grey')),
      h('span', { class: 'muted small', text: (w.companyId ? coName(w.companyId) + ' · ' : '') + bName(w.buildingId) + (w.location ? ' · ' + w.location : '') }),
      h('div', null, chip(w.overdue ? 'تجاوز مهلة الاستجابة' : w.status, w.overdue ? 'bad' : woKind(w.status)),
        w.responseDue && !w.respondedAt && !w.overdue && w.status !== WO.CLOSED ? h('span', { class: 'muted small', style: 'margin-right:6px', text: 'الاستجابة قبل ' + fDT(w.responseDue) }) : null));
  }

  function woSheet(w) {
    var r = S.user.role, body = h('div', { class: 'stack' });
    body.appendChild(h('div', { class: 'card stack-sm' },
      h('div', { class: 'row' }, chip(w.status, woKind(w.status)), chip(w.priority || 'عادي', w.priority === 'عاجل' ? 'bad' : 'grey')),
      w.details ? h('div', { text: w.details }) : null,
      h('div', { class: 'muted small', text: 'المبنى: ' + bName(w.buildingId) + (w.location ? ' · ' + w.location : '') }),
      w.category ? h('div', { class: 'muted small', text: 'نوع العطل: ' + w.category }) : null,
      w.companyId ? h('div', { class: 'muted small', text: 'الشركة: ' + coName(w.companyId) + (w.contractId && contract(w.contractId) ? ' · ' + contract(w.contractId).title : '') }) : null,
      h('div', { class: 'muted small', text: 'وقت البلاغ: ' + fDT(w.createdAt) }),
      w.responseDue ? h('div', { class: 'muted small', text: 'مهلة الاستجابة: ' + fDT(w.responseDue) + (w.respondedAt ? ' · استجابت ' + fDT(w.respondedAt) : '') }) : null,
      w.completedAt ? h('div', { class: 'muted small', text: 'الإنجاز: ' + fDT(w.completedAt) }) : null,
      w.photos && w.photos.length ? h('div', { class: 'muted small', text: 'الصور المرفقة: ' + w.photos.length }) : null,
      w.notes ? h('div', { class: 'note', text: w.notes }) : null));
    var close;
    if (r === ROLES.SUP) {
      if (w.status === WO.PENDING) {
        var co = select([['', 'اختر الشركة المسؤولة']].concat((D().companies || []).map(function (c) { return [c.id, c.name + ' — ' + c.specialty]; })), w.companyId);
        var pr = select([['عاجل', 'عاجل · 4 ساعات'], ['عادي', 'عادي · 48 ساعة']], w.priority);
        var reason = h('input', { class: 'in', placeholder: 'سبب الرفض (اختياري)' });
        body.appendChild(h('div', { class: 'card stack' }, field('الشركة', co), field('الأولوية', pr),
          h('button', { class: 'btn block', text: 'اعتماد وتحويل للشركة', onclick: function () {
            if (!co.value) { toast('اختر الشركة', true); return; }
            api('woApprove', { id: w.id, companyId: co.value, priority: pr.value }).then(function () { close(); return refresh('تم الاعتماد والتحويل'); }).catch(fail);
          } }), field('رفض البلاغ', reason),
          h('button', { class: 'btn ghost block', text: 'رفض', onclick: function () { api('woReject', { id: w.id, reason: reason.value }).then(function () { close(); return refresh('تم الرفض'); }).catch(fail); } })));
      } else if (w.status !== WO.CLOSED && w.status !== WO.REJECTED) {
        var acts = h('div', { class: 'btns' });
        if (w.status === WO.VERIFY) acts.appendChild(h('button', { class: 'btn', text: 'تحقق واعتمد الإغلاق', onclick: function () { api('woVerifyClose', { id: w.id }).then(function () { close(); return refresh('تم الإغلاق'); }).catch(fail); } }));
        if (w.companyId) {
          acts.appendChild(h('button', { class: 'btn ghost', text: 'استفسار للشركة', onclick: function () { close(); inquirySheet('أمر عمل', w.id); } }));
          acts.appendChild(h('button', { class: 'btn ghost', text: 'تصعيد للمشتريات', onclick: function () { close(); escalateSheet('أمر عمل', w.id); } }));
        }
        body.appendChild(acts);
        body.appendChild(statusUpdater(w, [WO.NEW, WO.WAIT_C, WO.PROG, WO.PARTS, WO.VERIFY], function () { close(); }));
      }
    } else if (r === ROLES.REP && [WO.WAIT_C, WO.PROG, WO.PARTS, WO.NEW].indexOf(w.status) !== -1) {
      body.appendChild(statusUpdater(w, [WO.PROG, WO.PARTS, WO.VERIFY], function () { close(); }, true));
    }
    close = sheet(w.title, body);
  }
  function statusUpdater(w, statuses, done, withPhoto) {
    var labels = {}; labels[WO.VERIFY] = withPhoto ? 'أنهيت العمل (بانتظار التحقق)' : WO.VERIFY;
    var st = select(statuses.map(function (s) { return [s, labels[s] || s]; }), statuses.indexOf(w.status) !== -1 ? w.status : statuses[0]);
    var note = h('textarea', { class: 'in', placeholder: 'ملاحظة (اختياري)' });
    var photos = [];
    return h('div', { class: 'card stack' }, h('h2', { text: 'تحديث الحالة' }), field('الحالة', st), field('ملاحظة', note),
      withPhoto ? photoInput('صورة العمل', photos) : null,
      h('button', { class: 'btn block', text: 'حفظ', onclick: function () {
        api('woUpdate', { id: w.id, status: st.value, note: note.value, photos: photos }).then(function () { done(); return refresh('تم التحديث'); }).catch(fail);
      } }));
  }
  function newWoSheet() {
    var title = h('input', { class: 'in', placeholder: 'مثال: تسريب مكيف' });
    var details = h('textarea', { class: 'in', placeholder: 'تفاصيل العطل' });
    var b = select([['', 'اختر المبنى']].concat((D().buildings || []).map(function (x) { return [x.id, x.name]; })));
    var loc = h('input', { class: 'in', placeholder: 'الغرفة أو الموقع' });
    var co = select([['', 'بدون (داخلي)']].concat((D().companies || []).map(function (c) { return [c.id, c.name + ' — ' + c.specialty]; })));
    var pr = select([['عادي', 'عادي · 48 ساعة'], ['عاجل', 'عاجل · 4 ساعات']]);
    var type = select([['تصحيحية', 'تصحيحية'], ['وقائية', 'وقائية'], ['طارئة', 'طارئة']]);
    var photos = [];
    var close = sheet('أمر عمل جديد', h('div', { class: 'stack' }, field('العنوان', title), field('التفاصيل', details), field('المبنى', b), field('الموقع', loc),
      field('الشركة المسؤولة', co), field('الأولوية', pr), field('التصنيف', type), photoInput('صورة (اختياري)', photos),
      h('button', { class: 'btn block', text: 'حفظ', onclick: function () {
        if (!title.value) { toast('اكتب العنوان', true); return; }
        api('woCreate', { title: title.value, details: details.value, buildingId: b.value, location: loc.value, companyId: co.value, priority: pr.value, type: type.value, photos: photos })
          .then(function () { close(); return refresh('تم إنشاء أمر العمل'); }).catch(fail);
      } })));
  }

  /* ---------------- بلاغ فريق الصيانة ---------------- */
  function reportView() {
    var st = { cat: '', pri: 'عادي' };
    var tiles = h('div', { class: 'tiles' });
    function drawTiles() {
      clear(tiles);
      CATS.forEach(function (c) {
        tiles.appendChild(h('button', { type: 'button', class: 'tile' + (st.cat === c[0] ? ' on' : ''), 'aria-pressed': st.cat === c[0] ? 'true' : 'false', onclick: function () { st.cat = c[0]; drawTiles(); } }, icon(c[1], 24), c[0]));
      });
    }
    drawTiles();
    var pri = h('div', { class: 'pri' });
    function drawPri() {
      clear(pri);
      pri.appendChild(h('button', { type: 'button', class: st.pri === 'عاجل' ? 'on-bad' : '', 'aria-pressed': st.pri === 'عاجل' ? 'true' : 'false', onclick: function () { st.pri = 'عاجل'; drawPri(); } }, h('b', { text: 'عاجل' }), h('span', { text: 'استجابة خلال 4 ساعات' })));
      pri.appendChild(h('button', { type: 'button', class: st.pri === 'عادي' ? 'on-p' : '', 'aria-pressed': st.pri === 'عادي' ? 'true' : 'false', onclick: function () { st.pri = 'عادي'; drawPri(); } }, h('b', { text: 'عادي' }), h('span', { text: 'استجابة خلال 48 ساعة' })));
    }
    drawPri();
    var b = select([['', 'اختر المبنى']].concat((D().buildings || []).map(function (x) { return [x.id, x.name]; })));
    var loc = h('input', { class: 'in', placeholder: 'مثال: غرفة الجلسات 12' });
    var details = h('textarea', { class: 'in', placeholder: 'وصف مختصر للعطل' });
    var photos = [];
    var form = h('div', { class: 'stack' },
      h('fieldset', { style: 'border:0;margin:0;padding:0' }, h('legend', { class: 'strong', style: 'font-size:14px;margin-bottom:8px', text: 'نوع العطل' }), tiles),
      field('المبنى', b), field('الموقع داخل المبنى', loc),
      h('fieldset', { style: 'border:0;margin:0;padding:0' }, h('legend', { class: 'strong', style: 'font-size:14px;margin-bottom:8px', text: 'الأولوية' }), pri),
      field('الوصف', details), photoInput('إرفاق صورة العطل', photos),
      h('button', { class: 'btn block', text: 'إرسال للمشرف', onclick: function () {
        if (!st.cat) { toast('اختر نوع العطل', true); return; }
        if (!b.value) { toast('اختر المبنى', true); return; }
        api('woCreate', { category: st.cat, title: st.cat + ' · ' + (loc.value || bName(b.value)), buildingId: b.value, location: loc.value, priority: st.pri, details: details.value, photos: photos })
          .then(function () { return refresh('تم إرسال البلاغ للمشرف'); }).then(function () { go('orders'); }).catch(fail);
      } }),
      h('p', { class: 'muted small', style: 'text-align:center;margin:0', text: 'يعتمده المشرف، ثم يتحول تلقائياً للشركة المتعاقدة' }));
    return shell('بلاغ عطل جديد', 'فريق الصيانة الداخلي', form);
  }

  /* ---------------- الزيارات ---------------- */
  function visitsView() {
    var r = S.user.role, all = (D().visits || []).slice();
    all.sort(function (a, b) { return toDate(a.plannedDate) - toDate(b.plannedDate); });
    var now = startDay(new Date());
    var filter = S.param || (r === ROLES.REP ? 'today' : 'week');
    var tabs = r === ROLES.REP ? [['today', 'اليوم'], ['upcoming', 'القادمة'], ['late', 'المتأخرة'], ['done', 'المنفذة']] :
      [['week', 'هذا الأسبوع'], ['approve', 'بانتظار الاعتماد'], ['late', 'المتأخرة'], ['upcoming', 'كل القادمة'], ['done', 'المعتمدة']];
    var weekEnd = new Date(now.getTime() + 7 * 864e5);
    var list = all.filter(function (v) {
      var d = toDate(v.plannedDate);
      if (filter === 'today') return sameDay(d, now) || v.status === 'جارية';
      if (filter === 'week') return d >= now && d <= weekEnd;
      if (filter === 'approve') return v.status === 'منفذة';
      if (filter === 'late') return v.status === 'متأخرة';
      if (filter === 'done') return v.status === 'منفذة' || v.status === 'معتمدة';
      return d >= now && v.status === 'مجدولة';
    });
    if (filter === 'done') list.reverse();
    var tabBar = h('div', { class: 'tabs' }, tabs.map(function (t) { return h('button', { class: filter === t[0] ? 'on' : '', onclick: function () { go('visits', t[0]); } }, t[1]); }));
    var cards = list.length ? h('div', { class: 'stack-sm' }, list.slice(0, 60).map(visitCard)) : h('div', { class: 'card empty', text: 'لا توجد زيارات هنا' });
    if (r === ROLES.REP) {
      var co = (D().companies || [])[0];
      var todayN = all.filter(function (v) { return sameDay(v.plannedDate, now); }).length;
      var doneN = all.filter(function (v) { return sameDay(v.plannedDate, now) && (v.status === 'منفذة' || v.status === 'معتمدة'); }).length;
      var extra = h('div', { class: 'wrap', style: 'margin-top:10px' },
        h('span', { class: 'chip', style: 'background:#fff;color:#5148D6;font-size:13px;padding:5px 12px', text: todayN + ' زيارات اليوم' }),
        h('span', { class: 'chip', style: 'background:rgba(255,255,255,.16);color:#fff;font-size:13px;padding:5px 12px', text: doneN + ' منفذة' }));
      return shell('زياراتي', co ? co.name : '', h('div', { class: 'stack' }, tabBar, cards), { headExtra: extra });
    }
    return shell('الزيارات الدورية', 'تتولد تلقائياً من مدة كل عقد', h('div', { class: 'stack' }, tabBar, cards));
  }
  function visitCard(v) {
    var c = contract(v.contractId);
    var btn = null;
    if (S.user.role === ROLES.REP && (v.status === 'مجدولة' || v.status === 'متأخرة' || v.status === 'جارية')) {
      btn = h('button', { class: v.status === 'جارية' ? 'btn block' : 'btn ghost block', text: v.status === 'جارية' ? 'متابعة الزيارة' : 'بدء الزيارة', onclick: function (e) { e.stopPropagation(); visitForm(v); } });
    }
    return h('div', { class: 'card stack-sm click', onclick: function () { if (S.user.role === ROLES.REP) visitForm(v); else visitSheet(v); } },
      h('div', { class: 'row' }, h('div', null, h('div', { class: 'strong', text: c ? c.title : 'زيارة' }), h('div', { class: 'muted small', text: (S.user.role === ROLES.REP ? '' : coName(v.companyId) + ' · ') + fDay(v.plannedDate) + (v.buildingId ? ' · ' + bName(v.buildingId) : '') })), chip(v.status, visitKind(v.status))),
      btn);
  }
  function visitSheet(v) {
    var c = contract(v.contractId);
    var body = h('div', { class: 'stack' }, h('div', { class: 'card stack-sm' },
      h('div', { class: 'row' }, h('b', { text: coName(v.companyId) }), chip(v.status, visitKind(v.status))),
      h('div', { class: 'muted small', text: 'الموعد: ' + fDay(v.plannedDate) + (c ? ' · ' + c.frequency : '') }),
      v.checkIn ? h('div', { class: 'muted small', text: 'الدخول: ' + fDT(v.checkIn) + (v.checkOut ? ' · الخروج: ' + fTime(v.checkOut) : '') }) : null,
      v.works ? h('div', { class: 'note', text: 'الأعمال المنفذة: ' + v.works }) : null,
      v.photosAfter ? h('div', { class: 'muted small', text: 'صور بعد العمل: ' + String(v.photosAfter).split(',').filter(String).length + ' (في مجلد الصور على Drive)' }) : null,
      v.notes ? h('div', { class: 'note', text: v.notes }) : null));
    var close;
    if (S.user.role === ROLES.SUP) {
      var acts = h('div', { class: 'btns' });
      if (v.status === 'منفذة') {
        var note = h('input', { class: 'in', placeholder: 'ملاحظة (اختياري)' });
        body.appendChild(field('ملاحظة', note));
        acts.appendChild(h('button', { class: 'btn', text: 'اعتماد الزيارة', onclick: function () { api('visitApprove', { id: v.id, note: note.value }).then(function () { close(); return refresh('تم اعتماد الزيارة'); }).catch(fail); } }));
        acts.appendChild(h('button', { class: 'btn ghost', text: 'إرجاع للشركة', onclick: function () { api('visitApprove', { id: v.id, reject: true, note: note.value || 'أُرجعت للاستكمال' }).then(function () { close(); return refresh('تم الإرجاع'); }).catch(fail); } }));
      }
      if (v.status === 'متأخرة' || v.status === 'مجدولة' || v.status === 'جارية') {
        acts.appendChild(h('button', { class: 'btn ghost', text: 'استفسار للشركة', onclick: function () { close(); inquirySheet('زيارة', v.id); } }));
        acts.appendChild(h('button', { class: 'btn ghost', text: 'تصعيد للمشتريات', onclick: function () { close(); escalateSheet('زيارة', v.id); } }));
      }
      body.appendChild(acts);
    }
    if (S.user.role === ROLES.TEAM) body.appendChild(h('button', { class: 'btn block', text: 'تأكيد حضور الشركة', onclick: function () { api('visitConfirmByTeam', { id: v.id }).then(function () { close(); return refresh('تم التأكيد'); }).catch(fail); } }));
    close = sheet(c ? c.title : 'زيارة', body);
  }

  /** تسجيل الزيارة (مندوب الشركة) — صفحة وحدة */
  function visitForm(v) {
    var c = contract(v.contractId);
    var before = [], after = [];
    var bSel = select([['', 'اختر المبنى']].concat((D().buildings || []).map(function (x) { return [x.id, x.name]; })), v.buildingId);
    var works = h('textarea', { class: 'in', placeholder: 'اكتب الأعمال اللي نفذتها' });
    var notes = h('textarea', { class: 'in', style: 'min-height:70px', placeholder: 'ملاحظات أو قطع مطلوبة (اختياري)' });
    var body = h('div', { class: 'stack' });
    var close;
    if (!v.checkIn) {
      body.appendChild(h('div', { class: 'card stack-sm' }, h('b', { text: c ? c.title : 'زيارة' }), h('span', { class: 'muted small', text: fDay(v.plannedDate) })));
      body.appendChild(field('المبنى / الموقع', bSel));
      body.appendChild(h('button', { class: 'btn block', text: 'تسجيل الدخول وبدء الزيارة', onclick: function () {
        api('visitCheckIn', { id: v.id, buildingId: bSel.value }).then(function () { close(); return refresh('تم تسجيل الدخول'); }).then(function () {
          var nv = byId(D().visits, v.id); if (nv) visitForm(nv);
        }).catch(fail);
      } }));
    } else {
      var mins = Math.max(0, Math.round((new Date() - toDate(v.checkIn)) / 60000));
      body.appendChild(h('div', { class: 'okbox row' }, h('div', null, h('span', { class: 'small', text: 'تم تسجيل الدخول' }), h('b', { text: fTime(v.checkIn) })), h('span', { class: 'small', text: 'المدة ' + Math.floor(mins / 60) + ':' + ('0' + (mins % 60)).slice(-2) })));
      body.appendChild(field('الأعمال المنفذة', works));
      body.appendChild(h('div', { class: 'stack-sm' }, h('b', { class: 'small', text: 'الصور' }), h('div', { class: 'photos2' }, photoInput('قبل العمل', before), photoInput('بعد العمل', after)), h('span', { class: 'muted small', text: 'تُضغط الصور تلقائياً قبل الرفع' })));
      body.appendChild(field('ملاحظات', notes));
      body.appendChild(h('button', { class: 'btn block', text: 'تسجيل الخروج وإرسال الزيارة', onclick: function () {
        if (!works.value) { toast('اكتب الأعمال المنفذة', true); return; }
        if (!after.length) { toast('أرفق صورة بعد العمل', true); return; }
        api('visitCheckOut', { id: v.id, works: works.value, notes: notes.value, photosBefore: before, photosAfter: after }).then(function () { close(); return refresh('تم إرسال الزيارة للمشرف'); }).catch(fail);
      } }));
    }
    close = sheet(c ? c.title : 'تسجيل الزيارة', body);
  }

  /* ---------------- الاستفسارات والتصعيد ---------------- */
  function inquirySheet(refType, refId) {
    var q = h('textarea', { class: 'in', value: 'نأمل توضيح سبب التأخير وتحديد موعد التنفيذ الجديد.' });
    var close = sheet('استفسار للشركة', h('div', { class: 'stack' }, field('نص الاستفسار', q),
      h('p', { class: 'muted small', style: 'margin:0', text: 'مهلة الرد ' + ((D().settings || {}).inquiryHours || 48) + ' ساعة، وبعدها ينبّهك النظام للتصعيد.' }),
      h('button', { class: 'btn block', text: 'إرسال', onclick: function () { api('inquiryCreate', { refType: refType, refId: refId, question: q.value }).then(function () { close(); return refresh('تم إرسال الاستفسار'); }).catch(fail); } })));
  }
  function escalateSheet(refType, refId) {
    var reason = h('textarea', { class: 'in', placeholder: 'مثال: تأخر الزيارة وعدم الرد على الاستفسار' });
    var close = sheet('تصعيد للمشتريات', h('div', { class: 'stack' }, field('سبب التصعيد', reason),
      h('button', { class: 'btn danger block', text: 'تصعيد وتجهيز الإيميل', onclick: function () {
        if (!reason.value) { toast('اكتب سبب التصعيد', true); return; }
        api('escalationCreate', { refType: refType, refId: refId, reason: reason.value }).then(function (r) { close(); emailSheet(r.email); return refresh(); }).catch(fail);
      } })));
  }
  function emailSheet(email) {
    var txt = 'الموضوع: ' + email.subject + '\n\n' + email.body;
    var ta = h('textarea', { class: 'in', style: 'min-height:260px', readonly: 'readonly', value: txt });
    var close = sheet('إيميل التصعيد جاهز', h('div', { class: 'stack' },
      h('p', { class: 'muted', style: 'margin:0', text: 'انسخ النص وأرسله للمشتريات من إيميلك، أو انسخ مختصره لقروب المشتريات.' }), ta,
      h('div', { class: 'btns' },
        h('button', { class: 'btn', text: 'نسخ النص', onclick: function () { copyText(txt); } }),
        h('a', { class: 'btn ghost', href: 'mailto:?subject=' + encodeURIComponent(email.subject) + '&body=' + encodeURIComponent(email.body), text: 'فتح في الإيميل' })),
      h('button', { class: 'btn ghost block', text: 'تم', onclick: function () { close(); } })));
  }
  function copyText(t) {
    function fallback() { var ta = h('textarea', { value: t, style: 'position:fixed;top:-1000px' }); document.body.appendChild(ta); ta.select(); try { document.execCommand('copy'); toast('تم النسخ'); } catch (e) { toast('انسخ النص يدوياً', true); } document.body.removeChild(ta); }
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(function () { toast('تم النسخ'); }, fallback); else fallback();
  }

  function escalationsView() {
    var list = (D().escalations || []).slice().reverse();
    var isProc = S.user.role === ROLES.PROC;
    var cards = list.length ? h('div', { class: 'stack-sm' }, list.map(function (e) {
      return h('div', { class: 'card stack-sm' },
        h('div', { class: 'row' }, h('b', { text: coName(e.companyId) }), chip(e.status, e.status === 'مغلق' ? 'ok' : e.status === ESC[0] ? 'bad' : 'warn')),
        h('div', { class: 'muted small', text: e.refType + ' ' + e.refId + ' · ' + fDT(e.createdAt) }),
        h('div', { text: e.reason }),
        e.procurementNote ? h('div', { class: 'note', text: 'المشتريات: ' + e.procurementNote }) : null,
        (isProc || S.user.role === ROLES.SUP) && e.status !== 'مغلق' ? h('button', { class: 'btn ghost', text: 'تحديث الحالة', onclick: function () { escUpdateSheet(e); } }) : null);
    })) : h('div', { class: 'card empty', text: 'لا توجد تصعيدات' });
    return shell('التصعيدات', isProc ? 'الحالات المصعّدة من إدارة المرافق' : 'المرسلة للمشتريات', cards);
  }
  function escUpdateSheet(e) {
    var st = select(ESC.map(function (s) { return [s, s]; }), e.status);
    var note = h('textarea', { class: 'in', placeholder: 'ملاحظة (مثال: تم التواصل مع الشركة وتحديد موعد)' });
    var close = sheet('تحديث التصعيد', h('div', { class: 'stack' }, field('الحالة', st), field('ملاحظة', note),
      h('button', { class: 'btn block', text: 'حفظ', onclick: function () { api('escalationUpdate', { id: e.id, status: st.value, note: note.value }).then(function () { close(); return refresh('تم التحديث'); }).catch(fail); } })));
  }

  function inquiriesView() {
    var list = (D().inquiries || []).slice().reverse();
    var cards = list.length ? h('div', { class: 'stack-sm' }, list.map(function (q) {
      return h('div', { class: 'card stack-sm' },
        h('div', { class: 'row' }, h('b', { text: q.refType + ' ' + q.refId }), chip(q.status, q.status === 'تم الرد' ? 'ok' : q.status === 'انتهت المهلة' ? 'bad' : 'warn')),
        h('div', { class: 'bubble', text: q.question }),
        h('div', { class: 'muted small', text: 'إدارة المرافق · ' + fDT(q.sentAt) }),
        q.reply ? h('div', { class: 'note', text: 'ردكم: ' + q.reply + (q.newDate ? ' · الموعد الجديد ' + fDay(q.newDate) : '') }) :
          h('button', { class: 'btn block', text: 'الرد', onclick: function () { replySheet(q); } }));
    })) : h('div', { class: 'card empty', text: 'لا توجد استفسارات' });
    return shell('الاستفسارات', 'من إدارة المرافق', cards);
  }
  function replySheet(q) {
    var reply = h('textarea', { class: 'in', placeholder: 'اكتب سبب التأخير' });
    var date = h('input', { class: 'in', type: 'date', min: ymd(new Date()) });
    var quick = h('div', { class: 'wrap' }, ['تمت إعادة الجدولة', 'بانتظار المواد', 'ظرف طارئ'].map(function (t) { return h('button', { class: 'btn ghost', style: 'min-height:40px;font-size:14px', text: t, onclick: function () { reply.value = t + (reply.value ? '، ' + reply.value : ''); } }); }));
    var due = toDate(q.dueAt);
    var left = due ? Math.max(0, Math.round((due - new Date()) / 3600000)) : null;
    var close = sheet('الرد على الاستفسار', h('div', { class: 'stack' },
      h('div', { class: 'bubble', text: q.question }),
      left !== null ? h('b', { style: 'color:#B42318', text: 'باقي ' + left + ' ساعة على مهلة الرد' }) : null,
      h('div', { class: 'stack-sm' }, h('b', { class: 'small', text: 'ردود سريعة' }), quick),
      field('السبب', reply), field('الموعد الجديد', date),
      h('button', { class: 'btn block', text: 'إرسال الرد', onclick: function () {
        if (!reply.value) { toast('اكتب الرد', true); return; }
        api('inquiryReply', { id: q.id, reply: reply.value, newDate: date.value }).then(function () { close(); return refresh('تم إرسال الرد'); }).catch(fail);
      } })));
  }

  /* ---------------- العقود ---------------- */
  function contractsView() {
    var list = (D().contracts || []).slice();
    var order = { 'قريب الانتهاء': 0, 'ساري': 1, 'منتهي': 2, 'مؤرشف': 3 };
    list.sort(function (a, b) { return (order[a.state] - order[b.state]) || ((a.daysLeft || 0) - (b.daysLeft || 0)); });
    var filter = S.param && ['all', 'ساري', 'قريب الانتهاء', 'منتهي'].indexOf(S.param) !== -1 ? S.param : 'all';
    var selected = S.param && filter === 'all' ? byId(list, S.param) : null;
    var count = function (s) { return list.filter(function (c) { return c.state === s; }).length; };
    var tabs = h('div', { class: 'tabs' }, [['all', 'الكل ' + list.length], ['قريب الانتهاء', 'قريب الانتهاء ' + count('قريب الانتهاء')], ['ساري', 'ساري ' + count('ساري')], ['منتهي', 'منتهي ' + count('منتهي')]].map(function (t) {
      return h('button', { class: filter === t[0] && !selected ? 'on' : '', onclick: function () { go('contracts', t[0]); } }, t[1]);
    }));
    var shown = list.filter(function (c) { return filter === 'all' || c.state === filter; });
    var listEl = h('div', { class: 'stack-sm' }, shown.map(function (c) {
      return h('button', { class: 'item', style: selected && selected.id === c.id ? 'background:#EFEEFE' : '', onclick: function () { contractSheet(c); } },
        h('span', { class: 'grow' }, h('span', { class: 't', text: c.title }), h('span', { class: 's', text: coName(c.companyId) + ' · ينتهي ' + fDate(c.end) })),
        chip(contractChipText(c), contractKind(c.state)));
    }));
    var add = S.user.role === ROLES.SUP ? h('button', { class: 'btn', text: 'إضافة عقد', onclick: function () { contractForm(null); } }) : null;
    if (selected) { S.param = null; setTimeout(function () { contractSheet(selected); }, 0); }
    return shell('العقود', 'عقود الشركات ونطاق الأعمال ومواعيد التجديد', h('div', { class: 'stack' }, add ? h('div', { class: 'btns' }, add) : null, tabs, listEl));
  }
  function contractSheet(c) {
    var fact = function (l, v) { return h('div', { class: 'card', style: 'padding:12px 14px' }, h('div', { class: 'muted small', text: l }), h('b', { text: v })); };
    var visits = (D().visits || []).filter(function (v) { return v.contractId === c.id; });
    var pct = 0;
    var s = toDate(c.start), e = toDate(c.end);
    if (s && e) pct = Math.min(100, Math.max(0, Math.round((new Date() - s) * 100 / (e - s))));
    var body = h('div', { class: 'stack' },
      h('div', { class: 'row' }, h('span', { class: 'muted', text: coName(c.companyId) + (c.number ? ' · عقد رقم ' + c.number : '') }), chip(contractChipText(c), contractKind(c.state))),
      h('div', { class: 'kpis' },
        c.value !== undefined && c.value !== '' ? fact('القيمة شاملة الضريبة', Number(c.value).toLocaleString('en-US') + ' ر.س') : null,
        fact('تكرار الزيارات', c.frequency || '—'), fact('بداية العقد', fDate(c.start)), fact('نهاية العقد', fDate(c.end))),
      h('div', { class: 'stack-sm' }, h('div', { class: 'row small' }, h('span', { text: 'مدة العقد' }), h('b', { text: c.daysLeft >= 0 ? 'باقي ' + c.daysLeft + ' يوماً' : 'منتهي' })), h('div', { class: 'bar' }, h('i', { style: 'width:' + pct + '%;' + (c.state === 'قريب الانتهاء' ? 'background:#F59E0B' : '') }))),
      h('div', { class: 'muted small', text: 'المباني المشمولة: ' + (c.buildings || 'لم تُحدد') + ' · مهلة الاستجابة: ' + (c.urgentHours || c.normalHours ? 'عاجل ' + (c.urgentHours || 4) + ' س · عادي ' + (c.normalHours || 48) + ' س' : 'حسب القاعدة العامة') }),
      c.notes ? h('div', { class: 'note', text: c.notes }) : null,
      h('b', { text: 'الزيارات القادمة (' + visits.filter(function (v) { return v.status === 'مجدولة'; }).length + ')' }),
      h('div', { class: 'stack-sm' }, visits.slice(0, 6).map(function (v) { return h('div', { class: 'row card', style: 'padding:10px 14px' }, h('span', { text: fDay(v.plannedDate) }), chip(v.status, visitKind(v.status))); })));
    var close;
    if (S.user.role === ROLES.SUP) {
      body.appendChild(h('div', { class: 'btns' },
        h('button', { class: 'btn', text: 'تعديل العقد', onclick: function () { close(); contractForm(c); } }),
        c.state === 'قريب الانتهاء' || c.state === 'منتهي' ? h('button', { class: 'btn ghost', text: 'نص طلب التجديد', onclick: function () { renewalText(c); } }) : null));
    }
    close = sheet(c.title, body);
  }
  function renewalText(c) {
    var body = 'السلام عليكم ورحمة الله وبركاته،\n\nنفيدكم بأن عقد «' + c.title + '» مع ' + coName(c.companyId) + (c.number ? ' (رقم ' + c.number + ')' : '') +
      ' ينتهي بتاريخ ' + fDate(c.end) + '.\nنأمل التكرم باتخاذ إجراءات التجديد بما يضمن استمرار الخدمة دون انقطاع.\n\nوتقبلوا خالص التحية،\nإدارة المرافق';
    emailSheet({ subject: 'طلب تجديد عقد: ' + c.title, body: body });
  }
  function contractForm(c) {
    c = c || {};
    var t = h('input', { class: 'in', value: c.title || '' });
    var co = select((D().companies || []).map(function (x) { return [x.id, x.name]; }), c.companyId);
    var num = h('input', { class: 'in', value: c.number || '' });
    var val = h('input', { class: 'in', inputmode: 'decimal', value: c.value || '' });
    var freq = select(['شهري', 'نصف شهري', 'أسبوعي', '3 زيارات أسبوعياً', 'كل شهرين', 'ربع سنوي', 'نصف سنوي', 'سنوي'].map(function (x) { return [x, x]; }), c.frequency);
    var st = h('input', { class: 'in', type: 'date', value: c.start || '' });
    var en = h('input', { class: 'in', type: 'date', value: c.end || '' });
    var bl = h('input', { class: 'in', placeholder: 'مثال: B1,B2', value: c.buildings || '' });
    var uh = h('input', { class: 'in', inputmode: 'numeric', placeholder: 'فارغ = 4', value: c.urgentHours || '' });
    var nh = h('input', { class: 'in', inputmode: 'numeric', placeholder: 'فارغ = 48', value: c.normalHours || '' });
    var notes = h('textarea', { class: 'in', value: c.notes || '' });
    var close = sheet(c.id ? 'تعديل العقد' : 'عقد جديد', h('div', { class: 'stack' },
      field('عنوان العقد', t), field('الشركة', co), field('رقم العقد', num), field('القيمة شاملة الضريبة', val), field('تكرار الزيارات', freq),
      field('بداية العقد', st), field('نهاية العقد', en), field('المباني المشمولة', bl), field('مهلة الاستجابة للعاجل (ساعات)', uh), field('مهلة الاستجابة للعادي (ساعات)', nh), field('ملاحظات', notes),
      h('button', { class: 'btn block', text: 'حفظ', onclick: function () {
        api('contractSave', { id: c.id || '', title: t.value, companyId: co.value, number: num.value, value: val.value, frequency: freq.value, start: st.value, end: en.value, buildings: bl.value, urgentHours: uh.value, normalHours: nh.value, notes: notes.value })
          .then(function () { close(); return refresh('تم حفظ العقد'); }).catch(fail);
      } })));
  }

  /* ---------------- الشركات والمستخدمون والمؤشرات ---------------- */
  function companiesView() {
    var list = D().companies || [];
    return shell('الشركات', 'الشركات المتعاقدة', h('div', { class: 'stack' },
      S.user.role === ROLES.SUP ? h('div', { class: 'btns' }, h('button', { class: 'btn', text: 'إضافة شركة', onclick: function () { companyForm(null); } })) : null,
      h('div', { class: 'stack-sm' }, list.map(function (c) {
        return h('button', { class: 'item', onclick: function () { if (S.user.role === ROLES.SUP) companyForm(c); } },
          h('span', { class: 'grow' }, h('span', { class: 't', text: c.name }), h('span', { class: 's', text: c.specialty + (c.contact ? ' · ' + c.contact : '') + (c.phone ? ' · ' + c.phone : '') })),
          chip(c.active === 'نعم' ? 'نشط' : 'متوقف', c.active === 'نعم' ? 'ok' : 'grey'));
      }))));
  }
  function companyForm(c) {
    c = c || {};
    var n = h('input', { class: 'in', value: c.name || '' }), sp = h('input', { class: 'in', value: c.specialty || '' });
    var ct = h('input', { class: 'in', value: c.contact || '' }), ph = h('input', { class: 'in', inputmode: 'tel', value: c.phone || '' });
    var em = h('input', { class: 'in', type: 'email', value: c.email || '' }), ac = select([['نعم', 'نشط'], ['لا', 'متوقف']], c.active || 'نعم');
    var close = sheet(c.id ? 'تعديل شركة' : 'شركة جديدة', h('div', { class: 'stack' }, field('الاسم', n), field('التخصص', sp), field('جهة الاتصال', ct), field('الجوال', ph), field('البريد', em), field('الحالة', ac),
      h('button', { class: 'btn block', text: 'حفظ', onclick: function () { api('companySave', { id: c.id || '', name: n.value, specialty: sp.value, contact: ct.value, phone: ph.value, email: em.value, active: ac.value }).then(function () { close(); return refresh('تم الحفظ'); }).catch(fail); } })));
  }
  function usersView() {
    var list = D().users || [];
    return shell('المستخدمون', 'الحسابات ورموز الدخول', h('div', { class: 'stack' },
      h('div', { class: 'btns' }, h('button', { class: 'btn', text: 'إضافة مستخدم', onclick: function () { userForm(null); } })),
      h('div', { class: 'stack-sm' }, list.map(function (u) {
        return h('button', { class: 'item', onclick: function () { userForm(u); } },
          h('span', { class: 'grow' }, h('span', { class: 't', text: u.name }), h('span', { class: 's', text: u.role + (u.companyId ? ' · ' + coName(u.companyId) : '') })), h('span', { class: 'chev', text: '‹' }));
      })),
      h('p', { class: 'muted small', text: 'الرموز تُحفظ مشفرة، ولا يمكن لأحد رؤيتها. عند نسيان الرمز عيّن رمزاً جديداً من هنا.' })));
  }
  function userForm(u) {
    u = u || {};
    var n = h('input', { class: 'in', value: u.name || '' });
    var role = select([[ROLES.REP, 'مندوب شركة'], [ROLES.TEAM, 'فريق صيانة'], [ROLES.PROC, 'مشتريات'], [ROLES.MGMT, 'إدارة'], [ROLES.SUP, 'مشرف']], u.role || ROLES.REP);
    var co = select([['', '—']].concat((D().companies || []).map(function (c) { return [c.id, c.name]; })), u.companyId);
    var pin = h('input', { class: 'in', type: 'password', inputmode: 'numeric', maxlength: '8', placeholder: u.id ? 'اتركه فارغاً لعدم التغيير' : '' });
    var ac = select([['نعم', 'مفعّل'], ['لا', 'موقوف']], 'نعم');
    var close = sheet(u.id ? 'تعديل مستخدم' : 'مستخدم جديد', h('div', { class: 'stack' },
      field('الاسم', n), field('الدور', role), field('الشركة (للمندوب)', co), field(u.id ? 'رمز جديد' : 'الرمز (المشرف والمشتريات والإدارة 6 أرقام)', pin), u.id ? field('الحالة', ac) : null,
      h('button', { class: 'btn block', text: 'حفظ', onclick: function () {
        var d = { id: u.id || '', name: n.value, role: role.value, companyId: role.value === ROLES.REP ? co.value : '' };
        if (pin.value) d.pin = pin.value; if (u.id) d.active = ac.value;
        api('userSave', d).then(function () { close(); return refresh('تم الحفظ'); }).catch(fail);
      } }),
      u.id ? h('button', { class: 'btn ghost block', text: 'فك الإيقاف المؤقت', onclick: function () { api('unblockUser', { id: u.id }).then(function () { toast('تم فك الإيقاف'); }).catch(fail); } }) : null));
  }
  function kpisView() {
    var k = D().kpis || {}, t = k.targets || {};
    var pctCell = function (v, target) { return v === null || v === undefined ? h('span', { class: 'muted', text: 'لا توجد بيانات' }) : chip(v + '٪', v >= target ? 'ok' : v >= target - 15 ? 'warn' : 'bad'); };
    return shell('أداء الشركات', 'محسوبة من السجلات الفعلية', h('div', { class: 'stack' },
      h('div', { class: 'card tbl-wrap', style: 'padding:6px 0' }, h('table', { class: 'tbl' },
        h('thead', null, h('tr', null, ['الشركة', 'الالتزام بالزيارات (' + (t.visits || 95) + '٪)', 'الالتزام بالاستجابة (' + (t.response || 95) + '٪)', 'مفتوحة', 'مغلقة', 'تصعيدات'].map(function (x) { return h('th', { text: x }); }))),
        h('tbody', null, (k.companies || []).map(function (c) {
          return h('tr', null, h('td', null, h('b', { text: c.name }), h('div', { class: 'muted small', text: c.specialty })), h('td', null, pctCell(c.visitCompliance, t.visits || 95)), h('td', null, pctCell(c.responseCompliance, t.response || 95)),
            h('td', { text: String(c.openOrders) }), h('td', { text: String(c.closedOrders) }), h('td', { text: String(c.escalations) }));
        })))),
      h('p', { class: 'muted small', text: 'الالتزام بالزيارات = الزيارات المنفذة في موعدها ÷ الزيارات المستحقة. الالتزام بالاستجابة = الاستجابات ضمن المهلة ÷ الأوامر المستحقة.' })));
  }
  function alertsView() {
    var list = (D().alerts || []).slice().reverse();
    return shell('التنبيهات', 'غير المقروءة', list.length ? h('div', { class: 'stack-sm' }, list.map(function (a) {
      return h('div', { class: 'item' }, h('span', { class: 'dotc dot-' + (a.level === 'عالي' ? 'warn' : 'p') }), h('span', { class: 'grow' }, h('span', { class: 't', text: a.text }), h('span', { class: 's', text: fDT(a.createdAt) })),
        h('button', { class: 'btn ghost', style: 'min-height:40px;font-size:14px', text: 'تمت القراءة', onclick: function () { api('alertRead', { id: a.id }).then(function () { return refresh(); }).catch(fail); } }));
    })) : h('div', { class: 'card empty', text: 'لا توجد تنبيهات جديدة' }));
  }
  function moreView() {
    var items = [['escalations', 'التصعيدات', 'esc'], ['companies', 'الشركات', 'co'], ['kpis', 'أداء الشركات', 'kpi'], ['users', 'المستخدمون', 'users'], ['alerts', 'التنبيهات', 'bell'], ['account', 'حسابي', 'user'], ['about', 'عن النظام', 'info']];
    return shell('المزيد', S.user.name, h('div', { class: 'stack-sm' }, items.map(function (i) {
      var b = badgeFor(i[0]);
      return h('button', { class: 'item', onclick: function () { go(i[0]); } }, h('span', { style: 'color:#5148D6;margin-left:12px' }, icon(i[2])), h('span', { class: 'grow' }, h('span', { class: 't', text: i[1] })), b ? chip(String(b), 'bad') : null, h('span', { class: 'chev', text: '‹' }));
    })));
  }
  function accountView() {
    return shell('حسابي', S.user.role, h('div', { class: 'stack' },
      h('div', { class: 'card stack-sm' }, h('b', { text: S.user.name }), h('span', { class: 'muted', text: S.user.role + (S.user.companyId ? ' · ' + coName(S.user.companyId) : '') })),
      h('h2', { style: 'font-size:17px;font-weight:800', text: 'تغيير الرمز' }), changePinView(false),
      h('button', { class: 'btn ghost block', text: 'عن النظام', onclick: function () { go('about'); } }),
      h('button', { class: 'btn ghost block', onclick: function () { logout(); } }, icon('out', 20), h('span', { style: 'margin-right:8px', text: 'تسجيل الخروج' }))));
  }
  function aboutView() {
    return shell('عن النظام', 'الإصدار ' + (CFG.VERSION || ''), h('div', { class: 'stack' },
      h('div', { class: 'card stack-sm' }, h('b', { text: 'نظام إدارة ومتابعة عقود الصيانة' }), h('span', { text: 'مركز التميز للتوحد · إدارة المرافق' }),
        h('span', { class: 'muted', text: 'الإصدار ' + (CFG.VERSION || '') + ' · آخر تحديث ' + fDate(CFG.UPDATED) }), h('span', { class: 'strong', text: 'إعداد وتطوير: م. مشاري المطيري' })),
      h('div', { class: 'card stack-sm' }, h('b', { text: 'وش الجديد' }), (CFG.WHATS_NEW || []).map(function (t) { return h('div', { text: '• ' + t }); }))));
  }

  var VIEWS = {
    home: homeView, orders: ordersView, report: reportView, visits: visitsView, contracts: contractsView, escalations: escalationsView,
    inquiries: inquiriesView, companies: companiesView, users: usersView, kpis: kpisView, alerts: alertsView, more: moreView, account: accountView, about: aboutView
  };

  /* ---------------- التشغيل ---------------- */
  function offlineBanner() {
    var el = document.getElementById('offline');
    if (!navigator.onLine && !el) document.body.appendChild(h('div', { id: 'offline', class: 'offline', text: 'لا يوجد اتصال بالإنترنت' }));
    if (navigator.onLine && el) el.parentNode.removeChild(el);
  }
  window.addEventListener('online', offlineBanner);
  window.addEventListener('offline', offlineBanner);
  offlineBanner();

  if ('serviceWorker' in navigator && location.protocol === 'https:') {
    navigator.serviceWorker.register('sw.js').catch(function () {});
  }

  S.token = load('mc_token');
  try { S.user = JSON.parse(load('mc_user') || 'null'); } catch (e) { S.user = null; }
  if (!S.user) S.token = null;
  render();
  if (S.token) {
    refresh().catch(function (e) { fail(e); render(); });
    var timer = null;
    document.addEventListener('visibilitychange', function () {
      if (document.visibilityState === 'visible' && S.token && !S.busy) { clearTimeout(timer); timer = setTimeout(function () { refresh().catch(function () {}); }, 300); }
    });
  }
  window.__app = { S: S, go: go };
})();
