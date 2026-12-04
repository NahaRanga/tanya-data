// Contoh pertanyaan + SQL yang ditulis manual. Dipakai saat tidak ada API key,
// dan sekaligus jadi kumpulan contoh query SQL (CTE, JOIN, window function, CASE).
window.PRESETS = [
  { q: 'Bagaimana tren nilai transaksi sukses per bulan?', k: 'tren nilai transaksi bulan bulanan per bulan perkembangan volume',
    sql: `SELECT strftime('%Y-%m', tanggal) AS bulan,
       COUNT(*) AS jumlah_transaksi,
       ROUND(SUM(nominal) / 1e9, 2) AS nilai_miliar
FROM transaksi
WHERE status = 'Sukses'
GROUP BY bulan
ORDER BY bulan;`, y: 'nilai_miliar' },
  { q: 'Berapa pertumbuhan nilai transaksi month-over-month?', k: 'pertumbuhan growth mom month over month naik turun kenaikan persen bulan',
    sql: `WITH bulanan AS (
  SELECT strftime('%Y-%m', tanggal) AS bulan, SUM(nominal) AS nilai
  FROM transaksi
  WHERE status = 'Sukses'
  GROUP BY bulan
)
SELECT bulan,
       ROUND(nilai / 1e9, 2) AS nilai_miliar,
       ROUND(100.0 * (nilai - LAG(nilai) OVER (ORDER BY bulan))
             / LAG(nilai) OVER (ORDER BY bulan), 1) AS pertumbuhan_persen
FROM bulanan
ORDER BY bulan;`, y: 'pertumbuhan_persen' },
  { q: 'Channel apa yang paling sering dipakai?', k: 'channel kanal paling sering dipakai populer banyak digunakan',
    sql: `SELECT channel,
       COUNT(*) AS jumlah_transaksi,
       ROUND(100.0 * COUNT(*) / (SELECT COUNT(*) FROM transaksi), 1) AS persen
FROM transaksi
GROUP BY channel
ORDER BY jumlah_transaksi DESC;`, y: 'jumlah_transaksi' },
  { q: 'Channel mana yang tingkat gagalnya paling tinggi?', k: 'gagal error failure channel kanal tingkat rate paling tinggi sering banyak',
    sql: `SELECT channel,
       COUNT(*) AS total,
       SUM(status = 'Gagal') AS gagal,
       ROUND(100.0 * SUM(status = 'Gagal') / COUNT(*), 2) AS persen_gagal
FROM transaksi
GROUP BY channel
ORDER BY persen_gagal DESC;`, y: 'persen_gagal' },
  { q: 'Kapan transaksi gagal di Mobile Banking melonjak?', k: 'mobile banking gagal lonjakan melonjak kapan gangguan minggu',
    sql: `SELECT strftime('%Y-%m', tanggal) AS bulan,
       COUNT(*) AS total,
       ROUND(100.0 * SUM(status = 'Gagal') / COUNT(*), 2) AS persen_gagal
FROM transaksi
WHERE channel = 'Mobile Banking'
GROUP BY bulan
ORDER BY bulan;`, y: 'persen_gagal' },
  { q: 'Siapa 10 nasabah dengan nilai transaksi terbesar?', k: 'top 10 nasabah terbesar teratas ranking perusahaan nilai',
    sql: `SELECT n.nama,
       n.segmen,
       ROUND(SUM(t.nominal) / 1e9, 2) AS nilai_miliar
FROM transaksi t
JOIN rekening r ON r.id_rekening = t.id_rekening
JOIN nasabah  n ON n.id_nasabah  = r.id_nasabah
WHERE t.status = 'Sukses'
GROUP BY n.id_nasabah
ORDER BY nilai_miliar DESC
LIMIT 10;`, y: 'nilai_miliar' },
  { q: 'Berapa kontribusi tiap segmen nasabah?', k: 'segmen korporasi komersial umkm kontribusi porsi share',
    sql: `SELECT n.segmen,
       COUNT(DISTINCT n.id_nasabah) AS nasabah_aktif,
       ROUND(SUM(t.nominal) / 1e9, 2) AS nilai_miliar,
       ROUND(100.0 * SUM(t.nominal) / (SELECT SUM(nominal) FROM transaksi WHERE status = 'Sukses'), 1) AS persen_nilai
FROM transaksi t
JOIN rekening r ON r.id_rekening = t.id_rekening
JOIN nasabah  n ON n.id_nasabah  = r.id_nasabah
WHERE t.status = 'Sukses'
GROUP BY n.segmen
ORDER BY nilai_miliar DESC;`, y: 'persen_nilai' },
  { q: 'Kota mana dengan nilai transaksi terbesar?', k: 'kota wilayah daerah lokasi region terbesar',
    sql: `SELECT n.kota,
       ROUND(SUM(t.nominal) / 1e9, 2) AS nilai_miliar
FROM transaksi t
JOIN rekening r ON r.id_rekening = t.id_rekening
JOIN nasabah  n ON n.id_nasabah  = r.id_nasabah
WHERE t.status = 'Sukses'
GROUP BY n.kota
ORDER BY nilai_miliar DESC;`, y: 'nilai_miliar' },
  { q: 'Hari apa transaksi paling ramai?', k: 'hari minggu senin ramai sepi sibuk tersibuk weekday weekend',
    sql: `SELECT CASE strftime('%w', tanggal)
         WHEN '1' THEN 'Senin' WHEN '2' THEN 'Selasa' WHEN '3' THEN 'Rabu'
         WHEN '4' THEN 'Kamis' WHEN '5' THEN 'Jumat' WHEN '6' THEN 'Sabtu'
         ELSE 'Minggu' END AS hari,
       COUNT(*) AS jumlah_transaksi
FROM transaksi
GROUP BY strftime('%w', tanggal)
ORDER BY (strftime('%w', tanggal) + 6) % 7;`, y: 'jumlah_transaksi', urut: true },
  { q: 'Industri mana yang paling aktif bertransaksi?', k: 'industri sektor bidang usaha aktif',
    sql: `SELECT n.industri,
       COUNT(*) AS jumlah_transaksi,
       ROUND(AVG(t.nominal) / 1e6, 1) AS rata2_juta
FROM transaksi t
JOIN rekening r ON r.id_rekening = t.id_rekening
JOIN nasabah  n ON n.id_nasabah  = r.id_nasabah
GROUP BY n.industri
ORDER BY jumlah_transaksi DESC;`, y: 'jumlah_transaksi' },
  { q: 'Jenis transaksi apa yang rata-rata nominalnya terbesar?', k: 'jenis tipe transaksi rata rata nominal payroll tagihan supplier',
    sql: `SELECT jenis,
       COUNT(*) AS jumlah,
       ROUND(AVG(nominal) / 1e6, 1) AS rata2_juta
FROM transaksi
WHERE status = 'Sukses'
GROUP BY jenis
ORDER BY rata2_juta DESC;`, y: 'rata2_juta' },
  { q: 'Berapa nasabah baru per bulan di 2026?', k: 'nasabah baru akuisisi bergabung onboarding',
    sql: `SELECT strftime('%Y-%m', tgl_bergabung) AS bulan,
       COUNT(*) AS nasabah_baru
FROM nasabah
WHERE tgl_bergabung >= '2026-01-01'
GROUP BY bulan
ORDER BY bulan;`, y: 'nasabah_baru' },
  { q: 'Nasabah mana yang berhenti bertransaksi (berisiko churn)?', k: 'churn berhenti tidak aktif dormant hilang pasif risiko',
    sql: `WITH aktivitas AS (
  SELECT r.id_nasabah,
         COUNT(*) AS jumlah_transaksi,
         MAX(t.tanggal) AS transaksi_terakhir
  FROM transaksi t
  JOIN rekening r ON r.id_rekening = t.id_rekening
  GROUP BY r.id_nasabah
)
SELECT n.nama, n.segmen, a.jumlah_transaksi, a.transaksi_terakhir,
       CAST(julianday('2026-11-30') - julianday(a.transaksi_terakhir) AS INTEGER) AS hari_tanpa_transaksi
FROM aktivitas a
JOIN nasabah n ON n.id_nasabah = a.id_nasabah
WHERE a.transaksi_terakhir < '2026-10-01'
  AND a.jumlah_transaksi >= 10
ORDER BY hari_tanpa_transaksi DESC;`, y: 'hari_tanpa_transaksi', tabel: true },
  { q: 'Transaksi mana yang nominalnya tidak wajar (anomali)?', k: 'anomali tidak wajar aneh mencurigakan outlier fraud besar sekali',
    sql: `WITH statistik AS (
  SELECT r.id_nasabah,
         AVG(t.nominal) AS rata2,
         SQRT(AVG(t.nominal * t.nominal) - AVG(t.nominal) * AVG(t.nominal)) AS sd
  FROM transaksi t
  JOIN rekening r ON r.id_rekening = t.id_rekening
  GROUP BY r.id_nasabah
)
SELECT t.id_transaksi, t.tanggal, n.nama, t.jenis, t.channel,
       ROUND(t.nominal / 1e6, 1) AS nominal_juta,
       ROUND((t.nominal - s.rata2) / s.sd, 1) AS z_score
FROM transaksi t
JOIN rekening r  ON r.id_rekening = t.id_rekening
JOIN nasabah n   ON n.id_nasabah  = r.id_nasabah
JOIN statistik s ON s.id_nasabah  = r.id_nasabah
WHERE s.sd > 0 AND (t.nominal - s.rata2) / s.sd > 8
ORDER BY z_score DESC;`, y: 'z_score', tabel: true }
];
