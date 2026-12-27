import {
  AlertCircle,
  Clock,
  CheckCircle2,
  Plus,
  Wrench,
  CalendarClock,
} from 'lucide-react'
import { evaluateReminder, formatKm } from '../data/seedData'

const LEVEL_STYLES = {
  overdue: {
    card: 'border-rose-200 bg-rose-50/70',
    badge: 'bg-rose-100 text-rose-700',
    bar: 'bg-rose-500',
    iconWrap: 'bg-rose-100 text-rose-600',
    Icon: AlertCircle,
  },
  soon: {
    card: 'border-amber-200 bg-amber-50/70',
    badge: 'bg-amber-100 text-amber-800',
    bar: 'bg-amber-500',
    iconWrap: 'bg-amber-100 text-amber-600',
    Icon: Clock,
  },
  ok: {
    card: 'border-slate-200 bg-slate-50/60',
    badge: 'bg-emerald-100 text-emerald-700',
    bar: 'bg-emerald-500',
    iconWrap: 'bg-slate-200/80 text-slate-600',
    Icon: CheckCircle2,
  },
}

const SORT_PRIORITY = {
  overdue: 0,
  soon: 1,
  ok: 2,
}

export default function UpcomingServices({
  vehicle,
  onCompleteReminder,
  onOpenAddReminder,
}) {
  const enriched = vehicle.reminders
    .map((reminder) => ({
      reminder,
      status: evaluateReminder(reminder, vehicle.mileage),
    }))
    .sort((a, b) => {
      const pDiff = SORT_PRIORITY[a.status.level] - SORT_PRIORITY[b.status.level]
      if (pDiff !== 0) return pDiff
      return a.status.diff - b.status.diff
    })

  return (
    <section
      aria-label="Próximos servicios"
      className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-sm sm:p-6 animate-fade-up"
    >
      <div className="flex items-center justify-between gap-3">
        <div>
          <h3 className="flex items-center gap-2 text-lg font-bold text-slate-900">
            <CalendarClock className="h-5 w-5 text-emerald-600" />
            Próximos servicios
          </h3>
          <p className="mt-0.5 text-xs text-slate-500">
            Alertas calculadas para tu {vehicle.brand} {vehicle.model}
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenAddReminder}
          className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-100"
        >
          <Plus className="h-3.5 w-3.5" />
          Alerta
        </button>
      </div>

      {enriched.length === 0 ? (
        <div className="mt-5 rounded-2xl border border-dashed border-slate-200 bg-slate-50 p-6 text-center">
          <Wrench className="mx-auto h-7 w-7 text-slate-400" />
          <p className="mt-2 text-sm font-semibold text-slate-700">
            Sin recordatorios pendientes
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Agrega una alerta para controlar tu próximo mantenimiento.
          </p>
        </div>
      ) : (
        <ul className="mt-4 space-y-3">
          {enriched.map(({ reminder, status }) => {
            const style = LEVEL_STYLES[status.level]
            const StatusIcon = style.Icon

            return (
              <li
                key={reminder.id}
                className={`rounded-2xl border p-4 transition ${style.card}`}
              >
                <div className="flex items-start gap-3">
                  <div
                    className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${style.iconWrap}`}
                  >
                    <StatusIcon className="h-4.5 w-4.5" />
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-sm font-bold text-slate-900">
                        {reminder.title}
                      </p>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${style.badge}`}
                      >
                        {status.label}
                      </span>
                    </div>

                    <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
                      <span className="font-semibold text-slate-700">
                        {status.detail}
                      </span>
                      <span className="text-slate-400">•</span>
                      <span className="text-slate-500 tabular-nums">
                        Meta: {formatKm(reminder.dueMileage)}
                      </span>
                    </div>

                    {reminder.notes && (
                      <p className="mt-1 text-xs text-slate-500">{reminder.notes}</p>
                    )}

                    {/* Progress bar + quick action */}
                    <div className="mt-3 flex items-center gap-3">
                      <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-200/80">
                        <div
                          className={`h-full rounded-full transition-all duration-500 ${style.bar}`}
                          style={{ width: `${status.progress}%` }}
                        />
                      </div>

                      <button
                        type="button"
                        onClick={() => onCompleteReminder(reminder)}
                        className="shrink-0 cursor-pointer rounded-xl bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 shadow-xs ring-1 ring-slate-200 transition hover:bg-slate-900 hover:text-white hover:ring-slate-900"
                      >
                        Listo
                      </button>
                    </div>
                  </div>
                </div>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}
