// بيانات عرض مؤقتة بنفس شكل السكيما (supabase/migrations/0001_schema.sql)
// هتتبدل بقراءة Supabase أول ما المهاجرة تتطبق على المشروع الحي.
export interface Variant {
  size: string
  color: string
  price?: number
  stock: number
}
export interface Product {
  id: string
  slug: string
  sku: string
  name: string
  categorySlug: string
  subcategory?: string
  price: number
  priceBefore?: number
  isNew?: boolean
  sales: number
  description: string
  material: string
  care: string
  modelHeight: number
  modelSize: string
  emoji: string
  colors: { name: string; hex: string }[]
  variants: Variant[]
  createdAt: string
}

export const categories = [
  { slug: 'women', name: 'حريمي', emoji: '👗', subs: ['فساتين', 'عبايات', 'بلوزات'] },
  { slug: 'men', name: 'رجالي', emoji: '👔', subs: ['تيشيرتات', 'بنطلونات', 'هودي', 'قمصان', 'جاكيتات'] },
  { slug: 'kids', name: 'أطفال', emoji: '🧒', subs: ['أولادي', 'بناتي'] },
  { slug: 'sports', name: 'رياضة', emoji: '🏃', subs: ['أحذية', 'ملابس رياضية'] },
  { slug: 'bags', name: 'شنط', emoji: '👜', subs: ['شنط يد', 'شنط ظهر'] },
]

const C = {
  black: { name: 'أسود', hex: '#111827' },
  white: { name: 'أبيض', hex: '#f9fafb' },
  beige: { name: 'بيج', hex: '#d6c7a8' },
  navy: { name: 'كحلي', hex: '#1e3a5f' },
  red: { name: 'أحمر', hex: '#b91c1c' },
}

function vars(sizes: string[], colors: { name: string }[], stock = 8): Variant[] {
  const out: Variant[] = []
  for (const c of colors)
    for (const s of sizes)
      out.push({ size: s, color: c.name, stock: s === 'XL' && c.name === 'أسود' ? 0 : stock })
  return out
}

export const products: Product[] = [
  {
    id: '1', slug: 'tshirt-basic', sku: 'TS-001', name: 'تيشيرت قطن أساسي', categorySlug: 'men',
    subcategory: 'تيشيرتات', price: 299, priceBefore: 399, sales: 120, createdAt: '2026-11-20',
    description: 'تيشيرت يومي مريح بخامة بتتنفس، مناسب للشغل والخروجات ومبيتكرمش بسرعة.',
    material: 'قطن ١٠٠٪', care: 'غسيل بارد، ميتعصرش جامد', modelHeight: 178, modelSize: 'L',
    emoji: '👕', colors: [C.black, C.white, C.navy], variants: vars(['M', 'L', 'XL'], [C.black, C.white, C.navy]),
  },
  {
    id: '2', slug: 'dress-summer', sku: 'DR-002', name: 'فستان صيفي خفيف', categorySlug: 'women',
    subcategory: 'فساتين', price: 649, isNew: true, sales: 86, createdAt: '2026-11-23',
    description: 'فستان صيفي خفيف بقصّة مريحة وطول مناسب، بيتلبس لوحده أو مع جاكيت خفيف.',
    material: 'فيسكوز', care: 'غسيل يدوي أو برنامج حساس', modelHeight: 170, modelSize: 'M',
    emoji: '👗', colors: [C.red, C.beige], variants: vars(['S', 'M', 'L'], [C.red, C.beige]),
  },
  {
    id: '3', slug: 'kids-set', sku: 'KD-003', name: 'طقم أطفال قطعتين', categorySlug: 'kids',
    subcategory: 'أولادي', price: 449, sales: 64, createdAt: '2026-11-18',
    description: 'طقم عملي للعب والخروج، خامة طرية على بشرة الأطفال وثبات لون كويس.',
    material: 'قطن ممشط', care: 'غسيل عادي ٣٠ درجة', modelHeight: 120, modelSize: '6 سنوات',
    emoji: '🧒', colors: [C.navy, C.red], variants: vars(['4 سنوات', '6 سنوات', '8 سنوات'], [C.navy, C.red]),
  },
  {
    id: '4', slug: 'sport-shoes', sku: 'SP-004', name: 'حذاء رياضي مريح', categorySlug: 'sports',
    subcategory: 'أحذية', price: 899, priceBefore: 1099, sales: 150, createdAt: '2026-11-15',
    description: 'نعل مريح للمشي الطويل والجري الخفيف، خفيف ومبيزحلقش.',
    material: 'شبك هوائي + نعل EVA', care: 'يتنضف بفرشة ناشفة', modelHeight: 180, modelSize: '42',
    emoji: '👟', colors: [C.black, C.white], variants: vars(['41', '42', '43', '44'], [C.black, C.white]),
  },
  {
    id: '5', slug: 'bag-everyday', sku: 'BG-005', name: 'شنطة يومية عملية', categorySlug: 'bags',
    subcategory: 'شنط يد', price: 549, sales: 73, createdAt: '2026-11-21',
    description: 'شنطة تشيل أساسيات اليوم كله بجيوب منظمة وحزام مريح.',
    material: 'جلد صناعي مقاوم للمية', care: 'تتمسح بقماشة مبلولة', modelHeight: 168, modelSize: '—',
    emoji: '👜', colors: [C.black, C.beige], variants: [{ size: 'مقاس واحد', color: 'أسود', stock: 9 }, { size: 'مقاس واحد', color: 'بيج', stock: 4 }],
  },
  {
    id: '6', slug: 'hoodie-winter', sku: 'HD-006', name: 'هودي شتوي تقيل', categorySlug: 'men',
    subcategory: 'هودي', price: 599, isNew: true, sales: 41, createdAt: '2026-11-24',
    description: 'هودي تقيل ببطانة دافية وكابيشو عملي، أساسي لأيام الشتا.',
    material: 'ميلتون قطن مبطّن', care: 'غسيل بارد على الضهر', modelHeight: 176, modelSize: 'XL',
    emoji: '🧥', colors: [C.black, C.navy], variants: vars(['L', 'XL', '2XL'], [C.black, C.navy]),
  },
  {
    id: '7', slug: 'abaya-simple', sku: 'AB-007', name: 'عباية بسيطة أنيقة', categorySlug: 'women',
    subcategory: 'عبايات', price: 799, sales: 58, createdAt: '2026-11-19',
    description: 'عباية بقصّة انسيابية وخامة مابتتجعدش بسرعة، مناسبة يوميًا وللمناسبات.',
    material: 'كريب', care: 'غسيل حساس أو تنضيف جاف', modelHeight: 170, modelSize: 'M',
    emoji: '🖤', colors: [C.black], variants: vars(['S', 'M', 'L', 'XL'], [C.black]),
  },
  {
    id: '8', slug: 'pants-jeans', sku: 'JN-008', name: 'بنطلون جينز كلاسيك', categorySlug: 'men',
    subcategory: 'بنطلونات', price: 699, priceBefore: 799, sales: 97, createdAt: '2026-11-16',
    description: 'جينز بقصّة مستقيمة وخامة تقيلة تعيش، بيليق على كل حاجة.',
    material: 'دنيم قطن', care: 'غسيل بارد مقلوب', modelHeight: 179, modelSize: '34',
    emoji: '👖', colors: [C.navy, C.black], variants: vars(['32', '34', '36'], [C.navy, C.black]),
  },
  // ---- بيانات اختبار أغنى (دفعة فجوات ٣): 18 منتج رجالي إضافي ----
  // القواعد: sales ≤ 40 وcreatedAt ≤ 2026-11-14 عشان مايغيّروش «الأكثر مبيعًا» ولا «وصل حديثًا»؛
  // وبلا كلمة «تيشيرت» في الاسم/الوصف عشان مايكسروش عدّات البحث المثبتة.
  {
    id: '9', slug: 'shirt-linen', sku: 'SH-009', name: 'قميص كتان خفيف', categorySlug: 'men',
    subcategory: 'قمصان', price: 349, sales: 22, createdAt: '2026-11-12',
    description: 'قميص كتان خفيف بيتنفس، مناسب للحر وللخروجات النهارية.',
    material: 'كتان', care: 'غسيل بارد', modelHeight: 178, modelSize: 'L',
    emoji: '👔', colors: [C.black, C.white], variants: vars(['M', 'L', 'XL'], [C.black, C.white], 3),
  },
  {
    id: '10', slug: 'sweat-cotton', sku: 'SW-010', name: 'سويت شيرت قطن', categorySlug: 'men',
    subcategory: 'هودي', price: 449, priceBefore: 549, sales: 31, createdAt: '2026-11-11',
    description: 'سويت شيرت مريح ببطانة خفيفة، للخروج اليومي والجو البارد الخفيف.',
    material: 'قطن ممشط', care: 'غسيل بارد', modelHeight: 176, modelSize: 'L',
    emoji: '🧥', colors: [C.navy, C.black], variants: vars(['M', 'L', 'XL'], [C.navy, C.black]),
  },
  {
    id: '11', slug: 'jacket-jeans', sku: 'JK-011', name: 'جاكيت جينز', categorySlug: 'men',
    subcategory: 'جاكيتات', price: 899, priceBefore: 1099, sales: 18, createdAt: '2026-11-10',
    description: 'جاكيت جينز كلاسيك بقصّة مظبوطة، بيليق فوق أي حاجة.',
    material: 'دنيم', care: 'غسيل بارد مقلوب', modelHeight: 180, modelSize: 'L',
    emoji: '🧥', colors: [C.navy, C.black], variants: vars(['M', 'L', 'XL'], [C.navy, C.black]),
  },
  {
    id: '12', slug: 'pants-fabric', sku: 'PN-012', name: 'بنطلون قماش كلاسيك', categorySlug: 'men',
    subcategory: 'بنطلونات', price: 599, sales: 27, createdAt: '2026-11-09',
    description: 'بنطلون قماش بقصّة مستقيمة، مناسب للشغل والمناسبات.',
    material: 'قماش قطن', care: 'غسيل بارد', modelHeight: 179, modelSize: '34',
    emoji: '👖', colors: [C.black, C.navy], variants: vars(['32', '34', '36'], [C.black, C.navy]),
  },
  {
    id: '13', slug: 'shorts-summer', sku: 'SH-013', name: 'شورت صيفي خفيف', categorySlug: 'men',
    subcategory: 'بنطلونات', price: 249, sales: 12, createdAt: '2026-11-08',
    description: 'شورت خفيف للصيف والبحر، خامة بتنشف بسرعة.',
    material: 'بوليستر خفيف', care: 'غسيل عادي', modelHeight: 178, modelSize: 'L',
    emoji: '🩳', colors: [C.beige, C.black], variants: vars(['M', 'L', 'XL'], [C.beige, C.black], 2),
  },
  {
    id: '14', slug: 'sweater-wool', sku: 'SW-014', name: 'بلوفر صوف ناعم', categorySlug: 'men',
    subcategory: 'هودي', price: 649, sales: 15, createdAt: '2026-11-07',
    description: 'بلوفر صوف ناعم على الجسم، دافي من غير ما يضايق.',
    material: 'صوف أكريليك', care: 'غسيل يدوي بارد', modelHeight: 177, modelSize: 'L',
    emoji: '🧶', colors: [C.beige, C.navy], variants: vars(['M', 'L', 'XL'], [C.beige, C.navy]),
  },
  {
    id: '15', slug: 'cardigan-open', sku: 'CD-015', name: 'كارديجان مفتوح', categorySlug: 'men',
    subcategory: 'جاكيتات', price: 549, sales: 9, createdAt: '2026-11-06',
    description: 'كارديجان مفتوح بجيوب، طبقة عملية فوق أي لبس.',
    material: 'تريكو', care: 'غسيل بارد', modelHeight: 178, modelSize: 'L',
    emoji: '🧥', colors: [C.black, C.beige], variants: vars(['M', 'L', 'XL'], [C.black, C.beige]),
  },
  {
    id: '16', slug: 'shirt-striped', sku: 'SH-016', name: 'قميص مقلم', categorySlug: 'men',
    subcategory: 'قمصان', price: 399, sales: 33, createdAt: '2026-11-05',
    description: 'قميص مقلم بقصّة مريحة، للشغل والخروجات.',
    material: 'قطن', care: 'غسيل بارد', modelHeight: 179, modelSize: 'L',
    emoji: '👔', colors: [C.white, C.navy], variants: vars(['M', 'L', 'XL'], [C.white, C.navy]),
  },
  {
    id: '17', slug: 'pants-sport', sku: 'PN-017', name: 'بنطلون رياضي', categorySlug: 'men',
    subcategory: 'بنطلونات', price: 399, priceBefore: 499, sales: 38, createdAt: '2026-11-04',
    description: 'بنطلون رياضي مريح برباط، للجيم والمشاوير.',
    material: 'قطن وبوليستر', care: 'غسيل عادي', modelHeight: 178, modelSize: 'L',
    emoji: '👖', colors: [C.black, C.navy], variants: vars(['M', 'L', 'XL'], [C.black, C.navy]),
  },
  {
    id: '18', slug: 'jacket-leather', sku: 'JK-018', name: 'جاكيت جلد صناعي', categorySlug: 'men',
    subcategory: 'جاكيتات', price: 1299, sales: 7, createdAt: '2026-11-03',
    description: 'جاكيت جلد صناعي بسوستة، شكل شيك وخامة تقيلة.',
    material: 'جلد صناعي', care: 'مسح بقماشة مبلولة', modelHeight: 180, modelSize: 'L',
    emoji: '🧥', colors: [C.black], variants: vars(['M', 'L', 'XL'], [C.black]),
  },
  {
    id: '19', slug: 'sweatpants', sku: 'PN-019', name: 'سويت بانتس مريح', categorySlug: 'men',
    subcategory: 'بنطلونات', price: 349, sales: 25, createdAt: '2026-11-02',
    description: 'سويت بانتس بجيوب ورباط، راحة طول اليوم.',
    material: 'قطن ممشط', care: 'غسيل بارد', modelHeight: 178, modelSize: 'L',
    emoji: '👖', colors: [C.black, C.navy], variants: vars(['M', 'L', 'XL'], [C.black, C.navy]),
  },
  {
    id: '20', slug: 'shirt-flannel', sku: 'SH-020', name: 'قميص فلانيل', categorySlug: 'men',
    subcategory: 'قمصان', price: 429, sales: 19, createdAt: '2026-11-01',
    description: 'قميص فلانيل دافي، للشتا والخروجات.',
    material: 'فلانيل قطن', care: 'غسيل بارد', modelHeight: 179, modelSize: 'L',
    emoji: '👔', colors: [C.red, C.navy], variants: vars(['M', 'L', 'XL'], [C.red, C.navy]),
  },
  {
    id: '21', slug: 'sweater-turtleneck', sku: 'SW-021', name: 'بلوفر رقبة عالية', categorySlug: 'men',
    subcategory: 'هودي', price: 599, sales: 11, createdAt: '2026-11-13',
    description: 'بلوفر برقبة عالية، دافي وشيك.',
    material: 'صوف أكريليك', care: 'غسيل يدوي بارد', modelHeight: 177, modelSize: 'L',
    emoji: '🧶', colors: [C.black, C.white], variants: vars(['M', 'L', 'XL'], [C.black, C.white]),
  },
  {
    id: '22', slug: 'jacket-bomber', sku: 'JK-022', name: 'جاكيت بومبر', categorySlug: 'men',
    subcategory: 'جاكيتات', price: 999, priceBefore: 1199, sales: 14, createdAt: '2026-11-14',
    description: 'جاكيت بومبر بقصّة عصرية وجيوب جانبية.',
    material: 'نايلون مبطّن', care: 'غسيل بارد', modelHeight: 180, modelSize: 'L',
    emoji: '🧥', colors: [C.navy, C.black], variants: vars(['M', 'L', 'XL'], [C.navy, C.black]),
  },
  {
    id: '23', slug: 'pants-chino', sku: 'PN-023', name: 'بنطلون تشينو', categorySlug: 'men',
    subcategory: 'بنطلونات', price: 649, sales: 29, createdAt: '2026-11-12',
    description: 'بنطلون تشينو بقصّة مظبوطة، للشغل ولكل يوم.',
    material: 'قطن تشينو', care: 'غسيل بارد', modelHeight: 179, modelSize: '34',
    emoji: '👖', colors: [C.beige, C.navy], variants: vars(['32', '34', '36'], [C.beige, C.navy]),
  },
  {
    id: '24', slug: 'shirt-oxford', sku: 'SH-024', name: 'قميص أكسفورد', categorySlug: 'men',
    subcategory: 'قمصان', price: 449, sales: 36, createdAt: '2026-11-11',
    description: 'قميص أكسفورد كلاسيك، خامة محترمة وقصّة مظبوطة.',
    material: 'قطن أكسفورد', care: 'غسيل بارد', modelHeight: 179, modelSize: 'L',
    emoji: '👔', colors: [C.white, C.navy], variants: vars(['M', 'L', 'XL'], [C.white, C.navy]),
  },
  {
    id: '25', slug: 'shorts-sport', sku: 'SH-025', name: 'شورت رياضي', categorySlug: 'men',
    subcategory: 'بنطلونات', price: 299, sales: 21, createdAt: '2026-11-10',
    description: 'شورت رياضي خفيف، للجيم والجري.',
    material: 'بوليستر', care: 'غسيل عادي', modelHeight: 178, modelSize: 'L',
    emoji: '🩳', colors: [C.black, C.navy], variants: vars(['M', 'L', 'XL'], [C.black, C.navy]),
  },
  {
    id: '26', slug: 'vest-light', sku: 'VS-026', name: 'سترة خفيفة', categorySlug: 'men',
    subcategory: 'جاكيتات', price: 499, sales: 6, createdAt: '2026-11-09',
    description: 'سترة خفيفة بسوستة، طبقة عملية للجو المتقلب.',
    material: 'نايلون خفيف', care: 'غسيل بارد', modelHeight: 180, modelSize: 'L',
    emoji: '🧥', colors: [C.beige, C.black], variants: vars(['M', 'L', 'XL'], [C.beige, C.black]),
  },
]

export function productTotalStock(p: Product): number {
  return p.variants.reduce((a, v) => a + v.stock, 0)
}
export function variantPrice(p: Product, v: Variant): number {
  return v.price ?? p.price
}

// جداول مقاسات افتراضية لكل قسم (حزمة 3) — المنتج يقدر يتجاوزها في القاعدة
export const sizeCharts: Record<string, { note: string; rows: Record<string, string>[] }> = {
  men: {
    note: 'قيس الصدر من تحت الإبط وانت واقف طبيعي، والمازورة ماتكونش مشدودة.',
    rows: [
      { 'المقاس': 'M', 'الصدر (سم)': '96', 'الوسط (سم)': '82', 'الطول (سم)': '70' },
      { 'المقاس': 'L', 'الصدر (سم)': '102', 'الوسط (سم)': '88', 'الطول (سم)': '72' },
      { 'المقاس': 'XL', 'الصدر (سم)': '108', 'الوسط (سم)': '94', 'الطول (سم)': '74' },
      { 'المقاس': '2XL', 'الصدر (سم)': '114', 'الوسط (سم)': '100', 'الطول (سم)': '76' },
    ],
  },
  women: {
    note: 'قيسي الصدر من أوسع نقطة، والوسط من أضيق نقطة طبيعية.',
    rows: [
      { 'المقاس': 'S', 'الصدر (سم)': '84', 'الوسط (سم)': '66', 'الطول (سم)': '95' },
      { 'المقاس': 'M', 'الصدر (سم)': '90', 'الوسط (سم)': '72', 'الطول (سم)': '97' },
      { 'المقاس': 'L', 'الصدر (سم)': '96', 'الوسط (سم)': '78', 'الطول (سم)': '99' },
      { 'المقاس': 'XL', 'الصدر (سم)': '102', 'الوسط (سم)': '84', 'الطول (سم)': '101' },
    ],
  },
  kids: {
    note: 'مقاسات الأطفال بالعمر تقريبية — الطول بالسم هو الأدق.',
    rows: [
      { 'المقاس': '4 سنوات', 'الطول (سم)': '104', 'الصدر (سم)': '58' },
      { 'المقاس': '6 سنوات', 'الطول (سم)': '116', 'الصدر (سم)': '62' },
      { 'المقاس': '8 سنوات', 'الطول (سم)': '128', 'الصدر (سم)': '66' },
    ],
  },
}
