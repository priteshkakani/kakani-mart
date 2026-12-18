/* KakaniMart accounts: login / sign-up (email + password or Google) on the shared Firebase project.
   Profiles live in users/{uid} (owner-only by Firestore rules). Quote requests carry uid, so "My Orders" and
   Track Order read only the signed-in user's own requests. No passwords are ever stored by this site. */
(function () {
  "use strict";
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var esc = function (t) { return String(t == null ? "" : t).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  var FB = null, pendingNext = null;

  var STEPS = ["Request received", "Quote being prepared", "Quote sent", "Order confirmed", "Completed"];
  var STAGE = { new: 0, assigned: 0, attempted: 0, contacted: 1, qualified: 1, meeting: 1, docs: 1, submitted: 2, processing: 3, approved: 3,
    completed: 4, comm_pending: 4, comm_received: 4, won: 4, kyc: 1 };
  function statusOf(stage) {
    if (stage === "lost" || stage === "not_eligible") return { i: -1, t: "Closed" };
    if (stage === "later") return { i: 1, t: "On hold" };
    var i = STAGE[stage] == null ? 0 : STAGE[stage];
    return { i: i, t: STEPS[i] };
  }
  function nice(err) {
    var c = (err && err.code) || "";
    var m = {
      "auth/invalid-email": "Please enter a valid email address.",
      "auth/missing-password": "Please enter your password.",
      "auth/weak-password": "Use at least 8 characters for your password.",
      "auth/email-already-in-use": "An account already exists with this email. Please log in instead.",
      "auth/invalid-credential": "Email or password is not correct.",
      "auth/wrong-password": "Email or password is not correct.",
      "auth/user-not-found": "No account with this email. Please sign up.",
      "auth/too-many-requests": "Too many attempts. Please wait a few minutes and try again.",
      "auth/popup-closed-by-user": "The Google window was closed before signing in.",
      "auth/popup-blocked": "Your browser blocked the Google window. Please allow pop-ups and try again.",
      "auth/unauthorized-domain": "Sign-in is not yet enabled on this website address. Please try again later.",
      "auth/operation-not-allowed": "This sign-in method is not enabled yet. Please use Google sign-in.",
      "auth/network-request-failed": "Network problem. Please check your connection.",
      "permission-denied": "Could not save. Please try again."
    };
    return m[c] || "Something went wrong. Please try again.";
  }

  /* ---------------- modal ---------------- */
  var box = $("#km-auth");
  function open(mode, next) {
    if (!box) return;
    pendingNext = next || null;
    box.hidden = false; tab(mode || "login"); say("");
    setTimeout(function () { var i = $(".km-af:not([hidden]) input", box); if (i) i.focus(); }, 60);
  }
  function close() { if (box) box.hidden = true; }
  function tab(mode) {
    $$("[data-atab]", box).forEach(function (b) { b.classList.toggle("on", b.getAttribute("data-atab") === mode); });
    $$(".km-af", box).forEach(function (f) { f.hidden = f.getAttribute("data-form") !== mode; });
    var h = $("[data-auth-h]", box); if (h) h.textContent = mode === "signup" ? "Create your KakaniMart account" : mode === "reset" ? "Reset your password" : "Login to KakaniMart";
  }
  function say(t, ok) { var m = $("[data-auth-msg]", box); if (!m) return; m.hidden = !t; m.textContent = t || ""; m.className = "km-amsg " + (ok ? "ok" : "err"); }
  function busy(f, on) { var b = $("button[type=submit]", f); if (b) { b.disabled = on; b.dataset.t = b.dataset.t || b.textContent; b.textContent = on ? "Please wait…" : b.dataset.t; } }

  document.addEventListener("click", function (e) {
    var t = e.target.closest && e.target.closest("[data-auth-open]");
    if (t) { e.preventDefault(); open(t.getAttribute("data-auth-open"), t.getAttribute("data-next")); return; }
    if (e.target.closest && e.target.closest("[data-auth-close]") || e.target === box) close();
    var tb = e.target.closest && e.target.closest("[data-atab]"); if (tb) { tab(tb.getAttribute("data-atab")); say(""); }
    if (e.target.closest && e.target.closest("[data-logout]")) { e.preventDefault(); if (FB) FB.AU.signOut(FB.auth).then(function () { location.reload(); }); }
    if (e.target.closest && e.target.closest("[data-google]")) google();
  });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape" && box && !box.hidden) close(); });

  function ready() { if (!FB) { say("Sign-in is still loading. Please try again in a moment."); return false; } return true; }
  function done(msg) { say(msg || "Welcome!", true); setTimeout(function () { close(); if (pendingNext) location.href = pendingNext; }, 700); }

  async function ensureProfile(user, extra) {
    var ref = FB.FS.doc(FB.db, "users", user.uid), snap = await FB.FS.getDoc(ref);
    if (snap.exists() && !extra) return snap.data();
    var cur = snap.exists() ? snap.data() : {};
    var d = {
      name: ((extra && extra.name) || cur.name || user.displayName || (user.email || "Customer").split("@")[0]).slice(0, 100),
      email: ((extra && extra.email) || cur.email || user.email || "").slice(0, 120),
      phone: (extra && extra.phone) || cur.phone || "",
      city: ((extra && extra.city) || cur.city || "").slice(0, 60),
      marketing: !!((extra && extra.marketing) || cur.marketing),
      providers: user.providerData.map(function (p) { return p.providerId; }),
      createdAt: cur.createdAt || FB.FS.serverTimestamp(), updatedAt: FB.FS.serverTimestamp()
    };
    await FB.FS.setDoc(ref, d);
    return d;
  }
  async function google() {
    if (!ready()) return;
    try {
      var r = await FB.AU.signInWithPopup(FB.auth, new FB.AU.GoogleAuthProvider());
      await ensureProfile(r.user);
      try { window.kwEvent && kwEvent("login", { method: "google" }); } catch (x) {}
      done("Signed in with Google.");
    } catch (err) { say(nice(err)); }
  }
  function phoneOk(p) { return /^[6-9]\d{9}$/.test(p); }
  if (box) {
    $("[data-form=login]", box).addEventListener("submit", async function (e) {
      e.preventDefault(); if (!ready()) return;
      var f = e.target; busy(f, true); say("");
      try {
        await FB.AU.signInWithEmailAndPassword(FB.auth, f.email.value.trim(), f.password.value);
        try { window.kwEvent && kwEvent("login", { method: "password" }); } catch (x) {}
        done("Logged in.");
      } catch (err) { say(nice(err)); }
      busy(f, false);
    });
    $("[data-form=signup]", box).addEventListener("submit", async function (e) {
      e.preventDefault(); if (!ready()) return;
      var f = e.target, ph = f.phone.value.replace(/\D/g, "").slice(-10);
      if (f.fullname.value.trim().length < 2) return say("Please enter your full name.");
      if (!phoneOk(ph)) return say("Enter a valid 10-digit mobile number.");
      if (f.password.value.length < 8) return say("Use at least 8 characters for your password.");
      if (!f.terms.checked) return say("Please accept the terms to create an account.");
      busy(f, true); say("");
      try {
        var r = await FB.AU.createUserWithEmailAndPassword(FB.auth, f.email.value.trim(), f.password.value);
        try { await FB.AU.updateProfile(r.user, { displayName: f.fullname.value.trim().slice(0, 100) }); } catch (x) {}
        await ensureProfile(r.user, { name: f.fullname.value.trim(), email: f.email.value.trim(), phone: "+91" + ph, city: f.city.value.trim(), marketing: f.marketing.checked });
        try { await FB.AU.sendEmailVerification(r.user); } catch (x) {}
        try { window.kwEvent && kwEvent("sign_up", { method: "password" }); } catch (x) {}
        done("Account created. We sent a verification link to your email.");
      } catch (err) { say(nice(err)); }
      busy(f, false);
    });
    $("[data-form=reset]", box).addEventListener("submit", async function (e) {
      e.preventDefault(); if (!ready()) return;
      var f = e.target; busy(f, true);
      try { await FB.AU.sendPasswordResetEmail(FB.auth, f.email.value.trim()); say("If an account exists for this email, a reset link is on its way.", true); }
      catch (err) { say(err && err.code === "auth/invalid-email" ? nice(err) : "If an account exists for this email, a reset link is on its way.", true); }
      busy(f, false);
    });
  }

  /* ---------------- header, account, track order ---------------- */
  function paintHeader(user, profile) {
    var b = $(".km-loginbtn span"), h = $(".km-ldd-h");
    if (!b) return;
    if (user) {
      var first = ((profile && profile.name) || user.displayName || "there").split(" ")[0];
      b.textContent = "Hi, " + first;
      $(".km-loginbtn").setAttribute("href", "/account/");
      $(".km-loginbtn").removeAttribute("data-auth-open");
      if (h) h.innerHTML = "<span>Signed in as <b>" + esc(user.email || first) + "</b></span>";
      if (!$("[data-logout]")) { var a = document.createElement("a"); a.href = "#"; a.setAttribute("data-logout", ""); a.innerHTML = "<span>⎋</span><span>Logout</span>"; $(".km-ldd").appendChild(a); }
    } else {
      b.textContent = "Login Now";
      $(".km-loginbtn").setAttribute("data-auth-open", "login");
    }
  }
  function prefill(user, profile) {
    if (!user || !profile) return;
    $$("form.lead-form").forEach(function (f) {
      var el = function (n) { return f.elements.namedItem(n); };
      var set = function (n, v) { var i = el(n); if (i && i.tagName === "INPUT" && !i.value && v) i.value = v; };
      var ph = el("phone"); if (ph && /^\+91/.test(ph.value)) ph.value = ph.value.replace(/^\+91/, "");
      set("name", profile.name); set("phone", (profile.phone || "").replace(/^\+91/, "")); set("email", profile.email); set("city", profile.city);
    });
  }
  function fmt(ts) { try { var d = ts && ts.toDate ? ts.toDate() : null; return d ? d.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : ""; } catch (e) { return ""; } }
  function what(r) {
    if (r.form === "mart-rfq" && r.note) return r.note.replace(/^Quote cart:\s*/, "").slice(0, 160);
    return r.product || r.note || r.interest || "Enquiry";
  }
  var KIND = { "mart-rfq": "Quote request", "mart-bulk": "Bulk RFQ", "mart-seller": "Supplier application", "mart-contact": "Message", "mart-track": "Status request" };
  async function myOrders(user) {
    var q = FB.FS.query(FB.FS.collection(FB.db, "leads"), FB.FS.where("uid", "==", user.uid));
    var rows = (await FB.FS.getDocs(q)).docs.map(function (d) { return d.data(); })
      .filter(function (r) { return /^mart-/.test(r.form || "") && r.form !== "mart-order"; })
      .sort(function (a, b) { return ((b.createdAt && b.createdAt.seconds) || 0) - ((a.createdAt && a.createdAt.seconds) || 0); });
    return rows;
  }
  function orderHTML(r) {
    var s = statusOf(r.stage);
    var steps = s.i < 0 ? '<p class="km-ost-closed">This request is closed. Contact us if you still need it.</p>' :
      '<ol class="km-ost">' + STEPS.map(function (t, i) { return '<li class="' + (i < s.i ? "done" : i === s.i ? "now" : "") + '"><span></span>' + t + "</li>"; }).join("") + "</ol>";
    return '<article class="km-order"><header><div><b>' + esc(KIND[r.form] || "Request") + "</b> · Ref <code>" + esc(r.leadId || "") + "</code><br><small>Sent " + fmt(r.createdAt) + (r.city ? " · " + esc(r.city) : "") +
      '</small></div><span class="km-obadge' + (s.i < 0 ? " closed" : "") + '">' + esc(s.t) + "</span></header><p>" + esc(what(r)) + "</p>" + steps + "</article>";
  }
  async function renderOrders(user, el, empty) {
    el.innerHTML = '<p class="km-empty">Loading your orders…</p>';
    try {
      var rows = await myOrders(user);
      el.innerHTML = rows.length ? rows.map(orderHTML).join("") : '<p class="km-empty">' + empty + "</p>";
    } catch (err) { el.innerHTML = '<p class="km-empty">Could not load your orders. Please refresh.</p>'; }
  }
  function trackPage(user) {
    var gate = $("[data-track-gate]"), list = $("[data-track-list]"); if (!gate) return;
    gate.hidden = !!user; list.hidden = !user;
    if (user) renderOrders(user, $("[data-track-orders]"), 'No orders yet. Add items to the <a href="/cart/">quote cart</a> or send a <a href="/bulk-order/">bulk request</a> while logged in, and they will appear here.');
  }
  function accountPage(user, profile) {
    var g = $("[data-acc-gate]"), a = $("[data-acc-in]"); if (!g) return;
    g.hidden = !!user; a.hidden = !user;
    if (!user) return;
    $("[data-acc-name]").textContent = (profile && profile.name) || user.displayName || "";
    $("[data-acc-email]").textContent = user.email || "";
    var v = $("[data-acc-verify]");
    if (v) v.hidden = user.emailVerified || !user.providerData.some(function (p) { return p.providerId === "password"; });
    var f = $("#km-profile");
    if (f && profile) { f.fullname.value = profile.name || ""; f.phone.value = (profile.phone || "").replace(/^\+91/, ""); f.city.value = profile.city || ""; f.marketing.checked = !!profile.marketing; }
    renderOrders(user, $("[data-acc-orders]"), 'No orders yet. Send a quote request from the <a href="/cart/">quote cart</a>.');
  }
  document.addEventListener("submit", async function (e) {
    if (e.target.id !== "km-profile" || !FB || !FB.user) return;
    e.preventDefault();
    var f = e.target, ph = f.phone.value.replace(/\D/g, "").slice(-10), m = $("[data-profile-msg]");
    if (f.fullname.value.trim().length < 2) { m.textContent = "Please enter your name."; return; }
    if (ph && !phoneOk(ph)) { m.textContent = "Enter a valid 10-digit mobile number."; return; }
    try {
      await ensureProfile(FB.user, { name: f.fullname.value.trim(), email: FB.user.email || "", phone: ph ? "+91" + ph : "", city: f.city.value.trim(), marketing: f.marketing.checked });
      m.textContent = "Saved."; m.className = "km-amsg ok";
    } catch (err) { m.textContent = nice(err); m.className = "km-amsg err"; }
  });
  document.addEventListener("click", async function (e) {
    var v = e.target.closest && e.target.closest("[data-resend-verify]");
    if (v && FB && FB.user) { try { await FB.AU.sendEmailVerification(FB.user); v.textContent = "Verification email sent"; } catch (err) { v.textContent = nice(err); } }
  });

  function onAuth(fb) {
    FB = fb;
    var user = fb.user;
    if (user && !fb.profile) {
      ensureProfile(user).then(function (p) { fb.profile = p; paint(); }).catch(function () { paint(); });
    } else paint();
    function paint() { $$("[data-cart-login]").forEach(function (x) { x.hidden = !!user; }); paintHeader(user, fb.profile); prefill(user, fb.profile); trackPage(user); accountPage(user, fb.profile); }
  }
  document.addEventListener("kw:auth", function (e) { onAuth(e.detail); });
  if (window.kwFB) onAuth(window.kwFB);
  if (/[?&]login=1/.test(location.search)) setTimeout(function () { if (!(FB && FB.user)) open("login", location.pathname); }, 800);
  window.kmOpenAuth = open;
})();
