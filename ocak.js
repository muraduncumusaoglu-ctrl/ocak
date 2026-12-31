(() => {
  'use strict';
  const $ = id => document.getElementById(id), K = 'ocak_kurulum';
  const simge = navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
  const iphone = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const destek = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
  let kayit = null, anahtar = '';

  const oku = () => { try { return JSON.parse(localStorage.getItem(K)) || null; } catch (e) { return null; } };
  const yaz = v => { try { localStorage.setItem(K, JSON.stringify(v)); } catch (e) { /* gizli pencere */ } };
  const goster = id => ['ekle', 'kur', 'ocak'].forEach(x => { $(x).hidden = x !== id; });

  /** Yapıştırılan yazıdan kat / depo / MGDY-Yönetim bağlantısını ayıklar. */
  function coz(metin) {
    const m = /https:\/\/script\.google\.com\/\S+/.exec(String(metin || ''));
    let u; try { u = new URL(m[0]); } catch (e) { throw new Error('Size gönderilen kat bağlantısını yapıştırın.'); }
    const y = /^\/macros\/(?:u\/\d+\/)?s\/([\w-]+)\/exec$/.exec(u.pathname), q = k => (u.searchParams.get(k) || '').trim();
    if (!y) throw new Error('Bu bağlantı eksik ya da yanlış. Yöneticinizden yenisini isteyin.');
    if (q('yonetici')) throw new Error('Yönetici bağlantısı burada kullanılmaz.');
    const a = q('depo') ? { depo: q('depo') } : q('rol') && q('kod') ? { rol: q('rol'), kod: q('kod') } : q('kat') && q('kod') ? { kod: q('kod') } : null;
    if (!a) throw new Error('Bu bağlantı bir kata ait değil. Kat bağlantınızı yapıştırın.');
    return { adres: 'https://script.google.com/macros/s/' + y[1] + '/exec', url: u.href, a, kat: q('kat') };
  }
  async function sor(adres, veri) {
    let r;
    try { r = await (await fetch(adres, { method: 'POST', body: JSON.stringify(veri), credentials: 'omit' })).json(); }
    catch (e) { throw new Error('Ocak\'a ulaşılamadı. İnternetinizi kontrol edip yeniden deneyin.'); }
    if (!r.ok) throw new Error(r.hata || 'Olmadı, yeniden deneyin.');
    return r;
  }
  const bayt = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
  const ayni = (x, k) => { const o = x && x.options && x.options.applicationServerKey; return !o || String(new Uint8Array(o)) === String(bayt(k)); };

  /** Telefonu bildirim için kaydeder. İzin istenmiş olmalı. */
  async function abone(b, kod) {
    anahtar = anahtar || (await sor(b.adres, { is: 'anahtar' })).k;
    const sw = kayit || await navigator.serviceWorker.ready;
    let s = await sw.pushManager.getSubscription();
    if (s && !ayni(s, anahtar)) { await s.unsubscribe(); s = null; }
    if (!s) s = await sw.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bayt(anahtar) });
    const r = await sor(b.adres, { is: 'kur', a: b.a, kat: b.kat, kod, abone: s.toJSON() });
    return { ad: r.ad, uc: s.endpoint };
  }
  function zil() {
    const acik = destek && Notification.permission === 'granted' && (oku() || {}).uc;
    $('zil').textContent = acik ? '🔔 Açık' : '🔕 Bildirimi aç';
    $('zil').className = acik ? '' : 'kapali';
  }
  function ocakAc() {
    const v = oku();
    $('kim').textContent = v.ad || 'Ocak'; $('safari').href = v.b.url;
    if ($('cerceve').src !== v.b.url) $('cerceve').src = v.b.url;
    goster('ocak'); zil();
  }
  function kurAc() {
    const v = oku();
    $('bag').value = v ? v.b.url : ''; $('kod').value = v ? v.kod : ''; $('vaz').hidden = !v; $('hata').textContent = '';
    goster('kur');
  }
  function hata(e, alan) {
    $('hata').textContent = e.message;
    ['bag', 'kod'].forEach(x => $(x).toggleAttribute('aria-invalid', false));
    if (alan) { $(alan).setAttribute('aria-invalid', 'true'); $(alan).focus(); }
  }

  $('form').addEventListener('submit', async e => {
    e.preventDefault(); hata({ message: '' });
    let b; try { b = coz($('bag').value); } catch (x) { hata(x, 'bag'); return; }
    const kod = $('kod').value.trim(); if (!/^\w{1,12}$/.test(kod)) { hata(new Error('Personel kodunuzu yazın.'), 'kod'); return; }
    if (!destek) { hata(new Error('Bu telefon bildirim almıyor. iOS 16.4 ya da üstü gerekir: Ayarlar › Genel › Yazılım Güncelleme.')); return; }
    const d = $('ac'); d.disabled = true; d.textContent = 'Açılıyor…';
    try {
      // izin, düğmeye basınca hemen istenir (iPhone başka türlü sormaz)
      if (await Notification.requestPermission() !== 'granted') throw new Error('Bildirim izni kapalı. Ayarlar › Bildirimler › Ocak bölümünden izin verin.');
      const r = await abone(b, kod);
      yaz({ b, kod, ad: r.ad, uc: r.uc }); ocakAc();
    } catch (x) { hata(x); } finally { d.disabled = false; d.textContent = 'Bildirimleri aç'; }
  });
  $('ayar').addEventListener('click', kurAc);
  $('vaz').addEventListener('click', ocakAc);
  $('zil').addEventListener('click', kurAc);

  /** Açılışta: telefon kaydı yenilenmişse Ocak'a sessizce bildirir. */
  async function tazele() {
    const v = oku(); if (!v || !destek || Notification.permission !== 'granted') return;
    try {
      const s = await (kayit || await navigator.serviceWorker.ready).pushManager.getSubscription();
      if (s && s.endpoint === v.uc) return;
      const r = await abone(v.b, v.kod); yaz({ ...v, ad: r.ad, uc: r.uc }); zil();
    } catch (e) { yaz({ ...v, uc: '' }); zil(); }
  }
  (async () => {
    if (iphone && !simge) { goster('ekle'); return; }
    if (oku()) ocakAc(); else kurAc();
    if ('serviceWorker' in navigator) { try { await navigator.serviceWorker.register('sw.js'); kayit = await navigator.serviceWorker.ready; } catch (e) { /* bildirim açılınca yeniden denenir */ } }
    tazele();
  })();
})();
