// Analytics with Google Consent Mode v2 (advanced). GA4, GTM and Clarity load for every visit, but until the visitor
// accepts, analytics_storage stays "denied": Google receives cookie-free, anonymous pings (no cookies, no client ID) and
// Clarity runs in cookieless mode. Accepting turns on analytics cookies. Advertising storage is always denied, and the
// Meta Pixel / Google Ads tags load only after acceptance.
// Never send names, phone numbers, emails, amounts or other personal or financial data: events carry only
// the event name, page path, form type and product key.
window.KW_ANALYTICS = {
  ga4: "G-XCSMR78DFD", // Google Analytics 4 (sent via gtag directly)
  gtm: "GTM-54W87S3C", // Google Tag Manager (do NOT add a GA4 tag inside GTM: GA4 is sent directly)
  ads: "",        // e.g. "AW-XXXXXXXXX" (Google Ads conversion tracking)
  adsLeadLabel: "", // conversion label for a saved enquiry
  metaPixel: "",  // e.g. "123456789012345" (Meta Pixel)
  clarity: "zuw443p37s", // Microsoft Clarity (project set to Strict masking)
};
(function () {
  const A = window.KW_ANALYTICS, on = A.ga4 || A.gtm || A.ads || A.metaPixel || A.clarity;
  const KEY = "kw_consent";
  let state = null; try { state = localStorage.getItem(KEY); } catch (e) {}
  window.dataLayer = window.dataLayer || [];
  const ALLOWED = ["page", "form", "product", "label", "status", "step", "method", "link_type", "landing_page"];
  // First page of the visit (path only, no query string) so conversions can be tied to the landing page.
  let landing = ""; try { landing = sessionStorage.getItem("kw_landing") || ""; if (!landing) { landing = location.pathname; sessionStorage.setItem("kw_landing", landing); } } catch (e) { landing = location.pathname; }
  const sent = new Set();
  // Consent Mode defaults must be set before any Google tag loads.
  window.gtag = window.gtag || function () { window.dataLayer.push(arguments); };
  window.gtag("consent", "default", { analytics_storage: state === "yes" ? "granted" : "denied", ad_storage: "denied", ad_user_data: "denied", ad_personalization: "denied", functionality_storage: "granted", security_storage: "granted", wait_for_update: 500 });
  window.gtag("set", "url_passthrough", false);
  window.gtag("set", "ads_data_redaction", true);
  window.kwEvent = (name, params = {}) => {
    if (!on) return;
    const p = { page: location.pathname, landing_page: landing };
    ALLOWED.forEach((k) => { if (params[k] != null) p[k] = String(params[k]).slice(0, 60); });
    window.dataLayer.push({ event: name, ...p });
    if (window.gtag) window.gtag("event", name, p);
    if (window.clarity) window.clarity("event", name);
    if (state === "yes" && window.fbq && name === "enquiry_form_success") window.fbq("track", "Lead");
    if (state === "yes" && window.gtag && A.ads && A.adsLeadLabel && name === "enquiry_form_success") window.gtag("event", "conversion", { send_to: `${A.ads}/${A.adsLeadLabel}` });
  };
  // Fire an event at most once for a given key (e.g. one success per lead reference, one calculator_used per page).
  window.kwEventOnce = (name, key, params) => { const k = name + "|" + key; if (sent.has(k)) return; sent.add(k); window.kwEvent(name, params); };
  // product_view: product and service pages carry a product key on their enquiry form or a data-product on <main>.
  const productView = () => {
    const m = document.querySelector("main[data-product]"), f = document.querySelector("form[data-pkey]");
    const key = (m && m.dataset.product) || (f && f.dataset.pkey) || "";
    if (key && /^\/(mutual-funds|services|bonds|fixed-deposits|insurance|loans|credit-cards|nps|pms|aif|sif|investments|start-a-sip|invest-lump-sum|explore-fixed-deposits|invest-in-bonds|understand-pms|compare-home-loans)\//.test(location.pathname)) window.kwEventOnce("product_view", location.pathname, { product: key });
  };
  let loaded = false;
  const load = () => {
    if (loaded) return; loaded = true;
    if (A.gtm) {
      window.dataLayer.push({ "gtm.start": Date.now(), event: "gtm.js" });
      const s = document.createElement("script"); s.async = true; s.src = `https://www.googletagmanager.com/gtm.js?id=${A.gtm}`; document.head.appendChild(s);
    }
    const gid = A.ga4 || A.ads;
    if (gid) {
      const s = document.createElement("script"); s.async = true; s.src = `https://www.googletagmanager.com/gtag/js?id=${gid}`; document.head.appendChild(s);
      window.gtag("js", new Date());
      if (A.ga4) window.gtag("config", A.ga4, { anonymize_ip: true, allow_google_signals: false, allow_ad_personalization_signals: false });
      if (A.ads && state === "yes") window.gtag("config", A.ads);
    }
    if (A.clarity) {
      (function (c, l, a, r, i, t, y) { c[a] = c[a] || function () { (c[a].q = c[a].q || []).push(arguments); }; t = l.createElement(r); t.async = 1; t.src = "https://www.clarity.ms/tag/" + i; y = l.getElementsByTagName(r)[0]; y.parentNode.insertBefore(t, y); })(window, document, "clarity", "script", A.clarity);
      window.clarity("consentv2", { ad_Storage: "denied", analytics_Storage: state === "yes" ? "granted" : "denied" });
    }
    setTimeout(productView, 0);
    if (A.metaPixel && state === "yes") {
      !function (f, b, e, v, n, t, s) { if (f.fbq) return; n = f.fbq = function () { n.callMethod ? n.callMethod.apply(n, arguments) : n.queue.push(arguments); }; if (!f._fbq) f._fbq = n; n.push = n; n.loaded = !0; n.version = "2.0"; n.queue = []; t = b.createElement(e); t.async = !0; t.src = v; s = b.getElementsByTagName(e)[0]; s.parentNode.insertBefore(t, s); }(window, document, "script", "https://connect.facebook.net/en_US/fbevents.js");
      window.fbq("init", A.metaPixel); window.fbq("track", "PageView");
    }
  };
  // Delegated conversion events. Only non-personal labels are sent (never numbers, names, emails or amounts).
  const once = new Set();
  const txt = (el) => (el.getAttribute("aria-label") || el.textContent || "").trim().replace(/\s+/g, " ").replace(/[0-9@+]/g, "").slice(0, 40);
  document.addEventListener("click", (e) => {
    const a = e.target.closest("a, button"); if (!a) return;
    const href = a.getAttribute("href") || "";
    if (/wa\.me/i.test(href)) return; // whatsapp_click is sent by script.js
    if (/^tel:/i.test(href)) return window.kwEvent("phone_click", { label: txt(a) });
    if (/^mailto:/i.test(href)) return window.kwEvent("email_click", { label: txt(a) });
    if (/check-eligibility/.test(href)) return window.kwEvent("eligibility_cta", { label: txt(a) });
    if (/\/app\//.test(href) || a.closest(".tb-app")) return window.kwEvent("app_cta", { label: txt(a) });
    if (/invest|book fd|send investment/i.test(txt(a))) return window.kwEvent("invest_click", { label: txt(a) });
    if (/compare/i.test(txt(a))) return window.kwEvent("compare_click", { label: txt(a) });
  }, true);
  document.addEventListener("input", (e) => {
    const f = e.target.closest && e.target.closest(".calc, [data-calc], .calculator, form.calc-form"); if (!f) return;
    window.kwEventOnce("calculator_used", location.pathname, { label: (document.title || "").split("|")[0].trim().slice(0, 40) });
  });
  if (!on) return;
  load(); // always: cookie-free until the visitor accepts (Consent Mode)
  if (state === "yes" || state === "no") return;
  const bar = document.createElement("div");
  bar.className = "kw-consent"; bar.setAttribute("role", "dialog"); bar.setAttribute("aria-label", "Cookie choice");
  bar.innerHTML = '<p>We count visits anonymously, without cookies, to improve this site. Accept to also allow analytics cookies. No names, phone numbers or financial details are ever sent. <a href="https://kakaniwealth.com/legal/cookie-policy/">Cookie policy</a></p><div><button type="button" class="btn btn-primary" data-c="no">Only essential</button><button type="button" class="btn btn-accent" data-c="yes">Accept analytics</button></div>';
  bar.addEventListener("click", (e) => {
    const c = e.target.closest("[data-c]"); if (!c) return;
    state = c.dataset.c; try { localStorage.setItem(KEY, state); } catch (x) {}
    bar.remove();
    const g = state === "yes" ? "granted" : "denied";
    window.gtag("consent", "update", { analytics_storage: g });
    if (window.clarity) window.clarity("consentv2", { ad_Storage: "denied", analytics_Storage: g });
    window.kwEvent("consent_choice", { status: state });
  });
  document.addEventListener("DOMContentLoaded", () => document.body.appendChild(bar));
})();
