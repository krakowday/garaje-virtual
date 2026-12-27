// Supabase Edge Function: parse-service
// Pega este archivo completo en: Supabase Dashboard -> Edge Functions -> parse-service -> index.ts
// Secrets requeridos en Supabase Dashboard -> Edge Functions -> Secrets:
//   - GEMINI_API_KEY (obligatorio)
//   - GEMINI_MODEL   (opcional; por defecto usa "gemini-3.5-flash-lite")

const CORS_HEADERS: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

const ALLOWED_SERVICE_TYPES = [
  'Aceite y filtro',
  'Cauchos',
  'Frenos',
  'Batería',
  'Tren delantero',
  'Aire acondicionado',
  'Otro',
] as const

type AllowedServiceType = (typeof ALLOWED_SERVICE_TYPES)[number]

interface ParseServiceRequest {
  text?: unknown
  today?: unknown
  currentMileage?: unknown
}

interface ParsedServiceResult {
  service_type: AllowedServiceType
  service_date: string | null
  mileage: number | null
  cost_usd: number | null
  workshop: string | null
  notes: string
}

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...CORS_HEADERS,
      'Content-Type': 'application/json; charset=utf-8',
    },
  })
}

function isValidIsoDate(value: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value)
  if (!match) return false
  const year = Number(match[1])
  const month = Number(match[2])
  const day = Number(match[3])
  if (year < 1950 || year > 2100 || month < 1 || month > 12 || day < 1 || day > 31) {
    return false
  }
  const d = new Date(Date.UTC(year, month - 1, day))
  return (
    d.getUTCFullYear() === year &&
    d.getUTCMonth() === month - 1 &&
    d.getUTCDate() === day
  )
}

function getTodayIsoFallback(): string {
  const now = new Date()
  const y = now.getUTCFullYear()
  const m = String(now.getUTCMonth() + 1).padStart(2, '0')
  const d = String(now.getUTCDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

function subtractDaysIso(isoDate: string, days: number): string {
  const [y, m, d] = isoDate.split('-').map(Number)
  const dt = new Date(Date.UTC(y, m - 1, d))
  dt.setUTCDate(dt.getUTCDate() - days)
  const ry = dt.getUTCFullYear()
  const rm = String(dt.getUTCMonth() + 1).padStart(2, '0')
  const rd = String(dt.getUTCDate()).padStart(2, '0')
  return `${ry}-${rm}-${rd}`
}

function extractJsonObject(rawText: string): Record<string, unknown> {
  const cleaned = rawText
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim()

  try {
    return JSON.parse(cleaned) as Record<string, unknown>
  } catch {
    const start = cleaned.indexOf('{')
    const end = cleaned.lastIndexOf('}')
    if (start >= 0 && end > start) {
      return JSON.parse(cleaned.slice(start, end + 1)) as Record<string, unknown>
    }
    throw new Error('La respuesta de la IA no contiene JSON válido.')
  }
}

function toFiniteNumberOrNull(value: unknown): number | null {
  if (value === null || value === undefined || value === '') return null
  const num = Number(value)
  if (!Number.isFinite(num) || num < 0) return null
  return num
}

function sanitizeResult(
  raw: Record<string, unknown>,
  originalText: string,
  todayIso: string
): ParsedServiceResult {
  const rawType = typeof raw.service_type === 'string' ? raw.service_type.trim() : ''
  const matchedType = ALLOWED_SERVICE_TYPES.find(
    (t) => t.toLowerCase() === rawType.toLowerCase()
  )
  const service_type: AllowedServiceType = matchedType || 'Otro'

  let service_date: string | null = null
  if (typeof raw.service_date === 'string' && isValidIsoDate(raw.service_date.trim())) {
    service_date = raw.service_date.trim()
  }

  // Deterministic safeguard for "ayer" / "hoy" in Spanish
  const lowerText = originalText.toLowerCase()
  if (!service_date) {
    if (/\banteayer\b/.test(lowerText)) {
      service_date = subtractDaysIso(todayIso, 2)
    } else if (/\bayer\b/.test(lowerText)) {
      service_date = subtractDaysIso(todayIso, 1)
    } else if (/\bhoy\b/.test(lowerText)) {
      service_date = todayIso
    }
  }

  const rawMileage = toFiniteNumberOrNull(raw.mileage)
  const mileage = rawMileage !== null ? Math.round(rawMileage) : null

  const rawCost = toFiniteNumberOrNull(raw.cost_usd)
  const cost_usd = rawCost !== null ? Math.round(rawCost * 100) / 100 : null

  const workshop =
    typeof raw.workshop === 'string' && raw.workshop.trim().length > 0
      ? raw.workshop.trim().slice(0, 120)
      : null

  const notes =
    typeof raw.notes === 'string' && raw.notes.trim().length > 0
      ? raw.notes.trim().slice(0, 280)
      : originalText.trim().slice(0, 200)

  return {
    service_type,
    service_date,
    mileage,
    cost_usd,
    workshop,
    notes,
  }
}

Deno.serve(async (req: Request) => {
  // Handle CORS preflight
  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: CORS_HEADERS })
  }

  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Método no permitido. Usa POST.' }, 405)
  }

  const apiKey = Deno.env.get('GEMINI_API_KEY')?.trim()
  if (!apiKey) {
    return jsonResponse(
      { error: 'GEMINI_API_KEY no está configurada en Edge Functions Secrets.' },
      500
    )
  }

  const model = Deno.env.get('GEMINI_MODEL')?.trim() || 'gemini-3.5-flash-lite'

  let body: ParseServiceRequest
  try {
    body = (await req.json()) as ParseServiceRequest
  } catch {
    return jsonResponse({ error: 'Cuerpo JSON inválido.' }, 400)
  }

  const text = typeof body.text === 'string' ? body.text.trim() : ''
  if (!text) {
    return jsonResponse({ error: 'Escribe una descripción del servicio.' }, 400)
  }
  if (text.length > 600) {
    return jsonResponse(
      { error: 'El texto es demasiado largo (máximo 600 caracteres).' },
      400
    )
  }

  const todayIso =
    typeof body.today === 'string' && isValidIsoDate(body.today.trim())
      ? body.today.trim()
      : getTodayIsoFallback()

  const yesterdayIso = subtractDaysIso(todayIso, 1)
  const dayBeforeYesterdayIso = subtractDaysIso(todayIso, 2)
  const currentMileage = toFiniteNumberOrNull(body.currentMileage)

  const prompt = [
    'Eres un asistente que extrae datos estructurados de mantenimiento vehicular en Venezuela.',
    `Fecha de hoy (referencia): ${todayIso}.`,
    `Si el texto dice "ayer", usa ${yesterdayIso}. Si dice "anteayer", usa ${dayBeforeYesterdayIso}. Si dice "hoy", usa ${todayIso}.`,
    currentMileage !== null
      ? `Kilometraje actual registrado del vehículo: ${Math.round(currentMileage)} km (solo como referencia, NO lo copies si el texto no menciona kilometraje).`
      : '',
    '',
    'Devuelve EXCLUSIVAMENTE un objeto JSON válido con estas claves exactas:',
    '- service_type: uno exactamente de ["Aceite y filtro", "Cauchos", "Frenos", "Batería", "Tren delantero", "Aire acondicionado", "Otro"]',
    '- service_date: string en formato "YYYY-MM-DD" o null si el texto no menciona fecha',
    '- mileage: número entero sin puntos ni comas o null si no se menciona',
    '- cost_usd: número decimal en USD o null si no se menciona costo',
    '- workshop: nombre del taller/lugar como string o null si no se menciona',
    '- notes: resumen corto y claro en español de lo realizado (ej: "Cambio de aceite 5W30 y filtro")',
    '',
    `Texto del usuario: """${text}"""`,
  ]
    .filter(Boolean)
    .join('\n')

  try {
    const geminiEndpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      model
    )}:generateContent`

    const geminiRes = await fetch(geminiEndpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': apiKey,
      },
      body: JSON.stringify({
        contents: [
          {
            role: 'user',
            parts: [{ text: prompt }],
          },
        ],
        generationConfig: {
          temperature: 0,
          maxOutputTokens: 256,
          responseMimeType: 'application/json',
          responseSchema: {
            type: 'OBJECT',
            properties: {
              service_type: {
                type: 'STRING',
                enum: [...ALLOWED_SERVICE_TYPES],
              },
              service_date: {
                type: 'STRING',
                nullable: true,
              },
              mileage: {
                type: 'NUMBER',
                nullable: true,
              },
              cost_usd: {
                type: 'NUMBER',
                nullable: true,
              },
              workshop: {
                type: 'STRING',
                nullable: true,
              },
              notes: {
                type: 'STRING',
              },
            },
            required: [
              'service_type',
              'service_date',
              'mileage',
              'cost_usd',
              'workshop',
              'notes',
            ],
          },
        },
      }),
    })

    if (!geminiRes.ok) {
      const errDetail = await geminiRes.text()
      console.error('[parse-service] Gemini HTTP error:', geminiRes.status, errDetail)
      return jsonResponse(
        {
          error:
            geminiRes.status === 404
              ? `El modelo "${model}" no está disponible en Gemini API. Verifica GEMINI_MODEL en Secrets.`
              : 'No se pudo analizar el texto con Gemini en este momento.',
        },
        502
      )
    }

    const geminiData = await geminiRes.json()
    const rawOutputText =
      geminiData?.candidates?.[0]?.content?.parts
        ?.map((p: { text?: string }) => p.text || '')
        .join('') || ''

    if (!rawOutputText) {
      return jsonResponse(
        { error: 'La IA devolvió una respuesta vacía. Intenta detallar un poco más.' },
        502
      )
    }

    const parsedJson = extractJsonObject(rawOutputText)
    const sanitized = sanitizeResult(parsedJson, text, todayIso)
    return jsonResponse(sanitized, 200)
  } catch (err) {
    console.error('[parse-service] Error interno:', err)
    return jsonResponse(
      { error: 'Ocurrió un error al procesar la solicitud con IA.' },
      500
    )
  }
})
