/* صفحه‌ها (۱): خانه، حواله‌ها، مشتریان، اطلاعات مشتریان، گزارش‌ها + اجزای مشترک استعلام */
'use strict';
const Pages = {};
const TAB_FA = { parquet: 'پارکت', mdf: 'ام‌دی‌اف', raw: 'ام‌دی‌اف خام' };

function searchBox(ph, val) { return '<input class="search" id="q" type="search" enterkeyhint="search" placeholder="' + esc(ph) + '" value="' + esc(val || '') + '" autocomplete="off">'; }
function noData(name) { return '<div class="card empty">' + esc(name) + ' هنوز دریافت نشده.<br>با دکمه‌ی ⟳ بالای صفحه به‌روزرسانی کنید.' + (Store.err[name] ? '<div class="err-t">' + esc(Store.err[name]) + '</div>' : '') + '</div>'; }
function snapMissing(k) {
  return '<div class="card empty">داده‌ی «' + esc(DS[k].label) + '» هنوز در ابر نیست.<br><span class="muted">در ویندوز یک‌بار «ارسال به ابر» را بزنید و فایل SUPABASE_MOBILE.sql را در Supabase اجرا کرده باشید.</span>' + (Store.err[k] ? '<div class="err-t">' + esc(Store.err[k]) + '</div>' : '') + '</div>';
}
function kpi(cls, label, value, sub) { return '<div class="kpi ' + cls + '"><div class="l">' + esc(label) + '</div><div class="v">' + value + '</div>' + (sub ? '<div class="s">' + sub + '</div>' : '') + '</div>'; }

/* ── مالیات ۱۰٪ استعلام (مثل ویندوز) ── */
function taxUnit(p) { p = Math.round(+p || 0); return Math.floor((p * 10 + 10) / 11); }
function taxIncl(u) { return Math.floor((u * 11 + 5) / 10); }
function taxAmt(b) { return Math.floor((b + 5) / 10); }
function roundK(n) { return Math.floor((Math.round(n) + 500) / 1000) * 1000; }
function inqSub(rows) { return rows.reduce((a, r) => a + amount(r.cost), 0); }
function inqPay(rows, debt, disc) { const t = inqSub(rows) + debt - disc; return rows.some(r => r.tax) ? roundK(t) : t; }
function inqHasTax(d) { return (d.rows || []).some(r => r.tax); }

/* ── ستون‌ها و جدول استعلام (مثل خروجی ویندوز) ── */
function inqCols(tab) {
  if (tab === 'mdf') return { h: ['ردیف', 'نوع کالا', 'کد', 'پالت', 'ورق', 'قیمت واحد', 'هزینه (ریال)'], c: r => [r.type || '', r.code || '', qtyInt(r.qty1), fm(num(r.qty2), 3), fmt(r.price), fmt(r.cost)] };
  if (tab === 'raw') return { h: ['ردیف', 'نوع کالا', 'سایز', 'پالت', 'ورق', 'قیمت واحد', 'هزینه (ریال)'], c: r => [r.type || '', r.size || '', qtyInt(r.qty1), fm(num(r.qty2), 3), fmt(r.price), fmt(r.cost)] };
  return { h: ['ردیف', 'کد کالا', 'نوع کالا', 'گرید', 'کارتن', 'متر مربع', 'قیمت واحد', 'هزینه (ریال)'], c: r => [en(r.code || ''), r.type || '', r.grade || '', qtyInt(r.qty1), fm(num(r.qty2), 4), fmt(r.price), fmt(r.cost)] };
}
function inqTotals(d) {
  const rows = d.rows || [], sub = inqSub(rows), debt = amount(d.debt), disc = amount(d.discount);
  const total = d.total != null && d.total !== '' ? amount(d.total) : inqPay(rows, debt, disc);
  return { sub, debt, disc, total };
}
function inqTable(d) {                    // روی موبایل: هر قلم یک کارت خوانا (به‌جای جدول عریض)
  const t = d.tab || 'parquet', rows = d.rows || [], u = t === 'parquet' ? ['کارتن', 'متر مربع'] : ['پالت', 'ورق'];
  return rows.map((r, i) => {
    const title = [r.code ? fa(en(r.code)) : '', r.type || '', r.grade || '', r.size || ''].filter(Boolean).join(' · ');
    return '<div style="border-bottom:1px solid var(--line);padding:8px 0"><div class="row between"><b style="flex:1">' + fa(i + 1) + ') ' + esc(title) + '</b><span class="amt">' + fmt(r.cost) + '</span></div>' +
      '<div class="muted" style="display:flex;gap:14px;flex-wrap:wrap;margin-top:2px">' +
      (r.qty1 !== '' && r.qty1 != null ? '<span>' + u[0] + ': <b>' + fa(qtyInt(r.qty1)) + '</b></span>' : '') +
      (r.qty2 !== '' && r.qty2 != null ? '<span>' + u[1] + ': <b>' + fm(num(r.qty2), 4) + '</b></span>' : '') +
      (r.tax ? '<span>فی: <b>' + fmt(r.unit_ex) + '</b></span><span>با مالیات: <b>' + fmt(r.unit_tax) + '</b></span><span>مالیات: <b>' + fmt(r.tax_amt) + '</b></span>' : (r.price ? '<span>فی: <b>' + fmt(r.price) + '</b></span>' : '')) + '</div></div>';
  }).join('');
}
function inqSummaryHtml(d) {
  const T = inqTotals(d);
  let h = '<div class="pill-row"><span>جمع اقلام</span><b>' + fmt(T.sub) + ' ریال</b></div>';
  if (T.debt) h += '<div class="pill-row"><span>مانده قبلی</span><b>' + fmt(T.debt) + '</b></div>';
  if (T.disc) h += '<div class="pill-row"><span>تخفیف</span><b>' + fmt(T.disc) + '</b></div>';
  h += '<div class="pill-row"><span><b>مبلغ کل</b></span><b class="amt">' + fmt(T.total) + ' ریال</b></div>';
  return h;
}
function inqMeters(d) { return (d.tab || 'parquet') !== 'parquet' ? 0 : (d.rows || []).reduce((s, r) => s + num(r.qty2), 0); }
function inqSheets(d) { return (d.tab || 'parquet') === 'parquet' ? 0 : (d.rows || []).reduce((s, r) => s + num(r.qty2), 0); }
function inqQty(d) { return (d.tab || 'parquet') === 'parquet' ? fm(inqMeters(d), 1) + ' متر مربع' : fm(inqSheets(d), 0) + ' ورق'; }
function inqText(d, buyerFallback) {                      // متن آماده‌ی پیام‌رسان
  const t = d.tab || 'parquet', rows = d.rows || [], T = inqTotals(d), u = t === 'parquet' ? ['کارتن', 'متر مربع'] : ['پالت', 'ورق'];
  const L = ['*استعلام قیمت' + (TAB_FA[t] ? ' ' + TAB_FA[t] : '') + '*'];
  L.push('خریدار: ' + (d.buyer || buyerFallback || '—'));
  if (d.date) L.push('تاریخ: ' + fa(en(d.date)));
  if (d.warehouse) L.push('انبار: ' + d.warehouse);
  L.push('');
  rows.forEach((r, i) => {
    const b = [fa(i + 1) + ')'];
    if (r.code) b.push('کد ' + fa(en(r.code)));
    if (r.type) b.push(r.type);
    if (r.grade) b.push(r.grade);
    if (r.size) b.push(r.size);
    if (r.qty1 !== '' && r.qty1 != null) b.push(fa(qtyInt(r.qty1)) + ' ' + u[0]);
    if (r.qty2 !== '' && r.qty2 != null) b.push(fm(num(r.qty2), 4) + ' ' + u[1]);
    if (r.tax) { b.push('فی ' + fmt(r.unit_ex)); b.push('با مالیات ' + fmt(r.unit_tax)); b.push('مالیات ' + fmt(r.tax_amt)); } else if (r.price) b.push('فی ' + fmt(r.price));
    b.push('= ' + fmt(r.cost));
    L.push(b.join(' · '));
  });
  L.push('');
  L.push('جمع اقلام: ' + fmt(T.sub) + ' ریال');
  if (T.debt) L.push('مانده قبلی: ' + fmt(T.debt) + ' ریال');
  if (T.disc) L.push('تخفیف: ' + fmt(T.disc) + ' ریال');
  L.push('*مبلغ کل: ' + fmt(T.total) + ' ریال*');
  if (d.transport) L.push('حمل: ' + d.transport);
  if (d.validity) L.push('اعتبار: ' + d.validity);
  if (d.shaba) L.push('شبا: ' + d.shaba);
  return L.join('\n');
}

/* ── خانه ── */
Pages.home = {
  title: 'خانه',
  render(root) {
    const inv = Store.data.invoices;
    if (!inv) { root.innerHTML = noData('حواله‌ها'); return; }
    const t = todayJ(), wk = weekKey(t[0] + '/' + p2(t[1]) + '/' + p2(t[2]));
    let w = 0, wm = 0, m = 0, mm = 0, y = 0, ym = 0, wsh = 0, msh = 0, ysh = 0;
    const mp = t[0] + '/' + p2(t[1]);
    inv.forEach(i => {
      const ds = en(i.date || ''), a = amount(i.total), k = weekKey(ds);
      if (ds.slice(0, 4) === String(t[0])) { y += a; ym += invMeters(i); ysh += invSheets(i); }
      if (ds.slice(0, 7) === mp) { m += a; mm += invMeters(i); msh += invSheets(i); }
      if (k && wk && k[0] === wk[0] && k[1] === wk[1]) { w += a; wm += invMeters(i); wsh += invSheets(i); }
    });
    const cs = customerSummaries(), deb = cs.filter(c => c.bal > 0).sort((a, b) => b.bal - a.bal), cre = cs.filter(c => c.bal < 0).sort((a, b) => a.bal - b.bal);
    const recent = inv.slice().sort((a, b) => (en(b.date) + (b.time || '')).localeCompare(en(a.date) + (a.time || ''))).slice(0, 8);
    const top = cs.filter(c => c.year > 0).sort((a, b) => b.year - a.year).slice(0, 8);
    root.innerHTML =
      '<div class="grid2">' + kpi('b-blue', 'حواله — این هفته', fmt(w), qsub(wm, wsh)) + kpi('b-green', 'حواله — این ماه', fmt(m), qsub(mm, msh)) + '<div style="grid-column:1/-1">' + kpi('b-violet', 'حواله — امسال', fmt(y), qsub(ym, ysh)) + '</div></div>' +
      (isOwner() && Store.data.store ? (() => { const P = storePeriods(); return '<h2 style="margin:14px 4px 6px;font-size:15px">فروشگاه</h2><div class="grid2">' + kpi('b-blue', 'فروشگاه — این هفته', fmt(P.w.a), qsub(P.w.m, P.w.sh)) + kpi('b-green', 'فروشگاه — این ماه', fmt(P.m.a), qsub(P.m.m, P.m.sh)) + '<div style="grid-column:1/-1">' + kpi('b-violet', 'فروشگاه — امسال', fmt(P.y.a), qsub(P.y.m, P.y.sh)) + '</div></div>'; })() : '') +
      '<div class="card" style="margin-top:12px"><h2>حواله‌های اخیر</h2>' + recent.map(invItemHtml).join('') + '</div>' +
      '<div class="card"><h2>برترین مشتریان امسال</h2>' + (top.length ? top.map((c, i) => '<div class="pill-row"><span>' + fa(i + 1) + '. ' + esc(c.name) + '</span><b class="amt">' + fmt(c.year) + '</b></div>').join('') : '<div class="empty">—</div>') + '</div>' +
      '<div class="grid2"><div class="card"><h2 class="debt">بدهکارها</h2>' + (deb.slice(0, 6).map(c => '<div class="pill-row" data-stm="' + esc(c.name) + '" style="cursor:pointer"><span>' + esc(c.name) + '</span><b class="debt">' + fmt(c.bal) + '</b></div>').join('') || '<div class="empty">—</div>') + '</div>' +
      '<div class="card"><h2 class="cred">طلبکارها</h2>' + (cre.slice(0, 6).map(c => '<div class="pill-row" data-stm="' + esc(c.name) + '" style="cursor:pointer"><span>' + esc(c.name) + '</span><b class="cred">' + fmt(-c.bal) + '</b></div>').join('') || '<div class="empty">—</div>') + '</div></div>';
    root.querySelectorAll('[data-inv]').forEach(el => el.onclick = () => showInvoice(+el.dataset.inv));
    root.querySelectorAll('[data-stm]').forEach(el => el.onclick = () => showStatement(el.dataset.stm));
  }
};

/* ── صورت‌حساب بدهکاری/طلبکاری مشتری (هم‌قالب استعلام) ── */
function stmItems(i) {                         // اقلام حواله برای زیرجدول (پارکت: کارتن/متر مربع ، ام دی اف: پالت/ورق)
  const d = itemsOf(i); if (!d || !(d.rows || []).length) return [];
  const mdf = (d.tab || 'parquet') !== 'parquet', u1 = mdf ? 'پالت' : 'کارتن', u2 = mdf ? 'ورق' : 'متر مربع';
  return d.rows.map(r => { r = r || {}; const q1 = qtyInt(r.qty1), q2 = +en(r.qty2 || 0) || 0;
    return { u1, u2, name: String(r.name || r.type || '—') + (r.grade ? ' (' + r.grade + ')' : ''), q1: q1 ? fa(q1) : '', q2: q2 ? fa(String(Math.round(q2 * 10000) / 10000).replace('.', '٫')) : '', price: amount(r.price) ? fmt(r.price) : '', cost: amount(r.cost) ? fmt(r.cost) : '' }; });
}
function stmCompute(name) {
  const invs = (Store.data.invoices || []).filter(i => i.customer === name), adjR = (Store.data.balances || []).find(b => b.customer === name), adj = adjR ? amount(adjR.adjustment) : 0;
  const debts = [], F = fifoFor(name); let credit = F.net < 0 ? -F.net : 0;
  invs.forEach(i => { const b = F.alloc[i.id] || 0; if (b > 0) debts.push({ no: en(i.invoice_no || ''), date: en(i.date || ''), total: amount(i.total), paid: amount(i.total) - b, rem: b, items: stmItems(i) }); });
  const extra = F.left > 0 ? F.left : 0;
  debts.sort((a, b) => (a.date + a.no).localeCompare(b.date + b.no));
  return { debts, credit, extra, balance: debts.reduce((x, d) => x + d.rem, 0) + extra - credit };
}
/* نسخه‌ی رندشده برای PDF: مانده‌ها به نزدیک‌ترین هزار؛ مبلغ و پرداخت با خرده می‌ماند */
function stmRound(st) {
  const debts = st.debts.map(d => Object.assign({}, d, { rem: roundK(d.rem) })), extra = st.extra ? roundK(st.extra) : 0, credit = st.credit ? roundK(st.credit) : 0;
  return { debts, extra, credit, balance: debts.reduce((x, d) => x + d.rem, 0) + extra - credit };
}
/* راس کل (تاریخ): سررسید هر حواله = تاریخ حواله + مهلت (روز)؛ راس = میانگین وزنیِ این تاریخ‌ها با وزن مانده.
   فقط حواله‌های دارای روز و تاریخ خوانا. برمی‌گرداند { date: [y,m,d], used, tot } یا null */
function stmRas(debts) {
  let num = 0, den = 0, used = 0;
  (debts || []).forEach(d => {
    const dy = Math.floor(+d.days || 0), rem = +d.rem || 0, jd = parseJ(d.date || '');
    if (dy <= 0 || rem <= 0 || !jd) return;
    const g = j2g(jd[0], jd[1], jd[2]), day = Math.round(Date.UTC(g[0], g[1] - 1, g[2]) / 86400000) + dy;
    num += rem * day; den += rem; used++;
  });
  if (den <= 0) return null;
  const avg = new Date(Math.floor(num / den + 0.5) * 86400000);
  return { date: g2j(avg.getUTCFullYear(), avg.getUTCMonth() + 1, avg.getUTCDate()), used, tot: (debts || []).length };
}
function stmCanvas(name, st) {
  const W = 800, S = 3, font = 'Vazirmatn, Tahoma, sans-serif', BLUE = '#1565C0', RED = '#DC2626', cred = st.balance < 0;
  const sums = []; if (!cred) { if (st.debts.length) sums.push(['جمع حواله‌های تسویه‌نشده', fmt(st.debts.reduce((a, d) => a + d.rem, 0)), '#0F172A']); if (st.extra) sums.push(['تعدیل / بدهی پیشین', fmt(st.extra), '#0F172A']); if (st.credit) sums.push(['طلبکاری (کسر از جمع)', '−' + fmt(st.credit), '#059669']); }
  const mc = document.createElement('canvas').getContext('2d'); mc.font = '400 10.5px ' + font;
  const IW = W - 36, SF = [0.40, 0.10, 0.14, 0.18, 0.18], SW = SF.map(f => f * IW), LH = 14, HH = 20;
  const subs = cred ? [] : st.debts.map(d => (d.items || []).map(it => { const L = wrapLines(mc, it.name, SW[0] - 8); return { it, L, h: Math.max(22, L.length * LH + 8) }; }));
  const subH = subs.reduce((a, l) => a + (l.length ? HH + l.reduce((x, r) => x + r.h, 0) + 10 : 0), 0);
  const n = cred ? 0 : st.debts.length, RH = 40, wordsTxt = numberToWords(Math.abs(st.balance)) + ' ریال';
  const ras = cred ? null : stmRas(st.debts), RX = ras ? 30 : 0;
  const H = 70 + 12 + 78 + 12 + (cred ? 0 : 34 + n * RH + subH + 14) + sums.length * 30 + (sums.length ? 14 : 0) + 120 + RX + 16;
  const cv = document.createElement('canvas'); cv.width = W * S; cv.height = H * S; const c = cv.getContext('2d'); c.scale(S, S); c.direction = 'rtl'; c.textBaseline = 'middle';
  const rr = (x, y, w, h, r, f, st2) => { c.beginPath(); c.roundRect ? c.roundRect(x, y, w, h, r) : c.rect(x, y, w, h); if (f) { c.fillStyle = f; c.fill(); } if (st2) { c.strokeStyle = st2; c.lineWidth = 1.5; c.stroke(); } };
  const tx = (t, x, y, al, f, col) => { c.textAlign = al; c.font = f; c.fillStyle = col; c.fillText(t, x, y); };
  c.fillStyle = '#fff'; c.fillRect(0, 0, W, H);
  rr(0, 0, W, 70, [14, 14, 0, 0], BLUE); tx(cred ? 'اعلام طلبکاری' : 'اعلام بدهکاری', W - 18, 26, 'right', '800 18px ' + font, '#fff'); tx('SalesMate', W - 18, 52, 'right', '500 12px ' + font, 'rgba(255,255,255,.9)');
  let y = 82; const bw = (W - 10) / 1.7;
  rr(W - bw, y, bw, 78, 12, BLUE); tx('نام مشتری', W - 16, y + 18, 'right', '500 11px ' + font, 'rgba(255,255,255,.85)'); tx(name, W - 16, y + 46, 'right', '800 16px ' + font, '#fff');
  const dw = bw * 0.7; rr(0, y, dw, 78, 12, BLUE); tx('تاریخ', dw - 16, y + 18, 'right', '500 11px ' + font, 'rgba(255,255,255,.85)'); const t = todayJ(); tx(fa(jfmt(t[0], t[1], t[2])), dw - 16, y + 46, 'right', '800 16px ' + font, '#fff');
  y += 78 + 12;
  if (!cred) {
    const fr = [0.06, 0.14, 0.16, 0.22, 0.21, 0.21], cx = []; let acc = W; fr.forEach(f => { const w = f * W; cx.push(acc - w / 2); acc -= w; });
    rr(0, y, W, 34, 0, BLUE); ['ردیف', 'شماره حواله', 'تاریخ', 'مبلغ حواله (ریال)', 'مهلت (روز)', 'مانده (ریال)'].forEach((h, j) => tx(h, cx[j], y + 17, 'center', '700 11px ' + font, '#fff')); y += 34;
    st.debts.forEach((d, i) => { c.fillStyle = i % 2 ? '#fff' : '#f0f9ff'; c.fillRect(0, y, W, RH); [fa(i + 1), fa(d.no), fa(d.date), fmt(d.total), d.days ? fa(d.days) : '—'].forEach((v, j) => tx(v, cx[j], y + RH / 2, 'center', '500 13px ' + font, '#0F172A')); tx(fmt(d.rem), cx[5], y + RH / 2, 'center', '800 14px ' + font, RED); c.fillStyle = '#e0f2fe'; c.fillRect(0, y + RH - 1, W, 1); y += RH;
      const L = subs[i]; if (L.length) {
        const h = HH + L.reduce((x, r) => x + r.h, 0) + 10; c.fillStyle = '#f8fafc'; c.fillRect(0, y, W, h);
        const sx = []; let ax = W - 18; SW.forEach(w => { sx.push(ax - w / 2); ax -= w; });
        const u = L[0].it, hd = ['نام کالا', u.u1, u.u2, 'قیمت واحد', 'مبلغ'];
        hd.forEach((t, j) => tx(t, j === 0 ? W - 18 - 4 : sx[j], y + 4 + HH / 2, j === 0 ? 'right' : 'center', '400 10px ' + font, '#475569'));
        c.fillStyle = '#cbd5e1'; c.fillRect(18, y + 4 + HH, IW, 1); let yy = y + 4 + HH + 1;
        L.forEach(r => { r.L.forEach((l, k) => tx(l, W - 18 - 4, yy + 4 + LH * k + LH / 2, 'right', '400 10.5px ' + font, '#64748b'));
          [r.it.q1, r.it.q2, r.it.price, r.it.cost].forEach((t, j) => tx(t, sx[j + 1], yy + r.h / 2, 'center', '400 10.5px ' + font, '#64748b'));
          c.fillStyle = '#e2e8f0'; c.fillRect(18, yy + r.h - 1, IW, 1); yy += r.h; });
        y += h; c.fillStyle = '#e0f2fe'; c.fillRect(0, y - 1, W, 1);
      } });
    y += 14;
  }
  sums.forEach((r, i) => { c.fillStyle = i % 2 ? '#fff' : '#f0f9ff'; c.fillRect(0, y, W, 30); tx(r[0], W - 14, y + 15, 'right', '500 12px ' + font, '#64748b'); tx(r[1], 14, y + 15, 'left', '800 15px ' + font, r[2]); y += 30; });
  if (sums.length) y += 14;
  rr(0, y, W, 104 + RX, 14, cred ? '#ECFDF5' : '#FEF2F2', cred ? '#A7F3D0' : '#FECACA');
  tx(cred ? 'مبلغ طلب شما' : 'جمع کل بدهکاری', W - 18, y + 22, 'right', '500 13px ' + font, '#64748b');
  tx(fmt(Math.abs(st.balance)) + ' ریال', 18, y + 56, 'left', '900 28px ' + font, cred ? '#059669' : RED); tx(wordsTxt, W - 18, y + 84, 'right', '500 14px ' + font, '#475569');
  if (ras) tx('راس کل: ' + jfmt(ras.date[0], ras.date[1], ras.date[2]) + (ras.used < ras.tot ? ' (از ' + fa(ras.used) + ' حواله از ' + fa(ras.tot) + ')' : ''), W - 18, y + 114, 'right', '800 15px ' + font, '#0F172A');
  return cv;
}
function showStatement(name) {
  const st0 = stmCompute(name);
  if (!st0.balance && !st0.debts.length) { toast('این مشتری تسویه است', false); return; }
  const st = stmRound(st0);               // مانده‌ها به نزدیک‌ترین هزار (پیش‌نمایش، تصویر و PDF)
  const cred = st.balance < 0;
  /* مهلت پرداخت هر حواله (روز): فقط روی همین گوشی (localStorage) */
  const pdAll = () => lsGet('sm_paydays', {}), pdMine = () => pdAll()[name] || {};
  const pdSet = (no, v) => { const m = pdAll(); m[name] = m[name] || {}; if (v > 0) m[name][no] = v; else delete m[name][no]; lsSet('sm_paydays', m); };
  const applyDays = () => { const m = pdMine(); st.debts.forEach(d => { d.days = +m[d.no] || 0; }); };
  applyDays();
  const inpCss = 'width:78px;text-align:center;padding:6px 8px;flex:none';
  const panel = (cred || !st.debts.length) ? '' : '<div class="card"><b>مهلت پرداخت هر حواله (روز)</b><div class="muted" style="font-size:12px;margin:2px 0 8px">راس کل (تاریخ) خودکار حساب و در صورت‌حساب نوشته می‌شود.</div>' +
    '<div class="pill-row"><span>همه‌ی حواله‌ها</span><span style="display:flex;gap:6px"><input id="pdAll" type="number" inputmode="numeric" min="0" max="999" placeholder="—" style="' + inpCss + '"><button class="btn sm" id="pdAllGo">اعمال</button></span></div>' +
    st.debts.map(d => '<div class="pill-row"><span style="font-size:13px">حواله ' + fa(d.no) + ' · ' + fa(d.date) + ' · مانده ' + fmt(d.rem) + '</span><input class="pd" data-no="' + esc(d.no) + '" type="number" inputmode="numeric" min="0" max="999" placeholder="—" value="' + (d.days || '') + '" style="' + inpCss + '"></div>').join('') + '</div>';
  openSheet((cred ? 'طلبکاری — ' : 'بدهکاری — ') + name, panel + '<div class="card"><div id="stmPrev" style="text-align:center;min-height:120px"></div><div class="grid2" style="margin-top:10px"><button class="btn block" id="stmImg">🖼 ارسال تصویر</button><button class="btn block" id="stmPdf">📄 ارسال PDF</button></div></div>', body => {
    const prev = body.querySelector('#stmPrev'), build = async () => { try { await document.fonts.ready; } catch (e) { } applyDays(); return stmCanvas(name, st); };
    const render = () => build().then(cv => { cv.style.cssText = 'width:100%;height:auto;border:1px solid var(--line);border-radius:10px'; prev.innerHTML = ''; prev.appendChild(cv); });
    render();
    let tm = null; const later = () => { clearTimeout(tm); tm = setTimeout(render, 250); };
    body.querySelectorAll('input.pd').forEach(inp => { inp.oninput = () => { pdSet(inp.dataset.no, Math.max(0, Math.min(999, Math.floor(+en(inp.value) || 0)))); later(); }; });
    const goAll = body.querySelector('#pdAllGo');
    if (goAll) goAll.onclick = () => { const v = Math.max(0, Math.min(999, Math.floor(+en(body.querySelector('#pdAll').value) || 0))); body.querySelectorAll('input.pd').forEach(inp => { inp.value = v || ''; pdSet(inp.dataset.no, v); }); later(); };
    const txt = (cred ? 'طلبکاری ' : 'بدهکاری ') + name + ': ' + fmt(Math.abs(st.balance)) + ' ریال';
    body.querySelector('#stmImg').onclick = async () => shareCanvas(await build(), 'bedehi_' + name, 'png', txt);
    body.querySelector('#stmPdf').onclick = async () => shareCanvas(await build(), 'bedehi_' + name, 'pdf', txt);
  });
}

/* ── حواله‌ها ── */
let _netCache = null;
function custNet(name) {
  const inv = Store.data.invoices, bal = Store.data.balances;
  if (!_netCache || _netCache.inv !== inv || _netCache.bal !== bal || _netCache.n !== (inv || []).length) {
    const m = {}; customerSummaries().forEach(c => { m[c.name] = c.bal; });
    _netCache = { inv, bal, n: (inv || []).length, m };
  }
  return _netCache.m[name || '—'] || 0;
}
function invItemHtml(i) {
  const b = invBalance(i), net = custNet(i.customer);
  let dif = '', chip;
  if (net > 0) {
    const sb = invShownBalance(i);
    chip = sb > 0 ? '<span class="pb red">مانده · ' + fmt(sb) + '</span>' : '<span class="pb ok">تسویه ✓</span>';
  } else if (net === 0) {
    // مانده‌ی کل مشتری صفر: «تسویه»؛ اختلاف همین حواله در پرانتز کنار مبلغ
    if (b > 0) dif = '<b class="neg" dir="ltr">(−' + fmt(b) + ')</b>';
    else if (b < 0) dif = '<b class="pos" dir="ltr">(+' + fmt(-b) + ')</b>';
    chip = '<span class="pb ok">تسویه ✓</span>';
  } else {
    chip = b > 0 ? '<span class="pb red">کمتر پرداخت · ' + fmt(b) + '</span>' : b < 0 ? '<span class="pb green">بیشتر پرداخت · ' + fmt(-b) + '</span>' : '<span class="pb ok">تسویه ✓</span>';
  }
  return '<div class="item cc" style="background:' + customerColor(i.customer) + '" data-inv="' + i.id + '"><div class="row between"><span class="t">' + esc(i.customer) + '</span><span class="amt"><span class="dif' + (dif ? '' : ' none') + '">' + dif + '</span>' + fmt(i.total) + '</span></div>' +
    '<div class="row between m"><span>شماره ' + fa(en(i.invoice_no || '')) + ' · ' + fa(en(i.date || '')) + '</span>' + chip + '</div></div>';
}
function showInvoice(id) {
  const i = (Store.data.invoices || []).find(x => x.id === id); if (!i) return;
  const d = itemsOf(i), b = invShownBalance(i);
  let html = '<div class="card"><div class="pill-row"><span>مشتری</span><b>' + esc(i.customer) + '</b></div><div class="pill-row"><span>شماره / تاریخ</span><b>' + fa(en(i.invoice_no || '')) + ' · ' + fa(en(i.date || '')) + '</b></div>' +
    '<div class="pill-row"><span>مبلغ</span><b class="amt">' + fmt(i.total) + ' ریال</b></div><div class="pill-row"><span>پرداختی</span><b>' + fmt((i.paid_amount == null || String(i.paid_amount).trim() === '') ? i.total : i.paid_amount) + '</b></div>' +
    '<div class="pill-row"><span>مانده</span><b class="' + (b > 0 ? 'debt' : 'cred') + '">' + (b > 0 ? 'بدهکار ' + fmt(b) : b < 0 ? 'طلبکار ' + fmt(-b) : 'تسویه') + '</b></div>' +
    (d ? '<div class="pill-row"><span>مقدار</span><b>' + inqQty(d) + '</b></div>' : '') + '</div>';
  if (d && (d.rows || []).length) html += '<div class="card"><h2>اقلام</h2>' + inqTable(d) + inqSummaryHtml(d) + '<div class="grid2" style="margin-top:10px"><button class="btn block" id="shImg">🖼 ارسال تصویر</button><button class="btn block" id="shPdf">📄 ارسال PDF</button></div><button class="btn sec block" id="shInv" style="margin-top:8px">💬 ارسال متن</button></div>';
  openSheet('حواله ' + fa(en(i.invoice_no || '')), html, body => {
    const s = body.querySelector('#shInv'); if (s) s.onclick = () => shareText(inqText(d, i.customer));
    const dd = d ? Object.assign({}, d, { buyer: d.buyer || i.customer, date: d.date || i.date }) : null;
    const im = body.querySelector('#shImg'), pf = body.querySelector('#shPdf');
    if (im) im.onclick = () => shareInquiryImage(dd, i.customer); if (pf) pf.onclick = () => shareInquiryImage(dd, i.customer, 'pdf');
  });
}
Pages.invoices = {
  title: 'حواله‌ها', state: { q: '', ym: '' },
  render(root) {
    const inv = Store.data.invoices; if (!inv) { root.innerHTML = noData('حواله‌ها'); return; }
    const st = this.state, months = {};
    inv.forEach(i => { const k = en(i.date || '').slice(0, 7); if (k.length === 7) months[k] = 1; });
    const ml = Object.keys(months).sort().reverse().slice(0, 14);
    root.innerHTML = searchBox('جستجوی مشتری یا شماره حواله…', st.q) +
      '<div class="chips"><button class="chip' + (!st.ym ? ' on' : '') + '" data-ym="">همه</button>' + ml.map(k => '<button class="chip' + (st.ym === k ? ' on' : '') + '" data-ym="' + k + '">' + MONTHS[+k.slice(5) - 1] + ' ' + fa(k.slice(0, 4)) + '</button>').join('') + '</div><div id="list"></div>';
    const draw = () => {
      const q = customerKey(st.q);
      let rows = inv.filter(i => (!st.ym || en(i.date || '').slice(0, 7) === st.ym) && (!q || customerKey(i.customer).includes(q) || en(i.invoice_no || '').includes(q)));
      rows.sort((a, b) => (en(b.date) + (b.time || '')).localeCompare(en(a.date) + (a.time || '')) || b.id - a.id);
      const tot = rows.reduce((s, i) => s + amount(i.total), 0);
      root.querySelector('#list').innerHTML = '<div class="muted" style="margin-bottom:6px">' + fa(rows.length) + ' حواله · جمع ' + fmt(tot) + ' ریال</div>' + (rows.slice(0, 200).map(invItemHtml).join('') || '<div class="empty">موردی نیست</div>') + (rows.length > 200 ? '<div class="muted" style="text-align:center">۲۰۰ مورد اول — جستجو کنید</div>' : '');
      root.querySelectorAll('[data-inv]').forEach(el => el.onclick = () => showInvoice(+el.dataset.inv));
    };
    root.querySelector('#q').oninput = debounce(e => { st.q = e.target.value; draw(); }, 150);
    root.querySelectorAll('[data-ym]').forEach(b => b.onclick = () => { st.ym = b.dataset.ym; this.render(root); });
    draw();
  }
};

/* ── مشتریان ── */
Pages.customers = {
  title: 'مشتریان', state: { q: '', f: 'all' },
  render(root) {
    if (!Store.data.invoices) { root.innerHTML = noData('حواله‌ها'); return; }
    const st = this.state, cs = customerSummaries();
    root.innerHTML = searchBox('جستجوی نام مشتری…', st.q) + '<div class="chips">' + [['all', 'همه'], ['deb', 'بدهکار'], ['cre', 'طلبکار'], ['year', 'فعال امسال']].map(x => '<button class="chip' + (st.f === x[0] ? ' on' : '') + '" data-f="' + x[0] + '">' + x[1] + '</button>').join('') + '</div><div id="list"></div>';
    const draw = () => {
      const q = customerKey(st.q);
      let rows = cs.filter(c => (!q || customerKey(c.name).includes(q)) && (st.f === 'all' || (st.f === 'deb' && c.bal > 0) || (st.f === 'cre' && c.bal < 0) || (st.f === 'year' && c.year > 0)));
      rows.sort((a, b) => st.f === 'deb' ? b.bal - a.bal : st.f === 'cre' ? a.bal - b.bal : b.total - a.total);
      root.querySelector('#list').innerHTML = rows.slice(0, 250).map(c => '<div class="item cc" style="background:' + customerColor(c.name) + '" data-c="' + esc(c.name) + '"><div class="row between"><span class="t">' + esc(c.name) + '</span>' + (c.bal > 0 ? '<span class="pb red">کمتر پرداخت · ' + fmt(c.bal) + '</span>' : c.bal < 0 ? '<span class="pb green">بیشتر پرداخت · ' + fmt(-c.bal) + '</span>' : '<span class="pb ok">تسویه</span>') + '</div><div class="row between m"><span>' + fa(c.count) + ' حواله · آخرین ' + fa(c.last) + '</span><span>جمع ' + abbr(c.total) + '</span></div>' + (transitFor(c.name).length ? '<div class="m" style="color:#b45309;font-weight:700">چک در راه · ' + fmt(transitSum(transitFor(c.name))) + ' (' + fa(transitFor(c.name).length) + ' چک)</div>' : '') + '</div>').join('') || '<div class="empty">موردی نیست</div>';
      root.querySelectorAll('[data-c]').forEach(el => el.onclick = () => showCustomer(el.dataset.c));
    };
    root.querySelector('#q').oninput = debounce(e => { st.q = e.target.value; draw(); }, 150);
    root.querySelectorAll('[data-f]').forEach(b => b.onclick = () => { st.f = b.dataset.f; this.render(root); });
    draw();
  }
};
function showCustomer(name) {
  const c = customerSummaries().find(x => x.name === name); if (!c) return;
  const invs = (Store.data.invoices || []).filter(i => i.customer === name).sort((a, b) => en(b.date).localeCompare(en(a.date)));
  const years = {}; invs.forEach(i => { const y = en(i.date || '').slice(0, 4); years[y] = (years[y] || 0) + amount(i.total); });
  const ct = (Store.data.contacts || []).find(x => customerKey((x.company || '') + ' ' + (x.first_name || '') + ' ' + (x.last_name || '')).includes(customerKey(name)) || customerKey(name).includes(customerKey((x.first_name || '') + ' ' + (x.last_name || ''))) && (x.first_name || x.last_name));
  openSheet(name,
    '<div class="card"><div class="pill-row"><span>مانده</span><b class="' + (c.bal > 0 ? 'debt' : 'cred') + '">' + (c.bal > 0 ? 'بدهکار ' + fmt(c.bal) : c.bal < 0 ? 'طلبکار ' + fmt(-c.bal) : 'تسویه') + '</b></div><div class="pill-row"><span>تعداد حواله</span><b>' + fa(c.count) + '</b></div><div class="pill-row"><span>جمع خرید</span><b>' + fmt(c.total) + '</b></div>' +
    Object.keys(years).sort().reverse().map(y => '<div class="pill-row"><span>سال ' + fa(y) + '</span><b>' + fmt(years[y]) + '</b></div>').join('') + '</div>' +
    (ct && (ct.mobile || ct.phone) ? '<div class="card row between"><span>' + esc(ct.mobile || ct.phone) + '</span><a class="btn sm green" href="tel:' + esc(en(ct.mobile || ct.phone)) + '">تماس</a></div>' : '') +
    (transitFor(name).length ? '<div class="card"><div class="pill-row"><span>چک در راه</span><b style="color:#b45309">' + fmt(transitSum(transitFor(name))) + ' (' + fa(transitFor(name).length) + ' چک)</b></div><button class="btn block" id="trBtn" style="margin-top:8px">🧾 چک‌های در راه</button></div>' : '') +
    (c.bal !== 0 ? '<button class="btn block" id="stmBtn" style="margin-bottom:10px">' + (c.bal > 0 ? '📄 صورت‌حساب بدهکاری' : '📄 اعلام طلبکاری') + '</button>' : '') +
    '<div class="card"><h2>حواله‌ها</h2>' + invs.slice(0, 60).map(invItemHtml).join('') + '</div>',
    body => { body.querySelectorAll('[data-inv]').forEach(el => el.onclick = () => showInvoice(+el.dataset.inv)); const sb = body.querySelector('#stmBtn'); if (sb) sb.onclick = () => showStatement(name); const tb = body.querySelector('#trBtn'); if (tb) tb.onclick = () => showTransit(name); });
}

/* ── اطلاعات مشتریان ── */
Pages.contacts = {
  title: 'اطلاعات مشتریان', state: { q: '' },
  render(root) {
    const list = Store.data.contacts; if (!list) { root.innerHTML = noData('اطلاعات مشتریان'); return; }
    const st = this.state;
    root.innerHTML = searchBox('جستجوی نام، شرکت، شهر یا شماره…', st.q) + '<div id="list"></div>';
    const draw = () => {
      const q = customerKey(st.q);
      const rows = list.filter(c => !q || customerKey([c.first_name, c.last_name, c.company, c.city, c.phone, c.mobile].join(' ')).includes(q));
      root.querySelector('#list').innerHTML = rows.slice(0, 200).map(c => {
        const nm = ((c.first_name || '') + ' ' + (c.last_name || '')).trim() || c.company || '—', tel = c.mobile || c.phone || '';
        return '<div class="card"><div class="row between"><b>' + esc(nm) + '</b><span class="tag">' + esc(c.city || '') + '</span></div>' + (c.company && c.company !== nm ? '<div class="muted">' + esc(c.company) + '</div>' : '') +
          (c.address ? '<div class="muted">' + esc(c.address) + '</div>' : '') +
          '<div class="row wrap" style="margin-top:8px">' + (c.mobile ? '<a class="btn sm green" href="tel:' + esc(en(c.mobile)) + '">📞 ' + fa(esc(c.mobile)) + '</a><a class="btn sm sec" href="sms:' + esc(en(c.mobile)) + '">پیامک</a>' : '') + (c.phone ? '<a class="btn sm sec" href="tel:' + esc(en(c.phone)) + '">☎ ' + fa(esc(c.phone)) + '</a>' : '') + '</div></div>';
      }).join('') || '<div class="empty">موردی نیست</div>';
    };
    root.querySelector('#q').oninput = debounce(e => { st.q = e.target.value; draw(); }, 150);
    draw();
  }
};

/* ── گزارش‌ها ── */
Pages.reports = {
  title: 'گزارش‌ها', state: { year: 0 },
  render(root) {
    const inv = Store.data.invoices; if (!inv) { root.innerHTML = noData('حواله‌ها'); return; }
    const st = this.state, ys = Array.from(new Set(inv.map(i => en(i.date || '').slice(0, 4)).filter(y => /^\d{4}$/.test(y)))).sort().reverse();
    if (!st.year || !ys.includes(String(st.year))) st.year = +(ys[0] || todayJ()[0]);
    const mk = y => { const a = Array(12).fill(0), m = Array(12).fill(0); inv.forEach(i => { const ds = en(i.date || ''); if (ds.slice(0, 4) === String(y)) { const k = +ds.slice(5, 7) - 1; if (k >= 0 && k < 12) { a[k] += amount(i.total); m[k] += invMeters(i); } } }); return { a, m }; };
    const cur = mk(st.year), prev = mk(st.year - 1);
    const pts = MONTHS.map((n, k) => ({ label: n, cur: cur.a[k] / 1e9, prev: prev.a[k] / 1e9, met: cur.m[k] }));
    const tot = cur.a.reduce((s, x) => s + x, 0), totM = cur.m.reduce((s, x) => s + x, 0);
    const tc = {}; inv.forEach(i => { if (en(i.date || '').slice(0, 4) === String(st.year)) tc[i.customer] = (tc[i.customer] || 0) + amount(i.total); });
    const top = Object.entries(tc).sort((a, b) => b[1] - a[1]).slice(0, 15);
    const cols = ['#E3F2FD', '#E8F5E9', '#FFF8E1', '#FCE4EC', '#EDE7F6', '#E0F7FA', '#FFF3E0', '#F1F8E9', '#E8EAF6', '#FBE9E7', '#E0F2F1', '#F3E5F5'];
    root.innerHTML = '<div class="chips">' + ys.map(y => '<button class="chip' + (String(st.year) === y ? ' on' : '') + '" data-y="' + y + '">' + fa(y) + '</button>').join('') + '</div>' +
      '<div class="grid2">' + kpi('b-blue', 'فروش ' + fa(st.year), fmt(tot)) + kpi('b-green', 'متر مربع', fm(totM, 1) + ' متر مربع') + '</div>' +
      '<div class="card" style="margin-top:12px"><h2>فروش ماهانه (میلیارد ریال)</h2>' + lineChart(pts, [{ key: 'cur', name: fa(st.year), color: '#1565C0', fmt: v => v ? fa(v.toFixed(2).replace(/\.?0+$/, '')) : '' }, { key: 'prev', name: fa(st.year - 1), color: '#F59E0B', fmt: v => v ? fa(v.toFixed(2).replace(/\.?0+$/, '')) : '' }], { slot: 62 }) + '</div>' +
      '<div class="card"><h2>ماه‌ها</h2><div class="month-grid">' + MONTHS.map((n, k) => '<div class="mcell" style="background:' + cols[k] + ';color:#0F172A"><b>' + n + '</b><div class="v">' + abbr(cur.a[k]) + '</div><div class="s">' + fm(cur.m[k], 1) + ' متر مربع</div></div>').join('') + '</div></div>' +
      '<div class="card"><h2>برترین مشتریان ' + fa(st.year) + '</h2>' + top.map((x, i) => '<div class="pill-row"><span>' + fa(i + 1) + '. ' + esc(x[0]) + '</span><b class="amt">' + fmt(x[1]) + '</b></div>').join('') + '</div>';
    root.querySelectorAll('[data-y]').forEach(b => b.onclick = () => { st.year = +b.dataset.y; this.render(root); });
    scrollChartsToEnd(root);
  }
};
