# Tanya Data: asisten analisis data berbasis AI (NL → SQL)

Ketik pertanyaan bisnis pakai bahasa sehari-hari, AI menulis query SQL, query dijalankan langsung di browser, lalu hasilnya ditampilkan sebagai grafik, tabel, dan insight singkat.

**Demo:** _(link menyusul)_

![alur](https://img.shields.io/badge/alur-pertanyaan%20→%20SQL%20→%20SQLite%20→%20grafik%20%2B%20insight-b8f5d0)

## Kenapa proyek ini

Sebagian besar waktu analis habis untuk menerjemahkan pertanyaan bisnis menjadi query. Proyek ini menunjukkan alur itu dari ujung ke ujung: memahami pertanyaan, menulis SQL yang benar, memvalidasinya, lalu menyampaikan hasilnya dengan bahasa yang bisa dibaca orang non-teknis.

## Fitur

- **Pertanyaan bebas (mode AI):** Gemini menerima skema tabel dan mengembalikan satu query SQLite dalam format JSON.
- **Self-correction:** kalau query dari AI error, pesan error SQLite dikirim balik dan AI memperbaikinya satu kali.
- **Guardrail:** hanya `SELECT`/`WITH` yang dijalankan; perintah yang mengubah data ditolak.
- **Insight yang membumi:** AI menulis 2–3 kalimat insight hanya dari baris hasil query (bukan dari pengetahuannya sendiri).
- **Mode contoh tanpa API key:** 14 pertanyaan dengan SQL yang ditulis manual, plus pencocokan kata kunci untuk pertanyaan yang mirip.
- **Editor SQL:** semua query bisa diedit dan dijalankan ulang.
- **100% di browser:** SQLite WebAssembly (sql.js). Tidak ada server; API key hanya tersimpan di browser pengguna.

## Data

Semua data **sintetis**, dibuat oleh `data.js` dengan seed tetap (±21 ribu transaksi, 320 nasabah, Jan–Nov 2026). Pola yang sengaja ditanam untuk dianalisis:

- tren nilai transaksi naik, Q4 lebih ramai, payroll tiap tanggal 25
- lonjakan transaksi gagal di Mobile Banking pertengahan Agustus
- sebagian nasabah berhenti bertransaksi (kasus churn)
- beberapa transaksi dengan nominal tidak wajar (kasus anomali)

Tidak ada data dari bank mana pun.

```
nasabah   (id_nasabah, nama, segmen, industri, kota, tgl_bergabung)
rekening  (id_rekening, id_nasabah, jenis, tgl_buka)
transaksi (id_transaksi, id_rekening, tanggal, channel, jenis, nominal, status)
```

## Contoh SQL

Semua query contoh ada di [`sql/contoh-query.sql`](sql/contoh-query.sql): agregasi bulanan, CTE, JOIN tiga tabel, window function `LAG` untuk pertumbuhan MoM, deteksi churn dengan `julianday`, dan deteksi anomali dengan z-score per nasabah.

## Menjalankan lokal

```bash
python -m http.server 8000
# buka http://localhost:8000
```

Untuk mode AI, buat API key gratis di Google AI Studio lalu tempel di bagian "Aktifkan mode AI".

## Stack

HTML, CSS, JavaScript (tanpa framework) · SQLite via [sql.js](https://github.com/sql-js/sql.js) · Gemini API

---

Dibuat oleh **Panji Muhammad**, Data Analyst · [panjimuhammad.com](https://panjimuhammad.com) · [LinkedIn](https://www.linkedin.com/in/panji-muhammad)
