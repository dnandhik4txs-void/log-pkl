const HARI_LIBUR = [0, 6];          // 0 = Minggu, 6 = Sabtu
const TANGGAL_MERAH = ['2026-12-25', '2027-01-01']; // tambah sendiri
let bln = hari().slice(0, 7), tabel;
const aktif = (p, t) => (!p.mulai || p.mulai <= t) && (!p.selesai || p.selesai >= t);
async function semua(buat) {
  let hasil = [], d;
  do { d = await q(buat().range(hasil.length, hasil.length + 999)); hasil.push(...d); } while (d.length === 1000);
  return hasil;
}
async function Rekap() {
  const [th, bl] = bln.split('-').map(Number), n = new Date(th, bl, 0).getDate();
  const tg = [...Array(n)].map((_, i) => `${bln}-${String(i + 1).padStart(2, '0')}`);
  const u = (await semua(() => db.from('profiles').select().eq('role', 'user').order('nama').order('id')))
    .filter(p => (!p.mulai || p.mulai <= tg[n - 1]) && (!p.selesai || p.selesai >= tg[0]));
  const a = await semua(() => db.from('absensi').select().gte('tanggal', tg[0]).lte('tanggal', tg[n - 1]).order('id'));
  const z = await semua(() => db.from('izin').select().eq('status', 'Disetujui').gte('tanggal', tg[0]).lte('tanggal', tg[n - 1]).order('id'));
  tabel = [['No', 'Nama', 'Sekolah', ...tg.map((_, i) => String(i + 1)), 'H', 'T', 'S', 'I', 'A']];
  u.forEach((p, no) => {
    const kode = tg.map(t => {
      const x = a.find(r => r.user_id === p.id && r.tanggal === t);
      if (x) return x.telat ? 'T' : 'H';
      const iz = z.find(r => r.user_id === p.id && r.tanggal === t && ['Sakit', 'Izin tidak masuk'].includes(r.jenis));
      if (iz) return iz.jenis === 'Sakit' ? 'S' : 'I';
      if (HARI_LIBUR.includes(new Date(t + 'T00:00:00Z').getUTCDay()) || TANGGAL_MERAH.includes(t)) return '-';
      return p.mulai && aktif(p, t) && t < hari() ? 'A' : '';
    });
    tabel.push([no + 1, p.nama, p.sekolah || '', ...kode, ...['H', 'T', 'S', 'I', 'A'].map(k => kode.filter(v => v === k).length)]);
  });
  return `<div class="card mb-4"><input type="month" class="inp" value="${bln}" onchange="bln=this.value||bln;buka('Rekap')">
  <div class="grid grid-cols-3 gap-2"><button class="btn" onclick="pdf()">PDF</button><button class="btn" onclick="excel()">Excel</button><button class="btn" onclick="word()">Word</button></div>
  <p class="mu mt-3">H hadir, T terlambat, S sakit, I izin, A alpa, - libur</p></div>
  <div class="card overflow-x-auto">${html()}</div>`;
}
const html = () => `<table class="text-xs text-center whitespace-nowrap">${tabel.map((b, i) => `<tr>${b.map(c => `<td class="border border-slate-300 px-2 py-1 ${i ? '' : 'font-bold bg-blue-50'}">${e(c)}</td>`).join('')}</tr>`).join('')}</table>`;
const judul = () => 'REKAP ABSENSI PKL ' + new Date(bln + '-01T00:00:00Z').toLocaleDateString('id-ID', {month: 'long', year: 'numeric', timeZone: 'UTC'}).toUpperCase();
function pdf() {
  const d = new jspdf.jsPDF({orientation: 'landscape', format: 'a4'});
  d.text(judul(), 148, 12, {align: 'center'});
  d.autoTable({head: [tabel[0]], body: tabel.slice(1), startY: 18, theme: 'grid', margin: {left: 5, right: 5}, styles: {fontSize: 5.5, cellPadding: 0.8, halign: 'center'}});
  let y = d.lastAutoTable.finalY + 10;
  if (y > 175) { d.addPage(); y = 20; }
  d.setFontSize(10); d.text('Pembimbing,', 230, y); d.text('(.............................)', 230, y + 22);
  d.save(`rekap-${bln}.pdf`);
}
function excel() {
  const s = XLSX.utils.aoa_to_sheet([[judul()], [], ...tabel]);
  s['!cols'] = tabel[0].map((_, i) => ({wch: i === 1 || i === 2 ? 24 : 4}));
  const w = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(w, s, 'Rekap');
  XLSX.writeFile(w, `rekap-${bln}.xlsx`);
}
function word() {
  const isi = `<html><head><meta charset="utf-8"><style>@page S{size:842pt 595pt;mso-page-orientation:landscape;margin:20pt}div{page:S}table{border-collapse:collapse;font-size:7pt}td{border:1px solid #000;padding:1px 2px;text-align:center}</style></head><body><div><h3 style="text-align:center">${judul()}</h3>${html()}<p style="text-align:right">Pembimbing,<br><br><br>(.............................)</p></div></body></html>`;
  const l = document.createElement('a');
  l.href = URL.createObjectURL(new Blob(['\ufeff' + isi], {type: 'application/msword'}));
  l.download = `rekap-${bln}.doc`; l.click();
}
async function Profil() {
  me = await q(db.from('profiles').select().eq('id', me.id).single());
  return `<div class="card max-w-md"><p class="mb-3 font-semibold">Periode PKL kamu</p>
  <label>Mulai<input id="m1" type="date" class="inp" value="${me.mulai || ''}"></label>
  <label>Selesai<input id="m2" type="date" class="inp" value="${me.selesai || ''}"></label>
  <button class="btn" onclick="simpanPeriode()">Simpan periode</button></div>`;
}
async function simpanPeriode() { await q(db.rpc('set_periode', {m: $('m1').value || null, s: $('m2').value || null})); await buka('Profil'); notif('Periode tersimpan'); }
async function Peserta() {
  const u = await q(db.from('profiles').select().eq('role', 'user').order('nama'));
  const kartu = p => `<div class="card"><b>${e(p.nama)}</b><p class="mu">${e(p.sekolah)}<br>${p.mulai || '?'} sampai ${p.selesai || '?'}</p><button class="alt mt-3" data-nama="${e(p.nama)}" onclick="angkat('${p.id}',this.dataset.nama)">Jadikan admin</button></div>`;
  const lama = p => p.selesai && p.selesai < hari();
  return `<h2 class="mb-3 text-xl font-bold">Sedang dan akan PKL</h2>${grid(u.filter(p => !lama(p)).map(kartu), 'Belum ada peserta.')}
  <h2 class="mb-3 mt-8 text-xl font-bold">Pernah PKL di sini</h2>${grid(u.filter(lama).map(kartu), 'Belum ada alumni.')}`;
}
let calon;
async function angkat(id, nama) {
  if (calon !== id) { calon = id; return notif(`Tekan sekali lagi untuk menjadikan ${nama} admin`); }
  await q(db.rpc('jadikan_admin', {target: id})); buka('Peserta');
}
mulai();
