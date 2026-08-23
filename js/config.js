/**
 * Boborak TV Web — Supabase yapılandırması
 *
 * ⚠️ BU PROJE DORUKLU PLATFORMUNDAN AYRIDIR.
 * Boborak kendi Supabase projesini kullanıyor. Doruklu'nun anon key'i buraya
 * KONULMAZ: kullanıcı doruklu projesinde oturum açarsa `auth.uid()` değeri
 * TV uygulamasındaki playlist satırlarının `user_id`'siyle eşleşmez —
 * giriş çalışır ama kullanıcı kendi playlist'lerini göremez.
 *
 * Aynı sebeple `cdn.doruklu.com/auth.js` ve `cdn.doruklu.com/ui.js` de
 * import EDİLMEZ (ikisi de doruklu projesinin client'ını kurar).
 * Yalnızca `style.css` ortak — o saf CSS, bağımlılık taşımıyor.
 */

export const SUPABASE_URL = 'https://rmbljfnrpufoivxmzqmk.supabase.co';

/**
 * Supabase "anon" (publishable) anahtarı.
 *
 * Bu değer tasarım gereği PUBLIC'tir — tarayıcıya inmek zorunda, gizlenemez.
 * Gizli olan `service_role` anahtarıdır ve o asla buraya yazılmaz; yalnızca
 * Edge Function'ların ortam değişkeninde durur.
 *
 * Güvenliğin tamamı RLS'ten gelir: bu anahtarla biri REST API'ye istek atsa
 * bile `playlists` satırları `auth.uid() = user_id` ile, `subscriptions`
 * "read own" ile, `device_codes` ise politikasız RLS ile kilitli.
 *
 * 👉 DOLDUR: değeri `D:\dev\boboraktv\local.properties` içindeki
 *    `supabase.anonKey` satırından ya da Supabase panosundan (Settings → API)
 *    kopyala. Bilerek boş bırakıldı — gitignore'lu bir dosyadan public bir
 *    repoya anahtar taşıma kararı senin olmalı.
 */
export const SUPABASE_ANON_KEY = 'BURAYA_ANON_KEY';

/** Yer tutucu tek yerde tanımlı — anahtarı değiştirirken kontrolü bozma riski olmasın. */
const YER_TUTUCU = 'BURAYA_' + 'ANON_KEY';

/** TV eşleştirmesini yürüten Edge Function. Cihaz kodu akışının sahibi burasıdır. */
export const DEVICE_AUTH_BASE = `${SUPABASE_URL}/functions/v1/device-auth`;

export function yapilandirmaEksik() {
    return !SUPABASE_ANON_KEY || SUPABASE_ANON_KEY === YER_TUTUCU;
}
