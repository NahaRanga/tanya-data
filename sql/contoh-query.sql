-- Tanya Data: kumpulan contoh query SQL (SQLite) atas data transaksi bank sintetis
-- Skema: nasabah, rekening, transaksi. Lihat README.md.

-- 1. Bagaimana tren nilai transaksi sukses per bulan?
SELECT strftime('%Y-%m', tanggal) AS bulan,
       COUNT(*) AS jumlah_transaksi,
       ROUND(SUM(nominal) / 1e9, 2) AS nilai_miliar
FROM transaksi
WHERE status = 'Sukses'
GROUP BY bulan
ORDER BY bulan;

-- 2. Berapa pertumbuhan nilai transaksi month-over-month?
WITH bulanan AS (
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
ORDER BY bulan;

-- 3. Channel apa yang paling sering dipakai?
SELECT channel,
       COUNT(*) AS jumlah_transaksi,
       ROUND(100.0 * COUNT(*) / (SELECT COUNT(*) FROM transaksi), 1) AS persen
FROM transaksi
GROUP BY channel
ORDER BY jumlah_transaksi DESC;

-- 4. Channel mana yang tingkat gagalnya paling tinggi?
SELECT channel,
       COUNT(*) AS total,
       SUM(status = 'Gagal') AS gagal,
       ROUND(100.0 * SUM(status = 'Gagal') / COUNT(*), 2) AS persen_gagal
FROM transaksi
GROUP BY channel
ORDER BY persen_gagal DESC;

-- 5. Kapan transaksi gagal di Mobile Banking melonjak?
SELECT strftime('%Y-%m', tanggal) AS bulan,
       COUNT(*) AS total,
       ROUND(100.0 * SUM(status = 'Gagal') / COUNT(*), 2) AS persen_gagal
FROM transaksi
WHERE channel = 'Mobile Banking'
GROUP BY bulan
ORDER BY bulan;

-- 6. Siapa 10 nasabah dengan nilai transaksi terbesar?
SELECT n.nama,
       n.segmen,
       ROUND(SUM(t.nominal) / 1e9, 2) AS nilai_miliar
FROM transaksi t
JOIN rekening r ON r.id_rekening = t.id_rekening
JOIN nasabah  n ON n.id_nasabah  = r.id_nasabah
WHERE t.status = 'Sukses'
GROUP BY n.id_nasabah
ORDER BY nilai_miliar DESC
LIMIT 10;

-- 7. Berapa kontribusi tiap segmen nasabah?
SELECT n.segmen,
       COUNT(DISTINCT n.id_nasabah) AS nasabah_aktif,
       ROUND(SUM(t.nominal) / 1e9, 2) AS nilai_miliar,
       ROUND(100.0 * SUM(t.nominal) / (SELECT SUM(nominal) FROM transaksi WHERE status = 'Sukses'), 1) AS persen_nilai
FROM transaksi t
JOIN rekening r ON r.id_rekening = t.id_rekening
JOIN nasabah  n ON n.id_nasabah  = r.id_nasabah
WHERE t.status = 'Sukses'
GROUP BY n.segmen
ORDER BY nilai_miliar DESC;

-- 8. Kota mana dengan nilai transaksi terbesar?
SELECT n.kota,
       ROUND(SUM(t.nominal) / 1e9, 2) AS nilai_miliar
FROM transaksi t
JOIN rekening r ON r.id_rekening = t.id_rekening
JOIN nasabah  n ON n.id_nasabah  = r.id_nasabah
WHERE t.status = 'Sukses'
GROUP BY n.kota
ORDER BY nilai_miliar DESC;

-- 9. Hari apa transaksi paling ramai?
SELECT CASE strftime('%w', tanggal)
         WHEN '1' THEN 'Senin' WHEN '2' THEN 'Selasa' WHEN '3' THEN 'Rabu'
         WHEN '4' THEN 'Kamis' WHEN '5' THEN 'Jumat' WHEN '6' THEN 'Sabtu'
         ELSE 'Minggu' END AS hari,
       COUNT(*) AS jumlah_transaksi
FROM transaksi
GROUP BY strftime('%w', tanggal)
ORDER BY (strftime('%w', tanggal) + 6) % 7;

-- 10. Industri mana yang paling aktif bertransaksi?
SELECT n.industri,
       COUNT(*) AS jumlah_transaksi,
       ROUND(AVG(t.nominal) / 1e6, 1) AS rata2_juta
FROM transaksi t
JOIN rekening r ON r.id_rekening = t.id_rekening
JOIN nasabah  n ON n.id_nasabah  = r.id_nasabah
GROUP BY n.industri
ORDER BY jumlah_transaksi DESC;

-- 11. Jenis transaksi apa yang rata-rata nominalnya terbesar?
SELECT jenis,
       COUNT(*) AS jumlah,
       ROUND(AVG(nominal) / 1e6, 1) AS rata2_juta
FROM transaksi
WHERE status = 'Sukses'
GROUP BY jenis
ORDER BY rata2_juta DESC;

-- 12. Berapa nasabah baru per bulan di 2026?
SELECT strftime('%Y-%m', tgl_bergabung) AS bulan,
       COUNT(*) AS nasabah_baru
FROM nasabah
WHERE tgl_bergabung >= '2026-01-01'
GROUP BY bulan
ORDER BY bulan;

-- 13. Nasabah mana yang berhenti bertransaksi (berisiko churn)?
WITH aktivitas AS (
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
ORDER BY hari_tanpa_transaksi DESC;

-- 14. Transaksi mana yang nominalnya tidak wajar (anomali)?
WITH statistik AS (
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
ORDER BY z_score DESC;

