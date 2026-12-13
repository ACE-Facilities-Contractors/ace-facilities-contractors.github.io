/* نظام إدارة ومتابعة عقود الصيانة — مركز التميز للتوحد · إدارة المرافق
 * Created & Developed by Eng. Meshari Al-Mutairi
 *
 * ملاحظات للتعديل:
 * - كل الشاشات تُبنى بالدالة h() اللي تكتب النصوص كنص فقط (textContent)،
 *   فأي شي يكتبه المستخدم ما يتنفذ ككود (حماية من XSS). لا تستخدم innerHTML مع بيانات.
 * - كل نص في الواجهة مكتوب بلغتين: L('عربي', 'English').
 * - الكود متوافق مع Safari القديم (iOS 14): بدون ?. أو ?? أو => أو ميزات حديثة.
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
  var CATS = [['سباكة', 'drop'], ['كهرباء', 'bolt'], ['تكييف', 'wind'], ['أبواب', 'door'], ['مصاعد', 'lift'], ['أخرى', 'more']];
  var FREQS = ['شهري', 'نصف شهري', 'أسبوعي', '3 زيارات أسبوعياً', 'كل شهرين', 'ربع سنوي', 'نصف سنوي', 'سنوي'];

  var S = { token: null, user: null, data: null, view: null, param: null, busy: 0, range: 12 };
  var root = document.getElementById('root');

  function save(k, v) { try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) {} }
  function load(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }

  /* ---------------- اللغة ---------------- */
  var LANG = load('mc_lang') === 'en' ? 'en' : 'ar';
  function L(ar, en) { return LANG === 'en' ? en : ar; }
  function applyLang() {
    document.documentElement.lang = LANG;
    document.documentElement.dir = LANG === 'en' ? 'ltr' : 'rtl';
    document.title = L('إدارة ومتابعة عقود الصيانة — مركز التميز للتوحد', 'Maintenance Contracts — Autism Center of Excellence');
  }
  function setLang(l) { LANG = l; save('mc_lang', l); applyLang(); render(); }
  // ترجمة القيم اللي ترجع من الخادم (حالات، أدوار، تصنيفات)
  var TR = {
    'بانتظار اعتماد المشرف': 'Waiting for supervisor', 'جديد': 'New', 'بانتظار المقاول': 'Waiting for contractor', 'قيد التنفيذ': 'In progress',
    'بانتظار قطع الغيار': 'Waiting for parts', 'بانتظار التحقق': 'Waiting for verification', 'مغلق': 'Closed', 'مرفوض': 'Rejected',
    'مجدولة': 'Scheduled', 'جارية': 'In progress', 'منفذة': 'Done', 'معتمدة': 'Approved', 'متأخرة': 'Late', 'ملغاة': 'Cancelled',
    'مرسل للمشتريات': 'Sent to procurement', 'تم الاستلام': 'Received', 'تم التواصل مع الشركة': 'Company contacted', 'تم الإجراء': 'Action taken',
    'مشرف': 'Supervisor', 'فريق صيانة': 'Maintenance team', 'مندوب شركة': 'Company rep', 'مشتريات': 'Procurement', 'إدارة': 'Management',
    'عاجل': 'Urgent', 'عادي': 'Normal', 'تصحيحية': 'Corrective', 'وقائية': 'Preventive', 'طارئة': 'Emergency',
    'ساري': 'Active', 'قريب الانتهاء': 'Expiring soon', 'منتهي': 'Expired', 'مؤرشف': 'Archived',
    'سباكة': 'Water leak', 'كهرباء': 'Electrical', 'تكييف': 'A/C', 'أبواب': 'Door', 'مصاعد': 'Elevator', 'أخرى': 'Other',
    'شهري': 'Monthly', 'نصف شهري': 'Twice a month', 'أسبوعي': 'Weekly', '3 زيارات أسبوعياً': '3 visits a week', 'كل شهرين': 'Every 2 months',
    'ربع سنوي': 'Quarterly', 'نصف سنوي': 'Twice a year', 'سنوي': 'Yearly',
    'بانتظار الرد': 'Awaiting reply', 'تم الرد': 'Replied', 'انتهت المهلة': 'Overdue', 'زيارة': 'Visit', 'أمر عمل': 'Work order',
    'نعم': 'Yes', 'لا': 'No'
  };
  function tr(v) {
    if (LANG !== 'en' || v === null || v === undefined || v === '') return v;
    var s = String(v);
    if (TR[s]) return TR[s];
    return s.replace(/^المبنى (\d+)$/, 'Building $1');
  }
  var ERR = {
    'الاسم أو الرمز غير صحيح': 'Wrong name or PIN', 'الرمز الحالي غير صحيح': 'Current PIN is wrong', 'الرمز سهل التخمين، اختر رمزاً آخر': 'PIN is too easy to guess, choose another',
    'الحساب غير مفعّل': 'Account is disabled', 'انتهت الجلسة، سجّل الدخول من جديد': 'Session ended, please sign in again', 'سجّل الدخول أولاً': 'Please sign in first',
    'أرفق صورة بعد العمل على الأقل': 'Attach at least one "after" photo', 'اكتب الأعمال المنفذة': 'Write the work you did', 'اكتب الرد': 'Write your reply',
    'اكتب وصف العطل أو اختر نوعه': 'Choose the problem type', 'الملف ليس صورة': 'The file is not a photo', 'حجم الصورة كبير': 'Photo is too large',
    'تم إيقاف حسابك مؤقتاً بسبب نشاط غير طبيعي. تواصل مع المشرف': 'Your account is paused for unusual activity. Contact the supervisor',
    'ليست لديك صلاحية لهذه العملية': 'You are not allowed to do this', 'غيّر الرمز المؤقت أولاً': 'Change the temporary PIN first', 'المبنى غير موجود': 'Building not found'
  };
  function trErr(m) {
    if (LANG !== 'en') return m;
    if (ERR[m]) return ERR[m];
    if (/محاولات|مقفل|انتظر/.test(m)) return 'Too many attempts. Please wait and try again';
    if (/رقم|أرقام/.test(m)) return 'PIN must be digits only, with the required length';
    return m;
  }

  /* ---------------- الوضع الليلي والنهاري ---------------- */
  var THEME = load('mc_theme') || 'auto';
  var mql = window.matchMedia ? window.matchMedia('(prefers-color-scheme: light)') : null;
  function applyTheme() {
    var light = THEME === 'light' || (THEME === 'auto' && mql && mql.matches);
    document.documentElement.className = light ? 'light' : '';
    var meta = document.querySelector('meta[name=theme-color]'); if (meta) meta.setAttribute('content', light ? '#EEEDF3' : '#17151c');
  }
  function isLight() { return document.documentElement.className === 'light'; }
  function setTheme(t) { THEME = t; save('mc_theme', t); applyTheme(); render(); }
  if (mql && mql.addListener) mql.addListener(function () { if (THEME === 'auto') { applyTheme(); if (S.view) render(); } });

  /* ---------------- الأيقونات (خطية بنفس أسلوب ملف أيقونات المركز) ---------------- */
  var ICONS = {
    home: '<path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
    wo: '<path d="M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.6 2.6-2.4-.6-.6-2.4z"/>',
    cal: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18"/>',
    doc: '<path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M14 3v6h6M8 13h8M8 17h5"/>',
    co: '<path d="M3 21h18M5 21V7l7-4 7 4v14M9 9h1M14 9h1M9 13h1M14 13h1M9 17h1M14 17h1"/>',
    kpi: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
    rep: '<path d="M3 3v18h18"/><path d="M7 15l4-4 3 3 5-6"/>',
    esc: '<path d="M12 19V5M5 12l7-7 7 7"/>',
    lock: '<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
    bell: '<path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.7 21a2 2 0 0 1-3.4 0"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 4-6 8-6s8 2 8 6"/>',
    users: '<circle cx="9" cy="8" r="3.5"/><path d="M2 20c0-3.5 3-5.5 7-5.5s7 2 7 5.5M16 4.5a3.5 3.5 0 0 1 0 7M22 20c0-2.6-1.6-4.4-4-5.1"/>',
    chat: '<path d="M21 12a8 8 0 0 1-11.6 7.1L3 21l1.9-6.4A8 8 0 1 1 21 12z"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    cam: '<path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/>',
    info: '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4M12 8h.01"/>',
    wind: '<path d="M9.6 4.6A2 2 0 1 1 11 8H2M12.6 19.4A2 2 0 1 0 14 16H2M17.5 8a2.5 2.5 0 1 1 2 4H2"/>',
    bolt: '<path d="M13 2 3 14h9l-1 8 10-12h-9z"/>',
    drop: '<path d="M12 2.7s7 7.3 7 12.3a7 7 0 0 1-14 0c0-5 7-12.3 7-12.3z"/>',
    door: '<path d="M3 21h18M6 21V3h12v18"/><circle cx="14.5" cy="12" r="1"/>',
    lift: '<rect x="5" y="3" width="14" height="18" rx="1"/><path d="M9 9l3-3 3 3M9 15l3 3 3-3"/>',
    more: '<circle cx="5" cy="12" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="19" cy="12" r="1.5"/>',
    out: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/>',
    pin: '<path d="M21 10c0 7-9 13-9 13S3 17 3 10a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    alert: '<path d="M12 9v4M12 17h.01"/><path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/>',
    check: '<path d="M20 6 9 17l-5-5"/>',
    list: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
    moon: '<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/>',
    auto: '<circle cx="12" cy="12" r="9"/><path d="M12 3v18"/>',
    xls: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M3 15h18M9 3v18"/>',
    pdf: '<path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M14 3v6h6"/>',
    print: '<path d="M6 9V2h12v7M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/>',
    chev: '<path d="M15 18l-6-6 6-6"/>', chevr: '<path d="M9 18l6-6-6-6"/>',
    x: '<path d="M18 6 6 18M6 6l12 12"/>'
  };
  function icon(name, size) {
    var s = size || 20;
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
  /** عنصر SVG بشكل آمن (للرسوم البيانية) */
  var NS = 'http://www.w3.org/2000/svg';
  function sv(tag, attrs, text) {
    var el = document.createElementNS(NS, tag);
    Object.keys(attrs || {}).forEach(function (k) { el.setAttribute(k, String(attrs[k])); });
    if (text !== undefined && text !== null) el.textContent = String(text);
    return el;
  }
  function clear(el) { while (el.firstChild) el.removeChild(el.firstChild); }
  function byId(list, id) { for (var i = 0; i < (list || []).length; i++) if (String(list[i].id) === String(id)) return list[i]; return null; }
  function chip(text, kind) { return h('span', { class: 'chip c-' + (kind || 'p'), text: text }); }

  /* ---------------- التواريخ (ميلادي بأرقام لاتينية) ---------------- */
  var MONTHS_AR = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
  var MONTHS_EN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  var DAYS_AR = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
  var DAYS_EN = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  function MON(i) { return LANG === 'en' ? MONTHS_EN[i] : MONTHS_AR[i]; }
  function DAY(i) { return LANG === 'en' ? DAYS_EN[i] : DAYS_AR[i]; }
  function toDate(v) {
    if (!v) return null;
    if (v instanceof Date) return v;
    var s = String(v);
    var m = s.match(/^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{2}):(\d{2}))?$/);
    if (m) return new Date(+m[1], +m[2] - 1, +m[3], +(m[4] || 0), +(m[5] || 0));
    var d = new Date(s);
    return isNaN(d.getTime()) ? null : d;
  }
  function fDate(v) { var d = toDate(v); return d ? (LANG === 'en' ? d.getDate() + ' ' + MON(d.getMonth()) + ' ' + d.getFullYear() : d.getDate() + ' ' + MON(d.getMonth()) + ' ' + d.getFullYear()) : '—'; }
  function fDay(v) { var d = toDate(v); return d ? DAY(d.getDay()) + ' ' + d.getDate() + ' ' + MON(d.getMonth()) : '—'; }
  function fTime(v) {
    var d = toDate(v); if (!d) return '';
    var hh = d.getHours(), mm = ('0' + d.getMinutes()).slice(-2);
    return (hh % 12 || 12) + ':' + mm + (LANG === 'en' ? (hh < 12 ? ' AM' : ' PM') : (hh < 12 ? ' ص' : ' م'));
  }
  function fDT(v) { return v ? fDate(v) + ' · ' + fTime(v) : '—'; }
  function ymd(d) { return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  function sameDay(a, b) { a = toDate(a); b = toDate(b); return a && b && ymd(a) === ymd(b); }
  function startDay(d) { var x = new Date(d); x.setHours(0, 0, 0, 0); return x; }

  /* ---------------- الاتصال بالخادم ---------------- */
  function api(action, data) {
    if (!CFG.API_URL) return Promise.reject(new Error(L('لم يُضبط رابط الخادم في config.js', 'Server URL is missing in config.js')));
    if (!navigator.onLine) return Promise.reject(new Error(L('لا يوجد اتصال بالإنترنت. بياناتك ما زالت في الشاشة، أعد المحاولة بعد رجوع الاتصال', 'No internet connection. Your data is still on screen, try again when you are back online')));
    busy(1);
    return fetch(CFG.API_URL, {
      method: 'POST', redirect: 'follow',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ action: action, token: S.token, data: data || {} })
    }).then(function (r) { return r.json(); }).then(function (res) {
      busy(-1);
      if (!res.ok) {
        var msg = res.error || L('حدث خطأ', 'Something went wrong');
        if (/سجّل الدخول|جلسة|تغيّر الرمز|غير مفعّل/.test(msg)) { logout(true); }
        throw new Error(trErr(msg));
      }
      return res.data;
    }, function (e) {
      busy(-1);
      throw new Error(L('تعذر الاتصال بالخادم. بياناتك ما زالت في الشاشة، أعد المحاولة', 'Could not reach the server. Your data is still on screen, please try again'));
    });
  }
  var loadingEl = null;
  function busy(n) {
    S.busy = Math.max(0, S.busy + n);
    if (S.busy && !loadingEl) { loadingEl = h('div', { class: 'loading', role: 'status', 'aria-label': L('جاري التحميل', 'Loading') }, h('div', { class: 'spinner' })); document.body.appendChild(loadingEl); }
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
  function fail(e) { toast((e && e.message) || L('حدث خطأ', 'Something went wrong'), true); }

  /* ---------------- ضغط الصور ورفعها ---------------- */
  function compressImage(file) {
    return new Promise(function (resolve, reject) {
      var reader = new FileReader();
      reader.onerror = function () { reject(new Error(L('تعذر قراءة الصورة', 'Could not read the photo'))); };
      reader.onload = function () {
        var img = new Image();
        img.onerror = function () { reject(new Error(L('الملف ليس صورة', 'The file is not a photo'))); };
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
  /** خانة صورة: تفتح الكاميرا، تضغط الصورة، ترفعها، وتحفظ رقم الملف */
  function photoInput(label, store) {
    var input = h('input', { type: 'file', accept: 'image/*', capture: 'environment', 'aria-label': label });
    var txt = h('span', { text: label });
    var btn = h('label', { class: 'photo-btn' }, icon('cam', 22), txt, input);
    input.addEventListener('change', function () {
      var f = input.files && input.files[0]; if (!f) return;
      compressImage(f).then(function (dataUrl) {
        btn.appendChild(h('img', { src: dataUrl, alt: label }));
        return api('uploadPhoto', { base64: dataUrl });
      }).then(function (r) { store.push(r.fileId); btn.className = 'photo-btn done'; toast(L('تم رفع الصورة', 'Photo uploaded')); })
        .catch(function (e) { var im = btn.querySelector('img'); if (im) btn.removeChild(im); fail(e); });
    });
    return btn;
  }
  function photoGrid(label, store, n) {
    var g = h('div', { class: 'ph' });
    for (var i = 0; i < (n || 3); i++) g.appendChild(photoInput(i === 0 ? label : L('إضافة', 'Add'), store));
    return g;
  }

  /* ---------------- النوافذ ---------------- */
  function sheet(title, body) {
    var bg;
    function close() { if (bg && bg.parentNode) bg.parentNode.removeChild(bg); document.body.style.overflow = ''; }
    bg = h('div', { class: 'sheet-bg', onclick: function (e) { if (e.target === bg) close(); } },
      h('div', { class: 'sheet', role: 'dialog', 'aria-modal': 'true', 'aria-label': title },
        h('div', { class: 'head' }, h('h2', { text: title }), h('button', { class: 'x', 'aria-label': L('إغلاق', 'Close'), text: '×', onclick: close })),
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
  // أسماء مختصرة للشركات المعروفة، وغيرها يُختصر تلقائياً
  var SHORT = [['ميتسوبيشي', 'ميتسوبيشي'], ['علو', 'علو'], ['غنى', 'غنى'], ['سحابة الأعمال', 'سحابة الأعمال'], ['الحماية الكاملة', 'الحماية الكاملة'], ['السفياني', 'السفياني'], ['سفح المعمار', 'سفح المعمار']];
  function shortName(n) {
    n = String(n || '—');
    for (var i = 0; i < SHORT.length; i++) if (n.indexOf(SHORT[i][0]) !== -1) return SHORT[i][1];
    return n.replace(/^(شركة|مؤسسة)\s+/, '').replace(/\s+(المحدودة|للمقاولات.*|للتشغيل.*|لأدوات.*|السعودية.*|للمصاعد.*|—.*)$/, '').split(' ').slice(0, 2).join(' ');
  }
  function coShort(id) { return shortName(coName(id)); }
  function woTitle(w) {
    var t = String(w.title || '');
    if (LANG === 'en' && w.category && t.indexOf(w.category) === 0) t = tr(w.category) + t.slice(w.category.length);
    return t;
  }
  function bName(id) { var b = byId(D().buildings, id); return b ? tr(b.name) : (id || '—'); }
  function contract(id) { return byId(D().contracts, id); }
  function contractTitle(id) { var c = contract(id); return c ? c.title : L('زيارة', 'Visit'); }
  function woKind(st) {
    if (st === WO.PENDING) return 'warn'; if (st === WO.CLOSED) return 'ok'; if (st === WO.REJECTED) return 'grey';
    if (st === WO.VERIFY) return 'ok'; return 'p';
  }
  function visitKind(st) { return st === 'متأخرة' ? 'bad' : (st === 'منفذة' || st === 'معتمدة') ? 'ok' : st === 'جارية' ? 'warn' : 'p'; }
  function contractKind(st) { return st === 'ساري' ? 'ok' : st === 'قريب الانتهاء' ? 'warn' : st === 'منتهي' ? 'bad' : 'grey'; }
  function contractChipText(c) { return c.state === 'قريب الانتهاء' ? L('باقي ' + c.daysLeft + ' يوم', c.daysLeft + ' days left') : tr(c.state); }
  function pendingApprovals() { return (D().workOrders || []).filter(function (w) { return w.status === WO.PENDING; }); }
  function visitsToApprove() { return (D().visits || []).filter(function (v) { return v.status === 'منفذة'; }); }
  function isDone(v) { return v.status === 'منفذة' || v.status === 'معتمدة' || !!v.checkOut; }
  function onTime(v) { var a = toDate(v.checkIn), p = toDate(v.plannedDate); return !!(a && p && startDay(a) <= startDay(p)); }
  function catIcon(c) { for (var i = 0; i < CATS.length; i++) if (CATS[i][0] === c) return CATS[i][1]; return 'wo'; }
  function firstName() { return String(S.user.name || '').split(' ')[0]; }
  function initial() { return String(S.user.name || '؟').trim().charAt(0); }

  /** إحصاءات فترة: الزيارات المستحقة، المنفذة، في موعدها، المتأخرة */
  function visitStats(from, to, companyId) {
    var now = new Date();
    var list = (D().visits || []).filter(function (v) {
      var p = toDate(v.plannedDate);
      return p && p >= from && p < to && p <= now && v.status !== 'ملغاة' && (!companyId || v.companyId === companyId);
    });
    var done = list.filter(isDone), ok = list.filter(onTime);
    var late = list.filter(function (v) { return !onTime(v) && (v.status === 'متأخرة' || isDone(v) || startDay(toDate(v.plannedDate)) < startDay(now)); });
    return { list: list, due: list.length, done: done.length, onTime: ok.length, late: late.length, lateList: late, pct: list.length ? Math.round(ok.length * 100 / list.length) : null };
  }
  function monthRange(y, m) { return [new Date(y, m, 1), new Date(y, m + 1, 1)]; }
  function urgentAvgHours(from, to) {
    var ws = (D().workOrders || []).filter(function (w) {
      var c = toDate(w.approvedAt || w.createdAt);
      return w.priority === 'عاجل' && w.respondedAt && c && c >= from && c < to;
    });
    if (!ws.length) return null;
    var sum = 0; ws.forEach(function (w) { sum += (toDate(w.respondedAt) - toDate(w.approvedAt || w.createdAt)) / 3600000; });
    return Math.round(sum / ws.length * 10) / 10;
  }
  function woRespStats(from, to) {
    var ws = (D().workOrders || []).filter(function (w) { var c = toDate(w.responseDue); return c && c >= from && c < to && (w.respondedAt || c < new Date()); });
    var ok = ws.filter(function (w) { return w.respondedAt && toDate(w.respondedAt) <= toDate(w.responseDue); });
    return { due: ws.length, ok: ok.length };
  }
  function inqStats(from, to) {
    var qs = (D().inquiries || []).filter(function (q) { var c = toDate(q.sentAt); return c && c >= from && c < to; });
    return { due: qs.length, ok: qs.filter(function (q) { return q.status === 'تم الرد'; }).length };
  }

  /* ---------------- القوائم حسب الدور ---------------- */
  function navItems() {
    var r = S.user.role;
    if (r === ROLES.SUP) return [
      ['home', L('نظرة عامة', 'Overview'), 'home', 'both'], ['visits', L('الزيارات', 'Visits'), 'cal', 'both'], ['orders', L('أوامر العمل', 'Work orders'), 'wo', 'both'],
      ['reports', L('التقارير', 'Reports'), 'rep', 'both'], ['kpis', L('التزام الشركات', 'Company compliance'), 'kpi', 'side'], ['contracts', L('العقود', 'Contracts'), 'doc', 'side'],
      ['companies', L('الشركات', 'Companies'), 'co', 'side'], ['escalations', L('التصعيدات', 'Escalations'), 'esc', 'side'], ['users', L('المستخدمون', 'Users'), 'users', 'side'],
      ['alerts', L('التنبيهات', 'Alerts'), 'bell', 'side'], ['account', L('حسابي', 'My account'), 'user', 'side'], ['more', L('المزيد', 'More'), 'more', 'mobile']
    ];
    if (r === ROLES.REP) return [['visits', L('زياراتي', 'My visits'), 'cal'], ['orders', L('البلاغات', 'Work orders'), 'wo'], ['inquiries', L('الاستفسارات', 'Inquiries'), 'chat'], ['account', L('حسابي', 'Account'), 'user']];
    if (r === ROLES.TEAM) return [['report', L('بلاغ جديد', 'New report'), 'plus'], ['orders', L('بلاغاتي', 'My reports'), 'list'], ['account', L('حسابي', 'Account'), 'user']];
    if (r === ROLES.PROC) return [['escalations', L('التصعيدات', 'Escalations'), 'esc'], ['reports', L('التقارير', 'Reports'), 'rep'], ['kpis', L('التزام الشركات', 'Compliance'), 'kpi'], ['contracts', L('العقود', 'Contracts'), 'doc'], ['account', L('حسابي', 'Account'), 'user']];
    return [['home', L('نظرة عامة', 'Overview'), 'home'], ['reports', L('التقارير', 'Reports'), 'rep'], ['kpis', L('التزام الشركات', 'Compliance'), 'kpi'], ['contracts', L('العقود', 'Contracts'), 'doc'], ['account', L('حسابي', 'Account'), 'user']];
  }
  var MORE_VIEWS = ['kpis', 'contracts', 'companies', 'escalations', 'users', 'alerts', 'account', 'about'];
  function badgeFor(view) {
    if (S.user.role === ROLES.SUP) {
      if (view === 'home') return pendingApprovals().length + visitsToApprove().length;
      if (view === 'alerts' || view === 'more') return (D().alerts || []).length;
      if (view === 'orders') return pendingApprovals().length;
      if (view === 'visits') return visitsToApprove().length;
    }
    if (S.user.role === ROLES.REP && view === 'inquiries') return (D().inquiries || []).filter(function (q) { return q.status === 'بانتظار الرد'; }).length;
    if (S.user.role === ROLES.PROC && view === 'escalations') return (D().escalations || []).filter(function (e) { return e.status === ESC[0]; }).length;
    return 0;
  }

  /* ---------------- الهيكل ---------------- */
  function go(view, param) { S.view = view; S.param = param || null; render(); window.scrollTo(0, 0); }
  function brandImg(cls, kind) {
    var light = isLight();
    var src = kind === 'ace' ? (light ? 'icons/ace-light.png' : 'icons/ace-dark.png') : (light ? 'icons/cobrand-light.png' : 'icons/cobrand-dark.png');
    var img = h('img', { class: cls, src: src, alt: L('مركز التميز للتوحد · إدارة المرافق', 'Autism Center of Excellence · Facilities Management') });
    img.onerror = function () { if (img.parentNode) img.parentNode.replaceChild(h('b', { class: cls, text: L('مركز التميز للتوحد', 'Autism Center of Excellence') }), img); };
    return img;
  }
  function modeToggle() {
    return h('div', { class: 'mode', role: 'group', 'aria-label': L('المظهر', 'Appearance') },
      h('button', { class: isLight() ? 'on' : '', onclick: function () { setTheme('light'); } }, icon('sun', 14), L('نهاري', 'Light')),
      h('button', { class: !isLight() ? 'on' : '', onclick: function () { setTheme('dark'); } }, icon('moon', 14), L('ليلي', 'Dark')));
  }
  function meBlock() {
    return h('div', { class: 'me' }, h('div', { class: 'av', text: initial() }),
      h('div', { style: 'min-width:0' }, h('b', { text: S.user.name }), h('span', { text: tr(S.user.role) + (S.user.role === ROLES.REP && S.user.companyId ? ' · ' + coShort(S.user.companyId) : '') })));
  }
  function credit() { return h('div', { class: 'credit' }, 'Created & Developed by ', h('b', { text: 'Eng. Meshari Al-Mutairi' })); }

  /** هيكل الصفحة: قائمة جانبية (كمبيوتر) + شريط علوي وشريط سفلي (جوال) */
  function shell(title, sub, body, opts) {
    opts = opts || {};
    var items = navItems();
    var sideNav = items.filter(function (i) { return i[3] !== 'mobile'; });
    var mobNav = items.filter(function (i) { return i[3] !== 'side'; });
    function navBtn(i) {
      var b = badgeFor(i[0]);
      var on = S.view === i[0] || (i[0] === 'more' && MORE_VIEWS.indexOf(S.view) !== -1 && mobNav.every(function (m) { return m[0] !== S.view; }));
      return h('button', { class: on ? 'on' : '', onclick: function () { go(i[0]); } }, icon(i[2], 20), i[1], b ? h('span', { class: 'badge', text: String(b) }) : null);
    }
    var side = h('aside', { class: 'side glass' },
      meBlock(),
      h('nav', { class: 'nav', 'aria-label': L('القائمة', 'Menu') }, sideNav.map(navBtn)),
      h('div', { class: 'foot' }, modeToggle(),
        h('button', { class: 'btn ghost sm block', style: 'margin-bottom:12px', onclick: function () { setLang(LANG === 'en' ? 'ar' : 'en'); } }, LANG === 'en' ? 'عربي' : 'English'),
        brandImg('brandimg'), credit()));
    var alerts = (D().alerts || []).length;
    var top = h('header', { class: 'topbar' }, meBlock(),
      h('div', { class: 'tools' },
        h('button', { class: 'ib lng', 'aria-label': L('اللغة', 'Language'), text: LANG === 'en' ? 'عربي' : 'EN', onclick: function () { setLang(LANG === 'en' ? 'ar' : 'en'); } }),
        h('button', { class: 'ib', 'aria-label': L('المظهر', 'Appearance'), onclick: function () { setTheme(isLight() ? 'dark' : 'light'); } }, icon(isLight() ? 'moon' : 'sun', 19)),
        S.user.role === ROLES.SUP ? h('button', { class: 'ib', 'aria-label': L('التنبيهات', 'Alerts'), onclick: function () { go('alerts'); } }, icon('bell', 19), alerts ? h('span', { class: 'dot' }) : null) : null));
    var panel = h('section', { class: 'panel glass' },
      h('div', { class: 'phead' }, h('div', null, sub ? h('div', { class: 'sub', style: 'margin:0 0 4px', text: sub }) : null, h('h1', { text: title }), opts.sub2 ? h('div', { class: 'sub', text: opts.sub2 }) : null), opts.act || null),
      body);
    var mainInner = opts.side ? h('div', { class: 'dash' }, panel, h('div', { class: 'dash-side' }, opts.side)) : panel;
    var bnav = h('nav', { class: 'bnav glass', 'aria-label': L('القائمة', 'Menu') }, mobNav.map(navBtn));
    return h('div', { class: 'app' }, side, h('main', { class: 'main' }, top, mainInner), bnav);
  }

  function render() {
    clear(root);
    if (!CFG.API_URL) { root.appendChild(h('div', { class: 'fatal' }, h('h1', { text: L('الإعداد غير مكتمل', 'Setup is not complete') }), h('p', { class: 'muted', text: L('أضف رابط الخادم في ملف config.js (API_URL).', 'Add the server URL in config.js (API_URL).') }))); return; }
    if (!S.token) { root.appendChild(loginView()); return; }
    if (S.mustChange) { root.appendChild(changePinView(true)); return; }
    var fn = VIEWS[S.view] || VIEWS[navItems()[0][0]];
    if (!VIEWS[S.view]) S.view = navItems()[0][0];
    root.appendChild(fn());
  }
  function refresh(msg) { return api('bootstrap').then(function (d) { S.data = d; render(); if (msg) toast(msg); }); }

  /* ---------------- الدخول ---------------- */
  function waveSvg(cls) {
    var s = sv('svg', { class: cls, viewBox: '0 0 520 170', 'aria-hidden': 'true' });
    var defs = sv('defs'), g = sv('linearGradient', { id: 'wv' + cls, x1: 1, y1: 0, x2: 0, y2: 0 });
    g.appendChild(sv('stop', { offset: 0, 'stop-color': '#7a71fb' })); g.appendChild(sv('stop', { offset: '.55', 'stop-color': '#5fa8ee' })); g.appendChild(sv('stop', { offset: 1, 'stop-color': '#67FFE4' }));
    defs.appendChild(g); s.appendChild(defs);
    s.appendChild(sv('path', { d: 'M60 0 L520 0 L300 110 Q250 135 200 130 Q150 125 110 90 Z', fill: 'url(#wv' + cls + ')', opacity: '.88' }));
    s.appendChild(sv('path', { d: 'M150 0 Q260 120 330 128 Q380 132 430 108 L520 66', fill: 'none', stroke: '#2E67C2', 'stroke-width': '1.2', opacity: '.7' }));
    return s;
  }
  function authLayout(title, hint, form) {
    var feats = [['cal', L('الزيارات', 'Visits'), L('موثقة بالصور ووقت الوصول', 'Photo-documented with arrival time')],
      ['clock', L('الالتزام بالمواعيد', 'On-time compliance'), L('لكل شركة وبالألوان', 'Per company, color-coded')],
      ['rep', L('التقارير', 'Reports'), L('شهرية بهوية المركز', 'Monthly, in ACE identity')]];
    var langSw = h('div', { class: 'lang' },
      h('button', { class: LANG === 'ar' ? 'on' : '', type: 'button', onclick: function () { setLang('ar'); } }, 'عربي'),
      h('button', { class: LANG === 'en' ? 'on' : '', type: 'button', onclick: function () { setLang('en'); } }, 'English'));
    return h('div', { class: 'auth' }, waveSvg('wave'),
      h('div', { class: 'auth-shell' },
        h('section', { class: 'auth-hero glass' }, brandImg('brand'),
          h('h1', null, L('متابعة عقود الصيانة', 'Maintenance contracts,'), h('br'), h('span', { class: 'grad', text: L('بكل وضوح والتزام.', 'clear and on time.') })),
          h('p', { text: L('الزيارات، والبلاغات، والتقارير، والالتزام بالمواعيد — في مكان واحد، لحظة بلحظة.', 'Visits, work orders, reports and on-time compliance — all in one place, in real time.') }),
          h('div', { class: 'feat' }, feats.map(function (f) { return h('div', null, h('span', { class: 'ci' }, icon(f[0], 18)), h('b', { text: f[1] }), h('span', { text: f[2] })); }))),
        h('section', { class: 'auth-card glass' }, langSw,
          h('h2', { text: title }), h('p', { class: 'hint', text: hint }), form,
          h('div', { class: 'auth-row' }, h('span', { class: 'sec' }, icon('lock', 14), L('اتصال آمن ومشفّر', 'Secure, encrypted connection')), modeToggle()),
          credit())));
  }
  function loginView() {
    var names = h('select', { class: 'in', id: 'loginName' }, h('option', { value: '', text: L('اختر اسمك', 'Choose your name') }));
    var pin = h('input', { class: 'in', type: 'password', inputmode: 'numeric', autocomplete: 'current-password', maxlength: '8', placeholder: '••••••', id: 'loginPin', style: 'letter-spacing:4px' });
    var form = h('form', { class: 'stack', onsubmit: function (e) {
      e.preventDefault();
      if (!names.value || !pin.value) { toast(L('اختر اسمك واكتب الرمز', 'Choose your name and enter your PIN'), true); return; }
      api('login', { userId: names.value, pin: pin.value }).then(function (r) {
        S.token = r.token; S.user = r.user; S.mustChange = !!r.mustChangePin;
        save('mc_token', r.token); save('mc_user', JSON.stringify(r.user));
        if (S.mustChange) { render(); return; }
        return refresh().then(showWhatsNew);
      }).catch(fail);
    } }, field(L('الاسم', 'Name'), names), field(L('الرمز', 'PIN'), pin), h('button', { class: 'btn big block', type: 'submit', text: L('دخول', 'Sign in') }));
    api('loginNames').then(function (list) {
      list.forEach(function (u) { names.appendChild(h('option', { value: u.id, text: u.name })); });
      var last = load('mc_last_user'); if (last) names.value = last;
    }).catch(fail);
    names.addEventListener('change', function () { save('mc_last_user', names.value); });
    return authLayout(L('تسجيل الدخول', 'Sign in'), L('اختر اسمك واكتب رمزك', 'Choose your name and enter your PIN'), form);
  }
  function changePinView(forced) {
    var o = h('input', { class: 'in', type: 'password', inputmode: 'numeric', maxlength: '8' });
    var n1 = h('input', { class: 'in', type: 'password', inputmode: 'numeric', maxlength: '8' });
    var n2 = h('input', { class: 'in', type: 'password', inputmode: 'numeric', maxlength: '8' });
    var min = [ROLES.SUP, ROLES.PROC, ROLES.MGMT].indexOf(S.user.role) !== -1 ? 6 : 4;
    var form = h('form', { class: 'stack', onsubmit: function (e) {
      e.preventDefault();
      if (n1.value !== n2.value) { toast(L('الرمز الجديد غير متطابق', 'New PINs do not match'), true); return; }
      api('changePin', { oldPin: o.value, newPin: n1.value }).then(function (r) {
        S.token = r.token; save('mc_token', r.token); S.mustChange = false;
        return refresh(L('تم تغيير الرمز', 'PIN changed')).then(forced ? showWhatsNew : null);
      }).catch(fail);
    } },
      forced ? h('div', { class: 'note', text: L('لحمايتك، غيّر الرمز المؤقت قبل استخدام النظام.', 'For your safety, change the temporary PIN before using the system.') }) : null,
      field(L('الرمز الحالي', 'Current PIN'), o), field(L('الرمز الجديد (' + min + ' إلى 8 أرقام)', 'New PIN (' + min + ' to 8 digits)'), n1), field(L('تأكيد الرمز الجديد', 'Confirm new PIN'), n2),
      h('p', { class: 'muted small', style: 'margin:0', text: L('تجنب الرموز السهلة مثل 1111 أو 1234 أو تاريخ ميلادك.', 'Avoid easy PINs like 1111, 1234 or your birth date.') }),
      h('button', { class: 'btn big block', type: 'submit', text: L('حفظ الرمز', 'Save PIN') }),
      forced ? h('button', { class: 'btn ghost block', type: 'button', text: L('خروج', 'Sign out'), onclick: function () { logout(); } }) : null);
    if (!forced) return h('div', { class: 'card' }, form);
    return authLayout(L('تغيير الرمز المؤقت', 'Change temporary PIN'), L('أهلاً ' + S.user.name + '، اختر رمزاً جديداً خاصاً بك', 'Welcome ' + S.user.name + ', choose your own new PIN'), form);
  }
  function logout(silent) {
    S.token = null; S.user = null; S.data = null; S.view = null; S.mustChange = false;
    save('mc_token', null); save('mc_user', null);
    render(); if (silent) toast(L('انتهت الجلسة، سجّل الدخول من جديد', 'Session ended, please sign in again'), true);
  }
  function showWhatsNew() {
    var v = CFG.VERSION || '';
    if (!v || load('mc_seen_version') === v) return;
    save('mc_seen_version', v);
    var list = LANG === 'en' ? (CFG.WHATS_NEW_EN || CFG.WHATS_NEW || []) : (CFG.WHATS_NEW || []);
    var close = sheet(L('وش الجديد · الإصدار ', "What's new · v") + v, h('div', { class: 'stack' },
      h('div', { class: 'card stack-sm' }, list.map(function (t) { return h('div', { text: '• ' + t }); })),
      credit(),
      h('button', { class: 'btn block', text: L('تمام', 'OK'), onclick: function () { close(); } })));
  }

  /* ---------------- الرسوم ---------------- */
  function ringSvg(f, size, on) {
    var r = size / 2 - 3, C = 2 * Math.PI * r, s = sv('svg', { width: size, height: size, viewBox: '0 0 ' + size + ' ' + size, 'aria-hidden': 'true' });
    var col = on ? '#67FFE4' : (f >= 1 ? '#22C55E' : f > 0 ? '#F59E0B' : 'transparent');
    s.appendChild(sv('circle', { cx: size / 2, cy: size / 2, r: r, fill: 'none', stroke: on ? 'rgba(255,255,255,.22)' : (isLight() ? '#ECEAF2' : 'rgba(255,255,255,.08)'), 'stroke-width': 3.5 }));
    s.appendChild(sv('circle', { cx: size / 2, cy: size / 2, r: r, fill: 'none', stroke: col, 'stroke-width': 3.5, 'stroke-linecap': 'round', 'stroke-dasharray': (C * f) + ' ' + C, transform: 'rotate(-90 ' + size / 2 + ' ' + size / 2 + ')' }));
    return s;
  }
  function lineChart(points, target) {
    // points: [{label, v}] من الأقدم للأحدث — يُرسم من اليمين لليسار في العربي
    var W = 520, H = 180, s = sv('svg', { class: 'chart', viewBox: '0 0 ' + W + ' ' + H, role: 'img', 'aria-label': L('الالتزام بالمواعيد', 'On-time compliance') });
    var rtl = LANG !== 'en', n = points.length, ac = isLight() ? '#5148D6' : '#A29CFF', mu = isLight() ? '#8A8FA0' : 'rgba(255,255,255,.45)';
    function xs(i) { var step = n > 1 ? 470 / (n - 1) : 0; return rtl ? 495 - i * step : 25 + i * step; }
    function ys(v) { return 140 - (Math.max(50, Math.min(100, v)) - 50) * 2.4; }
    var defs = sv('defs'), lg = sv('linearGradient', { id: 'lcg', x1: 0, y1: 0, x2: 0, y2: 1 });
    lg.appendChild(sv('stop', { offset: 0, 'stop-color': ac, 'stop-opacity': '.35' })); lg.appendChild(sv('stop', { offset: 1, 'stop-color': ac, 'stop-opacity': '0' }));
    defs.appendChild(lg); s.appendChild(defs);
    s.appendChild(sv('line', { x1: 20, x2: 500, y1: ys(target), y2: ys(target), stroke: '#22C55E', 'stroke-dasharray': '5 5', opacity: '.7' }));
    s.appendChild(sv('text', { x: rtl ? 22 : 498, y: ys(target) - 6, fill: '#22C55E', 'font-size': 10, 'text-anchor': rtl ? 'start' : 'end' }, L('الهدف ', 'Target ') + target + '%'));
    var pts = []; points.forEach(function (p, i) { if (p.v !== null) pts.push([xs(i), ys(p.v), p.v]); });
    if (pts.length) {
      var d = 'M' + pts[0][0] + ',' + pts[0][1];
      for (var i = 1; i < pts.length; i++) { var cx = (pts[i - 1][0] + pts[i][0]) / 2; d += ' C' + cx + ',' + pts[i - 1][1] + ' ' + cx + ',' + pts[i][1] + ' ' + pts[i][0] + ',' + pts[i][1]; }
      if (pts.length > 1) s.appendChild(sv('path', { d: d + ' L' + pts[pts.length - 1][0] + ',150 L' + pts[0][0] + ',150 Z', fill: 'url(#lcg)' }));
      s.appendChild(sv('path', { d: d, fill: 'none', stroke: ac, 'stroke-width': 3 }));
      var last = pts[pts.length - 1];
      s.appendChild(sv('circle', { cx: last[0], cy: last[1], r: 6, fill: '#fff', stroke: ac, 'stroke-width': 3 }));
      s.appendChild(sv('rect', { x: last[0] - 24, y: last[1] - 34, width: 48, height: 22, rx: 8, fill: isLight() ? '#1F1B4D' : 'rgba(255,255,255,.92)' }));
      s.appendChild(sv('text', { x: last[0], y: last[1] - 19, 'font-size': 12, 'font-weight': 700, 'text-anchor': 'middle', fill: isLight() ? '#fff' : '#1d1a16' }, last[2] + '%'));
    } else {
      s.appendChild(sv('text', { x: W / 2, y: 90, fill: mu, 'font-size': 13, 'text-anchor': 'middle' }, L('لا توجد زيارات مستحقة بعد', 'No due visits yet')));
    }
    points.forEach(function (p, i) { if (n <= 6 || i % 2 === (n - 1) % 2) s.appendChild(sv('text', { x: xs(i), y: 172, fill: mu, 'font-size': 10, 'text-anchor': 'middle' }, p.label)); });
    return s;
  }
  function gaugeSvg(segs) {
    var s = sv('svg', { viewBox: '0 0 240 130', 'aria-hidden': 'true' }), R = 100, a0 = Math.PI;
    s.appendChild(sv('path', { d: 'M20,120 A100,100 0 0 1 220,120', fill: 'none', stroke: isLight() ? '#E8E6EF' : 'rgba(255,255,255,.08)', 'stroke-width': 18, 'stroke-linecap': 'round' }));
    var tot = 0; segs.forEach(function (x) { tot += x[1]; });
    segs.forEach(function (x) {
      if (!x[1]) return;
      var a1 = a0 + Math.PI * (x[1] / Math.max(tot, 1));
      s.appendChild(sv('path', { d: 'M' + (120 + R * Math.cos(a0)) + ',' + (120 + R * Math.sin(a0)) + ' A100,100 0 0 1 ' + (120 + R * Math.cos(a1 - .03)) + ',' + (120 + R * Math.sin(a1 - .03)), fill: 'none', stroke: x[0], 'stroke-width': 18, 'stroke-linecap': 'round' }));
      a0 = a1;
    });
    return s;
  }
  function pctClass(p) { return p === null ? 'g-ok' : p >= 90 ? 'g-ok' : p >= 85 ? 'g-wa' : 'g-ba'; }

  /* ---------------- نظرة عامة (المشرف والإدارة) ---------------- */
  function homeView() {
    var d = D(), now = new Date(), y = now.getFullYear(), m = now.getMonth();
    var isSup = S.user.role === ROLES.SUP;
    var cur = monthRange(y, m), prev = monthRange(m === 0 ? y - 1 : y, m === 0 ? 11 : m - 1);
    var vs = visitStats(cur[0], cur[1]), pv = visitStats(prev[0], prev[1]);
    var allMonth = (d.visits || []).filter(function (v) { var p = toDate(v.plannedDate); return p && p >= cur[0] && p < cur[1] && v.status !== 'ملغاة'; });
    var urg = urgentAvgHours(cur[0], cur[1]), urgP = urgentAvgHours(prev[0], prev[1]);
    var lateNow = (d.visits || []).filter(function (v) { return v.status === 'متأخرة'; }).length;
    function delta(a, b, unit, invert) {
      if (a === null || b === null || a === undefined || b === undefined) return null;
      var x = Math.round((a - b) * 10) / 10; if (!x) return null;
      var good = invert ? x < 0 : x > 0;
      return h('em', { class: good ? 'up' : 'dn', text: (x > 0 ? '+' : '−') + Math.abs(x) + (unit || '') });
    }
    function kTile(ic, label, val, small, em, onclick) {
      return h('button', { class: 'tile k', onclick: onclick }, h('span', { class: 'kl' }, icon(ic, 15), label), h('b', null, val, small ? h('small', { text: small }) : null), em);
    }
    var kp = h('div', { class: 'kp' },
      kTile('cal', L('زيارات هذا الشهر', 'Visits this month'), String(vs.done), '/ ' + allMonth.length, null, function () { go('visits'); }),
      kTile('clock', L('الالتزام بالمواعيد', 'On-time compliance'), vs.pct === null ? '—' : String(vs.pct), vs.pct === null ? '' : '%', delta(vs.pct, pv.pct, '%'), function () { go('kpis'); }),
      kTile('wo', L('استجابة العاجل', 'Urgent response'), urg === null ? '—' : String(urg), urg === null ? '' : L('ساعة', 'hrs'), delta(urg, urgP, '', true), function () { go('orders', 'urgent'); }),
      kTile('alert', L('زيارات متأخرة', 'Late visits'), String(lateNow), L('زيارة', 'visits'), lateNow ? h('em', { class: 'dn', text: L('تحتاج متابعة', 'Follow up') }) : null, function () { go('visits', 'late'); }));

    // شريط الأسبوع
    var ws = startDay(now); ws.setDate(ws.getDate() - ws.getDay());
    var week = h('div', { class: 'days' });
    for (var i = 0; i < 7; i++) {
      (function (dd) {
        var dayV = (d.visits || []).filter(function (v) { return sameDay(v.plannedDate, dd) && v.status !== 'ملغاة'; });
        var done = dayV.filter(isDone).length, on = sameDay(dd, now);
        week.appendChild(h('button', { class: 'tile day' + (on ? ' on' : ''), onclick: function () { go('visits', 'week'); } },
          h('span', { text: DAY(dd.getDay()) }), h('div', { class: 'c' }, ringSvg(dayV.length ? done / dayV.length : 0, 46, on), h('b', { text: String(dd.getDate()) })),
          h('small', { text: dayV.length ? done + '/' + dayV.length + ' ' + L('زيارات', 'visits') : '—' })));
      })(new Date(ws.getTime() + i * 864e5));
    }

    // الرسم السنوي
    var pts = [];
    for (var k = S.range - 1; k >= 0; k--) {
      var mm = new Date(y, m - k, 1), r = monthRange(mm.getFullYear(), mm.getMonth()), st = visitStats(r[0], r[1]);
      pts.push({ label: MON(mm.getMonth()), v: st.pct });
    }
    var avgN = 0, avgS = 0; pts.forEach(function (p) { if (p.v !== null) { avgN++; avgS += p.v; } });
    var chartCard = h('div', { class: 'tile card' },
      h('div', { class: 'ct' }, h('div', null, h('h3', { text: L('الالتزام بالمواعيد', 'On-time compliance') }),
        h('div', { class: 'bignum' }, avgN ? Math.round(avgS / avgN) + '%' : '—', h('small', { text: L('زيارات في موعدها · آخر ' + S.range + ' شهر', 'visits on time · last ' + S.range + ' months') }))),
        h('div', { class: 'seg' }, [[6, L('6 أشهر', '6 mo')], [12, L('12 شهر', '12 mo')]].map(function (o) { return h('button', { class: S.range === o[0] ? 'on' : '', onclick: function () { S.range = o[0]; render(); } }, o[1]); }))),
      lineChart(pts, 95));

    // زيارات اليوم والقادمة
    var today = (d.visits || []).filter(function (v) { return sameDay(v.plannedDate, now) && v.status !== 'ملغاة'; });
    var upcoming = (d.visits || []).filter(function (v) { var p = toDate(v.plannedDate); return p && p > startDay(new Date(now.getTime() + 864e5)) - 1 && v.status === 'مجدولة'; })
      .sort(function (a, b) { return toDate(a.plannedDate) - toDate(b.plannedDate); }).slice(0, Math.max(0, 4 - today.length));
    function tlRow(v, isToday) {
      var c = contract(v.contractId), kind, txt, dot;
      if (isDone(v)) { kind = onTime(v) ? 'ok' : 'warn'; txt = onTime(v) ? L('منفذة في وقتها', 'Done on time') : L('منفذة متأخرة', 'Done late'); dot = '#22C55E'; }
      else if (v.status === 'جارية') { kind = 'warn'; txt = L('جارية الآن', 'In progress'); dot = '#F59E0B'; }
      else if (isToday) { kind = 'warn'; txt = L('لم يصل بعد', 'Not arrived yet'); dot = '#F59E0B'; }
      else { kind = 'p'; txt = L('قادمة', 'Upcoming'); dot = '#8B83FF'; }
      return h('div', { class: 'v click', onclick: function () { visitSheet(v); } },
        h('span', { class: 'tm', text: isToday ? (v.checkIn ? fTime(v.checkIn) : L('اليوم', 'Today')) : DAY(toDate(v.plannedDate).getDay()) }),
        h('span', { class: 'dotc', style: 'background:' + dot }),
        h('div', { class: 'grow' }, h('b', { text: c ? c.title : L('زيارة', 'Visit') }), h('span', { class: 's', text: coShort(v.companyId) + (v.checkIn ? L(' · وصل ', ' · arrived ') + fTime(v.checkIn) : '') + (v.photosAfter ? L(' · صور قبل/بعد', ' · before/after photos') : '') })),
        chip(txt, kind));
    }
    var tlCard = h('div', { class: 'tile card' },
      h('div', { class: 'ct' }, h('div', null, h('h3', { text: L('زيارات اليوم', "Today's visits") }), h('p', { text: L('مباشر من الشركات', 'Live from companies') })),
        chip(today.filter(isDone).length + L(' من ', ' of ') + today.length, 'p')),
      today.length || upcoming.length ? h('div', { class: 'tl', style: 'margin-top:8px' }, today.map(function (v) { return tlRow(v, true); }), upcoming.map(function (v) { return tlRow(v, false); }))
        : h('div', { class: 'empty', text: L('لا توجد زيارات اليوم', 'No visits today') }));

    // التزام الشركات (آخر 90 يوم)
    var q0 = new Date(now.getTime() - 90 * 864e5);
    var kco = {}; ((d.kpis || {}).companies || []).forEach(function (c) { kco[c.companyId] = c; });
    var rows = (d.companies || []).map(function (c) {
      var st = visitStats(q0, new Date(now.getTime() + 1), c.id);
      var p = st.pct !== null ? st.pct : (kco[c.id] ? kco[c.id].visitCompliance : null);
      return { c: c, p: p };
    });
    var barsCard = h('div', { class: 'tile card' },
      h('div', { class: 'ct' }, h('div', null, h('h3', { text: L('التزام الشركات بالمواعيد', 'Company on-time compliance') }), h('p', { text: L('الزيارات في وقتها · آخر 90 يوم', 'Visits on time · last 90 days') })), chip(L('الهدف 95%', 'Target 95%'), 'ok')),
      h('div', { class: 'bars' }, rows.map(function (r) {
        return h('div', { class: 'b' }, h('span', { text: coShort(r.c.id) }), h('i', null, h('em', { class: pctClass(r.p), style: 'width:' + (r.p === null ? 0 : r.p) + '%' })), h('b', { text: r.p === null ? '—' : r.p + '%' }));
      })));

    var body = h('div', { class: 'stack' }, kp,
      h('div', null, h('div', { class: 'wkh' }, h('h3', null, L('زيارات الأسبوع', "This week's visits"), h('span', { class: 'muted small', style: 'font-weight:500', text: ' · ' + fDate(ws).replace(/ \d{4}$/, '') + ' – ' + fDate(new Date(ws.getTime() + 6 * 864e5)) }))), week),
      h('div', { class: 'dash2' }, chartCard, tlCard), barsCard);

    // العمود الجانبي
    var wr = woRespStats(cur[0], cur[1]), iq = inqStats(cur[0], cur[1]);
    var gauge = h('div', { class: 'glass' },
      h('div', { class: 'ct' }, h('h3', { text: L('الالتزام العام هذا الشهر', 'Overall compliance this month') }), delta(vs.pct, pv.pct, '%') ? chip((vs.pct - pv.pct > 0 ? '+' : '−') + Math.abs(vs.pct - pv.pct) + '%', vs.pct >= pv.pct ? 'ok' : 'bad') : null),
      h('div', { class: 'gauge' }, gaugeSvg([['#8B83FF', vs.onTime], ['#2DD4BF', wr.ok], ['#F472B6', iq.ok], ['#FBBF24', vs.late]]),
        h('div', { class: 'vv' }, h('b', { text: vs.pct === null ? '—' : vs.pct + '%' }), h('span', { class: 'muted small', text: L('الهدف 95%', 'Target 95%') }))),
      h('div', { class: 'leg' },
        h('div', null, h('i', { style: 'background:#8B83FF' }), L('زيارات في موعدها', 'Visits on time'), h('b', { text: vs.onTime + ' / ' + vs.due })),
        h('div', null, h('i', { style: 'background:#2DD4BF' }), L('بلاغات استُجيب لها في وقتها', 'Orders answered on time'), h('b', { text: wr.ok + ' / ' + wr.due })),
        h('div', null, h('i', { style: 'background:#F472B6' }), L('استفسارات رُدّ عليها', 'Inquiries answered'), h('b', { text: iq.ok + ' / ' + iq.due })),
        h('div', null, h('i', { style: 'background:#FBBF24' }), L('زيارات متأخرة / فائتة', 'Late / missed visits'), h('b', { text: String(vs.late) }))));
    var reps = h('div', { class: 'glass' },
      h('div', { class: 'ct' }, h('h3', { text: L('التقارير', 'Reports') }), h('span', { class: 'muted small', text: L('جاهزة للطباعة وPDF', 'Print & PDF ready') })),
      reportButtons(),
      h('button', { class: 'btn big block', style: 'margin-top:12px;border-radius:999px', onclick: function () { monthReport(y, m); } }, L('إنشاء تقرير الشهر', 'Create this month’s report')));
    var side = [gauge, reps];
    if (isSup) {
      var dec = [];
      pendingApprovals().forEach(function (w) { dec.push([catIcon(w.category), L('بلاغ: ', 'Report: ') + woTitle(w), L('فريق الصيانة · ', 'Maintenance team · ') + tr(w.priority), L('اعتماد', 'Approve'), function () { woSheet(w); }]); });
      visitsToApprove().forEach(function (v) { dec.push(['cam', L('زيارة منفذة — ', 'Visit done — ') + contractTitle(v.contractId), coShort(v.companyId) + ' · ' + fDay(v.plannedDate), L('اعتماد', 'Approve'), function () { visitSheet(v); }]); });
      (d.visits || []).filter(function (v) { var p = toDate(v.plannedDate); return v.status === 'متأخرة' && p && p > new Date(now.getTime() - 30 * 864e5); }).slice(0, 3).forEach(function (v) { dec.push(['esc', L('تأخر زيارة ', 'Late visit: ') + contractTitle(v.contractId), coShort(v.companyId) + ' · ' + fDay(v.plannedDate), L('تصعيد', 'Escalate'), function () { visitSheet(v); }]); });
      side.push(h('div', { class: 'glass dc' },
        h('div', { class: 'ct', style: 'margin-bottom:6px' }, h('h3', { text: L('يحتاج قرارك', 'Needs your decision') }), dec.length ? chip(String(dec.length), 'bad') : null),
        dec.length ? h('div', null, dec.slice(0, 8).map(function (x) {
          return h('div', { class: 'li click', onclick: x[4] }, h('span', { class: 'ei' }, icon(x[0], 17)), h('div', { class: 'grow' }, h('b', { text: x[1] }), h('span', { class: 's', text: x[2] })), h('button', { class: 'btn sm', text: x[3] }));
        })) : h('div', { class: 'empty', text: L('ما فيه شي يحتاج قرارك الحين 👌', 'Nothing needs your decision right now 👌') })));
    }
    var hr = now.getHours();
    var greet = hr < 12 ? L('صباح الخير، ', 'Good morning, ') : L('مساء الخير، ', 'Good evening, ');
    var subline = fDay(now) + ' · ' + today.length + L(' زيارات اليوم', ' visits today') + (isSup ? ' · ' + pendingApprovals().length + L(' بلاغات بانتظار اعتمادك', ' reports awaiting you') : '');
    var act = isSup ? h('button', { class: 'btn', onclick: newWoSheet }, icon('plus', 18), L('أمر عمل جديد', 'New work order')) : null;
    return shell(greet + firstName() + ' 👋', null, body, { side: side, sub2: subline, act: act });
  }
  function reportButtons() {
    var now = new Date();
    return h('div', { class: 'reps' },
      [['pdf', L('تقرير شهري', 'Monthly report'), L('للإدارة · PDF', 'For management · PDF'), '#5148D6', function () { monthReport(now.getFullYear(), now.getMonth()); }],
        ['co', L('تقرير شركة', 'Company report'), L('زيارات + التزام', 'Visits + compliance'), '#0E9F9A', function () { go('reports'); }],
        ['clock', L('الزيارات المتأخرة', 'Late visits'), L('حسب الشركة', 'By company'), '#D97706', function () { lateReport(now.getFullYear(), now.getMonth()); }],
        ['xls', L('تصدير Excel', 'Export Excel'), L('كل البيانات', 'All data'), '#16A34A', function () { exportCsv(); }]].map(function (r) {
        return h('button', { class: 'rp', onclick: r[4] }, h('span', { style: 'background:' + r[3] }, icon(r[0], 17)), r[1], h('small', { text: r[2] }));
      }));
  }

  /* ---------------- أوامر العمل ---------------- */
  function woStep(st) {
    if (st === WO.PENDING) return 1; if (st === WO.NEW || st === WO.WAIT_C) return 2; if (st === WO.PROG || st === WO.PARTS) return 3;
    if (st === WO.VERIFY) return 4; if (st === WO.CLOSED) return 5; return 0;
  }
  function ordersView() {
    var r = S.user.role, list = (D().workOrders || []).slice().reverse();
    var filter = S.param || 'open';
    var tabs = [['open', L('المفتوحة', 'Open')], ['urgent', L('العاجلة', 'Urgent')], ['late', L('المتأخرة', 'Late')], ['closed', L('المغلقة', 'Closed')]];
    var f = list.filter(function (w) {
      if (filter === 'closed') return w.status === WO.CLOSED || w.status === WO.REJECTED;
      if (w.status === WO.CLOSED || w.status === WO.REJECTED) return r === ROLES.TEAM && filter === 'open';
      if (filter === 'urgent') return w.priority === 'عاجل';
      if (filter === 'late') return w.overdue;
      return true;
    });
    var tabBar = h('div', { class: 'tabs', role: 'tablist' }, tabs.map(function (t) { return h('button', { class: filter === t[0] ? 'on' : '', onclick: function () { go('orders', t[0]); } }, t[1]); }));
    var content;
    if (r === ROLES.SUP && filter !== 'closed') {
      var cols = [[L('بانتظار الاعتماد', 'Awaiting approval'), [WO.PENDING, WO.NEW]], [L('بانتظار المقاول', 'Waiting for contractor'), [WO.WAIT_C]], [L('قيد التنفيذ', 'In progress'), [WO.PROG, WO.PARTS]], [L('بانتظار التحقق', 'To verify'), [WO.VERIFY]]];
      content = h('div', { class: 'board' }, cols.map(function (c) {
        var items = f.filter(function (w) { return c[1].indexOf(w.status) !== -1; });
        return h('div', { class: 'col' }, h('div', { class: 'row' }, h('b', { text: c[0] }), h('span', { class: 'cnt', text: String(items.length) })),
          items.length ? items.map(woCard) : h('div', { class: 'muted small', style: 'padding:6px 4px', text: L('لا يوجد', 'None') }));
      }));
    } else {
      content = f.length ? h('div', { class: 'stack-sm' }, f.map(woCard)) : h('div', { class: 'tile empty', text: L('لا توجد أوامر عمل هنا', 'No work orders here') });
    }
    var act = r === ROLES.SUP ? h('button', { class: 'btn', onclick: newWoSheet }, icon('plus', 18), L('أمر عمل جديد', 'New work order')) :
      r === ROLES.TEAM ? h('button', { class: 'btn', onclick: function () { go('report'); } }, icon('plus', 18), L('بلاغ جديد', 'New report')) : null;
    var title = r === ROLES.TEAM ? L('بلاغاتي', 'My reports') : r === ROLES.REP ? L('بلاغات شركتك', 'Your company orders') : L('أوامر العمل', 'Work orders');
    var sub = r === ROLES.TEAM ? L('تقدر تتابع كل بلاغ لين ينقفل', 'You can follow each report until it is closed') : L('من البلاغ حتى التحقق من الإنجاز', 'From report to verified completion');
    return shell(title, null, h('div', { class: 'stack' }, r === ROLES.TEAM ? null : tabBar, content), { sub2: sub, act: act });
  }
  function woCard(w) {
    var step = woStep(w.status), prog = h('div', { class: 'prog' });
    for (var i = 1; i <= 5; i++) prog.appendChild(h('i', { class: i <= step ? 'd' : '' }));
    var stTxt = w.overdue ? L('تجاوز مهلة الاستجابة', 'Response overdue') : tr(w.status);
    return h('button', { class: 'wo', onclick: function () { woSheet(w); } },
      h('div', { class: 'ttl' }, h('span', { class: 'ei' }, icon(catIcon(w.category), 19)),
        h('div', { class: 'grow' }, h('span', { class: 't', text: woTitle(w) }), h('span', { class: 'muted small', style: 'margin:2px 0 0', text: (w.companyId ? coShort(w.companyId) + ' · ' : '') + bName(w.buildingId) + ' · ' + fDT(w.createdAt) })),
        w.priority === 'عاجل' ? chip(tr('عاجل'), 'bad') : null),
      h('div', { style: 'margin-top:8px' }, chip(stTxt, w.overdue ? 'bad' : woKind(w.status)),
        w.responseDue && !w.respondedAt && !w.overdue && w.status !== WO.CLOSED ? h('span', { class: 'muted small', style: 'margin-inline-start:6px', text: L('الاستجابة قبل ', 'Respond by ') + fDT(w.responseDue) }) : null),
      prog);
  }
  function woSheet(w) {
    var r = S.user.role, body = h('div', { class: 'stack' });
    body.appendChild(h('div', { class: 'tile card stack-sm' },
      h('div', { class: 'row', style: 'justify-content:flex-start' }, chip(tr(w.status), woKind(w.status)), chip(tr(w.priority || 'عادي'), w.priority === 'عاجل' ? 'bad' : 'grey')),
      w.details ? h('div', { text: w.details }) : null,
      h('div', { class: 'muted small', text: L('المبنى: ', 'Building: ') + bName(w.buildingId) + (w.location ? ' · ' + w.location : '') }),
      w.category ? h('div', { class: 'muted small', text: L('نوع العطل: ', 'Type: ') + tr(w.category) }) : null,
      w.companyId ? h('div', { class: 'muted small', text: L('الشركة: ', 'Company: ') + coName(w.companyId) + (w.contractId && contract(w.contractId) ? ' · ' + contract(w.contractId).title : '') }) : null,
      h('div', { class: 'muted small', text: L('وقت البلاغ: ', 'Reported: ') + fDT(w.createdAt) }),
      w.responseDue ? h('div', { class: 'muted small', text: L('مهلة الاستجابة: ', 'Response due: ') + fDT(w.responseDue) + (w.respondedAt ? L(' · استجابت ', ' · responded ') + fDT(w.respondedAt) : '') }) : null,
      w.completedAt ? h('div', { class: 'muted small', text: L('الإنجاز: ', 'Completed: ') + fDT(w.completedAt) }) : null,
      w.photos && w.photos.length ? h('div', { class: 'muted small', text: L('الصور المرفقة: ', 'Photos: ') + w.photos.length }) : null,
      w.notes ? h('div', { class: 'note', text: w.notes }) : null));
    var close;
    if (r === ROLES.SUP) {
      if (w.status === WO.PENDING) {
        var co = select([['', L('اختر الشركة المسؤولة', 'Choose the responsible company')]].concat((D().companies || []).map(function (c) { return [c.id, c.name + ' — ' + c.specialty]; })), w.companyId);
        var pr = select([['عاجل', L('عاجل · 4 ساعات', 'Urgent · 4 hours')], ['عادي', L('عادي · 48 ساعة', 'Normal · 48 hours')]], w.priority);
        var reason = h('input', { class: 'in', placeholder: L('سبب الرفض (اختياري)', 'Reason (optional)') });
        body.appendChild(h('div', { class: 'stack' }, field(L('الشركة', 'Company'), co), field(L('الأولوية', 'Priority'), pr),
          h('button', { class: 'btn big block', text: L('اعتماد وتحويل للشركة', 'Approve and send to company'), onclick: function () {
            if (!co.value) { toast(L('اختر الشركة', 'Choose the company'), true); return; }
            api('woApprove', { id: w.id, companyId: co.value, priority: pr.value }).then(function () { close(); return refresh(L('تم الاعتماد والتحويل', 'Approved and sent')); }).catch(fail);
          } }), field(L('رفض البلاغ', 'Reject report'), reason),
          h('button', { class: 'btn ghost block', text: L('رفض', 'Reject'), onclick: function () { api('woReject', { id: w.id, reason: reason.value }).then(function () { close(); return refresh(L('تم الرفض', 'Rejected')); }).catch(fail); } })));
      } else if (w.status !== WO.CLOSED && w.status !== WO.REJECTED) {
        var acts = h('div', { class: 'btns' });
        if (w.status === WO.VERIFY) acts.appendChild(h('button', { class: 'btn green', text: L('تحقق واعتمد الإغلاق', 'Verify and close'), onclick: function () { api('woVerifyClose', { id: w.id }).then(function () { close(); return refresh(L('تم الإغلاق', 'Closed')); }).catch(fail); } }));
        if (w.companyId) {
          acts.appendChild(h('button', { class: 'btn ghost', text: L('استفسار للشركة', 'Ask the company'), onclick: function () { close(); inquirySheet('أمر عمل', w.id); } }));
          acts.appendChild(h('button', { class: 'btn ghost', text: L('تصعيد للمشتريات', 'Escalate to procurement'), onclick: function () { close(); escalateSheet('أمر عمل', w.id); } }));
        }
        body.appendChild(acts);
        body.appendChild(statusUpdater(w, [WO.NEW, WO.WAIT_C, WO.PROG, WO.PARTS, WO.VERIFY], function () { close(); }));
      }
    } else if (r === ROLES.REP && [WO.WAIT_C, WO.PROG, WO.PARTS, WO.NEW].indexOf(w.status) !== -1) {
      body.appendChild(statusUpdater(w, [WO.PROG, WO.PARTS, WO.VERIFY], function () { close(); }, true));
    }
    close = sheet(woTitle(w), body);
  }
  function statusUpdater(w, statuses, done, withPhoto) {
    var st = select(statuses.map(function (s) { return [s, s === WO.VERIFY && withPhoto ? L('أنهيت العمل (بانتظار التحقق)', 'Work finished (to verify)') : tr(s)]; }), statuses.indexOf(w.status) !== -1 ? w.status : statuses[0]);
    var note = h('textarea', { class: 'in', placeholder: L('ملاحظة (اختياري)', 'Note (optional)') });
    var photos = [];
    return h('div', { class: 'tile card stack' }, h('h3', { text: L('تحديث الحالة', 'Update status') }), field(L('الحالة', 'Status'), st), field(L('ملاحظة', 'Note'), note),
      withPhoto ? photoGrid(L('صورة العمل', 'Work photo'), photos, 3) : null,
      h('button', { class: 'btn block', text: L('حفظ', 'Save'), onclick: function () {
        api('woUpdate', { id: w.id, status: st.value, note: note.value, photos: photos }).then(function () { done(); return refresh(L('تم التحديث', 'Updated')); }).catch(fail);
      } }));
  }
  function newWoSheet() {
    var title = h('input', { class: 'in', placeholder: L('مثال: تسريب مكيف', 'e.g. A/C leak') });
    var details = h('textarea', { class: 'in', placeholder: L('تفاصيل العطل', 'Details') });
    var b = select([['', L('اختر المبنى', 'Choose building')]].concat((D().buildings || []).map(function (x) { return [x.id, tr(x.name)]; })));
    var loc = h('input', { class: 'in', placeholder: L('الغرفة أو الموقع', 'Room or location') });
    var co = select([['', L('بدون (داخلي)', 'None (internal)')]].concat((D().companies || []).map(function (c) { return [c.id, c.name + ' — ' + c.specialty]; })));
    var pr = select([['عادي', L('عادي · 48 ساعة', 'Normal · 48 hours')], ['عاجل', L('عاجل · 4 ساعات', 'Urgent · 4 hours')]]);
    var type = select([['تصحيحية', tr('تصحيحية')], ['وقائية', tr('وقائية')], ['طارئة', tr('طارئة')]]);
    var photos = [];
    var close = sheet(L('أمر عمل جديد', 'New work order'), h('div', { class: 'stack' }, field(L('العنوان', 'Title'), title), field(L('التفاصيل', 'Details'), details), field(L('المبنى', 'Building'), b), field(L('الموقع', 'Location'), loc),
      field(L('الشركة المسؤولة', 'Responsible company'), co), field(L('الأولوية', 'Priority'), pr), field(L('التصنيف', 'Type'), type), photoGrid(L('صورة (اختياري)', 'Photo (optional)'), photos, 3),
      h('button', { class: 'btn big block', text: L('حفظ', 'Save'), onclick: function () {
        if (!title.value) { toast(L('اكتب العنوان', 'Write the title'), true); return; }
        api('woCreate', { title: title.value, details: details.value, buildingId: b.value, location: loc.value, companyId: co.value, priority: pr.value, type: type.value, photos: photos })
          .then(function () { close(); return refresh(L('تم إنشاء أمر العمل', 'Work order created')); }).catch(fail);
      } })));
  }

  /* ---------------- بلاغ فريق الصيانة ---------------- */
  function reportView() {
    var st = { cat: '', pri: 'عادي' };
    var tiles = h('div', { class: 'tiles' });
    function drawTiles() {
      clear(tiles);
      CATS.forEach(function (c) {
        tiles.appendChild(h('button', { type: 'button', class: 'tile opt' + (st.cat === c[0] ? ' on' : ''), 'aria-pressed': st.cat === c[0] ? 'true' : 'false', onclick: function () { st.cat = c[0]; drawTiles(); } }, icon(c[1], 22), tr(c[0])));
      });
    }
    drawTiles();
    var pri = h('div', { class: 'pri' });
    function drawPri() {
      clear(pri);
      pri.appendChild(h('button', { type: 'button', class: st.pri === 'عادي' ? 'on-p' : '', onclick: function () { st.pri = 'عادي'; drawPri(); } }, h('b', { text: tr('عادي') }), h('span', { text: L('خلال 48 ساعة', 'within 48 hours') })));
      pri.appendChild(h('button', { type: 'button', class: st.pri === 'عاجل' ? 'on-bad' : '', onclick: function () { st.pri = 'عاجل'; drawPri(); } }, h('b', { text: tr('عاجل') }), h('span', { text: L('خلال 4 ساعات', 'within 4 hours') })));
    }
    drawPri();
    var b = select([['', L('اختر المبنى', 'Choose building')]].concat((D().buildings || []).map(function (x) { return [x.id, tr(x.name)]; })));
    var loc = h('input', { class: 'in', placeholder: L('مثال: دورات مياه الدور الأرضي', 'e.g. Ground floor toilets') });
    var details = h('textarea', { class: 'in', style: 'min-height:70px', placeholder: L('وصف مختصر (اختياري)', 'Short description (optional)') });
    var photos = [];
    var form = h('div', { class: 'stack' }, tiles,
      h('div', null, h('span', { class: 'lbl', text: L('الموقع', 'Location') }), h('div', { class: 'stack-sm' }, b, loc)),
      h('div', null, h('span', { class: 'lbl', text: L('الأولوية', 'Priority') }), pri),
      h('div', null, h('span', { class: 'lbl', text: L('الصورة', 'Photo') }), photoGrid(L('صورة العطل', 'Problem photo'), photos, 3)),
      details,
      h('button', { class: 'btn big block', text: L('إرسال البلاغ', 'Send report'), onclick: function () {
        if (!st.cat) { toast(L('اختر نوع المشكلة', 'Choose the problem type'), true); return; }
        if (!b.value) { toast(L('اختر المبنى', 'Choose the building'), true); return; }
        api('woCreate', { category: st.cat, title: st.cat + ' · ' + (loc.value || bName(b.value)), buildingId: b.value, location: loc.value, priority: st.pri, details: details.value, photos: photos })
          .then(function () { return refresh(L('تم إرسال البلاغ للمشرف', 'Report sent to the supervisor')); }).then(function () { go('orders'); }).catch(fail);
      } }),
      h('p', { class: 'muted small', style: 'text-align:center;margin:0', text: L('يعتمده المشرف، ثم يتحول تلقائياً للشركة المتعاقدة', 'The supervisor approves it, then it goes to the contracted company') }));
    return shell(L('بلاغ جديد', 'New report'), null, form, { sub2: L('اختر نوع المشكلة، وأرفق صورة، وأرسل.', 'Tap the problem type, add a photo, send.') });
  }

  /* ---------------- الزيارات ---------------- */
  function visitsView() {
    var r = S.user.role, all = (D().visits || []).slice();
    all.sort(function (a, b) { return toDate(a.plannedDate) - toDate(b.plannedDate); });
    var now = startDay(new Date());
    if (r === ROLES.REP && !S.param) return repVisitsView(all, now);
    var filter = S.param || 'week';
    var tabs = r === ROLES.REP ? [['today', L('اليوم', 'Today')], ['upcoming', L('القادمة', 'Upcoming')], ['late', L('المتأخرة', 'Late')], ['done', L('المنفذة', 'Done')]] :
      [['week', L('هذا الأسبوع', 'This week')], ['approve', L('بانتظار الاعتماد', 'To approve')], ['late', L('المتأخرة', 'Late')], ['upcoming', L('كل القادمة', 'All upcoming')], ['done', L('المعتمدة', 'Approved')]];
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
    var cards = list.length ? h('div', { class: 'stack-sm' }, list.slice(0, 80).map(visitCard)) : h('div', { class: 'tile empty', text: L('لا توجد زيارات هنا', 'No visits here') });
    return shell(r === ROLES.REP ? L('زياراتي', 'My visits') : L('الزيارات الدورية', 'Scheduled visits'), null, h('div', { class: 'stack' }, tabBar, cards), { sub2: L('تتولد تلقائياً من مدة كل عقد', 'Generated automatically from each contract') });
  }
  function visitCard(v) {
    var c = contract(v.contractId), d = toDate(v.plannedDate);
    return h('div', { class: 'tile card click', onclick: function () { if (S.user.role === ROLES.REP) visitForm(v); else visitSheet(v); } },
      h('div', { class: 'vis' },
        h('div', { class: 'tm' }, h('b', { text: d ? String(d.getDate()) : '—' }), h('span', { text: d ? DAY(d.getDay()) : '' })),
        h('div', { class: 't grow' }, h('b', { text: c ? c.title : L('زيارة', 'Visit') }), h('span', { text: (S.user.role === ROLES.REP ? '' : coShort(v.companyId) + ' · ') + (d ? MON(d.getMonth()) + ' ' + d.getFullYear() : '') + (v.buildingId ? ' · ' + bName(v.buildingId) : '') + (v.checkIn ? L(' · وصل ', ' · arrived ') + fTime(v.checkIn) : '') })),
        chip(tr(v.status), visitKind(v.status))));
  }
  function repVisitsView(all, now) {
    var today = all.filter(function (v) { return (sameDay(v.plannedDate, now) || v.status === 'جارية' || v.status === 'متأخرة') && v.status !== 'ملغاة' && !isDone(v); });
    var doneToday = all.filter(function (v) { return sameDay(v.plannedDate, now) && isDone(v); });
    var upcoming = all.filter(function (v) { var d = toDate(v.plannedDate); return d && d > now && !sameDay(d, now) && v.status === 'مجدولة'; }).slice(0, 6);
    var inq = (D().inquiries || []).filter(function (q) { return q.status === 'بانتظار الرد'; });
    today.sort(function (a, b) { var ta = sameDay(a.plannedDate, now) || a.status === 'جارية' ? 1 : 0, tb = sameDay(b.plannedDate, now) || b.status === 'جارية' ? 1 : 0; return (tb - ta) || (toDate(b.plannedDate) - toDate(a.plannedDate)); });
    var moreLate = today.length > 3 ? today.length - 3 : 0;
    today = today.slice(0, 3);
    var main = today.map(function (v) {
      var c = contract(v.contractId), d = toDate(v.plannedDate), started = !!v.checkIn;
      var late = v.status === 'متأخرة' || startDay(d) < now;
      return h('div', { class: 'tile card' },
        h('div', { class: 'vis' }, h('div', { class: 'tm' }, h('b', { text: String(d.getDate()) }), h('span', { text: DAY(d.getDay()) })),
          h('div', { class: 't grow' }, h('b', { text: c ? c.title : L('زيارة', 'Visit') }), h('span', { text: bName(v.buildingId) })),
          chip(started ? L('جارية', 'In progress') : late ? L('متأخرة', 'Late') : L('اليوم', 'Today'), started ? 'warn' : late ? 'bad' : 'p')),
        h('button', { class: 'btn big block', style: 'margin-top:12px', onclick: function () { visitForm(v); } }, icon(started ? 'cam' : 'pin', 20), started ? L('متابعة الزيارة', 'Continue visit') : L('تسجيل الوصول', 'Check in')));
    });
    var body = h('div', { class: 'stack' },
      main.length ? main : h('div', { class: 'tile empty', text: doneToday.length ? L('أنهيت زيارات اليوم ✓ شكراً لك', "You finished today's visits ✓ Thank you") : L('لا توجد زيارة اليوم', 'No visit today') }),
      moreLate ? h('button', { class: 'item', onclick: function () { go('visits', 'late'); } }, h('span', { class: 'ei' }, icon('alert', 18)), h('span', { class: 'grow' }, h('span', { class: 't', text: L('زيارات متأخرة أخرى', 'Other late visits') }), h('span', { class: 's', text: L('سجّلها عشان تتحسب لشركتك', 'Record them so they count for your company') })), chip(String(moreLate), 'bad')) : null,
      inq.length ? h('button', { class: 'item', onclick: function () { go('inquiries'); } }, h('span', { class: 'ei' }, icon('chat', 18)),
        h('span', { class: 'grow' }, h('span', { class: 't', text: L('استفسار من إدارة المرافق', 'Inquiry from Facilities') }), h('span', { class: 's', text: inq[0].question })), chip(String(inq.length), 'warn')) : null,
      upcoming.length ? h('div', { class: 'stack-sm' }, h('span', { class: 'lbl', text: L('القادمة', 'Upcoming') }), upcoming.map(visitCard)) : null,
      h('button', { class: 'btn ghost block', text: L('كل الزيارات', 'All visits'), onclick: function () { go('visits', 'done'); } }));
    var co = (D().companies || [])[0];
    return shell(L('زياراتي اليوم', "Today's visits"), null, body, { sub2: fDay(new Date()) + (co ? ' · ' + co.name : '') });
  }
  function visitSheet(v) {
    var c = contract(v.contractId);
    var body = h('div', { class: 'stack' }, h('div', { class: 'tile card stack-sm' },
      h('div', { class: 'row' }, h('b', { text: coName(v.companyId) }), chip(tr(v.status), visitKind(v.status))),
      h('div', { class: 'muted small', text: L('الموعد: ', 'Date: ') + fDay(v.plannedDate) + (c ? ' · ' + tr(c.frequency) : '') }),
      v.checkIn ? h('div', { class: 'muted small', text: L('الوصول: ', 'Arrived: ') + fDT(v.checkIn) + (v.checkOut ? L(' · الخروج: ', ' · left: ') + fTime(v.checkOut) : '') + (onTime(v) ? L(' · في الموعد ✓', ' · on time ✓') : '') }) : null,
      v.works ? h('div', { class: 'note', text: L('الأعمال المنفذة: ', 'Work done: ') + v.works }) : null,
      v.photosAfter ? h('div', { class: 'muted small', text: L('صور بعد العمل: ', '"After" photos: ') + String(v.photosAfter).split(',').filter(String).length + L(' (في مجلد الصور على Drive)', ' (in the Drive photos folder)') }) : null,
      v.notes ? h('div', { class: 'note', text: v.notes }) : null));
    var close;
    if (S.user.role === ROLES.SUP) {
      var acts = h('div', { class: 'btns' });
      if (v.status === 'منفذة') {
        var note = h('input', { class: 'in', placeholder: L('ملاحظة (اختياري)', 'Note (optional)') });
        body.appendChild(field(L('ملاحظة', 'Note'), note));
        acts.appendChild(h('button', { class: 'btn green', text: L('اعتماد الزيارة', 'Approve visit'), onclick: function () { api('visitApprove', { id: v.id, note: note.value }).then(function () { close(); return refresh(L('تم اعتماد الزيارة', 'Visit approved')); }).catch(fail); } }));
        acts.appendChild(h('button', { class: 'btn ghost', text: L('إرجاع للشركة', 'Return to company'), onclick: function () { api('visitApprove', { id: v.id, reject: true, note: note.value || 'أُرجعت للاستكمال' }).then(function () { close(); return refresh(L('تم الإرجاع', 'Returned')); }).catch(fail); } }));
      }
      if (v.status === 'متأخرة' || v.status === 'مجدولة' || v.status === 'جارية') {
        acts.appendChild(h('button', { class: 'btn ghost', text: L('استفسار للشركة', 'Ask the company'), onclick: function () { close(); inquirySheet('زيارة', v.id); } }));
        acts.appendChild(h('button', { class: 'btn danger', text: L('تصعيد للمشتريات', 'Escalate to procurement'), onclick: function () { close(); escalateSheet('زيارة', v.id); } }));
      }
      body.appendChild(acts);
    }
    if (S.user.role === ROLES.TEAM) body.appendChild(h('button', { class: 'btn block', text: L('تأكيد حضور الشركة', 'Confirm company attended'), onclick: function () { api('visitConfirmByTeam', { id: v.id }).then(function () { close(); return refresh(L('تم التأكيد', 'Confirmed')); }).catch(fail); } }));
    close = sheet(c ? c.title : L('زيارة', 'Visit'), body);
  }
  /** تسجيل الزيارة (مندوب الشركة): الوصول ← الصور والأعمال ← الخروج */
  function visitForm(v) {
    var c = contract(v.contractId);
    var before = [], after = [];
    var steps = function (n) {
      return h('div', { class: 'steps' }, [[L('الوصول', 'Arrival')], [L('الصور والأعمال', 'Photos & work')], [L('الخروج', 'Check out')]].map(function (s, i) {
        return h('div', { class: i + 1 < n ? 'd' : i + 1 === n ? 'c' : '' }, h('i', { text: i + 1 < n ? '✓' : String(i + 1) }), s[0]);
      }));
    };
    var body = h('div', { class: 'stack' });
    var close;
    if (!v.checkIn) {
      var bSel = select([['', L('اختر المبنى', 'Choose building')]].concat((D().buildings || []).map(function (x) { return [x.id, tr(x.name)]; })), v.buildingId);
      body.appendChild(steps(1));
      body.appendChild(h('div', { class: 'tile card stack-sm' }, h('b', { text: c ? c.title : L('زيارة', 'Visit') }), h('span', { class: 'muted small', text: fDay(v.plannedDate) })));
      body.appendChild(field(L('المبنى / الموقع', 'Building / location'), bSel));
      body.appendChild(h('button', { class: 'btn big block', onclick: function () {
        api('visitCheckIn', { id: v.id, buildingId: bSel.value }).then(function () { close(); return refresh(L('تم تسجيل الوصول', 'Checked in')); }).then(function () {
          var nv = byId(D().visits, v.id); if (nv) visitForm(nv);
        }).catch(fail);
      } }, icon('pin', 20), L('تسجيل الوصول الآن', 'Check in now')));
    } else {
      var works = h('textarea', { class: 'in', placeholder: L('اكتب الأعمال اللي نفذتها', 'Write the work you did') });
      var notes = h('textarea', { class: 'in', style: 'min-height:64px', placeholder: L('ملاحظات أو قطع مطلوبة (اختياري)', 'Notes or needed parts (optional)') });
      var mins = Math.max(0, Math.round((new Date() - toDate(v.checkIn)) / 60000));
      body.appendChild(steps(2));
      body.appendChild(h('div', { class: 'okbox row' }, h('div', null, h('span', { class: 'small', text: L('وصلت', 'Arrived') + (onTime(v) ? L(' · في الموعد ✓', ' · on time ✓') : '') }), h('b', { text: fTime(v.checkIn) })), h('span', { class: 'small', text: L('المدة ', 'Duration ') + Math.floor(mins / 60) + ':' + ('0' + (mins % 60)).slice(-2) })));
      body.appendChild(h('div', { class: 'tile card stack-sm' }, h('span', { class: 'lbl', text: L('صور قبل العمل', 'Before photos') }), photoGrid(L('قبل', 'Before'), before, 3),
        h('span', { class: 'lbl', style: 'margin-top:6px' }, L('صور بعد العمل ', 'After photos '), h('span', { style: 'color:#EF4444', text: '*' })), photoGrid(L('بعد', 'After'), after, 3),
        h('span', { class: 'muted small', text: L('تُضغط الصور تلقائياً قبل الرفع', 'Photos are compressed automatically') })));
      body.appendChild(field(L('الأعمال المنفذة', 'Work done'), works));
      body.appendChild(notes);
      body.appendChild(h('button', { class: 'btn big green block', onclick: function () {
        if (!works.value) { toast(L('اكتب الأعمال المنفذة', 'Write the work you did'), true); return; }
        if (!after.length) { toast(L('أرفق صورة بعد العمل', 'Attach an "after" photo'), true); return; }
        api('visitCheckOut', { id: v.id, works: works.value, notes: notes.value, photosBefore: before, photosAfter: after }).then(function () { close(); return refresh(L('تم إرسال الزيارة للمشرف', 'Visit sent to the supervisor')); }).catch(fail);
      } }, icon('check', 20), L('تسجيل الخروج وإنهاء الزيارة', 'Check out and finish visit')));
    }
    close = sheet(c ? c.title : L('تسجيل الزيارة', 'Visit'), body);
  }

  /* ---------------- الاستفسارات والتصعيد ---------------- */
  function inquirySheet(refType, refId) {
    var q = h('textarea', { class: 'in', value: L('نأمل توضيح سبب التأخير وتحديد موعد التنفيذ الجديد.', 'Please explain the reason for the delay and set a new date.') });
    var close = sheet(L('استفسار للشركة', 'Inquiry to company'), h('div', { class: 'stack' }, field(L('نص الاستفسار', 'Question'), q),
      h('p', { class: 'muted small', style: 'margin:0', text: L('مهلة الرد ' + ((D().settings || {}).inquiryHours || 48) + ' ساعة، وبعدها ينبّهك النظام للتصعيد.', 'Reply time is ' + ((D().settings || {}).inquiryHours || 48) + ' hours; after that the system reminds you to escalate.') }),
      h('button', { class: 'btn big block', text: L('إرسال', 'Send'), onclick: function () { api('inquiryCreate', { refType: refType, refId: refId, question: q.value }).then(function () { close(); return refresh(L('تم إرسال الاستفسار', 'Inquiry sent')); }).catch(fail); } })));
  }
  function escalateSheet(refType, refId) {
    var reason = h('textarea', { class: 'in', placeholder: L('مثال: تأخر الزيارة وعدم الرد على الاستفسار', 'e.g. Visit delayed and no reply to inquiry') });
    var close = sheet(L('تصعيد للمشتريات', 'Escalate to procurement'), h('div', { class: 'stack' }, field(L('سبب التصعيد', 'Reason'), reason),
      h('button', { class: 'btn danger big block', text: L('تصعيد وتجهيز الإيميل', 'Escalate and prepare email'), onclick: function () {
        if (!reason.value) { toast(L('اكتب سبب التصعيد', 'Write the reason'), true); return; }
        api('escalationCreate', { refType: refType, refId: refId, reason: reason.value }).then(function (r) { close(); emailSheet(r.email); return refresh(); }).catch(fail);
      } })));
  }
  function emailSheet(email) {
    var txt = 'الموضوع: ' + email.subject + '\n\n' + email.body;
    var ta = h('textarea', { class: 'in', style: 'min-height:260px', readonly: 'readonly', value: txt });
    var close = sheet(L('إيميل التصعيد جاهز', 'Email is ready'), h('div', { class: 'stack' },
      h('p', { class: 'muted', style: 'margin:0', text: L('انسخ النص وأرسله للمشتريات من إيميلك.', 'Copy the text and send it to procurement from your email.') }), ta,
      h('div', { class: 'btns' },
        h('button', { class: 'btn', text: L('نسخ النص', 'Copy text'), onclick: function () { copyText(txt); } }),
        h('a', { class: 'btn ghost', href: 'mailto:?subject=' + encodeURIComponent(email.subject) + '&body=' + encodeURIComponent(email.body), text: L('فتح في الإيميل', 'Open in email') })),
      h('button', { class: 'btn ghost block', text: L('تم', 'Done'), onclick: function () { close(); } })));
  }
  function copyText(t) {
    function fallback() { var ta = h('textarea', { value: t, style: 'position:fixed;top:-1000px' }); document.body.appendChild(ta); ta.select(); try { document.execCommand('copy'); toast(L('تم النسخ', 'Copied')); } catch (e) { toast(L('انسخ النص يدوياً', 'Copy the text manually'), true); } document.body.removeChild(ta); }
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(function () { toast(L('تم النسخ', 'Copied')); }, fallback); else fallback();
  }
  function escalationsView() {
    var list = (D().escalations || []).slice().reverse();
    var isProc = S.user.role === ROLES.PROC;
    var cards = list.length ? h('div', { class: 'stack-sm' }, list.map(function (e) {
      return h('div', { class: 'tile card stack-sm' },
        h('div', { class: 'row' }, h('b', { text: coName(e.companyId) }), chip(tr(e.status), e.status === 'مغلق' ? 'ok' : e.status === ESC[0] ? 'bad' : 'warn')),
        h('div', { class: 'muted small', text: tr(e.refType) + ' ' + e.refId + ' · ' + fDT(e.createdAt) }),
        h('div', { text: e.reason }),
        e.procurementNote ? h('div', { class: 'note', text: L('المشتريات: ', 'Procurement: ') + e.procurementNote }) : null,
        (isProc || S.user.role === ROLES.SUP) && e.status !== 'مغلق' ? h('button', { class: 'btn ghost', text: L('تحديث الحالة', 'Update status'), onclick: function () { escUpdateSheet(e); } }) : null);
    })) : h('div', { class: 'tile empty', text: L('لا توجد تصعيدات', 'No escalations') });
    return shell(L('التصعيدات', 'Escalations'), null, cards, { sub2: isProc ? L('الحالات المصعّدة من إدارة المرافق', 'Cases escalated by Facilities') : L('المرسلة للمشتريات', 'Sent to procurement') });
  }
  function escUpdateSheet(e) {
    var st = select(ESC.map(function (s) { return [s, tr(s)]; }), e.status);
    var note = h('textarea', { class: 'in', placeholder: L('ملاحظة (مثال: تم التواصل مع الشركة وتحديد موعد)', 'Note (e.g. contacted the company and set a date)') });
    var close = sheet(L('تحديث التصعيد', 'Update escalation'), h('div', { class: 'stack' }, field(L('الحالة', 'Status'), st), field(L('ملاحظة', 'Note'), note),
      h('button', { class: 'btn big block', text: L('حفظ', 'Save'), onclick: function () { api('escalationUpdate', { id: e.id, status: st.value, note: note.value }).then(function () { close(); return refresh(L('تم التحديث', 'Updated')); }).catch(fail); } })));
  }
  function inquiriesView() {
    var list = (D().inquiries || []).slice().reverse();
    var cards = list.length ? h('div', { class: 'stack-sm' }, list.map(function (q) {
      return h('div', { class: 'tile card stack-sm' },
        h('div', { class: 'row' }, h('b', { text: tr(q.refType) + ' ' + q.refId }), chip(tr(q.status), q.status === 'تم الرد' ? 'ok' : q.status === 'انتهت المهلة' ? 'bad' : 'warn')),
        h('div', { class: 'bubble', text: q.question }),
        h('div', { class: 'muted small', text: L('إدارة المرافق · ', 'Facilities · ') + fDT(q.sentAt) }),
        q.reply ? h('div', { class: 'note', text: L('ردكم: ', 'Your reply: ') + q.reply + (q.newDate ? L(' · الموعد الجديد ', ' · new date ') + fDay(q.newDate) : '') }) :
          h('button', { class: 'btn block', text: L('الرد', 'Reply'), onclick: function () { replySheet(q); } }));
    })) : h('div', { class: 'tile empty', text: L('لا توجد استفسارات', 'No inquiries') });
    return shell(L('الاستفسارات', 'Inquiries'), null, cards, { sub2: L('من إدارة المرافق', 'From Facilities Management') });
  }
  function replySheet(q) {
    var reply = h('textarea', { class: 'in', placeholder: L('اكتب سبب التأخير', 'Write the reason') });
    var date = h('input', { class: 'in', type: 'date', min: ymd(new Date()) });
    var quick = h('div', { class: 'wrap' }, [L('تمت إعادة الجدولة', 'Rescheduled'), L('بانتظار المواد', 'Waiting for materials'), L('ظرف طارئ', 'Emergency')].map(function (t) { return h('button', { class: 'btn ghost sm', text: t, onclick: function () { reply.value = t + (reply.value ? '، ' + reply.value : ''); } }); }));
    var due = toDate(q.dueAt);
    var left = due ? Math.max(0, Math.round((due - new Date()) / 3600000)) : null;
    var close = sheet(L('الرد على الاستفسار', 'Reply to inquiry'), h('div', { class: 'stack' },
      h('div', { class: 'bubble', text: q.question }),
      left !== null ? h('b', { style: 'color:#EF4444', text: L('باقي ' + left + ' ساعة على مهلة الرد', left + ' hours left to reply') }) : null,
      h('div', { class: 'stack-sm' }, h('b', { class: 'small', text: L('ردود سريعة', 'Quick replies') }), quick),
      field(L('السبب', 'Reason'), reply), field(L('الموعد الجديد', 'New date'), date),
      h('button', { class: 'btn big block', text: L('إرسال الرد', 'Send reply'), onclick: function () {
        if (!reply.value) { toast(L('اكتب الرد', 'Write your reply'), true); return; }
        api('inquiryReply', { id: q.id, reply: reply.value, newDate: date.value }).then(function () { close(); return refresh(L('تم إرسال الرد', 'Reply sent')); }).catch(fail);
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
    var tabs = h('div', { class: 'tabs' }, [['all', L('الكل ', 'All ') + list.length], ['قريب الانتهاء', tr('قريب الانتهاء') + ' ' + count('قريب الانتهاء')], ['ساري', tr('ساري') + ' ' + count('ساري')], ['منتهي', tr('منتهي') + ' ' + count('منتهي')]].map(function (t) {
      return h('button', { class: filter === t[0] && !selected ? 'on' : '', onclick: function () { go('contracts', t[0]); } }, t[1]);
    }));
    var shown = list.filter(function (c) { return filter === 'all' || c.state === filter; });
    var listEl = h('div', { class: 'stack-sm' }, shown.map(function (c) {
      return h('button', { class: 'item', onclick: function () { contractSheet(c); } }, h('span', { class: 'ei' }, icon('doc', 18)),
        h('span', { class: 'grow' }, h('span', { class: 't', text: c.title }), h('span', { class: 's', text: coShort(c.companyId) + ' · ' + tr(c.frequency || '') + ' · ' + L('ينتهي ', 'ends ') + fDate(c.end) })),
        chip(contractChipText(c), contractKind(c.state)));
    }));
    var act = S.user.role === ROLES.SUP ? h('button', { class: 'btn', onclick: function () { contractForm(null); } }, icon('plus', 18), L('إضافة عقد', 'Add contract')) : null;
    if (selected) { S.param = null; setTimeout(function () { contractSheet(selected); }, 0); }
    return shell(L('العقود', 'Contracts'), null, h('div', { class: 'stack' }, tabs, listEl), { sub2: L('نطاق الأعمال ومواعيد الزيارات والتجديد', 'Scope, visit schedule and renewal dates'), act: act });
  }
  function contractSheet(c) {
    var fact = function (l, v) { return h('div', { class: 'tile card', style: 'padding:12px 14px' }, h('div', { class: 'muted small', text: l }), h('b', { text: v })); };
    var visits = (D().visits || []).filter(function (v) { return v.contractId === c.id; });
    var pct = 0, s = toDate(c.start), e = toDate(c.end);
    if (s && e) pct = Math.min(100, Math.max(0, Math.round((new Date() - s) * 100 / (e - s))));
    var mine = (D().visits || []).filter(function (v) { return v.contractId === c.id; });
    var due = mine.filter(function (v) { var p = toDate(v.plannedDate); return p && p <= new Date(); }), ok = due.filter(onTime);
    var body = h('div', { class: 'stack' },
      h('div', { class: 'row' }, h('span', { class: 'muted', text: coName(c.companyId) + (c.number ? L(' · عقد رقم ', ' · contract no. ') + c.number : '') }), chip(contractChipText(c), contractKind(c.state))),
      h('div', { class: 'kp' },
        fact(L('تكرار الزيارات', 'Visit frequency'), tr(c.frequency) || '—'), fact(L('الالتزام بالمواعيد', 'On-time compliance'), due.length ? Math.round(ok.length * 100 / due.length) + '%' : '—'),
        fact(L('بداية العقد', 'Start'), fDate(c.start)), fact(L('نهاية العقد', 'End'), fDate(c.end))),
      h('div', { class: 'stack-sm' }, h('div', { class: 'row small' }, h('span', { text: L('مدة العقد', 'Contract period') }), h('b', { text: c.daysLeft >= 0 ? L('باقي ' + c.daysLeft + ' يوم', c.daysLeft + ' days left') : tr('منتهي') })),
        h('div', { class: 'bars' }, h('div', { class: 'b', style: 'margin:0' }, h('i', { style: 'margin:0' }, h('em', { class: c.state === 'قريب الانتهاء' ? 'g-wa' : c.state === 'منتهي' ? 'g-ba' : 'g-ok', style: 'width:' + pct + '%' }))))),
      h('div', { class: 'muted small', text: L('المباني المشمولة: ', 'Buildings: ') + (c.buildings || L('لم تُحدد', 'not set')) + L(' · مهلة الاستجابة: ', ' · response time: ') + (c.urgentHours || c.normalHours ? L('عاجل ', 'urgent ') + (c.urgentHours || 4) + L(' س · عادي ', ' h · normal ') + (c.normalHours || 48) + L(' س', ' h') : L('حسب القاعدة العامة', 'standard rule')) }),
      c.notes ? h('div', { class: 'note', text: c.notes }) : null,
      h('b', { text: L('الزيارات القادمة (', 'Upcoming visits (') + visits.filter(function (v) { return v.status === 'مجدولة'; }).length + ')' }),
      h('div', { class: 'stack-sm' }, visits.filter(function (v) { return v.status === 'مجدولة'; }).slice(0, 6).map(function (v) { return h('div', { class: 'row tile', style: 'padding:10px 14px' }, h('span', { text: fDay(v.plannedDate) }), chip(tr(v.status), visitKind(v.status))); })));
    var close;
    if (S.user.role === ROLES.SUP) {
      body.appendChild(h('div', { class: 'btns' },
        h('button', { class: 'btn', text: L('تعديل العقد', 'Edit contract'), onclick: function () { close(); contractForm(c); } }),
        c.state === 'قريب الانتهاء' || c.state === 'منتهي' ? h('button', { class: 'btn ghost', text: L('نص طلب التجديد', 'Renewal request text'), onclick: function () { renewalText(c); } }) : null));
    }
    close = sheet(c.title, body);
  }
  function renewalText(c) {
    var body = 'السلام عليكم ورحمة الله وبركاته،\n\nنفيدكم بأن عقد «' + c.title + '» مع ' + coName(c.companyId) + (c.number ? ' (رقم ' + c.number + ')' : '') +
      ' ينتهي بتاريخ ' + c.end + '.\nنأمل التكرم باتخاذ إجراءات التجديد بما يضمن استمرار الخدمة دون انقطاع.\n\nوتقبلوا خالص التحية،\nإدارة المرافق';
    emailSheet({ subject: 'طلب تجديد عقد: ' + c.title, body: body });
  }
  function contractForm(c) {
    c = c || {};
    var t = h('input', { class: 'in', value: c.title || '' });
    var co = select((D().companies || []).map(function (x) { return [x.id, x.name]; }), c.companyId);
    var num = h('input', { class: 'in', value: c.number || '' });
    var freq = select(FREQS.map(function (x) { return [x, tr(x)]; }), c.frequency);
    var st = h('input', { class: 'in', type: 'date', value: c.start || '' });
    var en = h('input', { class: 'in', type: 'date', value: c.end || '' });
    var bl = h('input', { class: 'in', placeholder: L('مثال: B1,B2', 'e.g. B1,B2'), value: c.buildings || '' });
    var uh = h('input', { class: 'in', inputmode: 'numeric', placeholder: L('فارغ = 4', 'empty = 4'), value: c.urgentHours || '' });
    var nh = h('input', { class: 'in', inputmode: 'numeric', placeholder: L('فارغ = 48', 'empty = 48'), value: c.normalHours || '' });
    var notes = h('textarea', { class: 'in', value: c.notes || '' });
    var close = sheet(c.id ? L('تعديل العقد', 'Edit contract') : L('عقد جديد', 'New contract'), h('div', { class: 'stack' },
      field(L('عنوان العقد', 'Contract title'), t), field(L('الشركة', 'Company'), co), field(L('رقم العقد', 'Contract no.'), num), field(L('تكرار الزيارات', 'Visit frequency'), freq),
      field(L('بداية العقد', 'Start'), st), field(L('نهاية العقد', 'End'), en), field(L('المباني المشمولة', 'Buildings'), bl), field(L('مهلة الاستجابة للعاجل (ساعات)', 'Urgent response (hours)'), uh), field(L('مهلة الاستجابة للعادي (ساعات)', 'Normal response (hours)'), nh), field(L('ملاحظات', 'Notes'), notes),
      h('button', { class: 'btn big block', text: L('حفظ', 'Save'), onclick: function () {
        api('contractSave', { id: c.id || '', title: t.value, companyId: co.value, number: num.value, frequency: freq.value, start: st.value, end: en.value, buildings: bl.value, urgentHours: uh.value, normalHours: nh.value, notes: notes.value })
          .then(function () { close(); return refresh(L('تم حفظ العقد', 'Contract saved')); }).catch(fail);
      } })));
  }

  /* ---------------- الشركات والمستخدمون والالتزام ---------------- */
  function companiesView() {
    var list = D().companies || [];
    var act = S.user.role === ROLES.SUP ? h('button', { class: 'btn', onclick: function () { companyForm(null); } }, icon('plus', 18), L('إضافة شركة', 'Add company')) : null;
    return shell(L('الشركات', 'Companies'), null, h('div', { class: 'stack-sm' }, list.map(function (c) {
      return h('button', { class: 'item', onclick: function () { if (S.user.role === ROLES.SUP) companyForm(c); } }, h('span', { class: 'ei' }, icon('co', 18)),
        h('span', { class: 'grow' }, h('span', { class: 't', text: c.name }), h('span', { class: 's', text: c.specialty + (c.contact ? ' · ' + c.contact : '') + (c.phone ? ' · ' + c.phone : '') })),
        chip(c.active === 'نعم' ? L('نشط', 'Active') : L('متوقف', 'Inactive'), c.active === 'نعم' ? 'ok' : 'grey'));
    })), { sub2: L('الشركات المتعاقدة', 'Contracted companies'), act: act });
  }
  function companyForm(c) {
    c = c || {};
    var n = h('input', { class: 'in', value: c.name || '' }), sp = h('input', { class: 'in', value: c.specialty || '' });
    var ct = h('input', { class: 'in', value: c.contact || '' }), ph = h('input', { class: 'in', inputmode: 'tel', value: c.phone || '' });
    var em = h('input', { class: 'in', type: 'email', value: c.email || '' }), ac = select([['نعم', L('نشط', 'Active')], ['لا', L('متوقف', 'Inactive')]], c.active || 'نعم');
    var close = sheet(c.id ? L('تعديل شركة', 'Edit company') : L('شركة جديدة', 'New company'), h('div', { class: 'stack' }, field(L('الاسم', 'Name'), n), field(L('التخصص', 'Specialty'), sp), field(L('جهة الاتصال', 'Contact'), ct), field(L('الجوال', 'Phone'), ph), field(L('البريد', 'Email'), em), field(L('الحالة', 'Status'), ac),
      h('button', { class: 'btn big block', text: L('حفظ', 'Save'), onclick: function () { api('companySave', { id: c.id || '', name: n.value, specialty: sp.value, contact: ct.value, phone: ph.value, email: em.value, active: ac.value }).then(function () { close(); return refresh(L('تم الحفظ', 'Saved')); }).catch(fail); } })));
  }
  function usersView() {
    var list = D().users || [];
    return shell(L('المستخدمون', 'Users'), null, h('div', { class: 'stack' },
      h('div', { class: 'stack-sm' }, list.map(function (u) {
        return h('button', { class: 'item', onclick: function () { userForm(u); } }, h('div', { class: 'av', style: 'width:36px;height:36px;font-size:14px', text: String(u.name || '؟').charAt(0) }),
          h('span', { class: 'grow' }, h('span', { class: 't', text: u.name }), h('span', { class: 's', text: tr(u.role) + (u.companyId ? ' · ' + coShort(u.companyId) : '') })), h('span', { class: 'chev', text: '‹' }));
      })),
      h('p', { class: 'muted small', text: L('الرموز تُحفظ مشفرة، ولا يمكن لأحد رؤيتها. عند نسيان الرمز عيّن رمزاً جديداً من هنا.', 'PINs are stored encrypted and nobody can see them. If a PIN is forgotten, set a new one here.') })),
      { sub2: L('الحسابات ورموز الدخول', 'Accounts and PINs'), act: h('button', { class: 'btn', onclick: function () { userForm(null); } }, icon('plus', 18), L('إضافة مستخدم', 'Add user')) });
  }
  function userForm(u) {
    u = u || {};
    var n = h('input', { class: 'in', value: u.name || '' });
    var role = select([[ROLES.REP, tr(ROLES.REP)], [ROLES.TEAM, tr(ROLES.TEAM)], [ROLES.PROC, tr(ROLES.PROC)], [ROLES.MGMT, tr(ROLES.MGMT)], [ROLES.SUP, tr(ROLES.SUP)]], u.role || ROLES.REP);
    var co = select([['', '—']].concat((D().companies || []).map(function (c) { return [c.id, c.name]; })), u.companyId);
    var pin = h('input', { class: 'in', type: 'password', inputmode: 'numeric', maxlength: '8', placeholder: u.id ? L('اتركه فارغاً لعدم التغيير', 'Leave empty to keep') : '' });
    var ac = select([['نعم', L('مفعّل', 'Active')], ['لا', L('موقوف', 'Disabled')]], 'نعم');
    var close = sheet(u.id ? L('تعديل مستخدم', 'Edit user') : L('مستخدم جديد', 'New user'), h('div', { class: 'stack' },
      field(L('الاسم', 'Name'), n), field(L('الدور', 'Role'), role), field(L('الشركة (للمندوب)', 'Company (for reps)'), co), field(u.id ? L('رمز جديد', 'New PIN') : L('الرمز (المشرف والمشتريات والإدارة 6 أرقام)', 'PIN (6 digits for supervisor, procurement, management)'), pin), u.id ? field(L('الحالة', 'Status'), ac) : null,
      h('button', { class: 'btn big block', text: L('حفظ', 'Save'), onclick: function () {
        var d = { id: u.id || '', name: n.value, role: role.value, companyId: role.value === ROLES.REP ? co.value : '' };
        if (pin.value) d.pin = pin.value; if (u.id) d.active = ac.value;
        api('userSave', d).then(function () { close(); return refresh(L('تم الحفظ', 'Saved')); }).catch(fail);
      } }),
      u.id ? h('button', { class: 'btn ghost block', text: L('فك الإيقاف المؤقت', 'Remove temporary block'), onclick: function () { api('unblockUser', { id: u.id }).then(function () { toast(L('تم فك الإيقاف', 'Unblocked')); }).catch(fail); } }) : null));
  }
  function kpisView() {
    var k = D().kpis || {}, t = k.targets || {};
    var pctCell = function (v, target) { return v === null || v === undefined ? h('span', { class: 'muted', text: L('لا توجد بيانات', 'No data') }) : chip(v + '%', v >= target ? 'ok' : v >= target - 10 ? 'warn' : 'bad'); };
    return shell(L('التزام الشركات', 'Company compliance'), null, h('div', { class: 'stack' },
      h('div', { class: 'tile tbl-wrap', style: 'padding:6px 0' }, h('table', { class: 'tbl' },
        h('thead', null, h('tr', null, [L('الشركة', 'Company'), L('الزيارات في موعدها', 'Visits on time') + ' (' + (t.visits || 95) + '%)', L('الاستجابة في المهلة', 'Response on time') + ' (' + (t.response || 95) + '%)', L('مفتوحة', 'Open'), L('مغلقة', 'Closed'), L('تصعيدات', 'Escalations')].map(function (x) { return h('th', { text: x }); }))),
        h('tbody', null, (k.companies || []).map(function (c) {
          return h('tr', null, h('td', null, h('b', { text: c.name }), h('div', { class: 'muted small', text: c.specialty })), h('td', null, pctCell(c.visitCompliance, t.visits || 95)), h('td', null, pctCell(c.responseCompliance, t.response || 95)),
            h('td', { text: String(c.openOrders) }), h('td', { text: String(c.closedOrders) }), h('td', { text: String(c.escalations) }));
        })))),
      h('p', { class: 'muted small', text: L('الزيارات في موعدها = المنفذة في يومها أو قبله ÷ المستحقة. الاستجابة = الاستجابات ضمن المهلة ÷ الأوامر المستحقة.', 'Visits on time = done on/before the planned day ÷ due visits. Response = responses within the limit ÷ due orders.') })),
      { sub2: L('محسوبة من السجلات الفعلية', 'Calculated from real records') });
  }
  function alertsView() {
    var list = (D().alerts || []).slice().reverse();
    return shell(L('التنبيهات', 'Alerts'), null, list.length ? h('div', { class: 'stack-sm' }, list.map(function (a) {
      return h('div', { class: 'item' }, h('span', { class: 'dotc dot-' + (a.level === 'عالي' ? 'warn' : 'p') }), h('span', { class: 'grow' }, h('span', { class: 't', text: a.text }), h('span', { class: 's', text: fDT(a.createdAt) })),
        h('button', { class: 'btn ghost sm', text: L('تمت القراءة', 'Mark read'), onclick: function () { api('alertRead', { id: a.id }).then(function () { return refresh(); }).catch(fail); } }));
    })) : h('div', { class: 'tile empty', text: L('لا توجد تنبيهات جديدة', 'No new alerts') }), { sub2: L('غير المقروءة', 'Unread') });
  }
  function moreView() {
    var items = [['kpis', L('التزام الشركات', 'Company compliance'), 'kpi'], ['contracts', L('العقود', 'Contracts'), 'doc'], ['companies', L('الشركات', 'Companies'), 'co'], ['escalations', L('التصعيدات', 'Escalations'), 'esc'],
      ['users', L('المستخدمون', 'Users'), 'users'], ['alerts', L('التنبيهات', 'Alerts'), 'bell'], ['account', L('حسابي', 'My account'), 'user'], ['about', L('عن النظام', 'About'), 'info']];
    return shell(L('المزيد', 'More'), null, h('div', { class: 'stack-sm' }, items.map(function (i) {
      var b = badgeFor(i[0]);
      return h('button', { class: 'item', onclick: function () { go(i[0]); } }, h('span', { class: 'ei' }, icon(i[2], 18)), h('span', { class: 'grow' }, h('span', { class: 't', text: i[1] })), b ? chip(String(b), 'bad') : null, h('span', { class: 'chev', text: '‹' }));
    })));
  }
  function accountView() {
    return shell(L('حسابي', 'My account'), null, h('div', { class: 'stack' },
      h('div', { class: 'tile card' }, meBlock()),
      h('div', { class: 'tile card stack-sm' }, h('b', { text: L('اللغة', 'Language') }),
        h('div', { class: 'mode' }, h('button', { class: LANG === 'ar' ? 'on' : '', onclick: function () { setLang('ar'); } }, 'عربي'), h('button', { class: LANG === 'en' ? 'on' : '', onclick: function () { setLang('en'); } }, 'English')),
        h('b', { text: L('المظهر', 'Appearance') }),
        h('div', { class: 'mode' }, [['auto', L('تلقائي', 'Auto'), 'auto'], ['light', L('نهاري', 'Light'), 'sun'], ['dark', L('ليلي', 'Dark'), 'moon']].map(function (o) {
          return h('button', { class: THEME === o[0] ? 'on' : '', onclick: function () { setTheme(o[0]); } }, icon(o[2], 14), o[1]);
        }))),
      h('h3', { class: 'h2', text: L('تغيير الرمز', 'Change PIN') }), changePinView(false),
      h('button', { class: 'btn ghost block', text: L('عن النظام', 'About'), onclick: function () { go('about'); } }),
      h('button', { class: 'btn ghost block', onclick: function () { logout(); } }, icon('out', 18), L('تسجيل الخروج', 'Sign out'))), { sub2: tr(S.user.role) });
  }
  function aboutView() {
    var list = LANG === 'en' ? (CFG.WHATS_NEW_EN || CFG.WHATS_NEW || []) : (CFG.WHATS_NEW || []);
    return shell(L('عن النظام', 'About'), null, h('div', { class: 'stack' },
      h('div', { class: 'tile card stack-sm', style: 'text-align:center' }, brandImg('brand'),
        h('b', { style: 'font-size:17px;margin-top:8px', text: L('نظام إدارة ومتابعة عقود الصيانة', 'Maintenance Contracts Management System') }),
        h('span', { class: 'muted', text: L('الإصدار ', 'Version ') + (CFG.VERSION || '') + L(' · آخر تحديث ', ' · updated ') + fDate(CFG.UPDATED) }), credit()),
      h('div', { class: 'tile card stack-sm' }, h('b', { text: L('وش الجديد', "What's new") }), list.map(function (t) { return h('div', { text: '• ' + t }); }))));
  }

  /* ---------------- التقارير ---------------- */
  function reportsView() {
    var now = new Date(), months = [];
    for (var i = 0; i < 12; i++) { var d = new Date(now.getFullYear(), now.getMonth() - i, 1); months.push([d.getFullYear() + '-' + d.getMonth(), MON(d.getMonth()) + ' ' + d.getFullYear()]); }
    var mSel = select(months, months[0][0]);
    var cSel = select((D().companies || []).map(function (c) { return [c.id, c.name]; }));
    function ym() { var p = mSel.value.split('-'); return [+p[0], +p[1]]; }
    function card(ic, col, title, sub, extra, btn) {
      return h('div', { class: 'tile card stack-sm' }, h('div', { class: 'row', style: 'justify-content:flex-start' }, h('span', { class: 'ei', style: 'background:' + col + ';color:#fff;border-color:' + col }, icon(ic, 18)),
        h('div', null, h('b', { text: title }), h('div', { class: 'muted small', text: sub }))), extra, btn);
    }
    var body = h('div', { class: 'stack' },
      h('div', { class: 'tile card' }, field(L('الشهر', 'Month'), mSel)),
      h('div', { class: 'dash2', style: 'margin:0' },
        card('pdf', '#5148D6', L('التقرير الشهري', 'Monthly report'), L('ملخص الشهر والتزام كل الشركات — بهوية المركز', 'Month summary and all companies — ACE identity'), null,
          h('button', { class: 'btn block', onclick: function () { var x = ym(); monthReport(x[0], x[1]); } }, icon('print', 18), L('إنشاء وعرض', 'Create & view'))),
        card('co', '#0E9F9A', L('تقرير شركة', 'Company report'), L('سجل الزيارات ووقت الوصول والملاحظات', 'Visit log, arrival times and notes'), field(L('الشركة', 'Company'), cSel),
          h('button', { class: 'btn block', onclick: function () { var x = ym(); companyReport(cSel.value, x[0], x[1]); } }, icon('print', 18), L('إنشاء وعرض', 'Create & view'))),
        card('clock', '#D97706', L('الزيارات المتأخرة والفائتة', 'Late and missed visits'), L('حسب الشركة — للمتابعة والتصعيد', 'By company — for follow-up'), null,
          h('button', { class: 'btn block', onclick: function () { var x = ym(); lateReport(x[0], x[1]); } }, icon('print', 18), L('إنشاء وعرض', 'Create & view'))),
        card('xls', '#16A34A', L('تصدير Excel', 'Export to Excel'), L('الزيارات وأوامر العمل في ملف يفتح في Excel', 'Visits and work orders in a file that opens in Excel'), null,
          h('button', { class: 'btn ghost block', onclick: function () { exportCsv(); } }, icon('xls', 18), L('تحميل الملف', 'Download file')))),
      h('p', { class: 'muted small', text: L('التقارير الرسمية تطلع بالعربي على ورق A4. من شاشة التقرير اضغط «طباعة / حفظ PDF».', 'Official reports are in Arabic on A4. On the report screen press "Print / Save PDF".') }));
    return shell(L('التقارير', 'Reports'), null, body, { sub2: L('جاهزة للطباعة وحفظ PDF', 'Ready to print and save as PDF') });
  }
  // ---- عناصر صفحة التقرير (A4، عربي دائماً بهوية المركز) ----
  var AR_M = MONTHS_AR, AR_D = DAYS_AR;
  function arDate(d) { d = toDate(d); return d ? d.getDate() + ' ' + AR_M[d.getMonth()] + ' ' + d.getFullYear() : '—'; }
  function arDay(d) { d = toDate(d); return d ? AR_D[d.getDay()] + ' ' + d.getDate() + ' ' + AR_M[d.getMonth()] : '—'; }
  function arTime(v) { var d = toDate(v); if (!d) return '—'; var hh = d.getHours(); return (hh % 12 || 12) + ':' + ('0' + d.getMinutes()).slice(-2) + (hh < 12 ? ' ص' : ' م'); }
  function rpIcon(name, size) { var s = icon(name, size || 15); return s; }
  function rpPage(n, content) {
    return h('div', { class: 'rp-page' }, waveSvg('wave'), h('img', { class: 'wm', src: 'icons/mark.png', alt: '' }), h('img', { class: 'logo', src: 'icons/cobrand-light.png', alt: 'مركز التميز للتوحد · إدارة المرافق' }),
      content,
      h('div', { class: 'rp-foot' }, h('div', { class: 'rp-pn' }, h('b', { text: String(n) })),
        h('div', { class: 'rp-addr', text: 'المملكة العربية السعودية - الرياض - حي عليشة - شارع عمرو بن العاص · إدارة المرافق — نظام إدارة ومتابعة عقود الصيانة' }),
        h('div', { class: 'rp-cr', text: 'Created & Developed by Eng. Meshari Al-Mutairi' })));
  }
  function rpH2(ic, text) { return h('div', { class: 'rp-h2' }, h('span', { class: 'ci' }, rpIcon(ic, 15)), text); }
  function rpStatus(p) { return p === null ? h('span', { class: 'rp-st rs-o', text: 'لا توجد زيارات' }) : p >= 90 ? h('span', { class: 'rp-st rs-g', text: 'ممتاز' }) : p >= 85 ? h('span', { class: 'rp-st rs-o', text: 'جيد' }) : h('span', { class: 'rp-st rs-r', text: 'يحتاج متابعة' }); }
  function rpCol(p) { return p === null ? '#9aa' : p >= 90 ? '#15803D' : p >= 85 ? '#D97706' : '#B42318'; }
  function showReport(title, pages) {
    var wrap = h('div', { class: 'report-wrap', dir: 'rtl' });
    var bar = h('div', { class: 'report-bar' }, h('b', { text: title }),
      h('div', { class: 'btns' },
        h('button', { class: 'btn sm', onclick: function () { window.print(); } }, icon('print', 16), L('طباعة / حفظ PDF', 'Print / Save PDF')),
        h('button', { class: 'btn ghost sm', style: 'color:#fff', onclick: function () { if (wrap.parentNode) wrap.parentNode.removeChild(wrap); document.body.style.overflow = ''; } }, icon('x', 16), L('إغلاق', 'Close'))));
    wrap.appendChild(bar); pages.forEach(function (p) { wrap.appendChild(p); });
    document.body.appendChild(wrap); document.body.style.overflow = 'hidden';
  }
  function companyRows(from, to) {
    return (D().companies || []).map(function (c) {
      var st = visitStats(from, to, c.id);
      var c0 = (D().contracts || []).filter(function (k) { return k.companyId === c.id; })[0];
      return { c: c, st: st, spec: c.specialty, contract: c0 };
    }).filter(function (r) { return r.st.due > 0 || r.contract; });
  }
  function monthReport(y, m) {
    var r = monthRange(y, m), pr = monthRange(m === 0 ? y - 1 : y, m === 0 ? 11 : m - 1);
    var vs = visitStats(r[0], r[1]), pv = visitStats(pr[0], pr[1]);
    var urg = urgentAvgHours(r[0], r[1]), lim = +((D().settings || {}).urgentHours || 4);
    var rows = companyRows(r[0], r[1]);
    function kk(ic, label, val, small, em, emCls) { return h('div', { class: 'rp-k' }, h('span', { class: 'ic' }, rpIcon(ic, 22)), h('span', { class: 'l', text: label }), h('b', null, val, h('small', { text: small })), h('em', { class: emCls, text: em })); }
    var dd = vs.done - pv.done, dp = vs.pct !== null && pv.pct !== null ? vs.pct - pv.pct : null, dl = vs.late - pv.late;
    var kp = h('div', { class: 'rp-kp' },
      kk('cal', 'الزيارات المنفذة', String(vs.done), '/ ' + vs.due, (dd >= 0 ? '▲ ' : '▼ ') + Math.abs(dd) + ' عن ' + AR_M[pr[0].getMonth()], dd >= 0 ? 'rp-g' : 'rp-r'),
      kk('clock', 'الالتزام بالمواعيد', vs.pct === null ? '—' : String(vs.pct), '%', (dp === null ? '' : (dp >= 0 ? '▲ ' : '▼ ') + Math.abs(dp) + '% · ') + 'الهدف 95%', dp === null || dp >= 0 ? 'rp-g' : 'rp-r'),
      kk('wo', 'استجابة البلاغ العاجل', urg === null ? '—' : String(urg), urg === null ? '' : 'ساعة', urg === null ? 'لا توجد بلاغات عاجلة' : urg <= lim ? 'ضمن حد ' + lim + ' ساعات' : 'تجاوز حد ' + lim + ' ساعات', urg === null || urg <= lim ? 'rp-g' : 'rp-r'),
      kk('alert', 'زيارات متأخرة / فائتة', String(vs.late), 'زيارات', (dl > 0 ? '▲ ' : '▼ ') + Math.abs(dl) + ' عن ' + AR_M[pr[0].getMonth()], dl > 0 ? 'rp-r' : 'rp-g'));
    // أعمدة: الزيارات المنفذة لكل شركة
    var bars = sv('svg', { viewBox: '0 0 360 172', width: '100%', height: 150 });
    bars.appendChild(sv('line', { x1: 10, x2: 350, y1: 150, y2: 150, stroke: '#2E67C2' }));
    var mx = 1; rows.forEach(function (x) { mx = Math.max(mx, x.st.done); });
    var gap = Math.min(48, 340 / Math.max(rows.length, 1));
    rows.forEach(function (x, i) {
      var cx = 340 - i * gap - gap / 2 + 10, hh = Math.max(4, x.st.done / mx * 120), yy = 150 - hh;
      bars.appendChild(sv('rect', { x: cx - 14, y: yy, width: 28, height: hh, fill: '#2E67C2' }));
      bars.appendChild(sv('text', { x: cx, y: hh > 20 ? yy + 16 : yy - 4, fill: hh > 20 ? '#fff' : '#2E67C2', 'font-size': 12, 'font-weight': 800, 'text-anchor': 'middle' }, x.st.done));
      bars.appendChild(sv('line', { x1: cx, x2: cx, y1: 150, y2: 157, stroke: '#67FFE4' }));
      bars.appendChild(sv('text', { x: cx, y: 168, fill: '#676867', 'font-size': 8.5, 'font-weight': 700, 'text-anchor': 'middle' }, coShortAr(x.c)));
    });
    // دائرة: في موعدها مقابل المتأخرة
    var pie = sv('svg', { viewBox: '0 0 200 170', width: 176, height: 150 });
    var cx0 = 100, cy0 = 85, R = 72, f = vs.due ? vs.onTime / vs.due : 0;
    pie.appendChild(sv('circle', { cx: cx0, cy: cy0, r: R + 5, fill: 'none', stroke: '#2E67C2' }));
    pie.appendChild(sv('circle', { cx: cx0, cy: cy0, r: R, fill: vs.due ? '#2E67C2' : '#E8EDF7' }));
    if (vs.due && f < 1 && f > 0) {
      var a = -Math.PI / 2 + 2 * Math.PI * f;
      pie.appendChild(sv('path', { d: 'M' + cx0 + ',' + cy0 + ' L' + (cx0 + R * Math.cos(a)) + ',' + (cy0 + R * Math.sin(a)) + ' A' + R + ',' + R + ' 0 ' + (f < .5 ? 1 : 0) + ' 1 ' + cx0 + ',' + (cy0 - R) + ' Z', fill: '#7fb0ee' }));
    }
    pie.appendChild(sv('text', { x: cx0 - 12, y: cy0 + 14, fill: vs.due ? '#fff' : '#676867', 'font-size': 24, 'font-weight': 800, 'text-anchor': 'middle' }, vs.onTime));
    pie.appendChild(sv('text', { x: cx0 - 12, y: cy0 + 30, fill: vs.due ? '#fff' : '#676867', 'font-size': 10, 'text-anchor': 'middle' }, 'في موعدها'));
    if (vs.due - vs.onTime > 0) { pie.appendChild(sv('text', { x: cx0 + 22, y: cy0 - 38, fill: '#fff', 'font-size': 15, 'font-weight': 800, 'text-anchor': 'middle' }, vs.due - vs.onTime)); pie.appendChild(sv('text', { x: cx0 + 22, y: cy0 - 26, fill: '#fff', 'font-size': 8.5, 'text-anchor': 'middle' }, 'متأخرة/فائتة')); }
    var tbody = h('tbody', null, rows.map(function (x) {
      var p = x.st.pct;
      return h('tr', null, h('td', null, h('b', { text: coShortAr(x.c) })), h('td', { text: x.spec }), h('td', { class: 'n', text: String(x.st.due) }), h('td', { class: 'n', text: String(x.st.done) }), h('td', { class: 'n', text: String(x.st.onTime) }), h('td', { class: 'n', text: String(x.st.late) }),
        h('td', null, h('span', { class: 'rp-pbar' }, h('i', { style: 'width:' + (p || 0) + '%;background:' + rpCol(p) })), h('b', { style: 'color:' + rpCol(p), text: p === null ? '—' : p + '%' })), h('td', null, rpStatus(p)));
    }));
    var page1 = rpPage(1, [
      h('div', { class: 'rp-ttl' }, 'تقرير الأداء الشهري', h('br'), 'لعقود الصيانة'),
      h('div', { class: 'rp-sub', text: 'إدارة المرافق — متابعة الزيارات والالتزام بالمواعيد' }),
      h('div', { class: 'rp-meta' }, h('div', null, 'الفترة: ', h('b', { text: '1 – ' + new Date(y, m + 1, 0).getDate() + ' ' + AR_M[m] + ' ' + y })), h('div', null, 'تاريخ الإصدار: ', h('b', { text: arDate(new Date()) })), h('div', null, 'رقم التقرير: ', h('b', { text: 'MC-' + y + '-' + ('0' + (m + 1)).slice(-2) }))),
      rpH2('rep', 'ملخص الشهر'), kp,
      h('div', { class: 'rp-two', style: 'margin-top:16px' },
        h('div', { class: 'rp-box' }, h('h4', { text: 'الزيارات المنفذة حسب الشركة' }), h('p', { text: 'عدد الزيارات المنفذة خلال الشهر' }), bars),
        h('div', { class: 'rp-box', style: 'text-align:center' }, h('h4', { style: 'text-align:right', text: 'الزيارات في موعدها' }), h('p', { style: 'text-align:right', text: 'من إجمالي الزيارات المستحقة' }), pie)),
      rpH2('co', 'التزام الشركات'),
      h('table', { class: 'rp-tbl' }, h('thead', null, h('tr', null, ['الشركة', 'النشاط', 'مستحقة', 'منفذة', 'في موعدها', 'متأخرة', 'نسبة الالتزام', 'التقييم'].map(function (t, i) { return h('th', { class: i >= 2 && i <= 5 ? 'n' : '', text: t }); }))), tbody)
    ]);
    // الصفحة 2: الملاحظات والتوصيات والتوقيع
    var notes = autoNotes(rows, vs, urg, lim);
    var page2 = rpPage(2, [
      h('div', { class: 'rp-ttl', style: 'font-size:24px', text: 'الملاحظات والتوصيات' }),
      h('div', { class: 'rp-sub', text: AR_M[m] + ' ' + y + ' · تُستخرج تلقائياً من سجلات النظام' }),
      rpH2('alert', 'الزيارات المتأخرة والفائتة'), lateTable(vs.lateList, 14),
      rpH2('doc', 'العقود التي تحتاج انتباه'), contractsAttention(),
      rpH2('info', 'التوصيات'), h('ul', { class: 'rp-notes' }, notes.map(function (n) { return h('li', { text: n }); })),
      sigBlock()
    ]);
    showReport('تقرير ' + AR_M[m] + ' ' + y, [page1, page2]);
  }
  function coShortAr(c) { return shortName(c.name); }
  function lateTable(list, max) {
    if (!list.length) return h('div', { class: 'rp-empty', text: 'لا توجد زيارات متأخرة أو فائتة في هذه الفترة ✓' });
    var rows = list.slice(0, max).map(function (v) {
      var c = contract(v.contractId), done = isDone(v);
      return h('tr', null, h('td', { text: arDay(v.plannedDate) }), h('td', { text: coShortAr(byId(D().companies, v.companyId) || { name: '—' }) }), h('td', { text: c ? c.title : '—' }),
        h('td', { text: v.checkIn ? arDate(v.checkIn) + ' ' + arTime(v.checkIn) : '—' }), h('td', null, h('span', { class: 'rp-st ' + (done ? 'rs-o' : 'rs-r'), text: done ? 'منفذة متأخرة' : 'فائتة' })));
    });
    return h('div', null, h('table', { class: 'rp-tbl' }, h('thead', null, h('tr', null, ['الموعد', 'الشركة', 'العقد', 'الوصول', 'الحالة'].map(function (t) { return h('th', { text: t }); }))), h('tbody', null, rows)),
      list.length > max ? h('div', { class: 'rp-empty', text: '… و' + (list.length - max) + ' زيارات أخرى (السجل الكامل في ملف Excel)' }) : null);
  }
  function contractsAttention() {
    var list = (D().contracts || []).filter(function (c) { return c.state === 'قريب الانتهاء' || c.state === 'منتهي'; });
    if (!list.length) return h('div', { class: 'rp-empty', text: 'كل العقود سارية ✓' });
    return h('table', { class: 'rp-tbl' }, h('thead', null, h('tr', null, ['العقد', 'الشركة', 'النهاية', 'الحالة'].map(function (t) { return h('th', { text: t }); }))),
      h('tbody', null, list.map(function (c) {
        return h('tr', null, h('td', { text: c.title }), h('td', { text: coShortAr(byId(D().companies, c.companyId) || { name: '—' }) }), h('td', { text: arDate(c.end) }),
          h('td', null, h('span', { class: 'rp-st ' + (c.state === 'منتهي' ? 'rs-r' : 'rs-o'), text: c.state === 'منتهي' ? 'منتهي' : 'باقي ' + c.daysLeft + ' يوم' })));
      })));
  }
  function autoNotes(rows, vs, urg, lim) {
    var n = [];
    var weak = rows.filter(function (x) { return x.st.pct !== null && x.st.pct < 85; });
    weak.forEach(function (x) { n.push('التزام ' + coShortAr(x.c) + ' ' + x.st.pct + '% (أقل من 85%): يُطلب من الشركة الالتزام بمواعيد الزيارات، ويُتابع في الشهر القادم.'); });
    if (vs.pct !== null && vs.pct < 95) n.push('الالتزام العام ' + vs.pct + '% أقل من الهدف 95%؛ يُوصى بالمتابعة الأسبوعية للشركات الأقل التزاماً.');
    if (vs.pct !== null && vs.pct >= 95) n.push('الالتزام العام ' + vs.pct + '% حقق الهدف 95% ✓');
    if (urg !== null && urg > lim) n.push('متوسط الاستجابة للبلاغات العاجلة ' + urg + ' ساعة تجاوز الحد (' + lim + ' ساعات)؛ يُوصى بالتصعيد للمشتريات.');
    (D().contracts || []).filter(function (c) { return c.state === 'منتهي'; }).forEach(function (c) { n.push('عقد «' + c.title + '» منتهٍ منذ ' + arDate(c.end) + ' — يُوصى بإحالة طلب التجديد للمشتريات.'); });
    (D().contracts || []).filter(function (c) { return c.state === 'قريب الانتهاء'; }).forEach(function (c) { n.push('عقد «' + c.title + '» ينتهي ' + arDate(c.end) + ' (باقي ' + c.daysLeft + ' يوم) — يُبدأ بإجراءات التجديد.'); });
    if (!n.length) n.push('لا توجد ملاحظات جوهرية لهذه الفترة.');
    return n.slice(0, 8);
  }
  function sigBlock() { return h('div', { class: 'rp-sig' }, h('div', null, h('b', { text: 'أعدّه' }), 'م. مشاري المطيري — مساعد أخصائي مرافق'), h('div', null, h('b', { text: 'اعتمده' }), 'مشرف إدارة المرافق')); }
  function companyReport(cid, y, m) {
    var c = byId(D().companies, cid); if (!c) return;
    var r = monthRange(y, m), st = visitStats(r[0], r[1], cid);
    var k = (D().contracts || []).filter(function (x) { return x.companyId === cid; })[0];
    var all = (D().visits || []).filter(function (v) { var p = toDate(v.plannedDate); return v.companyId === cid && p && p >= r[0] && p < r[1]; }).sort(function (a, b) { return toDate(a.plannedDate) - toDate(b.plannedDate); });
    var rows = all.slice(0, 14).map(function (v) {
      var done = isDone(v), ok = onTime(v), past = startDay(toDate(v.plannedDate)) < startDay(new Date());
      var stEl = done ? h('span', { class: 'rp-st ' + (ok ? 'rs-g' : 'rs-o'), text: ok ? 'في موعدها' : 'متأخرة' }) : past ? h('span', { class: 'rp-st rs-r', text: 'فائتة' }) : h('span', { class: 'rp-st rs-o', text: 'قادمة' });
      var dur = v.checkIn && v.checkOut ? Math.round((toDate(v.checkOut) - toDate(v.checkIn)) / 60000) : null;
      return h('tr', null, h('td', { text: arDay(v.plannedDate) }), h('td', { text: v.checkIn ? arTime(v.checkIn) : '—' }), h('td', { text: dur === null ? '—' : Math.floor(dur / 60) + ':' + ('0' + dur % 60).slice(-2) + ' س' }),
        h('td', { text: v.works || (done ? '—' : '') }), h('td', null, stEl));
    });
    var wos = (D().workOrders || []).filter(function (w) { var d = toDate(w.createdAt); return w.companyId === cid && d && d >= r[0] && d < r[1]; });
    var resp = wos.filter(function (w) { return w.respondedAt; });
    var avg = resp.length ? Math.round(resp.reduce(function (s, w) { return s + (toDate(w.respondedAt) - toDate(w.approvedAt || w.createdAt)) / 3600000; }, 0) / resp.length * 10) / 10 : null;
    var lastDone = all.filter(isDone).pop();
    var nPhotos = lastDone ? String(lastDone.photosBefore || '').split(',').filter(String).length + String(lastDone.photosAfter || '').split(',').filter(String).length : 0;
    var notes = [];
    if (st.pct !== null && st.pct < 90) notes.push('نسبة الالتزام ' + st.pct + '%؛ يُطلب من الشركة الالتزام بمواعيد الزيارات.');
    if (st.late) notes.push('عدد الزيارات المتأخرة أو الفائتة: ' + st.late + '.');
    (D().escalations || []).filter(function (e) { var d = toDate(e.createdAt); return e.companyId === cid && d && d >= r[0] && d < r[1]; }).forEach(function (e) { notes.push('تصعيد للمشتريات بتاريخ ' + arDate(e.createdAt) + ': ' + e.reason); });
    if (k && (k.state === 'منتهي' || k.state === 'قريب الانتهاء')) notes.push('العقد ' + (k.state === 'منتهي' ? 'منتهٍ منذ ' : 'ينتهي في ') + arDate(k.end) + ' — يُوصى بإحالة طلب التجديد للمشتريات.');
    if (!notes.length) notes.push('أداء الشركة جيد خلال الفترة ولا توجد ملاحظات جوهرية.');
    var sumT = h('table', { class: 'rp-tbl', style: 'margin-top:6px' }, h('tbody', null,
      [['زيارات مستحقة', st.due], ['منفذة', st.done], ['في موعدها', st.onTime], ['متأخرة / فائتة', st.late], ['بلاغات / متوسط الاستجابة', wos.length + ' / ' + (avg === null ? '—' : avg + ' س')]].map(function (x) { return h('tr', null, h('td', { text: x[0] }), h('td', { class: 'n', text: String(x[1]) })); }),
      h('tr', null, h('td', null, h('b', { text: 'نسبة الالتزام' })), h('td', { class: 'n', style: 'color:' + rpCol(st.pct), text: st.pct === null ? '—' : st.pct + '%' }))));
    var page = rpPage(1, [
      h('div', { class: 'rp-ttl', style: 'font-size:26px', text: 'تقرير شركة: ' + c.name }),
      h('div', { class: 'rp-sub', text: (k ? 'عقد ' + k.title + ' · ' + k.frequency + ' · ' : '') + AR_M[m] + ' ' + y }),
      rpH2('cal', 'سجل الزيارات'),
      rows.length ? h('table', { class: 'rp-tbl' }, h('thead', null, h('tr', null, ['الموعد', 'وقت الوصول', 'المدة', 'الأعمال المنفذة', 'الحالة'].map(function (t) { return h('th', { text: t }); }))), h('tbody', null, rows)) : h('div', { class: 'rp-empty', text: 'لا توجد زيارات مجدولة في هذا الشهر' }),
      all.length > 14 ? h('div', { class: 'rp-empty', text: '… و' + (all.length - 14) + ' زيارات أخرى (السجل الكامل في ملف Excel)' }) : null,
      h('div', { class: 'rp-two', style: 'margin-top:14px' },
        h('div', { class: 'rp-box' }, h('h4', { text: 'الملخص' }), sumT),
        h('div', { class: 'rp-box' }, h('h4', { text: 'التوثيق بالصور' }), h('p', { text: lastDone ? 'آخر زيارة منفذة: ' + arDate(lastDone.plannedDate) + ' · ' + nPhotos + ' صور (قبل/بعد) محفوظة في مجلد الصور' : 'لا توجد زيارات منفذة في الفترة' }),
          h('div', { class: 'rp-photos' }, ['قبل', 'قبل', 'بعد', 'بعد'].map(function (t) { return h('div', { text: t }); })))),
      rpH2('doc', 'الملاحظات والتوصيات'), h('ul', { class: 'rp-notes' }, notes.map(function (n) { return h('li', { text: n }); })),
      sigBlock()
    ]);
    showReport('تقرير ' + coShortAr(c) + ' · ' + AR_M[m] + ' ' + y, [page]);
  }
  function lateReport(y, m) {
    var r = monthRange(y, m), vs = visitStats(r[0], r[1]);
    var rows = companyRows(r[0], r[1]).filter(function (x) { return x.st.late > 0; });
    var page = rpPage(1, [
      h('div', { class: 'rp-ttl', style: 'font-size:26px', text: 'تقرير الزيارات المتأخرة والفائتة' }),
      h('div', { class: 'rp-sub', text: AR_M[m] + ' ' + y + ' · ' + vs.late + ' زيارة من أصل ' + vs.due + ' مستحقة' }),
      rpH2('co', 'حسب الشركة'),
      rows.length ? h('table', { class: 'rp-tbl' }, h('thead', null, h('tr', null, ['الشركة', 'النشاط', 'مستحقة', 'متأخرة / فائتة', 'نسبة الالتزام'].map(function (t) { return h('th', { text: t }); }))),
        h('tbody', null, rows.map(function (x) { return h('tr', null, h('td', null, h('b', { text: coShortAr(x.c) })), h('td', { text: x.spec }), h('td', { class: 'n', text: String(x.st.due) }), h('td', { class: 'n', text: String(x.st.late) }), h('td', { class: 'n', style: 'color:' + rpCol(x.st.pct), text: x.st.pct === null ? '—' : x.st.pct + '%' })); })))
        : h('div', { class: 'rp-empty', text: 'لا توجد زيارات متأخرة أو فائتة في هذه الفترة ✓' }),
      rpH2('alert', 'التفاصيل'), lateTable(vs.lateList, 18), sigBlock()
    ]);
    showReport('الزيارات المتأخرة · ' + AR_M[m] + ' ' + y, [page]);
  }
  /** تصدير CSV (يفتح في Excel بالعربي بفضل علامة BOM) */
  function exportCsv() {
    function q(v) { v = v === null || v === undefined ? '' : String(v); if (/^[=+\-@]/.test(v)) v = "'" + v; return '"' + v.replace(/"/g, '""') + '"'; }
    var lines = [['النوع', 'الرقم', 'الشركة', 'العقد/العنوان', 'المبنى', 'الموعد/التاريخ', 'الحالة', 'وقت الوصول', 'وقت الخروج', 'في الموعد', 'الأعمال/التفاصيل'].map(q).join(',')];
    (D().visits || []).forEach(function (v) {
      lines.push(['زيارة', v.id, coName(v.companyId), contractTitle(v.contractId), v.buildingId || '', v.plannedDate ? ymd(toDate(v.plannedDate)) : '', v.status, v.checkIn ? fDT(v.checkIn) : '', v.checkOut ? fDT(v.checkOut) : '', v.checkIn ? (onTime(v) ? 'نعم' : 'لا') : '', v.works || ''].map(q).join(','));
    });
    (D().workOrders || []).forEach(function (w) {
      lines.push(['أمر عمل', w.id, w.companyId ? coName(w.companyId) : 'داخلي', w.title, w.buildingId || '', w.createdAt ? fDT(w.createdAt) : '', w.status, w.respondedAt ? fDT(w.respondedAt) : '', w.completedAt ? fDT(w.completedAt) : '', w.responseDue ? (w.respondedAt && toDate(w.respondedAt) <= toDate(w.responseDue) ? 'نعم' : 'لا') : '', w.details || ''].map(q).join(','));
    });
    var blob = new Blob(['﻿' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8' });
    var url = URL.createObjectURL(blob);
    var a = h('a', { href: url, download: 'عقود-الصيانة-' + ymd(new Date()) + '.csv', style: 'display:none' });
    document.body.appendChild(a); a.click();
    setTimeout(function () { document.body.removeChild(a); URL.revokeObjectURL(url); }, 1500);
    toast(L('تم تجهيز الملف', 'File ready'));
  }

  var VIEWS = {
    home: homeView, orders: ordersView, report: reportView, visits: visitsView, contracts: contractsView, escalations: escalationsView, reports: reportsView,
    inquiries: inquiriesView, companies: companiesView, users: usersView, kpis: kpisView, alerts: alertsView, more: moreView, account: accountView, about: aboutView
  };

  /* ---------------- التشغيل ---------------- */
  function offlineBanner() {
    var el = document.getElementById('offline');
    if (!navigator.onLine && !el) document.body.appendChild(h('div', { id: 'offline', class: 'offline', text: L('لا يوجد اتصال بالإنترنت', 'No internet connection') }));
    if (navigator.onLine && el) el.parentNode.removeChild(el);
  }
  window.addEventListener('online', offlineBanner);
  window.addEventListener('offline', offlineBanner);

  applyLang(); applyTheme();
  if (!document.querySelector('.bg')) document.body.insertBefore(h('div', { class: 'bg', 'aria-hidden': 'true' }), document.body.firstChild);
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
