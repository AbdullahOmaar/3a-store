import { supabase } from '../lib/supabase'

// كتالوج القاعدة — بيتستخدم لما المتجر يبقى متوصل بـSupabase.
// بيانات العرض المحلية (data/sample) تفضل للديمو بس، ومش بتتبعت للسيرفر.

export interface DbVariant {
  id: string
  slug: string
  size: string
  color: string
  price: number
  stock: number
}

interface VariantRow {
  id: string
  size_label: string
  color_name_ar: string
  price: number | string
  stock: number
  products: { slug: string } | { slug: string }[]
}

export async function loadDbVariants(): Promise<DbVariant[]> {
  const sb = supabase
  if (!sb) return []
  const { data, error } = await sb
    .from('product_variants')
    .select('id, size_label, color_name_ar, price, stock, products!inner(slug, is_visible)')
    .eq('products.is_visible', true)
  if (error || !data) return []
  return (data as unknown as VariantRow[]).map((r) => {
    const product = Array.isArray(r.products) ? r.products[0] : r.products
    return {
      id: r.id,
      slug: product?.slug ?? '',
      size: r.size_label,
      color: r.color_name_ar,
      price: Number(r.price),
      stock: Number(r.stock),
    }
  })
}

// المحافظة والمدينة لازم يتحولوا لمعرّفات القاعدة — create_order بياخد UUIDs
// ومش بيثق في أي حساب جاي من المتصفح.
export async function resolveGeoIds(
  governorate: string,
  city: string,
): Promise<{ governorateId: string; cityId: string } | null> {
  const sb = supabase
  if (!sb) return null
  const { data: gov } = await sb
    .from('governorates')
    .select('id')
    .eq('name_ar', governorate)
    .maybeSingle()
  if (!gov) return null
  const { data: c } = await sb
    .from('cities')
    .select('id')
    .eq('governorate_id', gov.id)
    .eq('name_ar', city)
    .maybeSingle()
  if (!c) return null
  return { governorateId: gov.id as string, cityId: c.id as string }
}
