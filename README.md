# Gold Worker multi-game (pengganti Saltoria Gold Hub)

Isi repo GitHub cukup 2 file: wrangler.toml dan src/worker.js.
schema.sql dijalankan sekali di Cloudflare D1 > Console (satu perintah per kali).

Secret di Cloudflare (Settings > Variables and Secrets, tipe Secret):
  WEBHOOK_SECRET = teks acak (masuk URL webhook)
  GAMES = {"nama-game":"kunci-32-karakter", "nama-lain":{"k":"kunci","p":"PlaceId"}}
          nama: huruf/angka/_/-  |  kunci minimal 16 karakter, beda tiap game  |  p (PlaceId) opsional

Tiap game Roblox, ServerScriptService > SaltoriaSSS > Systems > Saweria > RahasiaGold:
  return { Token = "<kunci game ini>", Hub = "https://<worker>.workers.dev", WorkerUrl = "", Kunci = "" }
Webhook diambil dari panel Admin > DONASI > CEK STATUS (server live, sebagai Owner), atau tulis sendiri:
  https://<worker>.workers.dev/hook/<WEBHOOK_SECRET>/<nama-game>/saweria   (atau /sociabuzz)
Tanpa nama game (/hook/<WEBHOOK_SECRET>/saweria) = donasi disalin ke SEMUA game.
