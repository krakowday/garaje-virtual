import { useState, useEffect } from 'react'
import {
  X,
  History,
  MapPin,
  Calendar,
  Gauge,
  Trash2,
  Plus,
  ImageIcon,
  Maximize2,
} from 'lucide-react'
import {
  formatDate,
  formatKm,
  formatUsd,
  sortServicesByDateDesc,
} from '../data/seedData'

export default function HistoryModal({
  isOpen,
  vehicle,
  onClose,
  onDeleteService,
  onOpenAddService,
}) {
  const [lightboxPhoto, setLightboxPhoto] = useState(null)

  useEffect(() => {
    if (!isOpen) {
      setLightboxPhoto(null)
    }
  }, [isOpen])

  useEffect(() => {
    if (!lightboxPhoto) return
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') setLightboxPhoto(null)
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [lightboxPhoto])

  if (!isOpen || !vehicle) return null

  const sortedHistory = sortServicesByDateDesc(vehicle.history)

  const totalSpent = sortedHistory.reduce(
    (sum, item) => sum + (Number(item.costUsd) || 0),
    0
  )

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="history-modal-title"
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/55 p-0 backdrop-blur-xs sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg max-h-[90vh] flex flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl sm:rounded-3xl animate-modal-in"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-slate-100 p-5 sm:p-6">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-slate-900 text-emerald-400">
              <History className="h-5 w-5" />
            </div>
            <div>
              <h2
                id="history-modal-title"
                className="text-lg font-bold text-slate-900"
              >
                Historial de servicios
              </h2>
              <p className="text-xs text-slate-500">
                {vehicle.brand} {vehicle.model} {vehicle.year} • {sortedHistory.length}{' '}
                {sortedHistory.length === 1 ? 'registro' : 'registros'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar historial"
            className="rounded-xl p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Summary strip */}
        {sortedHistory.length > 0 && (
          <div className="grid grid-cols-2 gap-3 border-b border-slate-100 bg-slate-50/70 px-5 py-3.5 sm:px-6">
            <div>
              <p className="text-[11px] font-medium uppercase tracking-wide text-slate-500">
                Último servicio
              </p>
              <p className="mt-0.5 text-sm font-bold text-slate-900">
                {formatDate(sortedHistory[0].date)}
              </p>
            </div>
            <div className="text-right">
              <p className="text-[11px] font-medium uppercase tracking-wide text-slate-500">
                Inversión registrada
              </p>
              <p className="mt-0.5 text-sm font-bold text-emerald-700 tabular-nums">
                {totalSpent > 0 ? formatUsd(totalSpent) : 'Sin montos'}
              </p>
            </div>
          </div>
        )}

        {/* History list */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-6">
          {sortedHistory.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 p-8 text-center">
              <History className="mx-auto h-8 w-8 text-slate-400" />
              <p className="mt-2.5 text-sm font-bold text-slate-800">
                Aún no hay servicios registrados
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Cada mantenimiento que registres se guarda en el pasaporte de tu carro.
              </p>
              <button
                type="button"
                onClick={() => {
                  onClose()
                  onOpenAddService()
                }}
                className="mt-4 inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-emerald-500 px-4 py-2.5 text-xs font-bold text-slate-950 transition hover:bg-emerald-400"
              >
                <Plus className="h-4 w-4" />
                Agregar primer servicio
              </button>
            </div>
          ) : (
            <ol className="relative space-y-4 border-l-2 border-slate-200 pl-5">
              {sortedHistory.map((item) => {
                const formattedCost = formatUsd(item.costUsd)
                return (
                  <li key={item.id} className="relative">
                    <span className="absolute -left-[27px] top-4 h-3 w-3 rounded-full border-2 border-white bg-emerald-500 shadow-xs" />

                    <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <h4 className="text-sm font-bold text-slate-900">
                            {item.service}
                          </h4>
                          <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
                            <span className="inline-flex items-center gap-1">
                              <Calendar className="h-3.5 w-3.5 text-slate-400" />
                              {formatDate(item.date)}
                            </span>
                            <span className="inline-flex items-center gap-1 tabular-nums">
                              <Gauge className="h-3.5 w-3.5 text-slate-400" />
                              {formatKm(item.mileage)}
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center gap-2">
                          {formattedCost && (
                            <span className="rounded-lg bg-emerald-50 px-2.5 py-1 text-xs font-bold text-emerald-700 tabular-nums">
                              {formattedCost}
                            </span>
                          )}
                          <button
                            type="button"
                            onClick={() => onDeleteService(vehicle.id, item.id)}
                            title="Eliminar registro"
                            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>

                      {item.workshop && (
                        <p className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-slate-600">
                          <MapPin className="h-3.5 w-3.5 text-slate-400" />
                          {item.workshop}
                        </p>
                      )}

                      {item.notes && (
                        <p className="mt-1.5 rounded-xl bg-slate-50 px-3 py-2 text-xs text-slate-600">
                          {item.notes}
                        </p>
                      )}

                      {item.photoDataUrl && (
                        <button
                          type="button"
                          onClick={() =>
                            setLightboxPhoto({
                              src: item.photoDataUrl,
                              title: item.service,
                              subtitle: `${formatDate(item.date)} • ${formatKm(item.mileage)}`,
                            })
                          }
                          className="group mt-2.5 flex w-full cursor-pointer items-center gap-3 rounded-xl border border-slate-200 bg-slate-50/80 p-2 text-left transition hover:border-emerald-300 hover:bg-emerald-50/40"
                        >
                          <img
                            src={item.photoDataUrl}
                            alt={`Comprobante de ${item.service}`}
                            className="h-14 w-14 shrink-0 rounded-lg border border-white object-cover shadow-xs"
                          />
                          <div className="min-w-0 flex-1">
                            <p className="flex items-center gap-1.5 text-xs font-semibold text-slate-800">
                              <ImageIcon className="h-3.5 w-3.5 text-emerald-600" />
                              Factura / repuesto adjunto
                            </p>
                            <p className="mt-0.5 text-[11px] text-slate-500">
                              Toca para ampliar la imagen
                            </p>
                          </div>
                          <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white text-slate-500 shadow-xs ring-1 ring-slate-200 transition group-hover:text-emerald-600">
                            <Maximize2 className="h-3.5 w-3.5" />
                          </span>
                        </button>
                      )}
                    </div>
                  </li>
                )
              })}
            </ol>
          )}
        </div>

        {/* Footer */}
        <div className="flex gap-2.5 border-t border-slate-100 bg-slate-50/70 p-4 sm:px-6">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 cursor-pointer rounded-2xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
          >
            Cerrar
          </button>
          <button
            type="button"
            onClick={() => {
              onClose()
              onOpenAddService()
            }}
            className="inline-flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-2xl bg-emerald-500 px-4 py-2.5 text-sm font-bold text-slate-950 transition hover:bg-emerald-400"
          >
            <Plus className="h-4 w-4" />
            Nuevo servicio
          </button>
        </div>
      </div>

      {/* Photo lightbox viewer */}
      {lightboxPhoto && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Vista ampliada de comprobante"
          className="fixed inset-0 z-[60] flex flex-col items-center justify-center bg-slate-950/90 p-4 backdrop-blur-sm animate-fade-up"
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
