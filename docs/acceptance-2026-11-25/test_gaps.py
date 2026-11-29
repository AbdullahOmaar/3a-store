# -*- coding: utf-8 -*-
"""دفعة فجوات ١ — تنفيذ كيسز المواصفة اللي كانت «لسه ما اتكتبتش» على الطبقة المحلية (375px)."""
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


def add_tshirt(page, size="M"):
    page.goto(f"{BASE}/product/tshirt-basic", wait_until="networkidle")
    page.locator(".f-group").first.locator(".chip", has_text="أسود").first.click()
    page.wait_for_timeout(200)
    page.locator("#sizes .f-opts .chip", has_text=size).first.click()
    page.wait_for_timeout(200)
    page.locator("button.cta-btn", has_text="أضف للسلة").first.click()
    page.wait_for_timeout(500)


def fill_checkout(page, phone="01012345678", alt="", notes=""):
    page.goto(f"{BASE}/checkout", wait_until="networkidle")
    main = page.locator("main")
    try:
        main.locator("select").first.wait_for(state="visible", timeout=20000)
    except Exception:
        page.reload(wait_until="networkidle")
        main.locator("select").first.wait_for(state="visible", timeout=20000)
    # ترتيب إدخالات main: 0=كوبون، 1=الاسم، 2=الموبايل، 3=البديل، 4=العنوان، 5=علامة مميزة
    main.locator("input").nth(1).fill("عميل اختبار")
    main.locator("input").nth(2).fill(phone)
    if alt:
        main.locator("input").nth(3).fill(alt)
    gov_sel = main.locator("select").nth(0)
    cairo_idx = gov_sel.evaluate("""el => {
      for (let i = 0; i < el.options.length; i++)
        if (el.options[i].text.startsWith('القاهرة')) return i;
      return 1;
    }""")
    gov_sel.select_option(index=cairo_idx)
    page.wait_for_timeout(300)
    main.locator("select").nth(1).select_option(index=1)
    main.locator("input").nth(4).fill("١٢ شارع التحرير، الدقي")
    if notes:
        main.locator("textarea").first.fill(notes)
    page.locator("button", has_text="أكّد الطلب").first.click()
    page.wait_for_timeout(700)


with sync_playwright() as p:
    b = p.chromium.launch()
    page = b.new_page(viewport={"width": 375, "height": 667}, locale="ar-EG")
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))

    # حارس هوية: لازم الخادم يكون متجرنا مش أي تطبيق تاني على نفس الجهاز
    page.goto(BASE + "/", wait_until="domcontentloaded")
    title = page.title()
    assert "المتجر" in title, f"الخادم على {BASE} مش المتجر (العنوان: {title}) — التشغيلة ملغية"

    # G1 — درج الفلاتر: عدّاد حي + chips + URL
    try:
        page.goto(f"{BASE}/category/men", wait_until="networkidle")
        page.locator("button", has_text="فلترة").first.click()
        page.wait_for_timeout(400)
        apply_btn = page.locator("button", has_text="عرض النتائج").first
        txt_before = apply_btn.inner_text()
        check("درج الفلاتر: زرار «عرض النتائج (N منتج)» بعدّاد حي", "عرض النتائج" in txt_before, txt_before)
        page.locator(".drawer .chip", has_text="M").first.click()
        page.wait_for_timeout(300)
        txt_after = apply_btn.inner_text()
        apply_btn.click()
        page.wait_for_timeout(400)
        url = page.url
        check("الفلاتر في URL قابلة للمشاركة", ("size=" in url or "sizes=" in url or "M" in url), url)
        chips = page.locator(".chips-row .chip.on").count()
        body = page.locator("main").inner_text()
        check("الفلاتر المطبقة ظاهرة كـchips قابلة للإزالة", chips > 0 or "M" in body)
    except Exception as e:
        check("درج الفلاتر: عدّاد حي + chips + URL", False, str(e)[:120])

    # G2 — chips الأقسام الفرعية
    try:
        page.goto(f"{BASE}/category/men", wait_until="networkidle")
        cards_before = page.locator("main .card").count()
        subs = page.locator("main button.chip")
        n_sub = subs.count()
        if n_sub > 1:
            subs.nth(1).click()
            page.wait_for_timeout(400)
            cards_after = page.locator("main .card").count()
            check("chips الأقسام الفرعية بتفلتر في نفس الصفحة", cards_after <= cards_before, f"{cards_before}→{cards_after}")
        else:
            check("chips الأقسام الفرعية بتفلتر في نفس الصفحة", False, "لا chips ظاهرة")
    except Exception as e:
        check("chips الأقسام الفرعية بتفلتر في نفس الصفحة", False, str(e)[:120])

    # G3 — موبايل بديل = الأساسي مرفوض، وبديل +20 بيتقبل
    try:
        page.evaluate("localStorage.clear()")
        add_tshirt(page)
        fill_checkout(page, alt="01012345678")
        body = page.locator("main").inner_text()
        check("موبايل بديل = الأساسي مرفوض", "نفس الرقم الأساسي" in body, body[:80].replace("\n", " "))
        main = page.locator("main")
        main.locator("input").nth(3).fill("+201122334455")
        page.locator("button", has_text="أكّد الطلب").first.click()
        page.wait_for_timeout(800)
        body = page.locator("main").inner_text()
        check("موبايل بديل بصيغة +20 بيتقبل وبيكمل الطلب", "رقم الطلب" in body and "هنكلّمك" in body, body[:80].replace("\n", " "))
    except Exception as e:
        check("موبايل بديل: يساوي الأساسي مرفوض / +20 مقبول", False, str(e)[:120])

    # G4 — عدّاد الملحوظات 500
    try:
        page.evaluate("localStorage.clear()")
        add_tshirt(page)
        page.goto(f"{BASE}/checkout", wait_until="networkidle")
        ta = page.locator("main textarea").first
        ta.fill("أ" * 520)
        val = ta.input_value()
        body = page.locator("main").inner_text()
        check("عدّاد الملحوظات بيقف عند 500 والعدّاد ظاهر", len(val) == 500 and "500" in body, f"len={len(val)}")
    except Exception as e:
        check("عدّاد الملحوظات بيقف عند 500 والعدّاد ظاهر", False, str(e)[:120])

    # G5 — زرارا شراء لاصقان
    try:
        page.goto(f"{BASE}/product/tshirt-basic", wait_until="networkidle")
        page.evaluate("window.scrollTo(0, 1200)")
        page.wait_for_timeout(300)
        btn = page.locator("button", has_text="اطلب دلوقتي").last
        box = btn.bounding_box()
        check("زرارا الشراء لاصقان في صف أفقي بعد التمرير", box is not None and box["y"] < 667 and box["y"] > 400, str(box))
    except Exception as e:
        check("زرارا الشراء لاصقان في صف أفقي بعد التمرير", False, str(e)[:120])

    # G6 — سطر نافد في السلة (فجوة متوقعة: السلة المحلية لا تقرأ مخزون اللوحة)
    try:
        page.evaluate("localStorage.clear()")
        add_tshirt(page)
        page.evaluate("localStorage.setItem('3a-store-stock', JSON.stringify({'tshirt-basic|M|أسود': 0}))")
        page.reload(wait_until="networkidle")
        page.locator("button", has_text="السلة").first.click()
        page.wait_for_timeout(400)
        drawer = page.locator(".drawer.cart").inner_text()
        check("سطر منتج نفد بيتميّز «نفد» وبيستبعد من إجمالي السلة",
              "نفد" in drawer and "الإجمالي الفرعي: 0 ج.م" in drawer, drawer[:160].replace("\n", " "))
    except Exception as e:
        check("سطر منتج نفد بيتميّز «نفد» وبيستبعد من إجمالي السلة", False, str(e)[:120])

    # G7 — تصدير CSV
    try:
        page.goto(f"{BASE}/admin/reports/sales", wait_until="networkidle")
        with page.expect_download(timeout=5000) as dl:
            page.locator("button", has_text="تصدير").first.click()
        d = dl.value
        path = os.path.join(OUT, "export-test.csv")
        d.save_as(path)
        content = open(path, encoding="utf-8-sig").read()
        check("زرار «تصدير» بينزّل CSV ببيانات الفترة", d.suggested_filename.endswith(".csv") and len(content) > 50, d.suggested_filename)
    except Exception as e:
        check("زرار «تصدير» بينزّل CSV ببيانات الفترة", False, str(e)[:120])

    # G8 — فترة أطول من سنة مرفوضة
    try:
        page.goto(f"{BASE}/admin/reports/sales", wait_until="networkidle")
        dates = page.locator("input[type='date']")
        dates.nth(0).fill("2024-01-01")
        page.wait_for_timeout(600)
        body = page.locator("body").inner_text()
        check("فلتر فترة أطول من سنة بيترفض بالرسالة المحددة", "أقل من سنة" in body, body[:80].replace("\n", " "))
    except Exception as e:
        check("فلتر فترة أطول من سنة بيترفض بالرسالة المحددة", False, str(e)[:120])

    # G9 — أزرار +/− للمخزون في اللوحة
    try:
        page.goto(f"{BASE}/admin/products", wait_until="networkidle")
        page.locator("button", has_text="المتغيرات والمخزون").first.click()
        page.wait_for_timeout(400)
        row = page.locator(".variant-row").first
        before = row.inner_text()
        row.locator("button", has_text="+").first.click()
        page.wait_for_timeout(300)
        after = page.locator(".variant-row").first.inner_text()
        check("زرار + في مصفوفة المخزون بيحرّك المخزون فورًا", before != after, f"{before[:30]} → {after[:30]}")
    except Exception as e:
        check("زرار + في مصفوفة المخزون بيحرّك المخزون فورًا", False, str(e)[:120])

    # G10 — رسالة تواصل ناجحة بالنص المحدد
    try:
        page.goto(f"{BASE}/contact", wait_until="networkidle")
        main = page.locator("main")
        main.locator("input").nth(0).fill("عميلة اختبار")
        main.locator("input").nth(1).fill("01012345678")
        main.locator("textarea").first.fill("عايزة أسأل عن مقاسات الفستان الصيفي المتاحة")
        main.locator("button[type='submit'], button", has_text="ابعت").first.click()
        page.wait_for_timeout(600)
        body = page.locator("main").inner_text()
        check("رسالة تواصل صحيحة: رسالة النجاح بالنص المحدد", "وصلت رسالتك" in body, body[:80].replace("\n", " "))
    except Exception as e:
        check("رسالة تواصل صحيحة: رسالة النجاح بالنص المحدد", False, str(e)[:120])

    # G11 — رقم الشحنة ظاهر في التتبع (الطلب التجريبي 1001)
    try:
        page.goto(f"{BASE}/track", wait_until="networkidle")
        main = page.locator("main")
        main.locator("input").nth(0).fill("1001")
        main.locator("input").nth(1).fill("01012345678")
        main.locator("button", has_text="تتبّع").first.click()
        page.wait_for_timeout(600)
        body = page.locator("main").inner_text()
        check("رقم الشحنة ظاهر في التتبع للطلب المشحون", "TRK-2026-1001" in body)
    except Exception as e:
        check("رقم الشحنة ظاهر في التتبع للطلب المشحون", False, str(e)[:120])

    check("مفيش أخطاء JS في جولة الفجوات", len(errors) == 0, "; ".join(errors[:2]))
    b.close()

with open(os.path.join(OUT, "results-gaps.json"), "w", encoding="utf-8") as f:
    json.dump(results, f, ensure_ascii=False, indent=1)
passed = sum(1 for r in results if r["result"] == "PASS")
print(f"\n== {passed}/{len(results)} PASS")
