import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { validateCoupon } from '../data/coupons'
import { stockValue } from '../data/admin'

export interface CartItem {
  key: string // productSlug + size + color — سطر واحد لكل متغير (حزمة 2)
  slug: string
  name: string
  emoji: string
  size: string
  color: string
  price: number
  qty: number
  max: number
}

interface CartCtx {
  items: CartItem[]
  add: (item: Omit<CartItem, 'key'>) => void
  setQty: (key: string, qty: number) => string | null
  remove: (key: string) => void
  subtotal: number
  count: number
  // سطور نفدت: المخزون الحي من مخزن اللوحة (ST-D3) — السطر النافد بيتميّز
  // وبيستبعد من الإجمالي والخصم، من غير ما يتمسح من السلة (حزمة 2)
  isSoldOut: (key: string) => boolean
  availableItems: CartItem[]
  open: boolean
  setOpen: (v: boolean) => void
  // الكوبون — كود واحد بس لكل طلب، والخصم على إجمالي المنتجات بس مش الشحن (حزمة P1-أ)
  couponCode: string | null
  couponDiscount: number
  applyCoupon: (code: string) => string | null // بيرجع رسالة الخطأ أو null عند النجاح
  removeCoupon: () => void
  clearCart: () => void
}

const Ctx = createContext<CartCtx | null>(null)
const LS_KEY = '3a-store-cart-v1'

export function CartProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<CartItem[]>(() => {
    try {
      return JSON.parse(localStorage.getItem(LS_KEY) ?? '[]') as CartItem[]
    } catch {
      return []
    }
  })
  const [open, setOpen] = useState(false)
  const [couponCode, setCouponCode] = useState<string | null>(() => {
    try {
      return localStorage.getItem('3a-store-coupon') || null
    } catch {
      return null
    }
  })

  useEffect(() => {
    localStorage.setItem(LS_KEY, JSON.stringify(items))
  }, [items])

  useEffect(() => {
    if (couponCode) localStorage.setItem('3a-store-coupon', couponCode)
    else localStorage.removeItem('3a-store-coupon')
  }, [couponCode])

  const add: CartCtx['add'] = (item) => {
    const key = `${item.slug}|${item.size}|${item.color}`
    setItems((prev) => {
      const found = prev.find((i) => i.key === key)
      if (found)
        return prev.map((i) =>
          i.key === key ? { ...i, qty: Math.min(i.qty + item.qty, i.max), price: item.price } : i,
        )
      return [...prev, { ...item, key }]
    })
    setOpen(true)
  }

  // المخزون الحي للسطر: قيمة مخزن اللوحة إن وُجدت، وإلا مخزون بيانات العرض وقت الإضافة
  const liveStock = (item: CartItem) => stockValue(item.slug, item.size, item.color, item.max)
  const isSoldOut = (key: string) => {
    const item = items.find((i) => i.key === key)
    return item ? liveStock(item) <= 0 : false
  }
  const availableItems = useMemo(() => items.filter((i) => liveStock(i) > 0), [items])

  const setQty: CartCtx['setQty'] = (key, qty) => {
    const item = items.find((i) => i.key === key)
    if (!item) return null
    if (qty > item.qty && liveStock(item) <= 0) return 'المقاس ده خلص من لحظات، اختار مقاس تاني'
    if (qty > item.max) return 'ده كل المتاح من المقاس ده دلوقتي'
    setItems((prev) =>
      qty < 1 ? prev.filter((i) => i.key !== key) : prev.map((i) => (i.key === key ? { ...i, qty } : i)),
    )
    return null
  }

  const remove = (key: string) => setItems((prev) => prev.filter((i) => i.key !== key))
  // الإجمالي الفرعي على السطور المتاحة بس — النافد مستبعد (ST-D3)
  const subtotal = useMemo(() => availableItems.reduce((a, i) => a + i.price * i.qty, 0), [availableItems])
  const count = useMemo(() => items.reduce((a, i) => a + i.qty, 0), [items])

  // الخصم بيتحسب من جديد كل مرة من الكود المخزن — لو السلة اتغيرت وبقى الكود مش صالح، الخصم بيبقى صفر
  const couponDiscount = useMemo(() => {
    if (!couponCode) return 0
    const r = validateCoupon(couponCode, subtotal, availableItems.map((i) => i.slug))
    return r.ok ? r.discount : 0
  }, [couponCode, subtotal, availableItems])

  const applyCoupon = (code: string): string | null => {
    const r = validateCoupon(code, subtotal, availableItems.map((i) => i.slug))
    if (!r.ok) return r.error
    setCouponCode(r.coupon.code)
    return null
  }
  const removeCoupon = () => setCouponCode(null)
  const clearCart = () => {
    setItems([])
    setCouponCode(null)
  }

  return (
    <Ctx.Provider value={{ items, add, setQty, remove, subtotal, count, open, setOpen, couponCode, couponDiscount, applyCoupon, removeCoupon, clearCart, isSoldOut, availableItems }}>
      {children}
    </Ctx.Provider>
  )
}

export function useCart(): CartCtx {
  const ctx = useContext(Ctx)
  if (!ctx) throw new Error('useCart outside provider')
  return ctx
}
