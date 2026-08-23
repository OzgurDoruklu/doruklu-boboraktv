/**
 * Abonelik durumu — SALT OKUNUR.
 *
 * `subscriptions` tablosunda bilerek hiçbir yazma politikası yok: satırı
 * yalnızca service_role (Play Billing doğrulaması yapan Edge Function) yazar.
 * İstemciye insert/update hakkı verilirse kullanıcı kendini premium yapar.
 * Bu sayfa bu yüzden hiçbir şey yazmıyor, yalnızca gösteriyor.
 *
 * ⚠️ `claim_entitlement()` RPC'si BURADAN ÇAĞRILMIYOR. O fonksiyon bir
 *    `device_id` alıyor ve ilk çağrıda cihaz için deneme süresi başlatıyor.
 *    Web'den çağırmak `device_trials` tablosuna sahte bir cihaz kaydı düşürür
 *    ve kullanıcının gerçek TV'sindeki deneme hakkını etkileyebilir.
 *    Deneme süresi TV'nin işi; burası sadece abonelik satırını okur.
 */
import { supabase } from './auth.js';
import { esc, tarihYaz } from './util.js';

export async function abonelikDurumunuYukle() {
    const kutu = document.getElementById('abonelik-icerik');
    kutu.innerHTML = `<div class="bbk-bos">Yükleniyor…</div>`;

    const { data, error } = await supabase
        .from('subscriptions')
        .select('tier, expires_at, updated_at')
        .maybeSingle();

    if (error) {
        console.error('[Abonelik] Okunamadı:', error.message);
        kutu.innerHTML = `<div class="bbk-hata">Abonelik bilgisi okunamadı: ${esc(error.message)}</div>`;
        return;
    }

    const suresiDolmus = data?.expires_at ? new Date(data.expires_at) <= new Date() : false;
    const premium = data?.tier === 'premium' && !suresiDolmus;

    if (premium) {
        kutu.innerHTML = `
            <div class="bbk-kart bbk-premium">
                <div class="bbk-rozet">PREMIUM</div>
                <h2>Aboneliğin aktif</h2>
                <dl class="bbk-bilgi">
                    <dt>Paket</dt><dd>${esc(data.tier)}</dd>
                    <dt>Bitiş</dt><dd>${data.expires_at ? tarihYaz(data.expires_at) : 'Süresiz'}</dd>
                    <dt>Son güncelleme</dt><dd>${tarihYaz(data.updated_at)}</dd>
                </dl>
                <p class="bbk-not">Abonelik tüm TV'lerinde geçerli — aynı Google hesabıyla giriş yapman yeterli.</p>
            </div>`;
        return;
    }

    const baslik = suresiDolmus ? 'Aboneliğin sona ermiş' : 'Ücretsiz kullanımdasın';
    const aciklama = suresiDolmus
        ? `Aboneliğin ${tarihYaz(data.expires_at)} tarihinde sona erdi.`
        : 'Henüz bir abonelik kaydın yok.';

    kutu.innerHTML = `
        <div class="bbk-kart">
            <div class="bbk-rozet bbk-rozet-sonuk">ÜCRETSİZ</div>
            <h2>${esc(baslik)}</h2>
            <p>${esc(aciklama)}</p>
            <p class="bbk-not">
                Satın alma işlemi <strong>TV uygulamasından</strong> yapılır (Google Play üzerinden).
                Buradan abonelik başlatılamaz — ödeme doğrulaması sunucu tarafında yapıldığı için
                bu sayfa yalnızca durumu gösterir.
            </p>
            <p class="bbk-not">
                Deneme sürenin durumunu TV uygulamasında görebilirsin; deneme cihaz başına takip
                ediliyor, hesap başına değil.
            </p>
        </div>`;
}
