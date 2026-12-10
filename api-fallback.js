// api-fallback.js - some networks (e.g. Airtel-Tigo) cannot reach *.vercel.app, so calls to /api/... fail with "Failed to fetch".
// This tries the normal way first (short timeout); if it fails, the same call goes through the Cloudflare Worker, which forwards it to
// Vercel. After one failure the app uses the Worker straight away for the rest of the session. Nothing else is changed.
(function () {
  'use strict';
  if (window.__afApiFallback || !window.fetch) return;
  window.__afApiFallback = true;
  var WORKER = 'https://afrishine-media.usherluckyelie.workers.dev';
  var NAMES = /^\/api\/(pi-a2u|pi-approve|pi-complete|pi-login|pi-verify|sec)(?:\/?$)/;
  var TIMEOUT = 4000, KEY = 'afApiViaWorker';
  var orig = window.fetch.bind(window);
  function sticky() { try { return sessionStorage.getItem(KEY) === '1'; } catch (e) { return false; } }
  function setSticky() { try { sessionStorage.setItem(KEY, '1'); } catch (e) {} }

  function target(input) {
    try {
      var u = new URL(typeof input === 'string' ? input : (input && input.url) || '', location.href);
      if (u.origin !== location.origin) return null;
      var m = NAMES.exec(u.pathname);
      return m ? WORKER + '/vapi/' + m[1] + u.search : null;
    } catch (e) { return null; }
  }
  function viaWorker(url, input, init) {
    var opts = init ? Object.assign({}, init) : {};
    if (!init && input && typeof input !== 'string') { // a Request object
      opts = { method: input.method, headers: input.headers, body: input.method === 'GET' || input.method === 'HEAD' ? undefined : input.clone().body };
    }
    delete opts.signal;
    return orig(url, opts);
  }
  window.fetch = function (input, init) {
    var url = target(input);
    if (!url) return orig(input, init);
    if (sticky()) return viaWorker(url, input, init);
    var ctl = typeof AbortController === 'function' ? new AbortController() : null, timer = null;
    var opts = init ? Object.assign({}, init) : undefined;
    var first;
    if (ctl && !(init && init.signal)) {
      opts = opts || {}; opts.signal = ctl.signal;
      timer = setTimeout(function () { try { ctl.abort(); } catch (e) {} }, TIMEOUT);
    }
    // a Request body can only be read once, so keep a copy for a possible retry
    var retryInput = (typeof input !== 'string' && input && input.clone) ? input.clone() : input;
    first = orig(input, opts);
    return first.then(function (r) { if (timer) clearTimeout(timer); return r; }, function (err) {
      if (timer) clearTimeout(timer);
      if (init && init.signal && init.signal.aborted) throw err;   // the app cancelled it on purpose
      setSticky();
      return viaWorker(url, retryInput, init);
    });
  };
})();
