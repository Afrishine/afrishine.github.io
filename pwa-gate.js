/* Afrishine Hub - PWA install button (Android/Chrome) + iPhone "Add to Home Screen" hint.
   Nothing else is changed: Talent Hub, Marketplace, Wallet, Inbox and the rest keep working in Afrishine Hub as before.
   Only the Afrishine Skills services (Channel, E-Library share, Professional Services, Freelance, Community, Book a Service)
   ask for Pi Browser + Verified, exactly as they already do. */
(function () {
  'use strict';
  var SKILLS = 'https://afrishine-skills.vercel.app/';
  function inPi() { try { return !!window.Pi || /PiBrowser/i.test(navigator.userAgent || ''); } catch (e) { return false; } }
  function onSkills() { return /^afrishine-skills/i.test(location.hostname) || !!window.AF_SKILLS; }
  function active() { return !inPi() && !onSkills(); }

  /* ---------- 3. install button (Chrome/Android) + iPhone hint ---------- */
  var deferred = null;
  window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); deferred = e; showInstall(); });
  window.addEventListener('appinstalled', function () { var b = document.getElementById('afInstallBtn'); if (b) b.remove(); });
  function standalone() { return (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || window.navigator.standalone === true; }
  function dismissed() { try { return localStorage.getItem('afInstallDismissed') === '1'; } catch (e) { return false; } }
  function showInstall() {
    if (standalone() || inPi() || onSkills() || dismissed() || document.getElementById('afInstallBtn')) return;
    var ios = /iphone|ipad|ipod/i.test(navigator.userAgent) && !deferred;
    var b = document.createElement('div'); b.id = 'afInstallBtn'; b.setAttribute('data-afg-skip', '1');
    b.style.cssText = 'position:fixed;left:12px;right:12px;bottom:76px;z-index:9000;background:#10131c;color:#fff;border:1px solid #d4a62a;border-radius:14px;padding:11px 12px;display:flex;align-items:center;gap:10px;font-size:14px;max-width:460px;margin:0 auto';
    b.innerHTML = '<span style="flex:1">' + (ios ? 'Install: tap <b>Share</b> then <b>Add to Home Screen</b>' : 'Install Afrishine Hub on your phone') + '</span>' +
      (ios ? '' : '<button type="button" id="afInstallGo" style="background:#d4a62a;color:#111;border:0;border-radius:10px;padding:8px 12px;font-weight:700">Install</button>') +
      '<button type="button" id="afInstallX" aria-label="Close" style="background:none;border:0;color:#fff;font-size:18px">×</button>';
    document.body.appendChild(b);
    var go = b.querySelector('#afInstallGo');
    if (go) go.addEventListener('click', function () { if (!deferred) return; deferred.prompt(); deferred.userChoice.then(function () { deferred = null; b.remove(); }); });
    b.querySelector('#afInstallX').addEventListener('click', function () { try { localStorage.setItem('afInstallDismissed', '1'); } catch (e) { } b.remove(); });
  }

  function init() {
    if (/iphone|ipad|ipod/i.test(navigator.userAgent)) setTimeout(showInstall, 4000);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
