<div align="center">
  <img src="https://www.freeiconspng.com/thumbs/point-of-sale-icon/point-of-sale-icon-9.png" alt="Smart POS Logo" width="120" />
  <h1>Smart POS</h1>
  <p><strong>Solusi Point of Sale Modern untuk Bisnis Cerdas</strong></p>

  [![License](https://img.shields.io/badge/license-ISC-blue.svg)](LICENSE)
  [![Frontend](https://img.shields.io/badge/Frontend-React_18-61DAFB?logo=react&logoColor=white)](https://react.dev)
  [![Backend](https://img.shields.io/badge/Backend-Node.js_Express-339933?logo=nodedotjs&logoColor=white)](https://nodejs.org)
  [![Database](https://img.shields.io/badge/Database-MySQL-4479A1?logo=mysql&logoColor=white)](https://www.mysql.com)
  [![Docker](https://img.shields.io/badge/Docker-Ready-2496ED?logo=docker&logoColor=white)](https://www.docker.com)

  <br />
  
  <a href="https://ifauzeee.vercel.app/smart-pos-preview"><strong>🔴 Lihat Live Demo</strong></a> · 
  <a href="#-instalasi--setup"><strong>🚀 Mulai Sekarang</strong></a> · 
  <a href="#-fitur-unggulan"><strong>✨ Fitur</strong></a>
</div>

<br />

---

## 📋 Tentang Proyek

**Smart POS** adalah sistem kasir berbasis web yang dirancang untuk efisiensi dan kemudahan penggunaan. Dibangun dengan teknologi modern, aplikasi ini membantu UMKM dan bisnis ritel dalam mengelola transaksi, inventaris, dan pelanggan dalam satu platform yang terintegrasi.

Dengan antarmuka yang responsif dan fitur offline-ready, Smart POS memastikan operasional bisnis Anda tetap berjalan lancar di segala kondisi.

## ✨ Fitur Unggulan

### 🏪 Operasional Kasir (Point of Sale)
- **Antarmuka Intuitif**: Desain yang bersih dan mudah digunakan oleh siapa saja.
- **Keranjang Cerdas**: Dukungan scan barcode, pencarian cepat, dan diskon per item.
- **Multi-Metode Pembayaran**: Tunai, QRIS, Transfer Bank, dan Kartu Debit/Kredit.
- **Struk Digital & Fisik**: Kirim struk via email atau cetak langsung ke thermal printer.
- **Mode Offline**: Tetap bisa bertransaksi meski internet terputus (data akan disinkronisasi saat online).

### 📦 Manajemen Inventaris
- **Pelacakan Stok Real-time**: Stok otomatis berkurang saat transaksi.
- **Low Stock Alert**: Notifikasi otomatis saat stok menipis.
- **Manajemen Varian**: Kelola varian produk (ukuran, warna, dll) dengan mudah.
- **Resep & Bahan Baku**: Lacak penggunaan bahan baku untuk produk komposit (F&B).

### 📊 Laporan & Analitik
- **Dashboard Interaktif**: Grafik penjualan harian, mingguan, dan bulanan.
- **Laporan Profit**: Analisis keuntungan kotor dan bersih secara otomatis.
- **Produk Terlaris**: Identifikasi produk yang paling diminati pelanggan.
- **Ekspor Data**: Unduh laporan dalam format CSV/Excel untuk pembukuan.

### 👥 Manajemen Bisnis
- **Multi-User & Role**: Akses berbeda untuk Kasir, Manajer Toko, dan Admin.
- **CRM Pelanggan**: Simpan data pelanggan dan riwayat belanja.
- **Sistem Loyalitas**: Poin reward untuk pelanggan setia.

---

## 🛠️ Tech Stack

Project ini dibangun menggunakan arsitektur Monorepo modern:

| Kategori | Teknologi |
|----------|-----------|
| **Frontend** | React.js, Vite, Styled Components, Framer Motion, Context API |
| **Backend** | Node.js, Express.js, JWT Auth, Multer (Uploads) |
| **Database** | MySQL (Relational Database) |
| **DevOps** | Docker, Docker Compose |
| **Tools** | PNPM (Package Manager), ESLint, Prettier |

---

## 🚀 Instalasi & Setup

Anda dapat menjalankan aplikasi ini menggunakan **Docker (Direkomendasikan)** atau secara manual.

### Opsi 1: Menggunakan Docker (Paling Mudah)

Pastikan Docker Desktop sudah terinstall dan berjalan.

1. **Clone Repository**
   ```bash
   git clone https://github.com/ifauzeee/Point-of-Sale.git
   cd Point-of-Sale
   ```

2. **Setup Environment**
   Salin file konfigurasi `.env`:
   ```bash
   cp .env.example .env
   ```
   > **Penting**: Buka file `.env` dan ubah `DB_HOST=localhost` menjadi `DB_HOST=db`.

3. **Jalankan Container**
   ```bash
   docker-compose up -d --build
   ```

4. **Selesai!**
   - Frontend: [http://localhost:5173](http://localhost:5173)
   - Backend: [http://localhost:5000](http://localhost:5000)

<br/>

### Opsi 2: Instalasi Manual

Pastikan Anda memiliki Node.js (v18+) dan MySQL terinstall.

<details>
<summary><strong>Klik untuk melihat langkah-langkah manual</strong></summary>

1. **Setup Database**
   - Buat database MySQL baru bernama `smart_pos_db`.
   - Import file schema: `backend/database/schema.sql`.

2. **Install Dependencies**
   ```bash
   pnpm install
   ```

3. **Konfigurasi Backend**
   - Masuk ke folder backend: `cd backend`
   - Salin env: `cp example.env .env`
   - Isi kredensial database Anda (Host, User, Password, DB Name).

4. **Jalankan Aplikasi**
   Kembali ke root folder dan jalankan:
   ```bash
   pnpm run dev
   ```
   Perintah ini akan menjalankan frontend dan backend secara bersamaan.

</details>

---

## 🔑 Konfigurasi Environment (.env)

Berikut adalah variabel kunci yang perlu Anda atur di file `.env`:

| Variabel | Deskripsi | Default Value |
|----------|-----------|---------------|
| `DB_HOST` | Host database MySQL | `localhost` (atau `db` untuk Docker) |
| `DB_NAME` | Nama database | `smart_pos_db` |
| `DB_USER` | Username database | `root` |
| `DB_PASSWORD` | Password database | - |
| `JWT_SECRET` | Kunci rahasia untuk token login | (Ganti dengan string acak) |
| `FRONTEND_URL` | URL Frontend (untuk CORS) | `http://localhost:5173` |

---

## 📂 Struktur Folder

```
smart-pos/
├── backend/                 # Kode sumber Backend (Express.js)
│   ├── config/              # Konfigurasi Database
│   ├── database/            # Schema SQL
│   ├── routes/              # Rute API
│   ├── services/            # Logika Bisnis
│   └── uploads/             # Penyimpanan file upload
├── frontend/                # Kode sumber Frontend (React.js)
│   ├── src/
│   │   ├── components/      # Komponen UI Reusable
│   │   ├── pages/           # Halaman Aplikasi
│   │   └── context/         # State Management
├── docker-compose.yml       # Konfigurasi Docker
└── README.md                # Dokumentasi Proyek
```

---

## 🤝 Berkontribusi

Kontribusi sangat diterima! Jika Anda ingin meningkatkan fitur atau memperbaiki bug:

1. Fork repository ini.
2. Buat branch fitur baru (`git checkout -b fitur-keren`).
3. Commit perubahan Anda (`git commit -m 'Menambahkan fitur keren'`).
4. Push ke branch (`git push origin fitur-keren`).
5. Buat Pull Request.

## 📄 Lisensi

Proyek ini dilisensikan di bawah [ISC License](LICENSE).

---

<div align="center">
  <p>Dibuat dengan ❤️ oleh <a href="https://github.com/ifauzeee">Muhammad Ibnu Fauzi</a></p>
</div>
