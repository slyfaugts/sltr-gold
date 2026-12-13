# Gold Worker (pengganti Saltoria Gold Hub)

## Pasang (sekali, ±10 menit)
npm i -g wrangler && wrangler login
wrangler d1 create sltr-gold            # salin database_id ke wrangler.toml
wrangler d1 execute sltr-gold --remote --file=schema.sql
wrangler secret put KUNCI               # isi bebas, panjang acak (untuk game)
wrangler secret put WEBHOOK_SECRET      # isi bebas, panjang acak (masuk URL webhook)
wrangler deploy

## Webhook (ganti <worker> dan <WEBHOOK_SECRET>)
Saweria   : https://<worker>.workers.dev/hook/<WEBHOOK_SECRET>/saweria
SociaBuzz : https://<worker>.workers.dev/hook/<WEBHOOK_SECRET>/sociabuzz

## Sisi game
RahasiaGold:  WorkerUrl = "https://<worker>.workers.dev"   Kunci = "<KUNCI>"   Token = ""
04_Fitur: Saweria = true     03_Produk: Saweria.Link = link donasi kamu
Game Settings > Security > Allow HTTP Requests = ON. Publish, buka di Roblox (bukan Play Studio).
Cek: wrangler d1 execute sltr-gold --remote --command "select * from donasi order by created_at desc limit 10"
