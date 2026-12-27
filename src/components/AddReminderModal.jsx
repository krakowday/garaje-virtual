import { useState, useEffect } from 'react'
import { X, BellPlus } from 'lucide-react'
import { formatKm } from '../data/seedData'

export default function AddReminderModal({
  isOpen,
  vehicle,
  onClose,
  onSaveReminder,
}) {
  const [title, setTitle] = useState('')
  const [inKm, setInKm] = useState('5000')
  const [notes, setNotes] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    if (!isOpen) return
    setTitle('')
    setInKm('5000')
    setNotes('')
    setError('')
  }, [isOpen])

  if (!isOpen || !vehicle) return null

  const numericInKm = parseInt(inKm.replace(/\D/g, ''), 10)
  const targetKm = !Number.isNaN(numericInKm) ? vehicle.mileage + numericInKm : null

  const handleSubmit = (e) => {
    e.preventDefault()
    if (!title.trim()) {
      setError('Escribe qué servicio quieres recordar.')
      return
    }
    if (Number.isNaN(numericInKm) || numericInKm <= 0) {
      setError('Ingresa una cantidad de kilómetros válida.')
      return
    }

    onSaveReminder({
      vehicleId: vehicle.id,
      title: title.trim(),
      dueMileage: vehicle.mileage + numericInKm,
      intervalKm: numericInKm,
      notes: notes.trim(),
    })
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="add-reminder-title"
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/55 p-0 backdrop-blur-xs sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-t-3xl bg-white p-5 shadow-2xl sm:rounded-3xl sm:p-6 animate-modal-in"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-amber-100 text-amber-700">
              <BellPlus className="h-5 w-5" />
            </div>
            <div>
              <h2
                id="add-reminder-title"
                className="text-lg font-bold text-slate-900"
              >
                Nueva alerta de servicio
              </h2>
              <p className="text-xs text-slate-500">
                {vehicle.brand} {vehicle.model} ({formatKm(vehicle.mileage)})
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
          <div>
            <label
              htmlFor="rem-title"
              className="mb-1.5 block text-xs font-semibold text-slate-700"
            >
              Servicio a recordar
            </label>
            <input
              id="rem-title"
              type="text"
              value={title}
              onChange={(e) => {
                setTitle(e.target.value)
                setError('')
              }}
              placeholder="Ej: Cambio de correa de tiempo"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 outline-none focus:border-emerald-500 focus:bg-white focus:ring-2 focus:ring-emerald-500/20"
            />
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between gap-2">
              <label
                htmlFor="rem-km"
                className="text-xs font-semibold text-slate-700"
              >
                ¿En cuántos km toca?
              </label>
              {targetKm !== null && (
                <span className="text-[11px] font-semibold text-emerald-700 tabular-nums">
                  Meta: {formatKm(targetKm)}
                </span>
              )}
            </div>
            <input
              id="rem-km"
              type="number"
              inputMode="numeric"
              min="100"
              step="100"
              value={inKm}
              onChange={(e) => {
                setInKm(e.target.value)
                setError('')
              }}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-emerald-500 focus:bg-white focus:ring-2 focus:ring-emerald-500/20"
            />
          </div>

          <div>
            <label
              htmlFor="rem-notes"
              className="mb-1.5 block text-xs font-semibold text-slate-700"
            >
              Nota <span className="font-normal text-slate-400">(opcional)</span>
            </label>
            <input
              id="rem-notes"
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Ej: Revisar tensor y bomba de agua"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 outline-none focus:border-emerald-500 focus:bg-white focus:ring-2 focus:ring-emerald-500/20"
            />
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
              className="flex-1 cursor-pointer rounded-2xl bg-slate-900 px-4 py-3 text-sm font-bold text-white transition hover:bg-slate-800"
            >
              Crear alerta
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
