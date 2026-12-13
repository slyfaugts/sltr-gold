// Gold Worker: penerima webhook Saweria / SociaBuzz + antrean untuk SaweriaService (Club Kit Saltoria).
// Kontrak sama dengan Saltoria Gold Hub: POST /api/pull, /api/ack, /api/info (Authorization: Bearer <KUNCI>).
// MULTI-GAME. Rahasia (Secret di Cloudflare):
//   WEBHOOK_SECRET = bagian dari URL webhook
//   GAMES          = JSON {"namagame":"kunci"}  atau  {"namagame":{"k":"kunci","p":"PlaceId"}}  (nama: huruf/angka/_/-)
// Webhook:  /hook/<WEBHOOK_SECRET>/<sumber>          -> donasi disalin ke SEMUA game
//           /hook/<WEBHOOK_SECRET>/<game>/<sumber>   -> donasi hanya ke satu game
// sumber = saweria | sociabuzz

const LEASE_MS = 30_000;      // item yang ditarik tapi tidak di-ack kembali ke antrean setelah ini
const MAKS_COBA = 10;         // gagal diproses game sebanyak ini = status "dead"
const MAKS_TARIK = 25;

// GAMES: nilai boleh teks kunci saja ("kunci") atau objek {"k":"kunci","p":"PlaceId"}.
// Kalau "p" diisi, game itu hanya diterima dari server dengan PlaceId tersebut (kit mengirim placeId di mode Hub).
function daftarGame(env) {
  try {
    const g = JSON.parse(env.GAMES || "{}");
    const out = {};
    for (const [nama, v] of Object.entries(g)) {
      const kunci = typeof v === "string" ? v : v && v.k;
      const place = v && typeof v === "object" && v.p != null && String(v.p).trim() !== "" ? String(v.p).trim() : "";
      if (/^[A-Za-z0-9_-]{1,32}$/.test(nama) && typeof kunci === "string" && kunci.length >= 16) out[nama] = { kunci, place };
    }
    return out;
  } catch { return {}; }
}

const json = (o, status = 200) =>
  new Response(JSON.stringify(o), { status, headers: { "content-type": "application/json" } });

const sama = (a, b) => {      // perbandingan waktu-konstan
  a = String(a ?? ""); b = String(b ?? "");
  if (a.length !== b.length) return false;
  let r = 0;
  for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
};

const bersih = (v, maks) => String(v ?? "").replace(/[\u0000-\u001f]/g, " ").trim().slice(0, maks);

async function sha(teks) {
  const h = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(teks));
  return [...new Uint8Array(h)].slice(0, 12).map(b => b.toString(16).padStart(2, "0")).join("");
}

// ---------- normalisasi payload ----------
// Saweria: { version, created_at, id, type, amount_raw, cut, donator_name, donator_email, message }
// SociaBuzz: skema publiknya tidak terdokumentasi lengkap, jadi dicoba beberapa nama field umum.
// Kalau donasi SociaBuzz tidak muncul, lihat tabel "mentah" lalu sesuaikan daftar nama di bawah.
const pilih = (o, daftar) => { for (const k of daftar) if (o && o[k] != null && o[k] !== "") return o[k]; };
const angka = v => {
  if (typeof v === "number") return Math.max(0, Math.floor(v) || 0);
  let s = String(v ?? "0").replace(/[^\d.,]/g, "");
  if (/^\d{1,3}(\.\d{3})+(,\d+)?$/.test(s)) s = s.replace(/\./g, "").replace(",", ".");   // "10.000" / "1.250.000,50"
  else if (/^\d{1,3}(,\d{3})+(\.\d+)?$/.test(s)) s = s.replace(/,/g, "");                 // "10,000.50"
  else s = s.replace(",", ".");
  return Math.max(0, Math.floor(Number(s)) || 0);
};

async function normalisasi(sumber, p) {
  if (p && typeof p.data === "object" && p.data) p = { ...p, ...p.data };
  let amount, nama, pesan, id, tes = false;
  if (sumber === "saweria") {
    if (p.type && p.type !== "donation") return null;
    amount = angka(pilih(p, ["amount_raw", "amount"]));
    nama = pilih(p, ["donator_name", "name"]);
    pesan = pilih(p, ["message"]);
    id = pilih(p, ["id"]);
    tes = typeof id === "string" && id.startsWith("00000000");
  } else {
    amount = angka(pilih(p, ["amount_settled", "amount_net", "amount", "total", "nominal", "price"]));
    nama = pilih(p, ["supporter", "supporter_name", "donator_name", "name", "username"]);
    pesan = pilih(p, ["message", "note", "donation_message"]);
    id = pilih(p, ["id", "donation_id", "transaction_id", "order_id", "invoice"]);
    tes = p.test === true || p.is_test === true;
  }
  if (amount <= 0) return null;
  nama = bersih(nama, 40) || "Anonim";
  pesan = bersih(pesan, 200);
  if (!id) id = await sha(`${sumber}|${nama}|${amount}|${pesan}|${p.created_at ?? ""}`);
  return { id: `${sumber}:${bersih(id, 120)}`, sumber, amount, nama, pesan, tes };
}

// ---------- webhook masuk ----------
async function webhook(env, sumber, request, gameTarget) {
  const games = daftarGame(env);
  const target = gameTarget ? (games[gameTarget] ? [gameTarget] : []) : Object.keys(games);
  if (!target.length) return json({ ok: false, error: "game_tidak_ada" }, 404);
  let p;
  try { p = await request.json(); } catch { return json({ ok: false, error: "json_rusak" }, 400); }
  const now = Date.now();
  await env.DB.prepare("INSERT INTO mentah (sumber, waktu, isi) VALUES (?,?,?)")
    .bind(sumber, now, JSON.stringify(p).slice(0, 4000)).run();
  await env.DB.prepare("DELETE FROM mentah WHERE n <= (SELECT MAX(n) FROM mentah) - 50").run();

  const d = await normalisasi(sumber, p);
  if (!d) return json({ ok: true, diabaikan: true });          // 200 supaya tombol tes di dashboard hijau
  await env.DB.batch(target.map(g => env.DB.prepare(
    "INSERT OR IGNORE INTO donasi (game, id, sumber, amount, username, message, tes, created_at) VALUES (?,?,?,?,?,?,?,?)"
  ).bind(g, d.id, d.sumber, d.amount, d.nama, d.pesan, d.tes ? 1 : 0, now)));
  return json({ ok: true, game: target.length });
}

// ---------- API untuk game ----------
async function tarik(env, game, body) {
  const limit = Math.min(Math.max(parseInt(body.limit) || 10, 1), MAKS_TARIK);
  const now = Date.now(), token = crypto.randomUUID();
  const r = await env.DB.prepare(
    `UPDATE donasi SET lease_token = ?1, lease_until = ?2, attempts = attempts + 1
       WHERE id IN (SELECT id FROM donasi
                    WHERE game = ?5 AND status = 'pending' AND (lease_until IS NULL OR lease_until < ?3)
                    ORDER BY created_at LIMIT ?4) AND game = ?5
     RETURNING id, amount, username, message, tes, lease_token`
  ).bind(token, now + LEASE_MS, now, limit, game).all();
  const items = (r.results || []).map(x => ({
    id: x.id, leaseToken: x.lease_token, amount: x.amount,
    username: x.username, message: x.message, tes: x.tes === 1,
  }));
  return json({ ok: true, items });
}

async function ack(env, game, body) {
  const now = Date.now();
  const stmts = [];
  for (const it of Array.isArray(body.items) ? body.items : []) {
    if (!it || typeof it.id !== "string" || typeof it.leaseToken !== "string") continue;
    if (it.status === "done") {
      stmts.push(env.DB.prepare(
        "UPDATE donasi SET status='done', done_at=?1, lease_until=NULL WHERE game=?4 AND id=?2 AND lease_token=?3 AND status='pending'"
      ).bind(now, it.id, it.leaseToken, game));
    } else {                                                     // failed: coba lagi setelah jeda singkat
      stmts.push(env.DB.prepare(
        `UPDATE donasi SET status = CASE WHEN attempts >= ?1 THEN 'dead' ELSE 'pending' END,
                           lease_until = ?2, lease_token = NULL
         WHERE game=?5 AND id=?3 AND lease_token=?4 AND status='pending'`
      ).bind(MAKS_COBA, now + 15_000, it.id, it.leaseToken, game));
    }
  }
  if (stmts.length) await env.DB.batch(stmts);
  return json({ ok: true });
}

async function info(env, game, origin) {
  const now = Date.now();
  const a = await env.DB.prepare(
    "SELECT SUM(CASE WHEN lease_until IS NULL OR lease_until < ?2 THEN 1 ELSE 0 END) baru, SUM(CASE WHEN lease_until >= ?2 THEN 1 ELSE 0 END) dipinjam FROM donasi WHERE game=?1 AND status='pending'"
  ).bind(game, now).first();
  const t = await env.DB.prepare("SELECT MAX(created_at) t FROM donasi WHERE game=?").bind(game).first();
  return json({
    ok: true,
    game,
    webhook: {
      saweria: `${origin}/hook/${env.WEBHOOK_SECRET}/${game}/saweria`,
      sociabuzz: `${origin}/hook/${env.WEBHOOK_SECRET}/${game}/sociabuzz`,
    },
    antre: { baru: a?.baru ?? 0, dipinjam: a?.dipinjam ?? 0 },
    terakhirMasuk: Math.floor((t?.t ?? 0) / 1000),
  });
}

const SUMBER = new Set(["saweria", "sociabuzz"]);

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const parts = url.pathname.split("/").filter(Boolean);

    if (request.method === "POST" && parts[0] === "hook" && (parts.length === 3 || parts.length === 4)) {
      if (!sama(parts[1], env.WEBHOOK_SECRET)) return json({ ok: false, error: "unauthorized" }, 401);
      const sumber = parts[parts.length - 1];
      if (!SUMBER.has(sumber)) return json({ ok: false }, 404);
      return webhook(env, sumber, request, parts.length === 4 ? parts[2] : null);
    }

    if (request.method === "POST" && parts[0] === "api") {
      const auth = (request.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
      let game = null, place = "";                       // cek semua kunci (waktu konstan), tanpa berhenti di yang cocok
      for (const [nama, g] of Object.entries(daftarGame(env))) if (sama(auth, g.kunci)) { game = nama; place = g.place; }
      if (!game) return json({ ok: false, error: "unauthorized" }, 401);
      let body = {};
      try { body = await request.json(); } catch {}
      if (place && String(body.placeId ?? "") !== place) return json({ ok: false, error: "place_tidak_cocok" }, 403);
      if (parts[1] === "pull") return tarik(env, game, body);
      if (parts[1] === "ack") return ack(env, game, body);
      if (parts[1] === "info") return info(env, game, url.origin);
    }
    return json({ ok: false, error: "tidak_ada" }, 404);
  },
};
