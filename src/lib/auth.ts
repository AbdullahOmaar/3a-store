import { useEffect, useState } from 'react'
import { supabase } from './supabase'

// بوابة الأدمن: الجلسة من Supabase Auth، والصلاحية من profiles.role = 'admin'
// (نفس اللي بتقراه سياسات RLS في القاعدة — مفيش تعريف تاني للصلاحية في الفرونت).
export type AdminState =
  | { status: 'no-db' }
  | { status: 'loading' }
  | { status: 'signed-out' }
  | { status: 'not-admin'; email: string | null }
  | { status: 'admin'; email: string | null }

export async function sendMagicLink(email: string): Promise<{ ok: true } | { ok: false; error: string }> {
  const sb = supabase
  if (!sb) return { ok: false, error: 'مفيش قاعدة بيانات متوصلة — بوابة الأدمن محتاجة Supabase' }
  const { error } = await sb.auth.signInWithOtp({
    email: email.trim(),
    options: { emailRedirectTo: `${location.origin}/admin` },
  })
  if (error) return { ok: false, error: error.message }
  return { ok: true }
}

export async function signOutAdmin(): Promise<void> {
  await supabase?.auth.signOut()
}

export function useAdminState(): AdminState {
  const [state, setState] = useState<AdminState>(supabase ? { status: 'loading' } : { status: 'no-db' })

  useEffect(() => {
    const sb = supabase
    if (!sb) return
    let alive = true
    const check = async () => {
      const { data } = await sb.auth.getSession()
      const user = data.session?.user ?? null
      if (!alive) return
      if (!user) {
        setState({ status: 'signed-out' })
        return
      }
      const { data: prof, error } = await sb
        .from('profiles')
        .select('role')
        .eq('id', user.id)
        .maybeSingle()
      if (!alive) return
      if (error || prof?.role !== 'admin') setState({ status: 'not-admin', email: user.email ?? null })
      else setState({ status: 'admin', email: user.email ?? null })
    }
    void check()
    const { data: sub } = sb.auth.onAuthStateChange(() => {
      void check()
    })
    return () => {
      alive = false
      sub.subscription.unsubscribe()
    }
  }, [])

  return state
}
