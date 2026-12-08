import { useEffect, useMemo, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useStoreMode } from '../lib/storeMode'
import {
  categories as sampleCategories,
  products as sampleProducts,
  type Product,
  type Variant,
} from './sample'

// كتالوج المتجر من القاعدة — بديل بيانات العرض المحلية.
// القاعدة هي المصدر: أي منتج حقيقي بيتضاف في products/product_variants بيظهر في الواجهة
// على طول من غير بناء جديد. لو القاعدة مش متاحة، بنرجع لبيانات العرض (وضع ديمو بس).
//
// قاعدة الوضع: في وضع البيع (live) منتجات الديمو (SKU يبدأ بـDEMO-) مبتتعرضش خالص،
// ومفيش رجوع لبيانات العرض. يعني المتجر في وضع البيع بيعرض بس منتجات حقيقية مرفوعة فعلًا.

export interface StoreCategory {
  slug: string
  name: string
  emoji: string
  subs: string[]
}

const ROOT_EMOJI: Record<string, string> = {
  women: '👗',
  men: '👔',
  kids: '🧒',
  sports: '🏃',
  bags: '👜',
}

interface CatRow {
  id: string
  parent_id: string | null
  slug: string
  name_ar: string
  sort_order: number | null
}

interface VariantRow {
  size_label: string
  color_name_ar: string
  color_hex: string | null
  price: number | string | null
  stock: number
}

interface ProdRow {
  id: string
  slug: string
  sku: string
  name_ar: string
  description: string | null
  price: number | string
  price_before: number | string | null
  material: string | null
  care_instructions: string | null
  model_height_cm: number | null
  model_size: string | null
  sales_count: number | null
  created_at: string
  category_id: string | null
  product_variants: VariantRow[]
}

export interface CatalogData {
  products: Product[]
  categories: StoreCategory[]
}

let cached: CatalogData | null = null
let pending: Promise<CatalogData | null> | null = null

const NEW_DAYS = 30

function isNew(createdAt: string): boolean {
  const t = Date.parse(createdAt)
  if (!Number.isFinite(t)) return false
  return Date.now() - t < NEW_DAYS * 86400_000
}

function toProduct(row: ProdRow, rootSlug: string, subName: string): Product {
  const variants: Variant[] = (row.product_variants ?? []).map((v) => ({
    size: v.size_label,
    color: v.color_name_ar,
    price: v.price === null || v.price === undefined ? undefined : Number(v.price),
    stock: Number(v.stock ?? 0),
  }))
  const seen = new Set<string>()
  const colors: { name: string; hex: string }[] = []
  for (const v of row.product_variants ?? []) {
    if (seen.has(v.color_name_ar)) continue
    seen.add(v.color_name_ar)
    colors.push({ name: v.color_name_ar, hex: v.color_hex || '#9ca3af' })
  }
  return {
    id: row.id,
    slug: row.slug,
    sku: row.sku,
    name: row.name_ar,
    categorySlug: rootSlug,
    subcategory: subName || undefined,
    price: Number(row.price),
    priceBefore: row.price_before === null ? undefined : Number(row.price_before),
    isNew: isNew(row.created_at),
    sales: Number(row.sales_count ?? 0),
    description: row.description ?? '',
    material: row.material ?? '',
    care: row.care_instructions ?? '',
    modelHeight: Number(row.model_height_cm ?? 0),
    modelSize: row.model_size ?? '',
    emoji: ROOT_EMOJI[rootSlug] ?? '🛍️',
    colors,
    variants,
    createdAt: (row.created_at ?? '').slice(0, 10),
  }
}

export async function loadDbCatalog(): Promise<CatalogData | null> {
  if (cached) return cached
  if (pending) return pending
  const sb = supabase
  if (!sb) return null
  pending = (async () => {
    try {
      const [catRes, prodRes] = await Promise.all([
        sb.from('categories').select('id, parent_id, slug, name_ar, sort_order').eq('is_visible', true),
        sb
          .from('products')
          .select(
            'id, slug, sku, name_ar, description, price, price_before, material, care_instructions, model_height_cm, model_size, sales_count, created_at, category_id, product_variants(size_label, color_name_ar, color_hex, price, stock)',
          )
          .eq('is_visible', true),
      ])
      if (catRes.error || prodRes.error || !catRes.data || !prodRes.data) return null

      const cats = catRes.data as CatRow[]
      const byId = new Map(cats.map((c) => [c.id, c]))
      const roots = cats
        .filter((c) => !c.parent_id)
        .sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0))
      const childrenOf = (rootId: string) =>
        cats.filter((c) => c.parent_id === rootId).sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0))

      const storeCategories: StoreCategory[] = roots.map((r) => ({
        slug: r.slug,
        name: r.name_ar,
        emoji: ROOT_EMOJI[r.slug] ?? '🛍️',
        subs: childrenOf(r.id).map((c) => c.name_ar),
      }))

      const products: Product[] = []
      for (const row of prodRes.data as unknown as ProdRow[]) {
        const cat = row.category_id ? byId.get(row.category_id) : undefined
        const root = cat ? (cat.parent_id ? byId.get(cat.parent_id) : cat) : undefined
        if (!root) continue
        products.push(toProduct(row, root.slug, cat && cat.parent_id ? cat.name_ar : ''))
      }
      products.sort((a, b) => b.createdAt.localeCompare(a.createdAt))

      cached = { products, categories: storeCategories.length ? storeCategories : sampleCategories }
      return cached
    } catch {
      return null
    }
  })()
  return pending
}

export interface Catalog {
  products: Product[]
  categories: StoreCategory[]
  // db = المنتجات جاية من القاعدة، sample = بيانات عرض محلية، empty = وضع بيع ومفيش منتجات حقيقية
  source: 'db' | 'sample' | 'empty'
  loading: boolean
}

function demoProduct(p: Product): boolean {
  return (p.sku ?? '').toUpperCase().startsWith('DEMO-')
}

export function useCatalog(): Catalog {
  const mode = useStoreMode()
  const [data, setData] = useState<CatalogData | null>(cached)
  const [loading, setLoading] = useState(cached === null)

  useEffect(() => {
    if (cached) return
    let alive = true
    void loadDbCatalog().then((d) => {
      if (!alive) return
      setData(d)
      setLoading(false)
    })
    return () => {
      alive = false
    }
  }, [])

  return useMemo<Catalog>(() => {
    if (mode === 'live') {
      // وضع البيع: منتجات حقيقية فقط، ومفيش رجوع لبيانات العرض
      const real = (data?.products ?? []).filter((p) => !demoProduct(p))
      return {
        products: real,
        categories: data?.categories ?? sampleCategories,
        source: real.length ? 'db' : 'empty',
        loading: loading && !data,
      }
    }
    const products = data && data.products.length ? data.products : sampleProducts
    return {
      products,
      categories: data?.categories ?? sampleCategories,
      source: data && data.products.length ? 'db' : 'sample',
      loading,
    }
  }, [mode, data, loading])
}

// بعد أي تعديل في المنتجات من لوحة التحكم، لازم الكاش يتمسح
export function clearCatalogCache(): void {
  cached = null
  pending = null
}
