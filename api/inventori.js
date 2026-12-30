// Berjalan di server Vercel. Secret key tidak pernah sampai ke browser.
const crypto = require('crypto');

module.exports = async (req, res) => {
  const { SUPABASE_URL, SUPABASE_SECRET_KEY, ADMIN_USER, ADMIN_PASSWORD } = process.env;
  const kirim = (kode, isi) => res.status(kode).json(isi);
  if (!SUPABASE_URL || !SUPABASE_SECRET_KEY || !ADMIN_USER || !ADMIN_PASSWORD)
    return kirim(500, { pesan: 'Environment Variables di Vercel belum lengkap. Isi lalu Redeploy.' });
  if (req.method !== 'POST') return kirim(405, { pesan: 'Metode tidak didukung.' });

  const { aksi, user, sandi, token, data, versi } = req.body || {};
  const tanda = v => crypto.createHmac('sha256', SUPABASE_SECRET_KEY + ADMIN_USER + ADMIN_PASSWORD).update(String(v)).digest('hex');
  const sama = (a, b) => crypto.timingSafeEqual(Buffer.from(tanda(a)), Buffer.from(tanda(b)));

  if (aksi === 'login') {
    const cocok = sama(String(user).trim().toUpperCase(), ADMIN_USER.trim().toUpperCase()) & sama(sandi, ADMIN_PASSWORD);
    if (!cocok) {
      await new Promise(r => setTimeout(r, 1000));
      return kirim(401, { pesan: 'User ID atau password salah.' });
    }
    const exp = Date.now() + 8 * 3600 * 1000;
    return kirim(200, { token: exp + '.' + tanda(exp) });
  }

  const [exp, sig] = String(token || '').split('.');
  if (!(Number(exp) > Date.now()) || !sama(sig, tanda(exp)))
    return kirim(401, { pesan: 'Sesi berakhir. Silakan login lagi.' });

  const url = SUPABASE_URL.replace(/\/(rest\/v1)?\/?$/, '') + '/rest/v1/inventori?id=eq.1';
  const headers = { apikey: SUPABASE_SECRET_KEY, 'Content-Type': 'application/json', Prefer: 'return=representation' };
  try {
    const r = aksi === 'simpan'
      ? await fetch(url + '&versi=eq.' + Number(versi) + '&select=versi', { method: 'PATCH', headers, body: JSON.stringify({ data, versi: Number(versi) + 1 }) })
      : await fetch(url + '&select=data,versi', { headers });
    const hasil = await r.json();
    if (!r.ok) return kirim(502, { pesan: 'Supabase: ' + hasil.message });
    if (!hasil.length) return kirim(409, { pesan: aksi === 'simpan' ? 'Data sudah diubah pengguna lain.' : 'Baris data belum ada. Jalankan supabase.sql.' });
    return kirim(200, hasil[0]);
  } catch (e) {
    return kirim(502, { pesan: 'Tidak bisa menghubungi Supabase. Periksa SUPABASE_URL.' });
  }
};
