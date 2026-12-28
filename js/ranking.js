'use strict';

Pages.ranking = (() => {
  const parquet = ['جناغی', 'والنته', 'Isofam Luxury', 'Egmont', 'Vivan', 'New Way', 'بقیه'];
  const mdf = ['خام', 'معمولی', 'هایگلاس'];
  const state = { wood: true, group: '', from: '', to: '', money: false };
  const clean = v => en(String(v ?? '')).replace(/ي/g, 'ی').replace(/ك/g, 'ک').trim();

  // Match the Windows product groups and merge the two halves of Chevron models.
  function model(code, name) {
    const s = code + ' ' + name;
    const digits = code.replace(/\D/g, '');
    const known = CODE_TO_PRODUCT[digits];
    let group;
    if (/جنا[قغ]ی|charlotte/i.test(name)) group = parquet[0];
    else if (/^v\s*[-–—_]?\s*\d|vivan|ویوان/i.test(s)) group = 'Vivan';
    else if (/^e\s*[-–—_]?\s*\d|egmont|اگمونت|اگمنت|\be\s*-\s*\d{3}\b/i.test(s)) group = 'Egmont';
    else if (/new[\s_-]*way|نیو\s*وی/i.test(s)) group = 'New Way';
    else if (/luxu|لوکس/i.test(s)) group = 'Isofam Luxury';
    else if (/valente|وا?لنته/i.test(s)) group = parquet[1];
    else if (known) group = known === 'Charlotte' ? parquet[0] : known === 'Valente' ? parquet[1] : known;
    else if (/(?:^|\D)9\d{3}(?!\d)/.test(code)) group = 'New Way';
    else if (/(?:^|\D)[12]\d{3}(?!\d)/.test(code)) group = 'Isofam Luxury';
    else group = 'بقیه';

    const n = code.match(/\d+/);
    if (group === parquet[0]) {
      code = codeKey(code, 'جناغی ' + name);
      name = name.replace(/[\s_-]*[AB]$/i, '');
    } else if (['Vivan', 'Egmont'].includes(group) && n && n[0].length <= 4) {
      code = group[0] + '-' + n[0];
    } else if (['New Way', 'Isofam Luxury'].includes(group)) {
      code = (code.match(/(?:^|\D)(\d{4,5})(?!\d)/) || [null, code])[1];
    }
    return { group, code, name };
  }

  function collect(from, to) {
    const groups = new Map((state.wood ? parquet : mdf).map(g => [g, new Map()]));
    function add(date, item, qty, value) {
      const { group, code, name } = item;
      const d = normDate(date), label = name + ' ' + code;
      if (!code || !value || (from && d < from) || (to && (!d || d > to))) return;
      if (isSampleName(label) || /استا?ند|(?:^|[^a-z])stand(?![a-z])/i.test(label)) return;
      const map = groups.get(group), key = code.toUpperCase();
      const entry = map.get(key) || { code, name, qty: 0, value: 0 };
      entry.qty += qty;
      entry.value += value;
      map.set(key, entry);
    }
    const data = Store.data;
    if (state.wood) {
      const p = data.parquet_sales;
      for (const [d,, c, i, a, q] of p?.rows || []) {
        add(d, model(clean(c), clean(p.names[i])), num(q), amount(a));
      }
    } else {
      // sales_report only has daily sums. Use itemized documents, never add those sums.
      function documentRows(date, tab, rows) {
        for (const r of rows || []) {
          const name = clean(r.name || r.type), size = clean(r.size);
          const desc = (name + ' ' + clean(r.type)).replace(/[\s‌_-]/g, '');
          const glossy = /هایگلاس|highgloss/i.test(desc);
          if (/پارکت/.test(desc) || (!['raw', 'mdf'].includes(tab) && !glossy && !isMdfName(desc))) continue;
          const group = tab === 'raw' || desc.includes('خام') ? 'خام' : glossy ? 'هایگلاس' : 'معمولی';
          const code = clean(r.code) || [name, size].filter(Boolean).join(' · ');
          const qty = num(r.qty2);
          add(date, { group, code, name: r.code ? name : '' }, qty,
            clean(r.cost) ? amount(r.cost) : Math.round(qty * amount(r.price)));
        }
      }
      for (const inv of data.invoices || []) {
        const d = itemsOf({ ...inv, inquiry_data: typeof inv.inquiry_data === 'object' && inv.inquiry_data ? { ...inv.inquiry_data } : inv.inquiry_data });
        if (d) documentRows(inv.date, d.tab, d.rows);
      }
      for (const s of data.store || []) documentRows(s.date, s.tab, storeItems(s));
    }
    return groups;
  }

  function parseDate(input) {
    const raw = clean(input);
    if (!raw) return '';
    const match = raw.match(/^(\d{4})[/-]?(\d{2})[/-]?(\d{2})$/);
    if (!match) return null;
    const parts = match.slice(1).map(Number);
    return g2j(...j2g(...parts)).join() === parts.join() ? match.slice(1).join('/') : null;
  }

  function render(root) {
    if (!isOwner()) { root.textContent = ''; return; }
    const unit = state.wood ? 'متر مربع' : 'ورق';
    const button = (label, active) => '<button class="' + (active ? 'on' : '') + '">' + label + '</button>';
    root.innerHTML = '<div class="seg" id="families">' + button('پارکت', state.wood) + button('ام‌دی‌اف', !state.wood) +
      '</div><div class="card"><div class="row" style="gap:8px">' +
      ['from', 'to'].map((k,i) => '<label class="grow" style="min-width:0">' + (i ? 'تا تاریخ' : 'از تاریخ') +
        '<input dir="ltr" inputmode="numeric" placeholder="۱۴۰۵/۰۱/۰۱" value="' + esc(fa(state[k])) + '"></label>').join('') +
      '</div><div class="muted" style="margin:8px 0">تاریخ‌ها را برای نمایش همهٔ دوره‌ها خالی بگذارید.</div>' +
      '<div class="seg" id="sortRank">' + button('بر اساس ' + unit, !state.money) + button('بر اساس مبلغ', state.money) +
      '</div><div class="muted">' + (state.wood ? 'منبع آمار پارکت ویندوز · جناغی A و B با هم محاسبه می‌شوند.' :
        'فقط ریز حواله‌های این حساب و فروشگاه روی گوشی محاسبه می‌شود. برای کالای بدون کد، نوع و سایز نمایش داده می‌شود.') +
      '</div></div><div id="results"></div>';
    const out = root.querySelector('#results');
    function draw() {
      const from = parseDate(state.from), to = parseDate(state.to);
      if (from === null || to === null || (to && from > to)) {
        out.innerHTML = '<div class="card err-t">بازه را بررسی کنید. نمونهٔ تاریخ ۱۴۰۵۰۱۰۱</div>';
        return;
      }
      if (state.wood && !Store.data.parquet_sales) { out.innerHTML = snapMissing('parquet_sales'); return; }
      const groups = collect(from, to);
      const options = ['', ...groups.keys()];
      let html = '<div class="chips" style="flex-wrap:wrap">' + options.map(g =>
        '<button class="chip' + (state.group === g ? ' on' : '') + '">' + (g || 'همه') + '</button>').join('') + '</div>';
      if (!state.wood && ['invoices','store'].some(k => !Store.data[k] || Store.err[k]))
        html += '<div class="card err-t">اطلاعات حواله‌ها یا فروشگاه کامل نیست. داده‌ها را به‌روز کنید.</div>';
      let any = false;
      for (const [g, map] of groups) {
        if ((state.group && state.group !== g) || !map.size) continue;
        any = true;
        const list = [...map.values()].sort((a,b) => (state.money ? b.value - a.value : b.qty - a.qty) ||
          b.value - a.value || b.qty - a.qty || a.code.localeCompare(b.code, 'fa', { numeric: true }));
        html += '<section class="card"><h2>' + g + ' · ' + fa(list.length) + ' کد</h2><div class="muted">' +
          fm(list.reduce((s,x) => s + x.qty, 0), 3) + ' ' + unit + ' · ' + fmt(list.reduce((s,x) => s + x.value, 0)) +
          ' ریال</div><div style="overflow:auto"><table class="tbl"><tr><th>رتبه</th><th>کد / کالا</th><th>' + unit + '</th><th>مبلغ (ریال)</th></tr>' +
          list.map((x,i) => '<tr><td>' + fa(i+1) + '</td><td class="r"><bdi>' + esc(fa(x.code)) +
            '</bdi><div class="muted">' + esc(x.name) + '</div></td><td class="n">' + fm(x.qty,3) +
            '</td><td class="n">' + fmt(x.value) + '</td></tr>').join('') + '</table></div></section>';
      }
      out.innerHTML = html + (any ? '' : '<div class="card empty">ریز فروش قابل نمایش در این بازه پیدا نشد.</div>');
      out.querySelectorAll('button').forEach((b,i) => b.onclick = () => { state.group = options[i]; draw(); });
    }
    root.querySelectorAll('input').forEach((el,i) => el.oninput = () => { state[i ? 'to' : 'from'] = el.value; draw(); });
    root.querySelectorAll('#families button').forEach((el,i) => el.onclick = () => { state.wood = !i; state.group = ''; render(root); });
    root.querySelectorAll('#sortRank button').forEach((el,i) => el.onclick = () => { state.money = !!i; render(root); });
    draw();
  }
  return { title: 'ترتیب فروش کدها', render };
})();
