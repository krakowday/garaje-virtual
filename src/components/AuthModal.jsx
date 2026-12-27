import { useState, useEffect } from 'react'
import {
  X,
  Mail,
  Lock,
  Eye,
  EyeOff,
  ShieldCheck,
  Loader2,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react'
import { supabase, isSupabaseConfigured } from '../lib/supabase'

function translateAuthError(message = '') {
  const lower = message.toLowerCase()
  if (lower.includes('invalid login credentials')) {
    return 'Correo o contraseña incorrectos. Verifica tus datos.'
  }
  if (lower.includes('email not confirmed')) {
    return 'Tu correo aún no ha sido confirmado. Revisa tu bandeja de entrada o spam.'
  }
  if (lower.includes('user already registered')) {
    return 'Ya existe una cuenta registrada con ese correo. Intenta iniciar sesión.'
  }
  if (lower.includes('password should be at least')) {
    return 'La contraseña debe tener al menos 6 caracteres.'
  }
  if (lower.includes('rate limit')) {
    return 'Demasiados intentos seguidos. Espera un momento e intenta nuevamente.'
  }
  if (lower.includes('invalid email')) {
    return 'Ingresa un correo electrónico válido.'
  }
  return message || 'No se pudo completar la operación. Intenta de nuevo.'
}

export default function AuthModal({ isOpen, onClose, onAuthSuccess }) {
  const [mode, setMode] = useState('login')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [successMsg, setSuccessMsg] = useState('')

  useEffect(() => {
    if (!isOpen) return
    setError('')
    setSuccessMsg('')
    setPassword('')
  }, [isOpen, mode])

  useEffect(() => {
    if (!isOpen) return
    const handleKey = (e) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [isOpen, onClose])

  if (!isOpen) return null

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setSuccessMsg('')

    if (!isSupabaseConfigured || !supabase) {
      setError(
        'Falta configurar VITE_SUPABASE_URL y VITE_SUPABASE_ANON_KEY en el archivo .env.'
      )
      return
    }

    const cleanEmail = email.trim()
    if (!cleanEmail || !cleanEmail.includes('@')) {
      setError('Por favor ingresa un correo electrónico válido.')
      return
    }
    if (password.length < 6) {
      setError('La contraseña debe tener al menos 6 caracteres.')
      return
    }

    setLoading(true)
    try {
      if (mode === 'login') {
        const { data, error: authErr } = await supabase.auth.signInWithPassword({
          email: cleanEmail,
          password,
        })
        if (authErr) throw authErr
        if (onAuthSuccess && data.user) onAuthSuccess(data.user)
        onClose()
      } else {
        const { data, error: authErr } = await supabase.auth.signUp({
          email: cleanEmail,
          password,
        })
        if (authErr) throw authErr

        if (data.session && data.user) {
          if (onAuthSuccess) onAuthSuccess(data.user)
          onClose()
        } else {
          setSuccessMsg(
            '¡Cuenta creada! Revisa tu correo electrónico para confirmarla y luego inicia sesión.'
          )
          setPassword('')
        }
      }
    } catch (err) {
      setError(translateAuthError(err?.message))
    } finally {
      setLoading(false)
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 px-4 py-6 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="mx-auto max-h-[90dvh] w-full max-w-md overflow-y-auto overflow-x-hidden rounded-3xl bg-white shadow-2xl animate-modal-in"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header matching dark vehicle card aesthetic */}
        <div className="relative bg-slate-900 p-5 text-white sm:p-6">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-emerald-500/20 text-emerald-400 ring-1 ring-emerald-400/30">
                <ShieldCheck className="h-5 w-5" />
              </div>
              <div>
                <h2 id="auth-modal-title" className="text-lg font-extrabold">
                  {mode === 'login' ? 'Iniciar sesión' : 'Crear cuenta'}
                </h2>
                <p className="text-xs text-slate-300">
                  Sincroniza tu Garaje Virtual y tus fotos en la nube
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar"
              className="cursor-pointer rounded-xl p-2 text-slate-400 transition hover:bg-white/10 hover:text-white"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          {/* Mode tabs */}
          <div className="mt-4 grid grid-cols-2 gap-1.5 rounded-2xl bg-white/10 p-1">
            <button
              type="button"
              onClick={() => setMode('login')}
              className={`cursor-pointer rounded-xl py-2 text-xs font-bold transition ${
                mode === 'login'
                  ? 'bg-emerald-500 text-slate-950 shadow-xs'
                  : 'text-slate-200 hover:text-white'
              }`}
            >
              Iniciar sesión
            </button>
            <button
              type="button"
              onClick={() => setMode('signup')}
              className={`cursor-pointer rounded-xl py-2 text-xs font-bold transition ${
                mode === 'signup'
                  ? 'bg-emerald-500 text-slate-950 shadow-xs'
                  : 'text-slate-200 hover:text-white'
              }`}
            >
              Registrarme
            </button>
          </div>
        </div>

        {/* Form body */}
        <form onSubmit={handleSubmit} className="space-y-4 p-5 sm:p-6">
          <div>
            <label
              htmlFor="auth-email"
              className="mb-1.5 block text-xs font-semibold text-slate-700"
            >
              Correo electrónico
            </label>
            <div className="relative">
              <Mail className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                id="auth-email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value)
                  setError('')
                }}
                placeholder="tu@correo.com"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pr-3.5 pl-10 text-sm text-slate-900 placeholder:text-slate-400 outline-none transition focus:border-emerald-500 focus:bg-white focus:ring-2 focus:ring-emerald-500/20"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="auth-password"
              className="mb-1.5 block text-xs font-semibold text-slate-700"
            >
              Contraseña
            </label>
            <div className="relative">
              <Lock className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                id="auth-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete={
                  mode === 'login' ? 'current-password' : 'new-password'
                }
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value)
                  setError('')
                }}
                placeholder="Mínimo 6 caracteres"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pr-11 pl-10 text-sm text-slate-900 placeholder:text-slate-400 outline-none transition focus:border-emerald-500 focus:bg-white focus:ring-2 focus:ring-emerald-500/20"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={
                  showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'
                }
                className="absolute top-1/2 right-2.5 -translate-y-1/2 cursor-pointer rounded-lg p-1.5 text-slate-400 transition hover:text-slate-700"
              >
                {showPassword ? (
                  <EyeOff className="h-4 w-4" />
                ) : (
                  <Eye className="h-4 w-4" />
                )}
              </button>
            </div>
          </div>

          {error && (
            <div className="flex items-start gap-2 rounded-xl bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700 ring-1 ring-rose-200">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {successMsg && (
            <div className="flex items-start gap-2 rounded-xl bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-800 ring-1 ring-emerald-200">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
              <span>{successMsg}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-2xl bg-slate-900 px-4 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-slate-800 disabled:opacity-60"
          >
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin text-emerald-400" />
                {mode === 'login' ? 'Ingresando...' : 'Creando cuenta...'}
              </>
            ) : mode === 'login' ? (
              'Entrar a mi garaje'
            ) : (
              'Crear mi cuenta'
            )}
          </button>

          <p className="text-center text-[11px] text-slate-500">
            Tu garaje y tus fotos son privados: solo tú puedes verlos y editarlos.
          </p>
        </form>
      </div>
    </div>
  )
}
