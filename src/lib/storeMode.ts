import { useEffect, useState } from 'react'
import { supabase } from './supabase'

// مفتاح واحد بيحوّل المتجر من «ديمو» لـ«بيع»:
//   select public.set_store_mode('live');   -- أو 'demo'
// في وضع البيع: بانر الديمو وشارة «تجريبي» بيختفوا، وطلب العرض المزروع (1001) مابيتعرضش.
export type StoreMode = 'demo' | 'live'

let cached: StoreMode | null = null
let pending: Promise<StoreMode> | null = null

export function getStoreMode(): StoreMode {
  return cached ?? 'demo'
}

export async function loadStoreMode(): Promise<StoreMode> {
  if (cached) return cached
  if (pending) return pending
  const sb = supabase
  if (!sb) {
    cached = 'demo'
    return 'demo'
  }
  pending = (async () => {
    try {
      const { data, error } = await sb.rpc('store_mode')
      const mode: StoreMode = !error && data === 'live' ? 'live' : 'demo'
      cached = mode
      return mode
    } catch {
      cached = 'demo'
      return 'demo' as StoreMode
    }
  })()
  return pending
}

export function useStoreMode(): StoreMode {
  const [mode, setMode] = useState<StoreMode>(getStoreMode())
  useEffect(() => {
    let alive = true
    void loadStoreMode().then((m) => {
      if (alive) setMode(m)
    })
    return () => {
      alive = false
    }
  }, [])
  return mode
}
