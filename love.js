/* Afrishine Hub - Love Connection (love.js): profile, 18+ check, posts, report and block. */

/* LOVE CONNECTION: separate Firestore collection and feed */
let currentLoveProfile = null;
function refreshLoveAccessCore() {
    return __awaiter(this, void 0, void 0, function* () { const gate = document.getElementById('loveAgeGate'), setup = document.getElementById('loveProfileSetup'), content = document.getElementById('loveContent'); if (!gate || !setup || !content)
        return; if (!currentFirebaseUser || !db) {
        gate.style.display = 'block';
        setup.style.display = 'none';
        content.style.display = 'none';
        currentLoveProfile = null;
        return;
    } gate.style.display = 'none'; setup.style.display = 'block'; content.style.display = 'none'; try {
        const snap = yield db.collection('users').doc(currentFirebaseUser.uid).get();
        const d = snap.exists ? snap.data() : {};
        if (d.username)
            document.getElementById('loveUsername').value = d.username;
        if (Number.isInteger(d.age))
            document.getElementById('loveAge').value = d.age;
        if (d.whatsapp)
            document.getElementById('loveWhatsapp').value = d.whatsapp;
        if (Number.isInteger(d.age) && d.age >= 18 && d.age <= 100 && d.loveEligible === true) {
            currentLoveProfile = d;
            setup.style.display = 'none';
            content.style.display = 'block';
            loadLovePostsForUser();
            startLoveFeed();
        }
        else {
            currentLoveProfile = null;
            setup.style.display = 'block';
            content.style.display = 'none';
        }
    }
    catch (e) {
        console.warn('Could not verify Love Profile:', e);
        currentLoveProfile = null;
        setup.style.display = 'block';
        content.style.display = 'none';
        const status = document.getElementById('loveProfileStatus');
        if (status)
            status.textContent = firebaseErrorMessage(e);
    } });
}

/* ---------- Love Connection entry: a Verified Badge, or a one-time payment of 1 AST ----------
   The AST is taken from the member's Afrishine Wallet by the Afrishine Worker (/wallet/buy, service "love").
   The wallet itself is not changed: this file only asks the Worker for the access status and for the payment. */
var LOVE_WORKER = 'https://afrishine-media.usherluckyelie.workers.dev';
function loveAppCheck() {
    try { if (typeof firebase !== 'undefined' && typeof firebase.appCheck === 'function') return firebase.appCheck().getToken().then(function (t) { return { 'X-Firebase-AppCheck': t.token }; }).catch(function () { return {}; }); } catch (e) { }
    return Promise.resolve({});
}
function loveApi(method, path, body) {
    var u = currentFirebaseUser; if (!u) return Promise.reject({ message: 'Please sign in first.' });
    return Promise.all([u.getIdToken(), loveAppCheck()]).then(function (r) {
        var headers = Object.assign({ Authorization: 'Bearer ' + r[0] }, r[1]), opts = { method: method, headers: headers };
        if (body !== undefined) { headers['Content-Type'] = 'application/json'; opts.body = JSON.stringify(body); }
        return fetch(LOVE_WORKER + path, opts);
    }).then(function (res) {
        return res.json().catch(function () { return {}; }).then(function (j) {
            if (!res.ok || j.success === false) throw { message: j.message || j.error || 'Something went wrong. Please try again.', code: j.code || ('HTTP_' + res.status) };
            return j;
        });
    }, function () { throw { message: 'No connection. Please check your internet and try again.', code: 'NETWORK' }; });
}
function loveOkKey() { return 'afLoveOk:' + (currentFirebaseUser ? currentFirebaseUser.uid : ''); }
function loveCheckAccess() {
    try { if (localStorage.getItem(loveOkKey()) === '1') return Promise.resolve({ access: true }); } catch (e) { }
    return loveApi('GET', '/wallet/love-access').then(function (j) { if (j.access) { try { localStorage.setItem(loveOkKey(), '1'); } catch (e) { } } return j; });
}
function lovePaywallEl() {
    var el = document.getElementById('lovePaywall'); if (el) return el;
    var gate = document.getElementById('loveAgeGate'); if (!gate || !gate.parentNode) return null;
    el = document.createElement('section'); el.className = 'panel'; el.id = 'lovePaywall'; gate.parentNode.insertBefore(el, gate); return el;
}
function hideLovePaywall() { var el = document.getElementById('lovePaywall'); if (el) el.style.display = 'none'; }
function showLovePaywall(a, err) {
    var gate = document.getElementById('loveAgeGate'), setup = document.getElementById('loveProfileSetup'), content = document.getElementById('loveContent'), el = lovePaywallEl(); if (!el) return;
    if (gate) gate.style.display = 'none'; if (setup) setup.style.display = 'none'; if (content) content.style.display = 'none';
    currentLoveProfile = null; el.style.display = 'block';
    var box = 'style="border:1px solid rgba(255,185,31,.35);border-radius:16px;padding:14px;margin:12px 0"';
    if (!a) { el.innerHTML = '<h2>💞 Love Connection</h2><p class="creator-hint">' + safeText(err || 'Checking your access…') + '</p>' + (err ? '<div class="actions"><button class="gold" data-love-pay="retry">Try again</button><button class="secondary" data-love-pay="back">Back</button></div>' : ''); return; }
    var bal = (Number(a.balance) || 0) / (Number(a.scale) || 100), price = Number(a.price) || 1, enough = bal >= price;
    el.innerHTML = '<h2>💞 Love Connection is for serious people</h2><p>To keep this place safe and real, please choose one:</p>' +
        '<div ' + box + '><b>✅ Get a Verified Badge</b><p class="creator-hint">Verified members enter free and are trusted by everyone.</p><button class="gold" data-love-pay="verify">Get Verified Badge</button></div>' +
        '<div ' + box + '><b>💳 Pay ' + price + ' AST <span class="creator-hint">(one time)</span></b><p class="creator-hint">Unlock Love Connection now. Your wallet: <b>' + bal.toFixed(2) + ' AST</b></p>' +
        (enough ? '<button class="gold" data-love-pay="ast">Pay ' + price + ' AST</button>'
            : '<p class="creator-hint">You need ' + price + ' AST first. Buy AST in your wallet (top-up or P2P), or receive it as a gift, then come back.</p><button class="gold" data-love-pay="buy">Buy AST</button>') + '</div>' +
        (err ? '<p class="creator-hint" style="color:#ff8d8d">' + safeText(err) + '</p>' : '') +
        '<div class="actions"><button class="secondary" data-love-pay="back">Back</button></div><p class="creator-hint">One payment, no monthly fees. The payment is not refundable.</p>';
}
function refreshLoveAccess() {
    if (!currentFirebaseUser || !db) { hideLovePaywall(); return refreshLoveAccessCore(); }
    showLovePaywall(null);
    return loveCheckAccess().then(function (a) {
        if (a.access) { hideLovePaywall(); return refreshLoveAccessCore(); }
        showLovePaywall(a);
    }, function (e) { showLovePaywall(null, (e && e.message) || 'Could not check your access.'); });
}
function loveGoWallet(act) {
    if (typeof showPage === 'function') showPage('wallet');
    var tries = 0, t = setInterval(function () {
        var b = document.querySelector('[data-act="' + act + '"]') || (act === 'topuptop' ? document.querySelector('[data-act="topup:binance"]') : null);
        if (b) { clearInterval(t); b.click(); } else if (++tries > 30) clearInterval(t);
    }, 150);
}
var lovePaying = false;
document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-love-pay]'); if (!b) return;
    var act = b.getAttribute('data-love-pay');
    if (act === 'back') { if (typeof showPage === 'function') showPage('home'); }
    else if (act === 'retry') refreshLoveAccess();
    else if (act === 'verify') loveGoWallet('svc:verification');
    else if (act === 'buy') loveGoWallet('topuptop');
    else if (act === 'ast') {
        if (lovePaying) return;
        if (!confirm('Pay 1 AST from your wallet to unlock Love Connection? This payment is one time and not refundable.')) return;
        lovePaying = true; b.disabled = true;
        var idem = (window.crypto && crypto.randomUUID) ? crypto.randomUUID() : ('love' + Date.now() + Math.random().toString(36).slice(2, 10));
        loveApi('POST', '/wallet/buy', { service: 'love', idem: idem }).then(function () {
            try { localStorage.setItem(loveOkKey(), '1'); } catch (e2) { }
            lovePaying = false; notice('Payment received. Welcome to Love Connection 💞'); refreshLoveAccess();
        }, function (er) {
            lovePaying = false; b.disabled = false;
            if (er && er.code === 'ALREADY_ACCESS') { try { localStorage.setItem(loveOkKey(), '1'); } catch (e2) { } refreshLoveAccess(); return; }
            notice((er && er.message) || 'Payment failed. Please try again.'); refreshLoveAccess();
        });
    }
});
function saveLoveProfile() {
    return __awaiter(this, void 0, void 0, function* () { if (!currentFirebaseUser) {
        notice('Create an account or sign in first.');
        showPage('profile');
        return;
    } const username = document.getElementById('loveUsername').value.trim(), age = Number(document.getElementById('loveAge').value), whatsapp = document.getElementById('loveWhatsapp').value.trim(); if (username.length < 3) {
        notice('Enter a username with at least 3 characters.');
        return;
    } if (!Number.isInteger(age) || age < 18 || age > 100) {
        notice('Love Connection is only for people aged 18 and above. Enter a valid age.');
        return;
    } try {
        yield db.collection('users').doc(currentFirebaseUser.uid).set({ username: username, age: age, loveEligible: true, whatsapp: whatsapp, updatedAt: firebase.firestore.FieldValue.serverTimestamp() }, { merge: true });
        yield db.collection('publicProfiles').doc(currentFirebaseUser.uid).set({ username: username, updatedAt: firebase.firestore.FieldValue.serverTimestamp() }, { merge: true });
        yield currentFirebaseUser.updateProfile({ displayName: username });
        currentLoveProfile = { username, age, whatsapp, loveEligible: true };
        document.getElementById('loveProfileStatus').textContent = 'Your Love Profile has been saved.';
        yield refreshLoveAccess();
        notice('Love Profile saved. You can now publish a post.');
    }
    catch (e) {
        console.error(e);
        document.getElementById('loveProfileStatus').textContent = firebaseErrorMessage(e);
    } });
}
function loadLoveProfile() {
    return __awaiter(this, void 0, void 0, function* () { if (!currentFirebaseUser || !db)
        return; try {
        const snap = yield db.collection('users').doc(currentFirebaseUser.uid).get();
        if (!snap.exists)
            return;
        const d = snap.data();
        currentLoveProfile = d;
        if (d.username)
            document.getElementById('loveUsername').value = d.username;
        if (d.age)
            document.getElementById('loveAge').value = d.age;
        if (d.whatsapp)
            document.getElementById('loveWhatsapp').value = d.whatsapp;
    }
    catch (e) {
        console.warn('Love profile load:', e);
    } });
}
function publishLovePost() {
    return __awaiter(this, void 0, void 0, function* () { if (!currentFirebaseUser) {
        notice('Sign in before publishing in Love Connection.');
        showPage('profile');
        return;
    } const text = document.getElementById('lovePostText').value.trim(), shareWhatsapp = document.getElementById('shareLoveWhatsapp').checked; let username = document.getElementById('loveUsername').value.trim(), age = Number(document.getElementById('loveAge').value), whatsapp = document.getElementById('loveWhatsapp').value.trim(); if (!currentLoveProfile || currentLoveProfile.loveEligible !== true || username.length < 3 || !Number.isInteger(age) || age < 18 || age > 100) {
        notice('Complete and save your Love Profile with a valid age of 18 or above first.');
        return;
    } if (!text) {
        notice('Write your Love Connection message first.');
        return;
    } if (text.length > 1000) {
        notice('Your post is too long.');
        return;
    } if (shareWhatsapp && !whatsapp) {
        notice('Enter your WhatsApp number or turn off the WhatsApp sharing option.');
        return;
    } try {
        yield db.collection('love_posts').add({ uid: currentFirebaseUser.uid, authorName: username, age: age, text: text, whatsapp: shareWhatsapp ? whatsapp : '', createdAt: firebase.firestore.FieldValue.serverTimestamp() });
        document.getElementById('lovePostText').value = '';
        document.getElementById('shareLoveWhatsapp').checked = false;
        document.getElementById('lovePostStatus').textContent = 'Your post has been published.';
        notice('Your post is now visible in Love Connection only.');
    }
    catch (e) {
        console.error(e);
        document.getElementById('lovePostStatus').textContent = firebaseErrorMessage(e);
    } });
}
let blockedLoveUsers = new Set();
function loadLovePostsForUser() {
    return __awaiter(this, void 0, void 0, function* () { if (!currentFirebaseUser || !db)
        return; try {
        const snap = yield db.collection('users').doc(currentFirebaseUser.uid).collection('blocked_users').get();
        blockedLoveUsers = new Set(snap.docs.map(d => d.id));
        const feed = yield db.collection('love_posts').orderBy('createdAt', 'desc').limit(50).get();
        renderLovePosts(feed.docs.map(d => (Object.assign({ id: d.id }, d.data()))));
    }
    catch (e) {
        console.warn('Could not load blocked users:', e);
    } });
}
function renderLovePosts(posts) { const el = document.getElementById('loveFeed'); if (!el)
    return; if (!(currentLoveProfile && currentLoveProfile.loveEligible === true)) { el.innerHTML = ''; return; } const visible = posts.filter(p => !blockedLoveUsers.has(p.uid)); if (!visible.length) {
    el.innerHTML = '<div class="empty-feed">No Love Connection posts to show.</div>';
    return;
} el.innerHTML = visible.map(p => { const mine = currentFirebaseUser && p.uid === currentFirebaseUser.uid; const wa = p.whatsapp ? '<p class="creator-hint">WhatsApp: ' + safeText(p.whatsapp) + '</p>' : ''; const actions = mine ? '<button class="post-delete" data-delete-love-post="' + safeText(p.id) + '">Delete my post</button>' : '<div class="actions"><button class="secondary" data-report-love-post="' + safeText(p.id) + '" data-report-user="' + safeText(p.uid) + '">Report</button><button class="secondary" data-block-love-user="' + safeText(p.uid) + '">Block user</button></div>'; return '<article class="post-card" data-engagement="love_posts" data-post-id="' + safeText(p.id) + '" data-author-uid="' + safeText(p.uid) + '"><div class="post-meta"><button class="text-link" data-open-profile="' + safeText(p.uid) + '">' + safeText(marketplacePublicName(p.authorName)) + ' · ' + safeText(p.age || '') + ' years</button><span>' + safeText(postDate(p.createdAt)) + '</span></div>' + (p.isRepost ? '<p class="creator-hint">🔁 Repost · Originally shared by ' + safeText(p.originalAuthor || 'Afrishine Member') + '</p>' : '') + '<div class="post-body">' + safeText(p.text || '') + '</div>' + wa + '<div class="actions post-actions"><button class="secondary" data-like="' + safeText(p.id) + '" data-kind="love_posts">♡ Like <span data-like-count>0</span></button><button class="secondary" data-focus-comment="' + safeText(p.id) + '">💬 Comment</button><button class="secondary" data-share-post="' + safeText(p.id) + '" data-kind="love_posts">↗ Share</button><button class="secondary" data-repost="' + safeText(p.id) + '" data-kind="love_posts">🔁 Repost</button>' + (mine ? '' : '<button class="secondary" data-message-user="' + safeText(p.uid) + '" data-message-name="' + safeText(marketplacePublicName(p.authorName)) + '">✉ Message</button>') + '</div><div class="comment-area"><div data-comments-list></div><div class="comment-compose"><input class="field" data-comment-input placeholder="Write a comment…" maxlength="500"><button class="gold" data-send-comment="' + safeText(p.id) + '" data-kind="love_posts">Send</button></div></div>' + actions + '</article>'; }).join(''); el.querySelectorAll('[data-engagement]').forEach(queueEngagement); }
function reportLovePost(postId, userId) {
    return __awaiter(this, void 0, void 0, function* () { if (!currentFirebaseUser) {
        notice('Sign in to report a post.');
        return;
    } const reason = prompt('Why are you reporting this post? (e.g. harassment, scam, inappropriate content)'); if (!reason || !reason.trim())
        return; try {
        yield db.collection('love_reports').add({ reporterUid: currentFirebaseUser.uid, postId: postId, reportedUid: userId, reason: reason.trim().slice(0, 500), createdAt: firebase.firestore.FieldValue.serverTimestamp(), status: 'new' });
        notice('Report submitted. Thank you for helping keep Love Connection safe.');
    }
    catch (e) {
        console.error(e);
        notice(firebaseErrorMessage(e));
    } });
}
function blockLoveUser(userId) {
    return __awaiter(this, void 0, void 0, function* () { if (!currentFirebaseUser) {
        notice('Sign in to block a user.');
        return;
    } if (!userId || userId === currentFirebaseUser.uid)
        return; if (!confirm('Block this user? Their Love Connection posts will be hidden from your feed.'))
        return; try {
        yield db.collection('users').doc(currentFirebaseUser.uid).collection('blocked_users').doc(userId).set({ createdAt: firebase.firestore.FieldValue.serverTimestamp() });
        blockedLoveUsers.add(userId);
        yield loadLovePostsForUser();
        notice('User blocked. Their posts are now hidden from your feed.');
    }
    catch (e) {
        console.error(e);
        notice(firebaseErrorMessage(e));
    } });
}
function deleteMyLovePost(id) {
    return __awaiter(this, void 0, void 0, function* () { if (!currentFirebaseUser)
        return; if (!confirm('Delete this Love Connection post permanently?'))
        return; try {
        const ref = db.collection('love_posts').doc(id), snap = yield ref.get();
        if (!snap.exists || snap.data().uid !== currentFirebaseUser.uid) {
            notice('You can only delete your own post.');
            return;
        }
        const lovePostData = snap.data();
        yield ref.delete();
        if (lovePostData.imageKey && typeof workerDelete === 'function') workerDelete(lovePostData.imageKey).catch(function () { });
        notice('Love Connection post deleted.');
    }
    catch (e) {
        console.error(e);
        notice(firebaseErrorMessage(e));
    } });
}
document.addEventListener('click', e => { const b = e.target.closest('[data-delete-love-post]'); if (b)
    deleteMyLovePost(b.getAttribute('data-delete-love-post')); });
document.addEventListener('click', e => { const report = e.target.closest('[data-report-love-post]'); if (report)
    reportLovePost(report.getAttribute('data-report-love-post'), report.getAttribute('data-report-user')); const block = e.target.closest('[data-block-love-user]'); if (block)
    blockLoveUser(block.getAttribute('data-block-love-user')); });
var loveFeedStarted = false;
var loveLoadedAt = 0, loveBusy = false, loveHooked = false;
function startLoveFeed(force) {
    if (!db || loveBusy) return;
    if (!force && loveFeedStarted && Date.now() - loveLoadedAt < 180000) return;
    loveFeedStarted = true; loveBusy = true;
    if (!loveHooked && window.firebase && firebase.firestore && firebase.firestore.CollectionReference) {
        loveHooked = true; var CR = firebase.firestore.CollectionReference.prototype, oAdd = CR.add;
        CR.add = function () { var self = this, p = oAdd.apply(this, arguments); if (self.path === 'love_posts') p.then(function () { startLoveFeed(true); }, function () { }); return p; };
        var DR = firebase.firestore.DocumentReference.prototype, oDel = DR.delete;
        DR.delete = function () { var self = this, p = oDel.apply(this, arguments); if (self.parent && self.parent.path === 'love_posts') p.then(function () { startLoveFeed(true); }, function () { }); return p; };
    }
    db.collection('love_posts').orderBy('createdAt', 'desc').limit(30).get().then(function (snap) { loveBusy = false; loveLoadedAt = Date.now(); renderLovePosts(snap.docs.map(d => (Object.assign({ id: d.id }, d.data())))); scrollToSharedPost('love_posts'); }).catch(function (e) { console.error('Love feed error:', e); loveBusy = false; loveFeedStarted = false; const el = document.getElementById('loveFeed'); if (el)
        el.textContent = firebaseErrorMessage(e); });
}