// رقم واتساب المتجر: قرار المالك 2026-12-07 إن القيمة الافتراضية تبقى وهمية باين
// إنها وهمية («00») لحد ما رقم حقيقي يتحدد. وأي قيمة مش رقم دولي معقول = مفيش
// زرار واتساب في الواجهة خالص (زرار مش موجود أنضف من زرار بيوصل لحد غلط).
export const STORE_WHATSAPP_PLACEHOLDER = '00'

// الرقم الوهمي القديم اللي كان في الكود — بيتعامل معاه كـplaceholder برضه
const LEGACY_PLACEHOLDER = '201001234567'

export function isStoreWhatsApp(number: string | null | undefined): boolean {
  const digits = (number ?? '').replace(/\D/g, '')
  if (digits.length < 10 || digits.length > 15) return false
  if (/^0+$/.test(digits)) return false
  if (digits === LEGACY_PLACEHOLDER) return false
  return true
}

export function storeWhatsAppHref(number: string | null | undefined, message?: string): string | null {
  if (!isStoreWhatsApp(number)) return null
  const digits = (number ?? '').replace(/\D/g, '')
  return `https://wa.me/${digits}${message ? `?text=${encodeURIComponent(message)}` : ''}`
}
