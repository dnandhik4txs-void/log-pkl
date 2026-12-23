const HARI_LIBUR = [0, 6];          // 0 = Minggu, 6 = Sabtu
const TANGGAL_MERAH = ['2026-12-25', '2027-01-01']; // tambah sendiri
let bln = hari().slice(0, 7), tabel;
let arahBulan = 0; // arah animasi ganti bulan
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

  const admin = me.role === 'admin';
  const geser = arahBulan ? (arahBulan > 0 ? ' dari-kanan' : ' dari-kiri') : '';
  arahBulan = 0;
  const total = [0, 1, 2, 3, 4].map(k => tabel.slice(1).reduce((s, b) => s + b[3 + n + k], 0));
  const utama = admin ? u.length : total[0] + total[1];
  let daftarHadir = kosong('Belum ada data di bulan ini.');
  if (tabel.length > 1) daftarHadir = admin ? `<div class="tblbox naik${geser}" style="--i:3">${html()}</div>` : kalender(th, bl, tg, tabel[1].slice(3, 3 + n), geser);
  return `<header class="atas">
    ${kepala('Rekap', bulat('kiri', 'Bulan sebelumnya', 'geserBulan(-1)') + bulat('kanan', 'Bulan berikutnya', 'geserBulan(1)'))}
    <p class="label">${tglID(bln + '-01', {month: 'long', year: 'numeric'})}</p>
    <div class="angka"><span data-hitung="${utama}">${utama}</span><small>${admin ? 'peserta' : 'hari hadir'}</small></div>
    <div class="lima naik">${['Hadir', 'Telat', 'Sakit', 'Izin', 'Alpa'].map((l, i) => `<div><b>${total[i]}</b><small>${l}</small></div>`).join('')}</div>
  </header><section class="isi">
    <p class="atau naik" style="--i:1">Unduh rekap</p>
    <div class="unduh naik" style="--i:2"><button onclick="pdf()">PDF</button><button onclick="excel()">Excel</button><button onclick="word()">Word</button></div>
    ${bagian(admin ? 'Daftar hadir' : 'Kalender kamu', '', 3)}
    ${daftarHadir}
    <p class="kosong">H hadir, T terlambat, S sakit, I izin, A alpa</p>
  </section>`;
}
function kalender(th, bl, tg, kode, arah = '') {
  const geser = (new Date(Date.UTC(th, bl - 1, 1)).getUTCDay() + 6) % 7; // minggu dimulai Senin
  const kelas = k => k === '-' ? 'libur' : k;
  return `<div class="kal naik${arah}" style="--i:4">${['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'].map(h => `<small>${h}</small>`).join('')}
    ${'<span></span>'.repeat(geser)}${kode.map((k, i) => `<div class="sel ${kelas(k)}${tg[i] === hari() ? ' kini' : ''}" style="--k:${i}">${i + 1}<b>${k === '-' ? '' : k}</b></div>`).join('')}</div>`;
}
function geserBulan(arah) {
  const [th, bl] = bln.split('-').map(Number);
  bln = new Date(Date.UTC(th, bl - 1 + arah, 1)).toISOString().slice(0, 7);
  arahBulan = arah;
  buka('Rekap');
}
const html = () => `<table class="tbl">${tabel.map((b, i) => `<tr${i ? '' : ' class="h"'}>${b.map(c => `<td>${e(c)}</td>`).join('')}</tr>`).join('')}</table>`;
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

/* ---------- profil ---------- */
async function Profil() {
  me = await q(db.from('profiles').select().eq('id', me.id).single());
  const {mulai: m, selesai: s} = me;
  const selisih = (x, y) => Math.round((Date.parse(y) - Date.parse(x)) / 864e5);
  const lama = m && s ? selisih(m, s) + 1 : 0, ke = m && s ? Math.min(lama, Math.max(0, selisih(m, hari()) + 1)) : 0;
  const status = !lama ? 'Periode belum diisi' : hari() < m ? 'Belum mulai' : hari() > s ? 'Sudah selesai' : `Hari ke-${ke} dari ${lama}`;
  const pendek = d => d ? tglID(d, {day: 'numeric', month: 'short'}) : '-';
  const persen = lama ? Math.round(ke / lama * 100) : 0;
  return `<header class="atas">${kepala('Profil', bulat('keluar', 'Keluar', 'keluar()'))}
    <p class="label">${e(me.sekolah) || 'Peserta PKL'}</p><div class="angka nama">${e(me.nama)}</div>
    <div class="cincin naik" style="--i:1">
      <svg viewBox="0 0 120 120" aria-hidden="true"><circle class="rel" cx="60" cy="60" r="53"/>${persen ? `<circle class="maju" cx="60" cy="60" r="53" pathLength="100" style="stroke-dasharray:${persen} 100"/>` : ''}</svg>
      <div><b><span data-hitung="${persen}">${persen}</span>%</b><small>${status}</small></div>
    </div>
    <div class="waktu naik" style="--i:2"><div><small>Mulai</small><b>${pendek(m)}</b></div><div><small>Selesai</small><b>${pendek(s)}</b></div></div>
  </header><section class="isi">
    ${bagian('Periode PKL kamu')}
    <label class="naik" style="--i:2">Mulai<input id="m1" type="date" class="inp" value="${m || ''}"></label>
    <label class="naik" style="--i:3">Selesai<input id="m2" type="date" class="inp" value="${s || ''}"></label>
    <button class="btn naik" style="--i:4" onclick="simpanPeriode(this)"><span>Simpan periode</span></button>
    <button class="alt naik" style="--i:5" onclick="keluar()"><span>Keluar dari akun</span></button>
  </section>`;
}
async function simpanPeriode(btn) {
  await sibuk(btn, () => q(db.rpc('set_periode', {m: $('m1').value || null, s: $('m2').value || null})));
  await buka('Profil'); notif('Periode tersimpan');
}

/* ---------- daftar peserta (admin) ---------- */
async function Peserta() {
  const u = await q(db.from('profiles').select().eq('role', 'user').order('nama'));
  const lama = p => p.selesai && p.selesai < hari();
  const pendek = d => d ? tglID(d, {day: 'numeric', month: 'short', year: '2-digit'}) : '?';
  const orang = (p, i) => baris({awal: e(String(p.nama).trim().slice(0, 1).toUpperCase()), judul: e(p.nama), sub: `${e(p.sekolah)}<br>${pendek(p.mulai)} sampai ${pendek(p.selesai)}`,
    kanan: `<button class="pil" data-nama="${e(p.nama)}" onclick="angkat('${p.id}',this)">Jadikan admin</button>`, warna: 'tombol', i: i + 1});
  const kini = u.filter(p => !lama(p)), alumni = u.filter(lama);
  return `<header class="atas polos">${kepala('Peserta')}<p class="label">Sedang dan akan PKL</p><div class="angka" style="margin-bottom:0"><span data-hitung="${kini.length}">${kini.length}</span><small>orang</small></div></header>
  <section class="isi">
    ${bagian('Sedang dan akan PKL', '', 0)}${kini.length ? kini.map(orang).join('') : kosong('Belum ada peserta.')}
    ${bagian('Pernah PKL di sini', '', 3)}${alumni.length ? alumni.map(orang).join('') : kosong('Belum ada alumni.')}
  </section>`;
}
let calon;
async function angkat(id, btn) {
  if (calon !== id || !btn.classList.contains('yakin')) {
    for (const b of document.querySelectorAll('.pil.yakin')) { b.classList.remove('yakin'); b.textContent = 'Jadikan admin'; }
    calon = id; btn.classList.add('yakin'); btn.textContent = 'Yakin?';
    return notif(`Tekan sekali lagi untuk menjadikan ${btn.dataset.nama} admin`);
  }
  btn.disabled = true;
  await q(db.rpc('jadikan_admin', {target: id}));
  await buka('Peserta'); notif(`${btn.dataset.nama} sekarang admin`);
}
mulai();
