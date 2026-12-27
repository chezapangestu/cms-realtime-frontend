"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import {
  getRecordById,
  formatIDR,
  formatTanggal,
  type DonasiRecord,
} from "@/app/lib/donasi";

export default function DonasiDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const [record, setRecord] = useState<DonasiRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    async function load() {
      try {
        const data = await getRecordById(params.id);
        if (!mounted) return;
        if (data) {
          setRecord(data);
        } else {
          setError("Data donasi tidak ditemukan.");
        }
      } catch {
        if (!mounted) return;
        setError("Gagal memuat data donasi.");
      } finally {
        if (mounted) setLoading(false);
      }
    }
    load();
    return () => {
      mounted = false;
    };
  }, [params.id]);

  if (loading) {
    return (
      <main className="min-h-screen bg-[#0047AB] text-white p-6 flex items-center justify-center">
        <div className="text-center">
          <div className="text-2xl font-bold mb-2">Memuat kupon...</div>
          <div className="text-sm text-white/80">Mohon tunggu sebentar.</div>
        </div>
      </main>
    );
  }

  if (error || !record) {
    return (
      <main className="min-h-screen bg-[#0047AB] text-white p-6 flex items-center justify-center">
        <div className="text-center">
          <div className="text-xl font-bold text-red-400 mb-2">
            {error || "Data donasi tidak ditemukan."}
          </div>
          <button
            onClick={() => router.push("/donasi")}
            className="mt-4 rounded-xl border border-white/30 bg-white/10 px-6 py-3 text-sm font-semibold text-white hover:bg-white/20 transition"
          >
            Kembali ke Halaman Donasi
          </button>
        </div>
      </main>
    );
  }

  const isVerified = record.status === "VERIFIED";
  const total = record.total;
  const serials = record.serials.join(" · ");

  const cetakPDF = () => {
    const win = window.open("", "_blank", "width=800,height=1000");
    if (!win) return;
    win.document.write(`
      <html><head><title>Kartu Kupon Digital ${record.serials[0]}</title>
      <style>
        body{font-family:sans-serif;color:#111;padding:40px;background:#f3f4f6}
        .card{max-width:700px;margin:0 auto;border:2px solid #0047ab;border-radius:24px;padding:32px;background:#fff}
        .head{text-align:center;border-bottom:4px solid #0047ab;padding-bottom:20px;margin-bottom:24px}
        .head h1{margin:0;color:#0047ab;font-size:26px}
        .head p{margin:4px 0 0;color:#666}
        .meta{display:flex;justify-content:space-between;gap:16px;margin-bottom:24px}
        .meta div{flex:1;border:1px solid #e5e7;border-radius:12px;padding:14px;background:#fafafa}
        .meta .lbl{font-size:12px;color:#666;text-transform:uppercase;letter-spacing:1px;margin-bottom:6px}
        .meta .val{font-size:16px;font-weight:700;color:#111}
        .serial{margin:24px 0;border:1px dashed #0047ab;border-radius:16px;padding:16px;background:#eff6ff}
        .serial .lbl{font-size:12px;color:#0047ab;text-transform:uppercase}
        .seri{font-size:20px;font-weight:800;letter-spacing:2px;color:#0047ab;margin-top:4px}
        .thanks{margin-top:28px;font-style:italic;color:#444;text-align:center;line-height:1.7}
        .foot{margin-top:30px;font-size:12px;color:#888;text-align:center;border-top:1px solid #e5e7;padding-top:14px}
        @media print{body{background:#fff;padding:0}.card{border:none;box-shadow:none}}
        .noprint{display:none}
      </style></head>
      <body>
        <div class="card">
          <div class="head">
            <h1>Kartu Kupon Digital Ramadhan</h1>
            <p>Masjid Al Ukhuwah PBCVR &bull; ${formatTanggal(record.tanggal)}</p>
          </div>
          <div class="meta">
            <div><div class="lbl">Nama</div><div class="val">${record.nama}</div></div>
            <div><div class="lbl">Blok Rumah</div><div class="val">${record.blok}</div></div>
            <div><div class="lbl">No. Telp</div><div class="val">${record.telp}</div></div>
          </div>
          <div class="serial">
            <div class="lbl">Nomor Seri Kupon</div>
            <div class="seri">${serials}</div>
          </div>
          <div class="meta">
            <div><div class="lbl">Jumlah Kupon</div><div class="val">${record.jumlah}</div></div>
            <div><div class="lbl">Total Donasi</div><div class="val">${formatIDR(record.total)}</div></div>
            <div><div class="lbl">Status</div><div class="val" style="color:#16a34a">TERVERIFIKASI</div></div>
          </div>
          <div class="thanks">
            &quot;BARAKALLAHU FIIKUM. Semoga donasi kupon Ramadhan ini diterima Allāh subḥānahū wa ta‘ālā dan menjadi amalan jariyah bagi Anda dan keluarga. Aamiin.&quot;
          </div>
          <div class="foot">Kartu ini bukti donasi kupon digital. Simpan/tampilkan saat datang ke masjid.</div>
        </div>
        <button class="noprint" onclick="window.print();window.close()" style="padding:10px 18px;border:none;background:#0047ab;color:#fff;border-radius:8px;cursor:pointer">Cetak ke PDF</button>
        <script>window.onload=()=>{window.print();}</script>
      </body></html>
    `);
    win.document.close();
  };

  const statusBadge = (status: string) => {
    const cfg: Record<string, { color: string; text: string; bg: string }> = {
      PENDING: { color: "#b45309", text: "Menunggu Verifikasi", bg: "#fff7ed" },
      VERIFIED: { color: "#16a34a", text: "TERVERIFIKASI", bg: "#f0fdf4" },
      REJECTED: { color: "#b91c1c", text: "Ditolak", bg: "#fef2f2" },
    };
    const c = cfg[status] || cfg.PENDING;
    return (
      <span
        className={
          `inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold border` +
          ` border-${c.color.replace("#", "")} text-${c.color.replace("#", "")} bg-${c.bg.replace("#", "")}`
        }
      >
        {status === "VERIFIED" ? "✓ " : ""}
        {c.text}
      </span>
    );
  };

  return (
    <main className="min-h-screen bg-[#0047AB] text-white p-4 sm:p-8">
      <div className="mx-auto max-w-3xl space-y-6">
        <div className="flex items-center justify-between">
          <button
            onClick={() => router.push("/donasi")}
            className="flex items-center gap-2 rounded-xl border border-white/30 bg-white/10 px-4 py-2 text-sm font-medium text-white hover:bg-white/20 transition"
          >
            ← Kembali
          </button>
          <div className="text-xs font-semibold tracking-wider text-cyan-300 uppercase">
            Kupon Digital Ramadhan 1448 H / 2027 M - Masjid Al-Ukhuwah PBCVR
          </div>
        </div>

        <div className="rounded-3xl border border-white/20 bg-white/10 backdrop-blur p-6 sm:p-8 shadow-xl">
          <div className="mb-6">
            <div className="text-2xl sm:text-3xl font-semibold">
              Data Donasi Anda
            </div>
            <div className="mt-1 text-sm text-white/80">
              Tautan unik ini bisa Anda simpan atau bagikan untuk mengecek
              status kapan saja.
            </div>
          </div>

          {/* Info donatur */}
          <div className="grid sm:grid-cols-2 gap-4 mb-6">
            <div className="rounded-xl border border-white/20 bg-white/10 p-4">
              <div className="text-xs text-white/60 uppercase tracking-wider font-semibold mb-1">
                Nama Lengkap
              </div>
              <div className="text-sm font-medium text-white">
                {record.nama}
              </div>
            </div>
            <div className="rounded-xl border border-white/20 bg-white/10 p-4">
              <div className="text-xs text-white/60 uppercase tracking-wider font-semibold mb-1">
                Blok Rumah
              </div>
              <div className="text-sm font-medium text-white">
                {record.blok}
              </div>
            </div>
            <div className="rounded-xl border border-white/20 bg-white/10 p-4">
              <div className="text-xs text-white/60 uppercase tracking-wider font-semibold mb-1">
                No. Telp
              </div>
              <div className="text-sm font-medium text-white">
                {record.telp}
              </div>
            </div>
            <div className="rounded-xl border border-white/20 bg-white/10 p-4">
              <div className="text-xs text-white/60 uppercase tracking-wider font-semibold mb-1">
                Tanggal Donasi
              </div>
              <div className="text-sm font-medium text-white">
                {formatTanggal(record.tanggal)}
              </div>
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-4 mb-6">
            <div className="rounded-xl border border-white/20 bg-white/10 p-4">
              <div className="text-xs text-white/60 uppercase tracking-wider font-semibold mb-1">
                Jumlah Kupon
              </div>
              <div className="text-2xl font-bold text-[#cbf826] tabular-nums">
                {record.jumlah} kupon
              </div>
            </div>
            <div className="rounded-xl border border-white/20 bg-white/10 p-4">
              <div className="text-xs text-white/60 uppercase tracking-wider font-semibold mb-1">
                Total Donasi
              </div>
              <div className="text-2xl font-bold text-white tabular-nums">
                {formatIDR(total)}
              </div>
            </div>
          </div>

          {/* Status */}
          <div className="rounded-xl border border-white/20 bg-white/10 p-4 mb-6">
            <div className="flex items-center justify-between mb-2">
              <div className="text-xs font-semibold text-white/80 uppercase tracking-wider">
                Status Verifikasi
              </div>
              {statusBadge(record.status)}
            </div>
            {record.catatanAdmin && (
              <div className="mt-2 text-xs text-white/80">
                Catatan admin: {record.catatanAdmin}
              </div>
            )}
            {record.buktiUrl && (
              <div className="mt-3 flex items-center gap-3">
                <img
                  src={record.buktiUrl}
                  alt="Bukti Transfer"
                  className="w-24 h-24 rounded-xl object-cover border border-white/30"
                />
                <div className="flex-1">
                  <div className="text-xs text-white/60 uppercase tracking-wider font-semibold mb-1">
                    Bukti Transfer
                  </div>
                  <a
                    href={record.buktiUrl}
                    download={record.buktiName || "bukti-transfer.png"}
                    className="text-xs text-cyan-300 underline underline-offset-4 hover:text-white"
                  >
                    Unduh Bukti Transfer
                  </a>
                </div>
              </div>
            )}
          </div>

          {/* Kartu Kupon Digital (hanya jika VERIFIED) */}
          {isVerified && (
            <div className="relative rounded-2xl border border-[#cbf826]/40 bg-[#cbf826]/10 p-6 sm:p-8 overflow-hidden">
              <div className="absolute inset-0 [mask-image:radial-gradient(circle,white_60%,black_70%)] opacity-20 pointer-events-none"></div>
              <div className="relative z-10 space-y-5">
                <div className="flex items-center justify-between">
                  <div className="text-xs font-semibold tracking-wider text-[#cbf826] uppercase">
                    Kartu Kupon Digital Ramadhan
                  </div>
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#16a34a]/20 px-3 py-1 text-xs font-bold text-[#cbf826] border border-[#16a34a]/40">
                    ✓ TERVERIFIKASI
                  </span>
                </div>
                <div className="border border-[#cbf826]/30 rounded-xl p-4 sm:p-6">
                  <div className="grid sm:grid-cols-2 gap-4">
                    <div>
                      <div className="text-xs text-[#cbf826]/80 uppercase tracking-wider font-semibold mb-1">
                        Nomor Seri Kupon
                      </div>
                      <div className="font-mono text-lg sm:text-xl font-bold text-white tracking-wider">
                        {serials}
                      </div>
                    </div>
                    <div>
                      <div className="text-xs text-[#cbf826]/80 uppercase tracking-wider font-semibold mb-1">
                        Tanggal Donasi
                      </div>
                      <div className="text-lg sm:text-xl font-semibold text-white">
                        {formatTanggal(record.tanggal)}
                      </div>
                    </div>
                    <div className="col-span-2 sm:col-span-1">
                      <div className="text-xs text-[#cbf826]/80 uppercase tracking-wider font-semibold mb-1">
                        Jumlah Kupon
                      </div>
                      <div className="text-lg sm:text-xl font-bold text-[#cbf826] tabular-nums">
                        {record.jumlah} kupon
                      </div>
                    </div>
                    <div className="col-span-2 sm:col-span-1">
                      <div className="text-xs text-[#cbf826]/80 uppercase tracking-wider font-semibold mb-1">
                        Total Donasi
                      </div>
                      <div className="text-lg sm:text-xl font-bold text-white tabular-nums">
                        {formatIDR(record.total)}
                      </div>
                    </div>
                  </div>
                </div>
                <div className="bg-white/10 rounded-xl p-4 sm:p-6">
                  {/* <div className="text-xs text-[#cbf826]/80 uppercase tracking-wider font-semibold mb-2">
                    Kata-kata Terimakasih
                  </div> */}
                  <div className="italic text-white/90 leading-relaxed text-center sm:text-left">
                    &quot;BARAKALLAHU FIIKUM. Semoga donasi kupon Ramadhan ini
                    diterima Allāh subḥānahū wa ta‘ālā dan menjadi amalan
                    jariyah bagi Anda dan keluarga. Aamiin.&quot;
                  </div>
                </div>
                <div className="text-xs text-[#cbf826]/60 text-center mt-3">
                  Simpan layar ini (screenshot) atau cetak ke PDF sebagai bukti
                  donasi Anda.
                </div>
                <div className="mt-6">
                  <button
                    onClick={cetakPDF}
                    className="rounded-xl border border-white/30 bg-white/10 px-6 py-3 text-sm font-semibold text-white hover:bg-white/20 transition"
                  >
                    🖨️ Cetak ke PDF
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Belum terverifikasi */}
          {!isVerified && record.status === "PENDING" && (
            <div className="rounded-xl border border-[#b45309]/30 bg-[#b45309]/10 p-6">
              <div className="flex items-center gap-2 mb-3">
                <span className="text-[#b45309]">●</span>
                <div className="text-sm text-white">
                  Donasi Anda masih menunggu verifikasi admin. Silakan tunggu
                  hingga status berubah menjadi{" "}
                  <span className="font-bold text-[#cbf826]">VERIFIED</span>.
                </div>
              </div>
              <div className="text-xs text-white/70">
                Setelah diverifikasi, Kartu Kupon Digital akan tersedia di
                halaman ini.
              </div>
            </div>
          )}

          {!isVerified && record.status === "REJECTED" && (
            <div className="rounded-xl border border-[#b91c1c]/30 bg-[#b91c1c]/10 p-6">
              <div className="flex items-center gap-2 mb-3">
                <span className="text-[#b91c1c]">●</span>
                <div className="text-sm text-white">
                  Donasi Anda{" "}
                  <span className="font-bold text-red-400">DITOLAK</span>.
                </div>
              </div>
              {record.catatanAdmin && (
                <div className="mt-2 text-xs text-white/80">
                  Alasan: {record.catatanAdmin}
                </div>
              )}
              <div className="mt-3 text-xs text-white/70">
                Silakan hubungi admin untuk informasi lebih lanjut atau
                melakukan donasi ulang.
              </div>
            </div>
          )}
        </div>

        {/* Tautan unik */}
        <div className="rounded-xl border border-white/20 bg-white/10 p-4">
          <div className="text-xs font-semibold tracking-wider text-cyan-300 uppercase mb-2">
            Tautan Kupon Anda
          </div>
          <div className="flex gap-2">
            <input
              type="text"
              readOnly
              value={`${window.location.origin}/donasi/${record.id}`}
              className="flex-1 rounded-xl border border-white/30 bg-white/10 px-4 py-3 text-sm text-white text-mono focus:outline-none"
            />
            <button
              onClick={() => {
                navigator.clipboard
                  .writeText(`${window.location.origin}/donasi/${record.id}`)
                  .then(() => {
                    // could show a toast, but keep simple
                  });
              }}
              className="rounded-xl bg-[#cbf826] text-[#0047AB] px-6 py-3 text-sm font-bold hover:brightness-110 transition"
            >
              Salin
            </button>
          </div>
          <div className="mt-2 text-xs text-white/70">
            Bagikan tautan ini untuk mengecek status kupon digital kapan saja.
          </div>
        </div>
      </div>
    </main>
  );
}
