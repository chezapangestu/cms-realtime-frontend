export const COUPON_PRICE = 100000; // Rp 100.000 per kupon
export const TARGET_COUPONS = 500; // target program

export type DonasiStatus = "PENDING" | "VERIFIED" | "REJECTED";

export type DonasiRecord = {
  id: string;
  nama: string;
  blok: string;
  telp: string;
  jumlah: number;
  total: number;
  tanggal: string; // ISO
  status: DonasiStatus;
  buktiUrl?: string | null;
  buktiName?: string | null;
  serials: string[]; // nomor seri kupon unik
  verifiedAt?: string | null;
  catatanAdmin?: string | null;
  created_at?: string;
};

export type DonasiFormData = {
  nama: string;
  blok: string;
  telp: string;
};

export type DonasiSummary = {
  totalDonatur: number;
  totalKupon: number;
  totalTerpenuhi: number; // hanya yang VERIFIED
  target: number;
  persen: number;
};

function normalizeRecord(raw: any): DonasiRecord {
  if (!raw) return raw as DonasiRecord;
  return {
    id: raw.id,
    nama: raw.nama,
    blok: raw.blok,
    telp: raw.telp,
    jumlah: Number(raw.jumlah || 0),
    total: Number(raw.total || 0),
    tanggal: raw.tanggal,
    status: raw.status,
    buktiUrl: raw.bukti_url ?? raw.buktiUrl ?? null,
    buktiName: raw.bukti_name ?? raw.buktiName ?? null,
    serials: Array.isArray(raw.serials) ? raw.serials : [],
    verifiedAt: raw.verified_at ?? raw.verifiedAt ?? null,
    catatanAdmin: raw.catatan_admin ?? raw.catatanAdmin ?? null,
    created_at: raw.created_at,
  } as DonasiRecord;
}

function apiBase() {
  return process.env.NEXT_PUBLIC_API_BASE || "";
}

async function json<T>(res: Response): Promise<T> {
  const text = await res.text();
  try {
    return JSON.parse(text) as T;
  } catch {
    return text as unknown as T;
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${apiBase()}${path}`, {
    cache: "no-store",
    headers: init?.headers ? { ...init.headers } : {},
    ...init,
  });
  if (!res.ok) {
    let msg = `Request failed (${res.status})`;
    try {
      const err = await res.json();
      msg = err?.message || msg;
    } catch {}
    throw new Error(msg);
  }
  return json<T>(res);
}

export async function listRecords(): Promise<DonasiRecord[]> {
  const data = await request<any[]>("/donasi");
  const arr = Array.isArray(data) ? data : [];
  return arr.map((r) => normalizeRecord(r));
}

export async function getRecord(id: string): Promise<DonasiRecord | undefined> {
  const records = await listRecords();
  return records.find((r) => r.id === id);
}

export async function getRecordById(id: string): Promise<DonasiRecord | undefined> {
  try {
    const data = await request<any>(`/donasi/${id}`);
    return normalizeRecord(data);
  } catch {
    return undefined;
  }
}

export async function createRecord(
  data: DonasiFormData,
  jumlah: number,
): Promise<DonasiRecord> {
  const created = await request<any>("/donasi", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      nama: data.nama.trim(),
      blok: data.blok.trim(),
      telp: data.telp.trim(),
      jumlah,
    }),
  });
  return normalizeRecord(created);
}

export async function uploadBukti(
  id: string,
  file: File,
): Promise<DonasiRecord | undefined> {
  const form = new FormData();
  form.append("file", file);
  const res = await fetch(`${apiBase()}/donasi/${id}/bukti`, {
    method: "POST",
    body: form,
    cache: "no-store",
  });
  if (!res.ok) {
    let msg = `Upload gagal (${res.status})`;
    try {
      const err = await res.json();
      msg = err?.message || msg;
    } catch {}
    throw new Error(msg);
  }
  const data = await json<any>(res);
  return normalizeRecord(data);
}

export async function setStatus(
  id: string,
  status: DonasiStatus,
  catatanAdmin?: string,
): Promise<DonasiRecord | undefined> {
  const updated = await request<any>(`/donasi/${id}/status`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ status, catatan_admin: catatanAdmin }),
  });
  return normalizeRecord(updated) ?? undefined;
}

export async function summary(): Promise<DonasiSummary> {
  return request<DonasiSummary>("/donasi/summary");
}

export function formatIDR(n: number) {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(n || 0);
}

export function formatTanggal(iso: string) {
  try {
    return new Date(iso).toLocaleString("id-ID", {
      day: "numeric",
      month: "long",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return iso;
  }
}
