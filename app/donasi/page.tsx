"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { getSocket } from "../lib/socket.client";
import {
  COUPON_PRICE,
  createRecord,
  formatIDR,
  formatTanggal,
  getRecord,
  getRecordById,
  setStatus,
  summary,
  uploadBukti,
  type DonasiRecord,
  type DonasiStatus,
} from "../lib/donasi";

type Step = "form" | "kupon" | "menunggu" | "selesai";

export default function DonasiPage() {
  const [step, setStep] = useState<Step>("form");
  const [record, setRecord] = useState<DonasiRecord | null>(null);
  const [sum, setSum] = useState({
    totalDonatur: 0,
    totalKupon: 0,
    totalTerpenuhi: 0,
    target: COUPON_PRICE ? 500 : 500,
    persen: 0,
  });
  const [loading, setLoading] = useState(false);
  const [notice, setNotice] = useState<{
    kind: "ok" | "err";
    text: string;
  } | null>(null);

  // form
  const [nama, setNama] = useState("");
  const [blok, setBlok] = useState("");
  const [telp, setTelp] = useState("");
  // kupon
  const [jumlah, setJumlah] = useState("");
  const [bayarClicked, setBayarClicked] = useState(false);
  const [buktiFile, setBuktiFile] = useState<File | null>(null);
  const [buktiPreview, setBuktiPreview] = useState<string | null>(null);

  const socketRef = useRef<ReturnType<typeof getSocket> | null>(null);

  const showNotice = (kind: "ok" | "err", text: string) => {
    setNotice({ kind, text });
    setTimeout(() => setNotice(null), 5000);
  };

  const refresh = useCallback(async () => {
    const s = await summary();
    setSum(s);
    if (record) {
      const latest = await getRecord(record.id);
      if (latest) {
        setRecord(latest);
        setStep(latest.status === "VERIFIED" ? "selesai" : "menunggu");
        if (latest.buktiUrl) {
          setBuktiPreview(latest.buktiUrl ?? null);
          setBayarClicked(true);
        }
      }
    }
  }, [record]);

  const forceLoadActive = useCallback(async () => {
    const activeId = localStorage.getItem("cms_donasi_active_id");
    if (activeId) {
      const r = await getRecord(activeId);
      if (r) {
        setRecord(r);
        setStep(r.status === "VERIFIED" ? "selesai" : "menunggu");
        if (r.buktiUrl) setBuktiPreview(r.buktiUrl ?? null);
        setBayarClicked(!!r.buktiUrl);
        await refresh();
        return;
      }
    }
    setRecord(null);
    setStep("form");
  }, [refresh]);

  // Socket: live update saat admin verifikasi di tab lain / admin page
  useEffect(() => {
    const socket = getSocket();
    socketRef.current = socket;
    if (!socket) return;

    const onDonasiUpdate = (updated: DonasiRecord) => {
      if (!record) return;
      if (updated.id === record.id || updated.telp === record.telp) {
        setRecord(updated);
        setStep(updated.status === "VERIFIED" ? "selesai" : "menunggu");
        if (updated.buktiUrl) {
          setBuktiPreview(updated.buktiUrl ?? null);
          setBayarClicked(true);
        }
        refresh();
      }
    };

    socket.on("donasi:update", onDonasiUpdate);
    return () => {
      socket.off("donasi:update", onDonasiUpdate);
    };
  }, [record, refresh]);

  useEffect(() => {
    refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const jumlahNum = Number(jumlah);
  const jumlahValid = Number.isFinite(jumlahNum) && jumlahNum >= 1;
  const total = jumlahValid ? jumlahNum * COUPON_PRICE : 0;

  const handleSubmitForm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nama || !blok || !telp) {
      showNotice("err", "Harap isi nama lengkap, blok rumah, dan no. telp.");
      return;
    }
    setLoading(true);
    try {
      const r = await createRecord(
        { nama, blok, telp },
        jumlahValid ? jumlahNum : 1,
      );
      localStorage.setItem("cms_donasi_active_id", r.id);
      setRecord(r);
      setStep("kupon");
      setBuktiFile(null);
      setBuktiPreview(null);
      setBayarClicked(false);
      setJumlah("");
      await refresh();
      showNotice("ok", "Data donatur tersimpan. Silakan pilih jumlah kupon.");
    } catch (err: any) {
      showNotice("err", err?.message || "Gagal menyimpan data donatur.");
    } finally {
      setLoading(false);
    }
  };

  const handleBuktiChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] ?? null;
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      showNotice("err", "Silakan upload file gambar (foto bukti transfer).");
      return;
    }
    const img = new Image();
    img.onload = () => {
      const compressed = compressImage(img, 0.7, 1200);
      const reader = new FileReader();
      reader.onload = () => {
        setBuktiFile(compressed);
        setBuktiPreview(String(reader.result));
      };
      reader.readAsDataURL(compressed);
    };
    img.src = URL.createObjectURL(file);
    img.style.display = "none";
    document.body.appendChild(img);
    setTimeout(() => {
      URL.revokeObjectURL(img.src);
      document.body.removeChild(img);
    }, 100);
  };

  // Kompresi client-side via canvas agar tidak memberatkan storage
  function compressImage(
    img: HTMLImageElement,
    quality: number,
    maxWidth: number,
  ): File {
    const canvas = document.createElement("canvas");
    let width = img.width;
    let height = img.height;
    if (width > maxWidth) {
      height = Math.round((height * maxWidth) / width);
      width = maxWidth;
    }
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (ctx) {
      ctx.drawImage(img, 0, 0, width, height);
    }
    const blob = canvas.toDataURL("image/jpeg", quality);
    const arr = blob.split(",");
    const mime = arr[0].match(/:(.*?);/)![1];
    const bstr = atob(arr[1]);
    let n = bstr.length;
    const u8arr = new Uint8Array(n);
    while (n--) u8arr[n] = bstr.charCodeAt(n);
    return new File([u8arr], "bukti-transfer.jpg", { type: mime });
  }

  const handleSayaSudahBayar = async () => {
    if (!record) return;
    setLoading(true);
    try {
      setBayarClicked(true);
      setStep("menunggu");
      const updated = await setStatus(record.id, "PENDING");
      if (updated) {
        setRecord(updated);
        await refresh();
        showNotice("ok", "Silakan upload bukti transfer di bawah ini.");
      }
    } catch (err: any) {
      showNotice("err", err?.message || "Gagal mengupdate status.");
    } finally {
      setLoading(false);
    }
  };

  const handleSimpanBukti = async () => {
    if (!record || !buktiFile) return;
    setLoading(true);
    try {
      const updated = await uploadBukti(record.id, buktiFile);
      if (updated) {
        setRecord(updated);
        setBuktiPreview(updated.buktiUrl ?? null);
        setBayarClicked(true);
        await refresh();
        showNotice(
          "ok",
          "Bukti transfer tersimpan. Menunggu verifikasi admin.",
        );
      }
    } catch (err: any) {
      showNotice("err", err?.message || "Gagal menyimpan bukti transfer.");
    } finally {
      setLoading(false);
    }
  };

  const cetakPDF = () => {
    if (!record) return;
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

  const statusBadge = (status: DonasiStatus) => {
    const cfg: Record<
      DonasiStatus,
      { color: string; text: string; bg: string }
    > = {
      PENDING: { color: "#b45309", text: "Menunggu Verifikasi", bg: "#fff7ed" },
      VERIFIED: { color: "#16a34a", text: "TERVERIFIKASI", bg: "#f0fdf4" },
      REJECTED: { color: "#b91c1c", text: "Ditolak", bg: "#fef2f2" },
    };
    const c = cfg[status];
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
        {/* Header */}
        <div className="rounded-3xl border border-white/20 bg-white/10 backdrop-blur p-6 sm:p-8 shadow-xl">
          <div className="flex items-center justify-between gap-3 sm:flex-col sm:items-start">
            <div>
              <div className="text-xs font-semibold tracking-wider text-cyan-300 uppercase">
                Donasi Ramadhan
              </div>
              <div className="mt-1 text-2xl sm:text-3xl font-semibold">
                Kupon Digital Masjid
              </div>
              <div className="mt-1 text-sm text-white/80">
                Satu kupon = {formatIDR(COUPON_PRICE)} &bull; untuk masjid
              </div>
            </div>
            <div className="rounded-xl border border-white/30 bg-white/10 px-3 py-1 text-sm font-semibold text-center">
              {sum.totalTerpenuhi} / {sum.target} kupon terpenuhi
            </div>
          </div>

          {/* Live Progress Bar */}
          <div className="mt-5 sm:mt-7">
            <div className="flex items-center justify-between sm:text-4xl text-lg font-bold text-[#cbf826] tabular-nums mb-1">
              <span>Target Program</span>
              <span>
                {sum.totalTerpenuhi} / {sum.target}
              </span>
            </div>
            <div className="mt-5 h-3 sm:h-4 w-full overflow-hidden rounded-full bg-white/15 border border-white/20">
              <div
                className="h-full rounded-full bg-[#cbf826] transition-all duration-700"
                style={{ width: `${Math.min(100, sum.persen)}%` }}
              />
            </div>
            {/* <div className="mt-2 sm:mt-3 text-xs sm:text-sm text-white/80 text-center">
              Hanya menghitung kupon yang sudah status
              <span className="font-bold text-[#cbf826]">VERIFIED</span>
              agar tidak overclaim.
            </div> */}
          </div>

          {notice && (
            <div
              className={`rounded-xl px-4 py-3 text-sm ${
                notice.kind === "ok"
                  ? "bg-green-500/20 border border-green-500/40 text-green-200"
                  : "bg-red-500/20 border border-red-500/40 text-red-200"
              }`}
            >
              {notice.text}
            </div>
          )}

          {/* Tautan unik kupon */}
          {record && (
            <div className="mt-5 sm:mt-7 rounded-xl border border-white/20 bg-white/10 p-4 sm:p-6">
              <div className="flex items-center justify-between mb-3">
                <div className="text-xs font-semibold tracking-wider text-cyan-300 uppercase">
                  Tautan Kupon Anda
                </div>
                <button
                  onClick={() => {
                    window.open(
                      `${window.location.origin}/donasi/${record.id}`,
                      "_blank",
                    );
                  }}
                  className="rounded border border-white/30 bg-white/10 px-3 py-1.5 text-xs font-medium text-white hover:bg-white/20 transition"
                >
                  Buka Kupon
                </button>
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  readOnly
                  value={`${window.location.origin}/donasi/${record.id}`}
                  className="flex-1 rounded-xl border border-white/30 bg-white/10 px-4 py-3 text-sm text-mono text-white focus:outline-none"
                />
                <button
                  onClick={() => {
                    navigator.clipboard
                      .writeText(
                        `${window.location.origin}/donasi/${record.id}`,
                      )
                      .then(() => {
                        showNotice("ok", "Tautan kupon berhasil disalin.");
                      });
                  }}
                  className="rounded-xl bg-[#cbf826] text-[#0047AB] px-6 py-3 text-sm font-bold hover:brightness-110 transition"
                >
                  Salin
                </button>
              </div>
              <div className="mt-2 text-xs text-white/70">
                Simpan atau bagikan tautan ini untuk mengecek status kupon
                digital kapan saja.
              </div>
            </div>
          )}

          {/* Status donatur anda */}
          {record && (
            <div className="mt-4 rounded-xl border border-white/20 bg-white/10 p-3 sm:p-4">
              <div className="flex items-center justify-between mb-2">
                <div className="text-xs font-semibold text-white/80 uppercase tracking-wider">
                  Status Donasi Anda
                </div>
                {statusBadge(record.status)}
              </div>
              <div className="text-xs text-white/80">
                {record.nama} &bull; Blok {record.blok} &bull; {record.jumlah}{" "}
                kupon &bull; {formatIDR(record.total)} &bull;{" "}
                {formatTanggal(record.tanggal)}
                {record.catatanAdmin
                  ? ` &bull; Catatan admin: ${record.catatanAdmin}`
                  : null}
              </div>
            </div>
          )}
        </div>

        {/* Langkah */}
        <div className="flex items-center gap-2 text-xs text-white/70 uppercase tracking-wider font-semibold">
          <div
            className={`h-6 w-6 rounded-full flex items-center justify-center text-xs font-bold border ${step === "form" ? "border-white bg-white text-[#0047AB]" : "border-white/30 bg-white/10"}`}
          >
            1
          </div>
          <div className="h-[1px] bg-white/30 w-8"></div>
          <div
            className={`h-6 w-6 rounded-full flex items-center justify-center text-xs font-bold border ${step === "kupon" || step === "menunggu" ? "border-white bg-white text-[#0047AB]" : "border-white/30 bg-white/10"}`}
          >
            2
          </div>
          <div className="h-[1px] bg-white/30 w-8"></div>
          <div
            className={`h-6 w-6 rounded-full flex items-center justify-center text-xs font-bold border ${step === "selesai" ? "border-white bg-white text-[#0047AB]" : "border-white/30 bg-white/10"}`}
          >
            3
          </div>
          <span className="ml-2">
            {step === "form"
              ? "Data Donatur"
              : step === "selesai"
                ? "Kartu Kupon"
                : "Pilih Kupon & Bayar"}
          </span>
        </div>

        {/* STEP 1: Form donatur */}
        {step === "form" && (
          <CardDonasi
            title="Data Donatur"
            subtitle="Isi data lengkap sebelum memilih kupon."
          >
            <form onSubmit={handleSubmitForm} className="space-y-4">
              <div className="grid sm:grid-cols-3 gap-4">
                <div className="col-span-3 sm:col-span-2">
                  <label className="block text-sm font-medium text-white/90 mb-1">
                    Nama Lengkap <span className="text-red-400">*</span>
                  </label>
                  <input
                    className="w-full rounded-xl border border-white/30 bg-white/10 px-4 py-3 text-white focus:outline-none focus:ring-2 focus:ring-cyan-400 transition"
                    placeholder="Contoh: Ahmad Abdullah"
                    value={nama}
                    onChange={(e) => setNama(e.target.value)}
                    required
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-white/90 mb-1">
                    Blok Rumah <span className="text-red-400">*</span>
                  </label>
                  <input
                    className="w-full rounded-xl border border-white/30 bg-white/10 px-4 py-3 text-white focus:outline-none focus:ring-2 focus:ring-cyan-400 transition"
                    placeholder="Contoh: A1/1"
                    value={blok}
                    onChange={(e) => setBlok(e.target.value)}
                    required
                  />
                </div>
                <div className="col-span-3 sm:col-span-2">
                  <label className="block text-sm font-medium text-white/90 mb-1">
                    No. Telp <span className="text-red-400">*</span>
                  </label>
                  <input
                    type="tel"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    className="w-full rounded-xl border border-white/30 bg-white/10 px-4 py-3 text-white focus:outline-none focus:ring-2 focus:ring-cyan-400 transition"
                    placeholder="Contoh: 081234567890"
                    value={telp}
                    onChange={(e) => {
                      const value = e.target.value.replace(/\D/g, "");
                      setTelp(value);
                    }}
                    required
                  />
                </div>
              </div>
              <button
                type="submit"
                disabled={loading}
                className="w-full rounded-xl bg-white text-[#0047AB] px-6 py-4 font-bold text-lg hover:bg-white/90 transition disabled:opacity-60"
              >
                {loading ? "Memproses..." : "Lanjut ke Pilihan Kupon"}
              </button>
            </form>
          </CardDonasi>
        )}

        {/* STEP 2: Pilih kupon + pembayaran */}
        {(step === "kupon" || step === "menunggu") && record && (
          <CardDonasi
            title="Pilih Kupon &amp; Pembayaran"
            subtitle="1 kupon bernilai Rp 100.000"
          >
            {!bayarClicked ? (
              <div className="space-y-4">
                <div className="grid sm:grid-cols-2 gap-4 items-end">
                  <div>
                    <label className="block text-sm font-medium text-white/90 mb-2">
                      Jumlah Kupon yang Ingin Didonasikan
                    </label>
                    <div className="flex items-center gap-3">
                      <input
                        type="number"
                        min="1"
                        max="500"
                        value={jumlah}
                        onChange={(e) => {
                          const value = e.target.value;

                          if (
                            value === "" ||
                            (Number(value) >= 1 && Number(value) <= 500)
                          ) {
                            setJumlah(value);
                          }
                        }}
                        className="w-24 rounded-xl border border-white/30 bg-white/10 px-3 py-3 text-white text-center focus:outline-none focus:ring-2 focus:ring-cyan-400"
                      />
                      <span className="text-sm text-white/80">
                        kupon &bull; {formatIDR(total)}
                      </span>
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-xs text-white/60">
                      Total yang harus dibayar
                    </div>
                    <div className="text-3xl sm:text-4xl font-bold text-[#cbf826] tabular-nums">
                      {formatIDR(total)}
                    </div>
                  </div>
                </div>
                <div className="rounded-xl border border-white/20 bg-white/10 p-4">
                  <div className="flex items-center gap-3 mb-3">
                    <div className="w-10 h-10 rounded-full bg-white/15 flex items-center justify-center text-xs font-bold">
                      🕌
                    </div>
                    <div>
                      <div className="text-sm font-semibold text-white">
                        QR Infak Masjid Al-Ukhuwah Pesona Bali City View
                        Residence
                      </div>
                      <div className="text-xs text-white/70">
                        Scan untuk transfer, atau unduh QR di bawah.
                      </div>
                    </div>
                  </div>
                  <div className="flex flex-col items-center gap-2">
                    <img
                      src="/qr-infak.png"
                      alt="QR Infak Masjid"
                      className="w-48 h-48 rounded-xl border border-white/30"
                      loading="lazy"
                    />
                    <a
                      href="/qr-infak.png"
                      download="qr-infak-masjid.png"
                      className="text-xs sm:text-sm text-cyan-300 underline underline-offset-4 hover:text-white"
                    >
                      ↓ Unduh QR Masjid
                    </a>
                  </div>
                  <div className="mt-3 text-xs text-white/70 text-center">
                    Transfer sesuai total di atas, lalu klik tombol &quot;Saya
                    Sudah Bayar&quot;.
                  </div>
                </div>
                <button
                  onClick={handleSayaSudahBayar}
                  disabled={loading || !jumlahValid}
                  className="w-full rounded-xl bg-[#cbf826] text-[#0047AB] px-6 py-4 font-bold text-lg hover:brightness-110 transition disabled:opacity-60"
                >
                  {loading ? "Sedang diproses..." : "Saya Sudah Bayar"}
                </button>
              </div>
            ) : null}

            {bayarClicked && (
              <div className="space-y-4">
                <div className="rounded-xl border border-white/20 bg-white/10 p-4">
                  <div className="flex items-center gap-3 mb-3">
                    <div className="w-8 h-8 rounded-full bg-[#cbf826]/20 text-[#cbf826] flex items-center justify-center text-xs font-bold">
                      ✓
                    </div>
                    <div>
                      <div className="text-sm font-semibold text-white">
                        Konfirmasi Pembayaran
                      </div>
                      <div className="text-xs text-white/70">
                        Silakan upload foto bukti transfer. Admin akan
                        memverifikasi secara manual.
                      </div>
                    </div>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-white/90 mb-2">
                      Upload Bukti Transfer{" "}
                      <span className="text-red-400">*</span>
                    </label>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleBuktiChange}
                      className="block w-full text-sm text-white file:mr-3 file:py-2 file:px-4 file:rounded-xl file:border-0 file:text-sm file:font-semibold file:bg-[#cbf826] file:text-[#0047AB] hover:file:bg-[#cbf826]/90 cursor-pointer"
                    />
                  </div>
                  {buktiPreview && (
                    <div className="mt-3 flex items-center gap-3">
                      <img
                        src={buktiPreview}
                        alt="Bukti"
                        className="w-24 h-24 rounded-xl object-cover border border-white/30"
                      />
                      <span className="text-xs text-white/80 truncate max-w-[200px]">
                        {buktiFile?.name}
                      </span>
                    </div>
                  )}
                </div>
                <button
                  onClick={handleSimpanBukti}
                  disabled={loading || !buktiFile}
                  className={`w-full rounded-xl px-6 py-4 font-bold text-lg transition ${loading || !buktiFile ? "bg-white/10 text-white/40 border border-white/20" : "bg-white text-[#0047AB] hover:bg-white/90"}`}
                >
                  {loading ? "Menyimpan bukti..." : "Simpan Bukti Transfer"}
                </button>
                <div className="rounded-xl border border-[#16a34a]/30 bg-[#16a34a]/10 p-3">
                  <div className="flex items-start gap-2">
                    <span className="text-[#16a34a]">●</span>
                    <div className="text-sm text-white">
                      Bukti sudah diupload. Silakan tunggu verifikasi admin.
                      Status akan berubah menjadi{" "}
                      <span className="font-bold text-[#cbf826]">VERIFIED</span>{" "}
                      setelah diverifikasi, lalu Kartu Kupon Digital akan
                      tersedia.
                    </div>
                  </div>
                </div>
                {/* <button
                  onClick={() => {
                    setBayarClicked(false);
                    setBuktiFile(null);
                    setBuktiPreview(null);
                  }}
                  className="mt-2 w-full text-xs text-white/60 underline underline-offset-4 hover:text-white transition"
                >
                  Ubah jumlah kupon / batal
                </button> */}
              </div>
            )}
          </CardDonasi>
        )}

        {/* STEP 3: Kartu Kupon Digital (setelah VERIFIED) */}
        {step === "selesai" && record && (
          <CardDonasi
            title="Kartu Kupon Digital"
            subtitle="Terverifikasi oleh admin"
          >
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
              </div>
            </div>
            <div className="mt-6 flex flex-col sm:flex-row gap-3">
              <button
                onClick={cetakPDF}
                className="flex-1 rounded-xl border border-white/30 bg-white/10 px-5 py-3 text-sm font-semibold text-white hover:bg-white/20 transition"
              >
                🖨️ Cetak ke PDF
              </button>
              <button
                onClick={() => {
                  localStorage.removeItem("cms_donasi_active_id");
                  setRecord(null);
                  setStep("form");
                  setBayarClicked(false);
                  setBuktiFile(null);
                  setBuktiPreview(null);
                }}
                className="flex-1 rounded-xl border border-white/30 bg-white/10 px-5 py-3 text-sm font-semibold text-white hover:bg-white/20 transition"
              >
                Donasi Lagi
              </button>
            </div>
          </CardDonasi>
        )}

        <div className="text-xs text-white/60 text-center mt-4">
          Catatan: Verifikasi pembayaran dilakukan secara manual oleh admin.
          Gunakan menu &quot;Donasi&quot; di halaman admin untuk mengecek bukti
          transfer dan mengubah status.
        </div>
      </div>
    </main>
  );
}

function CardDonasi({
  children,
  title,
  subtitle,
}: {
  children: React.ReactNode;
  title: string;
  subtitle: string;
}) {
  return (
    <div className="rounded-3xl border border-white/20 bg-white/10 backdrop-blur p-6 sm:p-8 shadow-xl">
      <div className="space-y-2 mb-6">
        <div className="text-xs font-semibold tracking-wider text-cyan-300 uppercase">
          {title}
        </div>
        {subtitle && <div className="text-sm text-white/80">{subtitle}</div>}
      </div>
      {children}
    </div>
  );
}
