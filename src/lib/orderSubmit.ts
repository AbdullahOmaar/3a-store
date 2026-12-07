import { supabase } from './supabase'
import { loadDbVariants, resolveGeoIds } from '../data/dbCatalog'
import type { CartItem } from '../store/cart'

// إنشاء الطلب على الخادم: create_order بتحسب الأسعار والشحن والخصم من القاعدة،
// وبتخصم المخزون ذريًا، وبتتجاهل أي سعر جاي من المتصفح.
// الشكل ده مطابق لتوقيع الدالة في 0002_server_logic (11 بارامتر).

export function serverConfigured(): boolean {
  return supabase !== null
}

export interface ServerOrderInput {
  items: CartItem[]
  fullName: string
  phone: string
  phoneAlt?: string
  governorate: string
  city: string
  address: string
  landmark?: string
  notes?: string
  couponCode?: string | null
  idempotencyKey: string
}

export type SubmitResult =
  | { ok: true; number: string; total?: number; duplicate?: boolean }
  | { ok: false; error: string }

export async function submitOrderToServer(input: ServerOrderInput): Promise<SubmitResult> {
  const sb = supabase
  if (!sb) return { ok: false, error: 'مفيش قاعدة بيانات متوصلة' }

  const geo = await resolveGeoIds(input.governorate, input.city)
  if (!geo) {
    return { ok: false, error: 'المحافظة أو المدينة مش موجودة في قاعدة البيانات — راجع إعدادات الشحن' }
  }

  const variants = await loadDbVariants()
  const items: { variant_id: string; qty: number }[] = []
  for (const it of input.items) {
    const v = variants.find((x) => x.slug === it.slug && x.size === it.size && x.color === it.color)
    if (!v) {
      return {
        ok: false,
        error: `«${it.name}» مش موجود في قاعدة بيانات المتجر — المنتجات الحقيقية لسه ما اترفعتش`,
      }
    }
    items.push({ variant_id: v.id, qty: it.qty })
  }

  const { data, error } = await sb.rpc('create_order', {
    p_full_name: input.fullName,
    p_phone: input.phone,
    p_phone_alt: input.phoneAlt || null,
    p_governorate_id: geo.governorateId,
    p_city_id: geo.cityId,
    p_address: input.address,
    p_landmark: input.landmark || null,
    p_notes: input.notes || null,
    p_items: items,
    p_coupon_code: input.couponCode ?? null,
    p_idempotency_key: input.idempotencyKey,
  })
  if (error) return { ok: false, error: error.message }

  const result = data as { order_number?: number | string; total?: number; duplicate?: boolean } | null
  if (!result || result.order_number === undefined || result.order_number === null) {
    return { ok: false, error: 'الطلب اتعمل بس السيرفر مرجّعش رقم طلب — متأكدش إنه محفوظ' }
  }
  return {
    ok: true,
    number: String(result.order_number),
    total: result.total !== undefined ? Number(result.total) : undefined,
    duplicate: result.duplicate,
  }
}
