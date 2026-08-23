/**
 * Boborak TV Web — oturum yönetimi
 *
 * Doruklu platformunun SSO'sundan BAĞIMSIZ. Burada token relay yok, izin
 * listesi yok: tek origin, tek Supabase projesi, standart Google OAuth.
 *
 * Ama doruklu tarafında acıyla öğrenilen iki kural burada da geçerli
 * (bkz. memory/auth-oturum-tuzaklari.md):
 *   1. `detectSessionInUrl` asenkron çalışır → tek seferlik getSession()
 *      OAuth dönüşünde null görebilir. onAuthStateChange şart.
 *   2. OAuth fragment'i işlenirken sayfaya dokunma (reload/hash temizliği).
 */
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { SUPABASE_URL, SUPABASE_ANON_KEY, yapilandirmaEksik } from './config.js';
import { esc } from './util.js';

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    auth: {
        autoRefreshToken: true,
        persistSession: true,
        detectSessionInUrl: true
    }
});

const oauthDonusu = () => /[#&](access_token|error|error_description)=/.test(window.location.hash);

/**
 * Oturumu güvenilir biçimde çözer.
 * OAuth dönüşünde getSession() henüz null dönebileceği için kısa bir pencere tanıyor.
 */
export async function oturumuCoz() {
    let { data: { session } } = await supabase.auth.getSession();
    if (session) return session;

    if (!oauthDonusu()) return null;

    // Fragment işleniyor olabilir — 3 sn'lik pencerede yeniden yokla
    for (let i = 0; i < 12; i++) {
        await new Promise(r => setTimeout(r, 250));
        ({ data: { session } } = await supabase.auth.getSession());
        if (session) return session;
    }
    console.warn('[Auth] OAuth dönüşü algılandı ama oturum kurulamadı.');
    return null;
}

export async function girisYap() {
    // Kullanıcıyı geldiği sayfaya geri getir
    const geriDon = window.location.origin + window.location.pathname;
    const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: { redirectTo: geriDon }
    });
    if (error) console.error('[Auth] Giriş başlatılamadı:', error);
}

export async function cikisYap() {
    try {
        await supabase.auth.signOut();   // varsayılan kapsam 'global'
    } catch (err) {
        console.warn('[Auth] signOut sunucuya ulaşamadı:', err);
    }
    window.location.href = '/';
}

/**
 * Sayfa iskeletini kurar: header, giriş ekranı, oturum varsa içeriği açar.
 * @param {Object} o
 * @param {string} o.baslik  Header'da görünecek bölüm adı
 * @param {Function} o.hazir Oturum varsa çağrılır: (session) => Promise<void>
 * @param {boolean} o.girisSart false ise oturumsuz da içerik gösterilir (eşleştirme sayfası)
 */
export async function sayfayiBaslat({ baslik = '', hazir = null, girisSart = true } = {}) {
    if (yapilandirmaEksik()) {
        gosterKurulumUyarisi();
        return;
    }

    basligiCiz(baslik);

    const spinner = document.getElementById('loading-spinner');
    const girisEkrani = document.getElementById('auth-screen');
    const icerik = document.getElementById('app-screen');

    // Oturum sonradan gelirse de yakala (OAuth fragment yarışı)
    let islendi = false;
    const devam = async (session) => {
        if (islendi) return;
        islendi = true;
        if (spinner) spinner.style.display = 'none';
        if (girisEkrani) girisEkrani.style.display = 'none';
        if (icerik) icerik.style.display = 'block';
        kullaniciRozeti(session.user);
        if (hazir) await hazir(session);
    };

    supabase.auth.onAuthStateChange((event, session) => {
        if (session && !islendi && ['SIGNED_IN', 'INITIAL_SESSION', 'TOKEN_REFRESHED'].includes(event)) {
            devam(session);
        }
    });

    const session = await oturumuCoz();
    if (session) { await devam(session); return; }
    if (islendi) return;

    if (spinner) spinner.style.display = 'none';

    if (!girisSart) {
        if (icerik) icerik.style.display = 'block';
        if (hazir) await hazir(null);
        return;
    }

    if (girisEkrani) girisEkrani.style.display = 'flex';
    const btn = document.getElementById('google-btn');
    if (btn) btn.onclick = girisYap;
}

function basligiCiz(baslik) {
    if (document.getElementById('bbk-header')) return;
    document.body.insertAdjacentHTML('afterbegin', `
        <header id="bbk-header">
            <a href="/" class="bbk-logo">
                <span class="bbk-mark">▶</span>
                <span>BOBORAK <span class="bbk-sub">${esc(baslik)}</span></span>
            </a>
            <nav class="bbk-nav">
                <a href="/">Playlist'ler</a>
                <a href="/abonelik/">Abonelik</a>
                <span id="bbk-user"></span>
            </nav>
        </header>
    `);
}

function kullaniciRozeti(user) {
    const yuva = document.getElementById('bbk-user');
    if (!yuva || !user) return;
    const ad = user.user_metadata?.full_name || user.email || 'Kullanıcı';
    yuva.innerHTML = `
        <span class="bbk-user-name" title="${esc(user.email || '')}">${esc(ad)}</span>
        <button id="bbk-logout" class="bbk-link-btn">Çıkış</button>
    `;
    document.getElementById('bbk-logout').addEventListener('click', cikisYap);
}

function gosterKurulumUyarisi() {
    document.body.innerHTML = `
        <div class="bbk-kurulum">
            <h1>Kurulum tamamlanmamış</h1>
            <p><code>js/config.js</code> içindeki <code>SUPABASE_ANON_KEY</code> hâlâ
            yer tutucu değerde. Supabase panosundan (Settings → API) <em>anon / public</em>
            anahtarını kopyalayıp oraya yaz ve tekrar yayınla.</p>
            <p class="bbk-not">Bu anahtar tasarım gereği public'tir; güvenlik RLS'ten gelir.</p>
        </div>
    `;
}
