import { useState, type ReactNode } from 'react'
import { sendMagicLink, signOutAdmin, useAdminState } from '../lib/auth'

// بوابة على كل مسارات /admin.
// - مفيش قاعدة متوصلة: وضع ديمو — البيانات محلية على الجهاز، والبوابة بتوضح كده.
// - فيه قاعدة: مفيش دخول = شاشة ماجيك لينك، ودخلان مش أدمن = رسالة رفض.
export default function AdminGate({ children }: { children: ReactNode }) {
  const state = useAdminState()
  const [email, setEmail] = useState('')
  const [msg, setMsg] = useState<string | null>(null)
  const [err, setErr] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  if (state.status === 'no-db') {
    return (
      <>
        <p className="f-error">
          وضع ديمو: مفيش قاعدة بيانات متوصلة. لوحة التحكم دي بتقرا وتكتب على المتصفح ده بس —
          مش بيانات المتجر الحقيقية. أول ما القاعدة تتوصل، الصفحة دي هتطلب دخول أدمن.
        </p>
        {children}
      </>
    )
  }

  if (state.status === 'loading') {
    return <main className="empty"><p>بنشوف الجلسة…</p></main>
  }

  if (state.status === 'signed-out') {
    const submit = async () => {
      if (busy) return
      setBusy(true)
      setErr(null)
      setMsg(null)
      const r = await sendMagicLink(email)
      setBusy(false)
      if (r.ok) setMsg('بعتنالك لينك دخول على الإيميل ده. افتحه وهترجع هنا لوحدك.')
      else setErr(r.error)
    }
    return (
      <main className="empty">
        <h1 className="page-title">دخول لوحة التحكم</h1>
        <p className="hint">الدخول بماجيك لينك على إيميل الأدمن — مفيش باسورد.</p>
        <form
          onSubmit={(e) => {
            e.preventDefault()
            void submit()
          }}
        >
          <label className="f-field">
            إيميل الأدمن
            <input
              type="email"
              dir="ltr"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="email"
            />
          </label>
          {err && <div className="f-error">{err}</div>}
          {msg && <p className="hint">{msg}</p>}
          <button type="submit" className="cta-btn block" disabled={busy}>
            {busy ? 'بنبعت…' : 'ابعتلي لينك الدخول'}
          </button>
        </form>
        <a className="cta" href="/">ارجع للمتجر</a>
      </main>
    )
  }

  if (state.status === 'not-admin') {
    return (
      <main className="empty">
        <h1 className="page-title">الحساب ده مش أدمن</h1>
        <p className="hint">{state.email} داخل، بس مش عنده صلاحية أدمن على المتجر.</p>
        <button type="button" className="cta-btn" onClick={() => void signOutAdmin()}>
          خروج
        </button>
      </main>
    )
  }

  return (
    <>
      <p className="hint">
        داخل كأدمن: <span dir="ltr">{state.email}</span>{' '}
        <button type="button" className="link-btn" onClick={() => void signOutAdmin()}>
          خروج
        </button>
      </p>
      {children}
    </>
  )
}
