export const STORAGE_KEY = 'garaje_virtual_data_v1'

export const COMMON_SERVICES = [
  { name: 'Cambio de aceite y filtro', defaultIntervalKm: 5000 },
  { name: 'Rotación de cauchos', defaultIntervalKm: 10000 },
  { name: 'Alineación y balanceo', defaultIntervalKm: 10000 },
  { name: 'Revisión de pastillas de freno', defaultIntervalKm: 15000 },
  { name: 'Cambio de filtro de aire', defaultIntervalKm: 15000 },
  { name: 'Cambio de filtro de gasolina', defaultIntervalKm: 20000 },
  { name: 'Cambio de bujías', defaultIntervalKm: 30000 },
  { name: 'Revisión de batería y alternador', defaultIntervalKm: 20000 },
  { name: 'Correa de tiempo', defaultIntervalKm: 60000 },
  { name: 'Servicio de aire acondicionado', defaultIntervalKm: 25000 },
  { name: 'Renovación de RCV', defaultIntervalKm: 0 },
  { name: 'Otro servicio', defaultIntervalKm: 5000 },
]

export function createSeedData() {
  return {
    selectedVehicleId: 'veh-corolla-2009',
    vehicles: [
      {
        id: 'veh-corolla-2009',
        brand: 'Toyota',
        model: 'Corolla',
        year: 2009,
        mileage: 145000,
        plate: 'AB123CD',
        color: 'Plateado',
        vehicleType: 'sedan',
        photoDataUrl: null,
        reminders: [
          {
            id: 'rem-oil-1',
            title: 'Cambio de aceite y filtro',
            dueMileage: 145500,
            intervalKm: 5000,
            notes: 'Aceite 10W-30 semi-sintético recomendado',
            status: 'upcoming',
          },
          {
            id: 'rem-tires-1',
            title: 'Rotación de cauchos',
            dueMileage: 144000,
            intervalKm: 10000,
            notes: 'Aprovechar de revisar presión y desgaste parejo',
            status: 'pending',
          },
          {
            id: 'rem-brakes-1',
            title: 'Revisión de pastillas de freno',
            dueMileage: 149500,
            intervalKm: 15000,
            notes: 'Revisar discos delanteros y liga de frenos',
            status: 'scheduled',
          },
          {
            id: 'rem-align-1',
            title: 'Alineación y balanceo',
            dueMileage: 151000,
            intervalKm: 10000,
            notes: 'Recomendado después de la rotación de cauchos',
            status: 'scheduled',
          },
        ],
        history: [
          {
            id: 'srv-1',
            service: 'Cambio de aceite y filtro',
            date: '2026-09-14',
            mileage: 140500,
            workshop: 'Lubricentro Los Palos Grandes',
            costUsd: 48,
            notes: 'Se usó aceite 10W-30 y filtro original.',
          },
          {
            id: 'srv-2',
            service: 'Alineación y balanceo',
            date: '2026-07-03',
            mileage: 138200,
            workshop: 'Cauchera El Rosal',
            costUsd: 30,
            notes: 'Tren delantero en buen estado.',
          },
          {
            id: 'srv-3',
            service: 'Revisión de batería y alternador',
            date: '2026-04-18',
            mileage: 134900,
            workshop: 'Auto Eléctrico San Martín',
            costUsd: 115,
            notes: 'Se instaló batería nueva con 12 meses de garantía.',
          },
          {
            id: 'srv-4',
            service: 'Cambio de filtro de aire',
            date: '2026-01-22',
            mileage: 131000,
            workshop: 'Taller Mecánico La Florida',
            costUsd: 22,
            notes: 'Limpieza preventiva de cuerpo de aceleración.',
          },
        ],
      },
    ],
  }
}

const KNOWN_VEHICLE_TOKENS = {
  jac: 'JAC',
  jmc: 'JMC',
  bmw: 'BMW',
  gmc: 'GMC',
  qq: 'QQ',
  rav4: 'RAV4',
  'cr-v': 'CR-V',
  'hr-v': 'HR-V',
  'bt-50': 'BT-50',
  'cx-5': 'CX-5',
  'cx-7': 'CX-7',
  'cx-9': 'CX-9',
  'cx-30': 'CX-30',
  's-presso': 'S-Presso',
  'd-max': 'D-Max',
  'h-1': 'H-1',
  i10: 'i10',
  ecosport: 'EcoSport',
  crossfox: 'CrossFox',
  spacefox: 'SpaceFox',
  trailblazer: 'TrailBlazer',
  asx: 'ASX',
  apv: 'APV',
  zna: 'ZNA',
  glx: 'GLX',
  ltz: 'LTZ',
  xlt: 'XLT',
  xli: 'XLI',
  gli: 'GLI',
  gti: 'GTI',
}

/**
 * Ensures brand and model names always start with an uppercase letter per word
 * while preserving well-known automotive acronyms and model codes.
 */
export function formatVehicleText(value) {
  if (typeof value !== 'string') return ''
  const cleaned = value.trim().replace(/\s+/g, ' ')
  if (!cleaned) return ''

  return cleaned
    .split(' ')
    .map((word) => {
      const lower = word.toLowerCase()
      if (KNOWN_VEHICLE_TOKENS[lower]) return KNOWN_VEHICLE_TOKENS[lower]

      // Keep hyphenated model codes cleanly capitalized on each segment
      if (word.includes('-')) {
        return word
          .split('-')
          .map((part) => {
            if (!part) return part
            const pLower = part.toLowerCase()
            if (KNOWN_VEHICLE_TOKENS[pLower]) return KNOWN_VEHICLE_TOKENS[pLower]
            if (/\d/.test(part)) return part.toUpperCase()
            return pLower.charAt(0).toUpperCase() + pLower.slice(1)
          })
          .join('-')
      }

      // Alphanumeric model codes like T6, JS4, S30, L200, X1
      if (/\d/.test(word) && /^[a-z0-9]+$/i.test(word)) {
        return word.toUpperCase()
      }

      return lower.charAt(0).toUpperCase() + lower.slice(1)
    })
    .join(' ')
}

export function loadGarageData() {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) return createSeedData()
    const parsed = JSON.parse(raw)
    if (!parsed || !Array.isArray(parsed.vehicles) || parsed.vehicles.length === 0) {
      return createSeedData()
    }

    const normalizedVehicles = parsed.vehicles.map((vehicle) => ({
      ...vehicle,
      brand: formatVehicleText(vehicle.brand),
      model: formatVehicleText(vehicle.model),
      vehicleType: vehicle.vehicleType || 'sedan',
      photoDataUrl: vehicle.photoDataUrl || null,
      reminders: Array.isArray(vehicle.reminders) ? vehicle.reminders : [],
      history: Array.isArray(vehicle.history)
        ? sortServicesByDateDesc(vehicle.history)
        : [],
    }))

    const hasSelected = normalizedVehicles.some(
      (v) => v.id === parsed.selectedVehicleId
    )

    return {
      ...parsed,
      selectedVehicleId: hasSelected
        ? parsed.selectedVehicleId
        : normalizedVehicles[0].id,
      vehicles: normalizedVehicles,
    }
  } catch {
    return createSeedData()
  }
}

export function saveGarageData(data) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data))
    return { ok: true }
  } catch (err) {
    const isQuota =
      err?.name === 'QuotaExceededError' ||
      err?.name === 'NS_ERROR_DOM_QUOTA_REACHED' ||
      err?.code === 22
    return { ok: false, error: isQuota ? 'quota' : 'unknown' }
  }
}

export function formatKm(value) {
  const num = Number(value) || 0
  return `${new Intl.NumberFormat('es-VE').format(Math.round(num))} km`
}

export function formatNumber(value) {
  const num = Number(value) || 0
  return new Intl.NumberFormat('es-VE').format(Math.round(num))
}

export function formatUsd(value) {
  const num = Number(value)
  if (!num || Number.isNaN(num)) return null
  return `$${new Intl.NumberFormat('es-VE', {
    minimumFractionDigits: num % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(num)}`
}

/**
 * Parses either ISO (YYYY-MM-DD) or LATAM (DD/MM/YYYY) date strings into a local Date.
 */
export function parseDateParts(value) {
  if (!value || typeof value !== 'string') return null
  const trimmed = value.trim()

  // ISO format: YYYY-MM-DD
  const isoMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed)
  if (isoMatch) {
    const year = Number(isoMatch[1])
    const month = Number(isoMatch[2])
    const day = Number(isoMatch[3])
    if (isValidCalendarDate(year, month, day)) {
      return { year, month, day }
    }
    return null
  }

  // LATAM format: DD/MM/YYYY
  const latamMatch = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(trimmed)
  if (latamMatch) {
    const day = Number(latamMatch[1])
    const month = Number(latamMatch[2])
    const year = Number(latamMatch[3])
    if (isValidCalendarDate(year, month, day)) {
      return { year, month, day }
    }
    return null
  }

  return null
}

function isValidCalendarDate(year, month, day) {
  if (year < 1900 || year > 2100 || month < 1 || month > 12 || day < 1 || day > 31) {
    return false
  }
  const check = new Date(year, month - 1, day)
  return (
    check.getFullYear() === year &&
    check.getMonth() === month - 1 &&
    check.getDate() === day
  )
}

/**
 * Formats any stored date string strictly as DD/MM/AAAA (LATAM).
 */
export function formatDate(dateStr) {
  if (!dateStr) return 'Sin fecha'
  const parts = parseDateParts(dateStr)
  if (!parts) return dateStr
  const dd = String(parts.day).padStart(2, '0')
  const mm = String(parts.month).padStart(2, '0')
  return `${dd}/${mm}/${parts.year}`
}

/**
 * Converts YYYY-MM-DD to DD/MM/AAAA for display inside inputs.
 */
export function isoToLatam(isoDate) {
  const parts = parseDateParts(isoDate)
  if (!parts) return ''
  return `${String(parts.day).padStart(2, '0')}/${String(parts.month).padStart(2, '0')}/${parts.year}`
}

/**
 * Validates and converts DD/MM/AAAA to ISO YYYY-MM-DD for reliable storage/sorting.
 * Returns null if invalid.
 */
export function latamToIso(latamDate) {
  const parts = parseDateParts(latamDate)
  if (!parts) return null
  return `${parts.year}-${String(parts.month).padStart(2, '0')}-${String(parts.day).padStart(2, '0')}`
}

/**
 * Converts any date string into a numeric timestamp for chronological sorting.
 */
export function parseDateToTimestamp(dateStr) {
  const parts = parseDateParts(dateStr)
  if (!parts) return 0
  return new Date(parts.year, parts.month - 1, parts.day).getTime()
}

/**
 * Returns a new array sorted strictly by service date descending (newest first).
 * Ties on the same date break by mileage descending.
 */
export function sortServicesByDateDesc(services) {
  if (!Array.isArray(services)) return []
  return [...services].sort((a, b) => {
    const timeDiff = parseDateToTimestamp(b.date) - parseDateToTimestamp(a.date)
    if (timeDiff !== 0) return timeDiff
    return (Number(b.mileage) || 0) - (Number(a.mileage) || 0)
  })
}

export function getTodayIso() {
  const now = new Date()
  const year = now.getFullYear()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export function getTodayLatam() {
  return isoToLatam(getTodayIso())
}

/**
 * Evaluates a reminder relative to the vehicle's current mileage.
 */
export function evaluateReminder(reminder, currentMileage) {
  const diff = reminder.dueMileage - currentMileage
  const interval = reminder.intervalKm || 5000

  if (reminder.status === 'pending' && diff <= 0) {
    return {
      level: 'overdue',
      label: 'Pendiente',
      detail: `Vencido hace ${formatKm(Math.abs(diff))}`,
      diff,
      progress: 100,
    }
  }

  if (diff <= 0) {
    return {
      level: 'overdue',
      label: 'Pendiente',
      detail: diff === 0 ? 'Toca ahora mismo' : `Vencido hace ${formatKm(Math.abs(diff))}`,
      diff,
      progress: 100,
    }
  }

  if (diff <= 1500) {
    const progress = Math.min(96, Math.max(15, Math.round(((interval - diff) / interval) * 100)))
    return {
      level: 'soon',
      label: 'Próximo',
      detail: `En ${formatKm(diff)}`,
      diff,
      progress,
    }
  }

  const progress = Math.min(85, Math.max(8, Math.round(((interval - diff) / interval) * 100)))
  return {
    level: 'ok',
    label: 'Programado',
    detail: `En ${formatKm(diff)}`,
    diff,
    progress,
  }
}

export function generateId(prefix = 'id') {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`
}
