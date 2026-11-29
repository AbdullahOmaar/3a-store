# -*- coding: utf-8 -*-
"""دفعة فجوات ٢ — سيناريوهات آلة الحالات من اللوحة + كيسز كتالوج قابلة للتنفيذ محليًا (375px)."""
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


def inject_order(page, number, status, extra_fields=None):
    """يحقن طلبًا محليًا بصيغة LocalOrder (نفس ما يكتبه التشيك أوت)."""
    order = {
        "number": str(number),
        "items": [{"slug": "tshirt-basic", "name": "تيشيرت قطن أساسي", "emoji": "👕",
                   "size": "M", "color": "أسود", "price": 299, "qty": 1}],
        "form": {"full_name": "عميل اختبار", "phone": "01012345678",
                 "governorate": "القاهرة", "city": "مدينة نصر",
                 "address": "١٢ شارع التحرير، الدقي", "notes": ""},
        "subtotal": 299, "discount": 0, "shipping": 50, "total": 349,
        "status": status, "createdAt": "2026-11-29T02:00:00.000Z",
        "history": [{"from": None, "to": "new", "at": "2026-11-29T02:00:00.000Z", "actor": "system"}],
    }
    if extra_fields:
        order.update(extra_fields)
    page.evaluate(
        "([k, v]) => localStorage.setItem(k, JSON.stringify(v))",
        [f"3a-store-order-{number}", order],
    )


def open_detail(page, number):
    page.goto(f"{BASE}/admin/orders/{number}", wait_until="networkidle")


def open_cancel_modal(page):
    page.locator("button", has_text="إلغاء الطلب").first.click()
    page.wait_for_timeout(400)


with sync_playwright() as p:
    b = p.chromium.launch()
    page = b.new_page(viewport={"width": 375, "height": 667}, locale="ar-EG")
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))

    page.goto(BASE + "/", wait_until="domcontentloaded")
    assert "المتجر" in page.title(), "حارس الهوية: الخادم مش المتجر"
    page.evaluate("localStorage.clear()")

    # G2-1 — إلغاء «العميل مش بيرد»: محاولتان مرفوضتان، 3 مقبولة
    try:
        inject_order(page, 8001, "new")
        open_detail(page, 8001)
        open_cancel_modal(page)
        page.locator(".modal select").select_option("no_answer")
        page.wait_for_timeout(300)
        page.locator(".modal input[type='number']").fill("2")
        page.locator("button", has_text="أكّد الإلغاء").first.click()
        page.wait_for_timeout(400)
        body = page.locator("body").inner_text()
        check("إلغاء «مش بيرد» بمحاولتين مرفوض برسالة 3 محاولات",
              "3 محاولات" in body, body[:60].replace("\n", " "))
        page.locator(".modal input[type='number']").fill("3")
        page.locator("button", has_text="أكّد الإلغاء").first.click()
        page.wait_for_timeout(500)
        body = page.locator("body").inner_text()
        check("إلغاء «مش بيرد» بـ3 محاولات موثقة بينجح وبيظهر «ملغي»",
              "ملغي" in body)
    except Exception as e:
        check("إلغاء «مش بيرد»: رفض بمحاولتين / قبول بـ3", False, str(e)[:120])

    # G2-2 — سقف فشل التسليم: محاولتا شحن بعد الفشل، التالتة مرفوضة
    try:
        inject_order(page, 8002, "shipped", {
            "confirmedWithCustomer": True, "confirmationChannel": "whatsapp",
            "trackingNumber": "TRK-8002", "deliveryAttempts": 0,
        })
        open_detail(page, 8002)
        page.locator("select[aria-label='سبب فشل التسليم / الاسترجاع']").select_option("refused_at_door")
        page.locator("button", has_text="فشل التسليم").first.click()
        page.wait_for_timeout(400)
        page.locator("button", has_text="اتشحن").first.click()
        page.wait_for_timeout(400)
        page.locator("button", has_text="فشل التسليم").first.click()
        page.wait_for_timeout(400)
        page.locator("button", has_text="اتشحن").first.click()
        page.wait_for_timeout(500)
        body = page.locator("body").inner_text()
        check("محاولة شحن تالتة بعد فشلين مرفوضة برسالة «مرتين بالكتير»",
              "مرتين بالكتير" in body and "فشل التسليم" in body,
              body[:80].replace("\n", " "))
    except Exception as e:
        check("سقف فشل التسليم: محاولتان بس", False, str(e)[:120])

    # G2-2b — فشل التسليم بلا سبب مرفوض
    try:
        inject_order(page, 8005, "shipped", {
            "confirmedWithCustomer": True, "confirmationChannel": "whatsapp",
            "trackingNumber": "TRK-8005", "deliveryAttempts": 0,
        })
        open_detail(page, 8005)
        page.locator("button", has_text="فشل التسليم").first.click()
        page.wait_for_timeout(400)
        body = page.locator("body").inner_text()
        check("فشل التسليم بلا سبب مرفوض برسالة «اختار سبب فشل التسليم الأول»",
              "اختار سبب فشل التسليم الأول" in body)
    except Exception as e:
        check("فشل التسليم بلا سبب مرفوض برسالة «اختار سبب فشل التسليم الأول»", False, str(e)[:120])

    # G2-3 — إلغاء «طلب مكرر»: هل فيه ربط برقم الطلب الأصلي؟
    try:
        inject_order(page, 8003, "new")
        open_detail(page, 8003)
        open_cancel_modal(page)
        page.locator(".modal select").select_option("duplicate")
        page.wait_for_timeout(300)
        modal = page.locator(".modal").inner_text()
        has_link = "رقم الطلب الأصلي" in modal
        check("إلغاء «طلب مكرر» بيعرض حقل «رقم الطلب الأصلي» في المودال",
              has_link, modal[:120].replace("\n", " "))
        page.locator("button", has_text="أكّد الإلغاء").first.click()
        page.wait_for_timeout(400)
        body = page.locator("body").inner_text()
        check("إلغاء «طلب مكرر» بلا رقم أصلي مرفوض برسالة «اكتب رقم الطلب الأصلي»",
              "اكتب رقم الطلب الأصلي" in body)
        page.locator(".modal input[aria-label='رقم الطلب الأصلي']").fill("8001")
        page.locator("button", has_text="أكّد الإلغاء").first.click()
        page.wait_for_timeout(500)
        body = page.locator("body").inner_text()
        check("إلغاء «طلب مكرر» برقم أصلي بينجح والرابط «مكرر من الطلب #8001» ظاهر في السجل",
              "ملغي" in body and "مكرر من الطلب #8001" in body, body[:100].replace("\n", " "))
    except Exception as e:
        check("إلغاء «طلب مكرر» بيتربط برقم الطلب الأصلي في المودال", False, str(e)[:120])

    # G2-4 — أسباب ما بعد الشحن منفصلة؟
    try:
        inject_order(page, 8004, "shipped", {
            "confirmedWithCustomer": True, "confirmationChannel": "whatsapp",
            "trackingNumber": "TRK-8004",
        })
        open_detail(page, 8004)
        sel = page.locator("select[aria-label='سبب فشل التسليم / الاسترجاع']")
        opts = sel.locator("option").all_inner_texts()
        has_post = ("رفض عند الباب" in opts and "تالف" in opts and "مقاس غلط" in opts)
        check("قايمة أسباب ما بعد الشحن فيها (رفض عند الباب/تالف/مقاس غلط)",
              has_post, " | ".join(opts))
        sel.select_option("refused_at_door")
        page.locator("button", has_text="فشل التسليم").first.click()
        page.wait_for_timeout(500)
        body = page.locator("body").inner_text()
        check("فشل التسليم بسبب «رفض عند الباب» بيتسجل في سجل التغييرات",
              "فشل التسليم" in body and "رفض عند الباب" in body, body[:100].replace("\n", " "))
    except Exception as e:
        check("أسباب ما بعد الشحن منفصلة موجودة", False, str(e)[:120])

    # G2-6 — زرار «ابدأ استرجاع» واتساب برسالة فيها رقم الطلب
    try:
        page.goto(f"{BASE}/returns", wait_until="networkidle")
        link = page.locator("a", has_text="ابدأ استرجاع").first
        href = link.get_attribute("href") or ""
        import urllib.parse
        text = urllib.parse.unquote(href)
        check("زرار «ابدأ استرجاع» واتساب برسالة فيها «رقم الطلب»",
              "wa.me" in href and "رقم الطلب" in text, text[:120])
    except Exception as e:
        check("زرار «ابدأ استرجاع» واتساب برسالة فيها «رقم الطلب»", False, str(e)[:120])

    # G2-7 — تتبع طلب ملغي: الخط الزمني بيقف وسبب مختصر ظاهر
    try:
        page.goto(f"{BASE}/track", wait_until="networkidle")
        main = page.locator("main")
        main.locator("input").nth(0).fill("8001")
        main.locator("input").nth(1).fill("01012345678")
        main.locator("button", has_text="تتبّع").first.click()
        page.wait_for_timeout(600)
        body = page.locator("body").inner_text()
        check("تتبع طلب ملغي: «ملغي» + السبب المختصر «العميل مش بيرد» ظاهران",
              "ملغي" in body and "مش بيرد" in body, body[:100].replace("\n", " "))
    except Exception as e:
        check("تتبع طلب ملغي: «ملغي» + السبب المختصر ظاهران", False, str(e)[:120])

    # G2-8 — تقرير مصغر لكل كود في شاشة الأدمن
    try:
        page.goto(f"{BASE}/admin/coupons", wait_until="networkidle")
        body = page.locator("body").inner_text()
        check("تقرير مصغر لكل كود: الاستخدام + إجمالي الخصم المصروف ظاهران",
              "الاستخدام:" in body and "إجمالي الخصم المصروف:" in body, body[:100].replace("\n", " "))
    except Exception as e:
        check("تقرير مصغر لكل كود: الاستخدام + إجمالي الخصم المصروف ظاهران", False, str(e)[:120])

    check("مفيش أخطاء JS في جولة الفجوات ٢", len(errors) == 0, "; ".join(errors[:2]))
    b.close()

with open(os.path.join(OUT, "results-gaps2.json"), "w", encoding="utf-8") as f:
    json.dump(results, f, ensure_ascii=False, indent=1)
passed = sum(1 for r in results if r["result"] == "PASS")
print(f"\n== {passed}/{len(results)} PASS")
