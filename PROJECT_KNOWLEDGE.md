# Project Knowledge & Checkpoint — `cms-realtime-frontend`

Dokumen ini merangkum arsitektur, konvensi data, alur realtime, serta checkpoint progres pada project **CMS Realtime Display** (Masjid Al Ukhuwah).

---

## 1. Ringkasan & Tech Stack

- **Framework**: Next.js `16.1.6` (App Router, Turbopack), React `19.2.3`, TypeScript `5`
- **Styling**: Tailwind CSS `v4` + `@tailwindcss/typography`
- **Rich Text**: TipTap (`@tiptap/react`, `@tiptap/starter-kit`, link, underline) + `dompurify` (`app/lib/sanitize*.ts`)
- **Realtime**: `socket.io-client` (`^4.8.3`)
- **Date/Time**: `luxon` (zona waktu `Asia/Jakarta`, locale `id`)
- **Environment Variables**:
  - `NEXT_PUBLIC_API_BASE` — Base URL backend REST API (`/posts`, `/settings`, `/upload/images`, `/upload/video`, `/settings/upload-background`)
  - `NEXT_PUBLIC_SOCKET_URL` — URL server Socket.IO
  - `ADMIN_AUTH_SECRET` — Secret verifikasi token cookie `admin_session` di `middleware.ts`
- **Command Verifikasi**:
  - `npm run dev` — Jalankan dev server
  - `npx tsc --noEmit` — Type-check TypeScript
  - `npm run build` — Production build + TypeScript check
  - `npm run lint` — ESLint

---

## 2. Peta Route & Struktur File Utama

- `/` (`app/page.tsx`): Halaman pemilih tampilan (`/landing` atau `/smartboard`).
- `/landing` (`app/landing/page.tsx`): Tampilan utama display/TV masjid:
  - `TopBar` (tanggal Masehi, tanggal Hijriah, logo, jam realtime)
  - Slider informasi (`Post`, `Schedule`, `Media`, `Donation`)
  - Kartu `Waktu Sholat` dari `app/api/prayer-times/route.ts` (fetch Aladhan API method 20 + fallback manual)
  - `RunningText` marquee di bagian bawah
  - Mode **Fullscreen 1 halaman penuh** saat slide aktif mengaktifkan fullscreen
- `/smartboard` (`app/smartboard/page.tsx`): Tampilan grid CMS board versi existing + `PopupOverlay` (`app/components/PopupOverlay.tsx`).
- `/admin/login` & `middleware.ts`: Proteksi `/admin/:path*` menggunakan cookie `admin_session` (`app/lib/admin-session.ts`, `/api/admin/login`, `/api/admin/logout`).
- `/admin/posts` (`app/admin/(app)/posts/page.tsx`):
  - Form Create Post, panel **Post Fullscreen Aktif** (chip list), List Post (reorder `up`/`down`, preview chips, edit/delete), dan Drawer **Edit Post** (5 tab: `Post`, `Schedule`, `Media`, `Donation`, `Layout`).
  - Sub-komponen (`app/admin/(app)/posts/_components/`):
    - `PostBlocksEditor.tsx` — 1..10 blok `title_n` & `description_n`
    - `ScheduleEditor.tsx` — `ScheduleMetaEditor` & tabel baris jadwal
    - `PostMediaEditor.tsx` — pilih `media_type` & upload gambar/video
    - `DonationBlock.tsx` — blok Infak, Wakaf, Zakat + progress target
    - `PostLayoutEditor.tsx` — `display_order`, `layout_full_span`, dan **Slide Duration per post**
    - `SlideFullscreenEditor.tsx` — konfigurasi **Fullscreen per jenis slide** (`post`, `schedule`, `media`, `donation`)
  - Helpers (`app/admin/(app)/posts/_lib/`):
    - `helpers.ts` — `cleanStr`, `makeEmptyFields`, `getOrderValue`, `computeMaxFilledBlock`, `getPostSlideDurationConfig`, `getFullscreenFieldKeys`, `getSlideFullscreenConfig`, `SLIDE_KINDS`
    - `postsApi.ts` — CRUD `/posts` & upload media
    - `schedule.ts` — parse/serialize `schedule_json`
    - `socket.ts` — hook `useSocket` (`transports: ["websocket"]`)
- `/admin/settings` (`app/admin/(app)/settings/page.tsx` & `_components/SettingsEditor.tsx`):
  - Mengelola global settings (`app/lib/settingsApi.ts`): `ticker_text`, `slide_duration_ms`, `media_interval_ms`, `landing_background_url`.
- Komponen Media Bersama:


---

## 3. Model Data & Konvensi `post.fields` (`Record<string, string>`)

Seluruh atribut dinamis tiap `PostItem` disimpan sebagai string key-value pada `post.fields` sehingga penambahan opsi UI tidak memerlukan migrasi skema backend:

- **Post / Text Blocks**:
  - `title_1` .. `title_10`
  - `description_1` .. `description_10` (HTML; disanitasi via `sanitizeHtml`)
- **Schedule**:
  - `schedule_section_title`, `schedule_section_caption`
  - `schedule_json` — JSON array `ScheduleRow[]` (`{ dayName, hijriahDay, dateM, imamName }`)
- **Media** (properti top-level `PostItem`):
  - `media_type`: `"images" | "video" | "popup_images" | "popup_video" | null`
  - `media_urls`, `media_paths`
- **Donation**:
  - Prefix `infak`, `wakaf`, `zakat`:
    - `${prefix}_title`, `${prefix}_amount`, `${prefix}_target_enabled` (`"true"|"false"`), `${prefix}_target_amount`
- **Layout & Slide Duration per Post**:
  - `display_order` (angka; semakin kecil semakin atas)
  - `layout_full_span` (`"true"|"false"`, untuk grid `/smartboard`)
  - `slide_duration_mode`: `"global"` (default) | `"custom"`
  - `slide_duration_ms`: angka string (min `"500"`, dipakai jika `slide_duration_mode === "custom"`)
- **Fullscreen per Jenis Slide** (`type` ∈ `"post" | "schedule" | "media" | "donation"`):
  - `fullscreen_${type}_enabled`: `"true" | "false"`
  - `fullscreen_${type}_duration_mode`: `"duration" | "always"`
  - `fullscreen_${type}_duration_ms`: angka string (min `"500"`, default `"10000"`, dipakai jika mode `"duration"`)
- **Legacy Popup (khusus `/smartboard` via `PopupOverlay`)**:
  - `popup_enabled`, `popup_trigger_ts`, `popup_cycle_enabled`, `popup_cycle_show_ms`, `popup_cycle_hide_ms`, `popup_slider_interval_ms`

---

## 4. Arsitektur Realtime & Logika Rotasi Slide (`/landing`)

- **Socket.IO Events** yang didengarkan di `/landing` & `/admin/posts`:
  - `post:upsert` — insert/update `PostItem` di state lokal
  - `post:delete` — hapus `PostItem` by `id`
  - `settings:update` — update global `ticker_text`, `slide_duration_ms`, `media_interval_ms`, `landing_background_url`
- **Pembentukan & Rotasi Slide (`app/landing/page.tsx`)**:
  1. `sortedPosts` diurutkan berdasarkan `display_order` (ascending), tie-breaker `updated_at` terbaru.
  2. Setiap post menghasilkan hingga 4 slide sesuai konten (`getPostSlideTypes`): `post`, `schedule`, `media`, `donation`.
  3. **Prioritas Mode `"always"` (*Tampil terus*)**:
     - Jika terdapat **>= 1 slide** dengan `fullscreen_${type}_enabled === "true"` dan `fullscreen_${type}_duration_mode === "always"`, maka `effectiveSlides` hanya berisi slide-slide `"always"` tersebut:
       - **Tepat 1 slide `"always"`**: tampil fullscreen permanen (timer rotasi tidak memindahkan slide).
       - **Lebih dari 1 slide `"always"`**: bergantian di antara slide-slide fullscreen `"always"` tersebut menggunakan **Slide Duration** masing-masing post (custom atau global `slideDurationMs`).
     - Jika **tidak ada** slide `"always"`, `effectiveSlides` berisi seluruh `slides` sesuai urutan biasa:
       - Slide normal tampil di layout standar `/landing` selama `slideDurationMs` (custom post atau global).
       - Slide fullscreen mode `"duration"` tampil **1 halaman penuh** (tanpa `TopBar`, `Waktu Sholat`, `RunningText`) selama `fullscreen_${type}_duration_ms`, lalu lanjut ke slide berikutnya.
  4. Timer menggunakan `setTimeout` dinamis berdasarkan `activeSlideDisplayMs` agar durasi tiap slide dapat berbeda-beda dan langsung ter-update saat data berubah via socket.

---

## 5. Konvensi UI & Catatan Pengembangan

- **Collision-free Form Names**: Form **Create Post** dan Drawer **Edit Post** sama-sama bisa berada di DOM secara bersamaan pada `app/admin/(app)/posts/page.tsx`. Gunakan prop `idPrefix` (`"create"` vs `"edit"`) pada radio group (`PostLayoutEditor`, `SlideFullscreenEditor`) agar tidak saling bentrok.
- **UX Input Angka Durasi**: Jangan melakukan clamp nilai (`Math.max(500, ...)`) di event `onChange` agar user bisa menghapus/mengetik angka dengan bebas. Lakukan clamp pada `onBlur` dan saat submit via `normalizeTimingFields()` di `app/admin/(app)/posts/page.tsx`.

---

## 6. Checkpoint / Progress Log

### Checkpoint 2026-11-19 — Slide Duration per Post, Fullscreen per Jenis Slide & Chip Fullscreen Aktif
- **Perubahan Utama**:
  1. Menambahkan opsi **Slide Duration per Post** (`Ikuti Global` vs `Custom (ms)`) pada `PostLayoutEditor` dan `posts/page.tsx`, tersinkron dengan global `slide_duration_ms` dari `/settings?id=app` & socket `settings:update`.
  2. Membuat `SlideFullscreenEditor` dan memasangnya pada masing-masing tab (`Post`, `Schedule`, `Media`, `Donation`) di **Edit Post** dan **Create New Post**, lengkap dengan pilihan durasi (`Durasi tertentu (ms)` atau `Tampil terus`).
  3. Menambahkan panel **Post Fullscreen Aktif** (chip list yang bisa diklik langsung menuju tab Edit Post terkait) serta chip durasi custom & fullscreen aktif pada setiap item di **List Posts**.
  4. Memperbarui `ImageSlider`, `VideoSlider`, dan `app/landing/page.tsx` untuk mendukung render **Fullscreen 1 halaman penuh** serta rotasi dinamis multi-post (termasuk aturan multi-slide `"Tampil terus"`).
- **File Terkait**:
  - `app/admin/(app)/posts/_lib/helpers.ts`
  - `app/admin/(app)/posts/_components/PostLayoutEditor.tsx`
  - `app/admin/(app)/posts/_components/SlideFullscreenEditor.tsx` (baru)
  - `app/admin/(app)/posts/page.tsx`
  - `app/components/ImageSlider.tsx`
  - `app/components/VideoSlider.tsx`
  - `app/landing/page.tsx`
- **Status Verifikasi**: `npx tsc --noEmit` dan `npm run build` (`next build`) **lulus tanpa error**.

  - `app/components/ImageSlider.tsx` & `app/components/VideoSlider.tsx` (mendukung prop opsional `fullscreen?: boolean` untuk tampilan `object-contain` full viewport).
