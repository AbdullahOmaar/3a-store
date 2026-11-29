# -*- coding: utf-8 -*-
"""دفعة فجوات ٣ — بيانات اختبار أغنى (24 منتجًا): حمّل المزيد + باقي N قطع + العروض (375px)."""
import json
import os
import sys

sys.path.insert(0, os.path.expanduser("~/.local/lib/python3.12/site-packages"))
from playwright.sync_api import sync_playwright

BASE = os.environ.get("STORE_BASE", "http://[::1]:4179")
OUT = os.path.expanduser("~/workspace/3a-store/docs/acceptance-2026-11-25")
results = []


def check(name, cond, extra=""):
    results.append({"item": name, "result": "PASS" if cond else "FAIL", "extra": extra})
    print(("PASS " if cond else "FAIL ") + name + (f" — {extra}" if extra else ""))


with sync_playwright() as p:
    b = p.chromium.launch()
    page = b.new_page(viewport={"width": 375, "height": 667}, locale="ar-EG")
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))

    page.goto(BASE + "/", wait_until="domcontentloaded")
    assert "المتجر" in page.title(), "حارس الهوية: الخادم مش المتجر"
    page.evaluate("localStorage.clear()")

    # G3-1 — «حمّل المزيد» في قسم رجالي (21 منتجًا)
    try:
        page.goto(f"{BASE}/category/men", wait_until="networkidle")
        before = page.locator("main .card").count()
        btn = page.locator("button.load-more")
        check("قسم رجالي بيعرض 20 منتجًا أولًا مع زرار «حمّل المزيد»",
              before == 20 and btn.count() == 1, f"cards={before} btn={btn.count()}")
        btn.first.click()
        page.wait_for_timeout(500)
        after = page.locator("main .card").count()
        check("«حمّل المزيد» بيجيب الباقي (21) والزرار بيختفي",
              after == 21 and page.locator("button.load-more").count() == 0, f"cards={after}")
    except Exception as e:
        check("«حمّل المزيد» بيجيب 20 في المرة", False, str(e)[:120])

    # G3-2 — تنبيه «باقي N قطع بس» (قميص كتان: M/أسود مخزون 3)
    try:
        page.goto(f"{BASE}/product/shirt-linen", wait_until="networkidle")
        page.locator(".f-group .chip", has_text="أسود").first.click()
        page.wait_for_timeout(300)
        page.locator("#sizes .f-opts .chip", has_text="M").first.click()
        page.wait_for_timeout(400)
        body = page.locator("body").inner_text()
        check("تنبيه «باقي 3 قطع بس» ظاهر عند اختيار متغير مخزونه ≤5",
              "باقي 3 قطع" in body, body[:80].replace("\n", " "))
    except Exception as e:
        check("تنبيه «باقي N قطع بس» عند مخزون ≤5", False, str(e)[:120])

    # G3-3 — قسم العروض موجود ومرتب حسب نسبة الخصم (تيشيرت 25٪ أولًا)
    try:
        page.goto(BASE + "/", wait_until="networkidle")
        section = page.locator("section", has=page.locator("h2", has_text="عروض وخصومات"))
        cards = section.locator(".card")
        n = cards.count()
        first = cards.first.inner_text() if n else ""
        check("قسم «عروض وخصومات» ظاهر وفيه عروض وأولها أعلى خصم (تيشيرت 25٪)",
              n >= 2 and "تيشيرت قطن أساسي" in first, f"offers={n} first={first[:40]}")
    except Exception as e:
        check("قسم العروض مرتب حسب نسبة الخصم", False, str(e)[:120])

    # G3-4 — «الأكثر مبيعًا» و«وصل حديثًا» ما اتغيّروش بالبيانات الجديدة
    try:
        page.goto(BASE + "/", wait_until="networkidle")
        best = page.locator("section", has=page.locator("h2", has_text="الأكثر مبيعًا")).locator(".card").first.inner_text()
        fresh = page.locator("section", has=page.locator("h2", has_text="وصل حديثًا")).locator(".card").first.inner_text()
        check("«الأكثر مبيعًا» أولها حذاء رياضي و«وصل حديثًا» أولها هودي شتوي",
              "حذاء رياضي" in best and "هودي شتوي" in fresh, f"best={best[:30]} fresh={fresh[:30]}")
    except Exception as e:
        check("«الأكثر مبيعًا» و«وصل حديثًا» ثابتان", False, str(e)[:120])

    check("مفيش أخطاء JS في جولة الفجوات ٣", len(errors) == 0, "; ".join(errors[:2]))
    b.close()

with open(os.path.join(OUT, "results-gaps3.json"), "w", encoding="utf-8") as f:
    json.dump(results, f, ensure_ascii=False, indent=1)
passed = sum(1 for r in results if r["result"] == "PASS")
print(f"\n== {passed}/{len(results)} PASS")
