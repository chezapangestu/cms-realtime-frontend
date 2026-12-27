import { notFound } from "next/navigation";
import {
  formatIDR,
  formatTanggal,
  getRecordById,
  type DonasiRecord,
} from "../../lib/donasi";

export default async function DonasiDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  let record: DonasiRecord | undefined;
  try {
    record = await getRecordById(id);
  } catch {
    record = undefined;
  }

  if (!record) {
    notFound();
  }

  const cetakPDF = () => {
    const win = window.open("", "_blank", "width=800,height=1000");
    if (!win) return;
    const serials = record.serials.join("<br>");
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
        <script>window.onload=()=>{window.print();window.close();}</script>
      </body></html>
    `);
    win.document.close();
  };

  return (
    <main className="min-h-screen bg-[#0047AB] text-white p-4 sm:p-8">
      <div className="mx-auto max-w-3xl space-y-6">
        <div className="rounded-3xl border border-white/20 bg-white/10 backdrop-blur p-6 sm:p-8 shadow-xl">
          <div className="flex items-center justify-between gap-3 sm:flex-col sm:items-start">
            <div>
              <div className="text-xs font-semibold tracking-wider text-cyan-300 uppercase">
                Tautan Kupon Digital
              </div>
              <div className="mt-1 text-2xl sm:text-3xl font-semibold">
                Kupon Ramadhan
              </div>
              <div className="mt-1 text-sm text-white/80">
                {record.nama} &bull; Blok {record.blok}
              </div>
            </div>
            <div className="rounded-xl border border-white/30 bg-white/10 px-3 py-1 text-sm font-semibold text-center">
              Status:
              <span className={`ml-2 font-bold ${record.status === "VERIFIED" ? "text-[#cbf826]" : "text-white"}`}>
                {record.status === "VERIFIED" ? "TERVERIFIKASI" : record.status}
              </span>
            </div>
          </div>
        </div>

        {record.status === "VERIFIED" ? (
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
                      {record.serials.join(" · ")}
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
                <div className="text-xs text-[#cbf826]/80 uppercase tracking-wider font-semibold mb-2">
                  Kata-kata Terimakasih
                </div>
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
              <div className="mt-4">
                <button
                  onClick={cetakPDF}
                  className="rounded-xl border border-white/30 bg-white/10 px-5 py-3 text-sm font-semibold text-white hover:bg-white/20 transition"
                >
                  🖨️ Cetak ke PDF
                </button>
              </div>
            </div>
          </div>
        ) : (
          <div className="rounded-3xl border border-white/20 bg-white/10 p-6 sm:p-8 text-center">
            <div className="text-xs font-semibold text-white/60 uppercase tracking-wider mb-3">
              Status Donasi
            </div>
            <div className="text-xl font-bold text-white mb-4">
              {record.status === "PENDING"
                ? "Menunggu Verifikasi Admin"
                : record.status === "REJECTED"
                  ? "Ditolak Oleh Admin"
                  : "Tidak Diketahui"}
            </div>
            {record.catatanAdmin && (
              <div className="rounded-xl border border-white/20 bg-white/10 p-4 mb-6 text-left">
                <div className="text-xs text-white/70 uppercase tracking-wider mb-1">
                  Catatan Admin
                </div>
                <div className="text-sm text-white">{record.catatanAdmin}</div>
              </div>
            )}
            <p className="text-sm text-white/70">
              Kartu kupon digital akan tersedia setelah status berubah menjadi{" "}
              <span className="text-[#cbf826] font-bold">TERVERIFIKASI</span>.
            </p>
          </div>
        )}

        <div className="text-xs text-white/60 text-center mt-4">
          Halaman kunjungan ulang untuk kupon digital Anda.
        </div>
      </div>
    </main>
  );
}
