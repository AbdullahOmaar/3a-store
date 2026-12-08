// أوامر محلية بنفس شكل جداول orders + order_items + order_status_history.
// بتتقرأ من localStorage (طلبات اتعملت من التشيك أوت) + طلب عرض واحد للاختبار.
import { cleanEgyptPhone } from './arabic'
import { getStoreMode } from './storeMode'

export interface OrderHistoryEntry {
  from: string | null
  to: string
  at: string
  actor: 'system' | 'admin' | 'customer'
  reason?: string
  note?: string
}

export interface LocalOrder {
  number: string
  items: { slug: string; name: string; emoji: string; size: string; color: string; price: number; qty: number }[]
  form: { full_name: string; phone: string; governorate: string; city: string; address: string; notes?: string }
  subtotal: number
  couponCode?: string
  discount?: number
  shipping: number
  total: number
  status: string
  trackingNumber?: string
  shippingCompany?: string
  confirmedWithCustomer?: boolean
  confirmationChannel?: string
  contactAttempts?: number
  deliveryAttempts?: number
  cancelReason?: string
  cancelNote?: string
  duplicateOf?: number // ST-D4: رقم الطلب الأصلي عند إلغاء «طلب مكرر»
  deliveryReason?: string // ST-D5: سبب ما بعد الشحن (فشل تسليم / استرجاع)
  createdAt: string
  history: OrderHistoryEntry[]
}

const PREFIX = '3a-store-order-'
const DEMO_KEY = '3a-store-order-1001'

function demoOrder(): LocalOrder {
  const now = new Date()
  const at = (hoursAgo: number) => new Date(now.getTime() - hoursAgo * 3600_000).toISOString()
  return {
    number: '1001',
    items: [
      { slug: 'tshirt-basic', name: 'تيشيرت قطن أساسي', emoji: '👕', size: 'L', color: 'أسود', price: 299, qty: 2 },
      { slug: 'hoodie-winter', name: 'هودي شتوي تقيل', emoji: '🧥', size: 'XL', color: 'كحلي', price: 599, qty: 1 },
    ],
    form: {
      full_name: 'عميل تجريبي',
      phone: '01012345678',
      governorate: 'القاهرة',
      city: 'مدينة نصر',
      address: 'شارع عباس العقاد، عمارة ١٢',
    },
    subtotal: 1197,
    shipping: 0,
    total: 1197,
    status: 'shipped',
    trackingNumber: 'TRK-2026-1001',
    shippingCompany: 'شركة الشحن التجريبية',
    createdAt: at(26),
    history: [
      { from: null, to: 'new', at: at(26), actor: 'system' },
      { from: 'new', to: 'confirmed', at: at(24), actor: 'admin', note: 'تم التأكيد واتساب' },
      { from: 'confirmed', to: 'preparing', at: at(20), actor: 'admin' },
      { from: 'preparing', to: 'shipped', at: at(5), actor: 'admin', note: 'خرج مع المندوب' },
    ],
  }
}

// طلب عرض للاختبار بس — بيتزرع مرة واحدة، ومكتوب عليه إنه تجريبي في شاشة التتبع
export function ensureDemoOrder() {
  // وضع البيع: مفيش طلب عرض مزروع
  if (getStoreMode() === 'live') return
  if (!localStorage.getItem(DEMO_KEY)) {
    localStorage.setItem(DEMO_KEY, JSON.stringify(demoOrder()))
  }
}

// حفظ طلب اتسجل على القاعدة (create_order) كنسخة على الجهاز، «طلباتي» بتقراها
// والحالة الحقيقية بتتحدث من القاعدة عن طريق track_order
export function saveLocalOrder(order: LocalOrder) {
  localStorage.setItem(`${PREFIX}${order.number}`, JSON.stringify(order))
}

export function loadOrders(): LocalOrder[] {
  const out: LocalOrder[] = []
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i)
    // مفاتيح الطلبات بس (أرقام) — مفاتيح التشيك أوت المساعدة (order-key / order-number)
    // قيمها مش JSON لطلب، ولو اتقريت كطلب بتكسر الترتيب (createdAt مش موجود)
    if (k && /^3a-store-order-[0-9]+$/.test(k)) {
      try {
        const parsed = JSON.parse(localStorage.getItem(k)!) as LocalOrder
        // في وضع البيع طلب العرض التجريبي (1001) مابيتعرضش للعميل
        if (getStoreMode() === 'live' && parsed?.number === '1001') continue
        if (parsed && typeof parsed === 'object' && parsed.number && Array.isArray(parsed.items)) {
          out.push(parsed)
        }
      } catch {
        // سطر تالف بيتساب
      }
    }
  }
  return out.sort((a, b) => b.createdAt.localeCompare(a.createdAt))
}

// التتبع: رقم الطلب + الموبايل اللي اتعمل بيه — عدم التطابق رسالة واحدة مبهمة عمدًا
// (ممنوع توضيح «الرقم صح والموبايل غلط» عشان مايتكشفش بيانات طلبات الناس — حزمة 6)
export function findOrderForTracking(number: string, phone: string): LocalOrder | null {
  ensureDemoOrder()
  const cleaned = cleanEgyptPhone(phone)
  const order = loadOrders().find((o) => o.number === number.trim())
  if (!order) return null
  if (cleanEgyptPhone(order.form.phone) !== cleaned) return null
  return order
}

export function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleString('ar-EG', { dateStyle: 'medium', timeStyle: 'short' })
}

// ---------- تسليم الطلب للمتجر (واتساب) ----------
// الطلب بيتحفظ على جهاز العميل بس، ومحدش في المتجر بيوصله. لحد ما الربط بالخادم
// (create_order في 0002_server_logic) يتنفذ، الطريق الوحيد إن العميل يبعت الطلب
// على واتساب المتجر برسالة جاهزة — عشان الطلب يوصل لحد يقدر يشحنه فعلًا.
export function orderHandoffMessage(o: LocalOrder): string {
  const lines: string[] = [
    `طلب جديد #${o.number}`,
    ...o.items.map(
      (i) => `• ${i.name} — مقاس ${i.size} / ${i.color} — ×${i.qty} = ${i.price * i.qty} ج.م`,
    ),
    `الإجمالي الفرعي: ${o.subtotal} ج.م`,
  ]
  if (o.discount && o.discount > 0) lines.push(`خصم${o.couponCode ? ` (${o.couponCode})` : ''}: ${o.discount} ج.م`)
  lines.push(`الشحن: ${o.shipping === 0 ? 'مجاني' : `${o.shipping} ج.م`}`)
  lines.push(`الإجمالي: ${o.total} ج.م — دفع عند الاستلام`)
  lines.push('')
  lines.push(`الاسم: ${o.form.full_name}`)
  lines.push(`الموبايل: ${o.form.phone}`)
  lines.push(`العنوان: ${o.form.governorate} — ${o.form.city} — ${o.form.address}`)
  if (o.form.notes) lines.push(`ملاحظات: ${o.form.notes}`)
  return lines.join('\n')
}

