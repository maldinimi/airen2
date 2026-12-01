/** Potongan tampilan bersama halaman kelola (Pengguna, Satker) — bergaya Kelola Checklist:
 *  tabel rata tengah dengan 3 ikon aksi, halaman detail label–nilai, form sebagai halaman dengan tombol Kembali. */
import * as Pop from "@radix-ui/react-popover";
import { ArrowLeft, ChevronDown, Eye, Pencil, Trash2 } from "lucide-react";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { waktuAngka } from "../format";
import type { Satker as SatkerDasar } from "../types";

/** Jejak data (kolom created_by/created_date/updated_by/updated_date); oleh = null berarti dibuat sistem. */
export type Jejak = { dibuat_oleh?: string | null; dibuat_at?: string; diubah_oleh?: string | null; diubah_at?: string };
/** Satuan Kerja di menu Satuan Kerja/Pengguna: nama = UKE II (Eselon II), unit_kerja = UKE I (Eselon I). */
export type Satker = Omit<SatkerDasar, "kode"> & { kode?: string; unit_kerja?: string; kode_uke1?: string; kode_uke2?: string } & Jejak;
import { Judul, Kartu, Lencana, Peringatan, Tombol, cx } from "../ui";

export type Opsi = { nilai: string; label: string };

/** Ruang minimum (px) di bawah tombol agar daftar pilihan nyaman di-scroll; kurang dari ini halaman digeser dulu. */
const RUANG_BAWAH_MIN = 280;

/** Dropdown yang selalu terbuka ke bawah (bisa di-scroll). Bukan <select> bawaan: untuk daftar panjang browser membuka
 *  <select> ke atas bila ruang di bawah sempit. Tinggi daftar dibatasi sisa layar di bawah tombol (tidak keluar layar /
 *  tertutup taskbar), dan bila tombol terlalu dekat tepi bawah, halaman digeser dulu agar tombol di tengah layar. */
export function PilihBawah({ opsi, nilai, ubah, kosong = "— tidak ada —", disabled }: {
  opsi: Opsi[]; nilai: string; ubah: (nilai: string) => void; kosong?: string | null; disabled?: boolean;
}) {
  const [buka, setBuka] = useState(false);
  const daftarRef = useRef<HTMLDivElement>(null);
  const tombolRef = useRef<HTMLButtonElement>(null);
  const gantiBuka = (b: boolean) => {
    const t = tombolRef.current;
    if (b && t && window.innerHeight - t.getBoundingClientRect().bottom < RUANG_BAWAH_MIN) t.scrollIntoView({ block: "center" });
    setBuka(b);
  };
  const terpilih = opsi.find((o) => o.nilai === nilai);
  const tombolOpsi = (o: Opsi) => (
    <button key={o.nilai || "kosong"} type="button" role="option" aria-selected={o.nilai === nilai} onClick={() => { ubah(o.nilai); setBuka(false); }}
      // Sorotan biru warna utama (#2553e0) + teks putih, sama dengan dropdown "Tampilkan baris". Hanya satu opsi biru:
      // opsi terpilih biru selama kursor di luar daftar; saat kursor di atas daftar, yang biru = opsi di bawah kursor.
      className={cx("block w-full rounded-md px-3 py-1.5 text-left text-sm text-slate-900 hover:bg-utama-600! hover:text-white!",
        o.nilai === nilai && "bg-utama-600 text-white group-hover:bg-transparent group-hover:text-slate-900")}>{o.label}</button>
  );
  return (
    <Pop.Root open={buka} onOpenChange={gantiBuka}>
      <Pop.Trigger ref={tombolRef} type="button" disabled={disabled} className="flex h-10 w-full items-center justify-between gap-2 rounded-lg border border-slate-300 bg-white px-3 text-left text-sm shadow-sm focus:border-utama-500 focus:outline-none focus:ring-2 focus:ring-utama-100 disabled:bg-slate-100 disabled:text-slate-500">
        <span className={cx("truncate", !terpilih && "text-slate-500")}>{terpilih?.label ?? kosong ?? "— pilih —"}</span>
        <ChevronDown className="size-4 shrink-0 text-slate-500" aria-hidden />
      </Pop.Trigger>
      <Pop.Portal>
        <Pop.Content side="bottom" align="start" sideOffset={4} avoidCollisions={false} collisionPadding={16}
          onOpenAutoFocus={(e) => { e.preventDefault(); daftarRef.current?.querySelector("[aria-selected=true]")?.scrollIntoView({ block: "center" }); }}
          className="z-50 w-[var(--radix-popover-trigger-width)] rounded-lg border border-slate-200 bg-white shadow-xl">
          {/* Tinggi maks = 20rem atau sisa layar di bawah tombol (dikurangi collisionPadding), mana yang lebih kecil. */}
          <div ref={daftarRef} role="listbox"
            className="group max-h-[min(20rem,var(--radix-popover-content-available-height))] overflow-y-auto overscroll-contain p-1">
            {kosong !== null && tombolOpsi({ nilai: "", label: kosong })}
            {opsi.map(tombolOpsi)}
          </div>
        </Pop.Content>
      </Pop.Portal>
    </Pop.Root>
  );
}

/** UKE I (Unit Kerja, Eselon I) unik dari daftar Satker, urut kemunculan pertama. `kunci` = kode|nama. */
type Uke1 = { kunci: string; kode_uke1: string; unit_kerja: string };
export const kunciUke1 = (s: Pick<Satker, "kode_uke1" | "unit_kerja">) => [s.kode_uke1 ?? "", s.unit_kerja ?? ""].join("|");
export function daftarUke1(daftar: Pick<Satker, "kode_uke1" | "unit_kerja">[]): Uke1[] {
  const hasil = new Map<string, Uke1>();
  for (const s of daftar) {
    const kunci = kunciUke1(s);
    if (s.unit_kerja && !hasil.has(kunci))
      hasil.set(kunci, { kunci, kode_uke1: s.kode_uke1 ?? "", unit_kerja: s.unit_kerja });
  }
  return [...hasil.values()];
}

/** Pilihan Satker dua langkah (Unit Kerja → Satuan Kerja) di form Pengguna & Master RO. `TANPA_UK` = nilai pilihan untuk
 *  Satker yang Unit Kerja-nya kosong. */
export const TANPA_UK = "__tanpa";
export const nilaiUnitKerja = (s: Pick<Satker, "unit_kerja">) => s.unit_kerja || TANPA_UK;
/** Unit Kerja unik (urut daftar) dengan label "01 — SEKRETARIAT JENDERAL". */
export const opsiUnitKerja = (daftar: Satker[]): Opsi[] => [...new Map(daftar.map((s) => [s.unit_kerja ?? "", s.kode_uke1 ?? ""]))]
  .map(([uk, kode]) => ({ nilai: uk || TANPA_UK, label: uk ? [kode, uk].filter(Boolean).join(" — ") : "Tanpa Unit Kerja" }));
/** Label Satuan Kerja "01.04 — BIRO PERENCANAAN", ditandai " (Nonaktif)" bila Nonaktif. */
export const labelSatker = (s: Satker) =>
  `${[s.kode_uke2, s.nama || "(tanpa nama)"].filter(Boolean).join(" — ")}${s.aktif === false ? " (Nonaktif)" : ""}`;

export const LencanaAktif = ({ aktif }: { aktif: boolean }) => aktif
  ? <Lencana className="bg-emerald-50 text-emerald-700 ring-emerald-300">Aktif</Lencana>
  : <Lencana className="bg-slate-100 text-slate-600 ring-slate-300">Nonaktif</Lencana>;

export const th = (h: string) => <th key={h} scope="col" className={cx("whitespace-nowrap px-3 py-2.5 text-center", h === "No" && "w-12")}>{h}</th>;
export const TD = "px-3 py-2.5 text-center";
/** Kelas dasar tombol ikon aksi (Detail/Edit/Hapus) — dipakai juga oleh tabel Panduan, Checklist, Kategori. */
export const TOMBOL_IKON = "rounded-lg p-1.5 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-utama-100";

/** Baris detail jejak perubahan: hanya penginput & tanggal input terakhir (updated_by, updated_date); created_* tidak ditampilkan. */
export const barisJejak = (x: Jejak): [string, ReactNode][] => [
  ["Diinput Oleh", x.diubah_oleh ?? "Sistem"], ["Tanggal Input", waktuAngka(x.diubah_at)],
];

/** Pesan sukses yang hilang sendiri setelah 4 detik. */
export function usePesanSukses() {
  const [sukses, setSukses] = useState<string | null>(null);
  useEffect(() => { if (!sukses) return; const t = setTimeout(() => setSukses(null), 4000); return () => clearTimeout(t); }, [sukses]);
  return [sukses, setSukses] as const;
}

/** Tiga ikon aksi: Detail, Edit, Hapus. */
export function Aksi({ nama, lihat, ubah, hapus }: { nama: string; lihat: () => void; ubah: () => void; hapus: () => void }) {
  return (
    <td className="whitespace-nowrap px-3 py-2 text-center">
      <button type="button" className={cx(TOMBOL_IKON, "text-emerald-600 hover:bg-emerald-50 hover:text-emerald-700")} title="Detail" aria-label={`Detail ${nama}`} onClick={lihat}><Eye className="size-4" /></button>
      <button type="button" className={cx(TOMBOL_IKON, "text-utama-600 hover:bg-utama-50 hover:text-utama-700")} title="Edit" aria-label={`Edit ${nama}`} onClick={ubah}><Pencil className="size-4" /></button>
      <button type="button" className={cx(TOMBOL_IKON, "text-red-600 hover:bg-red-50 hover:text-red-700")} title="Hapus" aria-label={`Hapus ${nama}`} onClick={hapus}><Trash2 className="size-4" /></button>
    </td>
  );
}

function Kembali({ label, tutup }: { label: string; tutup: () => void }) {
  return (
    <button type="button" onClick={tutup} className="mb-3 inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-800">
      <ArrowLeft className="size-4" />{label}
    </button>
  );
}

/** Halaman detail: tabel label–nilai. */
export function HalamanDetail({ kembali, judul, info, tutup }: { kembali: string; judul: string; info: [string, ReactNode][]; tutup: () => void }) {
  useEffect(() => { window.scrollTo(0, 0); }, []);
  return (
    <div className="w-full">
      <Kembali label={kembali} tutup={tutup} />
      <Judul judul={judul} />
      <Kartu className="p-5">
        <div className="overflow-hidden rounded-lg border border-slate-200">
          <table className="w-full text-sm">
            <tbody className="divide-y divide-slate-100">{info.map(([l, v]) => (
              <tr key={l} className="align-top">
                <th scope="row" className="w-40 px-3 py-2.5 text-left font-normal text-slate-500 sm:w-60">{l}</th>
                <td className="px-3 py-2.5 text-slate-800">{v}</td>
              </tr>))}</tbody>
          </table>
        </div>
      </Kartu>
    </div>
  );
}

/** Halaman form. `reset` diisi saat Tambah: tombol Reset (kosongkan form); keluar lewat "Kembali". */
export function HalamanForm({ judul, tutup, kirim, reset, galat, sibuk, children, teksKirim = "Simpan" }: {
  judul: string; tutup: () => void; kirim: () => void; reset?: () => void; galat: Error | null; sibuk: boolean; children: ReactNode;
  teksKirim?: string;  // label tombol kirim (bawaan "Simpan"; mis. "Impor" di Impor Master RO)
}) {
  useEffect(() => { window.scrollTo(0, 0); }, []);
  return (
    <div className="w-full">
      <Kembali label="Kembali" tutup={tutup} />
      <Judul judul={judul} />
      <Kartu className="p-5">
        <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); kirim(); }}>
          {galat && <Peringatan>{galat.message}</Peringatan>}
          {children}
          <div className="flex justify-end gap-2">
            {reset && <Tombol type="button" varian="sekunder" onClick={reset}>Reset</Tombol>}
            <Tombol type="submit" memuat={sibuk}>{teksKirim}</Tombol>
          </div>
        </form>
      </Kartu>
    </div>
  );
}
