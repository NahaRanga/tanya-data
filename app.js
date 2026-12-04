{
const $ = id => document.getElementById(id);
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = v => typeof v === 'number' ? v.toLocaleString('id-ID', { maximumFractionDigits: 2 }) : v ?? '–';
const BULAN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
const labelX = v => /^\d{4}-\d{2}$/.test(v) ? BULAN[+v.slice(5) - 1] + ' ' + v.slice(2, 4) : String(v);
const pretty = c => c.replace(/_/g, ' ').replace('rata2', 'rata-rata');
const store = { get: k => { try { return localStorage.getItem(k) || ''; } catch (e) { return ''; } }, set: (k, v) => { try { v ? localStorage.setItem(k, v) : localStorage.removeItem(k); } catch (e) {} } };

let db, last = null, chartRO = null;
const SKEMA = `nasabah(id_nasabah TEXT PK, nama TEXT, segmen TEXT -- 'Korporasi'|'Komersial'|'UMKM', industri TEXT, kota TEXT, tgl_bergabung TEXT 'YYYY-MM-DD')
rekening(id_rekening TEXT PK, id_nasabah TEXT FK->nasabah, jenis TEXT -- 'Giro'|'Tabungan'|'Deposito', tgl_buka TEXT)
transaksi(id_transaksi INTEGER PK, id_rekening TEXT FK->rekening, tanggal TEXT 'YYYY-MM-DD', channel TEXT -- 'Internet Banking'|'Mobile Banking'|'Host-to-Host'|'Teller'|'ATM', jenis TEXT -- 'Transfer Masuk'|'Transfer Keluar'|'Pembayaran Tagihan'|'Pembayaran Supplier'|'Payroll'|'Tarik Tunai', nominal INTEGER (rupiah), status TEXT -- 'Sukses'|'Gagal')`;

// ---------- SQL ----------
function aman(sql) {
  const s = sql.replace(/--.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '').trim().replace(/;\s*$/, '');
  if (!/^(select|with)\b/i.test(s)) throw new Error('Hanya query SELECT atau WITH yang diizinkan.');
  if (s.includes(';')) throw new Error('Satu query saja ya (tanpa titik koma di tengah).');
  if (/\b(insert|update|delete|drop|alter|create|attach|pragma|replace|vacuum)\b/i.test(s)) throw new Error('Query ini mencoba mengubah data, jadi ditolak.');
  return s;
}
function jalankan(sql) {
  const r = db.exec(aman(sql))[0];
  return r ? { columns: r.columns, values: r.values.slice(0, 500), total: r.values.length } : { columns: [], values: [], total: 0 };
}

// ---------- pencocokan lokal (tanpa AI) ----------
const STOP = new Set(['berapa','yang','apa','mana','siapa','dan','di','per','dari','untuk','dengan','paling','bagaimana','kapan','tiap','ada','the','what','which','how','show','tampilkan','data','nilai','transaksi']);
const kata = s => [...new Set(s.toLowerCase().normalize('NFKD').replace(/[^a-z0-9\s]/g, ' ').split(/\s+/).filter(w => w.length > 2 && !STOP.has(w)))];
function cocokkan(q) {
  const qs = kata(q); let best = null, skor = 0;
  for (const p of PRESETS) {
    const ks = new Set(kata(p.k + ' ' + p.q)); let s = 0;
    for (const w of qs) if (ks.has(w)) s += w.length >= 5 ? 2 : 1; else if ([...ks].some(k => k.length > 4 && (k.startsWith(w) || w.startsWith(k)))) s += 1;
    if (s > skor) { skor = s; best = p; }
  }
  return skor >= 2 ? best : null;
}

// ---------- ringkasan berbasis aturan ----------
function analisis(res, yName) {
  const { columns, values } = res;
  const yi = columns.indexOf(yName) >= 0 ? columns.indexOf(yName) : columns.findLastIndex((c, i) => values.some(r => typeof r[i] === 'number'));
  const xi = columns.findIndex((c, i) => i !== yi && values.some(r => typeof r[i] === 'string'));
  return { xi: xi < 0 ? 0 : xi, yi };
}
function ringkas(res, meta) {
  const { columns, values } = res;
  if (!values.length) return { big: '0', sub: 'baris', teks: 'Query tidak mengembalikan data.' };
  if (meta.tabel || values.length > 16 || meta.yi < 0) {
    return { big: fmt(res.total), sub: res.total === 1 ? 'baris ditemukan' : 'baris ditemukan', teks: `Hasilnya berupa daftar. Baris teratas: ${columns.slice(0, 3).map((c, i) => `${pretty(c)} ${fmt(values[0][i])}`).join(', ')}.` };
  }
  const { xi, yi } = meta, y = pretty(columns[yi]);
  const pts = values.filter(r => typeof r[yi] === 'number');
  const urutWaktu = /^\d{4}-\d{2}/.test(String(values[0][xi]));
  const max = pts.reduce((a, b) => b[yi] > a[yi] ? b : a), min = pts.reduce((a, b) => b[yi] < a[yi] ? b : a);
  if (urutWaktu && pts.length > 2) {
    const a = pts[0][yi], z = pts[pts.length - 1][yi];
    if (/persen/.test(columns[yi])) return { big: fmt(z) + '%', sub: `${y}, ${labelX(pts[pts.length - 1][xi])}`, teks: `${y} bergerak dari ${fmt(a)}% (${labelX(pts[0][xi])}) ke ${fmt(z)}% (${labelX(pts[pts.length - 1][xi])}). Tertinggi ${fmt(max[yi])}% di ${labelX(max[xi])}, terendah ${fmt(min[yi])}% di ${labelX(min[xi])}.` };
    const ch = a ? ((z - a) / Math.abs(a)) * 100 : 0;
    return { big: fmt(z), sub: `${y}, ${labelX(pts[pts.length - 1][xi])}`, teks: `Dari ${labelX(pts[0][xi])} ke ${labelX(pts[pts.length - 1][xi])}, ${y} ${ch >= 0 ? 'naik' : 'turun'} ${fmt(Math.abs(Math.round(ch * 10) / 10))}%. Puncaknya di ${labelX(max[xi])} (${fmt(max[yi])}), terendah di ${labelX(min[xi])} (${fmt(min[yi])}).` };
  }
  const tot = pts.reduce((s, r) => s + r[yi], 0);
  const porsi = tot > 0 && !/persen|rata/.test(columns[yi]) ? ` atau ${fmt(Math.round(max[yi] / tot * 1000) / 10)}% dari total` : '';
  return { big: String(max[xi]), sub: `tertinggi, ${y} ${fmt(max[yi])}`, teks: `${max[xi]} paling tinggi dengan ${y} ${fmt(max[yi])}${porsi}. Terendah ${min[xi]} (${fmt(min[yi])}), selisih ${fmt(Math.round((max[yi] / (min[yi] || 1)) * 10) / 10)}×.` };
}

// ---------- tampilan ----------
function gambar(res, meta) {
  const { columns, values } = res, { xi, yi } = meta;
  if (meta.tabel || values.length > 16 || yi < 0 || !values.length) return `<h3>Hasil berupa daftar</h3><p class="note">Lihat tabel di bawah untuk semua barisnya.</p>`;
  const judul = `<h3>${esc(pretty(columns[yi]))} per ${esc(pretty(columns[xi]))}</h3>`;
  if (/^\d{4}-\d{2}/.test(String(values[0][xi])) && values.length > 2) return judul + `<div class="fig"><svg id="line" role="img" aria-label="Grafik garis"></svg></div>`;
  const mx = Math.max(...values.map(r => Math.abs(r[yi] || 0))) || 1;
  return judul + `<div class="bars">${values.map(r => `<div class="bar"><span class="lb" title="${esc(r[xi])}">${esc(r[xi])}</span><span class="tr"><i style="width:${Math.max(1, Math.abs(r[yi] || 0) / mx * 100)}%"></i></span><span class="v">${esc(fmt(r[yi]))}</span></div>`).join('')}</div>`;
}
function garis(res, meta) {
  const s = $('line'); if (!s) return;
  const pts = res.values.filter(r => typeof r[meta.yi] === 'number');
  const draw = () => {
    const W = s.clientWidth, H = s.clientHeight, kecil = W < 520, L = kecil ? 34 : 48, R = 26, T = 14, B = 28;
    const ys = pts.map(r => r[meta.yi]); let lo = Math.min(0, ...ys), hi = Math.max(...ys); if (hi === lo) hi = lo + 1;
    const X = i => L + (W - L - R) * (pts.length === 1 ? .5 : i / (pts.length - 1)), Y = v => T + (H - T - B) * (1 - (v - lo) / (hi - lo));
    let g = '';
    for (let k = 0; k <= 4; k++) { const v = lo + (hi - lo) * k / 4; g += `<line x1="${L}" x2="${W - R}" y1="${Y(v)}" y2="${Y(v)}" stroke="currentColor" opacity=".12"/><text x="${L - 6}" y="${Y(v) + 4}" text-anchor="end" font-size="12" fill="currentColor" opacity=".6">${esc(fmt(Math.round(v * 10) / 10))}</text>`; }
    const step = kecil ? Math.ceil(pts.length / 4) : 1;
    pts.forEach((r, i) => { if (i % step === 0) g += `<text x="${X(i)}" y="${H - 8}" text-anchor="middle" font-size="12" fill="currentColor" opacity=".6">${esc(labelX(r[meta.xi]))}</text>`; });
    const d = pts.map((r, i) => `${i ? 'L' : 'M'}${X(i).toFixed(1)},${Y(r[meta.yi]).toFixed(1)}`).join('');
    const area = `${d}L${X(pts.length - 1)},${Y(lo)}L${X(0)},${Y(lo)}Z`;
    const iMax = ys.indexOf(Math.max(...ys));
    g += `<path d="${area}" fill="#2fbf71" opacity=".14"/><path d="${d}" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linejoin="round"/>`;
    g += pts.map((r, i) => `<circle cx="${X(i)}" cy="${Y(r[meta.yi])}" r="${i === iMax ? 6 : 3.5}" fill="${i === iMax ? '#2fbf71' : 'currentColor'}"><title>${esc(labelX(r[meta.xi]))}: ${esc(fmt(r[meta.yi]))}</title></circle>`).join('');
    s.innerHTML = g;
  };
  if (chartRO) chartRO.disconnect();
  chartRO = new ResizeObserver(draw); chartRO.observe(s); draw();
}
function tabel(res) {
  $('rows').textContent = res.total > res.values.length ? `${fmt(res.values.length)} dari ${fmt(res.total)} baris` : `${fmt(res.total)} baris`;
  if (!res.columns.length) { $('tbl').innerHTML = '<p class="note">Tidak ada hasil.</p>'; return; }
  const num = res.columns.map((c, i) => res.values.some(r => typeof r[i] === 'number'));
  $('tbl').innerHTML = `<table><thead><tr>${res.columns.map(c => `<th${num[res.columns.indexOf(c)] ? ' class="n"' : ''}>${esc(c)}</th>`).join('')}</tr></thead><tbody>${res.values.map(r => `<tr>${r.map((v, i) => `<td${num[i] ? ' class="n"' : ''}>${esc(fmt(v))}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
}
function tampil(q, sql, res, opt = {}) {
  const meta = { ...analisis(res, opt.y), tabel: opt.tabel };
  const r = ringkas(res, meta);
  last = { q, sql, res, meta };
  $('sql').value = sql.trim();
  $('hasil').innerHTML = `<div class="field"><div class="q">${esc(q)}</div><div class="big">${esc(r.big)}<small>${esc(r.sub)}</small></div><div class="insight" id="ins">${esc(opt.insight || r.teks)}</div><div class="src" id="src">${esc(opt.sumber || 'Ringkasan otomatis berbasis aturan')}</div></div><div class="chart">${gambar(res, meta)}</div>`;
  garis(res, meta); tabel(res);
}
function gagal(q, pesan, sql) {
  $('hasil').innerHTML = `<div class="field"><div class="q">${esc(q)}</div><div class="insight err">${esc(pesan)}</div></div><div class="chart"><h3>Coba salah satu contoh pertanyaan di atas</h3><p class="note">Atau aktifkan mode AI untuk pertanyaan bebas.</p></div>`;
  if (sql) $('sql').value = sql;
}

// ---------- Gemini ----------
async function gemini(sistem, isi, json) {
  const key = store.get('td_key'), model = ($('model').value || 'gemini-flash-latest').trim();
  const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
    method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
    body: JSON.stringify({ systemInstruction: { parts: [{ text: sistem }] }, contents: [{ role: 'user', parts: [{ text: isi }] }], generationConfig: { temperature: 0.1, ...(json ? { responseMimeType: 'application/json' } : {}) } })
  });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.error?.message || `Gemini menolak request (HTTP ${r.status}).`);
  return (d.candidates?.[0]?.content?.parts || []).map(p => p.text || '').join('').trim();
}
const SIS_SQL = `Kamu analis data senior. Ubah pertanyaan pengguna menjadi SATU query SQLite yang read-only (SELECT atau WITH).
Skema:
${SKEMA}
Catatan: data periode 2026-01-01 s.d. 2026-11-30. Pakai strftime('%Y-%m', tanggal) untuk bulan. Untuk nilai uang, kecuali diminta lain, hitung transaksi status='Sukses' dan tampilkan dalam miliar (ROUND(SUM(nominal)/1e9,2) AS nilai_miliar) atau juta. Beri alias kolom yang jelas dalam bahasa Indonesia snake_case. Urutkan hasil dengan wajar dan batasi maksimal 200 baris.
Balas HANYA JSON: {"sql": "...", "kolom_grafik": "nama kolom angka utama atau null", "tabel": true jika hasil lebih cocok sebagai daftar, "penjelasan": "1 kalimat pendekatan query"}.
Jika pertanyaan tidak bisa dijawab dari skema ini, isi "sql": null dan jelaskan alasannya di "penjelasan".`;
const SIS_INS = `Kamu analis data. Tulis 2-3 kalimat insight bisnis dalam bahasa Indonesia yang santai tapi profesional, lalu 1 kalimat saran tindak lanjut. Sebut angka spesifik HANYA dari hasil query yang diberikan, jangan mengarang angka lain. Tanpa markdown, tanpa bullet.`;
const toCSV = res => [res.columns.join(','), ...res.values.slice(0, 40).map(r => r.join(','))].join('\n');

async function tanyaAI(q) {
  $('hasil').innerHTML = `<div class="load">AI sedang menulis SQL…</div>`;
  const parse = t => { try { return JSON.parse(t.replace(/^```(json)?|```$/g, '')); } catch (e) { throw new Error('Jawaban AI bukan JSON yang valid.'); } };
  let out = parse(await gemini(SIS_SQL, q, true));
  if (!out.sql) return gagal(q, out.penjelasan || 'Pertanyaan ini tidak bisa dijawab dari data yang ada.');
  let res, sql = out.sql, dicoba = '';
  try { res = jalankan(sql); }
  catch (e) {
    $('hasil').innerHTML = `<div class="load">Query pertama error, AI memperbaikinya…</div>`;
    dicoba = ' Query sempat error lalu diperbaiki AI.';
    out = parse(await gemini(SIS_SQL, `${q}\n\nQuery sebelumnya:\n${sql}\nError SQLite: ${e.message}\nPerbaiki query-nya.`, true));
    if (!out.sql) return gagal(q, out.penjelasan || e.message, sql);
    sql = out.sql;
    try { res = jalankan(sql); } catch (e2) { return gagal(q, 'Query dari AI masih error: ' + e2.message, sql); }
  }
  tampil(q, sql, res, { y: out.kolom_grafik, tabel: out.tabel, insight: 'AI sedang menulis insight…', sumber: `SQL ditulis AI: ${out.penjelasan || ''}${dicoba}` });
  if (!res.values.length) { $('ins').textContent = 'Query berjalan tapi tidak ada baris yang cocok.'; return; }
  try { $('ins').textContent = await gemini(SIS_INS, `Pertanyaan: ${q}\nSQL:\n${sql}\nHasil (CSV, maks 40 baris dari ${res.total}):\n${toCSV(res)}`); $('src').textContent += ' · Insight ditulis AI dari hasil query.'; }
  catch (e) { $('ins').textContent = ringkas(res, last.meta).teks; }
}

async function tanya(q) {
  q = q.trim(); if (!q) return;
  $('q').value = q;
  const p = PRESETS.find(x => x.q === q);
  if (p || !store.get('td_key')) {
    const m = p || cocokkan(q);
    if (!m) return gagal(q, 'Di mode contoh, pertanyaan ini belum ada padanannya. Aktifkan mode AI (gratis pakai key Gemini) supaya bisa tanya apa saja.');
    const sumber = p ? 'SQL contoh yang ditulis manual · Ringkasan otomatis berbasis aturan' : `Dicocokkan ke contoh: "${m.q}" · Ringkasan berbasis aturan`;
    try { return tampil(q, m.sql, jalankan(m.sql), { y: m.y, tabel: m.tabel, sumber }); } catch (e) { return gagal(q, e.message, m.sql); }
  }
  $('go').disabled = true;
  try { await tanyaAI(q); }
  catch (e) { gagal(q, /fetch|network/i.test(e.message) ? 'Tidak bisa menghubungi Gemini dari halaman ini (jaringan atau pembatasan halaman). Coba buka versi web langsungnya.' : e.message); }
  finally { $('go').disabled = false; }
}

// ---------- event ----------
function modeUI() {
  const on = !!store.get('td_key');
  $('dot').classList.toggle('on', on);
  $('modeTxt').textContent = on ? 'Mode AI aktif: tanya apa saja, Gemini menulis SQL dan insight.' : 'Mode contoh: pertanyaan dicocokkan ke 14 query yang sudah disiapkan.';
}
$('ask').addEventListener('submit', e => { e.preventDefault(); tanya($('q').value); });
$('chips').innerHTML = PRESETS.map((p, i) => `<button type="button" class="chip" data-i="${i}">${esc(p.q)}</button>`).join('');
$('chips').addEventListener('click', e => { const b = e.target.closest('.chip'); if (b) tanya(PRESETS[+b.dataset.i].q); });
$('key').value = store.get('td_key'); $('model').value = store.get('td_model') || 'gemini-flash-latest';
$('key').addEventListener('change', () => { store.set('td_key', $('key').value.trim()); modeUI(); });
$('model').addEventListener('change', () => store.set('td_model', $('model').value.trim()));
$('hapusKey').addEventListener('click', () => { $('key').value = ''; store.set('td_key', ''); modeUI(); });
$('run').addEventListener('click', () => {
  const sql = $('sql').value;
  try { const res = jalankan(sql); $('sqlNote').textContent = 'Query dijalankan.'; $('sqlNote').classList.remove('err'); tampil('SQL buatanmu', sql, res, { sumber: 'SQL diedit manual · Ringkasan otomatis berbasis aturan' }); }
  catch (e) { $('sqlNote').textContent = 'Error: ' + e.message; $('sqlNote').classList.add('err'); }
});
$('copy').addEventListener('click', async () => { try { await navigator.clipboard.writeText($('sql').value); $('copy').textContent = 'Tersalin'; } catch (e) { $('sql').select(); $('copy').textContent = 'Tekan Ctrl+C'; } setTimeout(() => $('copy').textContent = 'Salin', 1600); });
$('schema').innerHTML = SKEMA.split('\n').map(l => { const [nm, rest] = l.split(/\((.*)\)$/s); return `<div><b>${esc(nm)}</b>${rest.split(/,\s(?=[a-z_]+\s[A-Z])/).map(c => esc(c.split(' --')[0])).join('<br>')}</div>`; }).join('');
modeUI();

initSqlJs({ locateFile: f => 'vendor/' + f }).then(SQL => {
  db = buatData(SQL);
  const n = t => db.exec(`SELECT COUNT(*) FROM ${t}`)[0].values[0][0];
  $('meta').textContent = `${fmt(n('transaksi'))} transaksi · ${fmt(n('nasabah'))} nasabah · Jan–Nov 2026 · data sintetis`;
  tanya(PRESETS[0].q);
}).catch(e => { $('hasil').innerHTML = `<div class="load err">Gagal memuat SQLite: ${esc(e.message)}</div>`; });
}
