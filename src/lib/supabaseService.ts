import { supabase, VEHICLE_PHOTOS_BUCKET } from './supabase'
import { formatVehicleText, sortServicesByDateDesc } from '../data/seedData'

export interface ReminderItem {
  id: string
  title: string
  dueMileage: number
  intervalKm: number
  notes?: string
  status?: string
}

export interface MaintenanceLogRow {
  id: string
  vehicle_id: string
  user_id: string
  service_type: string
  service_date: string
  mileage: number
  cost_usd: number
  workshop: string | null
  notes: string | null
  photo_url: string | null
  created_at: string
}

export interface VehicleRow {
  id: string
  user_id: string
  brand: string
  model: string
  year: number
  vehicle_type: string
  mileage: number
  photo_url: string | null
  plate?: string | null
  color?: string | null
  reminders?: ReminderItem[] | null
  created_at: string
}

function requireClient() {
  if (!supabase) {
    throw new Error('Supabase no está configurado. Revisa tu archivo .env.')
  }
  return supabase
}

function isExternalOrDataUrl(value: string) {
  return (
    value.startsWith('http://') ||
    value.startsWith('https://') ||
    value.startsWith('data:')
  )
}

function dataUrlToBlob(dataUrl: string): { blob: Blob; ext: string; mime: string } {
  const [header, base64 = ''] = dataUrl.split(',')
  const mimeMatch = /data:([^;]+);base64/.exec(header || '')
  const mime = mimeMatch ? mimeMatch[1] : 'image/jpeg'
  const ext = mime.includes('webp') ? 'webp' : mime.includes('png') ? 'png' : 'jpg'
  const binary = atob(base64)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i)
  }
  return { blob: new Blob([bytes], { type: mime }), ext, mime }
}

/**
 * Uploads a compressed data URL image to Storage under <userId>/<folder>/...
 * Returns the storage path (never exposes a secret key).
 */
export async function uploadImageDataUrl(
  userId: string,
  folder: 'vehicles' | 'services',
  dataUrl: string
): Promise<{ path: string; signedUrl: string }> {
  const client = requireClient()
  const { blob, ext, mime } = dataUrlToBlob(dataUrl)
  const fileName = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`
  const path = `${userId}/${folder}/${fileName}`

  const { error } = await client.storage
    .from(VEHICLE_PHOTOS_BUCKET)
    .upload(path, blob, {
      contentType: mime,
      cacheControl: '3600',
      upsert: false,
    })

  if (error) throw error

  const signedUrl = await resolvePhotoUrl(path)
  return { path, signedUrl: signedUrl || '' }
}

export async function removeStoragePhoto(pathOrUrl: string | null | undefined) {
  if (!pathOrUrl || isExternalOrDataUrl(pathOrUrl)) return
  if (!supabase) return
  try {
    await supabase.storage.from(VEHICLE_PHOTOS_BUCKET).remove([pathOrUrl])
  } catch {
    // Non-blocking cleanup
  }
}

export async function resolvePhotoUrl(
  pathOrUrl: string | null | undefined
): Promise<string | null> {
  if (!pathOrUrl) return null
  if (isExternalOrDataUrl(pathOrUrl)) return pathOrUrl
  if (!supabase) return null

  const { data, error } = await supabase.storage
    .from(VEHICLE_PHOTOS_BUCKET)
    .createSignedUrl(pathOrUrl, 60 * 60 * 24) // 24 hours

  if (error || !data?.signedUrl) {
    const pub = supabase.storage
      .from(VEHICLE_PHOTOS_BUCKET)
      .getPublicUrl(pathOrUrl)
    return pub.data?.publicUrl || null
  }
  return data.signedUrl
}

async function resolveSignedUrlMap(paths: string[]): Promise<Record<string, string>> {
  const uniquePaths = Array.from(
    new Set(paths.filter((p) => Boolean(p) && !isExternalOrDataUrl(p)))
  )
  const result: Record<string, string> = {}
  if (uniquePaths.length === 0 || !supabase) return result

  const { data, error } = await supabase.storage
    .from(VEHICLE_PHOTOS_BUCKET)
    .createSignedUrls(uniquePaths, 60 * 60 * 24)

  if (!error && Array.isArray(data)) {
    data.forEach((entry) => {
      if (entry.path && entry.signedUrl) {
        result[entry.path] = entry.signedUrl
      }
    })
    return result
  }

  // Fallback per item (handles public buckets cleanly)
  await Promise.all(
    uniquePaths.map(async (p) => {
      const resolved = await resolvePhotoUrl(p)
      if (resolved) result[p] = resolved
    })
  )
  return result
}

export async function fetchUserGarage(userId: string) {
  const client = requireClient()

  const [{ data: vehicleRows, error: vehErr }, { data: logRows, error: logErr }] =
    await Promise.all([
      client
        .from('vehicles')
        .select('*')
        .eq('user_id', userId)
        .order('created_at', { ascending: true }),
      client
        .from('maintenance_logs')
        .select('*')
        .eq('user_id', userId)
        .order('service_date', { ascending: false }),
    ])

  if (vehErr) throw vehErr
  if (logErr) throw logErr

  const vehiclesList = (vehicleRows || []) as VehicleRow[]
  const logsList = (logRows || []) as MaintenanceLogRow[]

  const allPaths: string[] = []
  vehiclesList.forEach((v) => {
    if (v.photo_url) allPaths.push(v.photo_url)
  })
  logsList.forEach((l) => {
    if (l.photo_url) allPaths.push(l.photo_url)
  })

  const signedMap = await resolveSignedUrlMap(allPaths)

  const logsByVehicle = new Map<string, ReturnType<typeof mapLogRow>[]>()
  logsList.forEach((row) => {
    const mapped = mapLogRow(row, signedMap)
    const existing = logsByVehicle.get(row.vehicle_id) || []
    existing.push(mapped)
    logsByVehicle.set(row.vehicle_id, existing)
  })

  return vehiclesList.map((row) => ({
    id: row.id,
    brand: formatVehicleText(row.brand),
    model: formatVehicleText(row.model),
    year: row.year,
    vehicleType: row.vehicle_type || 'sedan',
    mileage: row.mileage || 0,
    plate: row.plate || '',
    color: row.color || '',
    photoPath: row.photo_url || null,
    photoDataUrl: row.photo_url
      ? signedMap[row.photo_url] || (isExternalOrDataUrl(row.photo_url) ? row.photo_url : null)
      : null,
    reminders: Array.isArray(row.reminders) ? row.reminders : [],
    history: sortServicesByDateDesc(logsByVehicle.get(row.id) || []),
  }))
}

function mapLogRow(row: MaintenanceLogRow, signedMap: Record<string, string>) {
  const photoUrl = row.photo_url
    ? signedMap[row.photo_url] || (isExternalOrDataUrl(row.photo_url) ? row.photo_url : null)
    : null
  return {
    id: row.id,
    service: row.service_type,
    date: row.service_date,
    mileage: row.mileage || 0,
    costUsd: Number(row.cost_usd) || 0,
    workshop: row.workshop || '',
    notes: row.notes || '',
    photoPath: row.photo_url || null,
    photoDataUrl: photoUrl,
  }
}

export async function createVehicleInCloud(
  userId: string,
  payload: {
    brand: string
    model: string
    year: number
    vehicleType: string
    mileage: number
    plate?: string
    color?: string
    photoDataUrl?: string | null
    reminders?: ReminderItem[]
  }
) {
  const client = requireClient()
  let photoPath: string | null = null
  let resolvedPhotoUrl: string | null = null

  if (payload.photoDataUrl && payload.photoDataUrl.startsWith('data:')) {
    const uploaded = await uploadImageDataUrl(userId, 'vehicles', payload.photoDataUrl)
    photoPath = uploaded.path
    resolvedPhotoUrl = uploaded.signedUrl
  }

  const { data, error } = await client
    .from('vehicles')
    .insert({
      user_id: userId,
      brand: formatVehicleText(payload.brand),
      model: formatVehicleText(payload.model),
      year: payload.year,
      vehicle_type: payload.vehicleType || 'sedan',
      mileage: payload.mileage,
      plate: payload.plate || '',
      color: payload.color || '',
      photo_url: photoPath,
      reminders: payload.reminders || [],
    })
    .select('*')
    .single()

  if (error) throw error

  const row = data as VehicleRow
  return {
    id: row.id,
    brand: formatVehicleText(row.brand),
    model: formatVehicleText(row.model),
    year: row.year,
    vehicleType: row.vehicle_type || 'sedan',
    mileage: row.mileage || 0,
    plate: row.plate || '',
    color: row.color || '',
    photoPath: row.photo_url || null,
    photoDataUrl: resolvedPhotoUrl,
    reminders: Array.isArray(row.reminders) ? row.reminders : [],
    history: [],
  }
}

export async function updateVehicleInCloud(
  vehicleId: string,
  patch: Partial<{
    mileage: number
    vehicle_type: string
    photo_url: string | null
    reminders: ReminderItem[]
  }>
) {
  const client = requireClient()
  const { error } = await client
    .from('vehicles')
    .update(patch)
    .eq('id', vehicleId)
  if (error) throw error
}

export async function deleteVehicleInCloud(
  vehicleId: string,
  photoPathsToRemove: (string | null | undefined)[] = []
) {
  const client = requireClient()
  const { error } = await client.from('vehicles').delete().eq('id', vehicleId)
  if (error) throw error

  await Promise.all(photoPathsToRemove.map((p) => removeStoragePhoto(p)))
}

export async function createMaintenanceLogInCloud(
  userId: string,
  vehicleId: string,
  entry: {
    service: string
    date: string
    mileage: number
    costUsd: number
    workshop: string
    notes: string
    photoDataUrl?: string | null
  }
) {
  const client = requireClient()
  let photoPath: string | null = null
  let resolvedPhotoUrl: string | null = null

  if (entry.photoDataUrl && entry.photoDataUrl.startsWith('data:')) {
    const uploaded = await uploadImageDataUrl(userId, 'services', entry.photoDataUrl)
    photoPath = uploaded.path
    resolvedPhotoUrl = uploaded.signedUrl
  }

  const { data, error } = await client
    .from('maintenance_logs')
    .insert({
      vehicle_id: vehicleId,
      user_id: userId,
      service_type: entry.service,
      service_date: entry.date,
      mileage: entry.mileage,
      cost_usd: entry.costUsd || 0,
      workshop: entry.workshop || '',
      notes: entry.notes || '',
      photo_url: photoPath,
    })
    .select('*')
    .single()

  if (error) throw error

  const row = data as MaintenanceLogRow
  return {
    id: row.id,
    service: row.service_type,
    date: row.service_date,
    mileage: row.mileage || 0,
    costUsd: Number(row.cost_usd) || 0,
    workshop: row.workshop || '',
    notes: row.notes || '',
    photoPath: row.photo_url || null,
    photoDataUrl: resolvedPhotoUrl,
  }
}

export async function deleteMaintenanceLogInCloud(
  logId: string,
  photoPath?: string | null
) {
  const client = requireClient()
  const { error } = await client.from('maintenance_logs').delete().eq('id', logId)
  if (error) throw error
  await removeStoragePhoto(photoPath)
}

export async function migrateLocalVehiclesToCloud(
  userId: string,
  localVehicles: Array<{
    brand: string
    model: string
    year: number
    vehicleType?: string
    mileage: number
    plate?: string
    color?: string
    photoDataUrl?: string | null
    reminders?: ReminderItem[]
    history?: Array<{
      service: string
      date: string
      mileage: number
      costUsd?: number
      workshop?: string
      notes?: string
      photoDataUrl?: string | null
    }>
  }>
) {
  for (const veh of localVehicles) {
    const created = await createVehicleInCloud(userId, {
      brand: veh.brand,
      model: veh.model,
      year: veh.year,
      vehicleType: veh.vehicleType || 'sedan',
      mileage: veh.mileage || 0,
      plate: veh.plate || '',
      color: veh.color || '',
      photoDataUrl: veh.photoDataUrl || null,
      reminders: veh.reminders || [],
    })

    const logs = veh.history || []
    for (const log of logs) {
      await createMaintenanceLogInCloud(userId, created.id, {
        service: log.service,
        date: log.date,
        mileage: log.mileage || 0,
        costUsd: Number(log.costUsd) || 0,
        workshop: log.workshop || '',
        notes: log.notes || '',
        photoDataUrl: log.photoDataUrl || null,
      })
    }
  }
}
