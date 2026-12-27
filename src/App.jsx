import { useState, useEffect, useCallback } from 'react'
import {
  Car,
  CheckCircle2,
  RotateCcw,
  Database,
  LogIn,
  LogOut,
  Cloud,
  CloudUpload,
  Loader2,
  AlertCircle,
} from 'lucide-react'
import {
  createSeedData,
  loadGarageData,
  saveGarageData,
  generateId,
  formatKm,
  formatVehicleText,
  sortServicesByDateDesc,
} from './data/seedData'
import { supabase, isSupabaseConfigured } from './lib/supabase'
import {
  fetchUserGarage,
  createVehicleInCloud,
  updateVehicleInCloud,
  deleteVehicleInCloud,
  createMaintenanceLogInCloud,
  deleteMaintenanceLogInCloud,
  uploadImageDataUrl,
  removeStoragePhoto,
  migrateLocalVehiclesToCloud,
} from './lib/supabaseService'
import VehicleCard from './components/VehicleCard'
import UpcomingServices from './components/UpcomingServices'
import AddVehicleForm from './components/AddVehicleForm'
import AddServiceModal from './components/AddServiceModal'
import HistoryModal from './components/HistoryModal'
import AddReminderModal from './components/AddReminderModal'
import PassportModal from './components/PassportModal'
import AuthModal from './components/AuthModal'

function formatCloudError(err) {
  const msg = String(err?.message || '')
  if (msg.toLowerCase().includes('relation') && msg.toLowerCase().includes('does not exist')) {
    return 'Primero ejecuta supabase/schema.sql en el SQL Editor de Supabase.'
  }
  if (msg.toLowerCase().includes('bucket') || msg.toLowerCase().includes('storage')) {
    return 'Verifica que el bucket "vehiculos-fotos" y sus políticas RLS estén creadas en Supabase.'
  }
  return msg || 'Ocurrió un error al sincronizar con Supabase.'
}

export default function App() {
  const [localGarage, setLocalGarage] = useState(() => loadGarageData())
  const [cloudVehicles, setCloudVehicles] = useState([])
  const [cloudSelectedId, setCloudSelectedId] = useState(null)
  const [session, setSession] = useState(null)
  const [authReady, setAuthReady] = useState(!isSupabaseConfigured)
  const [cloudLoading, setCloudLoading] = useState(false)
  const [cloudError, setCloudError] = useState('')
  const [migrating, setMigrating] = useState(false)

  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false)
  const [isAddServiceOpen, setIsAddServiceOpen] = useState(false)
  const [prefillReminder, setPrefillReminder] = useState(null)
  const [isHistoryOpen, setIsHistoryOpen] = useState(false)
  const [isPassportOpen, setIsPassportOpen] = useState(false)
  const [isAddReminderOpen, setIsAddReminderOpen] = useState(false)
  const [toast, setToast] = useState(null)

  const user = session?.user || null
  const isCloudMode = Boolean(user && isSupabaseConfigured)

  const showToast = useCallback((message) => {
    setToast(message)
  }, [])

  useEffect(() => {
    if (!toast) return
    const timer = window.setTimeout(() => setToast(null), 3600)
    return () => window.clearTimeout(timer)
  }, [toast])

  // Persist local demo garage safely
  useEffect(() => {
    const result = saveGarageData(localGarage)
    if (!result.ok && result.error === 'quota') {
      setToast(
        'Espacio lleno en el navegador. Elimina fotos o registros antiguos para seguir guardando.'
      )
    }
  }, [localGarage])

  // Listen to Supabase Auth session changes
  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) {
      setAuthReady(true)
      return
    }

    let mounted = true
    supabase.auth.getSession().then(({ data }) => {
      if (!mounted) return
      setSession(data.session || null)
      setAuthReady(true)
    })

    const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (!mounted) return
      setSession(nextSession || null)
      if (!nextSession) {
        setCloudVehicles([])
        setCloudSelectedId(null)
        setCloudError('')
      }
    })

    return () => {
      mounted = false
      listener?.subscription?.unsubscribe()
    }
  }, [])

  const loadCloudGarage = useCallback(async (userId) => {
    setCloudLoading(true)
    setCloudError('')
    try {
      const vehicles = await fetchUserGarage(userId)
      setCloudVehicles(vehicles)
      setCloudSelectedId((prev) =>
        vehicles.some((v) => v.id === prev) ? prev : vehicles[0]?.id || null
      )
    } catch (err) {
      setCloudError(formatCloudError(err))
    } finally {
      setCloudLoading(false)
    }
  }, [])

  useEffect(() => {
    if (user?.id && isSupabaseConfigured) {
      loadCloudGarage(user.id)
    }
  }, [user?.id, loadCloudGarage])

  const vehicles = isCloudMode ? cloudVehicles : localGarage.vehicles
  const selectedVehicleId = isCloudMode
    ? cloudSelectedId
    : localGarage.selectedVehicleId
  const activeVehicle =
    vehicles.find((v) => v.id === selectedVehicleId) || vehicles[0] || null

  const handleSelectVehicle = (vehicleId) => {
    if (isCloudMode) {
      setCloudSelectedId(vehicleId)
    } else {
      setLocalGarage((prev) => ({ ...prev, selectedVehicleId: vehicleId }))
    }
  }

  const handleSignOut = async () => {
    if (!supabase) return
    await supabase.auth.signOut()
    setIsPassportOpen(false)
    setIsHistoryOpen(false)
    setIsAddServiceOpen(false)
    setIsAddReminderOpen(false)
    showToast('Sesión cerrada. Volviste al modo prueba local.')
  }

  const handleMigrateLocalToCloud = async () => {
    if (!user?.id) return
    setMigrating(true)
    setCloudError('')
    try {
      await migrateLocalVehiclesToCloud(user.id, localGarage.vehicles)
      await loadCloudGarage(user.id)
      showToast('¡Tu garaje local se subió correctamente a Supabase!')
    } catch (err) {
      const msg = formatCloudError(err)
      setCloudError(msg)
      showToast(msg)
    } finally {
      setMigrating(false)
    }
  }

  const handleAddVehicle = async ({
    brand,
    model,
    year,
    mileage,
    vehicleType,
  }) => {
    const formattedBrand = formatVehicleText(brand)
    const formattedModel = formatVehicleText(model)
    const defaultReminders = [
      {
        id: generateId('rem'),
        title: 'Cambio de aceite y filtro',
        dueMileage: mileage + 5000,
        intervalKm: 5000,
        notes: 'Intervalo preventivo estándar cada 5.000 km',
        status: 'scheduled',
      },
      {
        id: generateId('rem'),
        title: 'Rotación de cauchos',
        dueMileage: mileage + 10000,
        intervalKm: 10000,
        notes: 'Ayuda a extender la vida útil de tus cauchos',
        status: 'scheduled',
      },
    ]

    if (isCloudMode) {
      try {
        const created = await createVehicleInCloud(user.id, {
          brand: formattedBrand,
          model: formattedModel,
          year,
          vehicleType: vehicleType || 'sedan',
          mileage,
          reminders: defaultReminders,
        })
        setCloudVehicles((prev) => [...prev, created])
        setCloudSelectedId(created.id)
        showToast(
          `¡${formattedBrand} ${formattedModel} ${year} guardado en la nube!`
        )
        window.scrollTo({ top: 0, behavior: 'smooth' })
      } catch (err) {
        showToast(formatCloudError(err))
      }
      return
    }

    const newVehicle = {
      id: generateId('veh'),
      brand: formattedBrand,
      model: formattedModel,
      year,
      mileage,
      vehicleType: vehicleType || 'sedan',
      photoDataUrl: null,
      plate: '',
      color: '',
      reminders: defaultReminders,
      history: [],
    }

    setLocalGarage((prev) => ({
      selectedVehicleId: newVehicle.id,
      vehicles: [...prev.vehicles, newVehicle],
    }))

    showToast(
      `¡${formattedBrand} ${formattedModel} ${year} agregado a tu Garaje Virtual!`
    )
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const handleDeleteVehicle = async (vehicleId) => {
    if (isCloudMode) {
      const target = cloudVehicles.find((v) => v.id === vehicleId)
      const pathsToRemove = [
        target?.photoPath,
        ...(target?.history || []).map((h) => h.photoPath),
      ]
      try {
        await deleteVehicleInCloud(vehicleId, pathsToRemove)
        setCloudVehicles((prev) => {
          const remaining = prev.filter((v) => v.id !== vehicleId)
          setCloudSelectedId(remaining[0]?.id || null)
          return remaining
        })
        showToast('Vehículo eliminado de tu cuenta.')
      } catch (err) {
        showToast(formatCloudError(err))
      }
      return
    }

    setLocalGarage((prev) => {
      if (prev.vehicles.length <= 1) return prev
      const remaining = prev.vehicles.filter((v) => v.id !== vehicleId)
      return {
        selectedVehicleId: remaining[0].id,
        vehicles: remaining,
      }
    })
    showToast('Vehículo eliminado del garaje.')
  }

  const handleUpdateMileage = async (vehicleId, newMileage) => {
    if (isCloudMode) {
      try {
        await updateVehicleInCloud(vehicleId, { mileage: newMileage })
        setCloudVehicles((prev) =>
          prev.map((v) =>
            v.id === vehicleId ? { ...v, mileage: newMileage } : v
          )
        )
        showToast(`Kilometraje actualizado a ${formatKm(newMileage)}`)
      } catch (err) {
        showToast(formatCloudError(err))
      }
      return
    }

    setLocalGarage((prev) => ({
      ...prev,
      vehicles: prev.vehicles.map((v) =>
        v.id === vehicleId ? { ...v, mileage: newMileage } : v
      ),
    }))
    showToast(`Kilometraje actualizado a ${formatKm(newMileage)}`)
  }

  const handleUpdateVehiclePhoto = async (
    vehicleId,
    photoDataUrl,
    sizeKb = 0
  ) => {
    if (isCloudMode) {
      const target = cloudVehicles.find((v) => v.id === vehicleId)
      const previousPath = target?.photoPath || null
      try {
        if (photoDataUrl) {
          const uploaded = await uploadImageDataUrl(
            user.id,
            'vehicles',
            photoDataUrl
          )
          await updateVehicleInCloud(vehicleId, { photo_url: uploaded.path })
          await removeStoragePhoto(previousPath)
          setCloudVehicles((prev) =>
            prev.map((v) =>
              v.id === vehicleId
                ? {
                    ...v,
                    photoPath: uploaded.path,
                    photoDataUrl: uploaded.signedUrl,
                  }
                : v
            )
          )
          showToast(`Foto guardada en Supabase (~${sizeKb} KB).`)
        } else {
          await updateVehicleInCloud(vehicleId, { photo_url: null })
          await removeStoragePhoto(previousPath)
          setCloudVehicles((prev) =>
            prev.map((v) =>
              v.id === vehicleId
                ? { ...v, photoPath: null, photoDataUrl: null }
                : v
            )
          )
          showToast('Foto del vehículo eliminada.')
        }
      } catch (err) {
        showToast(formatCloudError(err))
      }
      return
    }

    setLocalGarage((prev) => ({
      ...prev,
      vehicles: prev.vehicles.map((v) =>
        v.id === vehicleId ? { ...v, photoDataUrl } : v
      ),
    }))
    if (photoDataUrl) {
      showToast(`Foto del vehículo guardada (~${sizeKb} KB).`)
    } else {
      showToast('Foto del vehículo eliminada.')
    }
  }

  const handleUpdateVehicleType = async (vehicleId, vehicleType) => {
    if (isCloudMode) {
      try {
        await updateVehicleInCloud(vehicleId, { vehicle_type: vehicleType })
        setCloudVehicles((prev) =>
          prev.map((v) => (v.id === vehicleId ? { ...v, vehicleType } : v))
        )
      } catch (err) {
        showToast(formatCloudError(err))
      }
      return
    }

    setLocalGarage((prev) => ({
      ...prev,
      vehicles: prev.vehicles.map((v) =>
        v.id === vehicleId ? { ...v, vehicleType } : v
      ),
    }))
  }

  const handleOpenAddService = (reminder = null) => {
    setPrefillReminder(reminder)
    setIsAddServiceOpen(true)
  }

  const computeUpdatedReminders = (vehicle, reminderId, service, mileage, nextIntervalKm) => {
    let updatedReminders = [...(vehicle.reminders || [])]

    if (reminderId) {
      if (nextIntervalKm > 0) {
        updatedReminders = updatedReminders.map((r) =>
          r.id === reminderId
            ? {
                ...r,
                dueMileage: mileage + nextIntervalKm,
                intervalKm: nextIntervalKm,
                status: 'scheduled',
              }
            : r
        )
      } else {
        updatedReminders = updatedReminders.filter((r) => r.id !== reminderId)
      }
    } else if (nextIntervalKm > 0) {
      const matchingIdx = updatedReminders.findIndex(
        (r) => r.title.toLowerCase() === service.toLowerCase()
      )
      if (matchingIdx >= 0) {
        updatedReminders[matchingIdx] = {
          ...updatedReminders[matchingIdx],
          dueMileage: mileage + nextIntervalKm,
          intervalKm: nextIntervalKm,
          status: 'scheduled',
        }
      } else {
        updatedReminders.push({
          id: generateId('rem'),
          title: service,
          dueMileage: mileage + nextIntervalKm,
          intervalKm: nextIntervalKm,
          notes: '',
          status: 'scheduled',
        })
      }
    }

    return updatedReminders
  }

  const handleSaveService = async ({
    vehicleId,
    reminderId,
    service,
    date,
    mileage,
    workshop,
    costUsd,
    notes,
    photoDataUrl,
    photoSizeKb,
    photoName,
    nextIntervalKm,
  }) => {
    if (isCloudMode) {
      const target = cloudVehicles.find((v) => v.id === vehicleId)
      if (!target) return
      try {
        const savedLog = await createMaintenanceLogInCloud(user.id, vehicleId, {
          service,
          date,
          mileage,
          costUsd,
          workshop,
          notes,
          photoDataUrl,
        })
        const updatedMileage = Math.max(target.mileage, mileage)
        const updatedReminders = computeUpdatedReminders(
          target,
          reminderId,
          service,
          mileage,
          nextIntervalKm
        )

        await updateVehicleInCloud(vehicleId, {
          mileage: updatedMileage,
          reminders: updatedReminders,
        })

        setCloudVehicles((prev) =>
          prev.map((v) =>
            v.id === vehicleId
              ? {
                  ...v,
                  mileage: updatedMileage,
                  reminders: updatedReminders,
                  history: sortServicesByDateDesc([savedLog, ...v.history]),
                }
              : v
          )
        )

        setIsAddServiceOpen(false)
        setPrefillReminder(null)
        showToast(`Servicio "${service}" guardado en Supabase.`)
      } catch (err) {
        showToast(formatCloudError(err))
      }
      return
    }

    const newEntry = {
      id: generateId('srv'),
      service,
      date,
      mileage,
      workshop,
      costUsd,
      notes,
      ...(photoDataUrl ? { photoDataUrl, photoSizeKb, photoName } : {}),
    }

    setLocalGarage((prev) => ({
      ...prev,
      vehicles: prev.vehicles.map((v) => {
        if (v.id !== vehicleId) return v

        const updatedMileage = Math.max(v.mileage, mileage)
        const updatedReminders = computeUpdatedReminders(
          v,
          reminderId,
          service,
          mileage,
          nextIntervalKm
        )

        return {
          ...v,
          mileage: updatedMileage,
          history: sortServicesByDateDesc([newEntry, ...v.history]),
          reminders: updatedReminders,
        }
      }),
    }))

    setIsAddServiceOpen(false)
    setPrefillReminder(null)
    showToast(`Servicio "${service}" guardado en el historial.`)
  }

  const handleDeleteService = async (vehicleId, serviceId) => {
    if (isCloudMode) {
      const targetVeh = cloudVehicles.find((v) => v.id === vehicleId)
      const targetLog = targetVeh?.history.find((s) => s.id === serviceId)
      try {
        await deleteMaintenanceLogInCloud(serviceId, targetLog?.photoPath)
        setCloudVehicles((prev) =>
          prev.map((v) =>
            v.id === vehicleId
              ? { ...v, history: v.history.filter((s) => s.id !== serviceId) }
              : v
          )
        )
        showToast('Registro eliminado de Supabase.')
      } catch (err) {
        showToast(formatCloudError(err))
      }
      return
    }

    setLocalGarage((prev) => ({
      ...prev,
      vehicles: prev.vehicles.map((v) =>
        v.id === vehicleId
          ? { ...v, history: v.history.filter((s) => s.id !== serviceId) }
          : v
      ),
    }))
    showToast('Registro eliminado del historial.')
  }

  const handleSaveReminder = async ({
    vehicleId,
    title,
    dueMileage,
    intervalKm,
    notes,
  }) => {
    const newReminder = {
      id: generateId('rem'),
      title,
      dueMileage,
      intervalKm,
      notes,
      status: 'scheduled',
    }

    if (isCloudMode) {
      const target = cloudVehicles.find((v) => v.id === vehicleId)
      if (!target) return
      const updatedReminders = [...(target.reminders || []), newReminder]
      try {
        await updateVehicleInCloud(vehicleId, { reminders: updatedReminders })
        setCloudVehicles((prev) =>
          prev.map((v) =>
            v.id === vehicleId ? { ...v, reminders: updatedReminders } : v
          )
        )
        setIsAddReminderOpen(false)
        showToast(`Alerta "${title}" guardada en Supabase.`)
      } catch (err) {
        showToast(formatCloudError(err))
      }
      return
    }

    setLocalGarage((prev) => ({
      ...prev,
      vehicles: prev.vehicles.map((v) =>
        v.id === vehicleId
          ? { ...v, reminders: [...v.reminders, newReminder] }
          : v
      ),
    }))
    setIsAddReminderOpen(false)
    showToast(`Alerta "${title}" creada correctamente.`)
  }

  const handleResetDemo = () => {
    const fresh = createSeedData()
    setLocalGarage(fresh)
    showToast('Datos de ejemplo restaurados.')
  }

  return (
    <div className="app-page-wrapper min-h-screen pb-14">
      <div className="app-shell-root">
        {/* Top header */}
        <header className="sticky top-0 z-30 border-b border-slate-200/70 bg-white/80 backdrop-blur-md">
          <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-slate-900 text-emerald-400 shadow-sm">
                <Car className="h-5 w-5" />
              </div>
              <div>
                <h1 className="text-lg font-extrabold leading-tight tracking-tight text-slate-900 sm:text-xl">
                  Garaje Virtual
                </h1>
                <p className="text-xs font-medium text-slate-500">
                  Tu pasaporte vehicular al día
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              {isCloudMode ? (
                <>
                  <span
                    title={user.email}
                    className="hidden items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-[11px] font-semibold text-emerald-800 sm:inline-flex"
                  >
                    <Cloud className="h-3.5 w-3.5 text-emerald-600" />
                    <span className="max-w-[150px] truncate">{user.email}</span>
                  </span>
                  <button
                    type="button"
                    onClick={handleSignOut}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 transition hover:bg-slate-100"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    <span>Salir</span>
                  </button>
                </>
              ) : (
                <>
                  <span className="hidden items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-[11px] font-semibold text-slate-600 sm:inline-flex">
                    <span className="h-1.5 w-1.5 rounded-full bg-amber-400" />
                    Modo local
                  </span>
                  <button
                    type="button"
                    onClick={() => setIsAuthModalOpen(true)}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-slate-900 px-3.5 py-1.5 text-xs font-bold text-white shadow-xs transition hover:bg-slate-800"
                  >
                    <LogIn className="h-3.5 w-3.5 text-emerald-400" />
                    <span>Iniciar sesión</span>
                  </button>
                </>
              )}
            </div>
          </div>
        </header>

        {/* Main content */}
        <main className="mx-auto max-w-5xl px-4 pt-5 sm:px-6 sm:pt-7">
          {cloudError && (
            <div className="mb-4 flex items-start gap-2.5 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-800">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
              <span>{cloudError}</span>
            </div>
          )}

          {!authReady || (isCloudMode && cloudLoading) ? (
            <div className="flex flex-col items-center justify-center rounded-3xl border border-slate-200/80 bg-white p-12 text-center shadow-sm">
              <Loader2 className="h-7 w-7 animate-spin text-emerald-600" />
              <p className="mt-3 text-sm font-bold text-slate-800">
                Cargando tu Garaje Virtual...
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Sincronizando datos de forma segura con Supabase
              </p>
            </div>
          ) : (
            <>
              {/* Vehicle switcher pills (visible when user has 2+ vehicles) */}
              {vehicles.length > 1 && (
                <div className="mb-4 flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
                  {vehicles.map((veh) => {
                    const isSelected = activeVehicle && veh.id === activeVehicle.id
                    return (
                      <button
                        key={veh.id}
                        type="button"
                        onClick={() => handleSelectVehicle(veh.id)}
                        className={`inline-flex shrink-0 cursor-pointer items-center gap-2 rounded-full px-4 py-2 text-xs font-bold transition ${
                          isSelected
                            ? 'bg-slate-900 text-white shadow-sm'
                            : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        <Car className="h-3.5 w-3.5" />
                        {veh.brand} {veh.model} {veh.year}
                      </button>
                    )
                  })}
                </div>
              )}

              {/* Empty cloud garage welcome + 1-click migration */}
              {isCloudMode && !activeVehicle ? (
                <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 lg:items-start lg:gap-6">
                  <div className="rounded-3xl border border-slate-200/80 bg-white p-6 text-center shadow-sm lg:col-span-6">
                    <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-900 text-emerald-400">
                      <CloudUpload className="h-6 w-6" />
                    </div>
                    <h2 className="mt-4 text-lg font-extrabold text-slate-900">
                      ¡Bienvenido a tu garaje en la nube!
                    </h2>
                    <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                      Tu cuenta todavía no tiene vehículos guardados. Registra tu
                      primer carro con el formulario o sube el garaje que tenías
                      en este navegador.
                    </p>
                    {localGarage.vehicles.length > 0 && (
                      <button
                        type="button"
                        disabled={migrating}
                        onClick={handleMigrateLocalToCloud}
                        className="mt-5 inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-2xl bg-emerald-500 px-4 py-3 text-sm font-bold text-slate-950 shadow-sm transition hover:bg-emerald-400 disabled:opacity-60"
                      >
                        {migrating ? (
                          <>
                            <Loader2 className="h-4 w-4 animate-spin" />
                            Subiendo tu garaje...
                          </>
                        ) : (
                          <>
                            <CloudUpload className="h-4.5 w-4.5" />
                            Subir mis {localGarage.vehicles.length}{' '}
                            {localGarage.vehicles.length === 1
                              ? 'vehículo local'
                              : 'vehículos locales'}
                          </>
                        )}
                      </button>
                    )}
                  </div>

                  <div className="lg:col-span-6">
                    <AddVehicleForm onAddVehicle={handleAddVehicle} />
                  </div>
                </div>
              ) : (
                /* Mobile-first single column -> clean two-column dashboard on desktop */
                <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 lg:items-start lg:gap-6">
                  <div className="space-y-5 lg:col-span-6">
                    <VehicleCard
                      vehicle={activeVehicle}
                      onAddService={() => handleOpenAddService(null)}
                      onViewHistory={() => setIsHistoryOpen(true)}
                      onOpenPassport={() => setIsPassportOpen(true)}
                      onUpdateMileage={handleUpdateMileage}
                      onUpdateVehiclePhoto={handleUpdateVehiclePhoto}
                      onUpdateVehicleType={handleUpdateVehicleType}
                      onDeleteVehicle={handleDeleteVehicle}
                      onNotify={showToast}
                      canDelete={isCloudMode || vehicles.length > 1}
                    />

                    <AddVehicleForm onAddVehicle={handleAddVehicle} />
                  </div>

                  <div className="lg:col-span-6">
                    <UpcomingServices
                      vehicle={activeVehicle}
                      onCompleteReminder={(reminder) =>
                        handleOpenAddService(reminder)
                      }
                      onOpenAddReminder={() => setIsAddReminderOpen(true)}
                    />
                  </div>
                </div>
              )}
            </>
          )}

          {/* Footer info */}
          <footer className="mt-8 flex flex-col items-center justify-between gap-3 border-t border-slate-200/80 pt-5 text-center text-xs text-slate-500 sm:flex-row sm:text-left">
            <p className="inline-flex items-center gap-1.5">
              {isCloudMode ? (
                <>
                  <Cloud className="h-3.5 w-3.5 text-emerald-600" />
                  Conectado a Supabase. Tus vehículos y fotos están protegidos en
                  tu cuenta privada.
                </>
              ) : (
                <>
                  <Database className="h-3.5 w-3.5 text-slate-400" />
                  Modo prueba local (localStorage). Inicia sesión arriba para
                  guardar en Supabase.
                </>
              )}
            </p>
            {!isCloudMode && (
              <button
                type="button"
                onClick={handleResetDemo}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-3 py-1.5 font-semibold text-slate-600 transition hover:bg-slate-200/60 hover:text-slate-900"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Restaurar datos de ejemplo
              </button>
            )}
          </footer>
        </main>
      </div>

      {/* Modals */}
      <AuthModal
        isOpen={isAuthModalOpen}
        onClose={() => setIsAuthModalOpen(false)}
        onAuthSuccess={(signedUser) => {
          showToast(`¡Bienvenido, ${signedUser.email}!`)
        }}
      />

      <AddServiceModal
        isOpen={isAddServiceOpen}
        vehicle={activeVehicle}
        prefillReminder={prefillReminder}
        onClose={() => {
          setIsAddServiceOpen(false)
          setPrefillReminder(null)
        }}
        onSaveService={handleSaveService}
      />

      <HistoryModal
        isOpen={isHistoryOpen}
        vehicle={activeVehicle}
        onClose={() => setIsHistoryOpen(false)}
        onDeleteService={handleDeleteService}
        onOpenAddService={() => handleOpenAddService(null)}
      />

      <AddReminderModal
        isOpen={isAddReminderOpen}
        vehicle={activeVehicle}
        onClose={() => setIsAddReminderOpen(false)}
        onSaveReminder={handleSaveReminder}
      />

      <PassportModal
        isOpen={isPassportOpen}
        vehicle={activeVehicle}
        isCloudMode={isCloudMode}
        onClose={() => setIsPassportOpen(false)}
        onNotify={showToast}
      />

      {/* Toast confirmation */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="no-print fixed bottom-5 left-1/2 z-50 flex w-[calc(100%-2rem)] max-w-sm -translate-x-1/2 items-center gap-2.5 rounded-2xl bg-slate-900 px-4 py-3 text-sm font-medium text-white shadow-xl shadow-slate-900/25 animate-fade-up"
        >
          <CheckCircle2 className="h-4.5 w-4.5 shrink-0 text-emerald-400" />
          <span>{toast}</span>
        </div>
      )}
    </div>
  )
}
