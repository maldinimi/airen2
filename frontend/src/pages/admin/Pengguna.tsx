/** Kelola pengguna (satu role per akun lewat form, Satker, aktif, reset password). Satker dipilih dari menu Satker. */
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus } from "lucide-react";
import { useMemo, useState } from "react";
import { api } from "../../api";
import { FormFilter, type NilaiFilter, OPSI_STATUS, Paginasi, ThUrut, cocok, padaTanggal, lolosStatus, usePaginasi, useUrut, TabelGeser } from "../../components/TabelData";
import { Aksi, HalamanDetail, HalamanForm, type Jejak, LencanaAktif, PilihBawah, type Satker, TD, barisJejak, labelSatker, nilaiUnitKerja,
  opsiUnitKerja, th, usePesanSukses } from "../../components/Kelola";
import { waktuAngka } from "../../format";
import type { Role } from "../../types";
import { Input, Judul, Kartu, Kolom, Konfirmasi, Kosong, Lencana, Memuat, Peringatan, Tombol, cx } from "../../ui";

type P = { id: string; username: string; roles: Role[]; aktif: boolean; satker: Satker | null; last_login_at: string | null } & Jejak;
const ROLE: Role[] = ["PENGUSUL", "REVIEWER", "ADMIN"];
const NAMA_ROLE: Record<Role, string> = { PENGUSUL: "Pengusul", REVIEWER: "Reviewer", ADMIN: "Admin" };

const LencanaRole = ({ roles }: { roles: Role[] }) =>
  <div className="flex flex-wrap justify-center gap-1">{roles.map((r) => <Lencana key={r} className="bg-utama-50 text-utama-700 ring-utama-100">{NAMA_ROLE[r]}</Lencana>)}</div>;

/** Dua langkah seperti dokumen sumber: pilih Unit Kerja (UKE I), lalu Satker (UKE II) di bawahnya.
 *  Satker Nonaktif disembunyikan kecuali yang sedang dipakai. */
function PilihSatker({ daftar, unitKerja, nilai, ubah }: {
  daftar: Satker[]; unitKerja: string; nilai: string; ubah: (unitKerja: string, satkerId: string) => void;
}) {
  const tampil = daftar.filter((s) => s.aktif !== false || s.id === nilai);
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <Kolom label="Unit Kerja (Eselon I)">
        <PilihBawah nilai={unitKerja} ubah={(uk) => ubah(uk, "")} kosong="— pilih Unit Kerja —"
          opsi={opsiUnitKerja(tampil)} />
      </Kolom>
      <Kolom label="Satuan Kerja (Eselon II)" petunjuk="Wajib untuk Pengusul (membatasi data yang dapat dilihat).">
        <PilihBawah nilai={nilai} ubah={(id) => ubah(unitKerja, id)} disabled={!unitKerja}
          opsi={tampil.filter((s) => s.nama && nilaiUnitKerja(s) === unitKerja).map((s) => ({ nilai: s.id, label: labelSatker(s) }))} />
      </Kolom>
    </div>
  );
}

export default function KelolaPengguna() {
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["pengguna"], queryFn: () => api.get<P[]>("/api/pengguna") });
  const satker = useQuery({ queryKey: ["satker"], queryFn: () => api.get<Satker[]>("/api/satker") });
  const [sukses, setSukses] = usePesanSukses();
  const [form, setForm] = useState<{ id?: string; username: string; roles: Role[]; unit_kerja: string; satker_id: string; aktif: boolean; password: string } | null>(null);
  const simpan = useMutation({
    mutationFn: () => { const { unit_kerja: _, ...isi } = form!; const b = { ...isi, satker_id: form!.satker_id || null, password: form!.password || null };
      return form!.id ? api.put(`/api/pengguna/${form!.id}`, b) : api.post("/api/pengguna", b); },
    onSuccess: () => { setSukses(`Pengguna ${form!.username} berhasil disimpan.`); setForm(null); qc.invalidateQueries({ queryKey: ["pengguna"] }); },
  });
  const buka = (p?: P) => { simpan.reset(); setForm(p
    ? { id: p.id, username: p.username, roles: p.roles, unit_kerja: p.satker ? nilaiUnitKerja(p.satker) : "", satker_id: p.satker?.id ?? "", aktif: p.aktif, password: "" }
    : { username: "", roles: ["PENGUSUL"], unit_kerja: "", satker_id: "", aktif: true, password: "" }); };
  const [lihat, setLihat] = useState<P | null>(null);
  const [dihapus, setDihapus] = useState<P | null>(null);
  const hapus = useMutation({
    mutationFn: (p: P) => api.del(`/api/pengguna/${p.id}`),
    onSuccess: (_, p) => { setSukses(`Pengguna ${p.username} berhasil dihapus.`); setDihapus(null); qc.invalidateQueries({ queryKey: ["pengguna"] }); },
  });

  // Filter & urut hanya tampilan (bawaan = urutan server). Hook ini harus di atas return bersyarat.
  const [f, setF] = useState<NilaiFilter>({});
  const semua = q.data ?? [];
  // Filter per kolom tabel (urutan sama): Username, Role, Unit Kerja, Satuan Kerja, Status, Login Terakhir.
  const lolos = useMemo(() => semua.filter((p) => cocok(f.cari, p.username)
    && cocok(f.unit_kerja, p.satker?.unit_kerja) && cocok(f.satuan_kerja, p.satker?.nama)
    && (!f.role || p.roles.includes(f.role as Role)) && lolosStatus(f.status, p.aktif) && padaTanggal(p.last_login_at, f.tanggal)), [semua, f]);
  const { baris, urut, klik } = useUrut<P, "username" | "roles" | "unit_kerja" | "satuan_kerja" | "aktif" | "login">(lolos, {
    username: (p) => p.username, roles: (p) => p.roles.map((r) => NAMA_ROLE[r]).join(", "),
    unit_kerja: (p) => p.satker?.unit_kerja ?? "", satuan_kerja: (p) => p.satker?.nama ?? "",
    aktif: (p) => +!p.aktif, login: (p) => p.last_login_at ?? "",
  });
  // Paginasi di browser seperti Satuan Kerja & Master RO (bawaan 20 baris); kembali ke halaman 1 setiap filter/urutan berubah.
  const pg = usePaginasi(baris, [f, urut], 20);

  if (lihat) return (
    <HalamanDetail kembali="Pengguna" judul={`Detail Pengguna ${lihat.username}`} tutup={() => setLihat(null)} info={[
      ["Username", lihat.username],
      ["Role", <div className="[&>div]:justify-start"><LencanaRole roles={lihat.roles} /></div>],
      ["Satuan Kerja (Eselon II)", lihat.satker?.nama || "—"], ["Unit Kerja (Eselon I)", lihat.satker?.unit_kerja || "—"],
      ["Status", <LencanaAktif aktif={lihat.aktif} />], ["Login Terakhir", waktuAngka(lihat.last_login_at)], ...barisJejak(lihat),
    ]} />
  );

  if (form) return (
    <HalamanForm judul={form.id ? `Ubah Pengguna ${form.username}` : "Tambah Pengguna"}
      tutup={() => setForm(null)} kirim={() => simpan.mutate()} reset={form.id ? undefined : () => buka()} galat={simpan.error} sibuk={simpan.isPending}>
      <Kolom label="Username" wajib><Input required maxLength={100} value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value })} /></Kolom>
      <fieldset className="space-y-1.5"><legend className="text-sm font-medium text-slate-700">Role<span className="text-red-600"> *</span></legend>
        {/* Radio seperti pilihan jenis di form Satuan Kerja: satu role per akun (permintaan pemilik produk, lihat docs/asumsi.md).
            API tetap menerima daftar `roles`; akun lama ber-role ganda menampilkan role pertamanya; role gandanya tetap bila radio tidak diubah. */}
        <div className="flex flex-wrap gap-6">{ROLE.map((r) => (
          <label key={r} className="flex items-center gap-2 text-sm"><input type="radio" name="role" checked={form.roles[0] === r}
            onChange={() => setForm({ ...form, roles: [r] })} />{NAMA_ROLE[r]}</label>))}</div>
      </fieldset>
      <PilihSatker daftar={satker.data ?? []} unitKerja={form.unit_kerja} nilai={form.satker_id}
        ubah={(unit_kerja, satker_id) => setForm({ ...form, unit_kerja, satker_id })} />
      <Kolom label={form.id ? "Reset password (kosongkan bila tidak diubah)" : "Password"} wajib={!form.id} petunjuk="Minimal 8 karakter, kombinasi huruf dan angka/simbol.">
        <Input type="password" autoComplete="new-password" required={!form.id} value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} /></Kolom>
    </HalamanForm>
  );

  return (
    <div className="w-full">
      <Judul judul="Pengguna"
        aksi={<Tombol onClick={() => buka()}><Plus className="size-4" />Tambah Pengguna</Tombol>} />
      {sukses && <div className="mb-3"><Peringatan jenis="sukses">{sukses}</Peringatan></div>}
      {!!q.data?.length && (
        <FormFilter judul="Pengguna" nilai={f} terapkan={setF} bidang={[
          { jenis: "teks", kunci: "cari", label: "Username", placeholder: "Cari username…" },
          { jenis: "pilih", kunci: "role", label: "Role", semua: "Semua Role", opsi: ROLE.map((r) => ({ nilai: r, label: NAMA_ROLE[r] })), kecil: true },
          { jenis: "teks", kunci: "unit_kerja", label: "Unit Kerja (Eselon I)", placeholder: "Cari unit kerja…" },
          { jenis: "teks", kunci: "satuan_kerja", label: "Satuan Kerja (Eselon II)", placeholder: "Cari satuan kerja…" },
          { jenis: "pilih", kunci: "status", label: "Status", semua: "Semua Status", opsi: OPSI_STATUS, kecil: true },
          { jenis: "tanggal", kunci: "tanggal", label: "Login Terakhir", kecil: true },
        ]} />
      )}
      {q.isLoading ? <Memuat /> : q.error ? <Peringatan>{(q.error as Error).message}</Peringatan> : !q.data?.length ? <Kosong>Belum ada pengguna.</Kosong>
        : baris.length === 0 ? <Kosong>Tidak ada pengguna yang cocok dengan filter.</Kosong> : (
        <Kartu><TabelGeser>
          <table className="w-full min-w-[76rem] text-sm">
            <thead className="bg-slate-100 text-xs font-semibold text-slate-700">
              <tr>{th("No")}
                <ThUrut label="Username" kolom="username" urut={urut} klik={klik} />
                <ThUrut label="Role" kolom="roles" urut={urut} klik={klik} />
                {/* Satker akun (urutan sama dengan form: Unit Kerja lalu Satuan Kerja). */}
                <ThUrut label="Unit Kerja (Eselon I)" kolom="unit_kerja" urut={urut} klik={klik} />
                <ThUrut label="Satuan Kerja (Eselon II)" kolom="satuan_kerja" urut={urut} klik={klik} />
                <ThUrut label="Status" kolom="aktif" urut={urut} klik={klik} />
                <ThUrut label="Login Terakhir" kolom="login" urut={urut} klik={klik} />
                {th("Aksi")}</tr>
            </thead>
            <tbody className="divide-y divide-slate-100">{pg.tampil.map((p, i) => (
              <tr key={p.id} className="align-middle transition-colors hover:bg-slate-50">
                <td className={cx(TD, "text-slate-500")}>{pg.awal + i + 1}</td>
                <td className={cx(TD, "whitespace-nowrap font-medium text-slate-900")}>{p.username}</td>
                <td className={TD}><LencanaRole roles={p.roles} /></td>
                <td className={cx(TD, "min-w-[14rem] text-slate-700")}>{p.satker?.unit_kerja || "—"}</td>
                <td className={cx(TD, "min-w-[14rem] text-slate-700")}>{p.satker?.nama || "—"}</td>
                <td className={TD}><LencanaAktif aktif={p.aktif} /></td>
                <td className={cx(TD, "whitespace-nowrap text-slate-600")}>{waktuAngka(p.last_login_at)}</td>
                <Aksi nama={p.username} lihat={() => setLihat(p)} ubah={() => buka(p)} hapus={() => { hapus.reset(); setDihapus(p); }} />
              </tr>))}</tbody>
          </table></TabelGeser>
        </Kartu>
      )}
      {baris.length > 0 && <Paginasi {...pg} />}
      {dihapus && (
        <Konfirmasi bahaya buka judul="Hapus pengguna secara permanen?" teksYa="Ya, hapus" teksBatal="Batal"
          baris={[["Username", dihapus.username], ["Status", dihapus.aktif ? "Aktif" : "Nonaktif"]]}
          pesan="Akun dihapus dan tidak dapat dikembalikan. Akun yang sudah memiliki riwayat aktivitas tidak dapat dihapus."
          galat={hapus.error?.message} memuat={hapus.isPending} batal={() => setDihapus(null)} ya={() => hapus.mutate(dihapus)} />
      )}
    </div>
  );
}
