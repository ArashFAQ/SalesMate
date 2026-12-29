'use strict';

Pages.ranking = (() => {
  const parquet = ['جناغی', 'والنته', 'Isofam Luxury', 'Egmont', 'Vivan', 'New Way', 'بقیه'];
  const mdf = ['خام', 'رنگی', 'هایگلاس'];
  const state = { wood: true, group: '', finish: '', query: '', from: '', to: '', money: false };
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
      const map = groups.get(group), key = JSON.stringify([item.finish, code.toUpperCase()]);
      const entry = map.get(key) || { group, finish: item.finish, code, name, qty: 0, value: 0 };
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
      for (const [d, group, finish, c, name, a, q] of data.sales_report.mdf_codes) {
        if (groups.has(group)) add(d, { group, finish, code: clean(c), name: clean(name) }, num(q), amount(a));
      }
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
        'فروش کل شرکت از تحلیل ویندوز · کالای بدون کد با نام کالا نمایش داده می‌شود.') +
      '</div><input class="search" id="rankQuery" placeholder="جست‌وجوی کد یا نام" value="' + esc(state.query) + '"></div><div id="results"></div>';
    const out = root.querySelector('#results');
    function draw() {
      const from = parseDate(state.from), to = parseDate(state.to);
      if (from === null || to === null || (to && from > to)) {
        out.innerHTML = '<div class="card err-t">بازه را بررسی کنید. نمونهٔ تاریخ ۱۴۰۵۰۱۰۱</div>';
        return;
      }
      if (state.wood && !Store.data.parquet_sales) { out.innerHTML = snapMissing('parquet_sales'); return; }
      if (!state.wood && !Array.isArray(Store.data.sales_report?.mdf_codes)) {
        out.innerHTML = '<div class="card empty">در ویندوز نسخهٔ ۲.۰.۲۹ یا بالاتر «ارسال به ابر» را بزنید و این صفحه را به‌روز کنید.</div>';
        return;
      }
      const groups = collect(from, to);
      const options = ['', ...groups.keys()];
      let html = '<div class="chips" style="flex-wrap:wrap">' + options.map(g =>
        '<button class="chip' + (state.group === g ? ' on' : '') + '">' + (g || 'همه') + '</button>').join('') + '</div>';
      const source = state.wood ? 'parquet_sales' : 'sales_report';
      if (Store.err[source]) html += '<div class="card err-t">به‌روزرسانی ناموفق بود. آخرین اطلاعات ذخیره‌شده نمایش داده می‌شود.</div>';
      const finishes = ['', 'PT', 'Beton', 'TY'];
      if (state.group === 'رنگی') {
        if (!finishes.includes(state.finish)) state.finish = '';
        html += '<div class="chips" style="flex-wrap:wrap">' + finishes.map((f,i) =>
          '<button data-f="' + i + '" class="chip' + (state.finish === f ? ' on' : '') + '">' + esc(f || 'همه رنگ‌ها') + '</button>').join('') + '</div>';
      }
      const list = [...groups.values()].flatMap(map => [...map.values()])
        .filter(x => (!state.group || state.group === x.group) && (!state.finish || state.finish === x.finish))
        .sort((a,b) => (state.money ? b.value - a.value : b.qty - a.qty) ||
          b.value - a.value || b.qty - a.qty || a.code.localeCompare(b.code, 'fa', { numeric: true }));
      const qty = list.reduce((s,x) => s + x.qty, 0), value = list.reduce((s,x) => s + x.value, 0);
      const total = state.money ? value : qty;
      const query = clean(state.query).toLowerCase();
      const rows = list.map((x,i) => {
        if (!(x.code + ' ' + x.name).toLowerCase().includes(query)) return '';
        const share = total ? (state.money ? x.value : x.qty) * 100 / total : 0;
        return '<tr><td>' + fa(i+1) + '</td><td class="r"><bdi>' + esc(fa(x.code)) +
          '</bdi> · <small>' + esc(x.finish || x.group) + '</small><div class="muted">' + esc(x.name) +
          '</div></td><td class="n">' + fm(x.qty,3) + '</td><td class="n">' + fmt(x.value) +
          '</td><td>' + fm(share,1) + '٪</td></tr>';
      }).join('');
      out.innerHTML = html + (rows ? '<section class="card"><h2>' + esc(state.finish || state.group || 'همه') +
        ' · ' + fa(list.length) + ' کد</h2><div class="muted">' + fm(qty,3) + ' ' + unit + ' · ' + fmt(value) +
        ' ریال</div><div class="rankScroll"><table class="tbl rankTable"><thead><tr><th>رتبه</th><th>کد / کالا</th>' +
        [unit,'ریال'].map((label,i) => '<th aria-sort="' + (state.money === !!i ? 'descending' : 'none') +
          '"><button data-sort="' + i + '">' + label + (state.money === !!i ? ' ↓' : '') + '</button></th>').join('') +
        '<th>سهم</th></tr></thead><tbody>' + rows + '</tbody></table></div></section>' :
        '<div class="card empty">کدی با این فیلترها پیدا نشد.</div>');
      out.querySelectorAll('[data-sort]').forEach((b,i) => b.onclick = () => {
        state.money = !!i;
        root.querySelectorAll('#sortRank button').forEach((el,j) => el.classList.toggle('on',i===j));
        const left = out.querySelector('.rankScroll').scrollLeft;
        draw();
        out.querySelector('.rankScroll').scrollLeft = left;
      });
      out.querySelectorAll('.chip:not([data-f])').forEach((b,i) => b.onclick = () => { state.group = options[i]; state.finish = ''; draw(); });
      out.querySelectorAll('[data-f]').forEach(b => b.onclick = () => { state.finish = finishes[b.dataset.f]; draw(); });
    }
    root.querySelector('#rankQuery').oninput = e => { state.query = e.target.value; draw(); };
    root.querySelectorAll('label input').forEach((el,i) => el.oninput = () => { state[i ? 'to' : 'from'] = el.value; draw(); });
    root.querySelectorAll('#families button').forEach((el,i) => el.onclick = () => { state.wood = !i; state.group = state.finish = state.query = ''; render(root); });
    root.querySelectorAll('#sortRank button').forEach((el,i) => el.onclick = () => { state.money = !!i; render(root); });
    draw();
  }
  return { title: 'ترتیب فروش کدها', render };
})();
