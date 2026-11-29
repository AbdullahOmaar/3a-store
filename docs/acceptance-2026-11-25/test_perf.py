# -*- coding: utf-8 -*-
"""قياس أداء شبكة ضعيفة — الرئيسية/منتج/دفع على 375px تحت تقييد CDP (3G منتظم + 3G بطيء)."""
import json
import os
import sys

sys.path.insert(0, os.path.expanduser("~/.local/lib/python3.12/site-packages"))
from playwright.sync_api import sync_playwright

BASE = os.environ.get("STORE_BASE", "http://[::1]:4179")
OUT = os.path.expanduser("~/workspace/3a-store/docs/acceptance-2026-11-25")
results = []

PROFILES = {
    "3G منتظم (1.6Mbps/150ms)": {"offline": False, "downloadThroughput": 1.6 * 1024 * 1024 / 8,
                                 "uploadThroughput": 750 * 1024 / 8, "latency": 150},
    "3G بطيء (400Kbps/400ms)": {"offline": False, "downloadThroughput": 400 * 1024 / 8,
                                "uploadThroughput": 400 * 1024 / 8, "latency": 400},
}
PAGES = {"/": "الرئيسية", "/product/tshirt-basic": "صفحة منتج", "/category/men": "قسم رجالي (21 منتجًا)"}

with sync_playwright() as p:
    b = p.chromium.launch()
    for prof_name, prof in PROFILES.items():
        ctx = b.new_context(viewport={"width": 375, "height": 667}, locale="ar-EG")
        page = ctx.new_page()
        cdp = ctx.new_cdp_session(page)
        cdp.send("Network.enable")
        cdp.send("Network.emulateNetworkConditions", prof)
        for path, label in PAGES.items():
            page.goto(BASE + path, wait_until="load")
            page.wait_for_timeout(300)
            t = page.evaluate("""() => {
              const n = performance.getEntriesByType('navigation')[0];
              const paint = performance.getEntriesByType('paint');
              const fcp = paint.find(e => e.name === 'first-contentful-paint');
              return { dcl: Math.round(n.domContentLoadedEventEnd), load: Math.round(n.loadEventEnd),
                       fcp: fcp ? Math.round(fcp.startTime) : null,
                       transferKB: Math.round(n.transferSize / 1024) };
            }""")
            ok = t["load"] <= 5000
            results.append({"profile": prof_name, "page": label, **t, "within5s": ok})
            print(f"{prof_name} | {label}: FCP={t['fcp']}ms DCL={t['dcl']}ms Load={t['load']}ms "
                  f"نقل={t['transferKB']}KB {'≤5s ✅' if ok else '>5s ⚠️'}")
        ctx.close()
    b.close()

with open(os.path.join(OUT, "results-perf.json"), "w", encoding="utf-8") as f:
    json.dump(results, f, ensure_ascii=False, indent=1)
print(f"\n== {sum(1 for r in results if r['within5s'])}/{len(results)} صفحات ≤5 ثوانٍ تحت التقييد")
