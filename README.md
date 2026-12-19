# Backend Absensi & Penggajian

REST API untuk **absensi karyawan** yang terhubung langsung ke **penggajian (payroll)**. Absen harian, pengajuan cuti/sakit, klaim medical, dan perjalanan dinas diolah otomatis menjadi slip gaji bulanan lengkap dengan potongan BPJS Kesehatan dan PPh 21.

Dibangun dengan **Express.js**, **Drizzle ORM**, **PostgreSQL**, dan **TypeScript**.

> **Catatan:** Proyek ini dibuat untuk pembelajaran. Perhitungan PPh 21 sengaja disederhanakan dan **bukan acuan pajak resmi**.

---

## Daftar Isi

- [Fitur Utama](#fitur-utama)
- [Teknologi](#teknologi)
- [Struktur Proyek](#struktur-proyek)
- [Memulai](#memulai)
- [Konfigurasi Environment](#konfigurasi-environment)
- [Skrip NPM](#skrip-npm)
- [Akun Contoh (Seed)](#akun-contoh-seed)
- [Skema Database](#skema-database)
- [Autentikasi & Hak Akses](#autentikasi--hak-akses)
- [Dokumentasi Endpoint](#dokumentasi-endpoint)
- [Cara Kerja Penggajian](#cara-kerja-penggajian)
- [Cara Kerja Rekap Absensi](#cara-kerja-rekap-absensi)
- [Validasi & Penanganan Error](#validasi--penanganan-error)
- [Pengujian](#pengujian)
- [Contoh Alur Penggunaan](#contoh-alur-penggunaan)
- [Catatan Keamanan](#catatan-keamanan)
- [Rencana Pengembangan](#rencana-pengembangan)
- [Lisensi](#lisensi)

---

## Fitur Utama

**Absensi**
- Check-in dan check-out harian (satu kali per hari, zona waktu **WIB**).
- Status **terlambat** otomatis berdasarkan jam masuk (`WORK_START`), lengkap dengan menit keterlambatan.
- Riwayat absensi pribadi.
- Admin dapat melihat siapa yang sudah/belum absen pada tanggal tertentu, serta rekap bulanan per karyawan.

**Rekap bulanan otomatis**
- Menghitung hari kerja (Senin-Jumat dikurangi hari libur), lalu **hadir, sakit, cuti, dan alpha** dari data absen harian dan pengajuan izin yang disetujui.

**Pengajuan & persetujuan**
- Cuti/sakit, klaim medical (reimburse), dan perjalanan dinas diajukan karyawan, lalu **disetujui atau ditolak admin**.
- Pengajuan yang sudah diproses tidak bisa diubah lagi.

**Penggajian**
- Gaji pokok, potongan alpha, tunjangan perjalanan dinas, reimburse medical (dengan plafon), BPJS Kesehatan, dan PPh 21 dihitung otomatis.
- Status **siap transfer** per karyawan (berdasarkan ada tidaknya rekening bank).
- Generate ulang periode yang sama aman (data diperbarui, tidak dobel).

**Manajemen data**
- CRUD karyawan, departemen, atasan (`managerId`), rekening bank, profil pajak (PTKP dan NPWP), dan hari libur.

**Kualitas**
- Validasi semua input dengan **Zod**.
- Penanganan error global dengan pesan yang jelas.
- Skrip pengecekan otomatis (`npm run check`) dan **Postman Collection** dengan tes bawaan.

---

## Teknologi

| Kebutuhan | Teknologi |
|---|---|
| Runtime | Node.js |
| Framework | Express.js |
| Bahasa | TypeScript |
| ORM | Drizzle ORM + Drizzle Kit |
| Database | PostgreSQL |
| Autentikasi | JSON Web Token (`jsonwebtoken`) |
| Hash password | `bcryptjs` |
| Validasi | Zod |
| Dev runner | `tsx` |

---

## Struktur Proyek

```
backend-absensi/
├── src/
│   ├── db/
│   │   ├── index.ts            # koneksi database (Drizzle + pg)
│   │   ├── schema.ts           # definisi seluruh tabel
│   │   ├── seed.ts             # script pengisi data awal
│   │   └── seed-data.ts        # data contoh (karyawan, absensi, klaim, dll.)
│   ├── middleware/
│   │   ├── auth.ts             # verifikasi JWT + adminOnly
│   │   └── validate.ts         # validasi body dengan Zod
│   ├── routes/
│   │   ├── auth.ts             # register & login
│   │   ├── attendance.ts       # absen harian + fitur admin
│   │   ├── payroll.ts          # generate & lihat gaji
│   │   ├── employees.ts        # manajemen karyawan (admin)
│   │   ├── departments.ts      # departemen
│   │   ├── profile.ts          # profil & rekening sendiri
│   │   ├── leaves.ts           # cuti & sakit
│   │   ├── claims.ts           # klaim medical
│   │   ├── trips.ts            # perjalanan dinas
│   │   └── holidays.ts         # hari libur
│   ├── services/
│   │   ├── payroll.ts          # mesin hitung gaji
│   │   └── attendanceSummary.ts# rekap absensi bulanan
│   ├── config.ts               # jam masuk kerja
│   ├── policy.ts               # plafon medical, PTKP, tarif pajak
│   ├── schemas.ts              # skema validasi Zod
│   ├── utils.ts                # helper (tanggal WIB, parsing id)
│   ├── check.ts                # skrip pengecekan otomatis
│   └── index.ts                # entry point Express
├── drizzle/                    # file migrasi SQL (dibuat otomatis)
├── drizzle.config.ts
├── tsconfig.json
├── package.json
└── .env                        # tidak ikut Git
```

---

## Memulai

### Prasyarat

- [Node.js](https://nodejs.org/) 18 atau lebih baru
- [PostgreSQL](https://www.postgresql.org/) yang sedang berjalan
- (Opsional) [Postman](https://www.postman.com/) untuk pengujian

### 1. Clone dan install

```bash
git clone https://github.com/USERNAME/backend-absensi.git
cd backend-absensi
npm install
```

### 2. Buat database

```sql
CREATE DATABASE absensi;
```

### 3. Atur environment

Salin contoh konfigurasi, lalu sesuaikan (lihat [Konfigurasi Environment](#konfigurasi-environment)):

```bash
cp .env.example .env
```

### 4. Jalankan migrasi dan seed

```bash
npm run db:generate
npm run db:migrate
npm run db:seed
```

### 5. Jalankan server

```bash
npm run dev
```

Server berjalan di `http://localhost:3000`. Jika berhasil, terminal menampilkan:

```
Server jalan di port 3000
```

---

## Konfigurasi Environment

Buat file `.env` di root proyek:

```env
DATABASE_URL=postgres://postgres:PASSWORD_ANDA@localhost:5432/absensi
JWT_SECRET=isi_dengan_string_acak_yang_panjang
PORT=3000
```

| Variabel | Keterangan |
|---|---|
| `DATABASE_URL` | Connection string PostgreSQL |
| `JWT_SECRET` | Kunci penandatangan token. Gunakan string acak dan panjang |
| `PORT` | Port server (default `3000`) |

Membuat `JWT_SECRET` acak:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

**Pengaturan kerja** ada di `src/config.ts`:

```ts
export const WORK_START = "08:00"; // lewat dari jam ini dianggap terlambat (WIB)
```

**Kebijakan medical dan pajak** ada di `src/policy.ts` (plafon klaim, BPJS, PTKP, tarif progresif).

---

## Skrip NPM

| Perintah | Fungsi |
|---|---|
| `npm run dev` | Menjalankan server dengan auto-reload (`tsx watch`) |
| `npm run db:generate` | Membuat file migrasi SQL dari `schema.ts` |
| `npm run db:migrate` | Menerapkan migrasi ke database |
| `npm run db:studio` | Membuka Drizzle Studio (UI database) |
| `npm run db:seed` | Mengisi data contoh |
| `npm run check` | Menjalankan pengecekan otomatis ke semua endpoint |

---

## Akun Contoh (Seed)

Semua akun memakai password **`password123`**.

| Email | Role | Keterangan |
|---|---|---|
| `admin@mail.com` | admin | Admin HR |
| `tom.hanks@mail.com` | employee | Sales, tanpa potongan alpha |
| `winona.ryder@mail.com` | employee | Engineering |
| `revalina@mail.com` | employee | Marketing, alpha 2 hari |
| `pretty@mail.com` | employee | Operations, tanpa NPWP dan tanpa rekening |

Data seed mencakup rekap absensi, perjalanan dinas, klaim medical, dan profil pajak untuk periode **2026-11**.

> Jalankan seed **sekali saja** pada database kosong. Menjalankannya dua kali menyebabkan error duplikat, kecuali tabel dikosongkan lebih dulu.

---

## Skema Database

```mermaid
erDiagram
    departments ||--o{ users : "memiliki"
    users ||--o{ users : "atasan dari"
    users ||--o| bank_accounts : "punya"
    users ||--o| tax_profiles : "punya"
    users ||--o{ attendances : "absen harian"
    users ||--o{ attendance_summaries : "rekap bulanan"
    users ||--o{ leave_requests : "mengajukan"
    users ||--o{ medical_claims : "mengajukan"
    users ||--o{ business_trips : "mengajukan"
    users ||--o{ payrolls : "menerima"
```

| Tabel | Isi |
|---|---|
| `users` | Akun login sekaligus data karyawan (role, departemen, atasan, gaji pokok) |
| `departments` | Daftar departemen |
| `bank_accounts` | Rekening bank karyawan (satu per karyawan) |
| `tax_profiles` | Status PTKP dan kepemilikan NPWP |
| `attendances` | Absen harian (check-in, check-out, status, menit terlambat) |
| `attendance_summaries` | Rekap bulanan: hari kerja, hadir, sakit, cuti, alpha |
| `leave_requests` | Pengajuan sakit/cuti beserta status |
| `medical_claims` | Klaim reimburse medical beserta status |
| `business_trips` | Perjalanan dinas beserta status |
| `holidays` | Hari libur (dikecualikan dari hari kerja) |
| `payrolls` | Hasil perhitungan gaji per karyawan per periode |

---

## Autentikasi & Hak Akses

API memakai **JWT Bearer Token**. Token didapat dari `POST /api/auth/login` dan berlaku **1 hari**. Kirim di setiap request yang membutuhkan login:

```
Authorization: Bearer <token>
```

Token membawa `id` dan `role`. Jika role akun diubah, **login ulang** untuk mendapat token baru.

| Role | Kemampuan |
|---|---|
| `employee` | Absen, mengajukan cuti/klaim/perjalanan, melihat data dan slip gaji sendiri, mengisi rekening sendiri |
| `admin` | Semua akses karyawan, ditambah menyetujui pengajuan, mengelola karyawan/departemen/libur, rekap absensi, dan generate gaji |

Endpoint pendaftaran publik (`/register`) selalu membuat akun dengan role `employee`. Akun admin dibuat lewat seed atau oleh admin melalui `POST /api/employees`.

---

## Dokumentasi Endpoint

Base URL: `http://localhost:3000`

Kolom **Akses**: `Publik` (tanpa token), `Login` (semua user terautentikasi), `Admin`.

### Autentikasi

| Method | Endpoint | Fungsi | Akses |
|---|---|---|---|
| POST | `/api/auth/register` | Daftar akun baru | Publik |
| POST | `/api/auth/login` | Login dan dapatkan token | Publik |

### Absensi harian

| Method | Endpoint | Fungsi | Akses |
|---|---|---|---|
| POST | `/api/attendance/check-in` | Absen masuk (sekali per hari) | Login |
| POST | `/api/attendance/check-out` | Absen pulang | Login |
| GET | `/api/attendance/me` | Riwayat absensi sendiri | Login |

### Absensi (admin)

| Method | Endpoint | Fungsi | Akses |
|---|---|---|---|
| GET | `/api/attendance?date=YYYY-MM-DD` | Siapa sudah dan belum absen (default hari ini) | Admin |
| GET | `/api/attendance/recap?period=YYYY-MM` | Rekap hadir, terlambat, menit terlambat per karyawan | Admin |
| POST | `/api/attendance/summary/generate` | Hitung rekap bulanan (hadir/sakit/cuti/alpha) | Admin |
| GET | `/api/attendance/summary?period=YYYY-MM` | Lihat hasil rekap bulanan | Admin |

### Cuti dan sakit

| Method | Endpoint | Fungsi | Akses |
|---|---|---|---|
| POST | `/api/leaves` | Ajukan sakit atau cuti | Login |
| GET | `/api/leaves/me` | Pengajuan sendiri | Login |
| GET | `/api/leaves?status=PENDING` | Semua pengajuan | Admin |
| PATCH | `/api/leaves/:id/status` | Setujui atau tolak | Admin |

### Klaim medical

| Method | Endpoint | Fungsi | Akses |
|---|---|---|---|
| POST | `/api/claims` | Ajukan klaim | Login |
| GET | `/api/claims/me` | Klaim sendiri (dengan nominal `dibayar`) | Login |
| GET | `/api/claims?status=PENDING` | Semua klaim | Admin |
| PATCH | `/api/claims/:claimId/status` | Approve atau reject | Admin |

### Perjalanan dinas

| Method | Endpoint | Fungsi | Akses |
|---|---|---|---|
| POST | `/api/trips` | Ajukan perjalanan | Login |
| GET | `/api/trips/me` | Perjalanan sendiri | Login |
| GET | `/api/trips?status=PLANNED` | Semua perjalanan | Admin |
| PATCH | `/api/trips/:tripId/status` | Tandai `COMPLETED` atau `CANCELLED` | Admin |

### Penggajian

| Method | Endpoint | Fungsi | Akses |
|---|---|---|---|
| PATCH | `/api/payroll/salary/:userId` | Ubah gaji pokok | Admin |
| POST | `/api/payroll/generate` | Hitung gaji semua karyawan untuk satu periode | Admin |
| GET | `/api/payroll?period=YYYY-MM` | Daftar gaji + departemen, rekening, `siapTransfer` | Admin |
| GET | `/api/payroll/me` | Slip gaji sendiri | Login |

### Karyawan, profil, departemen, libur

| Method | Endpoint | Fungsi | Akses |
|---|---|---|---|
| GET | `/api/employees` | Daftar karyawan (departemen, atasan, rekening, pajak) | Admin |
| POST | `/api/employees` | Tambah karyawan | Admin |
| PATCH | `/api/employees/:id` | Ubah data, departemen, atasan, gaji | Admin |
| PUT | `/api/employees/:id/bank` | Atur rekening bank | Admin |
| PUT | `/api/employees/:id/tax` | Atur PTKP dan NPWP | Admin |
| GET | `/api/profile` | Profil sendiri | Login |
| PUT | `/api/profile/bank` | Isi atau ubah rekening sendiri | Login |
| GET | `/api/departments` | Daftar departemen | Login |
| POST | `/api/departments` | Tambah departemen | Admin |
| GET | `/api/holidays` | Daftar hari libur | Login |
| POST | `/api/holidays` | Tambah hari libur | Admin |
| DELETE | `/api/holidays/:date` | Hapus hari libur | Admin |

### Contoh request dan respons

**Login**

```http
POST /api/auth/login
Content-Type: application/json

{ "email": "admin@mail.com", "password": "password123" }
```

```json
{ "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..." }
```

**Generate gaji**

```http
POST /api/payroll/generate
Authorization: Bearer <token-admin>
Content-Type: application/json

{ "period": "2026-11" }
```

```json
{
  "period": "2026-11",
  "generated": 4,
  "skipped": [],
  "payrolls": [ { "employeeId": 1, "netSalary": 27448750 } ]
}
```

Opsi `"refreshAttendance": true` menghitung ulang rekap absensi dari absen harian sebelum gaji dihitung. **Jangan dipakai untuk `2026-11`**, karena rekap November berasal dari seed dan akan tertimpa.

**Ajukan cuti**

```http
POST /api/leaves
Authorization: Bearer <token-karyawan>
Content-Type: application/json

{
  "type": "CUTI",
  "startDate": "2026-12-14",
  "endDate": "2026-12-15",
  "reason": "Keperluan keluarga"
}
```

**Ajukan klaim medical**

```json
{ "claimDate": "2026-12-10", "type": "KACAMATA", "amount": 1800000 }
```

Jenis klaim: `RAWAT_JALAN`, `RAWAT_INAP`, `KACAMATA`.

---

## Cara Kerja Penggajian

```
Gaji bersih = Gaji pokok
            - Potongan alpha
            + Tunjangan perjalanan dinas
            + Reimburse medical
            - BPJS Kesehatan
            - PPh 21
```

| Komponen | Aturan |
|---|---|
| **Potongan alpha** | `gaji pokok ÷ hari kerja × jumlah alpha`. Sakit dan cuti tidak memotong gaji |
| **Perjalanan dinas** | Hanya status `COMPLETED` yang masuk periode (berdasarkan `startDate`). Nilai = `jumlah hari × uang harian + transport + akomodasi` |
| **Reimburse medical** | Hanya status `APPROVED`. Nominal dicap plafon per klaim |
| **BPJS Kesehatan** | `1% × min(gaji pokok, Rp12.000.000)` |
| **PPh 21** | Lihat di bawah |

**Plafon klaim medical (per klaim)**

| Jenis | Plafon |
|---|---|
| Rawat jalan | Rp1.500.000 |
| Rawat inap | Rp10.000.000 |
| Kacamata | Rp1.000.000 |

**PPh 21 (disederhanakan)**

1. Penghasilan setahun = `(gaji pokok - potongan alpha) × 12`
2. Dikurangi biaya jabatan (5%, maksimal Rp6.000.000 per tahun)
3. Dikurangi PTKP sesuai status
4. Hasilnya (PKP) dikenai tarif progresif, lalu dibagi 12
5. **Tanpa NPWP: pajak dikali 1,2** (tambahan 20%)

| PTKP | Nilai per tahun |
|---|---|
| TK/0 | Rp54.000.000 |
| K/0 | Rp58.500.000 |
| K/1 | Rp63.000.000 |
| K/2 | Rp67.500.000 |
| K/3 | Rp72.000.000 |

| Lapisan PKP | Tarif |
|---|---|
| s.d. Rp60 juta | 5% |
| Rp60-250 juta | 15% |
| Rp250-500 juta | 25% |
| Rp500 juta-5 miliar | 30% |
| di atas Rp5 miliar | 35% |

### Contoh perhitungan: Tom Hanks (periode 2026-11)

| Komponen | Nilai |
|---|---|
| Gaji pokok | Rp21.000.000 |
| Potongan alpha | Rp0 |
| Perjalanan dinas BT-001 (3 hari × 750rb + 1,8jt + 2,4jt) | +Rp6.450.000 |
| Medical (850rb + kacamata dicap 1jt) | +Rp1.850.000 |
| BPJS Kesehatan (1% × 12jt) | -Rp120.000 |
| PPh 21 (PKP Rp178,5jt) | -Rp1.731.250 |
| **Gaji bersih** | **Rp27.448.750** |

### Asumsi yang dipakai

- Dasar pajak adalah gaji pokok setelah potongan alpha. Uang dinas dan reimburse tidak dikenai pajak, dan BPJS tidak mengurangi dasar pajak.
- Karyawan tanpa profil pajak dianggap `TK/0` tanpa NPWP.
- Karyawan tanpa rekap absensi pada periode itu dilewati (`skipped`) saat generate.

---

## Cara Kerja Rekap Absensi

Endpoint `POST /api/attendance/summary/generate` menghitung rekap bulanan dengan aturan:

| Komponen | Aturan |
|---|---|
| **Hari kerja** | Senin-Jumat, dikurangi tanggal di tabel `holidays` |
| **Hadir** | Hari kerja yang punya check-in (terlambat tetap dihitung hadir) |
| **Sakit / Cuti** | Hari kerja dalam pengajuan berstatus `APPROVED` dan tidak ada check-in |
| **Alpha** | Hari kerja yang **sudah lewat** tanpa check-in dan tanpa izin |

> **Penting:** isi tabel hari libur (`POST /api/holidays`) sebelum membuat rekap. Hari libur yang belum tercatat dianggap hari kerja, sehingga karyawan bisa terhitung alpha.
>
> Untuk bulan yang masih berjalan, alpha hanya dihitung sampai hari ini, jadi hasil payroll baru bersifat sementara. Generate payroll final setelah bulan berakhir.

---

## Validasi & Penanganan Error

Semua body request divalidasi dengan Zod. Contoh respons gagal validasi (`400`):

```json
{
  "message": "Validasi gagal",
  "errors": [
    { "field": "email", "message": "Invalid email" },
    { "field": "password", "message": "String must contain at least 6 character(s)" }
  ]
}
```

| Kode | Arti |
|---|---|
| `200` / `201` | Berhasil / berhasil dibuat |
| `400` | Validasi gagal, atau referensi tidak ditemukan (misalnya `departmentId`) |
| `401` | Token tidak ada atau tidak valid |
| `403` | Bukan admin |
| `404` | Data atau endpoint tidak ditemukan, atau pengajuan sudah diproses |
| `409` | Data duplikat (misalnya email sudah terdaftar) |
| `500` | Kesalahan server (detail tercetak di terminal) |

---

## Pengujian

### Skrip pengecekan otomatis

Dengan server berjalan di terminal lain:

```bash
npm run check
```


## Contoh Alur Penggunaan

1. **Admin** menambahkan hari libur: `POST /api/holidays`.
2. **Karyawan** absen setiap hari: `POST /api/attendance/check-in` dan `check-out`.
3. **Karyawan** mengajukan cuti, klaim medical, atau perjalanan dinas.
4. **Admin** meninjau (`GET ...?status=PENDING`) lalu menyetujui atau menolak. Perjalanan ditandai `COMPLETED` setelah selesai.
5. **Admin** membuat rekap bulanan: `POST /api/attendance/summary/generate`.
6. **Admin** menghitung gaji: `POST /api/payroll/generate`.
7. **Admin** memeriksa daftar gaji dan status `siapTransfer`: `GET /api/payroll?period=...`.
8. **Karyawan** melihat slip sendiri: `GET /api/payroll/me`.

Untuk karyawan baru, jangan lupa mengisi **rekening** (`PUT /api/employees/:id/bank`) dan **profil pajak** (`PUT /api/employees/:id/tax`). Tanpa profil pajak, karyawan dianggap tanpa NPWP sehingga pajaknya lebih tinggi.

---

## Catatan Keamanan

- Jangan commit file `.env`. Pastikan masuk `.gitignore`.
- Ganti `JWT_SECRET` dengan nilai acak yang panjang, dan jangan dibagikan.
- Segera ganti password akun seed (`password123`) sebelum dipakai di luar lokal.
- Seed dan skrip pengecekan hanya untuk lingkungan pengembangan.
- Untuk production, pertimbangkan menambahkan rate limiting, CORS, dan header keamanan (`helmet`).

---

## Rencana Pengembangan

- [ ] Export slip gaji ke PDF
- [ ] Dokumentasi API dengan Swagger/OpenAPI
- [ ] Validasi lokasi absen (radius kantor)
- [ ] Notifikasi ke atasan untuk pengajuan baru
- [ ] Pengajuan oleh atasan langsung (approval berjenjang lewat `managerId`)
- [ ] Rate limiting dan refresh token
- [ ] Deploy (Docker, Railway, atau VPS)

---

## Lisensi

Dirilis di bawah lisensi [MIT](LICENSE). Silakan sesuaikan dengan kebutuhan Anda.
