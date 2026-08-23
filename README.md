# boboraktv.doruklu.com

Boborak TV'nin telefon/masaüstü yüzü. Üç iş yapar:

| Sayfa | Yol | Giriş | İş |
|---|---|---|---|
| Playlist yönetimi | `/` | gerekli | M3U ve EPG adreslerini ekle / düzenle / sil |
| TV eşleştirme | `/pair/?t=<jeton>` | **gerekmez** | QR'ı okuyan telefonu Google girişine yönlendirir |
| Abonelik | `/abonelik/` | gerekli | Abonelik durumunu gösterir (salt okunur) |
| Eşleştirme başarılı | `/pair/ok/` | gerekmez | Edge Function dönüşü için karşılama |

---

## ⚠️ Bu site doruklu SSO'sunun parçası DEĞİLDİR

Boborak **kendi Supabase projesini** kullanıyor (`rmbljfnrpufoivxmzqmk`),
doruklu platformununkini (`izwubhjhqbmnxpddjljr`) değil.

Refleksle `cdn.doruklu.com/auth.js` import edilirse kullanıcı **doruklu**
projesinde oturum açar; `auth.uid()` değeri TV uygulamasındaki `playlists`
satırlarının `user_id`'siyle eşleşmez. Giriş çalışır, sayfa açılır, ama
kullanıcı kendi playlist'lerini göremez — sessiz ve teşhisi zor bir hata.

Bu yüzden:

| Yapılır | Yapılmaz |
|---|---|
| `cdn.doruklu.com/style.css` (saf CSS) | `cdn.doruklu.com/auth.js` |
| Kendi `js/auth.js`'i | `cdn.doruklu.com/ui.js` |
| Kendi `js/util.js`'i | `cdn.doruklu.com/util.js` |
| — | `ALLOWED_ORIGINS`'e eklemek |

---

## Kurulum

### 1. Anon key

`js/config.js` içindeki `SUPABASE_ANON_KEY` yer tutucu durumda. Supabase panosu →
Settings → API → **anon / public** anahtarını oraya yaz.

Bu anahtar tasarım gereği public'tir; tarayıcıya inmek zorunda olduğu için
gizlenemez. Güvenliğin tamamı RLS'ten gelir:

- `playlists` → satır bazlı, `auth.uid() = user_id`
- `subscriptions` → yalnızca kendi satırını okur, **yazma politikası yok**
- `device_codes` → RLS açık, politika yok = istemci tek satır bile göremez

Gizli olan `service_role` anahtarıdır ve bu repoya **asla** girmez; yalnızca
Edge Function ortam değişkeninde durur.

### 2. GitHub Pages

Repo public olmalı (ücretsiz planda private repodan Pages yayınlanmaz).
Settings → Pages → branch `main`, klasör `/`, **Enforce HTTPS** işaretli.

### 3. DNS (GoDaddy)

```
boboraktv   CNAME   ozgurdoruklu.github.io
```

`CNAME` dosyası repoda duruyor — **silinirse site erişilemez hale gelir.**

### 4. Supabase yönlendirme izni

Supabase panosu → Authentication → URL Configuration → **Redirect URLs** listesine:

```
https://boboraktv.doruklu.com
https://boboraktv.doruklu.com/
https://boboraktv.doruklu.com/abonelik/
```

Bu adımı atlamak, girişten sonra kullanıcıyı sessizce Site URL'ye
(çoğunlukla `localhost:3000`) döndürür — belirti "giriş oldu ama geri gelmedi".

---

## Cihaz kodu akışı

Akışın sahibi bu site değil, `device-auth` Edge Function'ı. Site yalnızca
karşılama ekranı sunuyor:

```
TV  → POST /device-auth/start        → device_code + verification_url
TV  → QR olarak verification_url'i gösterir
Telefon → /pair/?t=<jeton>           → "Google ile devam et"  ← BU SİTE
        → /device-auth/?t=<jeton>    → 302 Google
        → /device-auth/callback/<j>  → sunucuda PKCE takası, refresh_token saklanır
TV  → POST /device-auth/poll         → refresh_token'ı tek kullanımlık teslim alır
```

Eşleştirme jetonu bu sayfada **doğrulanmıyor** — doğrulanamaz da: `device_codes`
tablosunda bilerek hiçbir RLS politikası yok. Doğrulamayı Edge Function
`service_role` ile yapıyor. Sayfa jetonu yalnızca taşıyor ve DOM'a basmıyor.

### İsteğe bağlı: QR'ı bu siteye yönlendirmek

Şu an QR doğrudan Edge Function'a gidiyor ve kullanıcı süslenmemiş bir
yönlendirme görüyor. Karşılama sayfasını devreye almak için Edge Function'da
tek satır değişir:

```ts
// supabase/functions/device-auth/index.ts — /start yanıtı
verification_url: `https://boboraktv.doruklu.com/pair/?t=${verifyToken}`,
```

Ve callback'in son satırı düz metin yerine yönlendirme yapabilir:

```ts
return Response.redirect('https://boboraktv.doruklu.com/pair/ok/', 302);
```

**TV uygulamasında değişiklik gerekmiyor** — TV zaten `verification_url`'i
ne gelirse onu QR'a basıyor. Yine de bu iki değişiklik Edge Function deploy'u
gerektirir ve eşleştirme akışının tamamını etkiler; ayrı bir adım olarak,
elle test edilerek yapılmalı.

---

## Güvenlik notları

- **Playlist adresi (`playlists.url`) abonelik kullanıcı adı ve şifresini yolunda taşır.**
  Sayfada varsayılan olarak maskeli gösteriliyor, `console.log`'lanmıyor, hiçbir
  zaman bir `<a href>` içine konmuyor. Bu repoya `*.m3u` girmesi `.gitignore` ile engelli.
- `claim_entitlement()` RPC'si bu siteden **çağrılmıyor**. O fonksiyon bir `device_id`
  alıp ilk çağrıda cihazın deneme süresini başlatıyor; web'den çağırmak `device_trials`
  tablosuna sahte kayıt düşürür. Deneme süresi TV'nin işi.
- Abonelik sayfası hiçbir şey yazmıyor. `subscriptions` tablosunda bilerek yazma
  politikası yok — satırı yalnızca Play Billing doğrulaması yapan `service_role` yazar.
- Sayfalarda `noindex, nofollow`; eşleştirme sayfalarında ayrıca `referrer: no-referrer`.

## Yapı

```
index.html            playlist yönetimi
pair/index.html       TV eşleştirme karşılaması
pair/ok/index.html    eşleştirme başarılı
abonelik/index.html   abonelik durumu
js/config.js          Supabase URL + anon key
js/auth.js            oturum (onAuthStateChange + OAuth yarış koruması)
js/util.js            esc / maskeleme / doğrulama
js/playlists.js       CRUD
js/abonelik.js        salt okunur durum
js/pair.js            eşleştirme ekranları
style.css             siteye özgü stiller
```
