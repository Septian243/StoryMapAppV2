# StoryMapApp

**StoryMapApp** adalah platform komunitas sosial interaktif berbasis peta dunia (skala ringan) dengan konsep visual _Editorial Travel Journal_ untuk menemukan, membagikan, dan mengabadikan cerita bergambar dari berbagai lokasi.

Aplikasi ini dirancang dengan pendekatan **Offline-First (PWA)**, pemisahan peran yang ketat (**Guest**, **User**, dan **Admin Operasional Murni**), dukungan dua bahasa (**ID & EN**), serta tema **Light & Dark Mode** (_Organic Warm Mesh_ & _Deep Botanical Charcoal_).

## Fitur Utama (Fase 1 — MVP Sosial Ringan)

- **Eksplorasi Peta Interaktif & Feed Cerita (`/`)**
  - Peta global berbasis **Leaflet + OpenStreetMap** dengan _pin_ foto bulat berbingkai warna kategori dan _marker clustering_.

  - Sinkronisasi otomatis (_auto-refresh_ dengan _debounce_) antara area peta (_bounding box_) dan daftar cerita.

  - _Uniform Grid_ bergaya _Curved Slide-Up Hover Card_ dengan **Infinite Scroll** (12 cerita/batch), pencarian, filter kategori dinamis, dan 3 pilihan urutan (**Terbaru**, **Hangat Bulan Ini**, **Terpopuler**).

  - Dapat diakses bebas oleh **Guest (tanpa login)**.

- **Pembuatan & Pengelolaan Cerita (`/add`, `/story/[id]`)**
  - Mendukung unggah **1–5 foto** (kamera/galeri) dengan kompresi otomatis di sisi klien (WebP) dan pemilihan foto sampul (_Jadikan Sampul_).

  - Narasi hingga 3.000 karakter, _reverse geocoding_ otomatis untuk nama lokasi (tetap dapat diedit manual), dan opsi privasi lokasi (**Lokasi Presisi** vs **Tampilkan Area Saja**).

  - Antrean _offline_ (**IndexedDB**) dengan sinkronisasi otomatis idempoten saat koneksi pulih.

- **Interaksi Sosial Ringan & Profil (`/bookmarks`, `/profile/[username]`)**
  - **Like**, **Komentar sederhana** (satu tingkat), **Bookmark** (dengan filter kategori & dukungan baca _offline_), serta **Report** konten.

  - Halaman profil vertikal langsung berisi statistik, **Personal Footprint Map**, dan _grid_ cerita milik pengguna (lengkap dengan menu cepat _Edit/Hapus_ pada profil sendiri).

- **Autentikasi & Keamanan (`/login`, `/register`, `/forgot-password`, `/reset-password`)**
  - Login via **email atau _username_** menggunakan **JWT Bearer Token**.

  - Standar kekokohan _password_ global, konfirmasi _password_, ikon _show/hide_ di seluruh input _password_, serta fitur **Lupa Password** via email (SMTP Brevo/`nodemailer`).

- **Panel Admin Operasional Murni (`/admin/moderation`)**
  - Peran `ADMIN` dipisahkan dari kontributor (tanpa fitur _+ Tulis Cerita_, _Bookmarks_, _Like_, maupun _Report_).

  - Mencakup 2 tab utama: **Moderasi Laporan** (_Abaikan_, _Sembunyikan/Pulihkan_, _Hapus Permanen_ beserta pembersihan Cloudinary) dan **Kelola Kategori** (CRUD 7 kategori default & kategori baru).

## Tech Stack

| Layer              | Teknologi                                                                                   |
| ------------------ | ------------------------------------------------------------------------------------------- |
| **Frontend**       | Next.js (App Router), TypeScript (strict), Tailwind CSS                                     |
| **Peta & Offline** | Leaflet (`react-leaflet`, `leaflet.markercluster`), Service Worker (PWA), IndexedDB (`idb`) |
| **Backend**        | Node.js, Express.js, TypeScript (strict), Zod                                               |
| **Database & ORM** | PostgreSQL, Prisma ORM                                                                      |
| **Media & Email**  | Cloudinary (optimasi _free tier_), Nodemailer + SMTP (Brevo)                                |
| **Testing**        | Vitest, Supertest, React Testing Library, MSW, `fake-indexeddb`                             |

## Struktur Direktori

Proyek ini menggunakan struktur monorepo dua folder utama tanpa `package.json` di _root_:

```text
storymapapp/
├── README.md               # Dokumentasi utama proyek
├── frontend/               # Aplikasi Next.js (App Router) + Tailwind CSS
└── backend/                # REST API Express.js + Prisma + PostgreSQL
```

## Memulai Pengembangan Lokal

### Prasyarat

- **Node.js** v20+ & **npm**

- **PostgreSQL** (lokal atau _cloud_ seperti Neon)

- Akun **Cloudinary** (untuk penyimpanan foto)

- Akun **Brevo** / SMTP (untuk fitur _Lupa Password_)

### 1. Setup Backend (`backend/`)

```bash
cd backend
npm install
cp .env.example .env
# Isi DATABASE_URL, JWT_SECRET, CLOUDINARY_*, SMTP_*, dan CORS_ORIGIN di .env

npx prisma migrate dev
npx prisma db seed
npm run dev
```

### 2. Setup Frontend (`frontend/`)

```bash
cd frontend
npm install
cp .env.example .env.local
# Isi NEXT_PUBLIC_API_URL (misal: http://localhost:4000/api/v1)

npm run dev
```

## Verifikasi & Pengujian (Definition of Done)

Jalankan perintah berikut di masing-masing folder (`backend/` dan `frontend/`) sebelum melakukan _commit_:

```bash
npm run lint
npm run typecheck
npm run test
npm run build
```
