/* KakaniMart shop: product page (gallery, qty, bulk tiers, buy now, reviews), cart with coupons and payment summary,
   login-gated checkout (saved addresses -> payment summary -> place order) and order confirmation.
   Orders go to Firestore orders/{id} (owner + managers only) and a summary lead goes to the CRM.
   No payment is taken on the site: orders are "pay after confirmation". */
(function () {
  "use strict";
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var esc = function (t) { return String(t == null ? "" : t).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  var inr = function (n) { return "₹" + Math.round(n).toLocaleString("en-IN"); };
  var TIERS = [[1, 0], [2, 2], [3, 4], [4, 6]];
  var CK = "km_cart", COK = "km_coupon";
  function ls(k, d) { try { return JSON.parse(localStorage.getItem(k) || d); } catch (e) { return JSON.parse(d); } }
  function lset(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  var COUPONS = (function () { try { return JSON.parse(($("#km-coupons") || {}).textContent || "[]"); } catch (e) { return []; } })();
  var DATA = null;
  function data() { return DATA ? Promise.resolve(DATA) : fetch("/assets/products.json").then(function (r) { return r.json(); }).then(function (d) { DATA = d; return d; }); }
  function unit(p, q) { var o = 0; TIERS.forEach(function (t) { if (q >= t[0]) o = t[1]; }); return Math.round(p.price * (100 - o) / 100); }
  function paintCount() { var n = ls(CK, "[]").reduce(function (a, i) { return a + i.q; }, 0); $$(".km-cc").forEach(function (b) { b.textContent = n; b.hidden = !n; }); }
  function toast(t) { var x = $(".km-toast"); if (!x) { x = document.createElement("div"); x.className = "km-toast"; document.body.appendChild(x); } x.innerHTML = t; x.hidden = false; clearTimeout(x._h); x._h = setTimeout(function () { x.hidden = true; }, 3000); }
  function fb() { return window.kwFB || null; }
  function onAuth(cb) { if (window.kwFB) cb(window.kwFB); document.addEventListener("kw:auth", function (e) { cb(e.detail); }); }
  function rid(prefix) { var d = new Date(), y = String(d.getFullYear()).slice(2), m = ("0" + (d.getMonth() + 1)).slice(-2), dd = ("0" + d.getDate()).slice(-2), c = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789", s = ""; for (var i = 0; i < 5; i++) s += c[Math.floor(Math.random() * c.length)]; return prefix + "-" + y + m + dd + "-" + s; }

  /* ---------- totals ---------- */
  function totals(lines) {
    var mrp = 0, sub = 0;
    lines.forEach(function (l) { l.unit = unit(l.p, l.q); l.line = l.unit * l.q; mrp += l.p.mrp * l.q; sub += l.line; });
    var code = ls(COK, '""'), c = COUPONS.filter(function (x) { return x.code === code; })[0], cdisc = 0, cmsg = "";
    if (c) { if (sub >= c.min) cdisc = Math.min(c.cap, Math.round(sub * c.pct / 100)); else cmsg = c.code + " needs a sub-total of " + inr(c.min) + " or more."; }
    var f = sub ? (sub - cdisc) / sub : 1, gst = 0;
    lines.forEach(function (l) { gst += l.line * f * l.p.gst / 100; });
    gst = Math.round(gst);
    return { mrp: mrp, disc: mrp - sub, sub: sub, coupon: cdisc, code: cdisc ? c.code : "", cmsg: cmsg, gst: gst, total: sub - cdisc + gst, items: lines.reduce(function (a, l) { return a + l.q; }, 0) };
  }
  function lines() {
    return data().then(function (d) {
      var by = {}; d.forEach(function (p) { by[p.id] = p; });
      return ls(CK, "[]").filter(function (i) { return by[i.id] && i.q > 0; }).map(function (i) { return { p: by[i.id], q: i.q }; });
    });
  }
  function paintSummary(t) {
    var s = function (k, v) { $$("[data-s-" + k + "]").forEach(function (x) { x.textContent = v; }); };
    s("mrp", inr(t.mrp)); s("disc", "−" + inr(t.disc)); s("sub", inr(t.sub - t.coupon)); s("gst", inr(t.gst)); s("tot", inr(t.total)); s("coupon", "−" + inr(t.coupon)); s("ccode", t.code);
    $$("[data-s-cprow]").forEach(function (x) { x.hidden = !t.coupon; });
    var sv = t.disc + t.coupon; $$("[data-s-save]").forEach(function (x) { x.hidden = !sv; x.textContent = "You save " + inr(sv) + " on this order (sample prices)"; });
  }

  /* ---------- cart page ---------- */
  function renderCart() {
    var box = $("[data-cart]"); if (!box || !$("[data-summary]")) return;
    lines().then(function (ls_) {
      var t = totals(ls_);
      box.innerHTML = ls_.length ? ls_.map(function (l) {
        var p = l.p;
        return '<div class="km-ci3" data-ci="' + p.id + '"><a class="km-pod km-ciimg" href="/p/' + p.slug + '/" style="--c:' + p.col + '"><span>' + p.icon + '</span></a><div class="km-cid"><a href="/p/' + p.slug + '/">' + esc(p.name) + "</a><small>" + esc(p.s) + " · per " + esc(p.unit) + "</small>" +
          '<div class="km-pr"><b>' + inr(l.unit) + '</b> <s>' + inr(p.mrp) + '</s> <i class="km-green">' + Math.round(100 - l.unit * 100 / p.mrp) + "% off</i>" + (l.unit < p.price ? ' <em class="km-bulkt">bulk price</em>' : "") + '</div><small>+' + p.gst + "% GST · line total " + inr(l.line) + "</small>" +
          '<div class="km-ciact"><div class="km-qty"><button type="button" data-cq-step="-1" data-id="' + p.id + '" aria-label="Less">−</button><input type="number" min="1" value="' + l.q + '" data-cq="' + p.id + '" aria-label="Quantity"><button type="button" data-cq-step="1" data-id="' + p.id + '" aria-label="More">+</button></div>' +
          '<button type="button" class="km-link" data-move-wish="' + p.id + '">Move to wishlist</button><button type="button" class="km-link" data-rm="' + p.id + '">Remove</button></div></div></div>';
      }).join("") : '<p class="km-empty">Your cart is empty. <a href="/categories/">Browse categories</a>.</p>';
      paintSummary(t);
      var ci = $("[data-ct-items]"); if (ci) ci.textContent = t.items ? "(" + t.items + " items)" : "";
      var m = $("[data-coupon-msg]"); if (m) { m.textContent = t.cmsg || (t.coupon ? t.code + " applied: you save " + inr(t.coupon) : ""); m.className = "km-amsg " + (t.cmsg ? "err" : "ok"); }
      var note = $("[data-cart-note]"); if (note) note.value = ("Quote cart: " + ls_.map(function (l) { return l.p.id + " " + l.p.name + " x" + l.q; }).join("; ")).slice(0, 500);
      $$("[data-checkout], [data-rfq-box], [data-summary]").forEach(function (x) { x.hidden = !ls_.length; });
      var cs = $(".km-coupon"); if (cs) cs.hidden = !ls_.length;
      paintCount();
    });
  }
  function setQty(id, q) { var c = ls(CK, "[]"), it = c.filter(function (i) { return i.id === id; })[0]; if (it) { it.q = Math.max(1, Math.min(9999, q)); lset(CK, c); } }
  document.addEventListener("click", function (e) {
    var t = e.target.closest ? e.target : null; if (!t) return;
    var st = t.closest("[data-cq-step]");
    if (st) { var id = st.getAttribute("data-id"), c = ls(CK, "[]").filter(function (i) { return i.id === id; })[0]; if (c) { setQty(id, c.q + (+st.getAttribute("data-cq-step"))); renderCart(); } return; }
    var mw = t.closest("[data-move-wish]");
    if (mw) { var w = ls("km_wish", "[]"), pid = mw.getAttribute("data-move-wish"); if (w.indexOf(pid) < 0) w.unshift(pid); lset("km_wish", w); lset(CK, ls(CK, "[]").filter(function (i) { return i.id !== pid; })); toast("Moved to wishlist"); renderCart(); return; }
    if (t.closest("[data-rm]") && $("[data-summary]")) { setTimeout(renderCart, 30); return; }
    var pk = t.closest("[data-coupon-pick]"); if (pk) { lset(COK, pk.getAttribute("data-coupon-pick")); renderCart(); return; }
    if (t.closest("[data-coupon-remove]")) { lset(COK, ""); renderCart(); renderCheckoutSummary(); return; }
    if (t.closest("[data-checkout]")) { location.href = "/checkout/"; return; }
    var cp = t.closest("[data-copy]"); if (cp) { try { navigator.clipboard.writeText(cp.getAttribute("data-copy")); } catch (x) {} lset(COK, cp.getAttribute("data-copy")); toast("Coupon " + cp.getAttribute("data-copy") + " saved; it will apply in your cart"); return; }
  });
  document.addEventListener("change", function (e) { var t = e.target; if (t.matches && t.matches("[data-cq]") && $("[data-summary]")) { setTimeout(renderCart, 30); } });
  document.addEventListener("submit", function (e) {
    if (!e.target.matches("[data-coupon-form]")) return;
    e.preventDefault();
    var code = e.target.code.value.trim().toUpperCase(), m = $("[data-coupon-msg]");
    if (!COUPONS.some(function (c) { return c.code === code; })) { m.textContent = "This coupon code is not valid."; m.className = "km-amsg err"; return; }
    lset(COK, code); e.target.code.value = ""; renderCart();
  });

  /* ---------- product page ---------- */
  (function () {
    var m = $("main.km-pdp3"); if (!m) return;
    var q = $("[data-qty]"), moq = +m.getAttribute("data-moq") || 1;
    function paintTier() { var v = +q.value || moq; $$("[data-tier]").forEach(function (b) { var n = +b.getAttribute("data-tier"); var nx = $$("[data-tier]").map(function (x) { return +x.getAttribute("data-tier"); }).filter(function (k) { return k > n; })[0] || 1e9; b.classList.toggle("on", v >= n && v < nx); }); }
    $$("[data-qd]").forEach(function (b) { b.addEventListener("click", function () { q.value = Math.max(moq, (+q.value || moq) + (+b.getAttribute("data-qd"))); paintTier(); }); });
    q.addEventListener("input", paintTier);
    $$("[data-tier]").forEach(function (b) { b.addEventListener("click", function () { q.value = Math.max(moq, +b.getAttribute("data-tier")); paintTier(); }); });
    $$("[data-view]").forEach(function (b) { b.addEventListener("click", function () { $$("[data-view]").forEach(function (x) { x.classList.toggle("on", x === b); }); var s = $("[data-gal-main]"); s.style.transform = b.querySelector("span").style.transform; }); });
    paintTier();
    document.addEventListener("click", function (e) {
      var b = e.target.closest && e.target.closest("[data-buy]"); if (!b) return;
      var id = b.getAttribute("data-buy"), n = Math.max(moq, +q.value || moq), c = ls(CK, "[]"), it = c.filter(function (i) { return i.id === id; })[0];
      if (it) it.q = Math.max(it.q, n); else c.push({ id: id, q: n });
      lset(CK, c); location.href = "/checkout/";
    });
    reviews(m.getAttribute("data-pid"));
  })();

  /* ---------- reviews (real, from Firestore) ---------- */
  function stars(n) { var r = Math.round(n); return "★★★★★".slice(0, r) + "☆☆☆☆☆".slice(0, 5 - r); }
  function fmt(ts) { try { return ts && ts.toDate ? ts.toDate().toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : ""; } catch (e) { return ""; } }
  function reviews(pid) {
    var rating = 0, list = $("[data-rev-list]"), form = $("[data-rev-form]");
    function load(F) {
      var q = F.FS.query(F.FS.collection(F.db, "reviews"), F.FS.where("pid", "==", pid));
      F.FS.getDocs(q).then(function (s) {
        var rows = s.docs.map(function (d) { return d.data(); }).sort(function (a, b) { return ((b.createdAt && b.createdAt.seconds) || 0) - ((a.createdAt && a.createdAt.seconds) || 0); });
        var n = rows.length, avg = n ? rows.reduce(function (a, r) { return a + r.rating; }, 0) / n : 0, cnt = [0, 0, 0, 0, 0, 0];
        rows.forEach(function (r) { cnt[r.rating]++; });
        $("[data-rev-avg]").textContent = n ? avg.toFixed(1) : "–";
        $("[data-rev-stars2]").textContent = stars(avg); $("[data-rev-stars]").textContent = stars(avg);
        $("[data-rev-n]").textContent = n ? n + (n === 1 ? " review" : " reviews") : "No reviews yet";
        $("[data-rev-count]").textContent = n ? avg.toFixed(1) + " (" + n + (n === 1 ? " review)" : " reviews)") : "Be the first to review";
        $$("[data-rev-bars] > div").forEach(function (row, i) { var s = 5 - i, pc = n ? Math.round(cnt[s] * 100 / n) : 0; row.querySelector("em").style.width = pc + "%"; row.querySelector("small").textContent = cnt[s]; });
        list.innerHTML = n ? rows.map(function (r) { return '<article class="km-rev"><div><span class="km-rbadge">' + r.rating + ' ★</span> <b>' + esc(r.title || "") + "</b></div><p>" + esc(r.text) + "</p><small>" + esc(r.name) + " · " + fmt(r.createdAt) + "</small></article>"; }).join("") :
          '<p class="km-empty">No reviews yet. Be the first to review this product.</p>';
      }).catch(function () {});
    }
    onAuth(function (F) { load(F); });
    $$("[data-star]").forEach(function (b) { b.addEventListener("click", function () { rating = +b.getAttribute("data-star"); $$("[data-star]").forEach(function (x) { x.textContent = +x.getAttribute("data-star") <= rating ? "★" : "☆"; x.classList.toggle("on", +x.getAttribute("data-star") <= rating); }); }); });
    document.addEventListener("click", function (e) {
      if (!(e.target.closest && e.target.closest("[data-rev-write]"))) return;
      var F = fb(); if (!F || !F.user) { if (window.kmOpenAuth) window.kmOpenAuth("login"); return; }
      form.hidden = false; form.scrollIntoView({ block: "center" });
    });
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var F = fb(), msg = $("[data-rev-msg]");
      if (!F || !F.user) { if (window.kmOpenAuth) window.kmOpenAuth("login"); return; }
      if (!rating) { msg.textContent = "Please choose a star rating."; msg.className = "km-amsg err"; return; }
      var text = form.text.value.trim(); if (text.length < 10) { msg.textContent = "Please write at least 10 characters."; msg.className = "km-amsg err"; return; }
      var nm = ((F.profile && F.profile.name) || F.user.displayName || "Customer").trim().split(/\s+/), name = (nm[0] + (nm[1] ? " " + nm[1][0] + "." : "")).slice(0, 60);
      F.FS.setDoc(F.FS.doc(F.db, "reviews", pid + "_" + F.user.uid), { pid: pid, uid: F.user.uid, name: name, rating: rating, title: form.title.value.trim().slice(0, 80), text: text.slice(0, 1000), createdAt: F.FS.serverTimestamp() })
        .then(function () { msg.textContent = "Thank you! Your review is published."; msg.className = "km-amsg ok"; form.reset(); load(F); })
        .catch(function () { msg.textContent = "Could not save your review. Please try again."; msg.className = "km-amsg err"; });
    });
  }

  /* ---------- checkout ---------- */
  var ADDR = [], SEL = null, LINES = [];
  function addrLine(a) { return [a.name, a.line1, a.line2, a.landmark, a.city, a.state, a.pincode].filter(Boolean).map(esc).join(", ") + (a.phone ? " · " + esc(a.phone) : "") + (a.gstin ? " · GSTIN " + esc(a.gstin) : ""); }
  function renderCheckoutSummary() { if (!$("main.km-checkout")) return; lines().then(function (l) { LINES = l; paintSummary(totals(l)); }); }
  function renderAddr() {
    var box = $("[data-addr-list]");
    box.innerHTML = ADDR.map(function (a, i) { return '<label class="km-addr"><input type="radio" name="addr" value="' + i + '"' + (SEL === i ? " checked" : "") + '><span><b>' + esc(a.name) + (a.isDefault ? ' <em class="km-def">Default</em>' : "") + "</b><small>" + addrLine(a) + '</small></span>' + (SEL === i ? '<button type="button" class="km-btn km-btn-red" data-deliver>DELIVER HERE</button>' : "") + "</label>"; }).join("");
    $("[data-addr-form]").hidden = ADDR.length > 0;
  }
  function goPay() {
    var a = ADDR[SEL]; if (!a) return;
    $("[data-co-pay]").hidden = false; $("[data-st-pay]").classList.add("on"); $("[data-st-addr]").classList.replace("on", "done");
    $("[data-co-addrline]").innerHTML = addrLine(a);
    $("[data-co-addr]").classList.add("km-collapsed");
    lines().then(function (l) {
      LINES = l; var t = totals(l); paintSummary(t);
      $("[data-co-items]").innerHTML = l.map(function (x) { return '<div class="km-coi"><span class="km-pod" style="--c:' + x.p.col + '"><span>' + x.p.icon + "</span></span><span>" + esc(x.p.name) + "<small>Qty " + x.q + " × " + inr(x.unit) + "</small></span><b>" + inr(x.line) + "</b></div>"; }).join("");
    });
    $("[data-co-pay]").scrollIntoView({ block: "start" });
  }
  (function () {
    var main = $("main.km-checkout"); if (!main) return;
    renderCheckoutSummary();
    onAuth(function (F) {
      var cart = ls(CK, "[]");
      $("[data-co-empty]").hidden = cart.length > 0;
      $("[data-co-gate]").hidden = !!F.user || !cart.length;
      $("[data-co-main]").hidden = !F.user || !cart.length;
      if (!F.user || !cart.length) return;
      F.FS.getDocs(F.FS.collection(F.db, "users", F.user.uid, "addresses")).then(function (s) {
        ADDR = s.docs.map(function (d) { var x = d.data(); x._id = d.id; return x; }).sort(function (a, b) { return (b.isDefault ? 1 : 0) - (a.isDefault ? 1 : 0) || ((b.createdAt && b.createdAt.seconds) || 0) - ((a.createdAt && a.createdAt.seconds) || 0); });
        SEL = ADDR.length ? 0 : null; renderAddr();
        var f = $("[data-addr-form]"), pr = F.profile || {};
        if (!ADDR.length) { f.name.value = pr.name || ""; f.phone.value = (pr.phone || "").replace(/^\+91/, ""); f.city.value = pr.city || ""; try { var pin = localStorage.getItem("km_pin"); if (pin) f.pincode.value = pin; } catch (x) {} }
      }).catch(function () { ADDR = []; SEL = null; renderAddr(); });
    });
    document.addEventListener("change", function (e) { if (e.target.name === "addr") { SEL = +e.target.value; renderAddr(); } });
    document.addEventListener("click", function (e) {
      var t = e.target.closest ? e.target : null; if (!t) return;
      if (t.closest("[data-deliver]")) { e.preventDefault(); goPay(); }
      if (t.closest("[data-addr-new]")) { $("[data-addr-form]").hidden = false; }
      if (t.closest("[data-co-change]")) { $("[data-co-pay]").hidden = true; $("[data-co-addr]").classList.remove("km-collapsed"); $("[data-st-pay]").classList.remove("on"); $("[data-st-addr]").classList.replace("done", "on"); }
      if (t.closest("[data-place]")) placeOrder();
    });
    $("[data-addr-form]").addEventListener("submit", function (e) {
      e.preventDefault();
      var f = e.target, msg = $("[data-addr-msg]"), F = fb();
      var a = { name: f.name.value.trim(), phone: f.phone.value.replace(/\D/g, "").slice(-10), pincode: f.pincode.value.trim(), city: f.city.value.trim(), line1: f.line1.value.trim(),
        line2: f.line2.value.trim(), landmark: f.landmark.value.trim(), state: f.state.value, company: f.company.value.trim(), gstin: f.gstin.value.trim().toUpperCase(), isDefault: f.isDefault.checked };
      var err = a.name.length < 2 ? "Please enter the full name." : !/^[6-9]\d{9}$/.test(a.phone) ? "Enter a valid 10-digit mobile number." : !/^[1-9]\d{5}$/.test(a.pincode) ? "Enter a valid 6-digit pincode." :
        !a.city ? "Please enter the city." : a.line1.length < 3 ? "Please enter the flat, house or building." : !a.state ? "Please select the state." :
        a.gstin && !/^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/.test(a.gstin) ? "GSTIN should be 15 characters, like 27ABCDE1234F1Z5." : "";
      if (err) { msg.textContent = err; msg.className = "km-amsg err"; return; }
      Object.keys(a).forEach(function (k) { if (a[k] === "") delete a[k]; });
      a.createdAt = F.FS.serverTimestamp();
      var ref = F.FS.doc(F.FS.collection(F.db, "users", F.user.uid, "addresses"));
      F.FS.setDoc(ref, a).then(function () {
        a._id = ref.id || ""; if (a.isDefault) ADDR.forEach(function (x) { x.isDefault = false; });
        ADDR.unshift(a); SEL = 0; f.reset(); renderAddr(); try { localStorage.setItem("km_pin", a.pincode); } catch (x) {} goPay();
      }).catch(function () { msg.textContent = "Could not save the address. Please try again."; msg.className = "km-amsg err"; });
    });
  })();

  var placing = false;
  function placeOrder() {
    var F = fb(), msg = $("[data-place-msg]"), a = ADDR[SEL];
    if (placing || !F || !F.user || !a || !LINES.length) return;
    if (!$("[data-co-consent]").checked) { msg.textContent = "Please accept the terms to place your order."; msg.className = "km-amsg err"; return; }
    placing = true; var btn = $("[data-place]"); btn.disabled = true; btn.textContent = "PLACING ORDER…";
    var t = totals(LINES), oid = rid("KM"), lid = rid("KW");
    var addr = {}; ["name", "phone", "line1", "line2", "landmark", "city", "state", "pincode", "company", "gstin"].forEach(function (k) { if (a[k]) addr[k] = String(a[k]); });
    var order = { orderId: oid, uid: F.user.uid, leadId: lid,
      items: LINES.map(function (l) { return { id: l.p.id, name: l.p.name, q: l.q, unit: l.p.unit, price: l.unit, mrp: l.p.mrp, gst: l.p.gst, line: l.line }; }),
      address: addr, totals: { mrp: t.mrp, discount: t.disc, coupon: t.coupon, subtotal: t.sub - t.coupon, gst: t.gst, total: t.total }, coupon: t.code,
      payment: "pay_after_confirmation", status: "placed", createdAt: F.FS.serverTimestamp() };
    F.FS.setDoc(F.FS.doc(F.db, "orders", oid), order).then(function () {
      var p = (F.profile && F.profile.email) || F.user.email || "";
      var lead = { leadId: lid, name: a.name, phone: "+91" + a.phone, email: p, city: a.city, product: "Order " + oid, amount: String(t.total), form: "mart-order", page: "Checkout",
        interest: a.company || "", request: oid, note: ("Order " + oid + " · " + LINES.map(function (l) { return l.p.id + " " + l.p.name + " x" + l.q; }).join("; ") + " · Pin " + a.pincode + (t.code ? " · Coupon " + t.code : "")).slice(0, 500),
        consent: true, consentVersion: "2026-12-v1" };
      return (window.kwSaveLead ? window.kwSaveLead(lead) : Promise.resolve()).catch(function () {});
    }).then(function () {
      try { window.kwEvent && kwEvent("purchase", { form: "mart-order", label: oid }); } catch (x) {}
      lset(CK, []); lset(COK, ""); paintCount();
      location.href = "/order/?id=" + encodeURIComponent(oid);
    }).catch(function () {
      placing = false; btn.disabled = false; btn.textContent = "PLACE ORDER";
      msg.textContent = "Could not place your order. Please try again, or WhatsApp us."; msg.className = "km-amsg err";
    });
  }

  /* ---------- orders: confirmation page + lists ---------- */
  var STEPS = ["Order placed", "Confirmed", "Payment received", "Dispatched", "Delivered"];
  var MAP = { new: 0, assigned: 0, attempted: 0, contacted: 1, qualified: 1, meeting: 1, docs: 1, later: 1, submitted: 2, processing: 2, approved: 3, completed: 4, comm_pending: 4, comm_received: 4 };
  function stepOf(stage) { if (stage === "lost" || stage === "not_eligible") return -1; return MAP[stage] == null ? 0 : MAP[stage]; }
  function stepsHTML(i) { return i < 0 ? '<p class="km-ost-closed">This order was cancelled.</p>' : STEPS.map(function (t, k) { return '<li class="' + (k < i ? "done" : k === i ? "now" : "") + '"><span></span>' + t + "</li>"; }).join(""); }
  function getStage(F, lid) { return lid ? F.FS.getDoc(F.FS.doc(F.db, "leads", lid)).then(function (s) { return s.exists() ? s.data().stage : "new"; }).catch(function () { return "new"; }) : Promise.resolve("new"); }
  (function () {
    var box = $("[data-ord]"); if (!box) return;
    var id = new URLSearchParams(location.search).get("id") || "";
    onAuth(function (F) {
      if (!F.user) { $("[data-ord-loading]").hidden = true; $("[data-ord-gate]").hidden = false; return; }
      F.FS.getDoc(F.FS.doc(F.db, "orders", id)).then(function (s) {
        $("[data-ord-loading]").hidden = true;
        if (!s.exists()) { $("[data-ord-loading]").hidden = false; $("[data-ord-loading]").innerHTML = '<p class="km-empty">Order not found. <a href="/track-order/">See your orders</a>.</p>'; return; }
        var o = s.data(); box.hidden = false;
        $("[data-o-id]").textContent = o.orderId; $("[data-o-date]").textContent = fmt(o.createdAt);
        $("[data-o-items]").innerHTML = o.items.map(function (x) { return '<div class="km-coi"><span>' + esc(x.name) + "<small>Qty " + x.q + " × " + inr(x.price) + " (+" + x.gst + "% GST)</small></span><b>" + inr(x.line) + "</b></div>"; }).join("");
        $("[data-o-addr]").innerHTML = addrLine(o.address);
        var T = o.totals;
        $("[data-o-sum]").innerHTML = "<p><span>Total MRP</span><b>" + inr(T.mrp) + "</b></p><p><span>Discount on MRP</span><b class=km-green>−" + inr(T.discount) + "</b></p>" + (T.coupon ? "<p><span>Coupon " + esc(o.coupon) + "</span><b class=km-green>−" + inr(T.coupon) + "</b></p>" : "") +
          "<p><span>Sub-total</span><b>" + inr(T.subtotal) + "</b></p><p><span>GST</span><b>" + inr(T.gst) + "</b></p><p><span>Delivery</span><b>Confirmed with order</b></p><p class=km-tot><span>Amount payable</span><b>" + inr(T.total) + "</b></p>";
        getStage(F, o.leadId).then(function (st) { $("[data-o-steps]").innerHTML = stepsHTML(stepOf(st)); });
      }).catch(function () { $("[data-ord-loading]").innerHTML = '<p class="km-empty">Could not load this order. Please refresh.</p>'; });
    });
  })();
  (function () {
    var boxes = $$("[data-shop-orders]"); if (!boxes.length) return;
    onAuth(function (F) {
      if (!F.user) { boxes.forEach(function (b) { b.innerHTML = ""; }); return; }
      F.FS.getDocs(F.FS.query(F.FS.collection(F.db, "orders"), F.FS.where("uid", "==", F.user.uid))).then(function (s) {
        var rows = s.docs.map(function (d) { return d.data(); }).sort(function (a, b) { return ((b.createdAt && b.createdAt.seconds) || 0) - ((a.createdAt && a.createdAt.seconds) || 0); });
        if (!rows.length) { boxes.forEach(function (b) { b.innerHTML = ""; }); return; }
        Promise.all(rows.map(function (o) { return getStage(F, o.leadId); })).then(function (stages) {
          var h = "<h2>My orders</h2>" + rows.map(function (o, i) {
            var k = stepOf(stages[i]);
            return '<article class="km-order"><header><div><b>Order</b> <code>' + esc(o.orderId) + "</code><br><small>" + fmt(o.createdAt) + " · " + o.items.length + " item(s) · " + inr(o.totals.total) + '</small></div><span class="km-obadge' + (k < 0 ? " closed" : "") + '">' + (k < 0 ? "Cancelled" : STEPS[k]) + "</span></header><p>" +
              o.items.slice(0, 3).map(function (x) { return esc(x.name) + " × " + x.q; }).join(", ") + (o.items.length > 3 ? "…" : "") + '</p><ol class="km-ost">' + stepsHTML(k) + '</ol><p><a href="/order/?id=' + encodeURIComponent(o.orderId) + '">View order details ›</a></p></article>';
          }).join("") + "<h2>Quote requests</h2>";
          boxes.forEach(function (b) { b.innerHTML = h; });
        });
      }).catch(function () {});
    });
  })();

  renderCart();
})();
