import { useState, useEffect, useRef } from 'react'
import {
  X,
  Wrench,
  Check,
  Camera,
  Trash2,
  Loader2,
  Calendar,
  Sparkles,
  AlertCircle,
} from 'lucide-react'
import {
  COMMON_SERVICES,
  getTodayIso,
  getTodayLatam,
  isoToLatam,
  latamToIso,
  formatKm,
} from '../data/seedData'
import { compressImageToDataUrl } from '../utils/imageCompression'
import { supabase, isSupabaseConfigured } from '../lib/supabase'

function maskLatamDateInput(raw) {
  const digits = raw.replace(/\D/g, '').slice(0, 8)
  if (digits.length <= 2) return digits
  if (digits.length <= 4) return `${digits.slice(0, 2)}/${digits.slice(2)}`
  return `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4)}`
}

function mapAiServiceType(aiType, notes = '', rawText = '') {
  const combined = `${notes} ${rawText}`.toLowerCase()

  switch (aiType) {
    case 'Aceite y filtro':
      return {
        selected: 'Cambio de aceite y filtro',
        custom: '',
        intervalKm: 5000,
      }
    case 'Frenos':
      return {
        selected: 'Revisión de pastillas de freno',
        custom: '',
        intervalKm: 15000,
      }
    case 'Batería':
      return {
        selected: 'Revisión de batería y alternador',
        custom: '',
        intervalKm: 20000,
      }
    case 'Aire acondicionado':
      return {
        selected: 'Servicio de aire acondicionado',
        custom: '',
        intervalKm: 25000,
      }
    case 'Cauchos':
      if (/rotaci|rotar/.test(combined)) {
        return { selected: 'Rotación de cauchos', custom: '', intervalKm: 10000 }
      }
      if (/alinea|balance/.test(combined)) {
        return { selected: 'Alineación y balanceo', custom: '', intervalKm: 10000 }
      }
      return { selected: 'Otro servicio', custom: 'Cauchos', intervalKm: 10000 }
    case 'Tren delantero':
      if (/alinea|balance/.test(combined)) {
        return { selected: 'Alineación y balanceo', custom: '', intervalKm: 10000 }
      }
      return { selected: 'Otro servicio', custom: 'Tren delantero', intervalKm: 15000 }
    case 'Otro':
      return {
        selected: 'Otro servicio',
        custom: notes ? notes.slice(0, 60) : '',
        intervalKm: 0,
      }
    default:
      return null
  }
}

function getFriendlyEdgeError(err) {
  const msg = String(err?.message || '')
  const lower = msg.toLowerCase()
  if (
    lower.includes('failed to send a request') ||
    lower.includes('functionsfetcherror') ||
    lower.includes('404') ||
    lower.includes('not found')
  ) {
    return 'Aún no está desplegada la función "parse-service" en Supabase Edge Functions.'
  }
  if (lower.includes('401') || lower.includes('unauthorized') || lower.includes('jwt')) {
    return 'Inicia sesión para usar el llenado rápido con IA.'
  }
  if (lower.includes('gemini_api_key')) {
    return 'Falta configurar GEMINI_API_KEY en Supabase → Edge Functions → Secrets.'
  }
  return msg || 'No se pudo analizar el texto. Completa los campos manualmente.'
}

export default function AddServiceModal({
  isOpen,
  vehicle,
  prefillReminder,
  onClose,
  onSaveService,
}) {
  const [selectedService, setSelectedService] = useState(COMMON_SERVICES[0].name)
  const [customService, setCustomService] = useState('')
  const [dateInput, setDateInput] = useState(getTodayLatam())
  const [mileage, setMileage] = useState('')
  const [workshop, setWorkshop] = useState('')
  const [costUsd, setCostUsd] = useState('')
  const [notes, setNotes] = useState('')
  const [photoDataUrl, setPhotoDataUrl] = useState('')
  const [photoSizeKb, setPhotoSizeKb] = useState(0)
  const [photoName, setPhotoName] = useState('')
  const [photoLoading, setPhotoLoading] = useState(false)
  const [scheduleNext, setScheduleNext] = useState(true)
  const [nextIntervalKm, setNextIntervalKm] = useState('5000')
  const [error, setError] = useState('')
  const [aiText, setAiText] = useState('')
  const [aiLoading, setAiLoading] = useState(false)
  const [aiError, setAiError] = useState('')
  const [aiSuccess, setAiSuccess] = useState('')
  const fileInputRef = useRef(null)
  const nativeDateRef = useRef(null)

  useEffect(() => {
    if (!isOpen || !vehicle) return

    if (prefillReminder) {
      const matched = COMMON_SERVICES.find(
        (s) => s.name.toLowerCase() === prefillReminder.title.toLowerCase()
      )
      if (matched) {
        setSelectedService(matched.name)
        setCustomService('')
        setNextIntervalKm(String(prefillReminder.intervalKm || matched.defaultIntervalKm || 5000))
      } else {
        setSelectedService('Otro servicio')
        setCustomService(prefillReminder.title)
        setNextIntervalKm(String(prefillReminder.intervalKm || 5000))
      }
      setScheduleNext((prefillReminder.intervalKm || 5000) > 0)
    } else {
      setSelectedService(COMMON_SERVICES[0].name)
      setCustomService('')
      setNextIntervalKm(String(COMMON_SERVICES[0].defaultIntervalKm))
      setScheduleNext(true)
    }

    setDateInput(getTodayLatam())
    setMileage(String(vehicle.mileage))
    setWorkshop('')
    setCostUsd('')
    setNotes('')
    setPhotoDataUrl('')
    setPhotoSizeKb(0)
    setPhotoName('')
    setPhotoLoading(false)
    setError('')
    setAiText('')
    setAiLoading(false)
    setAiError('')
    setAiSuccess('')
    if (fileInputRef.current) fileInputRef.current.value = ''
  }, [isOpen, vehicle, prefillReminder])

  if (!isOpen || !vehicle) return null

  const handleServiceChange = (value) => {
    setSelectedService(value)
    const found = COMMON_SERVICES.find((s) => s.name === value)
    if (found && found.defaultIntervalKm > 0) {
      setNextIntervalKm(String(found.defaultIntervalKm))
      setScheduleNext(true)
    } else if (found && found.defaultIntervalKm === 0) {
      setScheduleNext(false)
    }
  }

  const handlePhotoChange = async (e) => {
    const file = e.target.files?.[0]
    if (!file) return

    setError('')
    setPhotoLoading(true)
    try {
      const compressed = await compressImageToDataUrl(file)
      setPhotoDataUrl(compressed.dataUrl)
      setPhotoSizeKb(compressed.sizeKb)
      setPhotoName(compressed.fileName)
    } catch (err) {
      setError(err?.message || 'No se pudo adjuntar la imagen.')
      if (fileInputRef.current) fileInputRef.current.value = ''
    } finally {
      setPhotoLoading(false)
    }
  }

  const handleRemovePhoto = () => {
    setPhotoDataUrl('')
    setPhotoSizeKb(0)
    setPhotoName('')
    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  const handleAiAutocomplete = async () => {
    const cleanText = aiText.trim()
    setAiError('')
    setAiSuccess('')
    setError('')

    if (!cleanText) {
      setAiError('Escribe una frase corta describiendo el servicio realizado.')
      return
    }
    if (!isSupabaseConfigured || !supabase) {
      setAiError('Configura Supabase en .env para usar el llenado rápido con IA.')
      return
    }

    setAiLoading(true)
    try {
      const { data, error: fnError } = await supabase.functions.invoke(
        'parse-service',
        {
          body: {
            text: cleanText,
            today: getTodayIso(),
            currentMileage: vehicle.mileage,
          },
        }
      )

      if (fnError) throw fnError
      if (data?.error) throw new Error(data.error)
      if (!data || typeof data !== 'object') {
        throw new Error('No se recibieron datos válidos de la función.')
      }

      if (data.service_type) {
        const mapped = mapAiServiceType(
          data.service_type,
          data.notes || '',
          cleanText
        )
        if (mapped) {
          setSelectedService(mapped.selected)
          if (mapped.selected === 'Otro servicio') {
            setCustomService(mapped.custom)
          } else {
            setCustomService('')
          }
          if (mapped.intervalKm > 0) {
            setNextIntervalKm(String(mapped.intervalKm))
            setScheduleNext(true)
          } else {
            setScheduleNext(false)
          }
        }
      }

      if (typeof data.service_date === 'string' && data.service_date) {
        const latam = isoToLatam(data.service_date)
        if (latam) setDateInput(latam)
      }

      if (typeof data.mileage === 'number' && Number.isFinite(data.mileage)) {
        setMileage(String(Math.round(data.mileage)))
      }

      if (typeof data.cost_usd === 'number' && Number.isFinite(data.cost_usd)) {
        setCostUsd(String(data.cost_usd))
      }

      if (typeof data.workshop === 'string' && data.workshop.trim()) {
        setWorkshop(data.workshop.trim())
      }

      if (typeof data.notes === 'string' && data.notes.trim()) {
        setNotes(data.notes.trim())
      }

      setAiSuccess('¡Listo! Revisa los campos completados y pulsa Guardar servicio.')
    } catch (err) {
      setAiError(getFriendlyEdgeError(err))
    } finally {
      setAiLoading(false)
    }
  }

  const handleSubmit = (e) => {
    e.preventDefault()
    const serviceName =
      selectedService === 'Otro servicio' ? customService.trim() : selectedService
    const parsedMileage = parseInt(mileage.replace(/\D/g, ''), 10)
    const parsedCost = costUsd ? parseFloat(costUsd) : 0
    const parsedInterval = parseInt(nextIntervalKm.replace(/\D/g, ''), 10)
    const normalizedIsoDate = latamToIso(dateInput)

    if (!serviceName) {
      setError('Escribe el nombre del servicio realizado.')
      return
    }
    if (!normalizedIsoDate) {
      setError('Ingresa una fecha válida en formato DD/MM/AAAA (ej: 27/12/2026).')
      return
    }
    if (Number.isNaN(parsedMileage) || parsedMileage < 0) {
      setError('Ingresa un kilometraje válido.')
      return
    }

    onSaveService({
      vehicleId: vehicle.id,
      reminderId: prefillReminder?.id || null,
      service: serviceName,
      date: normalizedIsoDate,
      mileage: parsedMileage,
      workshop: workshop.trim(),
      costUsd: Number.isNaN(parsedCost) ? 0 : parsedCost,
      notes: notes.trim(),
      photoDataUrl: photoDataUrl || null,
      photoSizeKb: photoDataUrl ? photoSizeKb : 0,
      photoName: photoDataUrl ? photoName : '',
      nextIntervalKm: scheduleNext && parsedInterval > 0 ? parsedInterval : 0,
    })
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="add-service-title"
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/55 p-0 backdrop-blur-xs sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg max-h-[92vh] overflow-y-auto rounded-t-3xl bg-white p-5 shadow-2xl sm:rounded-3xl sm:p-6 animate-modal-in"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-700">
              <Wrench className="h-5 w-5" />
            </div>
            <div>
              <h2
                id="add-service-title"
                className="text-lg font-bold text-slate-900"
              >
                {prefillReminder ? 'Completar servicio' : 'Agregar servicio'}
              </h2>
              <p className="text-xs text-slate-500">
                {vehicle.brand} {vehicle.model} {vehicle.year}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className="rounded-xl p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          {/* Compact AI quick-fill bar */}
          <div className="rounded-2xl border border-emerald-200/80 bg-emerald-50/55 p-3.5">
            <div className="mb-2 flex items-center gap-1.5 text-xs font-bold text-emerald-900">
              <Sparkles className="h-3.5 w-3.5 text-emerald-600" />
              <span>Llenado rápido con IA</span>
            </div>

            <div className="flex flex-col gap-2 sm:flex-row">
              <input
                type="text"
                value={aiText}
                onChange={(e) => {
                  setAiText(e.target.value)
                  if (aiError) setAiError('')
                  if (aiSuccess) setAiSuccess('')
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault()
                    handleAiAutocomplete()
                  }
                }}
                disabled={aiLoading}
                placeholder='Ej: "Ayer cambié aceite 5W30 y filtro a los 83200 km, gasté $45 en Lubricantes Valencia"'
                className="min-w-0 flex-1 rounded-xl border border-emerald-200 bg-white px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 disabled:opacity-60"
              />
              <button
                type="button"
                onClick={handleAiAutocomplete}
                disabled={aiLoading}
                className="inline-flex shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-bold text-white transition hover:bg-slate-800 disabled:opacity-60"
              >
                {aiLoading ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-emerald-400" />
                    Analizando...
                  </>
                ) : (
                  <>
                    <Sparkles className="h-3.5 w-3.5 text-emerald-400" />
                    Autocompletar
                  </>
                )}
              </button>
            </div>

            {aiError && (
              <p className="mt-2 flex items-start gap-1.5 text-[11px] font-medium text-rose-700">
                <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                <span>{aiError}</span>
              </p>
            )}

            {aiSuccess && (
              <p className="mt-2 flex items-center gap-1.5 text-[11px] font-semibold text-emerald-800">
                <Check className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                <span>{aiSuccess}</span>
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="srv-type"
              className="mb-1.5 block text-xs font-semibold text-slate-700"
            >
              Tipo de servicio
            </label>
            <select
              id="srv-type"
              value={selectedService}
              onChange={(e) => handleServiceChange(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-emerald-500 focus:bg-white focus:ring-2 focus:ring-emerald-500/20"
            >
              {COMMON_SERVICES.map((item) => (
                <option key={item.name} value={item.name}>
                  {item.name}
                </option>
              ))}
            </select>
          </div>

          {selectedService === 'Otro servicio' && (
            <div>
              <label
                htmlFor="srv-custom"
                className="mb-1.5 block text-xs font-semibold text-slate-700"
              >
                Nombre del servicio
              </label>
              <input
                id="srv-custom"
                type="text"
                value={customService}
                onChange={(e) => setCustomService(e.target.value)}
                placeholder="Ej: Limpieza de inyectores"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-emerald-500 focus:bg-white focus:ring-2 focus:ring-emerald-500/20"
              />
            </div>
          )}

          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <div>
              <label
                htmlFor="srv-date"
                className="mb-1.5 block text-xs font-semibold text-slate-700"
              >
                Fecha <span className="font-normal text-slate-400">(DD/MM/AAAA)</span>
              </label>
              <div className="relative flex items-center">
                <input
                  id="srv-date"
                  type="text"
                  inputMode="numeric"
                  maxLength={10}
                  value={dateInput}
                  onChange={(e) => {
                    setDateInput(maskLatamDateInput(e.target.value))
                    setError('')
                  }}
                  placeholder="DD/MM/AAAA"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pr-11 pl-3.5 text-sm text-slate-900 tabular-nums outline-none focus:border-emerald-500 focus:bg-white focus:ring-2 focus:ring-emerald-500/20"
                />
                <input
                  ref={nativeDateRef}
                  type="date"
                  tabIndex={-1}
                  aria-hidden="true"
                  value={latamToIso(dateInput) || getTodayIso()}
                  onChange={(e) => {
                    if (e.target.value) {
                      setDateInput(isoToLatam(e.target.value))
                      setError('')
                    }
                  }}
                  className="pointer-events-none absolute right-2 h-7 w-7 opacity-0"
                />
                <button
                  type="button"
                  title="Elegir fecha en calendario"
                  aria-label="Elegir fecha en calendario"
                  onClick={() => {
                    const picker = nativeDateRef.current
                    if (!picker) return
                    if (typeof picker.showPicker === 'function') {
                      picker.showPicker()
                    } else {
                      picker.click()
                    }
                  }}
                  className="absolute right-2 inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg text-slate-500 transition hover:bg-slate-200/70 hover:text-emerald-700"
                >
                  <Calendar className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div>
              <label
                htmlFor="srv-km"
                className="mb-1.5 block text-xs font-semibold text-slate-700"
              >
                Kilometraje al realizarlo
              </label>
              <input
                id="srv-km"
                type="number"
                inputMode="numeric"
                min="0"
                value={mileage}
                onChange={(e) => setMileage(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-emerald-500 focus:bg-white focus:ring-2 focus:ring-emerald-500/20"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <div>
              <label
                htmlFor="srv-workshop"
                className="mb-1.5 block text-xs font-semibold text-slate-700"
              >
                Taller o mecánico <span className="font-normal text-slate-400">(opcional)</span>
              </label>
              <input
                id="srv-workshop"
                type="text"
                value={workshop}
                onChange={(e) => setWorkshop(e.target.value)}
                placeholder="Ej: Lubricentro Caracas"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 outline-none focus:border-emerald-500 focus:bg-white focus:ring-2 focus:ring-emerald-500/20"
              />
            </div>

            <div>
              <label
                htmlFor="srv-cost"
                className="mb-1.5 block text-xs font-semibold text-slate-700"
              >
                Costo aprox. USD <span className="font-normal text-slate-400">(opcional)</span>
              </label>
              <input
                id="srv-cost"
                type="number"
                inputMode="decimal"
                min="0"
                step="0.01"
                value={costUsd}
                onChange={(e) => setCostUsd(e.target.value)}
                placeholder="Ej: 45"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 outline-none focus:border-emerald-500 focus:bg-white focus:ring-2 focus:ring-emerald-500/20"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="srv-notes"
              className="mb-1.5 block text-xs font-semibold text-slate-700"
            >
              Notas <span className="font-normal text-slate-400">(opcional)</span>
            </label>
            <textarea
              id="srv-notes"
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Ej: Marca de aceite, garantía, observaciones..."
              className="w-full resize-none rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 outline-none focus:border-emerald-500 focus:bg-white focus:ring-2 focus:ring-emerald-500/20"
            />
          </div>

          <div>
            <span className="mb-1.5 block text-xs font-semibold text-slate-700">
              Foto de factura o repuesto{' '}
              <span className="font-normal text-slate-400">(opcional)</span>
            </span>

            <input
              ref={fileInputRef}
              id="srv-photo"
              type="file"
              accept="image/*"
              onChange={handlePhotoChange}
              className="hidden"
            />

            {photoDataUrl ? (
              <div className="flex items-center gap-3 rounded-2xl border border-emerald-200 bg-emerald-50/50 p-3">
                <img
                  src={photoDataUrl}
                  alt="Vista previa de factura o repuesto"
                  className="h-16 w-16 shrink-0 rounded-xl border border-white object-cover shadow-xs"
                />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-bold text-slate-800">
                    {photoName || 'Foto adjunta'}
                  </p>
                  <p className="mt-0.5 text-[11px] text-emerald-700">
                    Comprimida para guardado rápido (~{photoSizeKb} KB)
                  </p>
                  <div className="mt-1.5 flex items-center gap-3">
                    <label
                      htmlFor="srv-photo"
                      className="cursor-pointer text-[11px] font-semibold text-slate-700 underline underline-offset-2 hover:text-slate-900"
                    >
                      Cambiar
                    </label>
                    <button
                      type="button"
                      onClick={handleRemovePhoto}
                      className="inline-flex cursor-pointer items-center gap-1 text-[11px] font-semibold text-rose-600 hover:text-rose-700"
                    >
                      <Trash2 className="h-3 w-3" />
                      Quitar
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <label
                htmlFor="srv-photo"
                className="flex cursor-pointer items-center justify-center gap-2 rounded-2xl border border-dashed border-slate-300 bg-slate-50 px-4 py-3 text-xs font-semibold text-slate-700 transition hover:border-emerald-400 hover:bg-emerald-50/40"
              >
                {photoLoading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin text-emerald-600" />
                    Optimizando foto...
                  </>
                ) : (
                  <>
                    <Camera className="h-4 w-4 text-emerald-600" />
                    Adjuntar foto de factura o repuesto
                  </>
                )}
              </label>
            )}
          </div>

          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3.5">
            <label className="flex cursor-pointer items-center gap-2.5 text-sm font-medium text-slate-800">
              <input
                type="checkbox"
                checked={scheduleNext}
                onChange={(e) => setScheduleNext(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
              />
              Programar próxima alerta automáticamente
            </label>

            {scheduleNext && (
              <div className="mt-3 flex items-center gap-2 text-xs text-slate-600">
                <span>Recordar nuevamente en</span>
                <input
                  type="number"
                  inputMode="numeric"
                  min="500"
                  step="500"
                  value={nextIntervalKm}
                  onChange={(e) => setNextIntervalKm(e.target.value)}
                  className="w-24 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-900 outline-none focus:border-emerald-500"
                />
                <span>km</span>
                {mileage && nextIntervalKm && (
                  <span className="ml-auto hidden font-semibold text-emerald-700 sm:inline">
                    (a los {formatKm(Number(mileage) + Number(nextIntervalKm))})
                  </span>
                )}
              </div>
            )}
          </div>

          {error && (
            <p className="rounded-xl bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700 ring-1 ring-rose-200">
              {error}
            </p>
          )}

          <div className="flex gap-2.5 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 cursor-pointer rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="inline-flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-2xl bg-emerald-500 px-4 py-3 text-sm font-bold text-slate-950 shadow-sm transition hover:bg-emerald-400"
            >
              <Check className="h-4.5 w-4.5" />
              Guardar servicio
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
