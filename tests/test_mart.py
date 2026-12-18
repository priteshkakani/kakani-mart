"""End-to-end checks for kakanimart.com using the fake Firestore from the kakani-advisory test harness.
Run: python3 tests/test_mart.py  (needs ../kakani-advisory next to this repo)"""
import asyncio, glob, json, os, re
HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ADV = os.path.join(os.path.dirname(HERE), "kakani-advisory", "tests", "e2e", "test_e2e.py")
__file__ = ADV
src = open(ADV).read(); exec(src[:src.index("async def main")])
P, F = [], []
def ok(c, m): (P if c else F).append(m); print(("PASS " if c else "FAIL ") + m)


def static_checks():
    pages = [f for f in glob.glob(os.path.join(HERE, "**/*.html"), recursive=True) if not os.path.basename(f).startswith("google")]
    broken, titles, descs, longt = set(), {}, 0, []
    for f in pages:
        h = open(f).read()
        for u in re.findall(r'href="(/[^"#?]*)', h):
            t = os.path.join(HERE, u.strip("/"))
            if not (os.path.isfile(t) or os.path.isfile(os.path.join(t, "index.html")) or u == "/"):
                broken.add(u)
        if "404.html" in f:
            continue
        m = re.search(r"<title>(.*?)</title>", h); t = m.group(1) if m else ""
        titles.setdefault(t, []).append(f)
        if len(t) > 70: longt.append(t)
        d = re.search(r'name="description" content="([^"]*)"', h)
        if d and 50 <= len(d.group(1)) <= 160: descs += 1
        if "noindex" not in h:
            ok_ld = '"@type": "BreadcrumbList"' in h or f.endswith(os.path.join(HERE, "index.html"))
            if not ok_ld: broken.add("no-breadcrumb:" + f)
    ok(not broken, f"all internal links resolve and indexable pages have breadcrumbs {sorted(broken)[:5]}")
    dup = [t for t, fs in titles.items() if len(fs) > 1]
    ok(not dup, f"page titles are unique {dup[:3]}")
    ok(not longt, f"titles ≤ 70 characters {longt[:3]}")
    ok(descs == len(pages) - 1, f"every page has a 50–160 char description ({descs}/{len(pages) - 1})")
    sm = open(os.path.join(HERE, "sitemap.xml")).read()
    ok("<loc>https://kakanimart.com/</loc>" in sm and "/p/" not in sm and "/power-tools/drills/" in sm, "sitemap lists home and categories, not sample product pages")
    ok("Sitemap: https://kakanimart.com/sitemap.xml" in open(os.path.join(HERE, "robots.txt")).read(), "robots.txt points to sitemap")
    ok(open(os.path.join(HERE, "CNAME")).read().strip() == "kakanimart.com", "CNAME is kakanimart.com")
    prods = json.load(open(os.path.join(HERE, "assets/products.json")))
    pp = glob.glob(os.path.join(HERE, "p/*/index.html"))
    ok(len(prods) == len(pp) >= 250, f"{len(prods)} sample products, each with a page")
    ok(all("noindex" in open(f).read() and "SAMPLE LISTING" in open(f).read() for f in pp), "every product page is noindex and labelled SAMPLE")
    allh = "".join(open(f).read() for f in pages).lower()
    ok("moglix" not in allh, "no Moglix name or copy on the site")
    ok(not re.search(r"(aggregaterating|ratingvalue|reviewcount|\"offers\")", allh), "no ratings, reviews or offer schema on sample data")


async def main():
    import functools, http.server, threading
    h = functools.partial(http.server.SimpleHTTPRequestHandler, directory=HERE)
    http.server.SimpleHTTPRequestHandler.log_message = lambda *a: None
    srv = http.server.ThreadingHTTPServer(("127.0.0.1", 8799), h); threading.Thread(target=srv.serve_forever, daemon=True).start()
    base = "http://127.0.0.1:8799"
    static_checks()
    from playwright.async_api import async_playwright
    errs = []
    async with async_playwright() as p:
        b = await p.chromium.launch()
        ctx = await ctx_for(b); pg = await ctx.new_page(); pg.on("pageerror", lambda e: errs.append(str(e)))
        await pg.set_viewport_size({"width": 1440, "height": 900})
        await pg.goto(base + "/"); await pg.wait_for_timeout(1000)
        ok("KakaniMart" in await pg.title() and await pg.locator(".km-strip .km-cs").count() == 16, "home loads with 16-category icon strip")
        ok(await pg.locator(".km-become[href='/sell/']").is_visible() and "Supplier" in await pg.inner_text(".km-become"), "Become a KakaniMart Supplier at top left")
        ok(await pg.locator(".km-logo svg").count() == 1, "SVG logo in header")
        await pg.click(".km-dotsbtn"); ok(await pg.locator(".km-more").is_visible() and await pg.locator(".km-more a").count() == 8, "⋮ menu opens with 8 links")
        await pg.keyboard.press("Escape"); ok(await pg.locator(".km-more").is_hidden(), "Escape closes ⋮ menu")
        await pg.hover(".km-loginbtn"); ok(await pg.locator(".km-ldd").is_visible() and await pg.locator(".km-ldd > a").count() == 7, "Login Now dropdown with 7 account links")
        ok(await pg.locator(".km-stab").count() == 5 and await pg.locator(".km-slide3").count() == 5, "hero carousel with 5 slides and tab strip")
        await pg.click(".km-stab >> nth=2"); await pg.wait_for_timeout(700)
        ok("-200%" in await pg.evaluate("document.querySelector('#km-slides3').style.transform"), "hero tab switches slide")
        ok(await pg.locator(".km-promo").count() == 4 and await pg.locator(".km-c3").count() == 3, "promo tiles and 3 feature cards")
        ok(await pg.locator(".km-city").count() >= 15 and await pg.locator(".km-ctile").count() >= 6, "cities section with chips and starting-price tiles")
        ok(await pg.locator(".km-csec").count() == 6 and await pg.locator(".km-pg").count() == 16, "6 category sections and grouped Popular searches")
        ok("rating" not in (await pg.content()).lower() and "review" not in (await pg.inner_text("main")).lower(), "no ratings or reviews")
        await pg.click(".km-loc"); ok(await pg.locator("#km-pinbox").is_visible(), "pincode pop-up opens")
        await pg.fill("#km-pin-in", "012345"); await pg.click(".km-pinrow button"); await pg.wait_for_timeout(200)
        ok("valid" in await pg.inner_text("[data-pin-msg]"), "invalid pincode is rejected")
        await pg.fill("#km-pin-in", "414003"); await pg.click(".km-pinrow button"); await pg.wait_for_timeout(1300)
        ok(await pg.locator("#km-pinbox").is_hidden() and "414003" in await pg.inner_text("[data-pin-status]"), "pincode saved and shown in header")
        ok(await pg.locator(".km-chips .km-chip").count() >= 40, "home shows Popular searches")
        ok(await pg.locator(".km-trust .km-tr").count() == 5 and await pg.locator(".km-fcols > div").count() == 5, "footer has 5 trust items and 5 link columns")
        an = open(os.path.join(HERE, "assets/analytics.js")).read()
        ok("G-XCSMR78DFD" in an and "GTM-54W87S3C" in an and "zuw443p37s" in an, "own GA4, GTM and Clarity IDs")
        ok(os.path.isfile(os.path.join(HERE, "google2b800e67a8d24e23.html")), "Search Console verification file present")
        await pg.hover(".km-allbtn"); await pg.hover(".km-menu > li:nth-child(4) > a")
        ok(await pg.locator(".km-menu > li:nth-child(4) .km-fly").is_visible(), "All Categories mega menu opens sub-categories")
        await pg.fill(".km-search input", "safety"); await pg.wait_for_timeout(700)
        ok(await pg.locator(".km-sugg a").count() >= 3, "search suggestions appear while typing")
        await pg.press(".km-search input", "Enter"); await pg.wait_for_timeout(1000)
        ok("/search/" in pg.url and await pg.locator("[data-search-grid] .km-card").count() >= 3, "search page shows results")
        await pg.goto(base + "/s/safety-shoes/"); await pg.wait_for_timeout(400)
        ok(await pg.locator(".km-card").count() >= 3 and "noindex" not in await pg.content(), "popular search page lists products and is indexable")
        await pg.goto(base + "/industry/construction/"); ok(await pg.locator(".km-card").count() > 10, "industry store page lists products")
        await pg.goto(base + "/help/payment-options/"); ok("No payment is taken" in await pg.inner_text("main"), "help pages exist")
        await pg.goto(base + "/power-tools/"); await pg.wait_for_timeout(500)
        total = await pg.locator(".km-card").count()
        await pg.check("[data-f=sub][value=grinders]"); await pg.wait_for_timeout(200)
        vis = await pg.locator(".km-card:visible").count(); names = await pg.locator(".km-card:visible .km-cn").all_inner_texts()
        ok(0 < vis < total and all("Grinder" in n for n in names), f"category filter shows only grinders ({vis}/{total})")
        await pg.check("[data-f=pr][value='0-1000']"); await pg.wait_for_timeout(200)
        ok(await pg.locator(".km-card:visible").count() == 0 and await pg.locator(".km-empty").is_visible(), "price filter with no match shows empty message")
        await pg.click("[data-f-clear]"); await pg.select_option("[data-sort]", "lo"); await pg.wait_for_timeout(200)
        pr = await pg.evaluate("[...document.querySelectorAll('.km-card')].filter(c=>!c.hidden).map(c=>+c.dataset.price)")
        ok(len(pr) == total and pr == sorted(pr), "clear filters + sort by price low to high")
        await pg.locator(".km-card [data-wish]").first.click(); await pg.wait_for_timeout(200)
        ok(await pg.locator(".km-card [data-wish]").first.inner_text() == "♥", "wishlist heart toggles")
        await pg.locator(".km-card [data-add]").first.click(); await pg.wait_for_timeout(200)
        ok(await pg.inner_text(".km-cc") == "1" and await pg.locator(".km-toast").is_visible(), "add to quote cart updates the cart badge")
        await pg.locator(".km-card .km-cn").nth(1).click(); await pg.wait_for_timeout(500)
        ok("/p/" in pg.url and await pg.locator(".km-spec").count() == 1 and "SAMPLE" in await pg.inner_text(".km-gal"), "product page with specs and SAMPLE label")
        await pg.fill("[data-qty]", "3"); await pg.click(".km-buy [data-add]"); await pg.wait_for_timeout(200)
        ok(await pg.inner_text(".km-cc") == "4", "product page adds chosen quantity")
        ok(await pg.inner_text(".km-dcheck [data-pin-label]") == "414003", "product page shows delivery pincode")
        await pg.goto(base + "/"); await pg.wait_for_timeout(1200)
        ok(await pg.locator("[data-journey]").is_visible() and await pg.locator(".km-jt").count() >= 1, "home shows Continue your journey after viewing a product")
        await pg.goto(base + "/account/"); await pg.wait_for_timeout(1200)
        ok(await pg.locator("[data-wish-grid] .km-card").count() == 1 and await pg.locator("[data-recent-grid] .km-card").count() >= 1, "account page shows wishlist and recently viewed")
        await pg.goto(base + "/cart/"); await pg.wait_for_timeout(1000)
        ok(await pg.locator(".km-ci").count() == 2 and await pg.inner_text("[data-ct-n]") == "4", "cart shows 2 lines, 4 items")
        await pg.fill(".km-ci input >> nth=0", "5"); await pg.dispatch_event(".km-ci input >> nth=0", "change"); await pg.wait_for_timeout(600)
        ok(await pg.inner_text("[data-ct-n]") == "8", "changing quantity updates totals")
        note = await pg.input_value("[data-cart-note]")
        ok(note.startswith("Quote cart: KM") and "x5" in note, "cart contents go into the quote request")
        f = pg.locator("#mart-rfq-form")
        await f.locator("[name=name]").fill("Mart Test"); await f.locator("[name=phone]").fill("9876533333"); await f.locator("[name=city]").fill("Pune")
        await f.locator("[name=consent]").check(); await f.locator("button[type=submit]").click(); await pg.wait_for_timeout(1800)
        lead = await pg.evaluate("Object.values(window.__store).find(v=>v && v.form==='mart-rfq') || null")
        ok(bool(lead) and lead.get("city") == "Pune" and "Quote cart" in lead.get("note", ""), "quote request saves a lead with the cart items")
        await pg.locator(".km-ci button").first.click(); await pg.wait_for_timeout(500)
        ok(await pg.locator(".km-ci").count() == 1, "remove from cart works")
        await pg.evaluate("localStorage.clear()")
        await pg.goto(base + "/bulk-order/"); await pg.wait_for_timeout(500)
        f = pg.locator("#mart-bulk-form")
        await f.locator("[name=name]").fill("Bulk Buyer"); await f.locator("[name=phone]").fill("9876544444"); await f.locator("[name=city]").fill("Delhi")
        await f.locator("[name=note]").fill("Safety helmet – 50 pcs"); await f.locator("[name=consent]").check(); await f.locator("button[type=submit]").click(); await pg.wait_for_timeout(1800)
        ok(await pg.evaluate("Object.values(window.__store).some(v=>v && v.form==='mart-bulk' && v.note.includes('helmet'))"), "bulk order form saves a lead")
        await pg.evaluate("localStorage.clear()")
        await pg.goto(base + "/sell/"); await pg.wait_for_timeout(500)
        f = pg.locator("#mart-seller-form")
        await f.locator("[name=name]").fill("Supplier One"); await f.locator("[name=phone]").fill("9876555555"); await f.locator("[name=interest]").fill("ABC Tools")
        await f.locator("[name=city]").fill("Rajkot"); await f.locator("[name=consent]").check(); await f.locator("button[type=submit]").click(); await pg.wait_for_timeout(1800)
        ok(await pg.evaluate("Object.values(window.__store).some(v=>v && v.form==='mart-seller' && v.interest==='ABC Tools')"), "sell-with-us form saves a supplier lead")
        for w in (360, 768, 1280):
            c2 = await ctx_for(b, width=w); m = await c2.new_page(); await m.set_viewport_size({"width": w, "height": 800})
            bad = []
            for u in ("/", "/power-tools/", "/cart/", "/bulk-order/", "/popular-searches/"):
                await m.goto(base + u); await m.wait_for_timeout(300)
                if await m.evaluate("document.documentElement.scrollWidth > innerWidth + 1"): bad.append(u)
            ok(not bad, f"no horizontal overflow at {w}px {bad}")
            ok(await m.locator(".km-cart-l").is_visible(), f"cart icon visible at {w}px")
            await c2.close()
        ok(not errs, f"no JavaScript errors {errs[:2]}")
        await b.close()
    print(f"\n{len(P)} passed, {len(F)} failed")

asyncio.run(main())
