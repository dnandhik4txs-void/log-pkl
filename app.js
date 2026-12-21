const $ = id => document.getElementById(id);
const e = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const hari = () => new Date().toLocaleDateString('en-CA', {timeZone: TZ});
const pk = d => d ? new Date(d).toLocaleTimeString('en-GB', {timeZone: TZ, hour: '2-digit', minute: '2-digit'}) : '-';
const db = supabase.createClient(URL_DB, KUNCI);
let me, tab, tgl = hari(), rekap = [], kanal;

function notif(p) { const t = $('t'); t.textContent = p; t.classList.remove('hidden'); clearTimeout(t.h); t.h = setTimeout(() => t.classList.add('hidden'), 4000); }
async function q(p) { const {data, error} = await p; if (error) { notif(error.message); throw error; } return data; }

const hero = isi => `<div class="hero flex flex-col items-center justify-center gap-10 p-8 text-white"><h1 class="text-5xl font-bold tracking-tight">LogPKL</h1>${isi}</div>`;
function awal() {
  const judul = [...'LogPKL'].map((h, i) => `<span class="huruf" style="animation-delay:${i * 70}ms">${h}</span>`).join('');
  $('app').innerHTML = `<div class="splash"><i class="orb"></i><i class="orb"></i>
  <div class="relative flex flex-1 items-center"><h1 class="text-7xl font-bold tracking-tighter">${judul}</h1></div>
  <button class="geser mb-10" onclick="mulaiGeser(this)"><span class="knob">›</span>Start<span class="panah">›››</span></button></div>`;
}
function mulaiGeser(t) { t.disabled = true; t.classList.add('jalan'); setTimeout(() => auth(false), 500); }
function auth(daftarBaru) {
  const form = `<div class="flex flex-col items-center justify-center p-5"><h2 class="mb-6 text-2xl font-bold text-brand">LogPKL</h2>
  <div class="card w-full max-w-sm"><h3 class="mb-5 text-center text-xl font-semibold">${daftarBaru ? 'Buat akun baru' : 'Selamat datang, silakan masuk'}</h3>
  ${daftarBaru ? '<label>Nama<input id="nm" class="inp"></label><label>Asal sekolah<input id="sk" class="inp"></label>' : ''}
  <label>Email<input id="em" type="email" class="inp"></label>
  <label>Password<input id="pw" type="password" class="inp" placeholder="Minimal 6 karakter"></label>
  <label class="mu mb-4 flex gap-2"><input type="checkbox" onchange="$('pw').type=this.checked?'text':'password'">Tampilkan password</label>
  <button class="btn" onclick="${daftarBaru ? 'daftar' : 'masuk'}()">${daftarBaru ? 'Buat akun' : 'Masuk'}</button>
  <button class="mt-4 w-full text-sm text-brand" onclick="auth(${!daftarBaru})">${daftarBaru ? 'Sudah punya akun? Masuk' : 'Belum punya akun? Daftar'}</button></div></div>`;
  $('app').innerHTML = `<div class="grid min-h-screen md:grid-cols-2"><div class="hidden md:grid">${hero('<span></span>')}</div>${form}</div>`;
}
async function masuk() { await q(db.auth.signInWithPassword({email: $('em').value, password: $('pw').value})); mulai(); }
async function daftar() {
  if (!$('nm').value.trim()) return notif('Isi nama dulu');
  const d = await q(db.auth.signUp({email: $('em').value, password: $('pw').value, options: {data: {nama: $('nm').value, sekolah: $('sk').value}}}));
  d.session ? mulai() : notif('Cek email untuk konfirmasi');
}
async function keluar() { await db.auth.signOut(); if (kanal) db.removeChannel(kanal); me = kanal = null; auth(false); }
async function mulai() {
  const {data: {session}} = await db.auth.getSession();
  if (!session) return awal();
  me = await q(db.from('profiles').select().eq('id', session.user.id).single());
  pantau(); buka(me.role === 'admin' ? 'Dasbor' : me.mulai ? 'Absen' : 'Profil');
}
async function buka(t) {
  tab = t;
  const html = await ({Absen, Izin, Riwayat, Profil, Dasbor, Rekap, Peserta, Persetujuan}[t])();
  if (tab !== t) return;
  const menu = me.role === 'admin' ? ['Dasbor', 'Rekap', 'Peserta', 'Persetujuan'] : ['Absen', 'Izin', 'Riwayat', 'Rekap', 'Profil'];
  $('app').innerHTML = `<nav class="fixed inset-x-0 bottom-0 z-10 flex gap-1 bg-white p-2 md:top-0 md:right-auto md:w-60 md:flex-col md:p-5">
  <b class="mb-6 hidden text-2xl text-brand md:block">LogPKL</b>
  ${menu.map(m => `<button class="flex-1 md:flex-none md:text-left rounded-full px-1 py-3 text-xs md:px-5 md:text-base font-semibold ${m === t ? 'bg-brand text-white' : 'text-slate-500 hover:bg-slate-100'}" onclick="buka('${m}')">${m}</button>`).join('')}</nav>
  <main class="p-4 pb-28 md:ml-60 md:p-8"><div class="mx-auto max-w-5xl">
  <header class="mb-6 flex items-center justify-between gap-3"><div><p class="mu">Halo, ${e(me.nama)}</p><h1 class="text-3xl font-bold">${t}</h1></div>
  <button class="rounded-full bg-white px-4 py-2 text-sm text-brand" onclick="keluar()">Keluar</button></header>${html}</div></main>`;
}
const grid = (arr, kosong) => arr.length ? `<div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">${arr.join('')}</div>` : `<div class="card mu">${kosong}</div>`;

async function Absen() {
  const a = await q(db.from('absensi').select().eq('user_id', me.id).eq('tanggal', hari()).maybeSingle());
  const z = await q(db.from('izin').select().eq('user_id', me.id).eq('tanggal', hari()));
  return `<div class="grid gap-4 lg:grid-cols-2">
  <section class="hero rounded-3xl p-6 text-center text-white"><p class="text-white/70">${new Date().toLocaleDateString('id-ID', {timeZone: TZ, dateStyle: 'full'})}</p>
  <div id="jam" class="my-4 text-7xl font-light tabular-nums">${pk(Date.now())}</div>
  <div class="flex gap-3"><button class="btn" ${a ? 'disabled' : ''} onclick="absen('masuk')">Absen masuk</button>
  <button class="alt" ${!a || a.pulang ? 'disabled' : ''} onclick="absen('pulang')">Absen pulang</button></div></section>
  <section class="card"><div class="grid grid-cols-2 gap-3 text-center">
  ${[['Masuk', a?.masuk], ['Pulang', a?.pulang]].map(x => `<div class="rounded-2xl bg-slate-100 p-4"><p class="mu">${x[0]}</p><b class="text-2xl">${pk(x[1])}</b></div>`).join('')}</div>
  <p class="mt-3">${a?.telat ? '<span class="tag">Terlambat</span>' : ''} ${z.map(i => `<span class="tag">${e(i.jenis)}: ${i.status}</span>`).join(' ')}</p></section>
  <section class="card lg:col-span-2"><b>Jurnal hari ini</b><textarea id="jr" rows="4" class="inp !rounded-2xl" placeholder="Ngapain saja hari ini?">${e(a?.jurnal)}</textarea>
  <button class="btn" onclick="absen('jurnal', $('jr').value)">Simpan jurnal</button></section></div>`;
}
async function absen(aksi, isi) { await q(db.rpc('absen', {aksi, isi})); await buka('Absen'); notif('Tersimpan'); }
async function Izin() {
  const d = await q(db.from('izin').select().eq('user_id', me.id).order('id', {ascending: false}));
  return `<div class="card mb-4 max-w-xl"><select id="jn" class="inp"><option>Izin tidak masuk</option><option>Sakit</option><option>Izin terlambat</option><option>Izin pulang cepat</option></select>
  <input id="tg" type="date" class="inp" value="${hari()}"><textarea id="al" class="inp !rounded-2xl" placeholder="Alasan"></textarea><button class="btn" onclick="ajukan()">Kirim pengajuan</button></div>` +
  grid(d.map(i => `<div class="card"><span class="tag">${i.status}</span><p class="mt-2 font-semibold">${e(i.jenis)}</p><p class="mu">${i.tanggal}, ${e(i.alasan)}</p></div>`), 'Belum ada pengajuan.');
}
async function ajukan() {
  if (!$('al').value.trim()) return notif('Isi alasan dulu');
  await q(db.from('izin').insert({jenis: $('jn').value, tanggal: $('tg').value, alasan: $('al').value}));
  await buka('Izin'); notif('Pengajuan terkirim');
}
async function Riwayat() {
  const d = await q(db.from('absensi').select().eq('user_id', me.id).order('tanggal', {ascending: false}).limit(60));
  return grid(d.map(a => `<div class="card"><b>${a.tanggal}</b> ${a.telat ? '<span class="tag">Terlambat</span>' : ''}<p class="text-xl">${pk(a.masuk)} sampai ${pk(a.pulang)}</p><p class="mu break-words">${e(a.jurnal)}</p></div>`), 'Belum ada absen. Mulai dari menu Absen.');
}
async function Dasbor() {
  const u = await q(db.from('profiles').select().eq('role', 'user').order('nama'));
  const a = (await q(db.from('absensi').select().eq('tanggal', tgl))).filter(x => u.some(p => p.id === x.user_id && aktif(p, tgl)));
  const z = await q(db.from('izin').select().eq('tanggal', tgl).eq('status', 'Disetujui'));
  rekap = u.filter(p => aktif(p, tgl)).map(p => {
    const x = a.find(r => r.user_id === p.id);
    return {nama: p.nama, sekolah: p.sekolah, masuk: pk(x?.masuk), pulang: pk(x?.pulang), status: x ? (x.telat ? 'Terlambat' : 'Hadir') : z.find(i => i.user_id === p.id)?.jenis || 'Belum absen', jurnal: x?.jurnal || ''};
  });
  return `<div class="mb-4 grid grid-cols-3 gap-3">${[['Peserta', rekap.length], ['Absen', a.length], ['Terlambat', a.filter(x => x.telat).length]].map(x => `<div class="card"><p class="mu">${x[0]}</p><b class="text-3xl">${x[1]}</b></div>`).join('')}</div>
  <div class="mb-4 flex flex-col gap-3 sm:flex-row"><input type="date" class="inp !m-0 !bg-white" value="${tgl}" onchange="tgl=this.value;buka('Dasbor')">
  <input class="inp !m-0 !bg-white" placeholder="Cari nama" oninput="for(const k of document.querySelectorAll('[data-n]'))k.hidden=!k.dataset.n.includes(this.value.toLowerCase())"><button class="btn" onclick="unduh()">Unduh rekap</button></div>` +
  grid(rekap.map(r => `<div class="card" data-n="${e(r.nama.toLowerCase())}"><span class="tag">${e(r.status)}</span><p class="mt-2 font-semibold">${e(r.nama)}</p><p class="mu">${e(r.sekolah)}</p><p>${r.masuk} sampai ${r.pulang}</p><p class="mu break-words">${e(r.jurnal)}</p></div>`), 'Belum ada peserta.');
}
function unduh() {
  if (!rekap.length) return notif('Belum ada data');
  const sel = v => '"' + String(v ?? '').replace(/^[=+\-@]/, "'$&").replace(/"/g, '""') + '"';
  const l = document.createElement('a');
  l.href = URL.createObjectURL(new Blob(['\ufeff' + [Object.keys(rekap[0]), ...rekap.map(Object.values)].map(b => b.map(sel).join(',')).join('\n')], {type: 'text/csv'}));
  l.download = 'rekap-' + tgl + '.csv'; l.click();
}
async function Persetujuan() {
  const d = await q(db.from('izin').select('*, profiles(nama)').eq('status', 'Menunggu').order('id'));
  return grid(d.map(i => `<div class="card"><b>${e(i.profiles.nama)}</b><p>${e(i.jenis)}, ${i.tanggal}</p><p class="mu mb-3">${e(i.alasan)}</p>
  <div class="flex gap-2"><button class="btn" onclick="putus(${i.id},'Disetujui')">Setujui</button><button class="alt" onclick="putus(${i.id},'Ditolak')">Tolak</button></div></div>`), 'Tidak ada pengajuan.');
}
async function putus(id, status) { await q(db.from('izin').update({status}).eq('id', id)); buka('Persetujuan'); }
function pantau() {
  if (kanal) return;
  kanal = db.channel('izin').on('postgres_changes', {event: '*', schema: 'public', table: 'izin'}, p => {
    if (me?.role === 'admin' && p.eventType === 'INSERT') notif('Ada pengajuan izin baru');
    if (me?.role === 'user' && p.eventType === 'UPDATE') notif('Izin kamu: ' + p.new.status);
  }).subscribe();
}
let ingat = '';
setInterval(() => {
  const j = pk(Date.now());
  if ($('jam')) $('jam').textContent = j;
  if (me?.role !== 'user' || ingat === j) return;
  ingat = j;
  if (j === '07:20') notif('Jangan lupa absen masuk');
  if (j === '16:30') notif('Waktunya absen pulang dan isi jurnal');
}, 1000);

