// Generator data transaksi bank SINTETIS (fiktif). Seed tetap, jadi hasilnya selalu sama.
// Tidak memakai data bank mana pun. Pola (tren, lonjakan gagal, churn, anomali) sengaja ditanam
// supaya ada sesuatu untuk dianalisis.
window.buatData = function (SQL) {
  let s = 20261204;
  const rnd = () => { s |= 0; s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const pilih = (arr, w) => { if (!w) return arr[Math.floor(rnd() * arr.length)]; let r = rnd() * w.reduce((a, b) => a + b, 0); for (let i = 0; i < arr.length; i++) { r -= w[i]; if (r <= 0) return arr[i]; } return arr[arr.length - 1]; };
  const normal = () => Math.sqrt(-2 * Math.log(rnd() + 1e-12)) * Math.cos(2 * Math.PI * rnd());
  const pad = (n, l = 2) => String(n).padStart(l, '0');
  const tgl = d => `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
  const hariKe = (str) => new Date(str + 'T00:00:00Z');

  const db = new SQL.Database();
  db.run(`
    CREATE TABLE nasabah (id_nasabah TEXT PRIMARY KEY, nama TEXT, segmen TEXT, industri TEXT, kota TEXT, tgl_bergabung TEXT);
    CREATE TABLE rekening (id_rekening TEXT PRIMARY KEY, id_nasabah TEXT REFERENCES nasabah(id_nasabah), jenis TEXT, tgl_buka TEXT);
    CREATE TABLE transaksi (id_transaksi INTEGER PRIMARY KEY, id_rekening TEXT REFERENCES rekening(id_rekening), tanggal TEXT, channel TEXT, jenis TEXT, nominal INTEGER, status TEXT);
  `);

  const kota = ['Jakarta', 'Surabaya', 'Bandung', 'Medan', 'Semarang', 'Makassar', 'Palembang', 'Balikpapan', 'Denpasar', 'Yogyakarta'];
  const kotaW = [30, 14, 11, 8, 8, 7, 6, 6, 5, 5];
  const industri = ['Manufaktur', 'Perdagangan', 'Konstruksi', 'Logistik', 'Pendidikan', 'Kesehatan', 'Teknologi', 'Agribisnis', 'Properti', 'Ritel'];
  const awalan = ['PT', 'PT', 'CV', 'PT', 'Koperasi'];
  const kata = ['Arunika', 'Bentala', 'Candramawa', 'Dirgantara', 'Eunoia', 'Gemintang', 'Harsa', 'Jumantara', 'Kalandra', 'Lembayung', 'Mahika', 'Nirmala', 'Pancarona', 'Renjana', 'Sabda', 'Tirta', 'Wiyata', 'Yasa'];
  const ekor = ['Sintesa', 'Contoh', 'Fiktif', 'Simulasi', 'Demo'];
  const seg = { Korporasi: { w: 14, akun: [2, 4], rate: 0.32, med: 180e6 }, Komersial: { w: 36, akun: [1, 3], rate: 0.12, med: 22e6 }, UMKM: { w: 50, akun: [1, 2], rate: 0.05, med: 2.5e6 } };
  const segNama = Object.keys(seg);

  const N = 320, nasabah = [], rek = [];
  const insN = db.prepare('INSERT INTO nasabah VALUES (?,?,?,?,?,?)');
  const insR = db.prepare('INSERT INTO rekening VALUES (?,?,?,?)');
  db.run('BEGIN');
  for (let i = 1; i <= N; i++) {
    const sg = pilih(segNama, segNama.map(k => seg[k].w));
    const id = 'NSB' + pad(i, 4);
    // ~22% nasabah bergabung tahun 2026, makin banyak menjelang akhir tahun
    const baru = rnd() < 0.22;
    const gabung = baru ? new Date(Date.UTC(2026, Math.floor(Math.pow(rnd(), 0.7) * 10.9), 1 + Math.floor(rnd() * 27)))
                        : new Date(Date.UTC(2019 + Math.floor(rnd() * 7), Math.floor(rnd() * 12), 1 + Math.floor(rnd() * 27)));
    const k1 = pilih(kata); let k2 = pilih(kata); while (k2 === k1) k2 = pilih(kata);
    const nama = `${pilih(awalan)} ${k1} ${k2} ${pilih(ekor)}`;
    const n = { id, sg, gabung, churn: !baru && rnd() < 0.07 ? new Date(Date.UTC(2026, 5 + Math.floor(rnd() * 4), 1 + Math.floor(rnd() * 27))) : null, aktif: 0.5 + rnd() };
    insN.run([id, nama, sg, pilih(industri), pilih(kota, kotaW), tgl(gabung)]);
    nasabah.push(n);
    const [a, b] = seg[sg].akun, jml = a + Math.floor(rnd() * (b - a + 1));
    for (let j = 1; j <= jml; j++) {
      const idr = id + '-' + j;
      const jenis = j === 1 ? 'Giro' : pilih(['Giro', 'Tabungan', 'Deposito'], [5, 3, 2]);
      insR.run([idr, id, jenis, tgl(gabung)]);
      if (jenis !== 'Deposito') rek.push({ idr, n });
    }
  }
  insN.free(); insR.free();

  const channel = ['Internet Banking', 'Mobile Banking', 'Host-to-Host', 'Teller', 'ATM'];
  const chW = { Korporasi: [40, 12, 40, 6, 2], Komersial: [42, 30, 10, 12, 6], UMKM: [18, 52, 0, 15, 15] };
  const gagal = { 'Internet Banking': 0.015, 'Mobile Banking': 0.028, 'Host-to-Host': 0.004, 'Teller': 0.002, 'ATM': 0.02 };
  const jenisTx = ['Transfer Masuk', 'Transfer Keluar', 'Pembayaran Tagihan', 'Pembayaran Supplier', 'Tarik Tunai'];
  const jenisW = [32, 26, 16, 18, 8];
  const jenisSkala = { 'Transfer Masuk': 1.1, 'Transfer Keluar': 1, 'Pembayaran Tagihan': 0.35, 'Pembayaran Supplier': 1.6, 'Tarik Tunai': 0.25, 'Payroll': 2.2 };

  const insT = db.prepare('INSERT INTO transaksi (id_rekening,tanggal,channel,jenis,nominal,status) VALUES (?,?,?,?,?,?)');
  const mulai = hariKe('2026-01-01'), akhir = hariKe('2026-11-30');
  for (let d = new Date(mulai); d <= akhir; d.setUTCDate(d.getUTCDate() + 1)) {
    const bln = d.getUTCMonth(), dow = d.getUTCDay(), hr = d.getUTCDate();
    const tren = 1 + bln * 0.028 + (bln >= 9 ? 0.08 : 0);          // tumbuh pelan, Q4 lebih ramai
    const hariF = dow === 0 ? 0.25 : dow === 6 ? 0.45 : dow === 5 ? 1.15 : 1;
    const str = tgl(d);
    for (const r of rek) {
      const n = r.n;
      if (d < n.gabung || (n.churn && d > n.churn)) continue;
      const lam = seg[n.sg].rate * n.aktif * tren * hariF;
      let k = 0, p = Math.exp(-lam), c = p, u = rnd();
      while (u > c && k < 8) { k++; p *= lam / k; c += p; }
      // payroll tanggal 25 untuk korporasi & komersial (rekening giro utama)
      if (hr === 25 && n.sg !== 'UMKM' && r.idr.endsWith('-1')) k++;
      for (let t = 0; t < k; t++) {
        const payroll = hr === 25 && n.sg !== 'UMKM' && r.idr.endsWith('-1') && t === k - 1;
        const jenis = payroll ? 'Payroll' : pilih(jenisTx, jenisW);
        const ch = jenis === 'Tarik Tunai' ? pilih(['Teller', 'ATM'], [1, 2]) : pilih(channel, chW[n.sg]);
        let nom = seg[n.sg].med * jenisSkala[jenis] * Math.exp(0.75 * normal());
        if (rnd() < 0.0006) nom *= 18 + rnd() * 20;                   // anomali tertanam
        nom = Math.max(10000, Math.round(nom / 1000) * 1000);
        let pg = gagal[ch];
        if (ch === 'Mobile Banking' && bln === 7 && hr >= 10 && hr <= 20) pg = 0.11; // gangguan pertengahan Agustus
        insT.run([r.idr, str, ch, jenis, nom, rnd() < pg ? 'Gagal' : 'Sukses']);
      }
    }
  }
  insT.free();
  db.run('COMMIT');
  db.run('CREATE INDEX ix_t_rek ON transaksi(id_rekening); CREATE INDEX ix_t_tgl ON transaksi(tanggal); CREATE INDEX ix_r_nsb ON rekening(id_nasabah);');
  return db;
};
