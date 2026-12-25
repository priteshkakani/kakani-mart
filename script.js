(() => {
  const WA_NUMBER = "918618302179";

  // Correct legacy static form notes across pages until the next full site rebuild.
  const oldLeadNote = "Your enquiry is saved securely first and you get a reference number. WhatsApp is optional.";
  const accurateLeadNote = "We try to save your enquiry securely. A reference number is shown only after a successful save. If saving fails, use the WhatsApp option. WhatsApp is optional.";
  document.querySelectorAll(".small-note").forEach((note) => {
    if (note.innerHTML.includes(oldLeadNote)) note.innerHTML = note.innerHTML.replace(oldLeadNote, accurateLeadNote);
  });

  /* ---------- Header & nav ---------- */
  const header = document.querySelector(".site-header");
  const nav = document.getElementById("primary-nav");
  const toggle = document.querySelector(".nav-toggle");

  const onScroll = () => {
    header && header.classList.toggle("is-scrolled", window.scrollY > 10);
  };
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  // mark current page in nav
  const path = location.pathname.replace(/index\.html$/, "");
  document.querySelectorAll(".nav a, .dd-menu a").forEach((a) => {
    const href = a.getAttribute("href") || "";
    if (href === path || (href !== "/" && !href.includes("#") && path.startsWith(href))) {
      a.classList.add("is-active");
      const dd = a.closest(".nav-dd");
      dd && dd.querySelector(".dd-toggle").classList.add("is-active");
    }
  });

  // dropdowns: click/tap to toggle (hover handled in CSS on desktop)
  document.querySelectorAll(".nav-dd").forEach((dd) => {
    const btn = dd.querySelector(".dd-toggle");
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      const open = dd.classList.toggle("is-open");
      btn.setAttribute("aria-expanded", String(open));
      document.querySelectorAll(".nav-dd").forEach((o) => { if (o !== dd) { o.classList.remove("is-open"); o.querySelector(".dd-toggle").setAttribute("aria-expanded", "false"); } });
    });
  });
  document.addEventListener("click", () => document.querySelectorAll(".nav-dd.is-open").forEach((o) => o.classList.remove("is-open")));

  if (toggle && nav) {
    toggle.addEventListener("click", () => {
      const open = toggle.getAttribute("aria-expanded") === "true";
      toggle.setAttribute("aria-expanded", String(!open));
      nav.classList.toggle("is-open", !open);
    });
    nav.querySelectorAll("a").forEach((l) =>
      l.addEventListener("click", () => {
        toggle.setAttribute("aria-expanded", "false");
        nav.classList.remove("is-open");
      })
    );
  }

  /* ---------- Formatting ---------- */
  const inr = (v) => "₹" + Math.round(v).toLocaleString("en-IN");
  const short = (v) => {
    if (v >= 1e7) return "₹" + (v / 1e7).toFixed(2) + " Cr";
    if (v >= 1e5) return "₹" + (v / 1e5).toFixed(2) + " L";
    return inr(v);
  };

  /* ---------- Calculators ---------- */
  const sipFV = (p, rate, years) => {
    const i = rate / 1200;
    const m = years * 12;
    if (i === 0) return p * m;
    return p * ((Math.pow(1 + i, m) - 1) / i) * (1 + i);
  };
  const sipNeeded = (target, rate, years) => target / sipFV(1, rate, years);


  // ---- insurance and tax helpers (tax year 2026–27: slabs unchanged by Budget 2026)
  const idvDep = (mo) => (mo <= 6 ? 5 : mo <= 12 ? 15 : mo <= 24 ? 20 : mo <= 36 ? 30 : mo <= 48 ? 40 : 50);
  const motorCalc = ({ price, mo, ncb }) => {
    const d = mo <= 60 ? idvDep(mo) : Math.min(50 + Math.ceil((mo - 60) / 12) * 5, 75);
    const idv = price * (1 - d / 100), pct = [0, 20, 25, 35, 45, 50][ncb];
    return { main: ["Estimated IDV (payout on theft / total loss)", idv], rows: [["Depreciation" + (mo > 60 ? " (approx., agreed with insurer)" : ""), null, d + "%"],
      ["No-claim bonus", null, pct + "% off own-damage premium"], ["Return-to-invoice gap", mo <= 36 ? price - idv : null, mo <= 36 ? null : "RTI usually only for newer vehicles"],
      ["Zero depreciation add-on", null, mo <= 60 ? "Usually available" : "Usually not available"], ["Third-party cover", null, "Mandatory; premium set by IRDAI"]] };
  };
  const slabTax = (t, slabs) => { let tax = 0, prev = 0; for (const [lim, r] of slabs) { if (t > prev) tax += (Math.min(t, lim) - prev) * r; prev = lim; } return tax; };
  const surcharge = (t, tax, cap) => { const r = t > 50000000 ? cap : t > 20000000 ? Math.min(0.25, cap) : t > 10000000 ? 0.15 : t > 5000000 ? 0.1 : 0; return tax * r; };
  const taxNew = (inc) => {
    const t = Math.max(inc - 75000, 0);
    let tax = slabTax(t, [[400000, 0], [800000, 0.05], [1200000, 0.1], [1600000, 0.15], [2000000, 0.2], [2400000, 0.25], [Infinity, 0.3]]);
    if (t <= 1200000) tax = 0; else tax = Math.min(tax, t - 1200000);
    return Math.round((tax + surcharge(t, tax, 0.25)) * 1.04);
  };
  const taxOld = (inc, ded, hra, ag) => {
    const t = Math.max(inc - 50000 - ded - hra, 0), ex = [0, 250000, 300000, 500000][ag];
    let tax = slabTax(t, [[ex, 0], [500000, 0.05], [1000000, 0.2], [Infinity, 0.3]].filter(([l], i) => i === 0 || l > ex));
    if (t <= 500000) tax = 0;
    return Math.round((tax + surcharge(t, tax, 0.37)) * 1.04);
  };
  const EMI = (p, r, n) => { r = r / 1200; return r ? p * r * Math.pow(1 + r, n) / (Math.pow(1 + r, n) - 1) : p / n; };
  const PFOR = (e, r, n) => { r = r / 1200; return r ? e * (Math.pow(1 + r, n) - 1) / (r * Math.pow(1 + r, n)) : e * n; };
  const RATEFOR = (p, e, n) => { let lo = 0.0001, hi = 200; for (let k = 0; k < 100; k++) { const m = (lo + hi) / 2; if (EMI(p, m, n) > e) hi = m; else lo = m; } return (lo + hi) / 2; };
  const EMIRUN = ({ amt, rate, yrs }) => { const n = yrs * 12, e = EMI(amt, rate, n), i = e * n - amt; return { main: ["Monthly EMI", e], rows: [["Principal", amt], ["Total interest", i], ["Total payable", e * n]], bar: [amt, i], legend: ["Principal", "Interest"] }; };
  const CALCS = {
    sip: {
      fields: [
        { id: "amt", label: "Monthly SIP", min: 500, max: 200000, step: 500, value: 10000, fmt: inr },
        { id: "rate", label: "Expected return (p.a.)", min: 1, max: 20, step: 0.5, value: 12, fmt: (v) => v + "%" },
        { id: "yrs", label: "Time period", min: 1, max: 40, step: 1, value: 15, fmt: (v) => v + " yrs" },
      ],
      run: ({ amt, rate, yrs }) => {
        const fv = sipFV(amt, rate, yrs);
        const inv = amt * yrs * 12;
        return { main: ["Estimated value", fv], rows: [["Amount invested", inv], ["Estimated gains", fv - inv]], bar: [inv, fv - inv] };
      },
    },
    stepup: {
      fields: [
        { id: "amt", label: "Starting monthly SIP", min: 500, max: 200000, step: 500, value: 10000, fmt: inr },
        { id: "step", label: "Annual step-up", min: 0, max: 25, step: 1, value: 10, fmt: (v) => v + "%" },
        { id: "rate", label: "Expected return (p.a.)", min: 1, max: 20, step: 0.5, value: 12, fmt: (v) => v + "%" },
        { id: "yrs", label: "Time period", min: 1, max: 40, step: 1, value: 15, fmt: (v) => v + " yrs" },
      ],
      run: ({ amt, step, rate, yrs }) => {
        const i = rate / 1200;
        let fv = 0, inv = 0, p = amt;
        for (let m = 1; m <= yrs * 12; m++) {
          fv = (fv + p) * (1 + i);
          inv += p;
          if (m % 12 === 0) p *= 1 + step / 100;
        }
        const flat = sipFV(amt, rate, yrs);
        return { main: ["Estimated value", fv], rows: [["Amount invested", inv], ["Estimated gains", fv - inv], ["Extra vs flat SIP", fv - flat]], bar: [inv, fv - inv] };
      },
    },
    lumpsum: {
      fields: [
        { id: "amt", label: "One-time investment", min: 10000, max: 10000000, step: 10000, value: 500000, fmt: inr },
        { id: "rate", label: "Expected return (p.a.)", min: 1, max: 20, step: 0.5, value: 12, fmt: (v) => v + "%" },
        { id: "yrs", label: "Time period", min: 1, max: 40, step: 1, value: 10, fmt: (v) => v + " yrs" },
      ],
      run: ({ amt, rate, yrs }) => {
        const fv = amt * Math.pow(1 + rate / 100, yrs);
        return { main: ["Estimated value", fv], rows: [["Amount invested", amt], ["Estimated gains", fv - amt]], bar: [amt, fv - amt] };
      },
    },
    goal: {
      fields: [
        { id: "cost", label: "Goal cost today", min: 100000, max: 50000000, step: 50000, value: 2500000, fmt: inr },
        { id: "yrs", label: "Years to goal", min: 1, max: 30, step: 1, value: 12, fmt: (v) => v + " yrs" },
        { id: "inf", label: "Inflation", min: 0, max: 12, step: 0.5, value: 6, fmt: (v) => v + "%" },
        { id: "rate", label: "Expected return (p.a.)", min: 1, max: 20, step: 0.5, value: 12, fmt: (v) => v + "%" },
      ],
      run: ({ cost, yrs, inf, rate }) => {
        const future = cost * Math.pow(1 + inf / 100, yrs);
        const sip = sipNeeded(future, rate, yrs);
        const lump = future / Math.pow(1 + rate / 100, yrs);
        return { main: ["Monthly SIP needed", sip], rows: [["Goal cost in " + yrs + " yrs", future], ["OR one-time investment today", lump], ["Total SIP invested", sip * yrs * 12]] };
      },
    },
    retire: {
      fields: [
        { id: "age", label: "Current age", min: 18, max: 60, step: 1, value: 35, fmt: (v) => v + " yrs" },
        { id: "rage", label: "Retirement age", min: 40, max: 70, step: 1, value: 60, fmt: (v) => v + " yrs" },
        { id: "life", label: "Life expectancy", min: 70, max: 100, step: 1, value: 85, fmt: (v) => v + " yrs" },
        { id: "exp", label: "Monthly expenses today", min: 10000, max: 500000, step: 5000, value: 50000, fmt: inr },
        { id: "inf", label: "Inflation", min: 0, max: 12, step: 0.5, value: 6, fmt: (v) => v + "%" },
        { id: "pre", label: "Return before retirement", min: 1, max: 18, step: 0.5, value: 12, fmt: (v) => v + "%" },
        { id: "post", label: "Return after retirement", min: 1, max: 12, step: 0.5, value: 7, fmt: (v) => v + "%" },
      ],
      run: ({ age, rage, life, exp, inf, pre, post }) => {
        const yrsToRet = Math.max(rage - age, 1);
        const retYrs = Math.max(life - rage, 1);
        const monthlyAtRet = exp * Math.pow(1 + inf / 100, yrsToRet);
        const annual = monthlyAtRet * 12;
        const g = (1 + post / 100) / (1 + inf / 100) - 1;
        const corpus = Math.abs(g) < 1e-9 ? annual * retYrs : annual * ((1 - Math.pow(1 + g, -retYrs)) / g) * (1 + g);
        const sip = sipNeeded(corpus, pre, yrsToRet);
        return { main: ["Retirement corpus needed", corpus], rows: [["Monthly expenses at " + rage, monthlyAtRet], ["Monthly SIP needed from now", sip], ["Years to retirement", null, yrsToRet + " yrs"]] };
      },
    },
    lumptarget: {
      fields: [
        { id: "target", label: "Target amount", min: 100000, max: 100000000, step: 100000, value: 5000000, fmt: inr },
        { id: "yrs", label: "Time period", min: 1, max: 40, step: 1, value: 10, fmt: (v) => v + " yrs" },
        { id: "rate", label: "Expected return (p.a.)", min: 1, max: 20, step: 0.5, value: 12, fmt: (v) => v + "%" },
      ],
      run: ({ target, yrs, rate }) => {
        const lump = target / Math.pow(1 + rate / 100, yrs);
        return { main: ["One-time investment needed", lump], rows: [["Target amount", target], ["Estimated gains", target - lump], ["OR monthly SIP needed", sipNeeded(target, rate, yrs)]], bar: [lump, target - lump] };
      },
    },
    education: {
      fields: [
        { id: "age", label: "Child's current age", min: 0, max: 17, step: 1, value: 5, fmt: (v) => v + " yrs" },
        { id: "cage", label: "Age at college", min: 15, max: 25, step: 1, value: 18, fmt: (v) => v + " yrs" },
        { id: "cost", label: "Education cost today", min: 100000, max: 20000000, step: 100000, value: 2000000, fmt: inr },
        { id: "inf", label: "Education inflation", min: 0, max: 15, step: 0.5, value: 10, fmt: (v) => v + "%" },
        { id: "rate", label: "Expected return (p.a.)", min: 1, max: 20, step: 0.5, value: 12, fmt: (v) => v + "%" },
      ],
      run: ({ age, cage, cost, inf, rate }) => {
        const yrs = Math.max(cage - age, 1);
        const future = cost * Math.pow(1 + inf / 100, yrs);
        return { main: ["Monthly SIP needed", sipNeeded(future, rate, yrs)], rows: [["Cost when child turns " + cage, future], ["OR one-time investment today", future / Math.pow(1 + rate / 100, yrs)], ["Years to goal", null, yrs + " yrs"]] };
      },
    },
    swp: {
      fields: [
        { id: "corpus", label: "Total investment", min: 100000, max: 100000000, step: 100000, value: 5000000, fmt: inr },
        { id: "wd", label: "Monthly withdrawal", min: 1000, max: 1000000, step: 1000, value: 30000, fmt: inr },
        { id: "rate", label: "Expected return (p.a.)", min: 1, max: 15, step: 0.5, value: 8, fmt: (v) => v + "%" },
        { id: "yrs", label: "Time period", min: 1, max: 40, step: 1, value: 15, fmt: (v) => v + " yrs" },
      ],
      run: ({ corpus, wd, rate, yrs }) => {
        const i = rate / 1200;
        let bal = corpus, total = 0, months = 0;
        for (let m = 1; m <= yrs * 12; m++) {
          bal = bal * (1 + i);
          if (bal <= 0) break;
          const w = Math.min(wd, bal);
          bal -= w; total += w; months = m;
          if (bal <= 0) break;
        }
        const lasts = bal > 0 ? "Beyond " + yrs + " yrs" : Math.floor(months / 12) + " yrs " + (months % 12) + " m";
        return { main: ["Balance after " + yrs + " yrs", Math.max(bal, 0)], rows: [["Total withdrawn", total], ["Corpus lasts", null, lasts]] };
      },
    },
    // ---- loan EMI variants (same maths, sensible defaults per loan type)
    hlemi: { fields: [{ id: "amt", label: "Home loan amount", min: 500000, max: 50000000, step: 100000, value: 5000000, fmt: inr }, { id: "rate", label: "Interest rate (p.a.)", min: 6, max: 15, step: 0.05, value: 8.5, fmt: (v) => v.toFixed(2) + "%" }, { id: "yrs", label: "Tenure", min: 1, max: 30, step: 1, value: 20, fmt: (v) => v + " yrs" }], run: (x) => EMIRUN(x) },
    plemi: { fields: [{ id: "amt", label: "Personal loan amount", min: 10000, max: 5000000, step: 10000, value: 500000, fmt: inr }, { id: "rate", label: "Interest rate (p.a.)", min: 9, max: 36, step: 0.25, value: 13, fmt: (v) => v.toFixed(2) + "%" }, { id: "yrs", label: "Tenure", min: 1, max: 7, step: 1, value: 5, fmt: (v) => v + " yrs" }], run: (x) => EMIRUN(x) },
    caremi: { fields: [{ id: "amt", label: "Car loan amount", min: 100000, max: 10000000, step: 50000, value: 800000, fmt: inr }, { id: "rate", label: "Interest rate (p.a.)", min: 7, max: 18, step: 0.05, value: 9.5, fmt: (v) => v.toFixed(2) + "%" }, { id: "yrs", label: "Tenure", min: 1, max: 8, step: 1, value: 7, fmt: (v) => v + " yrs" }], run: (x) => EMIRUN(x) },
    bikeemi: { fields: [{ id: "amt", label: "Two-wheeler loan amount", min: 20000, max: 1000000, step: 5000, value: 120000, fmt: inr }, { id: "rate", label: "Interest rate (p.a.)", min: 7, max: 30, step: 0.25, value: 12, fmt: (v) => v.toFixed(2) + "%" }, { id: "yrs", label: "Tenure", min: 1, max: 5, step: 1, value: 3, fmt: (v) => v + " yrs" }], run: (x) => EMIRUN(x) },
    bizemi: { fields: [{ id: "amt", label: "Business loan amount", min: 100000, max: 50000000, step: 100000, value: 1500000, fmt: inr }, { id: "rate", label: "Interest rate (p.a.)", min: 8, max: 30, step: 0.25, value: 15, fmt: (v) => v.toFixed(2) + "%" }, { id: "yrs", label: "Tenure", min: 1, max: 10, step: 1, value: 5, fmt: (v) => v + " yrs" }], run: (x) => EMIRUN(x) },
    eduemi: { fields: [{ id: "amt", label: "Education loan amount", min: 100000, max: 15000000, step: 100000, value: 2000000, fmt: inr }, { id: "rate", label: "Interest rate (p.a.)", min: 7, max: 16, step: 0.05, value: 10.5, fmt: (v) => v.toFixed(2) + "%" }, { id: "yrs", label: "Repayment tenure (after moratorium)", min: 1, max: 15, step: 1, value: 10, fmt: (v) => v + " yrs" }], run: (x) => { const o = EMIRUN(x); o.rows.push(["Note", null, "Interest usually accrues during the course and moratorium, which raises the amount to repay."]); return o; } },
    lapemi: { fields: [{ id: "amt", label: "Loan against property", min: 500000, max: 100000000, step: 100000, value: 4000000, fmt: inr }, { id: "rate", label: "Interest rate (p.a.)", min: 8, max: 16, step: 0.05, value: 10, fmt: (v) => v.toFixed(2) + "%" }, { id: "yrs", label: "Tenure", min: 1, max: 20, step: 1, value: 15, fmt: (v) => v + " yrs" }], run: (x) => EMIRUN(x) },
    goldloan: {
      fields: [{ id: "g", label: "Gold weight", min: 1, max: 1000, step: 1, value: 50, fmt: (v) => v + " g" }, { id: "k", label: "Purity", min: 18, max: 24, step: 1, value: 22, fmt: (v) => v + " carat" }, { id: "p", label: "24-carat gold price per gram (enter today's rate)", min: 3000, max: 30000, step: 50, value: 13000, fmt: inr }, { id: "ltv", label: "Lender's loan-to-value", min: 50, max: 85, step: 1, value: 75, fmt: (v) => v + "%" }, { id: "rate", label: "Interest rate (p.a.)", min: 7, max: 30, step: 0.25, value: 11, fmt: (v) => v.toFixed(2) + "%" }, { id: "m", label: "Tenure", min: 1, max: 36, step: 1, value: 12, fmt: (v) => v + " months" }],
      run: ({ g, k, p, ltv, rate, m }) => { const val = g * p * k / 24, loan = val * ltv / 100, int = loan * rate / 100 * m / 12; return { main: ["Indicative gold loan", loan], rows: [["Value of gold (by purity)", val], ["Monthly interest (if paid monthly)", loan * rate / 1200], ["Interest over tenure (simple)", int], ["Note", null, "RBI caps loan-to-value; lenders value only the gold content, not stones or making charges."]] }; } },
    lamf: {
      fields: [{ id: "eq", label: "Equity mutual fund value", min: 0, max: 50000000, step: 10000, value: 1000000, fmt: inr }, { id: "eqltv", label: "Lender's LTV on equity funds", min: 30, max: 60, step: 5, value: 50, fmt: (v) => v + "%" }, { id: "dt", label: "Debt mutual fund value", min: 0, max: 50000000, step: 10000, value: 0, fmt: inr }, { id: "dtltv", label: "Lender's LTV on debt funds", min: 50, max: 90, step: 5, value: 80, fmt: (v) => v + "%" }, { id: "rate", label: "Interest rate (p.a.)", min: 8, max: 18, step: 0.25, value: 10.5, fmt: (v) => v.toFixed(2) + "%" }],
      run: ({ eq, eqltv, dt, dtltv, rate }) => { const lim = eq * eqltv / 100 + dt * dtltv / 100; return { main: ["Indicative credit limit", lim], rows: [["Monthly interest if fully used", lim * rate / 1200], ["Note", null, "Your units stay invested but are pledged. If their value falls, the lender may ask for more security or sell units."]] }; } },
    // ---- loan cost tools
    stampduty: {
      fields: [{ id: "val", label: "Property value (agreement or circle rate, whichever is higher)", min: 500000, max: 200000000, step: 100000, value: 8000000, fmt: inr }, { id: "sd", label: "Stamp duty rate in your state", min: 0, max: 10, step: 0.5, value: 6, fmt: (v) => v + "%" }, { id: "rg", label: "Registration fee rate", min: 0, max: 4, step: 0.5, value: 1, fmt: (v) => v + "%" }, { id: "cap", label: "Registration fee cap (0 = no cap)", min: 0, max: 100000, step: 5000, value: 30000, fmt: (v) => v ? inr(v) : "No cap" }],
      run: ({ val, sd, rg, cap }) => { const s = val * sd / 100, r0 = val * rg / 100, r = cap ? Math.min(r0, cap) : r0; return { main: ["Stamp duty + registration", s + r], rows: [["Stamp duty", s], ["Registration fee", r], ["Total cost including property", val + s + r], ["Note", null, "Rates differ by state, city, buyer gender and property type; check your state's registration department before paying."]] }; } },
    areaconv: {
      fields: [{ id: "v", label: "Area", min: 1, max: 1000000, step: 1, value: 1000, fmt: (v) => v.toLocaleString("en-IN") }, { id: "u", label: "Unit", min: 0, max: 6, step: 1, value: 0, fmt: (v) => ["sq ft", "sq m", "sq yd (gaj)", "acre", "hectare", "guntha", "cent"][v] }],
      run: ({ v, u }) => { const F = [1, 10.7639, 9, 43560, 107639, 1089, 435.6], N = ["Square feet", "Square metres", "Square yards (gaj)", "Acres", "Hectares", "Guntha", "Cents"], sq = v * F[u]; return { main: ["In square feet", null, sq.toLocaleString("en-IN", { maximumFractionDigits: 2 }) + " sq ft"], rows: N.map((n, i) => [n, null, (sq / F[i]).toLocaleString("en-IN", { maximumFractionDigits: 4 })]).concat([["Note", null, "Local units such as bigha and biswa vary by state and are not included."]]) }; } },
    rentyield: {
      fields: [{ id: "price", label: "Property price", min: 500000, max: 200000000, step: 100000, value: 8000000, fmt: inr }, { id: "rent", label: "Monthly rent", min: 1000, max: 1000000, step: 500, value: 25000, fmt: inr }, { id: "cost", label: "Yearly maintenance, property tax and repairs", min: 0, max: 1000000, step: 1000, value: 40000, fmt: inr }, { id: "vac", label: "Vacant months per year", min: 0, max: 6, step: 1, value: 1, fmt: (v) => v + " months" }],
      run: ({ price, rent, cost, vac }) => { const g = rent * 12 / price * 100, net = (rent * (12 - vac) - cost) / price * 100; return { main: ["Net rental yield", null, net.toFixed(2) + "% a year"], rows: [["Gross rental yield", null, g.toFixed(2) + "%"], ["Net yearly rent after costs and vacancy", rent * (12 - vac) - cost], ["Note", null, "Rent is taxable; total return also depends on price growth."]] }; } },
    propcg: {
      fields: [{ id: "buy", label: "Purchase price (incl. stamp duty and registration)", min: 100000, max: 200000000, step: 50000, value: 3000000, fmt: inr }, { id: "yr", label: "Purchased in financial year", min: 2001, max: 2024, step: 1, value: 2012, fmt: (v) => v + "–" + String(v + 1).slice(2) }, { id: "sell", label: "Sale price (after brokerage)", min: 100000, max: 500000000, step: 50000, value: 9000000, fmt: inr }],
      run: ({ buy, yr, sell }) => { const CII = { 2001: 100, 2002: 105, 2003: 109, 2004: 113, 2005: 117, 2006: 122, 2007: 129, 2008: 137, 2009: 148, 2010: 167, 2011: 184, 2012: 200, 2013: 220, 2014: 240, 2015: 254, 2016: 264, 2017: 272, 2018: 280, 2019: 289, 2020: 301, 2021: 317, 2022: 331, 2023: 348, 2024: 363 }, g1 = sell - buy, t1 = Math.max(g1, 0) * 0.125, ic = buy * 376 / CII[yr], g2 = sell - ic, t2 = Math.max(g2, 0) * 0.2, best = Math.min(t1, t2); return { main: ["Estimated long-term capital gains tax (lower option)", best * 1.04], rows: [["Gain without indexation", g1], ["Tax at 12.5% (no indexation)", t1], ["Indexed cost (CII 2025–26 = 376)", ic], ["Tax at 20% with indexation", t2], ["Note", null, "For resident individuals and HUFs selling property held over 24 months and bought before 23 July 2024; sale in FY 2025–26. Includes 4% cess, excludes surcharge. Exemptions under Sections 54 and 54EC can reduce or remove the tax."]] }; } },
    hltax: {
      fields: [{ id: "int", label: "Home loan interest paid in the year", min: 0, max: 2000000, step: 5000, value: 300000, fmt: inr }, { id: "pr", label: "Principal repaid in the year", min: 0, max: 2000000, step: 5000, value: 120000, fmt: inr }, { id: "oth", label: "Other 80C investments (EPF, PPF, ELSS)", min: 0, max: 150000, step: 5000, value: 60000, fmt: inr }, { id: "slab", label: "Tax slab (old regime)", min: 0, max: 2, step: 1, value: 2, fmt: (v) => ["5%", "20%", "30%"][v] }],
      run: ({ int, pr, oth, slab }) => { const d24 = Math.min(int, 200000), d80 = Math.max(Math.min(pr, 150000 - Math.min(oth, 150000)), 0), r = [0.05, 0.2, 0.3][slab]; return { main: ["Tax saved from the home loan (old regime)", (d24 + d80) * r * 1.04], rows: [["Section 24(b) interest deduction (self-occupied)", d24], ["Section 80C principal deduction (within ₹1.5 lakh incl. other 80C)", d80], ["New regime", null, "No deduction for a self-occupied home; interest on a let-out home can be set off against its rent."]] }; } },
    carpet: {
      fields: [{ id: "c", label: "Carpet area (RERA)", min: 100, max: 20000, step: 10, value: 700, fmt: (v) => v + " sq ft" }, { id: "load", label: "Loading on super built-up area", min: 0, max: 60, step: 1, value: 35, fmt: (v) => v + "%" }, { id: "rate", label: "Quoted price per sq ft of super built-up area", min: 1000, max: 100000, step: 100, value: 9000, fmt: inr }],
      run: ({ c, load, rate }) => { const sb = c * (1 + load / 100), price = sb * rate; return { main: ["Effective price per sq ft of carpet area", price / c], rows: [["Super built-up area", null, Math.round(sb).toLocaleString("en-IN") + " sq ft"], ["Built-up area (approx., carpet + 10–15% walls)", null, Math.round(c * 1.12).toLocaleString("en-IN") + " sq ft"], ["Total price", price], ["Note", null, "Under RERA, builders must sell on carpet area; compare projects on price per sq ft of carpet."]] }; } },
    constcost: {
      fields: [{ id: "a", label: "Built-up area to construct", min: 200, max: 20000, step: 50, value: 1500, fmt: (v) => v + " sq ft" }, { id: "rate", label: "Construction rate per sq ft (get local quotes)", min: 1000, max: 8000, step: 100, value: 2200, fmt: inr }, { id: "cont", label: "Contingency for overruns", min: 0, max: 25, step: 1, value: 10, fmt: (v) => v + "%" }, { id: "fees", label: "Approvals, architect and connections", min: 0, max: 2000000, step: 10000, value: 200000, fmt: inr }],
      run: ({ a, rate, cont, fees }) => { const base = a * rate, c = base * cont / 100; return { main: ["Estimated total construction budget", base + c + fees], rows: [["Basic construction cost", base], ["Contingency", c], ["Approvals, architect and connections", fees], ["Note", null, "Excludes land, interiors and GST variations; rates vary widely by city and specification."]] }; } },
    tdsprop: {
      fields: [{ id: "val", label: "Sale consideration", min: 1000000, max: 200000000, step: 100000, value: 7500000, fmt: inr }, { id: "res", label: "Seller", min: 0, max: 1, step: 1, value: 1, fmt: (v) => ["Non-resident (NRI)", "Resident"][v] }],
      run: ({ val, res }) => { if (!res) return { main: ["TDS on purchase from an NRI", null, "Higher rates under Section 195"], rows: [["What to do", null, "TDS is on capital gains at applicable rates plus surcharge and cess; the buyer needs a TAN. Take a CA's help or ask the seller for a lower-deduction certificate."]] }; const t = val >= 5000000 ? val * 0.01 : 0; return { main: ["TDS to deduct under Section 194-IA", t], rows: [["Amount to pay the seller", val - t], ["Rule", null, "1% of the total consideration when it is ₹50 lakh or more; deposit with Form 26QB within 30 days from the end of the month of deduction and give the seller Form 16B."]] }; } },
    salary: {
      fields: [{ id: "ctc", label: "Annual CTC", min: 100000, max: 10000000, step: 10000, value: 1200000, fmt: inr }, { id: "bonus", label: "Bonus / variable included in CTC (yearly)", min: 0, max: 3000000, step: 5000, value: 100000, fmt: inr }, { id: "epf", label: "Employer PF (monthly)", min: 0, max: 50000, step: 100, value: 1800, fmt: inr }, { id: "eepf", label: "Employee PF (monthly)", min: 0, max: 50000, step: 100, value: 1800, fmt: inr }, { id: "pt", label: "Professional tax (monthly)", min: 0, max: 300, step: 50, value: 200, fmt: inr }, { id: "oth", label: "Other deductions, e.g. insurance (monthly)", min: 0, max: 50000, step: 100, value: 0, fmt: inr }],
      run: ({ ctc, bonus, epf, eepf, pt, oth }) => { const gross = ctc - bonus - epf * 12, ded = (eepf + pt + oth) * 12, take = gross - ded; return { main: ["Take-home salary per month (before income tax)", take / 12], rows: [["Take-home per year (before income tax)", take], ["Gross salary (CTC − bonus − employer PF)", gross], ["Yearly deductions (employee PF, professional tax, others)", ded], ["Next step", null, "Use the income tax calculator to estimate tax and TDS on this salary."]] }; } },
    sipret: {
      fields: [{ id: "amt", label: "Monthly SIP", min: 500, max: 500000, step: 500, value: 10000, fmt: inr }, { id: "m", label: "Months invested", min: 6, max: 360, step: 1, value: 60, fmt: (v) => v + " months" }, { id: "cur", label: "Current value", min: 1000, max: 100000000, step: 1000, value: 800000, fmt: inr }],
      run: ({ amt, m, cur }) => { const fv = (i) => amt * ((Math.pow(1 + i, m) - 1) / i) * (1 + i); let lo = -0.05, hi = 0.1; for (let k = 0; k < 200; k++) { const mid = (lo + hi) / 2; if ((Math.abs(mid) < 1e-9 ? amt * m : fv(mid)) > cur) hi = mid; else lo = mid; } const i = (lo + hi) / 2, x = (Math.pow(1 + i, 12) - 1) * 100; return { main: ["SIP return (XIRR, annualised)", null, x.toFixed(2) + "% p.a."], rows: [["Amount invested", amt * m], ["Gain", cur - amt * m], ["Absolute return", null, ((cur / (amt * m) - 1) * 100).toFixed(1) + "%"]] }; } },
    mfret: {
      fields: [{ id: "mode", label: "Investment type", min: 0, max: 1, step: 1, value: 0, fmt: (v) => ["SIP (monthly)", "Lump sum (one-time)"][v] }, { id: "amt", label: "Amount", min: 500, max: 10000000, step: 500, value: 10000, fmt: inr }, { id: "rate", label: "Expected return (p.a.)", min: 1, max: 20, step: 0.5, value: 12, fmt: (v) => v + "%" }, { id: "yrs", label: "Time period", min: 1, max: 40, step: 1, value: 10, fmt: (v) => v + " yrs" }],
      run: ({ mode, amt, rate, yrs }) => { const inv = mode ? amt : amt * yrs * 12, fv = mode ? amt * Math.pow(1 + rate / 100, yrs) : sipFV(amt, rate, yrs); return { main: ["Estimated value", fv], rows: [["Amount invested", inv], ["Estimated gains", fv - inv]], bar: [inv, fv - inv] }; } },
    nps: {
      fields: [{ id: "amt", label: "Monthly contribution", min: 500, max: 200000, step: 500, value: 5000, fmt: inr }, { id: "age", label: "Current age", min: 18, max: 59, step: 1, value: 30, fmt: (v) => v + " yrs" }, { id: "rate", label: "Expected return (p.a.)", min: 5, max: 14, step: 0.5, value: 10, fmt: (v) => v + "%" }, { id: "ann", label: "Share used to buy annuity (min 40%)", min: 40, max: 100, step: 5, value: 40, fmt: (v) => v + "%" }, { id: "ar", label: "Expected annuity rate (p.a.)", min: 4, max: 9, step: 0.25, value: 6, fmt: (v) => v + "%" }],
      run: ({ amt, age, rate, ann, ar }) => { const yrs = 60 - age, c = sipFV(amt, rate, yrs), a = c * ann / 100; return { main: ["Estimated corpus at 60", c], rows: [["Total contributed", amt * yrs * 12], ["Lump sum you can withdraw", c - a], ["Used for annuity", a], ["Estimated monthly pension", a * ar / 1200], ["Note", null, "Returns are market-linked and not guaranteed; annuity rates vary by insurer."]] }; } },
    nsc: {
      fields: [{ id: "amt", label: "Investment", min: 1000, max: 10000000, step: 1000, value: 100000, fmt: inr }, { id: "rate", label: "NSC interest rate (set quarterly by government)", min: 6, max: 9, step: 0.05, value: 7.7, fmt: (v) => v.toFixed(2) + "%" }],
      run: ({ amt, rate }) => { const m = amt * Math.pow(1 + rate / 100, 5); return { main: ["Maturity value after 5 years", m], rows: [["Interest earned", m - amt], ["Tax", null, "Investment qualifies for 80C (old regime); interest is taxable."]], bar: [amt, m - amt], legend: ["Principal", "Interest"] }; } },
    apy: {
      fields: [{ id: "age", label: "Age at joining", min: 18, max: 40, step: 1, value: 25, fmt: (v) => v + " yrs" }, { id: "p", label: "Guaranteed monthly pension from 60", min: 1, max: 5, step: 1, value: 5, fmt: (v) => "₹" + v + ",000" }],
      run: ({ age, p }) => { const T = [42, 46, 50, 54, 59, 64, 70, 76, 82, 90, 97, 106, 116, 126, 138, 151, 165, 181, 198, 218, 240, 264, 291], c = T[age - 18] * p, yrs = 60 - age; return { main: ["Approximate monthly contribution", c], rows: [["Years of contribution", null, yrs + " years"], ["Total you contribute (approx.)", c * 12 * yrs], ["Pension from age 60", p * 1000], ["Corpus returned to nominee", p * 170000], ["Note", null, "Based on the government's APY contribution chart; exact amounts are set by PFRDA."]] }; } },
    roi: {
      fields: [{ id: "inv", label: "Amount invested", min: 1000, max: 100000000, step: 1000, value: 100000, fmt: inr }, { id: "ret", label: "Amount returned / current value", min: 0, max: 1000000000, step: 1000, value: 160000, fmt: inr }, { id: "yrs", label: "Investment period", min: 0.5, max: 40, step: 0.5, value: 4, fmt: (v) => v + " yrs" }],
      run: ({ inv, ret, yrs }) => { const r = (ret / inv - 1) * 100, a = (Math.pow(ret / inv, 1 / yrs) - 1) * 100; return { main: ["Return on investment (ROI)", null, r.toFixed(2) + "%"], rows: [["Gain", ret - inv], ["Annualised return (CAGR)", null, a.toFixed(2) + "% p.a."]] }; } },
    stockavg: {
      fields: [{ id: "q1", label: "First purchase: quantity", min: 1, max: 100000, step: 1, value: 100, fmt: (v) => v + " shares" }, { id: "p1", label: "First purchase: price", min: 1, max: 100000, step: 1, value: 500, fmt: inr }, { id: "q2", label: "Second purchase: quantity", min: 0, max: 100000, step: 1, value: 100, fmt: (v) => v + " shares" }, { id: "p2", label: "Second purchase: price", min: 1, max: 100000, step: 1, value: 400, fmt: inr }],
      run: ({ q1, p1, q2, p2 }) => { const q = q1 + q2, cost = q1 * p1 + q2 * p2; return { main: ["Average buy price", cost / q], rows: [["Total shares", null, q.toLocaleString("en-IN")], ["Total cost", cost], ["Break-even price", cost / q]] }; } },
    tds: {
      fields: [{ id: "int", label: "FD / RD interest in the year (one bank)", min: 0, max: 5000000, step: 1000, value: 80000, fmt: inr }, { id: "sr", label: "Depositor", min: 0, max: 1, step: 1, value: 0, fmt: (v) => ["Below 60", "Senior citizen (60+)"][v] }, { id: "pan", label: "PAN given to bank", min: 0, max: 1, step: 1, value: 1, fmt: (v) => ["No (20%)", "Yes (10%)"][v] }],
      run: ({ int, sr, pan }) => { const th = sr ? 100000 : 50000, t = int > th ? int * (pan ? 0.1 : 0.2) : 0; return { main: ["TDS the bank may deduct", t], rows: [["TDS threshold per bank per year", th], ["Interest after TDS", int - t], ["Tip", null, "If your total income is below the taxable limit, Form 15G (or 15H for seniors) can prevent TDS. TDS is not the final tax."]] }; } },
    brokerage: {
      fields: [{ id: "buy", label: "Buy price per share", min: 1, max: 100000, step: 1, value: 1000, fmt: inr }, { id: "sell", label: "Sell price per share", min: 1, max: 100000, step: 1, value: 1100, fmt: inr }, { id: "q", label: "Quantity", min: 1, max: 100000, step: 1, value: 100, fmt: (v) => v + " shares" }, { id: "br", label: "Brokerage per order (your broker)", min: 0, max: 100, step: 1, value: 20, fmt: inr }],
      run: ({ buy, sell, q, br }) => { const bt = buy * q, st = sell * q, to = bt + st, stt = to * 0.001, ex = to * 0.0000297, sebi = to * 0.000001, stamp = bt * 0.00015, brk = br * 2, gst = (brk + ex + sebi) * 0.18, dp = 15.93, tot = stt + ex + sebi + stamp + brk + gst + dp; return { main: ["Net profit after charges", st - bt - tot], rows: [["Gross profit", st - bt], ["Total charges", tot], ["STT (0.1% on buy and sell)", stt], ["Exchange, SEBI and stamp charges", ex + sebi + stamp], ["Brokerage + GST", brk + gst], ["DP charge on sell (approx.)", dp], ["Note", null, "Equity delivery on NSE, approximate statutory rates; check your broker's contract note."]] }; } },
    inflation: {
      fields: [{ id: "amt", label: "Cost today", min: 1000, max: 100000000, step: 1000, value: 100000, fmt: inr }, { id: "rate", label: "Inflation rate (p.a.)", min: 1, max: 15, step: 0.5, value: 6, fmt: (v) => v + "%" }, { id: "yrs", label: "Years from now", min: 1, max: 40, step: 1, value: 10, fmt: (v) => v + " yrs" }],
      run: ({ amt, rate, yrs }) => { const f = amt * Math.pow(1 + rate / 100, yrs), pv = amt / Math.pow(1 + rate / 100, yrs); return { main: ["Future cost", f], rows: [["Increase", f - amt], ["What today's amount will be worth then", pv]] }; } },
    scss: {
      fields: [{ id: "amt", label: "Deposit (max ₹30 lakh)", min: 1000, max: 3000000, step: 1000, value: 1500000, fmt: inr }, { id: "rate", label: "SCSS rate (set quarterly by government)", min: 6, max: 10, step: 0.05, value: 8.2, fmt: (v) => v.toFixed(2) + "%" }],
      run: ({ amt, rate }) => { const q = amt * rate / 400; return { main: ["Quarterly interest", q], rows: [["Yearly interest", q * 4], ["Total interest over 5 years", q * 20], ["Tax", null, "Deposit qualifies for 80C (old regime); interest is taxable."]] }; } },
    pomis: {
      fields: [{ id: "amt", label: "Deposit (max ₹9 lakh single, ₹15 lakh joint)", min: 1000, max: 1500000, step: 1000, value: 900000, fmt: inr }, { id: "rate", label: "POMIS rate (set quarterly by government)", min: 5, max: 9, step: 0.05, value: 7.4, fmt: (v) => v.toFixed(2) + "%" }],
      run: ({ amt, rate }) => { const m = amt * rate / 1200; return { main: ["Monthly income", m], rows: [["Yearly income", m * 12], ["Total over 5 years", m * 60], ["Principal returned after 5 years", amt]] }; } },
    prepay: {
      fields: [{ id: "bal", label: "Outstanding loan", min: 100000, max: 50000000, step: 50000, value: 3000000, fmt: inr }, { id: "rate", label: "Interest rate (p.a.)", min: 6, max: 24, step: 0.05, value: 8.75, fmt: (v) => v.toFixed(2) + "%" }, { id: "m", label: "Remaining tenure", min: 12, max: 360, step: 12, value: 216, fmt: (v) => Math.round(v / 12) + " yrs" }, { id: "pre", label: "One-time prepayment now", min: 0, max: 10000000, step: 10000, value: 300000, fmt: inr }, { id: "yr", label: "Extra prepayment every year", min: 0, max: 2000000, step: 5000, value: 0, fmt: inr }],
      run: ({ bal, rate, m, pre, yr }) => { const e = EMI(bal, rate, m), base = e * m - bal; let b = Math.max(bal - pre, 0), k = 0, int = 0; const r = rate / 1200; while (b > 0.5 && k < 1200) { const i = b * r; int += i; b = b + i - e; k++; if (k % 12 === 0 && yr) b = Math.max(b - yr, 0); } const save = base - int; return { main: ["Interest saved", Math.max(save, 0)], rows: [["Interest without prepayment", base], ["Interest with prepayment", int], ["Loan ends earlier by", null, Math.floor((m - k) / 12) + " yrs " + ((m - k) % 12) + " months"], ["Same EMI", e], ["Charges", null, "No prepayment charges on floating-rate loans to individuals; fixed-rate and business loans may charge."]] }; } },
    flat: {
      fields: [{ id: "amt", label: "Loan amount", min: 10000, max: 10000000, step: 10000, value: 500000, fmt: inr }, { id: "rate", label: "Flat interest rate (p.a.)", min: 1, max: 30, step: 0.25, value: 8, fmt: (v) => v.toFixed(2) + "%" }, { id: "yrs", label: "Tenure", min: 1, max: 10, step: 1, value: 3, fmt: (v) => v + " yrs" }],
      run: ({ amt, rate, yrs }) => { const n = yrs * 12, emi = (amt + amt * rate / 100 * yrs) / n, red = RATEFOR(amt, emi, n); return { main: ["Equivalent reducing-balance rate", null, red.toFixed(2) + "% p.a."], rows: [["EMI at the flat rate", emi], ["Total interest", emi * n - amt], ["What it means", null, "A " + rate + "% flat rate costs the same as about " + red.toFixed(2) + "% on a reducing balance."]] }; } },
    apr: {
      fields: [{ id: "amt", label: "Loan amount", min: 10000, max: 10000000, step: 10000, value: 500000, fmt: inr }, { id: "rate", label: "Interest rate (p.a.)", min: 5, max: 36, step: 0.25, value: 12, fmt: (v) => v.toFixed(2) + "%" }, { id: "yrs", label: "Tenure", min: 1, max: 20, step: 1, value: 3, fmt: (v) => v + " yrs" }, { id: "fee", label: "Processing and other upfront fees (incl. GST)", min: 0, max: 500000, step: 500, value: 10000, fmt: inr }],
      run: ({ amt, rate, yrs, fee }) => { const n = yrs * 12, e = EMI(amt, rate, n), apr = RATEFOR(amt - fee, e, n); return { main: ["Annual percentage rate (APR)", null, apr.toFixed(2) + "%"], rows: [["Monthly EMI", e], ["Amount you actually receive", amt - fee], ["Total cost (interest + fees)", e * n - amt + fee]] }; } },
    intrate: {
      fields: [{ id: "amt", label: "Loan amount", min: 10000, max: 50000000, step: 10000, value: 500000, fmt: inr }, { id: "emi", label: "Monthly EMI offered", min: 500, max: 1000000, step: 100, value: 16600, fmt: inr }, { id: "m", label: "Tenure", min: 3, max: 360, step: 1, value: 36, fmt: (v) => v + " months" }],
      run: ({ amt, emi, m }) => { if (emi * m <= amt) return { main: ["Interest rate", null, "EMI too low to repay this loan"], rows: [] }; const r = RATEFOR(amt, emi, m); return { main: ["Interest rate (reducing balance)", null, r.toFixed(2) + "% p.a."], rows: [["Total interest", emi * m - amt], ["Total payable", emi * m]] }; } },
    ccemi: {
      fields: [{ id: "amt", label: "Purchase amount converted to EMI", min: 2500, max: 1000000, step: 500, value: 60000, fmt: inr }, { id: "rate", label: "Interest rate (p.a.)", min: 0, max: 42, step: 0.5, value: 16, fmt: (v) => v + "%" }, { id: "m", label: "Tenure", min: 3, max: 24, step: 3, value: 12, fmt: (v) => v + " months" }, { id: "fee", label: "Processing fee", min: 0, max: 3, step: 0.25, value: 1, fmt: (v) => v + "%" }],
      run: ({ amt, rate, m, fee }) => { const e = EMI(amt, rate, m), int = e * m - amt, pf = amt * fee / 100, gst = (int + pf) * 0.18; return { main: ["Monthly EMI", e], rows: [["Total interest", int], ["Processing fee", pf], ["GST at 18% on interest and fee", gst], ["Total extra cost", int + pf + gst]] }; } },
    hlelig: {
      fields: [{ id: "inc", label: "Net monthly income (all applicants)", min: 15000, max: 2000000, step: 5000, value: 100000, fmt: inr }, { id: "emis", label: "Existing EMIs per month", min: 0, max: 500000, step: 1000, value: 0, fmt: inr }, { id: "foir", label: "Share of income lenders allow for EMIs", min: 30, max: 65, step: 5, value: 50, fmt: (v) => v + "%" }, { id: "rate", label: "Interest rate (p.a.)", min: 6, max: 14, step: 0.05, value: 8.5, fmt: (v) => v.toFixed(2) + "%" }, { id: "yrs", label: "Tenure", min: 5, max: 30, step: 1, value: 20, fmt: (v) => v + " yrs" }],
      run: ({ inc, emis, foir, rate, yrs }) => { const e = Math.max(inc * foir / 100 - emis, 0), loan = PFOR(e, rate, yrs * 12); return { main: ["Home loan you may be eligible for", loan], rows: [["Affordable EMI", e], ["Property value at 80% loan-to-value", loan / 0.8], ["Note", null, "Indicative. Lenders also check credit score, age, employer and the property."]] }; } },
    ltv: {
      fields: [{ id: "loan", label: "Loan amount", min: 10000, max: 100000000, step: 10000, value: 4000000, fmt: inr }, { id: "val", label: "Value of the asset", min: 10000, max: 200000000, step: 10000, value: 5000000, fmt: inr }],
      run: ({ loan, val }) => { const r = loan / val * 100; return { main: ["Loan-to-value (LTV)", null, r.toFixed(1) + "%"], rows: [["Your contribution (margin)", Math.max(val - loan, 0)], ["RBI home loan LTV caps", null, "90% up to ₹30 lakh, 80% for ₹30–75 lakh, 75% above ₹75 lakh"]] }; } },
    si: {
      fields: [{ id: "p", label: "Principal", min: 1000, max: 100000000, step: 1000, value: 100000, fmt: inr }, { id: "rate", label: "Interest rate (p.a.)", min: 1, max: 36, step: 0.25, value: 8, fmt: (v) => v.toFixed(2) + "%" }, { id: "yrs", label: "Time period", min: 1, max: 30, step: 1, value: 5, fmt: (v) => v + " yrs" }],
      run: ({ p, rate, yrs }) => { const i = p * rate / 100 * yrs; return { main: ["Simple interest", i], rows: [["Principal", p], ["Total amount", p + i]], bar: [p, i], legend: ["Principal", "Interest"] }; } },
    ci: {
      fields: [{ id: "p", label: "Principal", min: 1000, max: 100000000, step: 1000, value: 100000, fmt: inr }, { id: "rate", label: "Interest rate (p.a.)", min: 1, max: 36, step: 0.25, value: 8, fmt: (v) => v.toFixed(2) + "%" }, { id: "yrs", label: "Time period", min: 1, max: 40, step: 1, value: 10, fmt: (v) => v + " yrs" }, { id: "f", label: "Compounding", min: 1, max: 4, step: 1, value: 3, fmt: (v) => ["", "Yearly", "Half-yearly", "Quarterly", "Monthly"][v] }],
      run: ({ p, rate, yrs, f }) => { const n = [0, 1, 2, 4, 12][f], a = p * Math.pow(1 + rate / 100 / n, n * yrs); return { main: ["Maturity amount", a], rows: [["Principal", p], ["Compound interest", a - p], ["Simple interest, for comparison", p * rate / 100 * yrs]], bar: [p, a - p], legend: ["Principal", "Interest"] }; } },
    cagr: {
      fields: [{ id: "a", label: "Starting value", min: 1000, max: 100000000, step: 1000, value: 100000, fmt: inr }, { id: "b", label: "Ending value", min: 1000, max: 1000000000, step: 1000, value: 250000, fmt: inr }, { id: "yrs", label: "Years", min: 1, max: 40, step: 0.5, value: 7, fmt: (v) => v + " yrs" }],
      run: ({ a, b, yrs }) => { const c = (Math.pow(b / a, 1 / yrs) - 1) * 100; return { main: ["CAGR", null, c.toFixed(2) + "% p.a."], rows: [["Absolute return", null, ((b / a - 1) * 100).toFixed(1) + "%"], ["Gain", b - a]] }; } },
    // ---- tax and savings tools
    gst: {
      fields: [{ id: "amt", label: "Amount", min: 1, max: 100000000, step: 1, value: 10000, fmt: inr }, { id: "r", label: "GST rate", min: 0, max: 3, step: 1, value: 2, fmt: (v) => ["0%", "5%", "18%", "40%"][v] }, { id: "inc", label: "Amount is", min: 0, max: 1, step: 1, value: 0, fmt: (v) => ["before GST (add GST)", "including GST (remove GST)"][v] }],
      run: ({ amt, r, inc }) => { const rt = [0, 5, 18, 40][r] / 100, base = inc ? amt / (1 + rt) : amt, g = base * rt; return { main: [inc ? "Price before GST" : "Price including GST", inc ? base : base + g], rows: [["GST amount", g], ["CGST + SGST (each, within a state)", g / 2], ["Note", null, "Slabs after the September 2025 GST rationalisation; check the rate for your item."]] }; } },
    gratuity: {
      fields: [{ id: "sal", label: "Last drawn monthly basic + DA", min: 5000, max: 1000000, step: 1000, value: 60000, fmt: inr }, { id: "yrs", label: "Years of service", min: 5, max: 45, step: 1, value: 10, fmt: (v) => v + " yrs" }, { id: "mo", label: "Extra months beyond full years", min: 0, max: 11, step: 1, value: 0, fmt: (v) => v + " months" }],
      run: ({ sal, yrs, mo }) => { const y = yrs + (mo > 6 ? 1 : 0), g = sal * 15 / 26 * y; return { main: ["Gratuity payable", Math.min(g, 2000000)], rows: [["Formula", null, "15 × salary × years ÷ 26 (service over 6 months rounds up)"], ["Before the ₹20 lakh tax-free limit", g], ["Note", null, "For employers covered by the Payment of Gratuity Act; others may follow different rules."]] }; } },
    hra: {
      fields: [{ id: "basic", label: "Monthly basic + DA", min: 5000, max: 1000000, step: 1000, value: 50000, fmt: inr }, { id: "hra", label: "Monthly HRA received", min: 0, max: 500000, step: 1000, value: 20000, fmt: inr }, { id: "rent", label: "Monthly rent paid", min: 0, max: 500000, step: 1000, value: 22000, fmt: inr }, { id: "metro", label: "City", min: 0, max: 1, step: 1, value: 1, fmt: (v) => ["Non-metro (40%)", "Delhi, Mumbai, Kolkata, Chennai (50%)"][v] }],
      run: ({ basic, hra, rent, metro }) => { const a = hra, b = Math.max(rent - basic * 0.1, 0), c = basic * (metro ? 0.5 : 0.4), ex = Math.min(a, b, c); return { main: ["Exempt HRA per year", ex * 12], rows: [["Taxable HRA per year", (hra - ex) * 12], ["Lowest of: HRA received / rent − 10% of basic / 50% or 40% of basic", null, [a, b, c].map((x) => "₹" + Math.round(x).toLocaleString("en-IN")).join(" · ") + " a month"], ["Note", null, "HRA exemption applies only under the old tax regime."]] }; } },
    epf: {
      fields: [{ id: "basic", label: "Monthly basic + DA", min: 5000, max: 500000, step: 1000, value: 40000, fmt: inr }, { id: "age", label: "Current age", min: 18, max: 57, step: 1, value: 30, fmt: (v) => v + " yrs" }, { id: "bal", label: "Current EPF balance", min: 0, max: 50000000, step: 10000, value: 200000, fmt: inr }, { id: "inc", label: "Annual salary increase", min: 0, max: 15, step: 1, value: 6, fmt: (v) => v + "%" }, { id: "rate", label: "EPF interest rate (set yearly by EPFO)", min: 6, max: 10, step: 0.05, value: 8.25, fmt: (v) => v.toFixed(2) + "%" }],
      run: ({ basic, age, bal, inc, rate }) => { let b = bal, s = basic, put = 0; for (let y = age; y < 58; y++) { let acc = 0; for (let m = 0; m < 12; m++) { const c = s * (0.12 + 0.0367); put += c; b += c; acc += b * rate / 1200; } b += acc; s *= 1 + inc / 100; } return { main: ["Estimated EPF corpus at 58", b], rows: [["Your + employer contributions", put], ["Interest earned", b - put - bal], ["Assumes", null, "12% employee and 3.67% employer share to EPF (8.33% goes to EPS pension)"]] }; } },
    ppf: {
      fields: [{ id: "amt", label: "Yearly deposit", min: 500, max: 150000, step: 500, value: 150000, fmt: inr }, { id: "rate", label: "PPF interest rate (set quarterly by government)", min: 6, max: 9, step: 0.05, value: 7.1, fmt: (v) => v.toFixed(2) + "%" }, { id: "yrs", label: "Tenure (15 years, extendable in blocks of 5)", min: 15, max: 50, step: 5, value: 15, fmt: (v) => v + " yrs" }],
      run: ({ amt, rate, yrs }) => { let b = 0; for (let y = 0; y < yrs; y++) b = (b + amt) * (1 + rate / 100); return { main: ["Maturity value", b], rows: [["Total deposited", amt * yrs], ["Interest earned (tax-free)", b - amt * yrs]], bar: [amt * yrs, b - amt * yrs] }; } },
    ssy: {
      fields: [{ id: "amt", label: "Yearly deposit", min: 250, max: 150000, step: 250, value: 100000, fmt: inr }, { id: "age", label: "Daughter's current age", min: 0, max: 10, step: 1, value: 3, fmt: (v) => v + " yrs" }, { id: "rate", label: "SSY interest rate (set quarterly by government)", min: 6, max: 10, step: 0.05, value: 8.2, fmt: (v) => v.toFixed(2) + "%" }],
      run: ({ amt, age, rate }) => { let b = 0; for (let y = 0; y < 21; y++) b = (b + (y < 15 ? amt : 0)) * (1 + rate / 100); return { main: ["Maturity value (21 years from opening)", b], rows: [["Total deposited (15 years)", amt * 15], ["Interest earned (tax-free)", b - amt * 15], ["Matures when she is", null, (age + 21) + " years old"]], bar: [amt * 15, b - amt * 15] }; } },
    elss: {
      fields: [{ id: "amt", label: "Monthly ELSS SIP", min: 500, max: 100000, step: 500, value: 12500, fmt: inr }, { id: "rate", label: "Assumed return (p.a.)", min: 1, max: 18, step: 0.5, value: 11, fmt: (v) => v + "%" }, { id: "yrs", label: "Time period", min: 3, max: 30, step: 1, value: 10, fmt: (v) => v + " yrs" }, { id: "slab", label: "Your tax slab (old regime)", min: 0, max: 3, step: 1, value: 2, fmt: (v) => ["5%", "20%", "30%", "New regime (no 80C)"][v] }],
      run: ({ amt, rate, yrs, slab }) => { const fv = sipFV(amt, rate, yrs), save = slab === 3 ? 0 : Math.min(amt * 12, 150000) * [0.05, 0.2, 0.3][slab] * 1.04; return { main: ["Estimated value", fv], rows: [["Amount invested", amt * yrs * 12], ["Tax saved per year under 80C (incl. cess)", save], ["Note", null, "Each instalment is locked in for 3 years. Returns are not guaranteed."]] }; } },
    emi: {
      fields: [
        { id: "amt", label: "Loan amount", min: 50000, max: 50000000, step: 50000, value: 2500000, fmt: inr },
        { id: "rate", label: "Interest rate (p.a.)", min: 5, max: 24, step: 0.25, value: 9, fmt: (v) => v + "%" },
        { id: "yrs", label: "Tenure", min: 1, max: 30, step: 1, value: 15, fmt: (v) => v + " yrs" },
      ],
      run: ({ amt, rate, yrs }) => {
        const r = rate / 1200, n = yrs * 12;
        const emi = (amt * r * Math.pow(1 + r, n)) / (Math.pow(1 + r, n) - 1);
        const interest = emi * n - amt;
        return { main: ["Monthly EMI", emi], rows: [["Principal", amt], ["Total interest", interest], ["Total payable", emi * n]], bar: [amt, interest], legend: ["Principal", "Interest"] };
      },
    },
    rd: {
      fields: [
        { id: "amt", label: "Monthly deposit", min: 500, max: 500000, step: 500, value: 10000, fmt: inr },
        { id: "rate", label: "Interest rate (p.a.)", min: 3, max: 10, step: 0.05, value: 7, fmt: (v) => v.toFixed(2) + "%" },
        { id: "yrs", label: "Tenure", min: 1, max: 10, step: 1, value: 5, fmt: (v) => v + " yrs" },
      ],
      run: ({ amt, rate, yrs }) => {
        const n = yrs * 12, q = rate / 400;
        let m = 0;
        for (let k = 1; k <= n; k++) m += amt * Math.pow(1 + q, (4 * (n - k + 1)) / 12);
        const dep = amt * n;
        return { main: ["Maturity value", m], rows: [["Total deposited", dep], ["Interest earned", m - dep]], bar: [dep, m - dep], legend: ["Deposits", "Interest"] };
      },
    },
    term: {
      fields: [
        { id: "age", label: "Your age", min: 18, max: 60, step: 1, value: 32, fmt: (v) => v + " yrs" },
        { id: "rage", label: "Retirement age", min: 45, max: 70, step: 1, value: 60, fmt: (v) => v + " yrs" },
        { id: "inc", label: "Annual income", min: 200000, max: 20000000, step: 100000, value: 1500000, fmt: inr },
        { id: "own", label: "Your own expenses (% of income)", min: 10, max: 50, step: 5, value: 30, fmt: (v) => v + "%" },
        { id: "loans", label: "Outstanding loans", min: 0, max: 50000000, step: 100000, value: 3000000, fmt: inr },
        { id: "have", label: "Existing cover + savings", min: 0, max: 50000000, step: 100000, value: 1000000, fmt: inr },
      ],
      run: ({ age, rage, inc, own, loans, have }) => {
        const yrs = Math.max(rage - age, 1), g = 0.06, d = 0.08, r = (1 + d) / (1 + g) - 1;
        const net = inc * (1 - own / 100);
        const pv = net * ((1 - Math.pow(1 + r, -yrs)) / r);
        const need = Math.max(pv + loans - have, 0);
        const round = Math.ceil(need / 2500000) * 2500000;
        return { main: ["Suggested life cover", round], rows: [["Income replacement (present value)", pv], ["Add: outstanding loans", loans], ["Less: existing cover + savings", have],
          ["Rule of thumb (10–15× income)", null, short(inc * 10) + " – " + short(inc * 15)], ["Years of income protected", null, yrs + " yrs"]] };
      },
    },
    fd: {
      fields: [
        { id: "amt", label: "Deposit amount", min: 5000, max: 50000000, step: 5000, value: 500000, fmt: inr },
        { id: "rate", label: "Interest rate (p.a.)", min: 3, max: 12, step: 0.05, value: 7.5, fmt: (v) => v.toFixed(2) + "%" },
        { id: "yrs", label: "Tenure", min: 1, max: 10, step: 1, value: 5, fmt: (v) => v + " yrs" },
      ],
      run: ({ amt, rate, yrs }) => {
        const m = amt * Math.pow(1 + rate / 400, 4 * yrs);
        return { main: ["Maturity value", m], rows: [["Deposit", amt], ["Interest earned", m - amt]], bar: [amt, m - amt], legend: ["Deposit", "Interest"] };
      },
    },
    health: {
      fields: [
        { id: "mem", label: "Family members to cover", min: 1, max: 6, step: 1, value: 4, fmt: (v) => v + (v > 1 ? " people" : " person") },
        { id: "age", label: "Age of eldest member", min: 18, max: 85, step: 1, value: 36, fmt: (v) => v + " yrs" },
        { id: "city", label: "City", min: 1, max: 3, step: 1, value: 1, fmt: (v) => ["", "Metro / Tier 1", "Tier 2", "Tier 3"][v] },
        { id: "ped", label: "Anyone with diabetes, BP or other conditions?", min: 0, max: 1, step: 1, value: 0, fmt: (v) => (v ? "Yes" : "No") },
      ],
      run: ({ mem, age, city, ped }) => {
        let base = [0, 1000000, 750000, 500000][city] + Math.max(mem - 2, 0) * 250000;
        if (age >= 45) base += 500000;
        if (ped) base += 250000;
        base = Math.min(Math.ceil(base / 250000) * 250000, 2500000);
        const top = age >= 45 || ped ? 5000000 : 2500000;
        return { main: ["Suggested total health cover", base + top], rows: [["Base policy (" + (mem > 1 ? "family floater" : "individual") + ")", base], ["Super top-up (deductible = base cover)", top],
          ["Parents above 60?", null, age >= 60 ? "Cover them in a separate policy" : "Consider a separate parents' policy"], ["Look for", null, ped ? "Short PED waiting / day-1 PED cover" : "No room-rent cap, no co-pay"]] };
      },
    },
    homeloanins: {
      fields: [
        { id: "amt", label: "Home loan outstanding", min: 500000, max: 50000000, step: 100000, value: 5000000, fmt: inr },
        { id: "rate", label: "Interest rate (p.a.)", min: 6, max: 14, step: 0.05, value: 8.5, fmt: (v) => v.toFixed(2) + "%" },
        { id: "yrs", label: "Remaining tenure", min: 1, max: 30, step: 1, value: 20, fmt: (v) => v + " yrs" },
      ],
      run: ({ amt, rate, yrs }) => {
        const r = rate / 1200, n = yrs * 12, f = Math.pow(1 + r, n);
        const emi = (amt * r * f) / (f - 1);
        const bal = (y) => (y * 12 >= n ? null : (amt * (f - Math.pow(1 + r, y * 12))) / (f - 1));
        const row = (y) => { const b = bal(y); return ["Loan balance after " + y + " yrs", b, b == null ? "Repaid" : null]; };
        return { main: ["Life cover needed today", amt], rows: [row(5), row(10), row(15), ["Monthly EMI", emi], ["Total interest payable", emi * n - amt],
          ["Tip", null, "A level term plan ≥ loan amount usually beats a reducing-cover policy"]] };
      },
    },
    idv: {
      fields: [
        { id: "price", label: "Ex-showroom price", min: 30000, max: 10000000, step: 10000, value: 800000, fmt: inr },
        { id: "acc", label: "Fitted accessories (not in price)", min: 0, max: 500000, step: 5000, value: 0, fmt: inr },
        { id: "mo", label: "Vehicle age", min: 0, max: 60, step: 1, value: 18, fmt: (v) => (v < 12 ? v + " months" : Math.floor(v / 12) + " yr " + (v % 12) + " m") },
      ],
      run: ({ price, acc, mo }) => {
        const d = idvDep(mo), idv = (price + acc) * (1 - d / 100);
        return { main: ["Insured Declared Value (IDV)", idv], rows: [["Ex-showroom + accessories", price + acc], ["Depreciation applied", null, d + "%"], ["Depreciation amount", (price + acc) - idv],
          ["Note", null, "Insurers may allow IDV within a small band; beyond 5 years, IDV is agreed with the insurer"]] };
      },
    },
    car: {
      fields: [
        { id: "price", label: "Car's ex-showroom price", min: 300000, max: 10000000, step: 50000, value: 900000, fmt: inr },
        { id: "mo", label: "Car age", min: 0, max: 120, step: 1, value: 24, fmt: (v) => (v < 12 ? v + " months" : Math.floor(v / 12) + " yr " + (v % 12) + " m") },
        { id: "ncb", label: "Claim-free years", min: 0, max: 5, step: 1, value: 2, fmt: (v) => (v === 5 ? "5+ yrs" : v + " yrs") },
      ],
      run: (v) => motorCalc(v, 60),
    },
    bike: {
      fields: [
        { id: "price", label: "Bike's ex-showroom price", min: 40000, max: 1500000, step: 5000, value: 120000, fmt: inr },
        { id: "mo", label: "Bike age", min: 0, max: 120, step: 1, value: 24, fmt: (v) => (v < 12 ? v + " months" : Math.floor(v / 12) + " yr " + (v % 12) + " m") },
        { id: "ncb", label: "Claim-free years", min: 0, max: 5, step: 1, value: 2, fmt: (v) => (v === 5 ? "5+ yrs" : v + " yrs") },
      ],
      run: (v) => motorCalc(v, 60),
    },
    elig: {
      fields: [
        { id: "inc", label: "Net monthly income (take-home)", min: 15000, max: 1000000, step: 5000, value: 80000, fmt: inr },
        { id: "emis", label: "Existing EMIs per month", min: 0, max: 500000, step: 1000, value: 0, fmt: inr },
        { id: "rate", label: "Interest rate (p.a.)", min: 7, max: 24, step: 0.25, value: 11, fmt: (v) => v.toFixed(2) + "%" },
        { id: "yrs", label: "Tenure", min: 1, max: 30, step: 1, value: 5, fmt: (v) => v + " yrs" },
      ],
      run: ({ inc, emis, rate, yrs }) => {
        const foir = 0.5, maxEmi = Math.max(inc * foir - emis, 0), r = rate / 1200, n = yrs * 12, f = Math.pow(1 + r, n);
        const loan = maxEmi * (f - 1) / (r * f);
        return { main: ["Estimated loan you may be eligible for", loan], rows: [["Affordable new EMI", maxEmi], ["EMIs as share of income (after loan)", null, Math.round(((emis + maxEmi) / inc) * 100) + "%"],
          ["Total interest over tenure", maxEmi * n - loan], ["Note", null, "Indicative only. Lenders also check credit score, employer and documents."]] };
      },
    },
    tax: {
      fields: [
        { id: "inc", label: "Gross annual income (salary)", min: 300000, max: 10000000, step: 50000, value: 1500000, fmt: inr },
        { id: "ded", label: "Old-regime deductions (80C, 80D, NPS…)", min: 0, max: 500000, step: 5000, value: 200000, fmt: inr },
        { id: "hra", label: "HRA exemption + home loan interest", min: 0, max: 1000000, step: 10000, value: 0, fmt: inr },
        { id: "ag", label: "Your age", min: 1, max: 3, step: 1, value: 1, fmt: (v) => ["", "Below 60", "60–79", "80+"][v] },
      ],
      run: ({ inc, ded, hra, ag }) => {
        const n = taxNew(inc), o = taxOld(inc, ded, hra, ag), better = n <= o ? "New regime" : "Old regime";
        return { main: ["Lowest tax payable (" + better + ")", Math.min(n, o)], rows: [["Tax under new regime", n], ["Tax under old regime", o], ["You save with the " + better.toLowerCase(), Math.abs(n - o)],
          ["Includes", null, "Standard deduction, 87A rebate, surcharge, 4% cess"]] };
      },
    },
  };

  const form = document.getElementById("calc-form");
  const result = document.getElementById("calc-result");
  let active = document.body.dataset.calc || "sip";

  const renderForm = () => {
    const c = CALCS[active];
    form.innerHTML = c.fields
      .map(
        (f) => `<div class="field">
          <label for="f-${f.id}">${f.label}<output id="o-${f.id}"></output></label>
          <input type="range" id="f-${f.id}" name="${f.id}" min="${f.min}" max="${f.max}" step="${f.step}" value="${f.value}" />
        </div>`
      )
      .join("");
    compute();
  };

  const compute = () => {
    const c = CALCS[active];
    const vals = {};
    c.fields.forEach((f) => {
      const v = Number(document.getElementById("f-" + f.id).value);
      vals[f.id] = v;
      document.getElementById("o-" + f.id).textContent = f.fmt(v);
    });
    const r = c.run(vals);
    let html = r.main[1] === null ? `<div class="res-row res-main"><span>${r.main[0]}</span><b>${r.main[2]}</b></div>` : `<div class="res-row res-main"><span>${r.main[0]}</span><b>${inr(r.main[1])}</b>${r.main[1] >= 1e5 ? `<span>${short(r.main[1])}</span>` : ""}</div>`;
    if (r.bar) {
      const tot = r.bar[0] + r.bar[1];
      html += `<div class="bar"><i class="b1" style="width:${(r.bar[0] / tot) * 100}%"></i><i class="b2" style="width:${(r.bar[1] / tot) * 100}%"></i></div>
        <div class="bar-legend"><span><i class="dot dot-muted"></i>${(r.legend || ["Invested"])[0]}</span><span><i class="dot dot-accent"></i>${(r.legend || [0, "Gains"])[1]}</span></div>`;
    }
    r.rows.forEach(([k, v, txt]) => {
      html += `<div class="res-row"><span>${k}</span><b>${txt || inr(v)}</b></div>`;
    });
    let CTA = { term: ["/insurance/term-insurance/", "Understand Term Insurance"], emi: ["/loans/", "Compare Loans"], health: ["/insurance/health-insurance/", "Explore Health Insurance"],
      homeloanins: ["/insurance/home-loan-protection-insurance/", "Home Loan Protection Guide"], idv: ["/insurance/car-insurance/", "Explore Car Insurance"],
      car: ["/insurance/car-insurance-add-ons/", "See Car Insurance Add-ons"], bike: ["/insurance/two-wheeler-insurance/", "Explore Bike Insurance"],
      tax: ["/services/elss-tax-saving/", "Start a ₹5,000 monthly ELSS SIP"], elig: ["/loans/", "Explore loan guides"] }[active] || ["/portfolio-planning/#apply", "Plan This With Us"];
    if (window.KH_SITE) CTA = ["/tools/", "More property tools"];
    html += `<a class="btn btn-accent" href="${CTA[0]}">${CTA[1]}</a>`;
    const nm = (document.querySelector("h1") || {}).textContent || "calculator";
    const head = r.main[0] + ": " + (r.main[1] === null ? r.main[2] : inr(r.main[1]));
    html += ` <a class="btn btn-wa calc-wa" target="_blank" rel="noopener" href="https://wa.me/918618302179?text=${encodeURIComponent("Hi Pritesh, I used the " + nm.trim() + " on " + location.hostname.replace(/^www\./, "") + ". " + head + ". Can we discuss?")}">Discuss this on WhatsApp</a>`;
    result.innerHTML = html;
  };

  if (form) {
    form.addEventListener("input", compute);
    document.querySelectorAll(".calc-tab").forEach((t) =>
      t.addEventListener("click", () => {
        document.querySelectorAll(".calc-tab").forEach((x) => x.classList.remove("is-active"));
        t.classList.add("is-active");
        active = t.dataset.calc;
        renderForm();
      })
    );
    renderForm();
  }

  /* ---------- Risk profiler ---------- */
  const QUESTIONS = [
    ["What is your age?", ["Above 60", "46 – 60", "31 – 45", "Below 30"]],
    ["When will you need most of this money?", ["Within 1 year", "1 – 3 years", "3 – 7 years", "More than 7 years"]],
    ["How stable is your income?", ["Irregular or none", "Somewhat stable", "Stable", "Very stable with growth"]],
    ["Your investments fall 20% in a month. You would…", ["Sell everything", "Sell some", "Hold and wait", "Invest more"]],
    ["What is your main goal?", ["Protect my capital", "Regular income", "Balanced growth", "Maximum long-term growth"]],
    ["How much investing experience do you have?", ["None", "Only FDs / savings", "Some mutual funds", "Equity & MFs for years"]],
  ];
  const PROFILES = [
    { max: 12, name: "Conservative", text: "You place a high value on stability and capital protection, and prefer lower volatility." },
    { max: 18, name: "Moderate", text: "You want growth but are comfortable only with moderate ups and downs." },
    { max: 24, name: "Aggressive", text: "You have a long horizon and can tolerate significant short-term volatility in pursuit of growth." },
  ];

  const qWrap = document.getElementById("quiz-questions");
  const quiz = document.getElementById("quiz");
  const quizResult = document.getElementById("quiz-result");
  if (qWrap && quiz) {
    qWrap.innerHTML = QUESTIONS.map(
      ([q, opts], qi) => `<fieldset class="q"><legend>${qi + 1}. ${q}</legend><div class="q-opts">
        ${opts.map((o, oi) => `<label><input type="radio" name="q${qi}" value="${oi + 1}" />${o}</label>`).join("")}
      </div></fieldset>`
    ).join("");

    quiz.addEventListener("submit", (e) => {
      e.preventDefault();
      const data = new FormData(quiz);
      let score = 0, answered = 0;
      QUESTIONS.forEach((_, i) => {
        const v = data.get("q" + i);
        if (v) { score += Number(v); answered++; }
      });
      if (answered < QUESTIONS.length) {
        quizResult.innerHTML = `<p class="quiz-error">Please answer all ${QUESTIONS.length} questions.</p>`;
        return;
      }
      const qn = (data.get("qname") || "").toString().trim();
      const qp = (data.get("qphone") || "").toString().trim();
      if (!qn || qp.replace(/[^0-9]/g, "").length < 8) {
        quizResult.innerHTML = `<p class="quiz-error">Please enter your name and a valid mobile number.</p>`;
        return;
      }
      const p = PROFILES.find((x) => score <= x.max);
      const msg = encodeURIComponent(`Hi Pritesh, I took the risk profiler on your website.\n\n*Name:* ${qn}\n*Mobile:* ${qp}\n*Risk profile:* ${p.name}\n*Score:* ${score}/24\n\nI'd like to discuss suitable investments.\n\n_Sent via kakaniwealth.com_`);
      quizResult.innerHTML = `<div class="result-box"><p class="eyebrow eyebrow-light">Your Risk Profile</p><h3>${p.name}</h3>
        <p>${p.text} This is an indicative self-assessment, not investment advice. Suitability is confirmed through a detailed risk profile during onboarding.</p>
        <a class="btn btn-accent" href="https://wa.me/${WA_NUMBER}?text=${msg}" target="_blank" rel="noopener noreferrer">Discuss My Profile On WhatsApp</a></div>`;
    });
  }

  /* ---------- Enquiry forms: save the lead first, then offer WhatsApp as an optional channel ---------- */
  const CONSENT_VERSION = "2026-12-v1";
  const newLeadId = () => {
    const ymd = new Date().toISOString().slice(2, 10).replace(/-/g, "");
    const A = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"; let r = "";
    crypto.getRandomValues(new Uint8Array(5)).forEach((x) => (r += A[x % A.length]));
    return `KW-${ymd}-${r}`;
  };
  const waitDB = (ms = 8000) => new Promise((res) => {
    if (window.kwDB) return res(window.kwDB);
    if (!window.KW_FIREBASE || !window.KW_FIREBASE.apiKey) return res(null);
    const t0 = Date.now();
    const iv = setInterval(() => { if (window.kwDB) { clearInterval(iv); res(window.kwDB); } else if (Date.now() - t0 > ms) { clearInterval(iv); res(null); } }, 150);
  });
  const escH = (t) => String(t).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  // WhatsApp text carries only the reference, name and product: no amounts, income or other financial details in a URL.
  const waLink = (ref, name, what) => `https://wa.me/${WA_NUMBER}?text=${encodeURIComponent(`Hi Pritesh, I sent an enquiry on kakaniwealth.com.\nReference: ${ref}\nName: ${name}${what ? "\nAbout: " + what : ""}`)}`;
  window.kwSubmitLead = async (form, extra = {}) => {
    const d = new FormData(form);
    const v = (k) => (d.get(k) || "").toString().trim();
    let out = form.querySelector(".cf-out");
    if (!out) { out = document.createElement("div"); out.className = "cf-out"; out.setAttribute("role", "status"); out.setAttribute("aria-live", "polite"); form.appendChild(out); }
    const btn = form.querySelector('button[type="submit"]');
    const digits = v("phone").replace(/\D/g, "");
    if (digits.length < 10 || digits.length > 13) { out.innerHTML = '<p class="cf-err">Please enter a valid mobile number (10 digits, or with country code).</p>'; return; }
    const idLike = /\b[A-Z]{5}\d{4}[A-Z]\b/i, aadhaarLike = /\b\d{4}\s?\d{4}\s?\d{4}\b/;
    if (["name", "note", "request", "city"].some((k) => idLike.test(v(k)) || (k !== "city" && aadhaarLike.test(v(k).replace(/\D/g, "").length === 12 ? v(k) : "")))) { out.innerHTML = '<p class="cf-err">Please don\'t enter PAN, Aadhaar or other ID numbers. We only need your name and mobile.</p>'; return; }
    if (v("email") && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v("email"))) { out.innerHTML = '<p class="cf-err">Please check the email address, or leave it empty.</p>'; return; }
    const what = (v("product") || v("interest") || v("topic") || v("purpose") || v("request"));
    if (v("website")) { form.reset(); out.innerHTML = '<p class="cf-ok">Thank you. We have received your enquiry.</p>'; return; } // honeypot: bots fill hidden fields
    if (!d.get("consent")) { out.innerHTML = '<p class="cf-err">Please tick the consent box before sending your enquiry.</p>'; return; }
    try { const last = +localStorage.getItem("kw_last_submit") || 0; if (Date.now() - last < 20000) { out.innerHTML = '<p class="cf-err">Please wait a few seconds before sending another enquiry.</p>'; return; } } catch (e) {}
    const ref = newLeadId();
    if (window.kwEvent) window.kwEvent("enquiry_form_submit", { form: form.dataset.kind || form.id || "form", product: form.dataset.pkey || "" });
    const rec = { ...Object.fromEntries(d.entries()), ...(window.kwSource ? window.kwSource() : {}), channel: "form", form: form.dataset.kind || form.id || "form",
      page: document.title.split(" | ")[0], pkey: form.dataset.pkey || "", leadId: ref, consent: d.get("consent") === "on", consentVersion: CONSENT_VERSION, ...extra };
    delete rec.website;
    if (form.querySelector('[name="partner_consent"]')) { rec.partnerConsent = !!d.get("partner_consent"); delete rec.partner_consent; }
    const label = btn ? btn.textContent : ""; if (btn) { btn.disabled = true; btn.textContent = "Saving…"; }
    const db = await waitDB();
    const res = db ? await db.saveLead(rec) : { ok: false, code: "offline" };
    if (btn) { btn.disabled = false; btn.textContent = label; }
    const name = v("name");
    if (res.ok) {
      try { localStorage.setItem("kw_last_submit", String(Date.now())); } catch (e) {}
      form.reset();
      out.innerHTML = `<div class="cf-ok"><b>Enquiry received.</b> Your reference is <b class="cf-ref">${ref}</b>. We'll contact you within one working day.
        <div class="cf-actions"><a class="btn btn-primary" href="${waLink(ref, escH(name), what)}" target="_blank" rel="noopener noreferrer">Continue on WhatsApp (optional)</a>
        <a class="text-link" href="/expert-call/">Book a call with Pritesh →</a></div></div>`;
      if (window.kwTrack) window.kwTrack("lead_saved", form.dataset.kind || "form");
      if (window.kwEventOnce) {
        const ep = { form: form.dataset.kind || form.id || "form", product: form.dataset.pkey || "" };
        window.kwEventOnce("enquiry_form_success", ref, ep);
        window.kwEventOnce("generate_lead", ref, ep); // kept for continuity with older reports (not a key event)
        if ((form.dataset.kind || "") === "expert") window.kwEventOnce("consultation_booked", ref, ep);
      }
      return;
    }
    if (res.code === "denied") {
      out.innerHTML = `<div class="cf-err"><b>We couldn't accept this enquiry.</b> If you sent one from this number in the last two minutes, we already have it. Otherwise please message us on WhatsApp.
        <div class="cf-actions"><a class="btn btn-primary" href="${waLink(ref, escH(name), what)}" target="_blank" rel="noopener noreferrer">Message on WhatsApp</a></div></div>`;
      return;
    }
    try {
      const now = Date.now(), ttl = 7 * 24 * 60 * 60 * 1000;
      const raw = JSON.parse(localStorage.getItem("kw_pending") || "[]");
      const q = (Array.isArray(raw) ? raw : []).map((item) => {
        if (item && item.record && Number.isFinite(Number(item.queuedAt))) return { queuedAt: Number(item.queuedAt), record: item.record };
        const m = /^KW-(\d{2})(\d{2})(\d{2})-/.exec(String(item && item.leadId || ""));
        return m ? { queuedAt: Date.UTC(2000 + Number(m[1]), Number(m[2]) - 1, Number(m[3])), record: item } : null;
      }).filter((item) => item && item.record && item.queuedAt > 0 && item.queuedAt <= now && now - item.queuedAt <= ttl);
      q.push({ queuedAt: now, record: rec });
      localStorage.setItem("kw_pending", JSON.stringify(q.slice(-5)));
    } catch (e) {}
    out.innerHTML = `<div class="cf-err"><b>We couldn't save your enquiry online just now</b> (connection problem). It is kept on this device and will be sent automatically next time you open our site. To reach us now, send it on WhatsApp.
      <div class="cf-actions"><a class="btn btn-primary" href="${waLink(ref, escH(name), what)}" target="_blank" rel="noopener noreferrer">Send on WhatsApp</a></div></div>`;
  };
  const cf = document.getElementById("contact-form");
  if (cf) cf.addEventListener("submit", (e) => { e.preventDefault(); window.kwSubmitLead(cf, { form: "contact" }); });
  document.querySelectorAll(".lead-form").forEach((lf) => lf.addEventListener("submit", (e) => { e.preventDefault(); window.kwSubmitLead(lf); }));
  // Quick call-back bar: mobile first, then name + consent, then save (never saved without both)
  document.querySelectorAll(".qb-form").forEach((qb) => qb.addEventListener("submit", (e) => {
    e.preventDefault();
    const s2 = qb.querySelector(".qb-step2"), btn = qb.querySelector(".qb-btn"), ph = qb.phone.value.replace(/\D/g, "");
    let out = qb.querySelector(".cf-out");
    if (!out) { out = document.createElement("div"); out.className = "cf-out"; out.setAttribute("role", "status"); out.setAttribute("aria-live", "polite"); qb.appendChild(out); }
    if (ph.length < 10 || ph.length > 13) { out.innerHTML = '<p class="cf-err">Please enter a valid 10-digit mobile number.</p>'; return; }
    if (s2.hidden) { s2.hidden = false; out.innerHTML = ""; btn.textContent = "Confirm call back"; qb.name.focus(); if (window.kwEvent) window.kwEvent("enquiry_form_start", { form: "quick-callback", product: qb.dataset.pkey || "" }); return; }
    if ((qb.name.value || "").trim().length < 2) { out.innerHTML = '<p class="cf-err">Please enter your name.</p>'; return; }
    window.kwSubmitLead(qb, { form: "quick-callback" });
  }));

  /* ---------- Business loan offers: filters & sorting ---------- */
  const od = document.getElementById("offers-data");
  if (od) {
    const OFFERS = JSON.parse(od.textContent);
    const list = document.getElementById("offers-list"), count = document.getElementById("offers-count"), sortSel = document.getElementById("offers-sort");
    const TIME_ORDER = { "Instant": 0, "1-2": 1, "3-7": 2, "7+": 3 };
    const TIME_TEXT = { "Instant": "Same day (typical)", "1-2": "1 – 2 Days", "3-7": "3 – 7 Days", "7+": "7+ Days" };
    const esc = (t) => String(t).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
    let lastSort = "";
    const val = (n) => (document.querySelector(`input[name="${n}"]:checked`) || {}).value || "";
    const render = () => {
      let rows = OFFERS.slice();
      const t = val("time"), col = val("col"), fee = val("fee");
      if (t) rows = rows.filter((o) => o.time === t);
      if (col) rows = rows.filter((o) => (col === "yes") === o.collateral);
      if (fee === "zero") rows = rows.filter((o) => o.fee === 0);
      const s = sortSel.value || lastSort;
      const by = { rate: (a, b) => a.rate - b.rate, rateH: (a, b) => b.rate - a.rate, fee: (a, b) => a.fee - b.fee, feeH: (a, b) => b.fee - a.fee,
        amt: (a, b) => b.max_amt - a.max_amt, amtL: (a, b) => a.max_amt - b.max_amt, time: (a, b) => TIME_ORDER[a.time] - TIME_ORDER[b.time] };
      if (by[s]) rows.sort(by[s]);
      count.textContent = rows.length + (rows.length === 1 ? " option" : " options") + " found";
      list.innerHTML = rows.length ? rows.map((o, i) => `<article class="offer">
          <div class="offer-top"><span class="offer-logo" aria-hidden="true">${esc(o.name.charAt(0))}</span><div><h3>${esc(o.name)}</h3><p class="offer-kind">${esc(o.kind)}${o.collateral ? "" : ' · <b>No collateral</b>'}</p></div></div>
          <dl class="offer-kv"><div><dt>Processing Time</dt><dd>${TIME_TEXT[o.time]}</dd></div><div><dt>Interest Rate</dt><dd>${o.rate}% onwards</dd></div>
            <div><dt>Processing Fees</dt><dd>${esc(o.fee_text)}</dd></div><div><dt>Max. Loan Amount</dt><dd>${esc(o.max_text)}</dd></div></dl>
          <button type="button" class="btn btn-primary offer-apply" data-i="${OFFERS.indexOf(o)}">Send enquiry →</button>
          <p class="offer-note">${esc(o.note)}</p>
        </article>`).join("") : '<p class="offer-empty">No options match these filters. <button type="button" class="flt-clear" id="flt-empty">Clear filters</button></p>';
    };
    document.querySelectorAll(".filters input").forEach((r) => r.addEventListener("change", () => {
      const map = { rate: { low: "rate", high: "rateH" }, fee: { low: "fee", high: "feeH" }, amt: { low: "amtL", high: "amt" } };
      if (map[r.name]) { lastSort = map[r.name][r.value] || ""; sortSel.value = ""; ["rate", "fee", "amt"].filter((n) => n !== r.name).forEach((n) => { if (n !== "fee" || val("fee") !== "zero") { const d = document.querySelector(`input[name="${n}"][value=""]`); if (d) d.checked = true; } }); }
      render();
    }));
    sortSel.addEventListener("change", () => { lastSort = ""; ["rate", "amt"].forEach((n) => (document.querySelector(`input[name="${n}"][value=""]`).checked = true)); render(); });
    const clear = () => { document.querySelectorAll('.filters input[value=""]').forEach((r) => (r.checked = true)); sortSel.value = ""; lastSort = ""; render(); };
    document.getElementById("flt-clear").addEventListener("click", clear);
    list.addEventListener("click", (e) => {
      if (e.target.id === "flt-empty") return clear();
      const b = e.target.closest(".offer-apply"); if (!b) return;
      const o = OFFERS[+b.dataset.i];
      const f = document.querySelector("#apply .lead-form");
      f.querySelector('[name="offer"]').value = `${o.name} – ${o.kind} (${o.rate}% onwards, up to ${o.max_text})`;
      const sel = f.querySelector('[name="product"]'); if (sel) sel.value = "Business loan";
      let tag = f.querySelector(".offer-chosen"); if (!tag) { tag = document.createElement("p"); tag.className = "offer-chosen"; f.querySelector("h3").after(tag); }
      tag.textContent = "Selected: " + o.name + " · " + o.kind;
      document.getElementById("apply").scrollIntoView({ behavior: "smooth" });
      setTimeout(() => f.querySelector('[name="name"]').focus({ preventScroll: true }), 500);
    });
    if (window.innerWidth < 900) document.querySelectorAll(".flt-group").forEach((g) => g.removeAttribute("open"));
    render();
  }

  /* ---------- Home quote box tabs ---------- */
  document.querySelectorAll(".quote-box").forEach((box) => {
    box.querySelectorAll(".qtab").forEach((t) => t.addEventListener("click", () => {
      box.querySelectorAll(".qtab").forEach((x) => { x.classList.toggle("is-on", x === t); x.setAttribute("aria-selected", String(x === t)); });
      box.querySelectorAll(".quote-form").forEach((f) => (f.hidden = f.dataset.panel !== t.dataset.tab));
    }));
  });

  /* ---------- Date fields: no past dates ---------- */
  const today = new Date(); const iso = new Date(today.getTime() - today.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  document.querySelectorAll(".date-min-today").forEach((d) => (d.min = iso));

  /* ---------- Service request cards ---------- */
  document.querySelectorAll(".req-card").forEach((c) => c.addEventListener("click", () => {
    const sel = document.querySelector('#apply select[name="request"]');
    if (sel) sel.value = c.dataset.req;
    document.getElementById("apply").scrollIntoView({ behavior: "smooth" });
  }));

  /* ---------- Learn hub filter ---------- */
  const lg = document.getElementById("learn-grid");
  if (lg) {
    const q = document.getElementById("learn-q"), cnt = document.getElementById("learn-count");
    let cat = "All";
    const run = () => {
      const t = q.value.trim().toLowerCase(); let n = 0;
      lg.querySelectorAll(".learn-card").forEach((c) => { const ok = (cat === "All" || c.dataset.cat === cat) && (!t || c.textContent.toLowerCase().includes(t)); c.hidden = !ok; if (ok) n++; });
      cnt.textContent = n + (n === 1 ? " guide" : " guides");
    };
    document.querySelectorAll(".chip").forEach((ch) => ch.addEventListener("click", () => {
      cat = ch.dataset.cat; document.querySelectorAll(".chip").forEach((x) => x.classList.toggle("is-on", x === ch)); run();
    }));
    q.addEventListener("input", run);
    run();
  }

  /* Static deposit-rate cards: hide a rate once it is stale */
  document.querySelectorAll(".fd-rate[data-checked]").forEach((c) => {
    const ck = c.dataset.checked, vu = c.dataset.valid, t = new Date().toISOString().slice(0, 10);
    if (!ck || (vu && t > vu) || (Date.now() - new Date(ck + "T00:00:00")) / 864e5 > 45) {
      c.querySelector("[data-rate]").textContent = "Please verify with the issuer"; const s2 = c.querySelector("[data-rate2]"); if (s2) s2.textContent = "";
      c.classList.add("is-stale");
    }
  });

  /* ---------- FD rate comparison + calculator (rates from /admin/ > Rates, build-time fallback) ---------- */
  const fdData = document.getElementById("fd-data");
  if (fdData) {
    const STALE_DAYS = 45, todayIso = new Date().toISOString().slice(0, 10);
    const list = document.getElementById("fd-list"), bankSel = document.getElementById("fc-bank");
    const esc = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
    const fmt = (d) => (d ? new Date(d + "T00:00:00").toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : "unknown");
    const isStale = (r) => !r.checked || (r.validUntil && todayIso > r.validUntil) || (Date.now() - new Date(r.checked + "T00:00:00")) / 864e5 > STALE_DAYS;
    let RATES = [], type = "", cit = "general", pick = -1;
    const usable = () => RATES.map((r, i) => ({ ...r, i })).filter((r) => !isStale(r) && typeof r[cit] === "number");
    const renderList = () => {
      const rows = RATES.map((r, i) => ({ ...r, i, stale: isStale(r) })).filter((r) => !type || r.category === type)
        .sort((a, b) => (a.stale - b.stale) || ((b[cit] || 0) - (a[cit] || 0)));
      list.innerHTML = rows.map((r) => `<article class="fd-row${r.i === pick ? " is-picked" : ""}">
          <span class="offer-logo" aria-hidden="true">${esc(r.issuer.charAt(0))}</span>
          <div class="fd-name"><h3>${esc(r.issuer)}</h3><p>${esc(r.category)} · ${esc(r.tenure)}</p>
            <p class="fd-note"><b>Deposit insurance:</b> ${esc(r.dicgc)}</p>
            <p class="fd-note">Minimum ${esc(r.minDeposit)} · ${esc(r.payout)} · Premature: ${esc(r.premature)}</p>
            ${r.note ? `<p class="fd-note">${esc(r.note)}</p>` : ""}
            <p class="fd-src">Source: ${r.sourceUrl ? `<a href="${esc(r.sourceUrl)}" rel="noopener nofollow" target="_blank">${esc(r.source)}</a>` : esc(r.source)} · Checked ${fmt(r.checked)}${r.validUntil ? ` · Valid until ${fmt(r.validUntil)}` : ""}${r.verified ? "" : ' · <span class="fd-unv">Not verified with the issuer</span>'}</p></div>
          <div class="fd-rate"><span>${cit === "senior" ? "Senior citizen" : "Regular"}</span>${r.stale || typeof r[cit] !== "number" ? '<b class="fd-verify">Please verify with the issuer</b>' : `<b>${r[cit].toFixed(2)}%</b>`}</div>
          ${r.stale ? "" : `<button type="button" class="btn btn-primary fd-pick" data-i="${r.i}">Calculate</button>`}
        </article>`).join("") || '<p class="info-note">No rates to show. Please verify current rates with the issuer.</p>';
    };
    const calc = () => {
      const r = RATES[pick];
      if (!r || isStale(r)) { document.getElementById("fc-out").innerHTML = '<p class="small-note">Choose a deposit with a current rate.</p>'; document.getElementById("fc-rate").textContent = "–"; return; }
      const rate = r[cit], amt = +document.getElementById("fc-amt").value, yrs = +document.getElementById("fc-yrs").value, pay = document.getElementById("fc-pay").value;
      document.getElementById("fc-rate").textContent = rate.toFixed(2) + "% p.a. (" + (cit === "senior" ? "senior" : "regular") + ")";
      document.getElementById("fc-amt-o").textContent = inr(amt);
      document.getElementById("fc-yrs-o").textContent = yrs + (yrs === 1 ? " year" : " years");
      let html = "";
      if (pay === "cum") {
        const m = amt * Math.pow(1 + rate / 400, 4 * yrs);
        html = `<div class="res-row res-main"><span>Maturity value</span><b>${inr(m)}</b></div><div class="res-row"><span>Interest earned</span><b>${inr(m - amt)}</b></div><div class="res-row"><span>Effective yield</span><b>${((Math.pow(1 + rate / 400, 4) - 1) * 100).toFixed(2)}% p.a.</b></div>`;
        document.getElementById("fc-warn").hidden = m <= 500000 || !/bank/i.test(r.category);
      } else {
        const per = pay === "m" ? amt * rate / 1200 : amt * rate / 400; // approximate: banks pay monthly at a slightly discounted rate
        const n = pay === "m" ? yrs * 12 : yrs * 4;
        html = `<div class="res-row res-main"><span>${pay === "m" ? "Monthly" : "Quarterly"} interest</span><b>${inr(per)}</b></div><div class="res-row"><span>Total interest over ${yrs} yrs</span><b>${inr(per * n)}</b></div><div class="res-row"><span>Principal back at maturity</span><b>${inr(amt)}</b></div>`;
        document.getElementById("fc-warn").hidden = amt <= 500000 || !/bank/i.test(r.category);
      }
      document.getElementById("fc-out").innerHTML = html + '<p class="small-note">Estimate assuming quarterly compounding. The issuer\'s own calculation and tax deducted at source will differ.</p>';
    };
    const init = (rates) => {
      RATES = rates.filter((r) => r && r.issuer && r.active !== false);
      const u = usable();
      bankSel.innerHTML = u.map((r) => `<option value="${r.i}">${esc(r.issuer)} · ${esc(r.tenure)}</option>`).join("");
      pick = u.length ? u.reduce((b, r) => (r[cit] > b[cit] ? r : b), u[0]).i : -1;
      if (pick >= 0) bankSel.value = pick;
      renderList(); calc();
    };
    window.kwFdInit = init;
    document.querySelectorAll("#fd-type .chip").forEach((c) => c.addEventListener("click", () => {
      type = c.dataset.type; document.querySelectorAll("#fd-type .chip").forEach((x) => x.classList.toggle("is-on", x === c)); renderList();
    }));
    document.querySelectorAll(".seg-btn").forEach((b) => b.addEventListener("click", () => {
      cit = b.dataset.cit; document.querySelectorAll(".seg-btn").forEach((x) => { x.classList.toggle("is-on", x === b); x.setAttribute("aria-checked", String(x === b)); }); renderList(); calc();
    }));
    list.addEventListener("click", (e) => {
      const b = e.target.closest(".fd-pick"); if (!b) return;
      pick = +b.dataset.i; bankSel.value = pick; renderList(); calc();
      if (window.innerWidth < 900) document.getElementById("fd-calc").scrollIntoView({ behavior: "smooth" });
    });
    bankSel.addEventListener("change", () => { pick = +bankSel.value; renderList(); calc(); });
    ["fc-amt", "fc-yrs", "fc-pay"].forEach((id) => document.getElementById(id).addEventListener("input", calc));
    init(JSON.parse(fdData.textContent));
    if (window.kwLiveRates) init(window.kwLiveRates);
  }

  /* ---------- Install app (PWA) ---------- */
  let deferredPrompt = null;
  const standalone = window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone;
  const installBtn = document.getElementById("install-btn"), installState = document.getElementById("install-state");
  const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent);
  if (installState) installState.textContent = standalone ? "✓ You're using the installed app." : isIOS ? "On iPhone, use Safari → Share → Add to Home Screen." : "";
  const showBanner = () => {
    let dismissed = false; try { dismissed = localStorage.getItem("kw-install-dismissed") === "1"; } catch (e) {}
    if (dismissed || standalone || installBtn || document.querySelector(".install-bar")) return;
    const bar = document.createElement("div");
    bar.className = "install-bar";
    bar.innerHTML = '<img src="/assets/icons/icon-192.png" alt="" width="36" height="36" /><div><b>Kakani Wealth app</b><span>Install for quick, offline access</span></div><button type="button" class="btn btn-accent ib-go">Install</button><button type="button" class="ib-x" aria-label="Dismiss">×</button>';
    document.body.appendChild(bar);
    bar.querySelector(".ib-go").addEventListener("click", async () => { if (deferredPrompt) { deferredPrompt.prompt(); await deferredPrompt.userChoice; deferredPrompt = null; } bar.remove(); });
    bar.querySelector(".ib-x").addEventListener("click", () => { try { localStorage.setItem("kw-install-dismissed", "1"); } catch (e) {} bar.remove(); });
  };
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault(); deferredPrompt = e;
    if (installBtn) { installBtn.hidden = false; if (installState) installState.textContent = "Tap Install App to add Kakani Wealth to your home screen."; }
    else setTimeout(showBanner, 4000);
  });
  if (installBtn) installBtn.addEventListener("click", async () => {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    const r = await deferredPrompt.userChoice; deferredPrompt = null; installBtn.hidden = true;
    if (installState) installState.textContent = r.outcome === "accepted" ? "✓ Installed. Find Kakani Wealth on your home screen." : "You can install any time from your browser menu.";
  });
  window.addEventListener("appinstalled", () => { const b = document.querySelector(".install-bar"); if (b) b.remove(); });

  /* ---------- Open policy panels from footer links ---------- */
  const openPolicy = () => {
    const el = document.getElementById(location.hash.slice(1));
    if (el && el.tagName === "DETAILS") el.open = true;
  };
  window.addEventListener("hashchange", openPolicy);
  openPolicy();

  /* ---------- Preselect enquiry type from consultation buttons ---------- */
  const setInterest = (val) => {
    const sel = document.querySelector('#contact-form select[name="interest"]');
    if (sel && val) [...sel.options].forEach((o) => { if (o.text === val) sel.value = o.value; });
  };
  document.querySelectorAll("[data-interest]").forEach((a) =>
    a.addEventListener("click", () => {
      try { sessionStorage.setItem("kfs-interest", a.dataset.interest); } catch (e) {}
      setInterest(a.dataset.interest);
    })
  );
  try { setInterest(sessionStorage.getItem("kfs-interest")); sessionStorage.removeItem("kfs-interest"); } catch (e) {}
})();

/* Insurance home: show all product tiles */
(() => {
  const b = document.getElementById("ins-more");
  if (!b) return;
  b.addEventListener("click", () => {
    const open = b.getAttribute("aria-expanded") !== "true";
    document.querySelectorAll(".ins-tile[data-more]").forEach((t) => (t.hidden = !open));
    b.setAttribute("aria-expanded", String(open));
    b.innerHTML = open ? 'Show fewer <span aria-hidden="true">▴</span>' : 'View all products <span aria-hidden="true">▾</span>';
  });
})();

/* Home quick links tabs */
(() => {
  const tabs = document.querySelectorAll(".ql-tab");
  tabs.forEach((t) => t.addEventListener("click", () => {
    tabs.forEach((x) => { const on = x === t; x.classList.toggle("is-on", on); x.setAttribute("aria-selected", String(on));
      document.getElementById(x.getAttribute("aria-controls")).hidden = !on; });
  }));
})();

/* Lead source tracking (first touch, kept 90 days) */
(() => {
  try {
    const KEY = "kw_src", now = Date.now(), q = new URLSearchParams(location.search);
    let s = JSON.parse(localStorage.getItem(KEY) || "null");
    const fresh = q.get("utm_source") || q.get("gclid") || q.get("fbclid");
    if (!s || now - s.ts > 90 * 864e5 || fresh) {
      const ref = document.referrer && !document.referrer.includes(location.hostname) ? new URL(document.referrer).hostname : "";
      s = { src: q.get("utm_source") || (q.get("gclid") ? "google-ads" : q.get("fbclid") ? "facebook" : ref || "direct"),
            medium: q.get("utm_medium") || (ref ? "referral" : "none"), campaign: q.get("utm_campaign") || "", referrer: ref, landing: location.pathname, ts: now };
      localStorage.setItem(KEY, JSON.stringify(s));
    }
    window.kwSource = () => { const { src, medium, campaign, referrer, landing } = s; return { src, medium, campaign, referrer, landing }; };
  } catch (e) { window.kwSource = () => ({ src: "unknown" }); }
  document.addEventListener("click", (e) => {
    const a = e.target.closest && e.target.closest('a[href*="wa.me/"]');
    if (a && window.kwTrack) window.kwTrack("wa_click", (a.textContent || "").trim().slice(0, 60));
    const ev = window.kwEvent || (() => {});
    if (a) ev("whatsapp_click", { label: (a.textContent || "").trim() });
    const btn = e.target.closest && e.target.closest("a.btn, button.btn");
    if (btn && !a && btn.type !== "submit") ev("cta_click", { label: (btn.textContent || "").trim() });
    if (e.target.closest && e.target.closest('a[href^="/expert-call/"], a[href="#book"]')) ev("booking_open", {});
  }, true);
  // Form starts: first interaction with an enquiry form (no field values are sent)
  document.addEventListener("focusin", (e) => {
    const f = e.target.closest && e.target.closest(".lead-form, #contact-form");
    if (f && !f.dataset.started) { f.dataset.started = "1"; (window.kwEvent || (() => {}))("enquiry_form_start", { form: f.dataset.kind || f.id, product: f.dataset.pkey || "" }); }
  });
})();

/* Review page: show the Google button only when a verified review link is configured */
window.addEventListener("load", () => {
  const b = document.getElementById("review-google"), u = window.KW_REVIEW_URL;
  if (!b) return;
  if (u && /^https:\/\/(g\.page|search\.google\.com|www\.google\.com|maps\.app\.goo\.gl)\//.test(u)) {
    b.href = u; b.hidden = false; const p = document.getElementById("review-pending"); if (p) p.hidden = true;
  }
});

/* Appointment booking embed (Google Calendar appointment schedule) */
window.addEventListener("load", () => {
  const box = document.getElementById("booking-embed");
  const url = window.KW_BOOKING;
  if (!box || !url) { document.querySelectorAll('a[href="#book"]').forEach((x) => (x.href = "#apply")); return; }
  box.hidden = false;
  box.closest("section").hidden = false;
  box.querySelector("iframe").src = url + (url.includes("?") ? "&" : "?") + "gv=true";
  const alt = document.getElementById("booking-alt");
  if (alt) alt.classList.add("booking-alt-secondary");
});

/* ---- Credit card explorer: filters, compare selection, compare table (information only) ---- */
(function () {
  var grid = document.getElementById("cc-grid");
  var fCat = document.getElementById("cc-f-cat"), fIss = document.getElementById("cc-f-issuer"), fFee = document.getElementById("cc-f-fee");
  var count = document.getElementById("cc-count");
  var STALE = 60 * 864e5;
  document.querySelectorAll("[data-checked]").forEach(function (el) {
    var d = Date.parse(el.getAttribute("data-checked"));
    if (d && Date.now() - d > STALE && !el.querySelector(".cc-stale")) {
      var s = document.createElement("p"); s.className = "cc-stale"; s.textContent = "These details were checked more than 60 days ago. Please verify with the issuer.";
      (el.querySelector(".cc-body") || el).appendChild(s);
    }
  });
  function apply() {
    if (!grid || !fCat) return;
    var c = fCat.value, i = fIss.value, f = fFee.value, n = 0;
    grid.querySelectorAll(".cc-tile").forEach(function (t) {
      var ok = (!c || (" " + t.dataset.cats + " ").indexOf(" " + c + " ") > -1) && (!i || t.dataset.issuer === i) && (f === "" || +t.dataset.annual <= +f);
      t.hidden = !ok; if (ok) n++;
    });
    if (count) count.textContent = n + (n === 1 ? " card" : " cards");
  }
  [fCat, fIss, fFee].forEach(function (s) { if (s) s.addEventListener("change", apply); });
  if (fCat) { var q = new URLSearchParams(location.search); if (q.get("cat")) fCat.value = q.get("cat"); if (q.get("issuer")) fIss.value = q.get("issuer"); apply(); }

  var bar = document.getElementById("cc-cmpbar"), go = document.getElementById("cc-cmp-go"), nEl = document.getElementById("cc-cmp-n");
  function sel() { return Array.prototype.slice.call(document.querySelectorAll(".cc-cmp-box:checked")).map(function (b) { return b.value; }); }
  document.addEventListener("change", function (e) {
    if (!e.target.classList || !e.target.classList.contains("cc-cmp-box")) return;
    var s = sel();
    if (s.length > 3) { e.target.checked = false; s = sel(); }
    if (bar) { bar.hidden = s.length === 0; nEl.textContent = s.length + " of 3 selected"; go.href = "/credit-cards/compare/?cards=" + s.join(","); }
  });

  var dataEl = document.getElementById("cc-data"), table = document.getElementById("cmp-table");
  if (!dataEl || !table) return;
  var cards = JSON.parse(dataEl.textContent), by = {};
  cards.forEach(function (c) { by[c.slug] = c; });
  var sels = document.querySelectorAll(".cmp-sel");
  var pre = (new URLSearchParams(location.search).get("cards") || "").split(",").filter(function (s) { return by[s]; }).slice(0, 3);
  pre.forEach(function (s, k) { sels[k].value = s; });
  var inr = function (n) { return n === 0 ? "Free" : "₹" + n.toLocaleString("en-IN") + " + GST"; };
  var rows = [["Issuer", "issuerName"], ["Network", "network"], ["Joining fee", function (c) { return inr(c.joining); }], ["Annual fee", function (c) { return inr(c.annual); }],
    ["Fee waiver", "waiver"], ["Key benefit", "headline"], ["Lounge access", "lounge"], ["May suit", "best_for"],
    ["Source", function (c) { return c.source + (c.verified ? "" : " (secondary)"); }], ["Checked", "checked"]];
  function txt(v) { var d = document.createElement("div"); d.textContent = v; return d.innerHTML; }
  function render() {
    var chosen = Array.prototype.map.call(sels, function (s) { return by[s.value]; }).filter(Boolean);
    var tb = table.tBodies[0];
    if (!chosen.length) { tb.innerHTML = '<tr><td>Choose up to three cards above to compare them.</td></tr>'; return; }
    var h = "<tr><th></th>" + chosen.map(function (c) { return '<th><a href="/credit-cards/cards/' + c.slug + '/">' + txt(c.name) + "</a></th>"; }).join("") + "</tr>";
    rows.forEach(function (r) {
      h += "<tr><th>" + r[0] + "</th>" + chosen.map(function (c) { return "<td>" + txt(typeof r[1] === "function" ? r[1](c) : c[r[1]]) + "</td>"; }).join("") + "</tr>";
    });
    tb.innerHTML = h;
    history.replaceState(null, "", "?cards=" + chosen.map(function (c) { return c.slug; }).join(","));
  }
  sels.forEach(function (s) { s.addEventListener("change", render); });
  render();
})();

/* ---- Pillar guide tabs: highlight the section in view ---- */
(function () {
  var tabs = document.querySelectorAll(".pl-tab");
  if (!tabs.length || !("IntersectionObserver" in window)) return;
  var bar = document.querySelector(".pl-tabs");
  var hdr = document.querySelector(".site-header");
  function fit() { if (hdr && bar) bar.style.top = (hdr.getBoundingClientRect().height - 1) + "px"; }
  fit(); window.addEventListener("resize", fit);
  var map = {};
  tabs.forEach(function (t) { map[t.getAttribute("href").slice(1)] = t; });
  var io = new IntersectionObserver(function (es) {
    es.forEach(function (e) {
      if (!e.isIntersecting) return;
      tabs.forEach(function (t) { t.classList.remove("is-active"); });
      var t = map[e.target.id];
      if (t) { t.classList.add("is-active"); try { bar.scrollTo({ left: t.offsetLeft - 40, behavior: "smooth" }); } catch (x) {} }
    });
  }, { rootMargin: "-160px 0px -60% 0px" });
  document.querySelectorAll(".pl-sec").forEach(function (s) { io.observe(s); });
})();

/* ---- Bond explorer (live listings only from the managed bondlist collection), bond calculator ---- */
(function () {
  var tb = document.getElementById("bx-rows");
  var inr = function (n) { return "₹" + Math.round(n).toLocaleString("en-IN"); };
  var esc = function (t) { var d = document.createElement("div"); d.textContent = t == null ? "" : String(t); return d.innerHTML; };
  if (tb) {
  var RANK = { Sovereign: 0, SOV: 0, AAA: 1, "AA+": 2, AA: 3, "AA-": 4, "A+": 5, A: 6, "A-": 7 };
  var rank = function (r) { r = String(r || "").replace(/\s|\(.*\)/g, "").toUpperCase(); if (r.indexOf("SOV") === 0) return 0; return RANK[r] != null ? RANK[r] : 9; };
  var MIN = { sov: 0, AAA: 1, "AA+": 2, AA: 3, A: 6 };
  var all = [], empty = tb.innerHTML;
  function yearsTo(d) { return (new Date(d + "T00:00:00") - new Date()) / (365.25 * 864e5); }
  function render() {
    if (!all.length) { tb.innerHTML = empty; document.getElementById("bx-count").textContent = ""; return; }
    var t = document.getElementById("bx-type").value, r = document.getElementById("bx-rating").value, ten = document.getElementById("bx-tenure").value,
        fq = document.getElementById("bx-freq").value, so = document.getElementById("bx-sort").value;
    var rows = all.filter(function (b) {
      var y = yearsTo(b.maturity);
      if (y <= 0) return false;
      if (t && b.type !== t) return false;
      if (r && rank(b.rating) > MIN[r]) return false;
      if (ten) { var p = ten.split("-"); if (y < +p[0] || y > +p[1]) return false; }
      if (fq && b.freq !== fq) return false;
      return true;
    }).sort(function (a, b) { return so === "mat" ? a.maturity.localeCompare(b.maturity) : so === "rating" ? rank(a.rating) - rank(b.rating) : b.ytm - a.ytm; });
    tb.innerHTML = rows.length ? rows.map(function (b) {
      var old = (Date.now() - new Date(b.asOf)) / 864e5 > 3;
      var src = b.sourceUrl ? '<a href="' + esc(b.sourceUrl) + '" target="_blank" rel="noopener nofollow">' + esc(b.platform) + "</a>" : esc(b.platform);
      return "<tr><td><b>" + esc(b.issuer) + "</b><br><span class='small-note'>" + esc(b.type) + (b.isin ? " · " + esc(b.isin) : "") + (b.secured ? " · Secured" : "") + "</span></td>" +
        "<td>" + esc(b.rating) + " <span class='small-note'>" + esc(b.agency || "") + "</span></td><td>" + Number(b.coupon).toFixed(2) + "%</td><td><b>" + Number(b.ytm).toFixed(2) + "%</b></td>" +
        "<td>" + new Date(b.maturity + "T00:00:00").toLocaleDateString("en-IN", { month: "short", year: "numeric" }) + "</td><td>" + esc(b.freq) + "</td><td>" + (b.minInvest ? inr(b.minInvest) : "–") + "</td>" +
        "<td class='small-note'>" + src + "<br>as of " + esc(String(b.asOf).replace("T", " ")) + (old ? "<br><b>May have changed</b>" : "") + "</td>" +
        "<td><button type='button' class='btn btn-accent btn-sm bx-quote' data-bond='" + esc(b.issuer + (b.isin ? " (" + b.isin + ")" : "")) + "'>Get quote</button></td></tr>";
    }).join("") : '<tr><td colspan="9" class="bx-empty">No bonds match these filters.</td></tr>';
    document.getElementById("bx-count").textContent = rows.length + " of " + all.length + " listings shown. Indicative only; not an offer. Prices and yields change during the day.";
  }
  window.kwBondInit = function (rows) { all = rows || []; render(); };
  if (window.kwBonds) window.kwBondInit(window.kwBonds);
  ["bx-type", "bx-rating", "bx-tenure", "bx-freq", "bx-sort"].forEach(function (id) { document.getElementById(id).addEventListener("change", render); });
  document.addEventListener("click", function (e) {
    var q = e.target.closest(".bx-quote"); if (!q) return;
    var f = document.querySelector("#apply form.lead-form"); if (!f) return;
    var n = f.querySelector('input[name="note"]'); if (!n) { n = document.createElement("input"); n.type = "hidden"; n.name = "note"; f.appendChild(n); }
    n.value = "Bond quote request: " + q.dataset.bond;
    var p = f.querySelector('select[name="product"]'); if (p) { for (var i = 0; i < p.options.length; i++) if (/bond/i.test(p.options[i].text)) p.selectedIndex = i; }
    var h = f.querySelector("h3"); if (h) h.textContent = "Quote request: " + q.dataset.bond;
    document.getElementById("apply").scrollIntoView({ behavior: "smooth" });
  });

  }
  var form = document.getElementById("bcalc");
  if (!form) return;
  function calc() {
    var g = function (k) { return parseFloat(form[k].value) || 0; };
    var face = g("face"), price = g("price"), c = g("coupon") / 100, yrs = g("years"), m = parseInt(form.freq.value, 10), tax = g("tax") / 100;
    if (face <= 0 || price <= 0 || yrs <= 0) return;
    var inv = face * price / 100, flows = [], total = 0, n, per;
    if (m === 0) { var red = face * Math.pow(1 + c, yrs); flows.push([yrs, red - face, face]); }
    else { n = Math.round(yrs * m); per = face * c / m; for (var i = 1; i <= n; i++) flows.push([i / m, per, i === n ? face : 0]); }
    flows.forEach(function (f) { total += f[1]; });
    var pv = function (y) { return flows.reduce(function (s, f) { return s + (f[1] + f[2]) / Math.pow(1 + y, f[0]); }, 0) - inv; };
    var lo = -0.5, hi = 1;
    for (var k = 0; k < 200; k++) { var mid = (lo + hi) / 2; if (pv(mid) > 0) lo = mid; else hi = mid; }
    var ytm = (lo + hi) / 2;
    var pct = function (x) { return (x * 100).toFixed(2) + "%"; };
    document.getElementById("bc-ytm").textContent = pct(ytm);
    document.getElementById("bc-cy").textContent = m === 0 ? "– (cumulative)" : pct(face * c / inv);
    document.getElementById("bc-post").textContent = pct(ytm * (1 - tax));
    document.getElementById("bc-inv").textContent = inr(inv);
    document.getElementById("bc-int").textContent = inr(total);
    document.getElementById("bc-tot").textContent = inr(total + face);
    var now = new Date();
    document.getElementById("bc-rows").innerHTML = flows.slice(0, 120).map(function (f, i) {
      var d = new Date(now.getTime() + f[0] * 365.25 * 864e5);
      return "<tr><td>" + (i + 1) + "</td><td>" + d.toLocaleDateString("en-IN", { month: "short", year: "numeric" }) + "</td><td>" + inr(f[1]) + "</td><td>" + (f[2] ? inr(f[2]) : "–") + "</td></tr>";
    }).join("");
  }
  form.addEventListener("input", calc); form.addEventListener("change", calc); calc();
})();

/* ---- Loan finder, prepayment and balance-transfer calculators ---- */
(function () {
  var inr = function (n) { return "₹" + Math.round(n).toLocaleString("en-IN"); };
  var emi = function (p, r, n) { r = r / 1200; return r ? p * r * Math.pow(1 + r, n) / (Math.pow(1 + r, n) - 1) : p / n; };
  var principalFor = function (e, r, n) { r = r / 1200; return r ? e * (Math.pow(1 + r, n) - 1) / (r * Math.pow(1 + r, n)) : e * n; };
  var lf = document.getElementById("lf-form");
  if (lf) {
    var TYPES = {
      home: [["Home loan", "/loans/home-loan/", 8.75, 0.55, 30], ["Plot loan", "/loans/plot-loan/", 9.25, 0.5, 15], ["Home construction loan", "/loans/home-construction-loan/", 9, 0.55, 30]],
      business: [["Mudra loan (up to ₹20 lakh)", "/loans/mudra-loan/", 10.5, 0.5, 7], ["Business loan", "/loans/business-loan/", 14, 0.5, 5], ["Collateral-free MSME (CGTMSE)", "/loans/cgtmse-loan/", 11, 0.5, 7]],
      personal: [["Personal loan", "/loans/personal-loan/", 13, 0.5, 5]],
      car: [["Car loan", "/loans/car-loan/", 9.5, 0.5, 7], ["Used car loan", "/loans/used-car-loan/", 12.5, 0.5, 5]],
      education: [["Education loan", "/loans/education-loan/", 10, 0.5, 15]],
      urgent: [["Gold loan", "/loans/gold-loan/", 10, 0.5, 2], ["Short-term loan", "/loans/short-term-loan/", 16, 0.4, 1]],
      consolidate: [["Debt consolidation loan", "/loans/debt-consolidation-loan/", 13, 0.5, 5], ["Loan against property", "/loans/loan-against-property/", 10, 0.55, 15]],
    };
    var SEC = { gold: ["Gold loan", "/loans/gold-loan/", 10, 0.5, 2], property: ["Loan against property", "/loans/loan-against-property/", 10, 0.55, 15], fd: ["Loan against FD or mutual funds", "/fixed-deposits/loan-against-fd/", 9, 0.5, 3] };
    var out = document.getElementById("lf-out");
    var run = function () {
      var g = function (k) { return parseFloat(lf[k].value) || 0; };
      var inc = g("income"), emis = g("emis"), score = +lf.score.value, yrs = Math.max(1, g("years"));
      var list = (TYPES[lf.purpose.value] || []).slice();
      if (SEC[lf.security.value] && !list.some(function (t) { return t[0] === SEC[lf.security.value][0]; })) list.push(SEC[lf.security.value]);
      var adj = score >= 750 ? -0.5 : score >= 700 ? 0 : score >= 650 ? 1.5 : score === 0 ? 1 : 3;
      var note = score < 650 && score !== 0 ? "<p class='lf-warn'>With a score below 650, unsecured loans are hard to get. Secured options (gold, FD, property) and improving your score first usually work better. <a href='/credit-score/#score-check'>Check your credit health</a>.</p>" : "";
      out.innerHTML = list.map(function (t) {
        var rate = t[2] + (/Gold|FD|property/.test(t[0]) ? Math.min(adj, 1) : adj), n = Math.min(yrs, t[4]) * 12;
        var cap = Math.max(0, inc * t[3] - emis), amt = principalFor(cap, rate, n);
        return "<div class='lf-card'><h3><a href='" + t[1] + "'>" + t[0] + "</a></h3><dl><div><dt>You may get up to</dt><dd>" + (cap > 0 ? inr(Math.floor(amt / 10000) * 10000) : "Reduce existing EMIs first") + "</dd></div>" +
          "<div><dt>EMI at that amount</dt><dd>" + (cap > 0 ? inr(cap) + " / month" : "–") + "</dd></div><div><dt>Assumed rate, tenure</dt><dd>" + rate.toFixed(2) + "% · " + n / 12 + " yrs</dd></div></dl>" +
          "<a class='text-link' href='" + t[1] + "#apply'>Guide, documents and enquiry →</a></div>";
      }).join("") + note;
    };
    lf.addEventListener("input", run); lf.addEventListener("change", run); run();
  }
  var pc = document.getElementById("prepay-calc");
  if (pc) {
    var runP = function () {
      var p = +pc.p.value, r = +pc.r.value, y = +pc.y.value, x = Math.min(+pc.x.value, p - 1), n = y * 12, e = emi(p, r, n);
      var rem = p - x, mr = r / 1200, n2 = mr ? Math.ceil(-Math.log(1 - rem * mr / e) / Math.log(1 + mr)) : Math.ceil(rem / e);
      var saved = e * n - (e * n2 + x), e2 = emi(rem, r, n), saved2 = e * n - (e2 * n + x);
      document.getElementById("prepay-out").innerHTML = "<p>Keep the same EMI (" + inr(e) + "): loan ends <b>" + Math.floor((n - n2) / 12) + " yrs " + ((n - n2) % 12) + " months earlier</b>, saving <b>" + inr(saved) + "</b> in interest.</p>" +
        "<p>Or keep the same tenure: EMI falls to <b>" + inr(e2) + "</b>, saving " + inr(saved2) + ".</p><p class='small-note'>No prepayment charges on floating-rate loans to individuals (RBI, from 1 Jan 2026).</p>";
    };
    pc.addEventListener("input", runP); runP();
  }
  var bt = document.getElementById("bt-calc");
  if (bt) {
    var runB = function () {
      var p = +bt.p.value, n = +bt.y.value * 12, e1 = emi(p, +bt.r1.value, n), e2 = emi(p, +bt.r2.value, n), save = (e1 - e2) * n - +bt.c.value;
      document.getElementById("bt-out").innerHTML = "<p>EMI falls from " + inr(e1) + " to <b>" + inr(e2) + "</b>.</p><p>Net saving after costs: <b>" + (save > 0 ? inr(save) : "none") + "</b>" +
        (save > 0 ? " (break-even in about " + Math.ceil(+bt.c.value / Math.max(1, e1 - e2)) + " months)" : "") + ".</p><p class='small-note'>Ask your current lender to match the rate first; many do.</p>";
    };
    bt.addEventListener("input", runB); runB();
  }
})();

/* ---- Credit health check (estimate, not a bureau score) ---- */
(function () {
  var f = document.getElementById("sc-form"); if (!f) return;
  var out = document.getElementById("sc-out");
  var TIPS = {
    late: ["", "Set auto-debit for every EMI and the full card bill so no payment is ever late again.", "Clear overdue amounts first; late payments weigh most and fade over 2–3 years of clean history.", "Ask the lender for a 'closed' (not 'settled') status by paying the remaining dues, and get a no-dues letter."],
    util: ["", "Bring card balances under 30% of the limit before your statement date.", "Pay balances down below 30%, or ask for a limit increase without spending more.", ""],
    age: ["", "Keep your oldest card open, even if you use it rarely.", "Time will help; avoid closing your first card.", "Start with a secured card against an FD to build a history in 6–12 months."],
    enq: ["", "Space out new applications by at least 3–6 months.", "Stop applying for 6 months; each lender application is a hard enquiry.", ""],
    mix: ["", "A mix of secured and unsecured credit helps; don't take loans only for this.", "Close small app loans and consolidate; many personal loans look risky to lenders.", ""],
    chk: ["", "Download your free report from each bureau once a year and dispute any error.", "", ""],
  };
  var run = function () {
    var v = function (k) { var x = f.querySelector('input[name="' + k + '"]:checked'); return x ? +x.value : 0; };
    var late = v("late"), util = v("util"), age = v("age"), enq = v("enq"), mix = v("mix"), chk = v("chk");
    if (age === 3 && util === 9) {
      out.innerHTML = "<div class='sc-band b-new'><span>Estimated</span><b>No score yet (NH / NA)</b></div><ol class='sc-plan'><li>" + TIPS.age[3] + "</li><li>Use under 30% of the limit and pay in full every month.</li><li>Check your report after 6 months.</li></ol>";
      return;
    }
    var s = 820 - [0, 45, 110, 200][late] - [0, 30, 70, 10][util === 9 ? 3 : util] - [0, 15, 35, 60][age] - [0, 20, 45][enq] - [0, 10, 35][mix];
    s = Math.max(300, Math.min(880, s));
    var band = s >= 750 ? ["Excellent", "b-ex", "Best rates and fast approvals are likely."] : s >= 700 ? ["Good", "b-good", "Most loans and cards should be available."] : s >= 650 ? ["Fair", "b-fair", "Expect higher rates or smaller limits."] : ["Needs work", "b-poor", "Focus on the steps below before applying."];
    var lo = Math.floor((s - 25) / 10) * 10, hi = lo + 50;
    var plan = [TIPS.late[late], TIPS.util[util === 9 ? 3 : util], TIPS.age[age], TIPS.enq[enq], TIPS.mix[mix], TIPS.chk[chk]].filter(Boolean);
    out.innerHTML = "<div class='sc-band " + band[1] + "'><span>Estimated band</span><b>" + band[0] + " · about " + lo + "–" + hi + "</b><em>" + band[2] + "</em></div>" +
      "<h3>Your action plan</h3><ol class='sc-plan'>" + (plan.length ? plan.map(function (p) { return "<li>" + p + "</li>"; }).join("") : "<li>Keep doing what you're doing: pay in full and on time.</li>") + "</ol>" +
      "<p class='small-note'>An estimate from your answers, not a bureau score. Lenders report to bureaus every 15 days, so improvements show within weeks.</p>";
  };
  f.addEventListener("change", run); run();
})();

/* ---- Comparison tables: checkbox filters, checkbox sort, header sort, side-by-side compare ---- */
(function () {
  document.querySelectorAll(".cmp-wrap").forEach(function (w) {
    var tb = w.querySelector("tbody"), rows = Array.prototype.slice.call(tb.rows), sortKey = null, dir = 1;
    var count = w.querySelector(".cmp-count"), bar = w.querySelector(".cmp-bar"), side = w.querySelector(".cmp-side");
    var val = function (r, k) { var v = r.getAttribute("data-" + k); return v === "" || v == null ? null : isNaN(+v) ? v : +v; };
    function apply() {
      var groups = {};
      w.querySelectorAll(".cmp-f:checked").forEach(function (c) { (groups[c.dataset.g] = groups[c.dataset.g] || []).push(c.value); });
      var shown = 0;
      rows.forEach(function (r) {
        var cats = (r.dataset.cats || "").split("|");
        var ok = Object.keys(groups).every(function (g) { return groups[g].some(function (v) { return cats.indexOf(v) > -1; }); });
        r.hidden = !ok; if (ok) shown++;
      });
      var sorted = rows.slice();
      if (sortKey) sorted.sort(function (a, b) { var x = val(a, sortKey), y = val(b, sortKey); if (x === null) return 1; if (y === null) return -1; return (x > y ? 1 : x < y ? -1 : 0) * dir; });
      sorted.forEach(function (r) { tb.appendChild(r); });
      w.querySelectorAll(".cmp-th").forEach(function (b) { b.classList.toggle("is-sorted", b.dataset.k === sortKey); b.querySelector("span").textContent = b.dataset.k === sortKey ? (dir > 0 ? "▲" : "▼") : "↕"; });
      count.textContent = shown + " of " + rows.length + " shown";
    }
    w.addEventListener("change", function (e) {
      var t = e.target;
      if (t.classList.contains("cmp-s")) {
        w.querySelectorAll(".cmp-s").forEach(function (o) { if (o !== t) o.checked = false; });
        sortKey = t.checked ? t.value : null; dir = t.dataset.dir === "desc" ? -1 : 1;
      }
      if (t.classList.contains("cmp-pick")) {
        var picked = w.querySelectorAll(".cmp-pick:checked");
        if (picked.length > 4) { t.checked = false; picked = w.querySelectorAll(".cmp-pick:checked"); }
        bar.hidden = picked.length < 2; w.querySelector(".cmp-bar-n").textContent = picked.length + " selected (up to 4)";
        if (picked.length < 2) side.hidden = true;
        return;
      }
      apply();
    });
    w.addEventListener("click", function (e) {
      var th = e.target.closest(".cmp-th");
      if (th) { if (sortKey === th.dataset.k) dir = -dir; else { sortKey = th.dataset.k; dir = th.dataset.num === "1" ? 1 : 1; } w.querySelectorAll(".cmp-s").forEach(function (o) { o.checked = false; }); apply(); }
      if (e.target.closest(".cmp-go")) {
        var heads = Array.prototype.slice.call(w.querySelectorAll("thead th")).map(function (h) { return h.textContent.replace(/[↕▲▼]/g, "").trim(); });
        var pick = rows.filter(function (r) { return r.querySelector(".cmp-pick").checked; });
        var html = "<table class='mk-table cmp-side-t'><tbody>";
        for (var i = 1; i < heads.length; i++) html += "<tr><th>" + heads[i] + "</th>" + pick.map(function (r) { return "<td>" + r.cells[i].innerHTML + "</td>"; }).join("") + "</tr>";
        side.innerHTML = "<div class='cmp-side-h'><h3>Side by side</h3><button type='button' class='link-btn cmp-close'>Close</button></div><div class='table-wrap'>" + html + "</tbody></table></div>";
        side.hidden = false; side.scrollIntoView({ behavior: "smooth", block: "nearest" });
      }
      if (e.target.closest(".cmp-close")) side.hidden = true;
      if (e.target.closest(".cmp-clear")) { w.querySelectorAll(".cmp-pick").forEach(function (c) { c.checked = false; }); bar.hidden = true; side.hidden = true; }
    });
    apply();
  });
})();

/* ---- Health members journey (enquiry), plan tabs, Add to compare tray and modal, app install ---- */
(function () {
  var mj = document.getElementById("mj");
  if (mj) {
    var steps = mj.querySelectorAll(".mj-step"), at = 0;
    var show = function (i) { at = i; steps.forEach(function (s, k) { s.hidden = k !== i; }); };
    var mems = function () { return Array.prototype.slice.call(document.querySelectorAll('input[name="mem"]:checked')).map(function (c) { return c.value; }); };
    mj.addEventListener("click", function (e) {
      if (e.target.closest(".mj-back")) { show(at - 1); return; }
      if (!e.target.closest(".mj-next")) return;
      if (at === 0) {
        var m = mems(); if (!m.length) { alertBox("Select at least one member."); return; }
        var box = mj.querySelector(".mj-ages"), old = {};
        box.querySelectorAll("input").forEach(function (i) { old[i.dataset.m] = i.value; });
        box.innerHTML = m.map(function (x) { return '<label>' + x + ' age<input type="number" form="mj-x" min="0" max="99" data-m="' + x + '" value="' + (old[x] || "") + '" required></label>'; }).join("");
        show(1);
      } else if (at === 1) {
        var ages = mj.querySelectorAll(".mj-ages input"), bad = false;
        ages.forEach(function (i) { if (i.value === "" || +i.value < 0 || +i.value > 99) bad = true; });
        if (bad) { alertBox("Enter an age for each member."); return; }
        if (!mj.city.value.trim()) { alertBox("Enter your city."); return; }
        var g = (document.querySelector('input[name="gender"]:checked') || {}).value || "";
        mj.members.value = Array.prototype.map.call(ages, function (i) { return i.dataset.m + " " + i.value; }).join(", ").slice(0, 200);
        mj.note.value = ("Health plan comparison. Proposer: " + g + ". Plans of interest: " + (mj.dataset.plans || "any")).slice(0, 500);
        show(2);
      }
    });
    function alertBox(t) { var o = mj.querySelector(".cf-out"); if (!o) { o = document.createElement("div"); o.className = "cf-out"; mj.appendChild(o); } o.innerHTML = '<p class="cf-err">' + t + "</p>"; }
    mj.addEventListener("submit", function (e) { e.preventDefault(); if (window.kwSubmitLead) window.kwSubmitLead(mj, { form: "health-quote" }); });
    document.addEventListener("click", function (e) {
      var q = e.target.closest(".hp-quote"); if (!q) return;
      mj.dataset.plans = q.dataset.planName; show(0);
      mj.scrollIntoView({ behavior: "smooth" });
    });
  }

  var list = document.querySelector(".hp-list");
  if (list) {
    var tab = "I", sector = "Private";
    var cards = Array.prototype.slice.call(list.querySelectorAll(".hp-card"));
    var filt = function () {
      var n = 0;
      cards.forEach(function (c) { var ok = c.dataset.types.indexOf(tab) > -1 && c.dataset.sector === sector; c.hidden = !ok; if (ok) n++; });
      list.querySelector(".hp-empty").hidden = n > 0;
    };
    document.querySelectorAll(".hp-tab").forEach(function (b) { b.addEventListener("click", function () { document.querySelectorAll(".hp-tab").forEach(function (x) { x.classList.toggle("is-on", x === b); }); tab = b.dataset.t; filt(); }); });
    document.querySelectorAll('input[name="hp-sector"]').forEach(function (r) { r.addEventListener("change", function () { sector = r.value; filt(); }); });
    filt();
    var tray = document.querySelector(".hp-tray"), modal = document.querySelector(".hp-modal");
    var picked = function () { return cards.filter(function (c) { return c.querySelector(".hp-cmp-box").checked; }).map(function (c) { return JSON.parse(c.dataset.plan); }); };
    var esc = function (t) { var d = document.createElement("div"); d.textContent = t == null ? "" : String(t); return d.innerHTML; };
    var drawTray = function () {
      var p = picked(); tray.hidden = p.length === 0;
      tray.querySelector(".hp-tray-items").innerHTML = p.map(function (x) { return '<span class="hp-chip">' + esc(x.ins + " " + x.plan) + ' <button type="button" data-rm="' + x.id + '" aria-label="Remove">✕</button></span>'; }).join("") + (p.length < 3 ? '<span class="hp-chip hp-chip-empty">Add ' + (3 - p.length) + ' more</span>' : "");
      tray.querySelector(".hp-tray-go").disabled = p.length < 2;
    };
    list.addEventListener("change", function (e) {
      if (!e.target.classList.contains("hp-cmp-box")) return;
      if (picked().length > 3) { e.target.checked = false; }
      e.target.closest(".hp-card").classList.toggle("is-picked", e.target.checked);
      drawTray();
    });
    tray.addEventListener("click", function (e) {
      var rm = e.target.closest("[data-rm]");
      if (rm) { var b = list.querySelector('.hp-cmp-box[value="' + rm.dataset.rm + '"]'); b.checked = false; b.closest(".hp-card").classList.remove("is-picked"); drawTray(); }
      if (e.target.closest(".hp-tray-clear")) { list.querySelectorAll(".hp-cmp-box").forEach(function (b) { b.checked = false; b.closest(".hp-card").classList.remove("is-picked"); }); drawTray(); }
      if (e.target.closest(".hp-tray-go")) {
        var p = picked(), max = Math.max.apply(null, p.map(function (x) { return x.feats.length; }));
        var rows = '<tr><th>Plan</th>' + p.map(function (x) { return "<th>" + esc(x.ins) + "<br><b>" + esc(x.plan) + "</b></th>"; }).join("") + "</tr>";
        rows += "<tr><th>Insurer claims paid FY2024-25</th>" + p.map(function (x) { return "<td><b>" + (x.csr ? x.csr.toFixed(2) + "%" : "–") + "</b></td>"; }).join("") + "</tr>";
        for (var i = 0; i < max; i++) rows += "<tr><th>" + (i === 0 ? "Key features" : "") + "</th>" + p.map(function (x) { return "<td>" + esc(x.feats[i] || "") + "</td>"; }).join("") + "</tr>";
        rows += "<tr><th>Premium</th>" + p.map(function (x) { return '<td><button type="button" class="btn btn-cta btn-sm hp-quote" data-plan-name="' + esc(x.ins + " " + x.plan) + '">Check premium ›</button></td>'; }).join("") + "</tr>";
        rows += "<tr><th>Source</th>" + p.map(function (x) { return '<td class="small-note">' + esc(x.src) + "</td>"; }).join("") + "</tr>";
        modal.querySelector(".hp-modal-body").innerHTML = '<div class="table-wrap"><table class="mk-table hp-cmp-t">' + rows + "</table></div>";
        modal.hidden = false; document.body.classList.add("hp-noscroll");
      }
    });
    modal.addEventListener("click", function (e) { if (e.target === modal || e.target.closest(".hp-modal-x") || e.target.closest(".hp-quote")) { modal.hidden = true; document.body.classList.remove("hp-noscroll"); } });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape" && !modal.hidden) { modal.hidden = true; document.body.classList.remove("hp-noscroll"); } });
  }

  var deferred = null;
  window.addEventListener("beforeinstallprompt", function (e) { e.preventDefault(); deferred = e; });
  document.addEventListener("click", function (e) {
    var b = e.target.closest("[data-install]"); if (!b) return;
    if (deferred) { deferred.prompt(); deferred = null; return; }
    var n = b.closest(".appx") && b.closest(".appx").querySelector(".appx-note"); if (n) n.hidden = false;
  });
})();

/* two-level mega menu: hovering or focusing a group shows its columns */
document.querySelectorAll(".dd-menu.mega2").forEach((m) => {
  const show = (i) => { m.querySelectorAll("[data-p]").forEach((el) => el.classList.toggle("is-on", el.dataset.p === i)); };
  m.querySelectorAll(".m2-tab").forEach((t) => { t.addEventListener("mouseenter", () => show(t.dataset.p)); t.addEventListener("focus", () => show(t.dataset.p)); });
});

/* ---- Credit card list (Paisabazaar style): checkbox filters, sort, read more, compare tray ---- */
(function () {
  var list = document.getElementById("cc-grid");
  if (!list || !document.querySelector(".ccf-side")) return;
  var count = document.getElementById("cc-count"), empty = document.querySelector(".cc-empty"), sortSel = document.getElementById("cc-sort");
  var rows = Array.prototype.slice.call(list.querySelectorAll(".cc-row"));
  rows.forEach(function (r, i) { r.dataset.i = i; });
  function vals(g) { return Array.prototype.slice.call(document.querySelectorAll(".ccf[data-g='" + g + "']:checked")).map(function (x) { return x.value; }); }
  function apply() {
    var iss = vals("issuer"), cats = vals("cat"), fees = vals("fee"), n = 0;
    rows.forEach(function (r) {
      var a = +r.dataset.annual, rc = " " + r.dataset.cats + " ";
      var ok = (!iss.length || iss.indexOf(r.dataset.issuer) > -1) &&
        (!cats.length || cats.some(function (c) { return rc.indexOf(" " + c + " ") > -1; })) &&
        (!fees.length || fees.some(function (f) { var p = f.split("-"); return a >= +p[0] && a <= +p[1]; }));
      r.hidden = !ok; if (ok) n++;
    });
    count.textContent = n + (n === 1 ? " card" : " cards");
    if (empty) empty.hidden = n > 0;
    var k = sortSel.value;
    rows.slice().sort(function (x, y) { return k ? (+x.dataset[k] - +y.dataset[k]) || (x.dataset.i - y.dataset.i) : x.dataset.i - y.dataset.i; }).forEach(function (r) { list.appendChild(r); });
  }
  document.addEventListener("change", function (e) {
    if (!e.target.classList.contains("ccf")) return;
    if (e.target.dataset.g === "cat" && vals("cat").length > 3) { e.target.checked = false; count.textContent = "You can pick up to 3 categories"; return; }
    apply();
  });
  sortSel.addEventListener("change", apply);
  document.querySelectorAll(".ccf-clear").forEach(function (b) { b.addEventListener("click", function () { document.querySelectorAll(".ccf:checked").forEach(function (x) { x.checked = false; }); apply(); }); });
  var q = new URLSearchParams(location.search);
  ["issuer", "cat"].forEach(function (g) { var v = q.get(g); if (v) { var el = document.querySelector(".ccf[data-g='" + g + "'][value='" + v + "']"); if (el) el.checked = true; } });
  apply();
  list.addEventListener("click", function (e) {
    var b = e.target.closest(".ccr-more"); if (!b) return;
    var d = b.closest(".cc-row").querySelector(".ccr-detail"), open = d.hidden;
    d.hidden = !open; b.setAttribute("aria-expanded", open); b.firstChild.textContent = open ? "Show less " : "Read more ";
  });
  var un = document.querySelector(".ccf-uncmp");
  if (un) un.addEventListener("click", function () { document.querySelectorAll(".cc-cmp-box:checked").forEach(function (x) { x.checked = false; x.dispatchEvent(new Event("change", { bubbles: true })); }); });
})();
document.querySelectorAll(".ccf-toggle").forEach(function (b) {
  b.addEventListener("click", function () { var s = b.closest(".ccf-side"), o = s.classList.toggle("is-open"); b.setAttribute("aria-expanded", o); b.textContent = o ? "Hide filters" : "Show filters"; });
});
