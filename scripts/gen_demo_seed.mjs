// مولّد بذرة الديمو: بيقرأ بيانات العرض من src/data/sample.ts (بعد تحويلها بـesbuild)
// وبيطلع supabase/seed/demo_seed.sql بنفس أشكال سكيما 0001 — بيانات ديمو صريحة،
// قابلة لإعادة التشغيل (بتمسح صفوف الديمو بتاعتها الأول بسلّماتها).
// التشغيل: npx esbuild src/data/sample.ts --format=esm --outfile=.seed-build/sample.mjs
//          node scripts/gen_demo_seed.mjs
import { writeFileSync, mkdirSync } from 'node:fs'
import { products, categories, sizeCharts } from '../.seed-build/sample.mjs'

const SUB_SLUGS = {
  men: { 'تيشيرتات': 'tshirts', 'بنطلونات': 'pants', 'هودي': 'hoodies', 'قمصان': 'shirts', 'جاكيتات': 'jackets' },
  women: { 'فساتين': 'dresses', 'عبايات': 'abayas', 'بلوزات': 'blouses' },
  kids: { 'أولادي': 'boys', 'بناتي': 'girls' },
  sports: { 'أحذية': 'shoes', 'ملابس رياضية': 'sportswear' },
  bags: { 'شنط يد': 'handbags', 'شنط ظهر': 'backpacks' },
}
const q = (s) => (s === null || s === undefined ? 'NULL' : `'${String(s).replaceAll("'", "''")}'`)
const num = (n) => (n === null || n === undefined ? 'NULL' : String(n))
const warnings = []

const parentSlugs = categories.map((c) => c.slug)
const subSlugOf = (parent, name) => {
  const s = SUB_SLUGS[parent]?.[name]
  if (!s) warnings.push(`قسم فرعي بلا slug معروف: ${parent}/${name}`)
  return s ? `${parent}-${s}` : parent
}
const allCatSlugs = [...parentSlugs]
for (const c of categories) for (const s of c.subs) allCatSlugs.push(subSlugOf(c.slug, s))
const productSlugs = products.map((p) => p.slug)

const out = []
out.push('-- ============================================================')
out.push('-- بذرة ديمو المتجر — بيانات تجريبية صريحة (مش بيانات حقيقية)')
out.push('-- مولّدة من src/data/sample.ts بأداة scripts/gen_demo_seed.mjs')
out.push('-- قابلة لإعادة التشغيل: بتمسح صفوف الديمو بتاعتها الأول.')
out.push('-- الصور: روابط picsum تجريبية مؤقتة لحد رفع صور حقيقية من اللوحة.')
out.push('-- ============================================================')
out.push('begin;')
out.push(`delete from public.product_variants where product_id in (select id from public.products where slug in (${productSlugs.map(q).join(', ')}));`)
out.push(`delete from public.product_images where product_id in (select id from public.products where slug in (${productSlugs.map(q).join(', ')}));`)
out.push(`delete from public.products where slug in (${productSlugs.map(q).join(', ')});`)
out.push(`delete from public.size_charts where category_id in (select id from public.categories where slug in (${parentSlugs.map(q).join(', ')}));`)
out.push(`delete from public.categories where slug in (${allCatSlugs.map(q).join(', ')});`)
out.push('')

out.push('-- الأقسام الرئيسية والفرعية')
categories.forEach((c, i) => {
  out.push(`insert into public.categories (slug, name_ar, sort_order) values (${q(c.slug)}, ${q(c.name)}, ${i});`)
  c.subs.forEach((s, j) => {
    out.push(`insert into public.categories (parent_id, slug, name_ar, sort_order) values ((select id from public.categories where slug = ${q(c.slug)}), ${q(subSlugOf(c.slug, s))}, ${q(s)}, ${j});`)
  })
})
out.push('')

out.push('-- المنتجات ومتغيراتها وصورها')
for (const p of products) {
  if (p.description.length < 20) warnings.push(`وصف قصير (<20) للمنتج ${p.slug}: ${p.description.length}`)
  if (p.name.length < 3) warnings.push(`اسم قصير للمنتج ${p.slug}`)
  const catSlug = p.subcategory ? subSlugOf(p.categorySlug, p.subcategory) : p.categorySlug
  const height = p.modelHeight >= 140 && p.modelHeight <= 200 ? p.modelHeight : null
  if (height === null) warnings.push(`طول عارضة بره نطاق السكيما (140-200) للمنتج ${p.slug}: ${p.modelHeight} — هيتحط NULL`)
  const priceBefore = p.priceBefore && p.priceBefore > p.price ? p.priceBefore : null
  out.push(
    `insert into public.products (category_id, slug, sku, name_ar, description, price, price_before, material, care_instructions, model_height_cm, model_size, sales_count, created_at) values ((select id from public.categories where slug = ${q(catSlug)}), ${q(p.slug)}, ${q(p.sku)}, ${q(p.name)}, ${q(p.description)}, ${num(p.price)}, ${num(priceBefore)}, ${q(p.material)}, ${q(p.care)}, ${num(height)}, ${q(p.modelSize)}, ${num(p.sales)}, ${q(p.createdAt)}::timestamptz);`,
  )
  for (let n = 1; n <= 3; n++) {
    out.push(
      `insert into public.product_images (product_id, url, is_primary, sort_order) values ((select id from public.products where slug = ${q(p.slug)}), ${q(`https://picsum.photos/seed/${p.slug}-${n}/600/750`)}, ${n === 1}, ${n - 1});`,
    )
  }
  const hexOf = (name) => p.colors.find((c) => c.name === name)?.hex ?? null
  for (const v of p.variants) {
    out.push(
      `insert into public.product_variants (product_id, size_label, color_name_ar, color_hex, price, stock) values ((select id from public.products where slug = ${q(p.slug)}), ${q(v.size)}, ${q(v.color)}, ${q(hexOf(v.color))}, ${num(v.price ?? null)}, ${num(v.stock)}) on conflict (product_id, size_label, color_name_ar) do nothing;`,
    )
  }
}
out.push('')

out.push('-- جداول المقاسات الافتراضية للأقسام')
for (const [catSlug, chart] of Object.entries(sizeCharts)) {
  chart.rows.forEach((row, i) => {
    const { 'المقاس': sizeLabel, ...rest } = row
    const measurements = {}
    for (const [k, v] of Object.entries(rest)) measurements[k] = /^\d+$/.test(v) ? Number(v) : v
    out.push(
      `insert into public.size_charts (category_id, size_label, measurements, sort_order) values ((select id from public.categories where slug = ${q(catSlug)}), ${q(sizeLabel)}, ${q(JSON.stringify(measurements))}::jsonb, ${i});`,
    )
  })
}
out.push('')
out.push('commit;')

mkdirSync('supabase/seed', { recursive: true })
writeFileSync('supabase/seed/demo_seed.sql', out.join('\n') + '\n')
const variantCount = products.reduce((a, p) => a + p.variants.length, 0)
console.log(`seed مكتوب: ${products.length} منتج / ${variantCount} متغير / ${allCatSlugs.length} قسم / ${products.length * 3} صورة`)
if (warnings.length) {
  console.log('تحذيرات:')
  for (const w of warnings) console.log(' -', w)
  process.exitCode = 2
}
