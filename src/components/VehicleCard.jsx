import { useState, useRef } from 'react'
import {
  Car,
  Gauge,
  Plus,
  History,
  Pencil,
  Check,
  X,
  ShieldCheck,
  AlertTriangle,
  Trash2,
  FileBadge2,
  Camera,
  Loader2,
} from 'lucide-react'
import { formatKm, evaluateReminder } from '../data/seedData'
import { compressImageToDataUrl } from '../utils/imageCompression'
import VehicleSilhouette, {
  VEHICLE_TYPES,
  getVehicleTypeLabel,
} from './VehicleSilhouette'

export default function VehicleCard({
  vehicle,
  onAddService,
  onViewHistory,
  onOpenPassport,
  onUpdateMileage,
  onUpdateVehiclePhoto,
  onUpdateVehicleType,
  onDeleteVehicle,
  onNotify,
  canDelete,
}) {
  const [editingKm, setEditingKm] = useState(false)
  const [kmInput, setKmInput] = useState(String(vehicle.mileage))
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [photoLoading, setPhotoLoading] = useState(false)
  const photoInputRef = useRef(null)

  const vehicleType = vehicle.vehicleType || 'sedan'

  const overdueCount = vehicle.reminders.filter(
    (r) => evaluateReminder(r, vehicle.mileage).level === 'overdue'
  ).length
  const soonCount = vehicle.reminders.filter(
    (r) => evaluateReminder(r, vehicle.mileage).level === 'soon'
  ).length

  const handleSaveKm = (e) => {
    e.preventDefault()
    const parsed = parseInt(kmInput.replace(/\D/g, ''), 10)
    if (Number.isNaN(parsed) || parsed < 0) return
    onUpdateMileage(vehicle.id, parsed)
    setEditingKm(false)
  }

  const handleOpenEditKm = () => {
    setKmInput(String(vehicle.mileage))
    setEditingKm(true)
  }

  const handlePhotoSelect = async (e) => {
    const file = e.target.files?.[0]
    if (!file) return

    setPhotoLoading(true)
    try {
      const compressed = await compressImageToDataUrl(file, {
        maxDimension: 800,
        quality: 0.72,
        maxBytes: 260 * 1024,
      })
      onUpdateVehiclePhoto(vehicle.id, compressed.dataUrl, compressed.sizeKb)
    } catch (err) {
      if (onNotify) {
        onNotify(err?.message || 'No se pudo cargar la foto del vehículo.')
      }
    } finally {
      setPhotoLoading(false)
      if (photoInputRef.current) photoInputRef.current.value = ''
    }
  }

  const handleRemovePhoto = () => {
    onUpdateVehiclePhoto(vehicle.id, null, 0)
    if (photoInputRef.current) photoInputRef.current.value = ''
  }

  return (
    <>
      <section
        aria-label="Tarjeta de vehículo"
        className="relative overflow-hidden rounded-3xl bg-slate-900 text-white shadow-xl shadow-slate-900/15 animate-fade-up"
      >
        {/* Subtle decorative background accents */}
        <div className="pointer-events-none absolute -bottom-20 -left-16 h-44 w-44 rounded-full bg-sky-500/15 blur-2xl" />

        {/* Hidden file input for vehicle cover photo */}
        <input
          ref={photoInputRef}
          type="file"
          accept="image/*"
          onChange={handlePhotoSelect}
          className="hidden"
          aria-label="Subir foto del vehículo"
        />

        {/* Top hero header with custom photo OR minimalist silhouette */}
        <div className="relative h-40 w-full overflow-hidden sm:h-44">
          {vehicle.photoDataUrl ? (
            <>
              <img
                src={vehicle.photoDataUrl}
                alt={`${vehicle.brand} ${vehicle.model} ${vehicle.year}`}
                className="h-full w-full object-cover object-center"
              />
              {/* Dark gradients ensure legible overlaid badges and smooth blend into card */}
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-slate-950/65 via-slate-900/25 to-slate-900" />
            </>
          ) : (
            <div className="relative h-full w-full bg-gradient-to-br from-slate-800 via-slate-900 to-slate-950">
              <div className="pointer-events-none absolute -top-12 -right-12 h-44 w-44 rounded-full bg-emerald-500/18 blur-2xl" />
              <div className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-slate-900 to-transparent" />
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center pt-2">
                <VehicleSilhouette
                  type={vehicleType}
                  variant="card"
                  className="text-emerald-200/80 opacity-95 drop-shadow-[0_6px_18px_rgba(34,211,238,0.18)]"
                />
              </div>
            </div>
          )}

          {/* Top overlay bar: passport label + status badge */}
          <div className="absolute inset-x-0 top-0 flex items-start justify-between gap-3 p-4 sm:p-5">
            <div className="flex items-center gap-2 text-xs font-medium tracking-wide text-slate-100 uppercase drop-shadow-xs">
              <span className="inline-flex h-7 w-7 items-center justify-center rounded-xl bg-slate-950/55 text-emerald-400 backdrop-blur-xs ring-1 ring-white/15">
                <Car className="h-4 w-4" />
              </span>
              <span>Pasaporte digital</span>
            </div>

            {overdueCount > 0 ? (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-950/75 px-3 py-1 text-xs font-semibold text-rose-100 backdrop-blur-xs ring-1 ring-rose-400/40">
                <AlertTriangle className="h-3.5 w-3.5 text-rose-300" />
                {overdueCount} {overdueCount === 1 ? 'pendiente' : 'pendientes'}
              </span>
            ) : soonCount > 0 ? (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-950/75 px-3 py-1 text-xs font-semibold text-amber-100 backdrop-blur-xs ring-1 ring-amber-400/40">
                <AlertTriangle className="h-3.5 w-3.5 text-amber-300" />
                {soonCount} {soonCount === 1 ? 'próximo' : 'próximos'}
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-950/75 px-3 py-1 text-xs font-semibold text-emerald-100 backdrop-blur-xs ring-1 ring-emerald-400/40">
                <ShieldCheck className="h-3.5 w-3.5 text-emerald-300" />
                Al día
              </span>
            )}
          </div>

          {/* Discrete photo actions in bottom-right of header */}
          <div className="absolute right-4 bottom-3 z-10 flex items-center gap-1.5 sm:right-5">
            {vehicle.photoDataUrl && (
              <button
                type="button"
                onClick={handleRemovePhoto}
                title="Quitar foto del vehículo"
                aria-label="Quitar foto del vehículo"
                className="inline-flex cursor-pointer items-center gap-1 rounded-full bg-slate-950/65 px-2.5 py-1 text-[11px] font-semibold text-slate-200 backdrop-blur-xs ring-1 ring-white/20 transition hover:bg-rose-600/85 hover:text-white hover:ring-rose-400/50"
              >
                <X className="h-3 w-3" />
                Quitar
              </button>
            )}

            <button
              type="button"
              onClick={() => photoInputRef.current?.click()}
              disabled={photoLoading}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-slate-950/65 px-3 py-1 text-[11px] font-semibold text-white backdrop-blur-xs ring-1 ring-white/25 transition hover:bg-slate-900/90 hover:ring-emerald-400/60 disabled:opacity-60"
            >
              {photoLoading ? (
                <>
                  <Loader2 className="h-3 w-3 animate-spin text-emerald-400" />
                  Optimizando...
                </>
              ) : (
                <>
                  <Camera className="h-3 w-3 text-emerald-400" />
                  {vehicle.photoDataUrl ? 'Cambiar foto' : 'Agregar foto'}
                </>
              )}
            </button>
          </div>
        </div>

        {/* Main card content */}
        <div className="relative px-5 pt-2 pb-5 sm:px-6 sm:pb-6">
          {/* Vehicle identity */}
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 className="text-2xl font-extrabold tracking-tight sm:text-3xl">
                {vehicle.brand} {vehicle.model}
              </h2>
              <div className="mt-1.5 flex flex-wrap items-center gap-2 text-sm text-slate-300">
                <span className="rounded-lg bg-white/10 px-2.5 py-0.5 font-semibold text-white">
                  {vehicle.year}
                </span>

                {/* Compact editable vehicle type selector */}
                <label className="relative inline-flex cursor-pointer items-center">
                  <span className="sr-only">Tipo de vehículo</span>
                  <select
                    value={vehicleType}
                    onChange={(e) =>
                      onUpdateVehicleType(vehicle.id, e.target.value)
                    }
                    title="Cambiar tipo de vehículo"
                    className="cursor-pointer appearance-none rounded-lg border border-white/15 bg-white/8 py-0.5 pr-6 pl-2.5 text-xs font-semibold text-slate-200 outline-none transition hover:bg-white/15 focus:border-emerald-400"
                  >
                    {VEHICLE_TYPES.map((t) => (
                      <option
                        key={t.id}
                        value={t.id}
                        className="bg-slate-900 text-white"
                      >
                        {t.label}
                      </option>
                    ))}
                  </select>
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute right-2 text-[9px] text-slate-400"
                  >
                    ▾
                  </span>
                </label>

                {vehicle.plate && (
                  <span className="rounded-lg border border-white/25 bg-white/5 px-2.5 py-0.5 font-mono text-xs font-semibold tracking-wider text-slate-100">
                    {vehicle.plate}
                  </span>
                )}
                {vehicle.color && (
                  <span className="text-slate-300">• {vehicle.color}</span>
                )}
              </div>
            </div>

            {canDelete && (
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                title={`Eliminar ${vehicle.brand} ${vehicle.model}`}
                aria-label={`Eliminar ${vehicle.brand} ${vehicle.model}`}
                className="cursor-pointer rounded-xl p-2 text-slate-400 transition hover:bg-white/10 hover:text-rose-300"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            )}
          </div>

          {/* Mileage readout box */}
          <div className="mt-5 rounded-2xl bg-white/8 p-4 ring-1 ring-white/10 backdrop-blur-xs">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-medium text-slate-300">
                <Gauge className="h-4 w-4 text-emerald-400" />
                <span>Kilometraje actual</span>
              </div>

              {!editingKm && (
                <button
                  type="button"
                  onClick={handleOpenEditKm}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-white/10 px-2.5 py-1 text-xs font-medium text-slate-200 transition hover:bg-white/20"
                >
                  <Pencil className="h-3 w-3" />
                  Actualizar
                </button>
              )}
            </div>

            {editingKm ? (
              <form
                onSubmit={handleSaveKm}
                className="mt-2.5 flex items-center gap-2"
              >
                <input
                  type="number"
                  min="0"
                  step="1"
                  inputMode="numeric"
                  value={kmInput}
                  onChange={(e) => setKmInput(e.target.value)}
                  autoFocus
                  className="w-full rounded-xl border border-white/20 bg-slate-950/60 px-3 py-2 text-lg font-bold text-white outline-none focus:border-emerald-400 focus:ring-2 focus:ring-emerald-400/30"
                  placeholder="Ej: 145500"
                />
                <button
                  type="submit"
                  aria-label="Guardar kilometraje"
                  className="inline-flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-xl bg-emerald-500 text-slate-950 transition hover:bg-emerald-400"
                >
                  <Check className="h-5 w-5" />
                </button>
                <button
                  type="button"
                  onClick={() => setEditingKm(false)}
                  aria-label="Cancelar"
                  className="inline-flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-xl bg-white/10 text-white transition hover:bg-white/20"
                >
                  <X className="h-5 w-5" />
                </button>
              </form>
            ) : (
              <div className="mt-1.5 flex items-baseline justify-between gap-2">
                <p className="text-3xl font-extrabold tracking-tight text-white tabular-nums sm:text-4xl">
                  {formatKm(vehicle.mileage)}
                </p>
                <span className="text-xs text-slate-400">
                  {vehicle.history.length}{' '}
                  {vehicle.history.length === 1 ? 'registro' : 'registros'}
                </span>
              </div>
            )}
          </div>

          {/* Main CTA buttons */}
          <div className="mt-5 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <button
              type="button"
              onClick={onAddService}
              className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-2xl bg-emerald-500 px-4 py-3.5 text-sm font-bold text-slate-950 shadow-lg shadow-emerald-500/20 transition hover:bg-emerald-400 active:scale-[0.99]"
            >
              <Plus className="h-4.5 w-4.5 stroke-[2.5]" />
              Agregar servicio
            </button>

            <button
              type="button"
              onClick={onViewHistory}
              className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-2xl bg-white/12 px-4 py-3.5 text-sm font-semibold text-white ring-1 ring-white/15 transition hover:bg-white/20 active:scale-[0.99]"
            >
              <History className="h-4.5 w-4.5" />
              Ver historial
            </button>

            <button
              type="button"
              onClick={onOpenPassport}
              className="sm:col-span-2 inline-flex cursor-pointer items-center justify-center gap-2 rounded-2xl border border-emerald-400/35 bg-emerald-500/12 px-4 py-3 text-sm font-bold text-emerald-200 transition hover:bg-emerald-500/20 hover:text-white active:scale-[0.99]"
            >
              <FileBadge2 className="h-4.5 w-4.5 text-emerald-300" />
              Pasaporte Vehicular
              <span className="rounded-full bg-emerald-400/20 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-emerald-200">
                Compartir / PDF
              </span>
            </button>
          </div>
        </div>
      </section>

      {confirmDelete && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-vehicle-title"
          className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/60 p-0 backdrop-blur-xs sm:items-center sm:p-4"
          onClick={() => setConfirmDelete(false)}
        >
          <div
            className="w-full max-w-sm rounded-t-3xl bg-white p-5 text-slate-900 shadow-2xl sm:rounded-3xl sm:p-6 animate-modal-in"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-rose-100 text-rose-600">
                <Trash2 className="h-5 w-5" />
              </div>
              <div>
                <h3
                  id="delete-vehicle-title"
                  className="text-base font-bold text-slate-900"
                >
                  ¿Eliminar vehículo?
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-slate-600">
                  Vas a eliminar{' '}
                  <span className="font-bold text-slate-900">
                    {vehicle.brand} {vehicle.model} {vehicle.year}
                  </span>{' '}
                  ({getVehicleTypeLabel(vehicleType)}) junto con su historial de
                  servicios y alertas guardadas. Esta acción no se puede
                  deshacer.
                </p>
              </div>
            </div>

            <div className="mt-5 flex gap-2.5">
              <button
                type="button"
                onClick={() => setConfirmDelete(false)}
                className="flex-1 cursor-pointer rounded-2xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => {
                  setConfirmDelete(false)
                  onDeleteVehicle(vehicle.id)
                }}
                className="flex-1 cursor-pointer rounded-2xl bg-rose-600 px-4 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-rose-500"
              >
                Sí, eliminar
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
