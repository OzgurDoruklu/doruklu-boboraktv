/**
 * Boborak TV Web — güvenlik yardımcıları
 *
 * doruklu-cdn/util.js'in bilinçli kopyası. Ortak CDN'den import edilmedi çünkü
 * o dosya doruklu platformunun izin listesini taşıyor ve bu site o platformun
 * parçası değil. Kopya küçük; yanlış bağımlılıktan iyidir.
 */

/** innerHTML'e basılan HER kullanıcı verisi bundan geçmeli. */
export function esc(value) {
    return String(value ?? '').replace(/[&<>"']/g, (c) => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[c]));
}

/**
 * Playlist adresini görüntülemek için maskeler.
 *
 * Adres kullanıcı adı ve şifreyi YOLUNDA taşıyor
 * (`http://sunucu:port/movie/<kullanici>/<sifre>/<id>.mkv`). Sahibinin kendi
 * adresini görmesi normal, ama varsayılan olarak açık durmamalı: ekran
 * paylaşımı, omuz üstünden bakma ve ekran görüntüsü hep gerçek senaryolar.
 */
export function adresiMaskele(url) {
    const s = String(url ?? '');
    if (!s) return '';
    try {
        const u = new URL(s);
        const parcalar = u.pathname.split('/').filter(Boolean);
        const maskeli = parcalar.map((p, i) => (i === 0 ? p : '••••')).join('/');
        // Sorgu dizesi de gizleniyor ama VARLIĞI gösteriliyor: birçok sağlayıcı
        // `get.php?username=...&password=...` biçimini kullanıyor ve sessizce
        // düşürülürse kullanıcı adresini eksik kaydettiğini sanıyor.
        const sorgu = u.search ? '?••••' : '';
        return `${u.protocol}//${u.host}/${maskeli}${sorgu}`;
    } catch {
        // URL ayrıştırılamıyorsa hiç gösterme — yarım gösterip sızdırmaktan iyi
        return '••••••••';
    }
}

/** Playlist adresi için kabul edilebilir şema kontrolü. */
export function gecerliPlaylistAdresi(url) {
    try {
        const u = new URL(String(url).trim());
        return u.protocol === 'http:' || u.protocol === 'https:';
    } catch {
        return false;
    }
}

/** Epoch ms veya ISO metni → okunabilir tarih. */
export function tarihYaz(deger) {
    if (!deger) return '—';
    const d = typeof deger === 'number' ? new Date(deger) : new Date(String(deger));
    if (Number.isNaN(d.getTime())) return '—';
    return d.toLocaleDateString('tr-TR', { year: 'numeric', month: 'long', day: 'numeric' });
}

/** Basit bildirim. Sayfalarda #alert-box bekleniyor. */
export function bildir(mesaj, tur = 'error') {
    const el = document.getElementById('alert-box');
    if (!el) { console.log(`[${tur}] ${mesaj}`); return; }
    el.className = `alert ${tur} show`;
    el.textContent = mesaj;
    setTimeout(() => el.classList.remove('show'), 4000);
}
