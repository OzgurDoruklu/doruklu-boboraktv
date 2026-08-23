/**
 * Playlist yönetimi — telefondan ekleme/düzenleme/silme.
 *
 * `playlists` RLS'i satır bazlı (`auth.uid() = user_id`), dolayısıyla istemci
 * doğrudan CRUD yapabiliyor. `user_id` gönderilmiyor: sütunun DB varsayılanı
 * `auth.uid()` (bkz. 20260817213000_playlists_user_id_default.sql).
 *
 * ⚠️ `url` alanı abonelik kullanıcı adı + şifresi taşır.
 *    - Varsayılan olarak MASKELİ gösteriliyor
 *    - console.log'lanmıyor
 *    - Hiçbir zaman bir <a href> içine konmuyor (Referer sızıntısı)
 */
import { supabase } from './auth.js';
import { esc, adresiMaskele, gecerliPlaylistAdresi, bildir, tarihYaz } from './util.js';

let _liste = [];

export async function playlistleriYukle() {
    const kutu = document.getElementById('playlist-listesi');
    kutu.innerHTML = `<div class="bbk-bos">Yükleniyor…</div>`;

    const { data, error } = await supabase
        .from('playlists')
        .select('id, name, url, epg_url, updated_at')
        .order('created_at', { ascending: true });

    if (error) {
        console.error('[Playlist] Yüklenemedi:', error.message);
        kutu.innerHTML = `<div class="bbk-hata">Playlist'ler yüklenemedi: ${esc(error.message)}</div>`;
        return;
    }

    _liste = data || [];
    ciz();
}

function ciz() {
    const kutu = document.getElementById('playlist-listesi');

    if (_liste.length === 0) {
        kutu.innerHTML = `<div class="bbk-bos">
            Henüz playlist yok. Aşağıdaki formdan ekleyebilirsin —
            TV bir dahaki açılışında onu görecek.
        </div>`;
        return;
    }

    kutu.innerHTML = _liste.map((p) => `
        <div class="bbk-kart" data-id="${esc(p.id)}">
            <div class="bbk-kart-ust">
                <div class="bbk-kart-ad">${esc(p.name || 'İsimsiz playlist')}</div>
                <div class="bbk-kart-tarih">${tarihYaz(p.updated_at)}</div>
            </div>

            <div class="bbk-alan">
                <span class="bbk-etiket">M3U adresi</span>
                <div class="bbk-adres">
                    <code class="js-adres" data-acik="0">${esc(adresiMaskele(p.url))}</code>
                    <button class="bbk-link-btn js-goster" type="button">Göster</button>
                </div>
            </div>

            ${p.epg_url ? `
            <div class="bbk-alan">
                <span class="bbk-etiket">EPG adresi</span>
                <code>${esc(p.epg_url)}</code>
            </div>` : ''}

            <div class="bbk-kart-alt">
                <button class="bbk-link-btn js-duzenle" type="button">Düzenle</button>
                <button class="bbk-link-btn bbk-tehlike js-sil" type="button">Sil</button>
            </div>
        </div>
    `).join('');

    kutu.querySelectorAll('.bbk-kart').forEach(kart => {
        const id = kart.dataset.id;
        const kayit = _liste.find(x => String(x.id) === String(id));

        kart.querySelector('.js-goster').addEventListener('click', (e) => {
            const kod = kart.querySelector('.js-adres');
            const acik = kod.dataset.acik === '1';
            kod.textContent = acik ? adresiMaskele(kayit.url) : kayit.url;
            kod.dataset.acik = acik ? '0' : '1';
            e.target.textContent = acik ? 'Göster' : 'Gizle';
        });

        kart.querySelector('.js-duzenle').addEventListener('click', () => formaDoldur(kayit));
        kart.querySelector('.js-sil').addEventListener('click', () => sil(kayit));
    });
}

function formaDoldur(kayit) {
    document.getElementById('f-id').value = kayit.id;
    document.getElementById('f-ad').value = kayit.name || '';
    document.getElementById('f-url').value = kayit.url || '';
    document.getElementById('f-epg').value = kayit.epg_url || '';
    document.getElementById('form-baslik').textContent = 'Playlist düzenle';
    document.getElementById('f-iptal').style.display = 'inline-block';
    document.getElementById('playlist-formu').scrollIntoView({ behavior: 'smooth' });
}

export function formuTemizle() {
    document.getElementById('playlist-formu').reset();
    document.getElementById('f-id').value = '';
    document.getElementById('form-baslik').textContent = 'Yeni playlist ekle';
    document.getElementById('f-iptal').style.display = 'none';
}

async function sil(kayit) {
    const ad = kayit.name || 'bu playlist';
    if (!confirm(`"${ad}" silinecek. Emin misin?`)) return;

    const { error } = await supabase.from('playlists').delete().eq('id', kayit.id);
    if (error) {
        bildir('Silinemedi: ' + error.message);
        return;
    }
    bildir('Playlist silindi.', 'success');
    await playlistleriYukle();
}

export async function formuGonder(e) {
    e.preventDefault();

    const id  = document.getElementById('f-id').value.trim();
    const ad  = document.getElementById('f-ad').value.trim();
    const url = document.getElementById('f-url').value.trim();
    const epg = document.getElementById('f-epg').value.trim();

    if (!gecerliPlaylistAdresi(url)) {
        bildir('M3U adresi http:// veya https:// ile başlamalı.');
        return;
    }
    if (epg && !gecerliPlaylistAdresi(epg)) {
        bildir('EPG adresi http:// veya https:// ile başlamalı.');
        return;
    }

    const kayit = { name: ad, url, epg_url: epg || null };
    // user_id BİLEREK gönderilmiyor — sütunun DB varsayılanı auth.uid()

    const { error } = id
        ? await supabase.from('playlists').update(kayit).eq('id', id)
        : await supabase.from('playlists').insert(kayit);

    if (error) {
        console.error('[Playlist] Kaydedilemedi:', error.message);
        bildir('Kaydedilemedi: ' + error.message);
        return;
    }

    bildir(id ? 'Playlist güncellendi.' : 'Playlist eklendi.', 'success');
    formuTemizle();
    await playlistleriYukle();
}
