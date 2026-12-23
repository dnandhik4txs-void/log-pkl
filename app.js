const $ = id => document.getElementById(id);
const e = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const hari = () => new Date().toLocaleDateString('en-CA', {timeZone: TZ});
const pk = d => d ? new Date(d).toLocaleTimeString('en-GB', {timeZone: TZ, hour: '2-digit', minute: '2-digit'}) : '-';
const tglID = (d, o) => new Date(d + 'T00:00:00Z').toLocaleDateString('id-ID', {timeZone: 'UTC', ...o});
const tunda = ms => new Promise(r => setTimeout(r, ms));
const db = supabase.createClient(URL_DB, KUNCI);
let me, tab, tgl = hari(), rekap = [], kanal;
let baruScan, catatanHari; // hanya untuk tampilan absen

/* ---------- ikon ---------- */
const IKON = {
  rumah: '<path d="M4 10.5 12 4l8 6.5V19a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 19z"/><path d="M10 20.5v-5h4v5"/>',
  kalender: '<rect x="4" y="5.5" width="16" height="15" rx="3.5"/><path d="M4 10.5h16M8.5 3.500v4M15.5 3.500v4"/>',
  kartu: '<rect x="3" y="5" width="18" height="14" rx="3.5"/><path d="M3 10h18M7 15h4"/>',
  orang: '<circle cx="12" cy="8" r="3.8"/><path d="M5 20c.8-3.8 3.600-5.600 7-5.600s6.200 1.800 7 5.600"/>',
  orang2: '<circle cx="9" cy="8.500" r="3.300"/><path d="M3 19.500c.6-3.200 3-4.800 6-4.800s5.400 1.600 6 4.800M15.500 5.500a3.200 3.200 0 0 1 0 6M17.500 15c1.900.6 3.100 2.100 3.500 4.500"/>',
  setuju: '<circle cx="12" cy="12" r="8.500"/><path d="m8.500 12.300 2.400 2.400 4.600-5"/>',
  centang: '<path d="m5.500 12.500 4.200 4.200 8.800-9.200"/>',
  jam: '<circle cx="12" cy="12" r="8"/><path d="M12 7.500V12l3 2"/>',
  riwayat: '<path d="M4.500 12a7.500 7.500 0 1 0 2.200-5.300L4.500 9"/><path d="M4.500 4.500V9H9M12 8v4.200l2.800 1.700"/>',
  tambah: '<path d="M12 5.500v13M5.500 12h13"/>',
  cari: '<circle cx="11" cy="11" r="6.500"/><path d="m16 16 4 4"/>',
  unduh: '<path d="M12 4.500v10.500M7.500 11l4.500 4.500 4.500-4.500M5.500 19.500h13"/>',
  keluar: '<path d="M10 4.500H7A2.500 2.500 0 0 0 4.500 7v10A2.500 2.500 0 0 0 7 19.500h3M15 8l4 4-4 4M19 12H9.500"/>',
  mata: '<path d="M2.500 12S6 6 12 6s9.500 6 9.500 6-3.500 6-9.500 6-9.500-6-9.500-6z"/><circle cx="12" cy="12" r="2.800"/>',
  coret: '<path d="M2.500 12S6 6 12 6s9.500 6 9.500 6-3.500 6-9.500 6-9.500-6-9.500-6z"/><circle cx="12" cy="12" r="2.800"/><path d="m4.500 4 15 16"/>',
  kiri: '<path d="M14.500 6 8.500 12l6 6"/>',
  kanan: '<path d="m9.500 6 6 6-6 6"/>',
  strip: '<path d="M7.500 12h9"/>',
  nfc: '<path d="M8 8.500a6 6 0 0 1 0 7M11.500 6a10 10 0 0 1 0 12M15 3.500a14.500 14.500 0 0 1 0 17"/>'
};
const ikon = n => `<svg class="ik" viewBox="0 0 24 24" aria-hidden="true">${IKON[n]}</svg>`;

/* ---------- potongan tampilan ---------- */
const sapaan = () => 'Halo, ' + e(String(me.nama || '').trim().split(/\s+/)[0]);
const bulat = (ic, label, aksi) => `<button class="bulat" aria-label="${label}" title="${label}" onclick="${aksi}">${ikon(ic)}</button>`;
const kepala = (j, aksi = '') => `<div class="kepala"><h1>${j}</h1><div class="aksi">${aksi}</div></div>`;
const bagian = (j, kanan = '', i = 1) => `<div class="judul naik" style="--i:${i}"><h2>${j}</h2>${kanan}</div>`;
const kosong = p => `<p class="kosong">${p}</p>`;
const baris = ({ic, awal, judul, sub, kanan = '', warna = '', catatan = '', i = 0, data = ''}) => `<div class="row naik" style="--i:${Math.min(i, 9)}" ${data}>
  <span class="lingkar">${awal ?? ikon(ic)}</span><div class="row-isi"><b>${judul}</b><small>${sub}</small>${catatan ? `<p class="catatan" onclick="this.classList.toggle('buka')">${e(catatan)}</p>` : ''}</div>
  ${warna === 'tombol' ? kanan : `<span class="row-kanan ${warna}">${kanan}</span>`}</div>`;
const GAYA = {'Hadir': ['centang', 'hijau'], 'Terlambat': ['jam', 'kuning'], 'Belum absen': ['strip', 'abu']};
const WARNA_IZIN = {'Disetujui': 'hijau', 'Ditolak': 'merah', 'Menunggu': 'abu'};
const barisAbsen = (a, i, jurnal) => baris({ic: a.telat ? 'jam' : 'centang', judul: tglID(a.tanggal, {weekday: 'long', day: 'numeric', month: 'short'}),
  sub: `${pk(a.masuk)} sampai ${a.pulang ? pk(a.pulang) : 'belum pulang'}`, kanan: a.telat ? 'Terlambat' : 'Hadir', warna: a.telat ? 'kuning' : 'hijau', catatan: jurnal ? a.jurnal : '', i: i + 2});

/* ---------- pemberitahuan dan tombol loading ---------- */
function notif(p) { const t = $('t'); t.textContent = p; t.classList.add('on'); clearTimeout(t.h); t.h = setTimeout(() => t.classList.remove('on'), 3500); }
function terjemah(p) {
  if (p === 'Invalid login credentials') return 'Email atau password salah';
  if (p === 'Email not confirmed') return 'Email belum dikonfirmasi, cek kotak masuk';
  if (p === 'User already registered') return 'Email ini sudah terdaftar';
  if (p.startsWith('Password should be')) return 'Password minimal 6 karakter';
  if (p.includes('Failed to fetch')) return 'Tidak ada koneksi internet';
  return p;
}
async function q(p) { const {data, error} = await p; if (error) { notif(terjemah(error.message)); throw error; } return data; }
const CAIR = '<svg class="cair" viewBox="0 0 100 40" aria-hidden="true"><g filter="url(#goo)"><circle cx="50" cy="20" r="10"/><circle class="anak" cx="50" cy="20" r="6"/></g></svg>';
function lepas(btn) { btn.classList.remove('muat'); btn.disabled = false; btn.querySelector('.cair')?.remove(); }
async function sibuk(btn, kerja) {
  btn.classList.add('muat'); btn.disabled = true; btn.insertAdjacentHTML('beforeend', CAIR);
  const [hasil] = await Promise.allSettled([kerja(), tunda(700)]); // animasi tetap utuh walau gagal
  if (hasil.status === 'rejected') { lepas(btn); throw hasil.reason; }
  return hasil.value;
}
/* angka bergulir naik waktu halaman dibuka */
function hitung() {
  for (const el of document.querySelectorAll('[data-hitung]')) {
    const akhir = +el.dataset.hitung, jam = 'jam' in el.dataset, t0 = performance.now();
    el.dataset.jalan = '1';
    const gambar = kini => {
      const p = Math.min(1, Math.max(0, (kini - t0) / 1300)), v = Math.round(akhir * (.5 + .5 * (1 - (1 - p) ** 4)));
      el.textContent = jam ? String(v / 60 | 0).padStart(2, '0') + ':' + String(v % 60).padStart(2, '0') : v;
      p < 1 ? requestAnimationFrame(gambar) : delete el.dataset.jalan;
    };
    requestAnimationFrame(gambar);
  }
}

/* ---------- loading awal 0 sampai 100 ---------- */
const STATUS_MUAT = [[0, 'Starting LogPKL'], [14, 'Loading interface'], [32, 'Connecting to server'], [50, 'Checking your session'], [68, 'Loading your profile'], [82, 'Syncing attendance data'], [94, 'Almost ready'], [100, 'Ready']];
let muatan = null;
function muatMulai() {
  muatan = {angka: 0, target: 45, sesi: true, t: performance.now(), beres: null};
  $('splash').classList.add('tampil');
  requestAnimationFrame(muatGambar);
}
function muatGambar(kini) {
  const m = muatan; if (!m) return;
  const dt = Math.min(50, Math.max(0, kini - m.t)) / 1000, sisa = m.target - m.angka;
  m.t = kini;
  // kejar tahap yang sudah benar-benar selesai; kalau server lambat, merayap pelan
  m.angka = sisa > 0 ? Math.min(m.target, m.angka + Math.min(52, 12 + sisa * 3) * dt) : Math.min(97, m.angka + 1.5 * dt);
  const n = Math.floor(m.angka);
  let teks = STATUS_MUAT.filter(s => s[0] <= n).pop()[1];
  if (!m.sesi && n >= 68 && n < 100) teks = 'Preparing sign-in page';
  if (teks !== m.teks) {
    const s = $('status'); m.teks = teks; s.textContent = n < 100 ? teks + '...' : teks;
    s.classList.remove('ganti'); void s.offsetWidth; s.classList.add('ganti');
  }
  $('persen').textContent = n;
  $('bilah').style.transform = `scaleX(${m.angka / 100})`;
  $('progres').setAttribute('aria-valuenow', n);
  if (m.angka >= 100) { muatan = null; setTimeout(() => m.beres?.(), 350); return; }
  requestAnimationFrame(muatGambar);
}
const muatMaju = n => { if (muatan) muatan.target = Math.max(muatan.target, n); };
function muatTuntas() {
  if (!muatan) return Promise.resolve();
  muatMaju(100);
  return new Promise(r => { muatan.beres = r; });
}

/* ---------- notifikasi berhasil absen ---------- */
function sukses(aksi) {
  const el = $('ok'), datang = aksi === 'masuk', jam = pk(catatanHari?.[aksi] || Date.now());
  const teks = !datang ? `Berhasil absen pulang pukul ${jam}. Hati-hati di jalan.`
    : catatanHari?.telat ? `Tercatat pukul ${jam}, terlambat. Tetap semangat.` : `Tercatat pukul ${jam}. Semangat hari ini.`;
  el.innerHTML = `<span class="ok-ik"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5.5 12.5 4.2 4.2 8.8-9.2" pathLength="1"/></svg></span>
    <div><b>${datang ? 'Berhasil absen masuk' : 'Selamat pulang!'}</b><small>${teks}</small></div><i></i>`;
  el.classList.remove('on'); void el.offsetWidth; el.classList.add('on');
  navigator.vibrate?.(60);
  clearTimeout(el.h); el.h = setTimeout(() => el.classList.remove('on'), 4200);
  el.onclick = () => el.classList.remove('on');
}

/* putar ulang animasi masuk setelah tirai terbuka, supaya kelihatan */
function segarkan() {
  const hal = $('hal');
  hal.classList.remove('baru'); void hal.offsetWidth; hal.classList.add('baru');
  hitung();
}
/* riak halus di titik yang ditekan */
addEventListener('pointerdown', ev => {
  const b = ev.target.closest?.('.btn,.alt,.bulat,.unduh button,.pil');
  if (!b || b.disabled) return;
  const r = b.getBoundingClientRect(), i = document.createElement('i');
  i.className = 'riak'; i.style.left = ev.clientX - r.left + 'px'; i.style.top = ev.clientY - r.top + 'px';
  b.append(i); setTimeout(() => i.remove(), 600);
});

/* ---------- alur layar ---------- */
const tirai = mode => { $('layar').className = mode; };

function auth(daftarBaru) {
  const dariHitam = $('layar').className === 'penuh';
  nav(null);
  $('app').className = 'app krem';
  const hal = $('hal');
  hal.className = 'auth baru' + (daftarBaru ? ' daftar' : '');
  hal.style.setProperty('--d', dariHitam ? '.55s' : '.1s');
  const isian = (i, label, attr) => `<label class="naik" style="--i:${i}">${label}<input class="inp" ${attr}></label>`;
  const n = daftarBaru ? 2 : 0;
  hal.innerHTML = `<header class="hd"><h1>LOGPKL</h1><p>${daftarBaru ? 'Buat akun dulu, lalu mulai absen.' : 'Selamat datang! Masuk untuk melanjutkan.'}</p></header>
  <form onsubmit="event.preventDefault();${daftarBaru ? 'daftar' : 'masuk'}(this)">
    <h2 class="naik">${daftarBaru ? 'Daftar' : 'Masuk'}</h2>
    ${daftarBaru ? isian(1, 'Nama', 'id="nm" autocomplete="name" placeholder="Nama lengkap"') + isian(2, 'Asal sekolah', 'id="sk" placeholder="Nama sekolah"') : ''}
    ${isian(n + 1, 'Email', 'id="em" type="email" autocomplete="email" placeholder="Masukkan email" required')}
    <div class="sandi">${isian(n + 2, 'Password', `id="pw" type="password" autocomplete="${daftarBaru ? 'new' : 'current'}-password" placeholder="Minimal 6 karakter" required`)}
      <button type="button" class="naik" style="--i:${n + 2}" aria-label="Tampilkan password" onclick="intip(this)">${ikon('coret')}</button></div>
    <button class="btn naik" style="--i:${n + 3}"><span>${daftarBaru ? 'Buat akun' : 'Masuk'}</span></button>
  </form>
  <p class="kaki naik" style="--i:${n + 5}">${daftarBaru ? 'Sudah punya akun?' : 'Belum punya akun?'} <button onclick="auth(${!daftarBaru})">${daftarBaru ? 'Masuk' : 'Daftar'}</button></p>`;
  window.scrollTo(0, 0);
  tirai(daftarBaru ? 'daftar' : 'masuk');
}
function intip(b) { const p = $('pw'), lihat = p.type === 'password'; p.type = lihat ? 'text' : 'password'; b.innerHTML = ikon(lihat ? 'mata' : 'coret'); }

async function masuk(f) {
  const d = await sibuk(f.querySelector('.btn'), () => q(db.auth.signInWithPassword({email: $('em').value, password: $('pw').value})));
  await keDalam(d.session);
}
async function daftar(f) {
  if (!$('nm').value.trim()) return notif('Isi nama dulu');
  const btn = f.querySelector('.btn');
  const d = await sibuk(btn, () => q(db.auth.signUp({email: $('em').value, password: $('pw').value, options: {data: {nama: $('nm').value, sekolah: $('sk').value}}})));
  if (d.session) return keDalam(d.session);
  lepas(btn); notif('Cek email untuk konfirmasi');
}

/* lengkungan hitam turun menutup layar, lalu halaman muncul */
async function keDalam(session) {
  document.activeElement?.blur();
  $('hal').classList.add('pergi');
  await tunda(200);
  window.scrollTo(0, 0);
  tirai('penuh');
  await tunda(800);
  await masukApp(session);
}
async function masukApp(session) {
  try {
    me = await q(db.from('profiles').select().eq('id', session.user.id).single());
    muatMaju(82);
    pantau(); tab = null;
    await buka(me.role === 'admin' ? 'Dasbor' : 'Absen');
  } catch (err) {
    muatan = null; $('splash').classList.remove('tampil'); auth(false); throw err;
  }
  await muatTuntas();
  $('splash').classList.remove('tampil');
  segarkan();
  tirai('hilang');
}
async function keluar() {
  window.scrollTo(0, 0); tirai('penuh'); nav(null);
  await db.auth.signOut(); if (kanal) db.removeChannel(kanal); me = kanal = tab = null;
  await tunda(450); auth(false);
}
async function mulai() {
  muatMulai();
  const {data: {session}} = await db.auth.getSession();
  if (session) { muatMaju(68); return masukApp(session); }
  if (muatan) muatan.sesi = false;
  await muatTuntas();
  $('splash').classList.remove('tampil');
  await tunda(420);
  auth(false);
}

/* ---------- navigasi ---------- */
const MENU = {
  user: [['Absen', 'rumah', 'Beranda'], ['Izin', 'kalender', 'Izin'], ['Rekap', 'kartu', 'Rekap'], ['Profil', 'orang', 'Profil']],
  admin: [['Dasbor', 'rumah', 'Dasbor'], ['Persetujuan', 'setuju', 'Persetujuan'], ['Rekap', 'kartu', 'Rekap'], ['Peserta', 'orang2', 'Peserta']]
};
function nav(t) {
  const n = $('nav');
  if (!t) { n.hidden = true; n.dataset.peran = ''; n.innerHTML = ''; return; }
  const menu = MENU[me.role === 'admin' ? 'admin' : 'user'];
  if (n.dataset.peran !== me.role) {
    n.dataset.peran = me.role;
    n.innerHTML = '<i></i>' + menu.map(([m, ic, l]) => `<button data-t="${m}" aria-label="${l}" title="${l}" onclick="buka('${m}')">${ikon(ic)}</button>`).join('');
    n.hidden = false;
  }
  const pilih = t === 'Riwayat' ? 'Absen' : t;
  n.style.setProperty('--n', menu.findIndex(x => x[0] === pilih));
  for (const b of n.querySelectorAll('button')) b.classList.toggle('on', b.dataset.t === pilih);
}
async function buka(t) {
  const baru = t !== tab;
  tab = t; nav(t);
  const isi = await ({Absen, Izin, Riwayat, Profil, Dasbor, Rekap, Peserta, Persetujuan}[t])();
  if (tab !== t || !me) return;
  $('app').className = 'app utama' + (t === 'Izin' || t === 'Profil' ? ' krem' : '') + (t === 'Rekap' && me.role === 'admin' ? ' lebar' : '');
  const hal = $('hal');
  hal.className = baru ? 'dalam baru' : 'dalam';
  hal.innerHTML = isi;
  if (baru) {
    window.scrollTo(0, 0);
    if ($('layar').className !== 'penuh') hitung();
    munculSaatGulir(hal);
  }
}
/* baris di bawah layar baru muncul waktu digulir ke sana */
function munculSaatGulir(hal) {
  const amati = new IntersectionObserver(daftar => daftar.forEach(x => {
    if (x.isIntersecting) { x.target.classList.add('tampak'); amati.unobserve(x.target); }
  }));
  for (const el of hal.querySelectorAll('.isi .row, .isi .ajuan')) {
    if (el.getBoundingClientRect().top < innerHeight) continue;
    el.classList.replace('naik', 'gulir'); amati.observe(el);
  }
}

/* ---------- peserta ---------- */
async function Absen() {
  const [a, z, r] = await Promise.all([ // sekaligus, supaya cepat tampil
    q(db.from('absensi').select().eq('user_id', me.id).eq('tanggal', hari()).maybeSingle()),
    q(db.from('izin').select().eq('user_id', me.id).eq('tanggal', hari())),
    q(db.from('absensi').select().eq('user_id', me.id).order('tanggal', {ascending: false}).limit(5))
  ]);
  const kini = pk(Date.now()), [j, m] = kini.split(':');
  const aksi = a ? 'pulang' : 'masuk';
  const tahap = a ? (a.pulang ? 2 : 1) : 0, baru = baruScan;
  catatanHari = a; baruScan = null;
  const status = a ? (a.telat ? 'Terlambat' : 'Hadir') : 'Belum absen';
  const petunjuk = ['Absen masuk untuk mengisi setengah sidik jari', 'Setengahnya lagi terisi saat absen pulang', 'Sidik jari hari ini lengkap'][tahap];
  return `<header class="atas beranda">
    ${kepala(sapaan(), bulat('riwayat', 'Riwayat', "buka('Riwayat')") + bulat('tambah', 'Ajukan izin', "buka('Izin')"))}
    <p class="label">${new Date().toLocaleDateString('id-ID', {timeZone: TZ, weekday: 'long', day: 'numeric', month: 'long'})}</p>
    <div class="angka" id="jam" data-hitung="${j * 60 + +m}" data-jam>${kini}</div>
    <div class="absen-sidik naik" style="--i:1">
      <span class="chip ${a ? (a.telat ? 'telat' : 'hadir') : ''}"><i></i>${status}</span>
      ${sidikJari(tahap, {telat: a?.telat, baru})}
      <div class="waktu">
        <div class="${a ? 'ada' : ''}"><small>Masuk</small><b>${a ? pk(a.masuk) : '--:--'}</b></div>
        <div class="${a?.pulang ? 'ada' : ''}"><small>Pulang</small><b>${a?.pulang ? pk(a.pulang) : '--:--'}</b></div>
      </div>
      <p class="petunjuk">${petunjuk}</p>
    </div>
    ${a?.pulang ? '<button class="btn naik" style="--i:2" disabled><span>Absen hari ini selesai</span></button>' : `<button class="btn naik" style="--i:2" onclick="absen('${aksi}', undefined, this)"><span>Absen ${aksi}</span></button>`}
  </header><section class="isi">
    ${z.map(i => `<p class="info naik">${e(i.jenis)}<span class="${WARNA_IZIN[i.status]}">${e(i.status)}</span></p>`).join('')}
    ${bagian('Jurnal hari ini')}
    <textarea id="jr" rows="3" class="inp lembut naik" style="--i:2" placeholder="Hari ini ngerjain apa?">${e(a?.jurnal)}</textarea>
    <button class="alt naik" style="--i:2" onclick="absen('jurnal', $('jr').value, this)"><span>Simpan jurnal</span></button>
    ${bagian('Riwayat terakhir', `<button onclick="buka('Riwayat')">Lihat semua</button>`, 3)}
    ${r.length ? r.map((x, i) => barisAbsen(x, i)).join('') : kosong('Belum ada absen. Tekan Absen masuk untuk mulai.')}
  </section>`;
}
async function absen(aksi, isi, btn) {
  const jurnal = aksi === 'jurnal', alat = jurnal ? null : document.querySelector('.pemindai');
  alat?.classList.add('pindai');
  try {
    await sibuk(btn, () => Promise.all([q(db.rpc('absen', {aksi, isi})), tunda(jurnal ? 0 : 1200)]));
  } catch (err) { alat?.classList.remove('pindai'); throw err; }
  if (!jurnal) baruScan = aksi;
  await buka('Absen');
  if (jurnal) return notif('Jurnal tersimpan');
  window.scrollTo({top: 0, behavior: 'smooth'});
  await tunda(1300); // biarkan sidik jarinya terisi dulu
  sukses(aksi);
}

const JENIS = [['Izin tidak masuk', 'Tidak masuk'], ['Sakit', 'Sakit'], ['Izin terlambat', 'Terlambat'], ['Izin pulang cepat', 'Pulang cepat']];
async function Izin() {
  const d = await q(db.from('izin').select().eq('user_id', me.id).order('id', {ascending: false}));
  const tunggu = d.filter(i => i.status === 'Menunggu').length;
  return `<header class="atas polos">${kepala('Izin')}<p class="label">Menunggu keputusan</p><div class="angka" style="margin-bottom:0"><span data-hitung="${tunggu}">${tunggu}</span><small>pengajuan</small></div></header>
  <section class="isi">
    <div class="pilih naik" role="radiogroup">${JENIS.map(([v, l], i) => `<label><input type="radio" name="jn" value="${v}" ${i ? '' : 'checked'}><span>${l}</span></label>`).join('')}</div>
    <label class="naik" style="--i:1">Tanggal<input id="tg" type="date" class="inp" value="${hari()}"></label>
    <label class="naik" style="--i:2">Alasan<textarea id="al" rows="3" class="inp" placeholder="Tulis alasannya"></textarea></label>
    <button class="btn naik" style="--i:3" onclick="ajukan(this)"><span>Kirim pengajuan</span></button>
    ${bagian('Pengajuan kamu', '', 4)}
    ${d.length ? d.map((i, n) => baris({ic: 'kalender', judul: e(i.jenis), sub: tglID(i.tanggal, {day: 'numeric', month: 'short'}) + ', ' + e(i.alasan), kanan: e(i.status), warna: WARNA_IZIN[i.status], i: n + 5})).join('') : kosong('Belum ada pengajuan.')}
  </section>`;
}
async function ajukan(btn) {
  if (!$('al').value.trim()) return notif('Isi alasan dulu');
  const jenis = document.querySelector('[name=jn]:checked').value;
  await sibuk(btn, () => q(db.from('izin').insert({jenis, tanggal: $('tg').value, alasan: $('al').value})));
  await buka('Izin'); notif('Pengajuan terkirim');
}

async function Riwayat() {
  const d = await q(db.from('absensi').select().eq('user_id', me.id).order('tanggal', {ascending: false}).limit(60));
  return `<header class="atas polos">${kepala('Riwayat', bulat('kiri', 'Kembali', "buka('Absen')"))}<p class="label">Tercatat</p><div class="angka" style="margin-bottom:0"><span data-hitung="${d.length}">${d.length}</span><small>hari</small></div></header>
  <section class="isi">${d.length ? d.map((x, i) => barisAbsen(x, i, true)).join('') : kosong('Belum ada absen. Mulai dari Beranda.')}</section>`;
}

/* ---------- admin ---------- */
async function Dasbor() {
  const u = await q(db.from('profiles').select().eq('role', 'user').order('nama'));
  const a = (await q(db.from('absensi').select().eq('tanggal', tgl))).filter(x => u.some(p => p.id === x.user_id && aktif(p, tgl)));
  const z = await q(db.from('izin').select().eq('tanggal', tgl).eq('status', 'Disetujui'));
  rekap = u.filter(p => aktif(p, tgl)).map(p => {
    const x = a.find(r => r.user_id === p.id);
    return {nama: p.nama, sekolah: p.sekolah, masuk: pk(x?.masuk), pulang: pk(x?.pulang), status: x ? (x.telat ? 'Terlambat' : 'Hadir') : z.find(i => i.user_id === p.id)?.jenis || 'Belum absen', jurnal: x?.jurnal || ''};
  });
  const jml = s => rekap.filter(r => r.status === s).length;
  const lain = rekap.length - jml('Hadir') - jml('Terlambat') - jml('Belum absen');
  const bagi = [['Hadir', jml('Hadir'), 'w-h'], ['Terlambat', jml('Terlambat'), 'w-t'], ['Izin', lain, 'w-i'], ['Belum', jml('Belum absen'), 'w-b']];
  const persen = rekap.length ? Math.round(a.length / rekap.length * 100) : 0;
  return `<header class="atas">
    ${kepala(sapaan(), bulat('cari', 'Cari nama', 'bukaCari()') + bulat('unduh', 'Unduh rekap', 'unduh()') + bulat('keluar', 'Keluar', 'keluar()'))}
    <p class="label">Sudah absen</p>
    <div class="angka"><span data-hitung="${a.length}">${a.length}</span><small>dari ${rekap.length} peserta</small></div>
    <div class="papan naik" style="--i:1">
      <div class="papan-atas"><span>${tglID(tgl, {weekday: 'long', day: 'numeric', month: 'long'})}</span><b><span data-hitung="${persen}">${persen}</span>%</b></div>
      <div class="bilah">${bagi.filter(b => b[1]).map(([, n, w]) => `<i class="${w}" style="flex-grow:${n}"></i>`).join('')}</div>
      <div class="petak">${bagi.map(([l, n, w]) => `<div class="${w}"><b data-hitung="${n}">${n}</b><small><i></i>${l}</small></div>`).join('')}</div>
    </div>
  </header><section class="isi">
    <input id="cr" class="inp lembut" placeholder="Cari nama" oninput="saring(this.value)" hidden>
    ${bagian('Kehadiran', `<input type="date" class="pilih-tgl" aria-label="Tanggal" value="${tgl}" onchange="tgl=this.value||tgl;buka('Dasbor')">`)}
    ${rekap.length ? rekap.map((r, i) => {
      const [ic, warna] = GAYA[r.status] || ['kalender', ''];
      return baris({ic, judul: e(r.nama), sub: r.masuk === '-' ? e(r.sekolah) : `${r.masuk} sampai ${r.pulang === '-' ? 'belum pulang' : r.pulang}`, kanan: e(r.status), warna, catatan: r.jurnal, i: i + 2, data: `data-n="${e(r.nama.toLowerCase())}"`});
    }).join('') : kosong('Belum ada peserta di tanggal ini.')}
  </section>`;
}
function saring(v) { for (const k of document.querySelectorAll('[data-n]')) k.hidden = !k.dataset.n.includes(v.toLowerCase()); }
function bukaCari() {
  const c = $('cr');
  c.hidden = !c.hidden;
  if (c.hidden) { c.value = ''; saring(''); } else { c.focus(); c.scrollIntoView({block: 'center', behavior: 'smooth'}); }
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
  return `<header class="atas polos">${kepala('Persetujuan')}<p class="label">Menunggu keputusan</p><div class="angka" style="margin-bottom:0"><span data-hitung="${d.length}">${d.length}</span><small>pengajuan</small></div></header>
  <section class="isi">${d.length ? d.map((i, n) => `<article class="ajuan naik" style="--i:${Math.min(n, 8)}">
    <div class="atasnya"><span class="lingkar">${ikon('kalender')}</span><div><b>${e(i.profiles.nama)}</b><small>${e(i.jenis)}, ${tglID(i.tanggal, {day: 'numeric', month: 'long'})}</small></div></div>
    <p>${e(i.alasan)}</p>
    <div class="dua"><button class="btn kecil" onclick="putus(${i.id},'Disetujui',this)"><span>Setujui</span></button><button class="alt kecil" onclick="putus(${i.id},'Ditolak',this)"><span>Tolak</span></button></div></article>`).join('') : kosong('Tidak ada pengajuan yang menunggu.')}</section>`;
}
async function putus(id, status, btn) {
  await sibuk(btn, () => q(db.from('izin').update({status}).eq('id', id)));
  btn.closest('.ajuan').classList.add(status === 'Disetujui' ? 'ke-kanan' : 'ke-kiri');
  await tunda(350);
  await buka('Persetujuan'); notif('Izin ' + status.toLowerCase());
}

/* ---------- notifikasi ---------- */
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
  if ($('jam') && !$('jam').dataset.jalan) $('jam').textContent = j;
  if (me?.role !== 'user' || ingat === j) return;
  ingat = j;
  if (j === '07:20') notif('Jangan lupa absen masuk');
  if (j === '16:30') notif('Waktunya absen pulang dan isi jurnal');
}, 1000);
