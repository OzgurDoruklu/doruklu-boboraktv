/**
 * TV eşleştirme (cihaz kodu) sayfası.
 *
 * AKIŞIN SAHİBİ BU SAYFA DEĞİL — `device-auth` Edge Function'ı. Buradaki tek iş,
 * QR'ı okuyan telefona düzgün bir karşılama göstermek ve Google'a gitmeden önce
 * kullanıcının ne yaptığını anlamasını sağlamak.
 *
 * Neden böyle: Supabase, functions alan adından HTML sunmuyor (content-type'ı
 * text/plain'e çeviriyor, CSP sandbox ekliyor). Bu yüzden karşılama sayfası
 * kaldırılmıştı. Artık statik bir alan adımız olduğu için geri geliyor.
 *
 * ⚠️ Eşleştirme jetonu (`t`) burada DOĞRULANMIYOR — doğrulanamaz da:
 *    `device_codes` tablosunda bilerek hiçbir RLS politikası yok, yani istemci
 *    tek satır bile göremez. Doğrulamayı Edge Function service_role ile yapıyor.
 *    Bu sayfa jetonu yalnızca taşıyor.
 */
import { DEVICE_AUTH_BASE } from './config.js';
import { esc } from './util.js';

export function eslestirmeyiKur() {
    const params = new URLSearchParams(window.location.search);
    const jeton = params.get('t') || '';

    const kutu = document.getElementById('pair-icerik');

    if (!jeton) {
        kutu.innerHTML = `
            <div class="bbk-bos">
                <h2>Eşleştirme bağlantısı eksik</h2>
                <p>Bu sayfaya TV'deki QR kodu okutarak gelmen gerekiyor.</p>
                <ol class="bbk-adimlar">
                    <li>TV'de Boborak TV'yi aç</li>
                    <li>Giriş ekranındaki QR kodu telefonunla okut</li>
                    <li>Açılan sayfada Google hesabınla giriş yap</li>
                </ol>
            </div>`;
        return;
    }

    // Jeton DOM'a basılmıyor; yalnızca hedef adreste taşınıyor.
    const hedef = `${DEVICE_AUTH_BASE}/?t=${encodeURIComponent(jeton)}`;

    kutu.innerHTML = `
        <div class="bbk-pair">
            <div class="bbk-tv-ikon">📺</div>
            <h2>TV'ye giriş yap</h2>
            <p>Google hesabınla giriş yaptığında televizyondaki Boborak TV
               oturumu otomatik açılacak. Playlist'lerin ve aboneliğin
               oraya taşınır.</p>
            <button id="pair-devam" class="primary-btn">Google ile devam et</button>
            <p class="bbk-not">Bağlantı 5 dakika geçerli. Süre dolduysa TV'de yeni bir QR oluştur.</p>
        </div>`;

    document.getElementById('pair-devam').addEventListener('click', () => {
        window.location.href = hedef;
    });
}

/** /pair/ok/ sayfası — Edge Function başarıyla bitirince buraya yönlendirilebilir. */
export function basariyiKur() {
    const kutu = document.getElementById('pair-icerik');
    kutu.innerHTML = `
        <div class="bbk-pair">
            <div class="bbk-tv-ikon">✅</div>
            <h2>Giriş tamamlandı</h2>
            <p>Televizyona dönebilirsin — oturum birkaç saniye içinde açılacak.</p>
            <p class="bbk-not">
                Playlist eklemek veya değiştirmek istersen
                <a href="/">playlist sayfasını</a> kullanabilirsin.
            </p>
        </div>`;
}
