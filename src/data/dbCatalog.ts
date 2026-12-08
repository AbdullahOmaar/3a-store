import { useEffect, useState } from 'react'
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

// صور المنتجات الحقيقية من القاعدة (product_images) — لو مفيش صورة، الواجهة بترجع للإيموجي.
interface ImageRow {
  url: string
  is_primary: boolean
  sort_order: number
  products: { slug: string } | { slug: string }[]
}

let imageCache: Record<string, string[]> | null = null
let imagePending: Promise<Record<string, string[]>> | null = null

export async function loadDbImages(): Promise<Record<string, string[]>> {
  if (imageCache) return imageCache
  if (imagePending) return imagePending
  const sb = supabase
  if (!sb) return {}
  imagePending = (async () => {
    try {
      const { data, error } = await sb
        .from('product_images')
        .select('url, is_primary, sort_order, products!inner(slug, is_visible)')
        .eq('products.is_visible', true)
      if (error || !data) return {}
      const map: Record<string, string[]> = {}
      for (const r of data as unknown as ImageRow[]) {
        const prod = Array.isArray(r.products) ? r.products[0] : r.products
        const slug = prod?.slug
        if (!slug || !r.url) continue
        if (!map[slug]) map[slug] = []
        map[slug].push(r.url)
      }
      imageCache = map
      return map
    } catch {
      return {}
    }
  })()
  return imagePending
}

export function useProductImages(slug: string): string[] {
  const [map, setMap] = useState<Record<string, string[]> | null>(imageCache)
  useEffect(() => {
    let alive = true
    void loadDbImages().then((m) => {
      if (alive) setMap(m)
    })
    return () => {
      alive = false
    }
  }, [])
  return map?.[slug] ?? []
}
