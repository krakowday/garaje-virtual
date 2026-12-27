import { useState, useEffect, useMemo } from 'react'
import { QRCodeSVG } from 'qrcode.react'
import {
  X,
  ShieldCheck,
  Printer,
  Copy,
  Check,
  EyeOff,
  Eye,
  Calendar,
  Gauge,
  MapPin,
  Camera,
  Wrench,
  FileBadge2,
  Maximize2,
} from 'lucide-react'
import {
  formatDate,
  formatKm,
  formatUsd,
  getTodayIso,
  sortServicesByDateDesc,
} from '../data/seedData'
import VehicleSilhouette, { getVehicleTypeLabel } from './VehicleSilhouette'

function buildPassportCode(vehicle) {
  const cleanId = (vehicle.id || 'GV')
    .replace(/[^a-zA-Z0-9]/g, '')
    .toUpperCase()
  const shortHash = cleanId.slice(-6).padStart(6, '0')
  const modelPart = (vehicle.model || 'CAR')
    .replace(/[^a-zA-Z0-9]/g, '')
    .toUpperCase()
    .slice(0, 4)
  return `GV-${vehicle.year || '0000'}-${modelPart}-${shortHash}`
}

function buildPassportUrl(code) {
  if (typeof window !== 'undefined' && window.location?.origin) {
    return `${window.location.origin}/#pasaporte/${code}`
  }
  return `https://garajevirtual.app/pasaporte/${code}`
}

async function copyTextToClipboard(text) {
  if (navigator.clipboard && window.isSecureContext) {
    await navigator.clipboard.writeText(text)
    return
  }
  const textarea = document.createElement('textarea')
  textarea.value = text
  textarea.setAttribute('readonly', '')
  textarea.style.position = 'fixed'
  textarea.style.left = '-9999px'
  document.body.appendChild(textarea)
  textarea.select()
  document.execCommand('copy')
  document.body.removeChild(textarea)
}

export default function PassportModal({
  isOpen,
  vehicle,
  isCloudMode = false,
  onClose,
  onNotify,
}) {
  // Hidden by default so sellers only share technical history unless they opt in
  const [hidePrices, setHidePrices] = useState(true)
  const [copied, setCopied] = useState(false)
  const [lightboxPhoto, setLightboxPhoto] = useState(null)

  useEffect(() => {
    if (isOpen) {
      setHidePrices(true)
      setCopied(false)
      setLightboxPhoto(null)
    }
  }, [isOpen])

  useEffect(() => {
    if (!isOpen) return
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        if (lightboxPhoto) {
          setLightboxPhoto(null)
        } else {
          onClose()
        }
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [isOpen, lightboxPhoto, onClose])

  // Prevent background scrolling while certificate modal is open on screen
  useEffect(() => {
    if (!isOpen) return
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = previousOverflow
    }
  }, [isOpen])

  const passportCode = useMemo(
    () => (vehicle ? buildPassportCode(vehicle) : ''),
    [vehicle]
  )
  const passportUrl = useMemo(
    () => buildPassportUrl(passportCode),
    [passportCode]
  )

  if (!isOpen || !vehicle) return null

  const sortedHistory = sortServicesByDateDesc(vehicle.history)

  const totalServices = sortedHistory.length
  const photosCount = sortedHistory.filter((item) => Boolean(item.photoDataUrl)).length
  const lastServiceDate =
    totalServices > 0 ? formatDate(sortedHistory[0].date) : 'Sin registros'
  const totalSpent = sortedHistory.reduce(
    (sum, item) => sum + (Number(item.costUsd) || 0),
    0
  )

  const emittedDate = formatDate(getTodayIso())

  const coverPhotoUrl = vehicle.photoDataUrl || vehicle.photo_url || null

  const handlePrintPdf = () => {
    const originalTitle = document.title
    const dynamicTitle = `${vehicle.brand} ${vehicle.model} ${vehicle.year} - Pasaporte Vehicular`
    let restored = false

    const restoreTitle = () => {
      if (restored) return
      restored = true
      document.title = originalTitle
      window.removeEventListener('afterprint', restoreTitle)
    }

    document.title = dynamicTitle
    window.addEventListener('afterprint', restoreTitle, { once: true })
    window.print()
    window.setTimeout(restoreTitle, 2500)
  }

  const handleCopyWhatsApp = async () => {
    const recent = sortedHistory.slice(0, 5)
    const lines = [
      `🚗 *Pasaporte Vehicular — ${vehicle.brand} ${vehicle.model} ${vehicle.year}*`,
      `📍 Kilometraje actual: ${formatKm(vehicle.mileage)}`,
      vehicle.plate ? `🪪 Placa: ${vehicle.plate}` : null,
      `✅ Servicios registrados: ${totalServices} (${photosCount} con foto de evidencia)`,
      `📅 Último mantenimiento: ${lastServiceDate}`,
      '',
    ].filter((line) => line !== null)

    if (recent.length > 0) {
      lines.push('*Últimos mantenimientos:*')
      recent.forEach((item) => {
        const costPart =
          !hidePrices && formatUsd(item.costUsd)
            ? ` • ${formatUsd(item.costUsd)}`
            : ''
        const photoTag = item.photoDataUrl ? ' 📷' : ''
        lines.push(
          `• ${item.service} (${formatDate(item.date)} — ${formatKm(item.mileage)}${costPart})${photoTag}`
        )
      })
      if (totalServices > recent.length) {
        lines.push(`• ...y ${totalServices - recent.length} registros más en el historial.`)
      }
      lines.push('')
    } else {
      lines.push('_Sin servicios registrados todavía._')
      lines.push('')
    }

    lines.push(`🔐 ID Pasaporte: ${passportCode}`)
    lines.push(`Generado con *Garaje Virtual*`)

    try {
      await copyTextToClipboard(lines.join('\n'))
      setCopied(true)
      if (onNotify) onNotify('¡Resumen copiado! Listo para pegar en WhatsApp.')
      window.setTimeout(() => setCopied(false), 2600)
    } catch {
      if (onNotify) onNotify('No se pudo copiar automáticamente. Intenta de nuevo.')
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="passport-modal-title"
      className="passport-print-root fixed inset-0 z-50 flex items-end justify-center bg-slate-950/65 p-0 backdrop-blur-xs sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        className="passport-print-sheet flex max-h-[94vh] w-full max-w-3xl flex-col overflow-hidden rounded-t-3xl bg-slate-50 shadow-2xl sm:rounded-3xl animate-modal-in"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Screen-only toolbar */}
        <div className="no-print flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-white px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-900 text-emerald-400">
              <FileBadge2 className="h-4.5 w-4.5" />
            </div>
            <div>
              <h2
                id="passport-modal-title"
                className="text-sm font-extrabold text-slate-900 sm:text-base"
              >
                Pasaporte Vehicular
              </h2>
              <p className="text-[11px] text-slate-500">
                Vista certificada lista para compartir o guardar en PDF
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar pasaporte"
            className="cursor-pointer rounded-xl p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Scrollable certificate body */}
        <div className="passport-print-scroll flex-1 overflow-y-auto p-4 sm:p-6">
          {/* Screen-only action & privacy bar */}
          <div className="no-print mb-4 flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-3.5 sm:flex-row sm:items-center sm:justify-between">
            <button
              type="button"
              role="switch"
              aria-checked={hidePrices}
              onClick={() => setHidePrices((prev) => !prev)}
              className="flex cursor-pointer items-center gap-3 text-left"
            >
              <span
                className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
                  hidePrices ? 'bg-emerald-500' : 'bg-slate-300'
                }`}
              >
                <span
                  className={`inline-block h-4.5 w-4.5 rounded-full bg-white shadow-xs transition-transform ${
                    hidePrices ? 'translate-x-5.5' : 'translate-x-1'
                  }`}
                />
              </span>
              <span className="flex items-center gap-1.5 text-xs font-semibold text-slate-800">
                {hidePrices ? (
                  <EyeOff className="h-3.5 w-3.5 text-emerald-600" />
                ) : (
                  <Eye className="h-3.5 w-3.5 text-slate-500" />
                )}
                Ocultar precios / costos
              </span>
            </button>

            <div className="grid grid-cols-2 gap-2 sm:flex sm:items-center">
              <button
                type="button"
                onClick={handleCopyWhatsApp}
                className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs font-bold text-emerald-800 transition hover:bg-emerald-100"
              >
                {copied ? (
                  <>
                    <Check className="h-3.5 w-3.5" />
                    ¡Copiado!
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    Copiar para WhatsApp
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={handlePrintPdf}
                className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-bold text-white transition hover:bg-slate-800"
              >
                <Printer className="h-3.5 w-3.5 text-emerald-400" />
                Descargar / Imprimir PDF
              </button>
            </div>
          </div>

          {/* Printable Digital Certificate */}
          <article className="passport-certificate overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
            {/* Certificate Header */}
            <div className="passport-avoid-break relative overflow-hidden bg-slate-900 text-white">
              {coverPhotoUrl ? (
                <div className="passport-cover-photo relative h-44 w-full overflow-hidden sm:h-52">
                  <img
                    src={coverPhotoUrl}
                    alt={`${vehicle.brand} ${vehicle.model} ${vehicle.year}`}
                    className="h-full w-full object-cover object-center"
                  />
                  <div className="passport-cover-gradient pointer-events-none absolute inset-0 bg-gradient-to-t from-slate-900 via-slate-900/30 to-slate-950/20" />
                </div>
              ) : (
                <div className="passport-silhouette-wrap pointer-events-none absolute right-24 top-1/2 hidden -translate-y-1/2 opacity-30 sm:block">
                  <VehicleSilhouette
                    type={vehicle.vehicleType || 'sedan'}
                    variant="passport"
                    className="text-emerald-200"
                  />
                </div>
              )}

              <div
                className={`passport-header-row relative flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between ${
                  coverPhotoUrl
                    ? 'px-5 pt-2 pb-5 sm:px-7 sm:pb-6'
                    : 'no-cover p-5 sm:p-7'
                }`}
              >
                <div className="min-w-0 flex-1">
                  <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/20 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-emerald-300 ring-1 ring-emerald-400/30">
                    <ShieldCheck className="h-3.5 w-3.5" />
                    Garaje Virtual • Pasaporte Vehicular
                  </div>

                  <h3 className="mt-3 text-2xl font-extrabold tracking-tight sm:text-3xl">
                    {vehicle.brand} {vehicle.model}
                  </h3>

                  <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-slate-200 sm:text-sm">
                    <span className="rounded-lg bg-white/15 px-2.5 py-0.5 font-bold text-white">
                      Año {vehicle.year}
                    </span>
                    <span className="rounded-lg bg-emerald-500/20 px-2.5 py-0.5 font-bold text-emerald-200 tabular-nums">
                      {formatKm(vehicle.mileage)}
                    </span>
                    <span className="rounded-lg bg-white/10 px-2.5 py-0.5 text-xs font-semibold text-slate-200">
                      {getVehicleTypeLabel(vehicle.vehicleType)}
                    </span>
                    {vehicle.plate && (
                      <span className="rounded-lg border border-white/25 bg-white/5 px-2.5 py-0.5 font-mono text-xs font-semibold tracking-wider text-white">
                        {vehicle.plate}
                      </span>
                    )}
                    {vehicle.color && (
                      <span className="text-slate-300">• {vehicle.color}</span>
                    )}
                  </div>

                  <p className="mt-3 font-mono text-[11px] text-slate-400">
                    ID certificado: <span className="text-slate-200">{passportCode}</span>
                  </p>
                </div>

                {/* Vector QR Code */}
                <div className="passport-qr-box flex shrink-0 items-center gap-3 rounded-2xl bg-white p-3 text-slate-900 shadow-md sm:flex-col sm:gap-1.5 sm:text-center">
                  <QRCodeSVG
                    value={passportUrl}
                    size={84}
                    level="M"
                    includeMargin={false}
                    fgColor="#0f172a"
                    bgColor="#ffffff"
                  />
                  <div className="sm:max-w-[96px]">
                    <p className="text-[10px] font-extrabold uppercase tracking-wide text-slate-900">
                      Verificar QR
                    </p>
                    <p className="text-[9px] leading-tight text-slate-500">
                      {isCloudMode ? 'ID verificado' : 'ID prototipo local'}
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Reliability summary strip */}
            <div className="passport-reliability-section passport-avoid-break border-b border-slate-100 bg-slate-50/70 p-5 sm:px-7">
              <div className="flex items-center justify-between gap-2">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Resumen de confiabilidad
                </h4>
                <span className="text-[11px] font-medium text-slate-500">
                  {hidePrices
                    ? 'Modo comprador (costos ocultos)'
                    : 'Incluye costos registrados'}
                </span>
              </div>

              <div
                className={`passport-reliability-grid mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3 ${
                  !hidePrices && totalSpent > 0 ? 'has-cost lg:grid-cols-4' : ''
                }`}
              >
                <div className="passport-reliability-card rounded-2xl border border-slate-200/80 bg-white p-3.5">
                  <p className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-500">
                    <Wrench className="h-3.5 w-3.5 text-emerald-600" />
                    Servicios registrados
                  </p>
                  <p className="mt-1 text-xl font-extrabold text-slate-900 tabular-nums">
                    {totalServices}
                  </p>
                </div>

                <div className="passport-reliability-card rounded-2xl border border-slate-200/80 bg-white p-3.5">
                  <p className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-500">
                    <Calendar className="h-3.5 w-3.5 text-emerald-600" />
                    Último mantenimiento
                  </p>
                  <p className="mt-1 text-base font-extrabold text-slate-900">
                    {lastServiceDate}
                  </p>
                </div>

                <div className="passport-reliability-card rounded-2xl border border-slate-200/80 bg-white p-3.5">
                  <p className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-500">
                    <Camera className="h-3.5 w-3.5 text-emerald-600" />
                    Con foto de evidencia
                  </p>
                  <p className="mt-1 text-xl font-extrabold text-slate-900 tabular-nums">
                    {photosCount}{' '}
                    <span className="text-xs font-semibold text-slate-500">
                      de {totalServices}
                    </span>
                  </p>
                </div>

                {!hidePrices && totalSpent > 0 && (
                  <div className="passport-reliability-card rounded-2xl border border-emerald-200 bg-emerald-50/70 p-3.5">
                    <p className="text-[11px] font-semibold text-emerald-800">
                      Inversión documentada
                    </p>
                    <p className="mt-1 text-xl font-extrabold text-emerald-900 tabular-nums">
                      {formatUsd(totalSpent)}
                    </p>
                  </div>
                )}
              </div>
            </div>

            {/* Full chronological service timeline */}
            <div className="passport-timeline-section p-5 sm:p-7">
              <div className="passport-timeline-heading flex items-center justify-between gap-2">
                <h4 className="text-sm font-extrabold text-slate-900">
                  Línea de tiempo de mantenimientos
                </h4>
                <span className="text-xs font-medium text-slate-500">
                  Orden cronológico reciente
                </span>
              </div>

              {sortedHistory.length === 0 ? (
                <div className="mt-4 rounded-2xl border border-dashed border-slate-200 bg-slate-50 p-6 text-center">
                  <Wrench className="mx-auto h-7 w-7 text-slate-400" />
                  <p className="mt-2 text-sm font-bold text-slate-700">
                    Aún no hay servicios en este pasaporte
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    Registra mantenimientos y adjunta fotos para fortalecer el historial.
                  </p>
                </div>
              ) : (
                <ol className="passport-timeline-list relative mt-5 space-y-4 border-l-2 border-slate-200 pl-5">
                  {sortedHistory.map((item) => {
                    const formattedCost = formatUsd(item.costUsd)
                    return (
                      <li
                        key={item.id}
                        className="passport-avoid-break relative"
                      >
                        <span className="absolute -left-[27px] top-4 h-3 w-3 rounded-full border-2 border-white bg-emerald-500 shadow-xs" />

                        <div className="passport-service-card rounded-2xl border border-slate-200/90 bg-white p-4">
                          <div className="flex flex-wrap items-start justify-between gap-2">
                            <div className="min-w-0">
                              <h5 className="text-sm font-bold text-slate-900">
                                {item.service}
                              </h5>
                              <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600">
                                <span className="inline-flex items-center gap-1">
                                  <Calendar className="h-3.5 w-3.5 text-slate-400" />
                                  {formatDate(item.date)}
                                </span>
                                <span className="inline-flex items-center gap-1 tabular-nums font-medium">
                                  <Gauge className="h-3.5 w-3.5 text-slate-400" />
                                  {formatKm(item.mileage)}
                                </span>
                                {item.workshop && (
                                  <span className="inline-flex items-center gap-1">
                                    <MapPin className="h-3.5 w-3.5 text-slate-400" />
                                    {item.workshop}
                                  </span>
                                )}
                              </div>
                            </div>

                            {!hidePrices && formattedCost && (
                              <span className="rounded-lg bg-emerald-50 px-2.5 py-1 text-xs font-bold text-emerald-800 tabular-nums">
                                {formattedCost}
                              </span>
                            )}
                          </div>

                          {item.notes && (
                            <p className="mt-2 rounded-xl bg-slate-50 px-3 py-2 text-xs text-slate-600">
                              {item.notes}
                            </p>
                          )}

                          {item.photoDataUrl && (
                            <div className="mt-2.5 flex items-center gap-3">
                              <button
                                type="button"
                                onClick={() =>
                                  setLightboxPhoto({
                                    src: item.photoDataUrl,
                                    title: item.service,
                                    subtitle: `${formatDate(item.date)} • ${formatKm(item.mileage)}`,
                                  })
                                }
                                className="group flex cursor-pointer items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 p-1.5 pr-3 text-left transition hover:border-emerald-300 hover:bg-emerald-50/40"
                              >
                                <img
                                  src={item.photoDataUrl}
                                  alt={`Evidencia de ${item.service}`}
                                  className="passport-thumb h-16 w-16 shrink-0 rounded-lg border border-white object-cover shadow-xs"
                                />
                                <div>
                                  <p className="flex items-center gap-1 text-xs font-semibold text-slate-800">
                                    <Camera className="h-3.5 w-3.5 text-emerald-600" />
                                    Evidencia adjunta
                                  </p>
                                  <p className="no-print mt-0.5 flex items-center gap-1 text-[11px] text-slate-500">
                                    <Maximize2 className="h-3 w-3" />
                                    Toca para ampliar
                                  </p>
                                </div>
                              </button>
                            </div>
                          )}
                        </div>
                      </li>
                    )
                  })}
                </ol>
              )}
            </div>

            {/* Certificate Footer */}
            <footer className="passport-footer passport-avoid-break flex flex-col items-start justify-between gap-2 border-t border-slate-100 bg-slate-50/70 px-5 py-4 text-[11px] text-slate-500 sm:flex-row sm:items-center sm:px-7">
              <p className="font-medium text-slate-600">
                Emitido el {emittedDate} • Código {passportCode}
              </p>
              <p>
                Historial digital generado por{' '}
                <strong className="font-bold text-slate-800">Garaje Virtual</strong>
                {isCloudMode ? '' : ' (prototipo local)'}
              </p>
            </footer>
          </article>
        </div>
      </div>

      {/* Screen-only photo lightbox */}
      {lightboxPhoto && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Vista ampliada de evidencia"
          className="no-print fixed inset-0 z-[60] flex flex-col items-center justify-center bg-slate-950/90 p-4 backdrop-blur-sm animate-fade-up"
          onClick={(e) => {
            e.stopPropagation()
            setLightboxPhoto(null)
          }}
        >
          <div
            className="relative flex w-full max-w-2xl flex-col items-center"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-3 flex w-full items-center justify-between gap-3 text-white">
              <div className="min-w-0">
                <p className="truncate text-sm font-bold">{lightboxPhoto.title}</p>
                <p className="text-xs text-slate-300">{lightboxPhoto.subtitle}</p>
              </div>
              <button
                type="button"
                onClick={() => setLightboxPhoto(null)}
                aria-label="Cerrar imagen ampliada"
                className="inline-flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-xl bg-white/15 text-white transition hover:bg-white/25"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <img
              src={lightboxPhoto.src}
              alt={lightboxPhoto.title}
              className="max-h-[75vh] w-auto max-w-full rounded-2xl border border-white/15 object-contain shadow-2xl"
            />
          </div>
        </div>
      )}
    </div>
  )
}
