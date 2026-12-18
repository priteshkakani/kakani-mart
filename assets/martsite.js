/* KakaniMart: quote cart (localStorage), search + suggestions, listing filters, hero slider. No payments. */
(function () {
  "use strict";
  var KEY = "km_cart";
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var esc = function (t) { return String(t == null ? "" : t).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  var inr = function (n) { return "₹" + Math.round(n).toLocaleString("en-IN"); };
  var DATA = null;
  function data() { return DATA ? Promise.resolve(DATA) : fetch("/assets/products.json").then(function (r) { return r.json(); }).then(function (d) { DATA = d; return d; }); }
  function getCart() { try { return JSON.parse(localStorage.getItem(KEY) || "[]"); } catch (e) { return []; } }
  function setCart(c) { try { localStorage.setItem(KEY, JSON.stringify(c)); } catch (e) {} paintCount(); }
  function paintCount() {
    var n = getCart().reduce(function (a, i) { return a + i.q; }, 0);
    $$(".km-cc").forEach(function (b) { b.textContent = n; b.hidden = !n; });
  }
  function toast(html) {
    var t = $(".km-toast"); if (!t) { t = document.createElement("div"); t.className = "km-toast"; t.setAttribute("role", "status"); document.body.appendChild(t); }
    t.innerHTML = html; t.hidden = false; clearTimeout(t._h); t._h = setTimeout(function () { t.hidden = true; }, 3200);
  }
  function add(id, q) {
    var c = getCart(), it = c.find(function (i) { return i.id === id; });
    if (it) it.q += q; else c.push({ id: id, q: q });
    setCart(c);
    try { window.dataLayer && dataLayer.push({ event: "add_to_quote_cart", item_id: id, quantity: q }); } catch (e) {}
    toast('Added to quote cart <a href="/cart/">View cart</a>');
  }

  document.addEventListener("click", function (ev) {
    var b = ev.target.closest && ev.target.closest("[data-add]");
    if (b) {
      var qi = $("[data-qty]"), q = 1;
      if (qi && b.closest(".km-buy")) q = Math.max(parseInt(qi.min || "1", 10), parseInt(qi.value || "1", 10) || 1);
      add(b.getAttribute("data-add"), q);
      b.classList.add("added"); b.textContent = "✓ Added"; setTimeout(function () { b.classList.remove("added"); b.textContent = "Add to quote cart"; }, 1600);
      return;
    }
    var ab = ev.target.closest && ev.target.closest(".km-allbtn");
    if (ab) ab.parentNode.classList.toggle("open");
    var bg = ev.target.closest && ev.target.closest(".km-burger");
    if (bg) { var ac = $(".km-allcats"); ac.classList.toggle("open"); bg.setAttribute("aria-expanded", ac.classList.contains("open")); ac.scrollIntoView({ block: "nearest" }); }
  });

  /* cart page */
  function renderCart() {
    var box = $("[data-cart]"); if (!box) return;
    data().then(function (d) {
      var by = {}; d.forEach(function (p) { by[p.id] = p; });
      var c = getCart().filter(function (i) { return by[i.id]; });
      var sub = 0, gst = 0, n = 0, lines = [];
      box.innerHTML = c.length ? c.map(function (i) {
        var p = by[i.id], amt = p.price * i.q; sub += amt; gst += amt * p.gst / 100; n += i.q;
        lines.push(p.id + " " + p.name + " x" + i.q);
        return '<div class="km-ci" data-ci="' + p.id + '"><span class="km-ciimg" style="background:' + p.col + '">' + p.icon + '</span><div><a href="/p/' + p.slug + '/">' + esc(p.name) + '</a><small>' + esc(p.s) + ' · ' + inr(p.price) + ' per ' + esc(p.unit) + ' (sample)</small></div>' +
          '<label>Qty <input type="number" min="1" value="' + i.q + '" data-cq="' + p.id + '"></label><button type="button" data-rm="' + p.id + '">Remove</button></div>';
      }).join("") : '<p class="km-empty">Your quote cart is empty. <a href="/categories/">Browse categories</a>.</p>';
      var set = function (s, v) { var el = $(s); if (el) el.textContent = v; };
      set("[data-ct-n]", n); set("[data-ct-sub]", inr(sub)); set("[data-ct-gst]", inr(gst)); set("[data-ct-tot]", inr(sub + gst));
      var note = $("[data-cart-note]"); if (note) note.value = ("Quote cart: " + lines.join("; ")).slice(0, 500);
      var f = $("#mart-rfq-form"); if (f) f.hidden = !c.length;
    });
  }
  document.addEventListener("change", function (ev) {
    var t = ev.target;
    if (t.matches && t.matches("[data-cq]")) {
      var c = getCart(), it = c.find(function (i) { return i.id === t.getAttribute("data-cq"); });
      if (it) { it.q = Math.max(1, parseInt(t.value, 10) || 1); setCart(c); renderCart(); }
    }
    if (t.matches && (t.matches("[data-f]") || t.matches("[data-sort]"))) filter();
  });
  document.addEventListener("click", function (ev) {
    var r = ev.target.closest && ev.target.closest("[data-rm]");
    if (r) { setCart(getCart().filter(function (i) { return i.id !== r.getAttribute("data-rm"); })); renderCart(); }
    var cl = ev.target.closest && ev.target.closest("[data-f-clear]");
    if (cl) { $$("[data-f]").forEach(function (i) { i.checked = false; }); filter(); }
  });

  /* listing filters + sort */
  function filter() {
    var g = $("[data-grid]"); if (!g) return;
    var subs = $$('[data-f="sub"]:checked').map(function (i) { return i.value; });
    var pr = $('[data-f="pr"]:checked'), lo = 0, hi = Infinity;
    if (pr) { var a = pr.value.split("-"); lo = +a[0]; hi = +a[1]; }
    var cards = $$(".km-card", g), shown = 0;
    cards.forEach(function (c) {
      var p = +c.getAttribute("data-price"), ok = (!subs.length || subs.indexOf(c.getAttribute("data-sub")) >= 0) && p >= lo && p <= hi;
      c.hidden = !ok; if (ok) shown++;
    });
    var s = $("[data-sort]"), mode = s ? s.value : "rel";
    if (!g._orig) g._orig = cards.slice();
    var order = g._orig.slice();
    if (mode === "lo") order.sort(function (a, b) { return a.getAttribute("data-price") - b.getAttribute("data-price"); });
    if (mode === "hi") order.sort(function (a, b) { return b.getAttribute("data-price") - a.getAttribute("data-price"); });
    if (mode === "off") order.sort(function (a, b) { return off(b) - off(a); });
    order.forEach(function (c) { g.appendChild(c); });
    var sh = $("[data-shown]"); if (sh) sh.textContent = shown;
    var em = $(".km-empty", g.parentNode); if (em) em.hidden = !!shown;
  }
  function off(c) { var i = c.querySelector(".km-img i"); return i ? parseInt(i.textContent, 10) : 0; }

  /* search */
  function score(p, words) {
    var hay = (p.name + " " + p.catName + " " + p.subName + " " + p.s).toLowerCase(), s = 0;
    for (var i = 0; i < words.length; i++) { if (hay.indexOf(words[i]) < 0) return 0; s += p.name.toLowerCase().indexOf(words[i]) >= 0 ? 2 : 1; }
    return s;
  }
  function find(q, d) {
    var w = q.toLowerCase().split(/\s+/).filter(Boolean); if (!w.length) return [];
    return d.map(function (p) { return [score(p, w), p]; }).filter(function (x) { return x[0]; }).sort(function (a, b) { return b[0] - a[0]; }).map(function (x) { return x[1]; });
  }
  function mini(p) {
    return '<article class="km-card"><a class="km-img" href="/p/' + p.slug + '/" style="background:' + p.col + '"><span>' + p.icon + '</span><em>SAMPLE</em>' + (p.off >= 5 ? "<i>" + p.off + "% off</i>" : "") + '</a><div class="km-cb"><a class="km-cn" href="/p/' + p.slug + '/">' + esc(p.name) + '</a><small>' + esc(p.s) + ' · Sample brand</small><div class="km-pr"><b>' + inr(p.price) + '</b><s>' + inr(p.mrp) + '</s></div><small class="km-gst">+' + p.gst + '% GST · per ' + esc(p.unit) + '</small><button class="km-btn km-add" type="button" data-add="' + p.id + '">Add to quote cart</button></div></article>';
  }
  function searchPage() {
    var g = $("[data-search-grid]"); if (!g) return;
    var q = new URLSearchParams(location.search).get("q") || "";
    var inp = $(".km-search input"); if (inp) inp.value = q;
    data().then(function (d) {
      var r = q ? find(q, d) : d.slice(0, 40);
      var h = $("[data-sq]"); if (h) h.textContent = q ? r.length + ' results for "' + q + '"' : "All products";
      g.innerHTML = r.map(mini).join("");
      $("[data-search-empty]").hidden = !!r.length;
      try { window.dataLayer && q && dataLayer.push({ event: "search", search_term: q }); } catch (e) {}
    });
  }
  function suggest() {
    var inp = $(".km-search input"), box = $(".km-sugg"); if (!inp || !box) return;
    var t;
    inp.addEventListener("input", function () {
      clearTimeout(t); t = setTimeout(function () {
        var q = inp.value.trim(); if (q.length < 2) { box.hidden = true; return; }
        data().then(function (d) {
          var r = find(q, d).slice(0, 7);
          box.innerHTML = r.map(function (p) { return '<a href="/p/' + p.slug + '/"><span>' + p.icon + "</span><span>" + esc(p.name) + "<br><small>in " + esc(p.subName) + "</small></span></a>"; }).join("") +
            '<a href="/search/?q=' + encodeURIComponent(q) + '"><span>🔍</span><span>See all results for "' + esc(q) + '"</span></a>';
          box.hidden = false;
        });
      }, 120);
    });
    document.addEventListener("click", function (ev) { if (!ev.target.closest(".km-search")) box.hidden = true; });
  }

  /* hero slider */
  function slider() {
    var s = $("#km-slides"); if (!s) return;
    var n = s.children.length, i = 0, dots = $(".km-dots");
    for (var k = 0; k < n; k++) { var b = document.createElement("button"); b.type = "button"; b.setAttribute("aria-label", "Slide " + (k + 1)); b.dataset.i = k; dots.appendChild(b); }
    function go(j) { i = (j + n) % n; s.style.transform = "translateX(" + (-100 * i) + "%)"; $$("button", dots).forEach(function (d, x) { d.classList.toggle("on", x === i); }); }
    dots.addEventListener("click", function (e) { if (e.target.dataset.i) { go(+e.target.dataset.i); } });
    go(0); setInterval(function () { if (!document.hidden) go(i + 1); }, 5500);
  }


  /* ⋮ more menu */
  (function () {
    var b = $(".km-dotsbtn"), m = $(".km-more"); if (!b || !m) return;
    b.addEventListener("click", function (e) { e.stopPropagation(); m.hidden = !m.hidden; b.setAttribute("aria-expanded", !m.hidden); });
    document.addEventListener("click", function (e) { if (!e.target.closest(".km-dots3")) { m.hidden = true; b.setAttribute("aria-expanded", "false"); } });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape") { m.hidden = true; b.setAttribute("aria-expanded", "false"); } });
  })();

  /* pincode */
  (function () {
    var PK = "km_pin", box = $("#km-pinbox"); if (!box) return;
    var get = function () { try { return localStorage.getItem(PK) || ""; } catch (e) { return ""; } };
    var msg = $("[data-pin-msg]"), inp = $("#km-pin-in");
    function paint() {
      var p = get();
      $$("[data-pin-label]").forEach(function (l) { l.textContent = p || (l.closest(".km-dcheck") ? "your pincode" : "Enter pincode"); });
      var eta = $("[data-pin-eta]"); if (eta && p) eta.textContent = "We deliver across India. Delivery time and charges to " + p + " are confirmed in your quote.";
    }
    function say(t, ok) { msg.hidden = false; msg.textContent = t; msg.className = "km-pinmsg " + (ok ? "ok" : "err"); }
    function open() { box.hidden = false; msg.hidden = true; inp.value = get(); setTimeout(function () { inp.focus(); }, 50); try { sessionStorage.setItem("km_pin_seen", "1"); } catch (e) {} }
    function close() { box.hidden = true; }
    function save(p) {
      try { localStorage.setItem(PK, p); } catch (e) {}
      paint(); say("Pincode " + p + " saved. Delivery details will be in your quote.", true);
      try { window.kwEvent && kwEvent("pincode_set", { label: p.slice(0, 3) }); } catch (e) {}
      setTimeout(close, 900);
    }
    document.addEventListener("click", function (e) {
      if (e.target.closest("[data-pin-open]")) open();
      if (e.target.closest("[data-pin-close]") || e.target === box) close();
    });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape" && !box.hidden) close(); });
    inp.addEventListener("input", function () { inp.value = inp.value.replace(/\D/g, "").slice(0, 6); });
    $("[data-pin-form]").addEventListener("submit", function (e) {
      e.preventDefault();
      var p = inp.value.trim();
      if (!/^[1-9][0-9]{5}$/.test(p)) { say("Please enter a valid 6-digit pincode.", false); return; }
      save(p);
    });
    $("[data-pin-geo]").addEventListener("click", function () {
      if (!navigator.geolocation) { say("Location is not available in this browser. Please type your pincode.", false); return; }
      say("Finding your location…", true);
      navigator.geolocation.getCurrentPosition(function (pos) {
        var u = "https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=18&lat=" + pos.coords.latitude.toFixed(4) + "&lon=" + pos.coords.longitude.toFixed(4);
        fetch(u, { headers: { "Accept": "application/json" } }).then(function (r) { return r.json(); }).then(function (j) {
          var p = j && j.address && String(j.address.postcode || "").replace(/\s/g, "");
          if (/^[1-9][0-9]{5}$/.test(p)) { inp.value = p; save(p); } else say("Could not find a pincode for your location. Please type it.", false);
        }).catch(function () { say("Could not look up your location. Please type your pincode.", false); });
      }, function () { say("Location permission was not given. Please type your pincode.", false); }, { timeout: 10000, maximumAge: 600000 });
    });
    paint();
    var first = true; try { first = !get() && !sessionStorage.getItem("km_pin_seen") && !localStorage.getItem("km_pin_skip"); } catch (e) {}
    if (first && !/\/(cart|account)\//.test(location.pathname) && !navigator.webdriver) setTimeout(function () { if (!get()) open(); }, 3500);
  })();

  paintCount(); renderCart(); searchPage(); suggest(); slider();
  document.addEventListener("kw:lead-saved", function () { if ($("[data-cart]")) { setCart([]); renderCart(); } });
})();
