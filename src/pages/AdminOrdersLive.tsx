import { useCallback, useEffect, useMemo, useState } from 'react'
import { supabase } from '../lib/supabase'
import { STATUS_LABELS } from '../data/settings'
import { AdminShell } from './Reports'

// طلبات المتجر الحقيقية — بتتقرا من القاعدة (orders) عن طريق admin_orders.
// العداد «مش مقروء» = طلبات لسه محدش فتحها (orders.admin_seen_at فاضي).
// فتح الطلب بيسجّل إنه اتشاف، فتعديل حالة أو مجرد فتح بيمنع إن الطلب يتوه.

type Item = { name: string; size: string; color: string; qty: number; price: number }

type DbOrder = {
  number: number
  status: string
  full_name: string
  phone: string
  total: number
  shipping: number
  governorate: string | null
  city: string | null
  address: string
  landmark: string | null
  notes: string | null
  payment_method: string
  created_at: string
  seen: boolean
  items: Item[]
}

const NEXT: Record<string, string[]> = {
  new: ['confirmed', 'cancelled'],
  confirmed: ['preparing', 'cancelled'],
  preparing: ['shipped', 'cancelled'],
  shipped: ['delivered', 'delivery_failed', 'returned'],
  delivery_failed: ['shipped', 'returned', 'cancelled'],
  delivered: ['returned'],
}

const ACTION_LABEL: Record<string, string> = {
  confirmed: 'تأكيد الطلب',
  preparing: 'بدأ التجهيز',
  shipped: 'اتشحن',
  delivered: 'تم التسليم',
  cancelled: 'إلغاء',
  returned: 'مرتجع',
  delivery_failed: 'فشل التسليم',
}

const arNum = (n: number) => n.toLocaleString('ar-EG')

function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleString('ar-EG', { dateStyle: 'medium', timeStyle: 'short' })
}

export default function AdminOrdersLivePage() {
  const [orders, setOrders] = useState<DbOrder[]>([])
  const [unread, setUnread] = useState(0)
  const [loading, setLoading] = useState(true)
  const [err, setErr] = useState<string | null>(null)
  const [filter, setFilter] = useState<'all' | 'unread'>('all')
  const [q, setQ] = useState('')
  const [open, setOpen] = useState<number | null>(null)
  const [busy, setBusy] = useState<number | null>(null)

  const load = useCallback(async () => {
    const sb = supabase
    if (!sb) {
      setErr('مفيش قاعدة بيانات متوصلة.')
      setLoading(false)
      return
    }
    const [listRes, unreadRes] = await Promise.all([
      sb.rpc('admin_orders', { p_limit: 200 }),
      sb.rpc('admin_unread_orders'),
    ])
    if (listRes.error) {
      setErr(listRes.error.message)
    } else {
      setErr(null)
      setOrders((listRes.data as DbOrder[]) ?? [])
    }
    if (!unreadRes.error) setUnread(Number(unreadRes.data ?? 0))
    setLoading(false)
  }, [])

  useEffect(() => {
    void load()
    const t = setInterval(() => void load(), 30000)
    return () => clearInterval(t)
  }, [load])

  const markSeen = async (number: number) => {
    if (!supabase) return
    await supabase.rpc('admin_mark_order_seen', { p_number: number })
    setOrders((prev) => prev.map((o) => (o.number === number ? { ...o, seen: true } : o)))
    setUnread((n) => Math.max(0, n - 1))
  }

  const openOrder = (o: DbOrder) => {
    const next = open === o.number ? null : o.number
    setOpen(next)
    if (next !== null && !o.seen) void markSeen(o.number)
  }

  const setStatus = async (number: number, to: string) => {
    if (!supabase) return
    setBusy(number)
    const { error } = await supabase.rpc('admin_set_order_status', { p_number: number, p_to: to })
    setBusy(null)
    if (error) {
      setErr(error.message)
      return
    }
    setErr(null)
    await load()
  }

  const shown = useMemo(() => {
    const t = q.trim()
    return orders.filter((o) => {
      if (filter === 'unread' && o.seen) return false
      if (!t) return true
      return String(o.number).includes(t) || o.full_name.includes(t) || o.phone.includes(t)
    })
  }, [orders, filter, q])

  return (
    <AdminShell
      title="طلبات المتجر"
      note="دي طلبات حقيقية اتسجلت من المتجر في القاعدة (مش بيانات ديمو). العداد بيعرض الطلبات اللي لسه محدش فتحها."
    >
      <div className="kpi-grid">
        <div className="kpi-card">
          <strong dir="ltr">{arNum(unread)}</strong>
          <span>طلبات لسه مشفتش</span>
        </div>
        <div className="kpi-card">
          <strong dir="ltr">{arNum(orders.filter((o) => o.status === 'new').length)}</strong>
          <span>مستنية تأكيد</span>
        </div>
        <div className="kpi-card">
          <strong dir="ltr">{arNum(orders.length)}</strong>
          <span>إجمالي الطلبات</span>
        </div>
      </div>

      {unread > 0 && (
        <p className="alert-line">
          🔔 عندك {arNum(unread)} طلب جداد لسه محدش فتحهم — افتح الطلب عشان يتعلّم إنه اتشاف.
        </p>
      )}
      {err && <p className="f-error">مشكلة في تحميل الطلبات: {err}</p>}
      {loading && <p className="hint">بنحمّل الطلبات…</p>}

      <input
        className="search"
        type="search"
        placeholder="دوّر برقم الطلب أو الاسم أو الموبايل…"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        aria-label="بحث الطلبات"
      />
      <div className="chip-row">
        <button
          type="button"
          className={`chip${filter === 'all' ? ' on' : ''}`}
          onClick={() => setFilter('all')}
        >
          الكل
        </button>
        <button
          type="button"
          className={`chip${filter === 'unread' ? ' on' : ''}`}
          onClick={() => setFilter('unread')}
        >
          مشفتش ({arNum(unread)})
        </button>
      </div>

      {!loading && shown.length === 0 && <p className="hint">مفيش طلبات مطابقة.</p>}

      {shown.map((o) => (
        <div key={o.number} className="order-card">
          <button
            type="button"
            className="order-head"
            style={{ background: 'none', border: 0, padding: 0, width: '100%', textAlign: 'inherit', cursor: 'pointer' }}
            onClick={() => openOrder(o)}
          >
            <strong dir="ltr">#{o.number}</strong>
            {!o.seen && <span className="badge badge-new">جديد</span>}
            <span className={`badge st-${o.status}`}>{STATUS_LABELS[o.status] ?? o.status}</span>
            <span dir="ltr">{arNum(o.total)} ج.م</span>
          </button>
          <div className="hint">
            {o.full_name} — <span dir="ltr">{o.phone}</span> — {formatDateTime(o.created_at)}
          </div>
          <div className="hint">
            {o.items.map((i) => `${i.name} (${i.size}/${i.color}) ×${i.qty}`).join(' • ')}
          </div>

          {open === o.number && (
            <div style={{ marginTop: 8 }}>
              <p className="hint">
                العنوان: {o.governorate ?? '—'} — {o.city ?? '—'} — {o.address}
                {o.landmark ? ` — علامة: ${o.landmark}` : ''}
              </p>
              {o.notes && <p className="hint">ملاحظات العميل: {o.notes}</p>}
              <p className="hint">
                الدفع: {o.payment_method === 'cod' ? 'كاش عند الاستلام' : o.payment_method} — الشحن{' '}
                <span dir="ltr">{arNum(o.shipping)}</span> ج.م
              </p>
              <div className="chip-row">
                {(NEXT[o.status] ?? []).map((to) => (
                  <button
                    key={to}
                    type="button"
                    className="chip"
                    disabled={busy === o.number}
                    onClick={() => void setStatus(o.number, to)}
                  >
                    {ACTION_LABEL[to] ?? to}
                  </button>
                ))}
                {(NEXT[o.status] ?? []).length === 0 && (
                  <span className="hint">الطلب في حالة نهائية ({STATUS_LABELS[o.status] ?? o.status}).</span>
                )}
              </div>
            </div>
          )}
        </div>
      ))}
    </AdminShell>
  )
}

// بانر صغير يتحط في صفحة الرئيسية: بيقول كام طلب متسجل في القاعدة ومحدش فتحه
export function LiveOrdersBanner() {
  const [unread, setUnread] = useState<number | null>(null)
  const [latest, setLatest] = useState<number | null>(null)

  useEffect(() => {
    const sb = supabase
    if (!sb) return
    let alive = true
    const tick = async () => {
      const [u, list] = await Promise.all([
        sb.rpc('admin_unread_orders'),
        sb.rpc('admin_orders', { p_limit: 1 }),
      ])
      if (!alive) return
      if (!u.error) setUnread(Number(u.data ?? 0))
      const first = (list.data as { number: number }[] | null)?.[0]
      if (first) setLatest(first.number)
    }
    void tick()
    const t = setInterval(() => void tick(), 30000)
    return () => {
      alive = false
      clearInterval(t)
    }
  }, [])

  if (unread === null) return null
  if (unread === 0 && latest === null) {
    return <p className="hint">مفيش طلبات متسجلة من المتجر لحد دلوقتي.</p>
  }
  return (
    <p className={unread > 0 ? 'alert-line' : 'hint'}>
      {unread > 0 ? `🔔 ${arNum(unread)} طلب جديد من المتجر لسه محدش فتحه` : 'كل طلبات المتجر اتفتحت ✅'}
      {latest !== null ? ` — آخر طلب #${latest}` : ''} —{' '}
      <a href="/admin/orders">افتح طلبات المتجر</a>
    </p>
  )
}

// مفتاح وضع البيع: ديمو (بانر تجريبي ظاهر) ↔ بيع (كل علامات الديمو تختفي)
export function StoreModeSwitch() {
  const [mode, setMode] = useState<'demo' | 'live' | null>(null)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)

  useEffect(() => {
    const sb = supabase
    if (!sb) return
    void sb.rpc('store_mode').then(({ data }) => setMode(data === 'live' ? 'live' : 'demo'))
  }, [])

  const flip = async (next: 'demo' | 'live') => {
    const sb = supabase
    if (!sb || busy) return
    setBusy(true)
    const { error } = await sb.rpc('set_store_mode', { p_mode: next })
    setBusy(false)
    if (error) {
      setErr(error.message)
      return
    }
    setErr(null)
    setMode(next)
  }

  if (mode === null) return null
  return (
    <div className="order-card">
      <div className="order-head">
        <strong>وضع المتجر</strong>
        <span className={`badge ${mode === 'live' ? 'st-confirmed' : 'badge-new'}`}>
          {mode === 'live' ? 'بيع' : 'ديمو'}
        </span>
      </div>
      <p className="hint">
        {mode === 'live'
          ? 'المتجر في وضع البيع: بانر الديمو وشارة «تجريبي» مختفيين، وطلب العرض التجريبي مابيتعرضش.'
          : 'المتجر في وضع الديمو: بانر «نسخة تجريبية» ظاهر للعميل.'}
      </p>
      {err && <p className="f-error">{err}</p>}
      <div className="chip-row">
        <button type="button" className="chip" disabled={busy || mode === 'demo'} onClick={() => void flip('demo')}>
          رجّعه ديمو
        </button>
        <button type="button" className="chip" disabled={busy || mode === 'live'} onClick={() => void flip('live')}>
          افتح وضع البيع
        </button>
      </div>
    </div>
  )
}
