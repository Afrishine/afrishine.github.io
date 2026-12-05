/* Afrishine Skills - E-LIBRARY: category chips, search, course details, per-member progress and certificate.
   Uses the existing academyFiles (category "elibrary"). Optional extra fields set by an admin in "Edit details":
   subject, teacher, lessons (list). Progress is saved in skillsProgress/{uid}_{itemId}. */
(function () {
'use strict';
var AF = window.afSkills, AFA = window.afAcademy; if (!AF || !AFA) return;
AF.libraryReady = true;
var esc = AF.esc, $ = AF.$;
var SUBJECTS = ['AI & Innovation', 'Trading', 'Business', 'Technology', 'Finance', 'Creative Skills', 'General'];
var S = { q: '', sub: '', prog: {}, uid: '', mem: [], memAt: 0, own: {} };

function items() {
  var a = AFA.filesOf('elibrary').slice();
  return a.concat(S.mem).sort(function (x, y) { return (AF.ms(y.createdAt) || 0) - (AF.ms(x.createdAt) || 0); });
}
function loadMembers(force) {
  if (!force && S.memAt && Date.now() - S.memAt < 30000) return Promise.resolve();
  return AF.db().collection('skillsLibrary').orderBy('createdAt', 'desc').limit(200).get().then(function (snap) {
    S.mem = snap.docs.map(function (d) { var x = d.data(); x.id = d.id; x.member = true; x.category = 'elibrary'; return x; }); S.memAt = Date.now();
  }).catch(function () { });
}
function subjectOf(f) { return f.subject || 'General'; }
function lessonsOf(f) { return Array.isArray(f.lessons) ? f.lessons.filter(function (x) { return typeof x === 'string' && x.trim(); }).slice(0, 60) : []; }
function pid(uid, itemId) { return uid + '_' + itemId; }
function pctOf(f) { var p = S.prog[f.id]; return p ? Math.max(0, Math.min(100, Number(p.percent) || 0)) : 0; }
function done(f) { var p = S.prog[f.id]; return !!(p && p.status === 'completed'); }
function fileIcon(t) { return t === 'pdf' ? '📄' : t === 'video' ? '🎬' : '🖼️'; }


/* ---------- paid / free access ---------- */
var SKILLS_URL = 'https://afrishine-skills.vercel.app', COMMISSION = 0.05;
function piFmt(n) { return 'π ' + Number(n).toLocaleString('en-US', { maximumFractionDigits: 7 }); }
function isPaid(f) { return !!(f && f.member && f.access === 'paid' && Number(f.price) > 0); }
function postJson(url, data) {
  return fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) }).then(function (r) { return r.json().catch(function () { return {}; }).then(function (d) { if (!r.ok) throw new Error(d.error || 'Server error'); return d; }); });
}
function piIncomplete(payment) {
  var tx = payment && payment.transaction && payment.transaction.txid;
  if (payment && payment.identifier && tx) postJson('/api/pi-complete', { paymentId: payment.identifier, txid: tx }).catch(function () { });
}
function unlocked(f) { var me = AF.piUser(); return !isPaid(f) || !!(me && (me.uid === f.uid || S.own[f.id] === true)); }
function checkOwn(f) {                       // does this member already own the paid book?
  var me = AF.piUser(); if (!isPaid(f) || !me || me.uid === f.uid || S.own[f.id] !== undefined) return Promise.resolve();
  return AF.db().collection('skillsLibraryAccess').doc(me.uid + '_' + f.id).get().then(function (d) { S.own[f.id] = d.exists; }, function () { S.own[f.id] = false; });
}
function privateFile(f) {                    // the file link of a paid book lives in a protected document
  if (!isPaid(f)) return Promise.resolve(f);
  return AF.db().collection('skillsLibrary').doc(f.id).collection('private').doc('file').get().then(function (d) {
    var x = d.exists ? d.data() : null; if (!x || !x.fileUrl) throw new Error('locked');
    return Object.assign({}, f, { fileUrl: x.fileUrl });
  });
}

function loadProgress() {
  var u = AF.piUser();
  if (!u) { S.prog = {}; S.uid = ''; return Promise.resolve(); }
  if (S.uid === u.uid && S.loaded && Date.now() - S.loaded < 30000) return Promise.resolve();
  return AF.db().collection('skillsProgress').where('uid', '==', u.uid).limit(300).get().then(function (snap) {
    S.prog = {}; snap.docs.forEach(function (d) { var x = d.data(); if (x.itemId) S.prog[x.itemId] = x; });
    S.uid = u.uid; S.loaded = Date.now();
  }).catch(function () { });
}

function paint() {
  var box = $('acLibraryBody'); if (!box) return;
  if (!$('skLibList')) {
    box.innerHTML = '<div class="as-bar"><input id="skLibQ" type="search" placeholder="Search courses, guides, teachers…" aria-label="Search"><button type="button" class="as-sell" data-sk="lib-add">＋ Share</button></div><div id="skLibChips"></div><div id="skLibList"></div>';
    $('skLibQ').addEventListener('input', function () { S.q = this.value; paintList(); });
  }
  $('skLibList').innerHTML = '<p class="as-note">Loading…</p>';
  Promise.all([AFA.load(false), loadMembers(true), loadProgress()]).then(paintAll);
}
function paintAll() {
  var all = items(), subs = [], seen = {};
  all.forEach(function (f) { var s = subjectOf(f); if (!seen[s]) { seen[s] = 1; subs.push({ id: s, name: s }); } });
  var mine = all.filter(function (f) { return S.prog[f.id]; }).length;
  var cs = subs.slice(); if (mine) cs.unshift({ id: '__mine', name: 'My learning', icon: '🎓' });
  $('skLibChips').innerHTML = all.length ? AF.chips(cs, S.sub, 'lib-chip', 'All') : '';
  paintList();
}
function paintList() {
  var host = $('skLibList'); if (!host) return;
  var all = items(), q = S.q.toLowerCase();
  var list = all.filter(function (f) {
    if (S.sub === '__mine') { if (!S.prog[f.id]) return false; } else if (S.sub && subjectOf(f) !== S.sub) return false;
    return !q || (f.title + ' ' + (f.description || '') + ' ' + (f.teacher || '') + ' ' + subjectOf(f)).toLowerCase().indexOf(q) >= 0;
  });
  if (!all.length) { host.innerHTML = AF.empty('📖', 'Coming soon', 'Books and guides will appear here as soon as they are added. Verified members can tap ＋ Share.'); return; }
  if (!list.length) { host.innerHTML = AF.empty('🔎', 'No match', 'Try another word or category.'); return; }
  host.innerHTML = list.map(function (f) {
    var p = pctOf(f), has = !!S.prog[f.id];
    return '<button type="button" class="sk-row" data-sk="lib-open" data-id="' + esc(f.id) + '"><span class="sk-row-ico">' + (f.coverUrl ? '<img src="' + esc(f.coverUrl) + '" alt="" loading="lazy">' : fileIcon(f.fileType)) + '</span><span class="sk-row-main"><b>' + esc(f.title) + '</b><small>' + esc(subjectOf(f)) + (f.teacher ? ' · ' + esc(f.teacher) : '') + '</small>' +
      (has ? '<span class="sk-bar"><i style="width:' + p + '%"></i></span>' : '<small>' + esc(AF.snip(f.description, 80)) + '</small>') + '</span>' +
      '<span class="sk-pill ' + (done(f) ? 'ok' : has ? 'go' : '') + '">' + (done(f) ? '✓ Done' : has ? p + '%' : isPaid(f) ? '🔒 ' + piFmt(f.price) : f.member ? 'Free' : 'Open') + '</span></button>';
  }).join('');
}
AF.on('lib-chip', function (el) { S.sub = el.getAttribute('data-id') || ''; paintAll(); });

/* ---------- course sheet ---------- */
function find(id) { return items().filter(function (f) { return f.id === id; })[0]; }
function openItem(id, again) {
  var f = find(id); if (!f) return;
  if (isPaid(f) && !again && S.own[f.id] === undefined && AF.piUser()) { checkOwn(f).then(function () { openItem(id, true); }); return; }
  var ls = unlocked(f) ? lessonsOf(f) : [], p = S.prog[f.id], doneIdx = (p && p.done) || [], pc = pctOf(f), has = !!p;
  var h = '<h3>' + esc(f.title) + '</h3><div class="sk-meta"><span class="sk-tag">' + esc(subjectOf(f)) + '</span>' + (f.teacher ? '<span class="sk-tag">👤 ' + esc(f.teacher) + '</span>' : '') + (f.member && f.ownerName ? '<span class="sk-tag sk-who" data-sk="member" data-id="' + esc(f.uid) + '">✓ Shared by <b data-live-name="' + esc(f.uid) + '">' + esc(f.ownerName) + '</b></span>' : '') + '<span class="sk-tag">' + fileIcon(f.fileType) + ' ' + esc(f.fileType || 'file') + '</span></div>';
  if (f.coverUrl) h += '<img class="sk-cover" src="' + esc(f.coverUrl) + '" alt="">';
  h += '<p class="as-desc">' + esc(f.description || 'No description yet.') + '</p>';
  if (ls.length) h += '<div class="sk-lessons"><b>Lessons (' + ls.length + ')</b>' + ls.map(function (t, i) { var on = doneIdx.indexOf(i) >= 0; return '<button type="button" class="sk-lesson' + (on ? ' on' : '') + '" data-sk="lib-lesson" data-id="' + esc(f.id) + '" data-i="' + i + '"><span>' + (on ? '✓' : (i + 1)) + '</span>' + esc(t) + '</button>'; }).join('') + '</div>';
  if (has || ls.length) h += '<div class="sk-bar big"><i style="width:' + pc + '%"></i></div><p class="as-note" style="margin:0">' + (done(f) ? 'Completed 🎉' : pc + '% complete') + '</p>';
  var lock = isPaid(f) && !unlocked(f);
  if (f.member) h = h.replace('</span></div>', '</span><span class="sk-tag">' + (isPaid(f) ? '💰 ' + piFmt(f.price) : '🆓 Free') + '</span></div>');
  if (lock) {
    h += '<p class="as-note" style="margin:0">🔒 This is a paid resource. Pay once with Pi to read it and download it. Afrishine keeps a 5% commission; the author receives ' + piFmt(Math.round(Number(f.price) * (1 - COMMISSION) * 1e7) / 1e7) + '.</p>' +
      '<div class="as-actions static"><button type="button" class="as-btn main" data-sk="lib-buy" data-id="' + esc(f.id) + '">🔓 Unlock · ' + piFmt(f.price) + '</button></div>';
  } else h += '<div class="as-actions static"><button type="button" class="as-btn main" data-sk="lib-start" data-id="' + esc(f.id) + '">' + (done(f) ? '▶ Open again' : has ? '▶ Continue' : '▶ Start') + '</button>' +
    (done(f) ? '<button type="button" class="as-btn ghost" data-sk="lib-cert" data-id="' + esc(f.id) + '">🏅 Certificate</button>' : '<button type="button" class="as-btn ghost" data-sk="lib-complete" data-id="' + esc(f.id) + '">Mark completed</button>') + '</div>';
  var me = AF.piUser();
  if (f.member) h += '<div class="as-actions static"><button type="button" class="as-btn ghost" data-sk="lib-share" data-id="' + esc(f.id) + '">🔗 Share this book</button></div>';
  if (f.member && (me && me.uid === f.uid)) h += '<div class="as-actions static"><button type="button" class="as-btn ghost" data-sk="lib-del" data-id="' + esc(f.id) + '">🗑 Delete this resource</button></div>';
  if (AF.isAdmin() && !f.member) h += '<div class="as-actions static"><button type="button" class="as-btn ghost" data-sk="lib-edit" data-id="' + esc(f.id) + '">✏️ Edit details (admin)</button></div>';
  h += '<div class="as-actions static"><button type="button" class="as-btn ghost" data-sk="close-sheet">Close</button></div>';
  AF.sheet(h);
}
AF.on('lib-open', function (el) { openItem(el.getAttribute('data-id')); });

function save(f, patch) {
  return AF.needPi().then(function (u) {
    if (!u) return null;
    var ls = lessonsOf(f), old = S.prog[f.id], doc = { uid: u.uid, itemId: f.id, title: String(f.title).slice(0, 150), total: ls.length, done: patch.done != null ? patch.done : ((old && old.done) || []), status: patch.status || (old && old.status) || 'started', studentName: AF.myName(), updatedAt: AF.ts() };
    doc.percent = doc.status === 'completed' ? 100 : (ls.length ? Math.round(doc.done.length * 100 / ls.length) : (old && old.percent) || 0);
    if (!old) doc.startedAt = AF.ts();
    if (doc.status === 'completed' && !(old && old.completedAt)) doc.completedAt = AF.ts();
    return AF.db().collection('skillsProgress').doc(pid(u.uid, f.id)).set(doc, { merge: true }).then(function () {
      var merged = Object.assign({}, old || {}, doc); if (doc.completedAt && doc.completedAt._server !== undefined) merged.completedAt = { toMillis: function () { return Date.now(); } };
      S.prog[f.id] = merged; S.uid = u.uid; S.loaded = Date.now(); return merged;
    });
  }).catch(function () { AF.say('Could not save your progress. Please try again.'); return null; });
}
AF.on('lib-start', function (el) {
  var f = find(el.getAttribute('data-id')); if (!f) return;
  if (!unlocked(f)) { AF.say('Unlock this resource first.'); return; }
  (S.prog[f.id] ? Promise.resolve(S.prog[f.id]) : save(f, { status: 'started' })).then(function (p) {
    if (!p) return;
    privateFile(f).then(function (ff) { AF.closeSheet(); AFA.open(ff); paintAll(); }, function () { AF.say('This resource is locked. Unlock it first.'); });
  });
});
AF.on('lib-lesson', function (el) {
  var f = find(el.getAttribute('data-id')), i = Number(el.getAttribute('data-i')); if (!f) return;
  var cur = ((S.prog[f.id] && S.prog[f.id].done) || []).slice(), k = cur.indexOf(i);
  if (k >= 0) cur.splice(k, 1); else cur.push(i);
  var all = cur.length >= lessonsOf(f).length;
  save(f, { done: cur, status: all ? 'completed' : 'started' }).then(function (p) { if (!p) return; openItem(f.id); paintAll(); if (all) AF.say('Course completed! Your certificate is ready.'); });
});
AF.on('lib-complete', function (el) {
  var f = find(el.getAttribute('data-id')); if (!f) return;
  var ls = lessonsOf(f); if (ls.length && !confirm('Mark every lesson as done and complete this course?')) return;
  var all = ls.map(function (x, i) { return i; });
  save(f, { done: all, status: 'completed' }).then(function (p) { if (!p) return; openItem(f.id); paintAll(); AF.say('Well done! Your certificate is ready.'); });
});

AF.on('lib-buy', function (el) {
  var f = find(el.getAttribute('data-id')); if (!f || !isPaid(f)) return;
  if (!(typeof isPiBrowser === 'function' && isPiBrowser())) { if (window.afPiGate) window.afPiGate(); else AF.say('Open Afrishine Skills in Pi Browser to pay with Pi.'); return; }
  AF.needPi().then(function (u) {
    if (!u) return;
    if (u.uid === f.uid) { AF.say('This is your own resource.'); return; }
    AF.busy(el, true, 'Opening Pi…');
    Promise.resolve(window.Pi.authenticate(['username', 'payments'], piIncomplete)).catch(function () { }).then(function () {
      window.Pi.createPayment({ amount: Number(f.price), memo: ('Afrishine Skills: ' + f.title).slice(0, 120), metadata: { kind: 'library', itemId: f.id } }, {
        onReadyForServerApproval: function (paymentId) { postJson('/api/pi-approve', { paymentId: paymentId }).catch(function (e) { AF.say(e.message); }); },
        onReadyForServerCompletion: function (paymentId, txid) {
          postJson('/api/pi-complete', { paymentId: paymentId, txid: txid }).then(function () { S.own[f.id] = true; AF.say('Payment complete ✅ You can now read and download it.'); openItem(f.id, true); paintAll(); }).catch(function (e) { AF.busy(el, false); AF.say(e.message); });
        },
        onCancel: function () { AF.busy(el, false); AF.say('Payment cancelled.'); },
        onError: function () { AF.busy(el, false); AF.say('Payment failed. Please try again.'); }
      });
    });
  });
});
AF.on('lib-share', function (el) {
  var f = find(el.getAttribute('data-id')); if (!f) return;
  var link = SKILLS_URL + '/api/share?kind=skillsLibrary&id=' + encodeURIComponent(f.id), t = f.title + (isPaid(f) ? ' — ' + piFmt(f.price) : ' — Free');
  if (navigator.share) { navigator.share({ title: f.title, text: t + ' · on Afrishine Skills', url: link }).catch(function () { }); return; }
  if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(link).then(function () { AF.say('Link copied'); }, function () { prompt('Copy this link', link); });
  else prompt('Copy this link', link);
});
/* Deep link from a shared book: /?book=ID */
(function () {
  var m = /[?&]book=([A-Za-z0-9_-]{6,64})/.exec(location.search); if (!m) return;
  window.addEventListener('load', function () { if (typeof showPage === 'function') showPage('acLibrary'); setTimeout(function () { loadMembers(true).then(function () { openItem(m[1]); }); }, 600); });
})();

/* ---------- certificate ---------- */
function certNo(f, p) { return 'AFS-' + String(f.id).replace(/[^A-Za-z0-9]/g, '').slice(0, 4).toUpperCase() + '-' + String(p.uid || S.uid || '').replace(/[^A-Za-z0-9]/g, '').slice(-5).toUpperCase(); }
function openCert(id) {
  var f = find(id), p = f && S.prog[f.id]; if (!f || !p || p.status !== 'completed') return;
  var when = AF.ms(p.completedAt) || Date.now(), name = p.studentName || AF.myName();
  AF.closeSheet();
  var o = AF.screen('Certificate', '<div class="sk-cert" id="skCert"><div class="sk-cert-in"><small>AFRISHINE SKILLS</small><h2>Certificate of Completion</h2><p>This certifies that</p><h3>' + esc(name) + '</h3><p>has successfully completed the course</p><h4>' + esc(f.title) + '</h4><p class="sk-cert-date">' + esc(AF.fmtDate(when)) + '</p><div class="sk-cert-seal">🏅</div><small>Certificate no. ' + esc(certNo(f, p)) + '</small></div></div>' +
    '<div class="as-actions static sk-noprint"><button type="button" class="as-btn main" data-sk="cert-print">🖨️ Print / Save as PDF</button><button type="button" class="as-btn ghost" data-sk="cert-share" data-id="' + esc(f.id) + '">🔗 Share</button></div>');
  o.setAttribute('data-cert', f.id);
}
AF.on('lib-cert', function (el) { openCert(el.getAttribute('data-id')); });
AF.on('cert-print', function () { try { window.print(); } catch (e) { AF.say('Printing is not available here. Take a screenshot of the certificate.'); } });
AF.on('cert-share', function (el) {
  var f = find(el.getAttribute('data-id')), p = f && S.prog[f.id]; if (!f || !p) return;
  var text = 'I completed "' + f.title + '" on Afrishine Skills 🏅 (certificate ' + certNo(f, p) + ')', url = 'https://afrishine-skills.vercel.app';
  if (navigator.share) navigator.share({ title: 'Afrishine Skills certificate', text: text, url: url }).catch(function () { });
  else if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text + ' ' + url).then(function () { AF.say('Copied. Paste it to share.'); });
  else prompt('Copy this', text + ' ' + url);
});

/* ---------- Verified members: share a resource ---------- */
var addFile = null, coverFile = null;
AF.on('lib-add', function () {
  AF.needPi().then(function (u) {
    if (!u) return;
    AF.verified(u.uid).then(function (ok) {
      if (!ok) { AF.sheet('<h3>Verified members only</h3><p class="as-desc">Only members with a Verified badge can share books, guides and courses. Get your badge from Profile → Verified Badge, then come back.</p><div class="as-actions static"><button type="button" class="as-btn ghost" data-sk="close-sheet">Close</button></div>'); return; }
      addFile = null;
      AF.screen('Share a resource', '<div class="sk-form"><p class="as-note">PDF, photo or video (max 25 MB).</p>' +
        '<label class="sk-lab">Title<input class="as-input sk-ti" id="skLaTitle" type="text" maxlength="100" placeholder="Title" autocomplete="off" enterkeyhint="next"></label>' +
        '<label class="sk-lab">What will members learn?<textarea class="as-input sk-ti" id="skLaDesc" rows="3" maxlength="600" placeholder="What will members learn?"></textarea></label>' +
        '<label class="sk-lab">Subject<select class="as-input" id="skLaSub">' + SUBJECTS.map(function (x) { return '<option>' + esc(x) + '</option>'; }).join('') + '</select></label>' +
        '<label class="sk-lab">Teacher / author<input class="as-input sk-ti" id="skLaTeacher" type="text" maxlength="60" placeholder="Teacher / author" autocomplete="off" value="' + esc(AF.myName()) + '"></label>' +
        '<label class="sk-lab">Lessons (optional)<textarea class="as-input sk-ti" id="skLaLessons" rows="4" maxlength="3000" placeholder="Lessons, one per line (optional)"></textarea></label>' +
        '<label class="sk-lab">Access<select class="as-input" id="skLaAcc"><option value="free">🆓 Free — everyone can read it</option><option value="paid">💰 Paid — readers pay you in Pi</option></select></label>' +
        '<label class="sk-lab" id="skLaPriceW" style="display:none">Price (Pi) — you receive 95%<input class="as-input sk-ti" id="skLaPrice" type="number" inputmode="decimal" step="0.001" min="0.01" max="100000" placeholder="e.g. 1.5"></label>' +
        '<div class="as-file sk-pick">📎 Choose file<input id="skLaFile" class="sk-pick-in" type="file" accept=".pdf,application/pdf,image/*,video/*"></div><p class="as-note" id="skLaName" style="margin:0"></p>' +
        '<div class="as-file sk-pick">🖼 Cover photo (optional)<input id="skLaCover" class="sk-pick-in" type="file" accept="image/*"></div><p class="as-note" id="skLaCoverName" style="margin:0"></p>' +
        '<div class="as-actions static"><button type="button" class="as-btn ghost" data-sk="close-screen">Cancel</button><button type="button" class="as-btn main" data-sk="lib-add-save">Publish</button></div></div>');
var acc = $('skLaAcc'); if (acc) acc.addEventListener('change', function () { $('skLaPriceW').style.display = acc.value === 'paid' ? 'block' : 'none'; });
      coverFile = null; var cin = $('skLaCover'); if (cin) cin.addEventListener('change', function () { coverFile = cin.files && cin.files[0] || null; if (coverFile && coverFile.type.indexOf('image/') !== 0) { coverFile = null; AF.say('Cover must be a photo.'); } $('skLaCoverName').textContent = coverFile ? coverFile.name : ''; });
      var inp = $('skLaFile'); if (inp) inp.addEventListener('change', function () { addFile = inp.files && inp.files[0] || null; $('skLaName').textContent = addFile ? addFile.name : ''; });
    });
  });
});
AF.on('lib-add-save', function (el) {
  var u = AF.piUser(); if (!u) return;
  var title = AF.val('skLaTitle'), desc = AF.val('skLaDesc');
  if (title.length < 3) { AF.say('Write a title.'); return; }
  if (desc.length < 10) { AF.say('Describe the resource (at least 10 characters).'); return; }
  if (!addFile) { AF.say('Choose a file first.'); return; }
  var t = addFile.type || '', kind = t.indexOf('video/') === 0 ? 'video' : t.indexOf('image/') === 0 ? 'image' : (t === 'application/pdf' || /\.pdf$/i.test(addFile.name)) ? 'pdf' : '';
  if (!kind) { AF.say('Only PDF, photo or video files are allowed.'); return; }
  var paid = AF.val('skLaAcc') === 'paid', price = Math.round(Number(AF.val('skLaPrice')) * 1e7) / 1e7;
  if (paid && !(price >= 0.01 && price <= 100000)) { AF.say('Write a price of at least 0.01 Pi.'); return; }
  var lessons = AF.val('skLaLessons').split('\n').map(function (x) { return x.trim().slice(0, 120); }).filter(Boolean).slice(0, 60);
  AF.busy(el, true, 'Uploading…');
  AF.upload(addFile, 25).then(function (d) {
    if (!coverFile) return [d, null];
    return AF.upload(coverFile, 5).then(function (c) { return [d, c]; }, function () { return [d, null]; });
  }).then(function (r) {
    var d = r[0], c = r[1], doc = { uid: u.uid, ownerName: AF.myName().slice(0, 60), title: title.slice(0, 100), description: desc.slice(0, 600), subject: AF.val('skLaSub'), teacher: AF.val('skLaTeacher').slice(0, 60), lessons: lessons, fileUrl: d.url, fileType: kind, createdAt: AF.ts() };
    if (c && c.url) doc.coverUrl = c.url;
    if (!paid) return AF.db().collection('skillsLibrary').add(doc);
    var secret = doc.fileUrl; delete doc.fileUrl; doc.access = 'paid'; doc.price = price;       // the file link of a paid book is kept private
    return AF.db().collection('skillsLibrary').add(doc).then(function (ref) {
      return ref.collection('private').doc('file').set({ uid: u.uid, fileUrl: secret }).catch(function (e) { ref.delete().catch(function () { }); throw e; });
    });
  }).then(function () { addFile = null; coverFile = null; AF.closeScreen(); AF.say('Published. Thank you for sharing!'); return loadMembers(true); }).then(paintAll)
    .catch(function (e) { AF.busy(el, false); AF.say(e && e.message && !e.code ? e.message : 'Could not publish. Check that your Verified badge is active.'); });
});
AF.on('lib-del', function (el) {
  var id = el.getAttribute('data-id'); if (!confirm('Delete this resource?')) return;
  AF.db().collection('skillsLibrary').doc(id).delete().then(function () { AF.closeSheet(); AF.say('Deleted.'); return loadMembers(true); }).then(paintAll).catch(function () { AF.say('Could not delete.'); });
});

/* ---------- admin: edit details ---------- */
AF.on('lib-edit', function (el) {
  var f = find(el.getAttribute('data-id')); if (!f || !AF.isAdmin()) return;
  AF.sheet('<h3>Edit course details</h3><select class="as-input" id="skLeSub">' + SUBJECTS.map(function (s) { return '<option' + (subjectOf(f) === s ? ' selected' : '') + '>' + esc(s) + '</option>'; }).join('') + '</select>' +
    '<input class="as-input" id="skLeTeacher" maxlength="60" placeholder="Teacher / instructor name" value="' + esc(f.teacher || '') + '">' +
    '<textarea class="as-input" id="skLeLessons" rows="6" maxlength="3000" placeholder="Lessons, one per line (optional)">' + esc(lessonsOf(f).join('\n')) + '</textarea>' +
    '<div class="as-actions static"><button type="button" class="as-btn ghost" data-sk="close-sheet">Cancel</button><button type="button" class="as-btn main" data-sk="lib-edit-save" data-id="' + esc(f.id) + '">Save</button></div>');
});
AF.on('lib-edit-save', function (el) {
  var id = el.getAttribute('data-id'), lessons = AF.val('skLeLessons').split('\n').map(function (x) { return x.trim().slice(0, 120); }).filter(Boolean).slice(0, 60);
  AF.busy(el, true, 'Saving…');
  AF.db().collection('academyFiles').doc(id).update({ subject: AF.val('skLeSub'), teacher: AF.val('skLeTeacher').slice(0, 60), lessons: lessons, updatedAt: AF.ts() }).then(function () {
    AFA.state.at = 0; return AFA.load(true);
  }).then(function () { AF.closeSheet(); paintAll(); AF.say('Saved.'); }).catch(function () { AF.busy(el, false); AF.say('Could not save.'); });
});

AF.mount('acLibrary', paint);
})();
