// Berjalan di server Vercel. Secret key tidak pernah dikirim ke browser.
const crypto = require('crypto');

module.exports = async (req, res) => {
  const { SUPABASE_URL, SUPABASE_SECRET_KEY: KEY, ADMIN_USER, ADMIN_PASSWORD } = process.env;
  const kirim = (kode, isi) => res.status(kode).json(isi);
  if (!SUPABASE_URL || !KEY || !ADMIN_USER || !ADMIN_PASSWORD) return kirim(500, { pesan: 'Environment Variables belum lengkap di Vercel.' });
  if (req.method !== 'POST') return kirim(405, { pesan: 'Metode tidak didukung.' });

  const base = SUPABASE_URL.replace(/\/(rest\/v1)?\/?$/, '');
  const headers = { apikey: KEY, 'Content-Type': 'application/json', Prefer: 'return=representation' };
  const tanda = v => crypto.createHmac('sha256', KEY + ADMIN_USER + ADMIN_PASSWORD).update(v).digest('hex');
  const { aksi, user, sandi, token, data, versi } = req.body || {};

  try {
    if (aksi === 'login') {
      const nama = String(user).trim().toUpperCase();
      const sama = (x, y) => crypto.timingSafeEqual(Buffer.from(tanda(String(x))), Buffer.from(tanda(String(y))));
      if (!(sama(nama, ADMIN_USER.trim().toUpperCase()) & sama(sandi, ADMIN_PASSWORD))) {
        await new Promise(r => setTimeout(r, 1000));
        return kirim(401, { pesan: 'User ID atau password salah.' });
      }
      const isi = Buffer.from(JSON.stringify([Date.now() + 8 * 3600 * 1000, nama])).toString('base64url');
      return kirim(200, { token: isi + '.' + tanda(isi), user: nama });
    }

    const [isi = '', sig = ''] = String(token || '').split('.');
    const sah = sig.length === 64 && crypto.timingSafeEqual(Buffer.from(tanda(isi)), Buffer.from(sig));
    if (!sah || JSON.parse(Buffer.from(isi, 'base64url'))[0] < Date.now())
      return kirim(401, { pesan: 'Sesi berakhir. Silakan login lagi.' });

    const url = base + '/rest/v1/gudang_data?id=eq.1';
    const r = aksi === 'simpan'
      ? await fetch(url + '&versi=eq.' + Number(versi) + '&select=versi', { method: 'PATCH', headers, body: JSON.stringify({ data, versi: Number(versi) + 1 }) })
      : await fetch(url + '&select=data,versi', { headers });
    const hasil = await r.json();
    if (!r.ok) return kirim(502, { pesan: 'Supabase: ' + hasil.message });
    if (!hasil.length) return kirim(409, { pesan: aksi === 'simpan' ? 'Data sudah diubah pengguna lain.' : 'Jalankan supabase.sql dulu.' });
    return kirim(200, hasil[0]);
  } catch (e) {
    return kirim(502, { pesan: 'Tidak bisa menghubungi Supabase. Periksa SUPABASE_URL.' });
  }
};
