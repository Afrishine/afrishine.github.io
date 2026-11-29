/* Afrishine Hub: a picture for every video, so shared links show the video's own thumbnail.
   - afVideoThumb(fileOrUrl): grabs one frame of a video and returns a small JPEG Blob.
   - afThumbUpload(blob): sends it to the media Worker, returns { url, key }.
   - New videos get their thumbnail when they are posted (app-features.js calls these).
   - Older videos of the SIGNED-IN member that have no thumbnail get one automatically (a few at a time, quietly).
   The share page (/api/share.js) already reads posts.thumbUrl. Load after the other scripts. */
(function () {
  'use strict';
  var WORKER = 'https://afrishine-media.usherluckyelie.workers.dev';
  var MEDIA = WORKER + '/media/';
  function curUser() { try { return (typeof currentFirebaseUser !== 'undefined' && currentFirebaseUser) || (typeof auth !== 'undefined' && auth && auth.currentUser) || null; } catch (e) { return null; } }
  function dbx() { try { return (typeof db !== 'undefined' && db) || null; } catch (e) { return null; } }

  window.afVideoThumb = function (src) {
    return new Promise(function (resolve, reject) {
      var made = typeof src !== 'string', url = made ? URL.createObjectURL(src) : src, v = document.createElement('video'), done = false, timer;
      function end(err, blob) {
        if (done) return; done = true; clearTimeout(timer);
        try { v.removeAttribute('src'); v.load(); } catch (e) { }
        if (made) { try { URL.revokeObjectURL(url); } catch (e) { } }
        if (err) reject(err); else resolve(blob);
      }
      v.muted = true; v.playsInline = true; v.preload = 'auto';
      if (!made) v.crossOrigin = 'anonymous';
      v.addEventListener('error', function () { end(new Error('video not readable')); });
      v.addEventListener('loadedmetadata', function () {
        var d = v.duration; var t = (isFinite(d) && d > 0) ? Math.min(1, d * 0.25) : 0.1;
        try { v.currentTime = t; } catch (e) { end(e); }
      });
      v.addEventListener('seeked', function () {
        try {
          var w = v.videoWidth, h = v.videoHeight; if (!w || !h) return end(new Error('no frame'));
          var s = Math.min(1, 720 / Math.max(w, h)), c = document.createElement('canvas');
          c.width = Math.round(w * s); c.height = Math.round(h * s);
          c.getContext('2d').drawImage(v, 0, 0, c.width, c.height);
          c.toBlob(function (b) { if (b) end(null, b); else end(new Error('no image')); }, 'image/jpeg', 0.8);
        } catch (e) { end(e); }
      });
      timer = setTimeout(function () { end(new Error('timeout')); }, 15000);
      v.src = url;
    });
  };

  window.afThumbUpload = function (blob) {
    var u = curUser(); if (!u) return Promise.reject(new Error('not signed in'));
    return u.getIdToken().then(function (tok) {
      return fetch(WORKER + '/upload?filename=' + encodeURIComponent('thumb.jpg'), { method: 'POST', headers: { Authorization: 'Bearer ' + tok, 'Content-Type': 'image/jpeg' }, body: blob });
    }).then(function (r) { return r.json().catch(function () { return {}; }).then(function (d) { if (!r.ok || !d.success || !d.url) throw new Error('thumb upload failed'); return { url: d.url, key: d.key }; }); });
  };

  /* ---- older videos of the signed-in member: add the missing thumbnail ---- */
  var running = false;
  function backfill() {
    var u = curUser(), d = dbx(); if (!u || !d || running) return;
    try { if (localStorage.getItem('afThumbFill_' + u.uid) === new Date().toDateString()) return; } catch (e) { }
    running = true;
    d.collection('posts').where('uid', '==', u.uid).limit(60).get().then(function (snap) {
      var todo = snap.docs.filter(function (x) { var p = x.data(); return p.type === 'video' && !p.thumbUrl && typeof p.mediaUrl === 'string' && p.mediaUrl.indexOf(MEDIA) === 0 && p.visibility !== 'private'; }).slice(0, 5);
      var chain = Promise.resolve();
      todo.forEach(function (x) {
        chain = chain.then(function () {
          return window.afVideoThumb(x.data().mediaUrl).then(window.afThumbUpload).then(function (t) {
            return d.collection('posts').doc(x.id).update({ thumbUrl: t.url, thumbKey: t.key });
          }).catch(function () { });
        });
      });
      return chain;
    }).catch(function () { }).then(function () {
      running = false;
      try { localStorage.setItem('afThumbFill_' + u.uid, new Date().toDateString()); } catch (e) { }
    });
  }
  function start() {
    var go = function () { setTimeout(backfill, 6000); };
    try { if (typeof auth !== 'undefined' && auth && auth.onAuthStateChanged) { auth.onAuthStateChanged(function (u) { if (u) go(); }); return; } } catch (e) { }
    setTimeout(backfill, 8000);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
