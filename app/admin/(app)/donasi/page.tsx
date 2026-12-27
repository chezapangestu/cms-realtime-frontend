"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { getSocket } from "../../../lib/socket.client";
import {
  formatIDR,
  formatTanggal,
  listRecords,
  setStatus,
  summary,
  type DonasiRecord,
  type DonasiStatus,
} from "../../../lib/donasi";

export default function AdminDonasiPage() {
  const [records, setRecords] = useState<DonasiRecord[]>([]);
  const [sum, setSum] = useState({
    totalDonatur: 0,
    totalKupon: 0,
    totalTerpenuhi: 0,
    target: 500,
    persen: 0,
  });
  const [editing, setEditing] = useState<Record<string, { status: DonasiStatus; catatan: string }>>({});
  const [notice, setNotice] = useState<{ kind: "ok" | "err"; text: string } | null>(null);
  const [loadingIds, setLoadingIds] = useState<Set<string>>(new Set());
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const socketRef = useRef<ReturnType<typeof getSocket> | null>(null);

  const showNotice = (kind: "ok" | "err", text: string) => {
    setNotice({ kind, text });
    setTimeout(() => setNotice(null), 5000);
  };

  const load = useCallback(async () => {
    const [recs, s] = await Promise.all([listRecords(), summary()]);
    setRecords(recs);
    setSum(s);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  // Socket: live update saat user upload bukti / status berubah (dari admin lain atau user)
  useEffect(() => {
    const socket = getSocket();
    socketRef.current = socket;
    if (!socket) return;

    const onDonasiUpdate = (updated: DonasiRecord) => {
      // Update record yang berubah secara in-place, tidak perlu reload paksa
      setRecords((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
      // Bersihkan state edit agar dropdown tidak menempel pada status lama
      setEditing((prev) => {
        const next = { ...prev };
        if (next[updated.id]) delete next[updated.id];
        return next;
      });
      // Muat ulang ringkasan (target + persen) agar progress bar akurat
      summary().then(setSum);
      showNotice("ok", `Donasi ${updated.nama} status berubah menjadi ${updated.status}.`);
    };

    // Listen perubahan target kupon dari halaman Settings (admin lain atau sendiri)
    const onSettingsUpdate = (rowOrFlat: any) => {
      const fields =
        rowOrFlat?.fields && typeof rowOrFlat.fields === "object"
          ? rowOrFlat.fields
          : rowOrFlat;
      const t = Number(fields?.donasi_target_kupon);
      if (Number.isFinite(t) && t > 0) {
        setSum((prev) => ({ ...prev, target: t, persen: Math.round(((prev.totalTerpenuhi || 0) / t) * 100) }));
      }
    };

    socket.on("donasi:update", onDonasiUpdate);
    socket.on("settings:update", onSettingsUpdate);
    return () => {
      socket.off("donasi:update", onDonasiUpdate);
      socket.off("settings:update", onSettingsUpdate);
    };
  }, [showNotice]);

  const isLoading = (id: string) => loadingIds.has(id);

  const statusBadge = (status: DonasiStatus) => {
    const cfg: Record<DonasiStatus, { color: string; text: string }> = {
      PENDING: { color: "#b45309", text: "Menunggu" },
      VERIFIED: { color: "#16a34a", text: "VERIFIED" },
      REJECTED: { color: "#b91c1c", text: "Ditolak" },
    };
    const c = cfg[status];
    return (
      <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[10px] font-bold border` +
        ` border-${c.color.replace("#", "")} text-${c.color.replace("#", "")} bg-${c.color.replace("#", "")}20`}>
        {c.text}
      </span>
    );
  };

  const handleChangeStatus = async (id: string) => {
    const row = editing[id];
    if (!row) return;
    setLoadingIds((prev) => new Set([...prev, id]));
    try {
      const updated = await setStatus(id, row.status, row.catatan || undefined);
      if (updated) {
        setRecords((prev) => prev.map((r) => (r.id === id ? updated : r)));
        // Update ringkasan agar progress bar segera akurat (socket juga akan menyiarkan)
        summary().then(setSum);
        const next = { ...editing };
        delete next[id];
        setEditing(next);
        showNotice("ok", `Status berubah menjadi ${updated.status}.`);
      } else {
        showNotice("err", "Gagal mengubah status.");
      }
    } catch (err: any) {
      showNotice("err", err?.message || "Gagal mengubah status.");
    } finally {
      setLoadingIds((prev) => {
        const n = new Set(prev);
        n.delete(id);
        return n;
      });
    }
  };

  const downloadBukti = (dataUrl: string | null | undefined, fileName: string) => {
    if (!dataUrl) return;
    const a = document.createElement("a");
    a.href = dataUrl;
    a.download = fileName || "bukti-transfer.png";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  return (
    <main className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="text-sm font-semibold text-zinc-900">
            Verifikasi Donasi Kupon Ramadhan
          </div>
          <div className="mt-1 text-xs text-zinc-500">
            Cek bukti transfer dan ubah status pembayaran donatur.
          </div>
        </div>
        <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-3 text-center sm:text-left">
          <div className="flex items-center justify-between sm:text-lg font-bold tabular-nums text-zinc-900 mb-1">
            <span>Terpenuhi</span>
            <span>{sum.totalTerpenuhi} / {sum.target} kupon</span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-zinc-200">
            <div
              className="h-full rounded-full bg-emerald-500"
              style={{ width: `${Math.min(100, sum.persen)}%` }}
            />
          </div>
          <div className="mt-1 text-xs text-zinc-500 text-center sm:text-left">
            Hanya menghitung donasi dengan status VERIFIED.
          </div>
        </div>
      </div>

      {notice && (
        <div
          className={`rounded-xl px-4 py-3 text-sm ${
            notice.kind === "ok"
              ? "bg-green-500/10 border border-green-200 text-green-800"
              : "bg-red-500/10 border border-red-200 text-red-800"
          }`}
        >
          {notice.text}
        </div>
      )}

      <div className="rounded-xl border border-zinc-200 bg-white shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead className="bg-zinc-50 text-[11px] font-bold uppercase tracking-wider text-zinc-500">
              <tr>
                <th className="p-3">#</th>
                <th className="p-3">Tanggal</th>
                <th className="p-3">Nama</th>
                <th className="p-3">Blok</th>
                <th className="p-3">Telp</th>
                <th className="p-3">Kupon</th>
                <th className="p-3">Total</th>
                <th className="p-3">Bukti Transfer</th>
                <th className="p-3">Nomor Seri</th>
                <th className="p-3">Status</th>
                <th className="p-3">Tautan Kupon</th>
                <th className="p-3">Ubah Status</th>
                <th className="p-3">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100">
              {records.length === 0 ? (
                <tr>
                  <td colSpan={13} className="p-8 text-center text-zinc-400 text-sm">
                    Belum ada data donasi.
                  </td>
                </tr>
              ) : (
                records.map((r, i) => {
                  const rowEdit = {
                    ...editing[r.id],
                    status: editing[r.id]?.status ?? r.status,
                    catatan: editing[r.id]?.catatan ?? r.catatanAdmin ?? "",
                  };
                  return (
                    <tr key={r.id} className="hover:bg-zinc-50">
                      <td className="p-3 text-[11px] text-zinc-500">{i + 1}</td>
                      <td className="p-3 text-[11px] font-mono text-zinc-600">
                        {formatTanggal(r.tanggal)}
                      </td>
                      <td className="p-3 text-sm font-medium text-zinc-900">{r.nama}</td>
                      <td className="p-3 text-sm text-zinc-600">{r.blok}</td>
                      <td className="p-3 text-sm text-zinc-600">{r.telp}</td>
                      <td className="p-3 text-sm font-semibold tabular-nums text-zinc-900">
                        {r.jumlah}
                      </td>
                      <td className="p-3 text-sm font-semibold tabular-nums">
                        {formatIDR(r.total)}
                      </td>
                      <td className="p-3">
                        {r.buktiUrl ? (
                          <div className="flex flex-col gap-1 sm:flex-row sm:items-center">
                            <img
                              src={r.buktiUrl}
                              alt="Bukti"
                              className="w-12 h-12 rounded-md object-cover border border-zinc-200 cursor-pointer hover:opacity-80 transition"
                              onClick={() => setPreviewUrl(r.buktiUrl ?? null)}
                            />
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                downloadBukti(r.buktiUrl, r.buktiName || "bukti.png");
                              }}
                              className="text-[10px] text-zinc-500 underline underline-offset-2 hover:text-zinc-900"
                            >
                              Unduh
                            </button>
                          </div>
                        ) : (
                          <span className="text-[10px] text-zinc-400 italic">-</span>
                        )}
                      </td>
                      <td className="p-3 text-[11px] font-mono">
                        {r.serials.length
                          ? r.serials.slice(0, 2).join(" · ") +
                            (r.serials.length > 2 ? ` +${r.serials.length - 2}` : "")
                          : "-"}
                      </td>
                      <td className="p-3">{statusBadge(r.status)}</td>
                      <td className="p-3">
                        <div className="flex items-center gap-2">
                          <a
                            href={`${window.location.origin}/donasi/${r.id}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-[10px] text-cyan-300 underline underline-offset-2 hover:text-white text-mono truncate max-w-[140px]"
                          >
                            Buka
                          </a>
                          <button
                            onClick={() => {
                              navigator.clipboard
                                .writeText(
                                  `${window.location.origin}/donasi/${r.id}`,
                                )
                                .then(() => {
                                  showNotice("ok", "Tautan kupon berhasil disalin.");
                                });
                            }}
                            className="text-[10px] text-zinc-500 underline underline-offset-2 hover:text-zinc-900"
                            title="Salin tautan"
                          >
                            Salin
                          </button>
                        </div>
                      </td>
                      <td className="p-3">
                        <select
                          value={rowEdit.status}
                          onChange={(e) =>
                            setEditing((prev) => ({
                              ...prev,
                              [r.id]: { ...prev[r.id], status: e.target.value as DonasiStatus },
                            }))
                          }
                          disabled={isLoading(r.id)}
                          className="w-full rounded border border-zinc-300 bg-white px-2 py-1.5 text-[11px] focus:ring-1 focus:ring-emerald-500 outline-none"
                        >
                          <option value="PENDING">Menunggu</option>
                          <option value="VERIFIED">VERIFIED</option>
                          <option value="REJECTED">Ditolak</option>
                        </select>
                        <div className="mt-1">
                          <input
                            value={rowEdit.catatan ?? ""}
                            onChange={(e) =>
                              setEditing((prev) => ({
                                ...prev,
                                [r.id]: { ...prev[r.id], catatan: e.target.value },
                              }))
                            }
                            placeholder="Catatan admin (opsional)"
                            className="w-full rounded border border-zinc-300 bg-white px-2 py-1.5 text-[11px] focus:ring-1 focus:ring-emerald-500 outline-none"
                          />
                        </div>
                      </td>
                      <td className="p-3">
                        <button
                          onClick={() => handleChangeStatus(r.id)}
                          disabled={isLoading(r.id)}
                          className="rounded border border-emerald-600 bg-emerald-600 px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-emerald-700 transition disabled:opacity-60"
                        >
                          {isLoading(r.id) ? "..." : "Simpan"}
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
        <div className="border-t border-zinc-200 bg-zinc-50 p-3">
          <div className="text-[11px] font-bold uppercase tracking-wider text-zinc-500 mb-1">
            Ringkasan
          </div>
          <div className="grid sm:grid-cols-4 gap-3 text-xs">
            <div>
              <div className="text-zinc-500">Total Donatur</div>
              <div className="font-semibold text-zinc-900">{sum.totalDonatur}</div>
            </div>
            <div>
              <div className="text-zinc-500">Total Kupon</div>
              <div className="font-semibold text-zinc-900">{sum.totalKupon}</div>
            </div>
            <div>
              <div className="text-zinc-500">Terpenuhi (VERIFIED)</div>
              <div className="font-semibold text-emerald-600">{sum.totalTerpenuhi}</div>
            </div>
            <div>
              <div className="text-zinc-500">Target</div>
              <div className="font-semibold text-zinc-900">{sum.target}</div>
            </div>
          </div>
          </div>
        </div>

        {/* Image viewer popup */}
        {previewUrl && (
          <div
            className="fixed inset-0 z-50 bg-black/90 flex items-center justify-center p-4"
            onClick={() => setPreviewUrl(null)}
          >
            <div
              className="absolute inset-0 flex items-center justify-center"
              onClick={(e) => e.stopPropagation()}
            >
              <img
                src={previewUrl}
                alt="Bukti Transfer"
                className="max-w-full max-h-[80vh] rounded-xl border border-white/30 shadow-2xl object-contain"
              />
            </div>
            <button
              onClick={() => setPreviewUrl(null)}
              className="absolute top-4 right-4 z-10 rounded-xl bg-white/10 px-3 py-2 text-sm text-white hover:bg-white/20 backdrop-blur"
            >
              Tutup
            </button>
          </div>
        )}
      </main>
  );
}
