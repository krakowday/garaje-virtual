import { createClient, type SupabaseClient } from '@supabase/supabase-js'

const supabaseUrl = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim() || ''
const supabaseAnonKey =
  (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim() || ''

const isSecretKey =
  supabaseAnonKey.startsWith('sb_secret_') ||
  supabaseAnonKey.toLowerCase().includes('service_role')

if (isSecretKey) {
  console.error(
    '[Garaje Virtual] Se detectó una clave secreta en VITE_SUPABASE_ANON_KEY. Usa únicamente tu Publishable key / anon key en el frontend.'
  )
}

export const VEHICLE_PHOTOS_BUCKET = 'vehiculos-fotos'

export const isSupabaseConfigured = Boolean(
  supabaseUrl && supabaseAnonKey && supabaseUrl.startsWith('https://') && !isSecretKey
)

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    })
  : null
