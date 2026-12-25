// Kakani Wealth: sign-in (Google + mobile OTP), user profiles and enquiry storage on Firebase.
// Loaded on every page as an ES module. Does nothing until assets/firebase-config.js is filled in.
const CFG = window.KW_FIREBASE;
const V = "10.12.2";
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const PAGE = document.body.dataset.authPage || "";
const esc = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const LEAD_KEYS = ["name", "phone", "email", "city", "country", "product", "interest", "amount", "mode", "loan_amount", "tenure", "employment",
  "income", "offer", "existing_card", "age", "cover", "purpose", "time", "note", "form", "page", "members", "reg_no", "topic", "date", "slot", "language",
  "request", "folio", "profession", "arn", "src", "medium", "campaign", "referrer", "landing", "channel", "pkey", "contact_pref"];

window.kwSaveLead = async () => ({ ok: false, code: "offline" });
window.kwTrack = async () => {};

if (!CFG || !CFG.apiKey) {
  $$("[data-needs-config]").forEach((e) => (e.hidden = true));
  const n = $("#auth-unconfigured");
  if (n) n.hidden = false;
} else {
  document.documentElement.classList.add("kw-db-on");
  start().catch((e) => {
    console.error(e);
    const n = $("#auth-error");
    if (n) { n.hidden = false; n.textContent = "Sign-in could not load. Please check your connection and refresh."; }
  });
}

async function start() {
  const base = `https://www.gstatic.com/firebasejs/${V}/`;
  const [A, AU, FS] = await Promise.all([import(base + "firebase-app.js"), import(base + "firebase-auth.js"), import(base + "firebase-firestore.js")]);
  const app = A.initializeApp(CFG);
  const auth = AU.getAuth(app);
  auth.languageCode = "en";
  const db = FS.getFirestore(app);
  // Explicitly opt into emulators only from loopback hosts; production config never enables this.
  if (CFG.useEmulators === true && ["localhost", "127.0.0.1"].includes(location.hostname)) {
    const emulators = CFG.emulators || {};
    if (emulators.firestore && emulators.firestore.host && Number(emulators.firestore.port)) {
      FS.connectFirestoreEmulator(db, emulators.firestore.host, Number(emulators.firestore.port));
    }
    if (emulators.auth && emulators.auth.host && Number(emulators.auth.port)) {
      AU.connectAuthEmulator(auth, `http://${emulators.auth.host}:${Number(emulators.auth.port)}`, { disableWarnings: true });
    }
  }
  let user = null, profile = null;

  const nextUrl = () => {
    const n = new URLSearchParams(location.search).get("next") || "/account/";
    return n.startsWith("/") && !n.startsWith("//") ? n : "/account/";
  };

  /* ---------- nav ---------- */
  const updateNav = () => {
    $$(".nav-signin").forEach((a) => {
      a.hidden = false;
      a.href = user ? "/account/" : "/login/?next=/account/";
    });
  };

  /* ---------- prefill enquiry forms for signed-in users ---------- */
  const prefill = () => {
    if (!user) return;
    const vals = { name: profile?.name || user.displayName || "", phone: profile?.phone || user.phoneNumber || "", email: profile?.email || user.email || "", city: profile?.city || "" };
    $$(".lead-form, #contact-form").forEach((f) => Object.entries(vals).forEach(([k, v]) => { const i = f.querySelector(`[name="${k}"]`); if (i && !i.value && v) i.value = v; }));
  };

  /* ---------- save enquiries: lead + rate-limit marker in one batch ---------- */
  const saveLead = async (data) => {
    const rec = {};
    LEAD_KEYS.forEach((k) => { if (data[k] != null && String(data[k]).trim() !== "") rec[k] = String(data[k]).trim().slice(0, 500); });
    const digits = String(rec.phone || "").replace(/\D/g, "");
    if (data.consent !== true) return { ok: false, code: "consent" };
    if (!rec.name || digits.length < 10 || !/^KW-\d{6}-[A-Z0-9]{5}$/.test(data.leadId || "")) return { ok: false, code: "invalid" };
    rec.name = rec.name.slice(0, 100); rec.phone = rec.phone.slice(0, 20);
    if (rec.email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(rec.email)) delete rec.email;
    if (rec.page) rec.page = rec.page.slice(0, 160);
    if (rec.note) rec.note = rec.note.slice(0, 500);
    rec.leadId = data.leadId;
    rec.phoneKey = digits.slice(-10);
    rec.stage = "new";
    rec.consent = data.consent; rec.consentVersion = String(data.consentVersion || "").slice(0, 20); rec.consentAt = FS.serverTimestamp();
    if (data.partnerConsent != null) rec.partnerConsent = !!data.partnerConsent;
    rec.createdAt = FS.serverTimestamp();
    if (user && !data.referredBy && !data.createdBy) rec.uid = user.uid;
    if (data.referredBy) { rec.referredBy = data.referredBy; rec.referrerName = String(data.referrerName || "").slice(0, 80); rec.channel = "partner"; }
    if (data.createdBy) rec.createdBy = data.createdBy;
    try {
      const b = FS.writeBatch(db);
      b.set(FS.doc(db, "leads", rec.leadId), rec);
      if (!rec.referredBy && !rec.createdBy) b.set(FS.doc(db, "rl", rec.phoneKey), { at: FS.serverTimestamp(), lead: rec.leadId });
      await b.commit();
      return { ok: true, id: rec.leadId };
    } catch (e) {
      console.warn("Lead not saved", e);
      return { ok: false, code: e.code === "permission-denied" ? "denied" : "error" };
    }
  };
  window.kwSaveLead = saveLead;
  window.kwTrack = async (type, label) => {
    try {
      const s = window.kwSource ? window.kwSource() : {};
      await FS.addDoc(FS.collection(db, "events"), { type: String(type).slice(0, 30), label: String(label || "").slice(0, 60), page: location.pathname.slice(0, 120), src: String(s.src || "").slice(0, 60), createdAt: FS.serverTimestamp() });
    } catch (e) { /* tracking is best-effort */ }
  };
  window.kwDB = { saveLead };

  /* ---------- retry pending enquiries for up to seven days ---------- */
  try {
    const raw = JSON.parse(localStorage.getItem("kw_pending") || "[]");
    if (Array.isArray(raw) && raw.length) {
      const now = Date.now(), ttl = 7 * 24 * 60 * 60 * 1000;
      const pending = raw.map((item) => {
        if (item && item.record && Number.isFinite(Number(item.queuedAt))) return { queuedAt: Number(item.queuedAt), record: item.record };
        // Migrate the older raw-record format without extending its retention window.
        const m = /^KW-(\d{2})(\d{2})(\d{2})-/.exec(String(item && item.leadId || ""));
        return m ? { queuedAt: Date.UTC(2000 + Number(m[1]), Number(m[2]) - 1, Number(m[3])), record: item } : null;
      }).filter((item) => item && item.record && item.queuedAt > 0 && item.queuedAt <= now && now - item.queuedAt <= ttl);
      const left = [];
      for (const item of pending) {
        if (item.record.consent !== true) continue;
        const res = await saveLead(item.record);
        if (res.ok && window.kwEventOnce) window.kwEventOnce("enquiry_form_success", item.record.leadId || "", { form: (item.record.form || "form") + " (retried)", product: item.record.pkey || "" });
        if (!res.ok && res.code === "error") left.push(item);
      }
      left.length ? localStorage.setItem("kw_pending", JSON.stringify(left.slice(-5))) : localStorage.removeItem("kw_pending");
    } else if (Array.isArray(raw)) {
      localStorage.removeItem("kw_pending");
    }
  } catch (e) {}

  /* ---------- product availability override from /admin/ (config/products) ---------- */
  applyProducts(FS, db);
  const boId = document.getElementById("bo-root") && new URLSearchParams(location.search).get("id");
  if (boId) {
    FS.getDoc(FS.doc(db, "bondlist", boId)).then((d) => { const b = d.exists() && d.data().active === true ? { id: d.id, ...d.data() } : null; window.kwBondOne = b || false; if (window.kwBondDetail) window.kwBondDetail(b); })
      .catch(() => { window.kwBondOne = false; if (window.kwBondDetail) window.kwBondDetail(null); });
  } else if (document.getElementById("bo-root")) { window.kwBondOne = false; }
  if (document.getElementById("bx-rows") || document.getElementById("bx-grid")) {
    FS.getDocs(FS.collection(db, "bondlist")).then((snap) => {
      const rows = snap.docs.map((d) => ({ id: d.id, ...d.data() })).filter((r) => r.active === true);
      window.kwBonds = rows; if (window.kwBondInit) window.kwBondInit(rows);
    }).catch(() => {});
  }
  if (document.getElementById("pr-grid") || document.getElementById("pr-latest") || document.getElementById("pr-detail") || document.getElementById("kh-props")) {
    FS.getDocs(FS.collection(db, "proplist")).then((snap) => {
      const rows = snap.docs.map((d) => ({ id: d.id, ...d.data() })).filter((r) => r.active === true);
      window.kwProps = rows; if (window.kwPropInit) window.kwPropInit(rows);
    }).catch(() => { window.kwProps = []; if (window.kwPropInit) window.kwPropInit([]); });
  }
  if (document.getElementById("fd-data")) {
    FS.getDocs(FS.collection(db, "rates")).then((snap) => {
      const rows = snap.docs.map((d) => ({ id: d.id, ...d.data() })).filter((r) => r.active !== false);
      if (rows.length) { window.kwLiveRates = rows; if (window.kwFdInit) window.kwFdInit(rows); }
    }).catch(() => {});
  }

  const loadProfile = async () => {
    if (!user) { profile = null; return; }
    try { const s = await FS.getDoc(FS.doc(db, "users", user.uid)); profile = s.exists() ? s.data() : null; } catch (e) { profile = null; }
  };

  AU.onAuthStateChanged(auth, async (u) => {
    user = u;
    await loadProfile();
    updateNav();
    prefill();
    if (PAGE === "login") loginState();
    if (PAGE === "account") accountState();
    if (PAGE === "claim-new") claimNewState();
    window.kwFB = { A, AU, FS, app, auth, db, user, profile };
    document.dispatchEvent(new CustomEvent("kw:auth", { detail: window.kwFB }));
  });

  /* =================================================== CLAIM HELP */
  const CLAIM_STATUS = { received: "Received", review: "Under review", guidance: "Documents guidance shared", insurer: "With insurer", escalated: "Escalated", resolved: "Resolved", closed: "Closed" };
  const CLAIM_STEPS = ["received", "review", "guidance", "insurer", "resolved"];
  function claimNewState() {
    const f = $("#claim-new"), gate = $("#claim-signin");
    if (!f) return;
    if (!user) { gate.hidden = false; f.hidden = true; return; }
    gate.hidden = true; f.hidden = false;
    if (profile) {
      if (!f.name.value) f.name.value = profile.name || "";
      if (!f.phone.value) f.phone.value = (profile.phone || "").replace(/^\+91/, "");
      if (!f.email.value) f.email.value = profile.email || user.email || "";
    }
    if (f.dataset.bound) return; f.dataset.bound = "1";
    f.addEventListener("submit", async (e) => {
      e.preventDefault();
      const m = $("#claim-msg"), btn = f.querySelector("button[type=submit]");
      const phone = f.phone.value.replace(/\D/g, "").slice(-10);
      if (f.name.value.trim().length < 2) { m.textContent = "Please enter your name."; return; }
      if (!/^[6-9]\d{9}$/.test(phone)) { m.textContent = "Enter a valid 10-digit mobile number."; return; }
      if (!f.insurer.value || !f.policyType.value || !f.claimType.value || !f.issue.value) { m.textContent = "Please choose the insurer, policy type, claim type and what you need help with."; return; }
      if (!f.consent.checked) { m.textContent = "Please tick the consent box to continue."; return; }
      const d = new Date(), pad = (n) => String(n).padStart(2, "0");
      const rnd = Array.from(crypto.getRandomValues(new Uint8Array(5)), (b) => "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"[b % 32]).join("");
      const id = `KC-${String(d.getFullYear()).slice(2)}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${rnd}`;
      const rec = { claimId: id, uid: user.uid, name: f.name.value.trim().slice(0, 100), phone, insurer: f.insurer.value, policyType: f.policyType.value,
        claimType: f.claimType.value, issue: f.issue.value, status: "received", history: [], consent: true, consentVersion: "claim-2026-12-v1",
        consentAt: FS.serverTimestamp(), createdAt: FS.serverTimestamp() };
      const opt = { email: f.email.value.trim().slice(0, 120), claimNo: f.claimNo.value.trim().slice(0, 40), amount: f.amount.value.replace(/[^\d]/g, "").slice(0, 20),
        claimDate: f.claimDate.value, summary: f.summary.value.trim().slice(0, 600) };
      Object.entries(opt).forEach(([k, v]) => { if (v) rec[k] = v; });
      btn.disabled = true; m.textContent = "Submitting…";
      try {
        await FS.setDoc(FS.doc(db, "claims", id), rec);
        f.innerHTML = `<h3>Request received</h3><p>Your claim help reference is <b>${esc(id)}</b>. We will call you within 2 working days.</p><p>Track every update in <a class="btn btn-accent" href="/account/#claims">My Account › My claims</a></p>`;
        if (window.kwTrack) window.kwTrack("claim_request", { policyType: rec.policyType });
        if (window.kwEvent) window.kwEvent("generate_lead", { form: "claim", product: rec.policyType });
      } catch (err) { btn.disabled = false; m.textContent = niceError(err); }
    });
  }
  async function loadClaims() {
    const box = $("#acct-claims"); if (!box) return;
    try {
      const q = FS.query(FS.collection(db, "claims"), FS.where("uid", "==", user.uid));
      const rows = (await FS.getDocs(q)).docs.map((d) => d.data()).sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
      box.innerHTML = rows.length ? rows.map((c) => {
        const at = CLAIM_STEPS.indexOf(c.status === "escalated" ? "insurer" : c.status === "closed" ? "resolved" : c.status);
        const steps = CLAIM_STEPS.map((s, i) => `<li class="${i < at ? "done" : i === at ? "now" : ""}">${CLAIM_STATUS[s]}</li>`).join("");
        const hist = (c.history || []).slice().reverse().map((h) => `<li><b>${esc(CLAIM_STATUS[h.status] || h.status)}</b> · ${esc(h.at || "")}${h.note ? `<br><span>${esc(h.note)}</span>` : ""}</li>`).join("");
        return `<article class="claim-card"><header><div><b>${esc(c.insurer)}</b> · ${esc(c.policyType)} · ${esc(c.claimType)}<br><span class="small-note">Ref ${esc(c.claimId)} · sent ${fmtDate(c.createdAt)}${c.claimNo ? " · claim/policy no. " + esc(c.claimNo) : ""}</span></div>
          <span class="claim-badge s-${esc(c.status)}">${esc(CLAIM_STATUS[c.status] || c.status)}</span></header>
          <ol class="claim-steps">${steps}</ol>${c.status === "escalated" ? '<p class="small-note"><b>Escalated</b> to the insurer\'s grievance officer, Bima Bharosa or the Ombudsman.</p>' : ""}
          ${c.customerNote ? `<p class="claim-note"><b>Latest note:</b> ${esc(c.customerNote)}</p>` : ""}${hist ? `<details><summary>Full history</summary><ul class="claim-hist">${hist}</ul></details>` : ""}</article>`;
      }).join("") : '<p class="small-note">No claim help requests yet. <a href="/claims/new/">Request claim help</a> for a health, life, motor or travel claim.</p>';
    } catch (e) { box.innerHTML = '<p class="small-note">Could not load your claims. Please refresh.</p>'; }
  }

  /* =================================================== LOGIN PAGE */
  let confirmation = null, timer = null;
  const show = (id) => $$(".auth-step").forEach((s) => (s.hidden = s.id !== id));
  const msg = (t, ok) => { const m = $("#auth-msg"); if (!m) return; m.textContent = t || ""; m.className = "auth-msg" + (ok ? " ok" : ""); };

  function loginState() {
    if (!user) { if (!confirmation) show("step-phone"); return; }
    if (!profile) {
      show("step-profile");
      const f = $("#profile-form");
      f.fullname.value ||= user.displayName || "";
      f.email.value ||= user.email || "";
      f.phone.value ||= (user.phoneNumber || "").replace(/^\+91/, "");
      return;
    }
    location.replace(nextUrl());
  }

  if (PAGE === "login") {
    AU.getRedirectResult(auth).catch((e) => msg(niceError(e)));
    let verifier = null;
    const getVerifier = () => (verifier ||= new AU.RecaptchaVerifier(auth, "send-otp", { size: "invisible" }));

    $("#google-btn").addEventListener("click", async () => {
      msg("");
      try { await AU.signInWithPopup(auth, new AU.GoogleAuthProvider()); if (window.kwEvent) window.kwEvent("login", { method: "google" }); }
      catch (e) {
        if (e.code === "auth/popup-blocked" || e.code === "auth/operation-not-supported-in-this-environment") {
          msg("Opening Google sign-in…");
          try { await AU.signInWithRedirect(auth, new AU.GoogleAuthProvider()); } catch (e2) { msg(niceError(e2)); }
        } else if (e.code !== "auth/popup-closed-by-user") msg(niceError(e));
      }
    });

    if ($("#phone-form")) $("#phone-form").addEventListener("submit", async (e) => {
      e.preventDefault();
      const digits = $("#phone").value.replace(/\D/g, "").slice(-10);
      if (!/^[6-9]\d{9}$/.test(digits)) return msg("Enter a valid 10-digit mobile number.");
      if (!$("#terms").checked) return msg("Please accept the terms to continue.");
      const btn = $("#send-otp"); btn.disabled = true; btn.textContent = "Sending OTP…"; msg("");
      try {
        confirmation = await AU.signInWithPhoneNumber(auth, "+91" + digits, getVerifier());
        $("#otp-to").textContent = "+91 " + digits.replace(/(\d{5})(\d{5})/, "$1 $2");
        show("step-otp"); $("#otp").focus(); startTimer();
        msg("OTP sent.", true);
      } catch (err) {
        msg(niceError(err));
        try { verifier && verifier.clear(); } catch (x) {} verifier = null;
      } finally { btn.disabled = false; btn.textContent = "Send OTP"; }
    });

    $("#otp-form").addEventListener("submit", async (e) => {
      e.preventDefault();
      const code = $("#otp").value.replace(/\D/g, "");
      if (code.length !== 6) return msg("Enter the 6-digit OTP.");
      const btn = $("#verify-otp"); btn.disabled = true; btn.textContent = "Verifying…";
      try { await confirmation.confirm(code); msg(""); }
      catch (err) { msg(niceError(err)); }
      finally { btn.disabled = false; btn.textContent = "Verify & Continue"; }
    });

    $("#change-number").addEventListener("click", () => { confirmation = null; clearInterval(timer); show("step-phone"); msg(""); });
    $("#resend-otp").addEventListener("click", () => { confirmation = null; show("step-phone"); $("#phone-form").requestSubmit(); });

    $("#profile-form").addEventListener("submit", async (e) => {
      e.preventDefault();
      const f = e.target;
      const phone = f.phone.value.replace(/\D/g, "").slice(-10);
      if (!f.fullname.value.trim()) return msg("Please enter your name.");
      if (phone && !/^[6-9]\d{9}$/.test(phone)) return msg("Enter a valid 10-digit mobile number.");
      const btn = f.querySelector("button"); btn.disabled = true;
      try {
        await FS.setDoc(FS.doc(db, "users", user.uid), {
          name: f.fullname.value.trim().slice(0, 100), email: (f.email.value || "").trim().slice(0, 120), phone: phone ? "+91" + phone : "",
          city: f.city.value.trim().slice(0, 60), marketing: f.marketing.checked, providers: user.providerData.map((p) => p.providerId),
          createdAt: FS.serverTimestamp(), updatedAt: FS.serverTimestamp(),
        });
        location.replace(nextUrl());
      } catch (err) { msg(niceError(err)); btn.disabled = false; }
    });
  }

  function startTimer() {
    let s = 30; const r = $("#resend-otp"), t = $("#resend-timer");
    r.disabled = true; clearInterval(timer);
    const tick = () => { t.textContent = s > 0 ? `Resend in ${s}s` : ""; r.disabled = s > 0; s--; if (s < -1) clearInterval(timer); };
    tick(); timer = setInterval(tick, 1000);
  }

  /* =================================================== ACCOUNT PAGE */
  async function accountState() {
    if (!user) return location.replace("/login/?next=/account/");
    if (!profile) return location.replace("/login/?next=/account/");
    $("#acct-loading").hidden = true; $("#acct").hidden = false;
    $("#acct-name").textContent = profile.name.split(" ")[0];
    $("#acct-via").textContent = user.providerData.map((p) => (p.providerId === "google.com" ? "Google" : p.providerId === "phone" ? "mobile OTP" : p.providerId)).join(" + ");
    const f = $("#acct-form");
    f.fullname.value = profile.name || ""; f.email.value = profile.email || ""; f.phone.value = (profile.phone || "").replace(/^\+91/, ""); f.city.value = profile.city || ""; f.marketing.checked = !!profile.marketing;
    try {
      const q = FS.query(FS.collection(db, "leads"), FS.where("uid", "==", user.uid));
      const rows = (await FS.getDocs(q)).docs.map((d) => d.data()).sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
      $("#acct-enq").innerHTML = rows.length
        ? rows.map((r) => `<tr><td>${fmtDate(r.createdAt)}</td><td>${esc(r.leadId || "")}</td><td>${esc(r.product || r.interest || r.purpose || r.form || "Enquiry")}</td><td>${esc(CUSTOMER_STATUS(r.stage))}</td></tr>`).join("")
        : '<tr><td colspan="4">No enquiries yet. Explore <a href="/investments/">investments</a>, <a href="/loans/">loans</a> or <a href="/insurance/">insurance</a> and send one.</td></tr>';
      const refs = rows.map((r) => r.leadId).filter(Boolean).join(", ");
      if (refs && $("#acct-erase")) $("#acct-erase").href = `mailto:priteshkakani@outlook.com?subject=${encodeURIComponent("Delete my enquiries")}&body=${encodeURIComponent("Please delete my enquiries: " + refs)}`;
    } catch (e) { $("#acct-enq").innerHTML = '<tr><td colspan="4">Could not load enquiries.</td></tr>'; }
    loadReminders();
    loadClaims();
    if (location.hash === "#claims") setTimeout(() => { const c = $("#claims"); if (c) c.scrollIntoView(); }, 300);
  }

  const remCol = () => FS.collection(db, "users", user.uid, "reminders");
  async function loadReminders() {
    const list = $("#rem-list");
    try {
      const rows = (await FS.getDocs(remCol())).docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => a.due.localeCompare(b.due));
      const now = new Date(); now.setHours(0, 0, 0, 0);
      list.innerHTML = rows.length ? rows.map((r) => {
        const days = Math.round((new Date(r.due + "T00:00:00") - now) / 86400000);
        const cls = days < 0 ? "is-over" : days <= 30 ? "is-soon" : "";
        const when = days < 0 ? `${-days} days overdue` : days === 0 ? "Due today" : `In ${days} days`;
        const d = new Date(r.due + "T00:00:00").toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
        return `<li class="rem ${cls}"><div><span class="rem-kind">${esc(r.kind)}</span><b>${esc(r.title)}</b><span class="small-note">${esc([r.provider, r.amount].filter(Boolean).join(" · "))}</span></div>
          <div class="rem-when"><b>${d}</b><span>${when}</span></div><button type="button" class="link-btn rem-del" data-id="${esc(r.id)}" aria-label="Delete reminder">Remove</button></li>`;
      }).join("") : '<li class="rem-empty">No reminders yet. Add your first renewal or maturity date above.</li>';
    } catch (e) { list.innerHTML = '<li class="rem-empty">Could not load reminders.</li>'; }
  }

  if (PAGE === "account") {
    $("#acct-form").addEventListener("submit", async (e) => {
      e.preventDefault();
      const f = e.target, out = $("#acct-saved");
      const phone = f.phone.value.replace(/\D/g, "").slice(-10);
      if (phone && !/^[6-9]\d{9}$/.test(phone)) { out.textContent = "Enter a valid 10-digit mobile number."; return; }
      try {
        await FS.setDoc(FS.doc(db, "users", user.uid), { name: f.fullname.value.trim().slice(0, 100), email: f.email.value.trim().slice(0, 120), phone: phone ? "+91" + phone : "",
          city: f.city.value.trim().slice(0, 60), marketing: f.marketing.checked, updatedAt: FS.serverTimestamp() }, { merge: true });
        out.textContent = "Saved.";
      } catch (err) { out.textContent = niceError(err); }
    });
    $("#rem-form").addEventListener("submit", async (e) => {
      e.preventDefault();
      const f = e.target, m = $("#rem-msg");
      if (!f.rtitle.value.trim() || !f.due.value) { m.textContent = "Add a title and due date."; return; }
      const rec = { kind: f.kind.value, title: f.rtitle.value.trim().slice(0, 100), due: f.due.value, createdAt: FS.serverTimestamp() };
      if (f.provider.value.trim()) rec.provider = f.provider.value.trim().slice(0, 80);
      if (f.amount.value.trim()) rec.amount = f.amount.value.trim().slice(0, 30);
      try { await FS.addDoc(remCol(), rec); f.reset(); m.textContent = "Reminder added."; loadReminders(); } catch (err) { m.textContent = niceError(err); }
    });
    $("#rem-list").addEventListener("click", async (e) => {
      const b = e.target.closest(".rem-del"); if (!b) return;
      try { await FS.deleteDoc(FS.doc(db, "users", user.uid, "reminders", b.dataset.id)); loadReminders(); } catch (err) { $("#rem-msg").textContent = niceError(err); }
    });
    $("#signout").addEventListener("click", async () => { await AU.signOut(auth); location.href = "/"; });
    $("#delete-ask").addEventListener("click", () => ($("#delete-confirm").hidden = false));
    $("#delete-cancel").addEventListener("click", () => ($("#delete-confirm").hidden = true));
    $("#delete-yes").addEventListener("click", async () => {
      const out = $("#delete-msg");
      try {
        const rs = await FS.getDocs(remCol());
        await Promise.all(rs.docs.map((d) => FS.deleteDoc(d.ref)));
        await FS.deleteDoc(FS.doc(db, "users", user.uid));
        await AU.deleteUser(user);
        location.href = "/?account=deleted";
      } catch (err) {
        out.textContent = err.code === "auth/requires-recent-login" ? "For security, please sign out, sign in again and then delete your account." : niceError(err);
      }
    });
  }

}

function fmtDate(ts) {
  if (!ts || !ts.seconds) return "";
  return new Date(ts.seconds * 1000).toLocaleString("en-IN", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
}

function niceError(e) {
  const m = {
    "auth/invalid-phone-number": "That mobile number is not valid.",
    "auth/operation-not-allowed": "Sign-in with mobile OTP isn't available yet. Please continue with Google.",
    "auth/billing-not-enabled": "Sign-in with mobile OTP isn't available yet. Please continue with Google.",
    "auth/captcha-check-failed": "Security check failed. Please refresh the page and try again.",
    "auth/invalid-app-credential": "Security check failed. Please refresh the page and try again.",
    "auth/too-many-requests": "Too many attempts. Please wait a few minutes and try again.",
    "auth/invalid-verification-code": "Incorrect OTP. Please check and try again.",
    "auth/code-expired": "The OTP has expired. Please request a new one.",
    "auth/quota-exceeded": "OTP limit reached for today. Please sign in with Google or try later.",
    "auth/popup-blocked": "Your browser blocked the Google sign-in window. Allow pop-ups and try again.",
    "auth/unauthorized-domain": "This website is not yet authorised for sign-in. Please contact us.",
    "auth/network-request-failed": "Network error. Check your connection and try again.",
    "permission-denied": "You don't have permission to do that.",
  };
  return m[e && e.code] || "Something went wrong. Please try again.";
}

/* Runtime product availability: the founder can change a product's status from /admin/ and every page follows. */
function CUSTOMER_STATUS(st) {
  if (!st || st === "new" || st === "assigned") return "Received";
  if (["lost", "not_eligible"].includes(st)) return "Closed";
  if (["completed", "comm_pending", "comm_received", "won"].includes(st)) return "Completed";
  if (st === "later") return "On hold";
  return "In progress";
}
async function applyProducts(FS, db) {
  const D = window.KW_PRODUCT_DEFAULTS; if (!D) return;
  let cfg = null;
  try {
    const c = JSON.parse(sessionStorage.getItem("kw_products") || "null");
    if (c && Date.now() - c.t < 5 * 60 * 1000) cfg = c.v;
  } catch (e) {}
  if (!cfg) {
    try { const s = await FS.getDoc(FS.doc(db, "config", "products")); cfg = s.exists() ? s.data().items || {} : {}; sessionStorage.setItem("kw_products", JSON.stringify({ t: Date.now(), v: cfg })); }
    catch (e) { cfg = {}; }
  }
  window.KW_PRODUCTS_LIVE = cfg;
  const live = (k) => {
    const p = { ...(D.products[k] || {}), ...(cfg[k] || {}) };
    // Safety guard: an unnamed or placeholder partner must never appear as an active transaction route.
    if ((k === "bonds" || k === "cfd") && (p.status === "ACTIVE" || p.status === "PARTNER_ENABLED") &&
        (!p.partner || String(p.partner).trim() === "" || String(p.partner).includes("[") ||
         String(p.partner).toLowerCase().includes("to be confirmed"))) {
      p.status = "ENQUIRY_ONLY";
      p.partner = "";
      p.who = k === "bonds" ? "Educational information only" : "Product information only";
      p.text = k === "bonds"
        ? "No transaction partner is currently identified on this website. This page is educational only; no bond transaction is offered through Kakani Wealth at present. Bonds carry credit, interest-rate and liquidity risk; returns are not guaranteed."
        : "No corporate FD distribution partner is currently identified on this website. This page is for product information and interest registration only. Corporate FDs are not bank deposits and repayment depends on the issuer.";
    }
    return p;
  };
  const formLabel = (st) => ({ ACTIVE: "Book a consultation", PARTNER_ENABLED: "Book a consultation", ENQUIRY_ONLY: "Register interest", COMING_SOON: "Register interest", INFORMATION_ONLY: "Ask a question" }[st] || "");
  document.querySelectorAll("[data-pkey]").forEach((el) => {
    const k = el.dataset.pkey, p = live(k); if (!p.status) return;
    if (el.classList.contains("avail")) {
      el.className = el.className.replace(/avail-(active|partner|enquiry|info|soon|disabled)/, "avail-" + D.css[p.status]);
      const lb = el.querySelector("[data-kw-label]"); if (lb) lb.textContent = D.label[p.status];
      const tx = el.querySelector("[data-kw-text]"); if (tx && p.text) tx.textContent = p.text;
      const pt = el.querySelector("[data-kw-partner]");
      if (pt) { const show = p.status === "PARTNER_ENABLED" && p.partner && !p.partner.startsWith("["); pt.hidden = !show; if (show) pt.textContent = "Partner: " + p.partner; }
    } else if (el.matches("form")) {
      const b = el.querySelector('button[type="submit"]');
      el.dataset.pstatus = p.status;
      if (p.status === "DISABLED") {
        el.hidden = true;
        if (!el.nextElementSibling || !el.nextElementSibling.classList.contains("kw-off")) el.insertAdjacentHTML("afterend", '<p class="info-note kw-off">Enquiries for this product are switched off for now. <a href="/product-availability/">See what we offer</a>.</p>');
      } else if (b) b.textContent = formLabel(p.status);
    } else if (el.matches(".st-badge")) {
      el.className = "st-badge sb-" + D.css[p.status]; el.textContent = D.short[p.status];
    }
  });
}
