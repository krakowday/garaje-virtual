import { useState } from 'react'
import { PlusCircle, CarFront } from 'lucide-react'
import { formatKm, formatVehicleText } from '../data/seedData'
import {
  BRAND_NAMES,
  VENEZUELA_VEHICLE_CATALOG,
  OTHER_OPTION_VALUE,
} from '../data/vehicleCatalog'
import { VEHICLE_TYPES } from './VehicleSilhouette'

const CURRENT_YEAR = new Date().getFullYear() + 1

export default function AddVehicleForm({ onAddVehicle }) {
  const [selectedBrand, setSelectedBrand] = useState('')
  const [customBrand, setCustomBrand] = useState('')
  const [selectedModel, setSelectedModel] = useState('')
  const [customModel, setCustomModel] = useState('')
  const [year, setYear] = useState('')
  const [mileage, setMileage] = useState('')
  const [vehicleType, setVehicleType] = useState('sedan')
  const [error, setError] = useState('')

  const isCustomBrand = selectedBrand === OTHER_OPTION_VALUE
  const isCustomModel = isCustomBrand || selectedModel === OTHER_OPTION_VALUE
  const availableModels =
    selectedBrand && !isCustomBrand
      ? VENEZUELA_VEHICLE_CATALOG[selectedBrand] || []
      : []

  const numericMileage = parseInt(mileage.replace(/\D/g, ''), 10)
  const hasValidMileagePreview =
    !Number.isNaN(numericMileage) && numericMileage >= 0 && mileage !== ''

  const handleBrandChange = (value) => {
    setSelectedBrand(value)
    setSelectedModel('')
    setCustomModel('')
    if (value !== OTHER_OPTION_VALUE) {
      setCustomBrand('')
    }
    setError('')
  }

  const handleModelChange = (value) => {
    setSelectedModel(value)
    if (value !== OTHER_OPTION_VALUE) {
      setCustomModel('')
    }
    setError('')
  }

  const handleSubmit = (e) => {
    e.preventDefault()

    const rawBrand = isCustomBrand ? customBrand : selectedBrand
    const rawModel = isCustomModel ? customModel : selectedModel
    const formattedBrand = formatVehicleText(rawBrand)
    const formattedModel = formatVehicleText(rawModel)
    const parsedYear = parseInt(year, 10)
    const parsedMileage = parseInt(mileage.replace(/\D/g, ''), 10)

    if (!formattedBrand) {
      setError(
        isCustomBrand
          ? 'Por favor escribe la marca del vehículo.'
          : 'Por favor selecciona la marca del vehículo.'
      )
      return
    }
    if (!formattedModel) {
      setError(
        isCustomModel
          ? 'Por favor escribe el modelo del vehículo.'
          : 'Por favor selecciona el modelo del vehículo.'
      )
      return
    }
    if (
      Number.isNaN(parsedYear) ||
      parsedYear < 1950 ||
      parsedYear > CURRENT_YEAR
    ) {
      setError(`Ingresa un año válido (entre 1950 y ${CURRENT_YEAR}).`)
      return
    }
    if (Number.isNaN(parsedMileage) || parsedMileage < 0) {
      setError('Ingresa un kilometraje actual válido.')
      return
    }

    onAddVehicle({
      brand: formattedBrand,
      model: formattedModel,
      year: parsedYear,
      mileage: parsedMileage,
      vehicleType,
    })

    setSelectedBrand('')
    setCustomBrand('')
    setSelectedModel('')
    setCustomModel('')
    setYear('')
    setMileage('')
    setVehicleType('sedan')
    setError('')
  }

  const inputBaseClass =
    'w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 outline-none transition focus:border-emerald-500 focus:bg-white focus:ring-2 focus:ring-emerald-500/20'

  return (
    <section
      aria-label="Registrar nuevo vehículo"
      className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-sm sm:p-6 animate-fade-up"
    >
      <div className="flex items-start gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-slate-900 text-emerald-400">
          <CarFront className="h-5 w-5" />
        </div>
        <div>
          <h3 className="text-lg font-bold text-slate-900">
            Registrar nuevo vehículo
          </h3>
          <p className="mt-0.5 text-xs text-slate-500">
            Agrega otro carro a tu garaje en segundos.
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="mt-5 space-y-4">
        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
          <div>
            <label
              htmlFor="vehicle-brand"
              className="mb-1.5 block text-xs font-semibold text-slate-700"
            >
              Marca
            </label>
            <select
              id="vehicle-brand"
              value={selectedBrand}
              onChange={(e) => handleBrandChange(e.target.value)}
              className={inputBaseClass}
            >
              <option value="">Selecciona una marca</option>
              {BRAND_NAMES.map((brand) => (
                <option key={brand} value={brand}>
                  {brand}
                </option>
              ))}
              <option value={OTHER_OPTION_VALUE}>
                Otro (escribir manualmente)
              </option>
            </select>
          </div>

          <div>
            <label
              htmlFor="vehicle-model"
              className="mb-1.5 block text-xs font-semibold text-slate-700"
            >
              Modelo
            </label>
            {isCustomBrand ? (
              <input
                id="vehicle-model"
                type="text"
                value={customModel}
                onChange={(e) => {
                  setCustomModel(e.target.value)
                  setError('')
                }}
                placeholder="Ej: Aveo"
                className={inputBaseClass}
              />
            ) : (
              <select
                id="vehicle-model"
                value={selectedModel}
                onChange={(e) => handleModelChange(e.target.value)}
                disabled={!selectedBrand}
                className={`${inputBaseClass} disabled:cursor-not-allowed disabled:opacity-60`}
              >
                <option value="">
                  {selectedBrand
                    ? 'Selecciona un modelo'
                    : 'Primero elige una marca'}
                </option>
                {availableModels.map((model) => (
                  <option key={model} value={model}>
                    {model}
                  </option>
                ))}
                {selectedBrand && (
                  <option value={OTHER_OPTION_VALUE}>
                    Otro (escribir manualmente)
                  </option>
                )}
              </select>
            )}
          </div>

          {isCustomBrand && (
            <div className="sm:col-span-2">
              <label
                htmlFor="vehicle-brand-custom"
                className="mb-1.5 block text-xs font-semibold text-slate-700"
              >
                Escribe la marca
              </label>
              <input
                id="vehicle-brand-custom"
                type="text"
                value={customBrand}
                onChange={(e) => {
                  setCustomBrand(e.target.value)
                  setError('')
                }}
                placeholder="Ej: Subaru, Dodge, Great Wall..."
                className={inputBaseClass}
              />
            </div>
          )}

          {!isCustomBrand && selectedModel === OTHER_OPTION_VALUE && (
            <div className="sm:col-span-2">
              <label
                htmlFor="vehicle-model-custom"
                className="mb-1.5 block text-xs font-semibold text-slate-700"
              >
                Escribe el modelo de {selectedBrand}
              </label>
              <input
                id="vehicle-model-custom"
                type="text"
                value={customModel}
                onChange={(e) => {
                  setCustomModel(e.target.value)
                  setError('')
                }}
                placeholder="Ej: versión o modelo no listado"
                className={inputBaseClass}
              />
            </div>
          )}

          <div>
            <label
              htmlFor="vehicle-year"
              className="mb-1.5 block text-xs font-semibold text-slate-700"
            >
              Año
            </label>
            <input
              id="vehicle-year"
              type="number"
              inputMode="numeric"
              min="1950"
              max={CURRENT_YEAR}
              value={year}
              onChange={(e) => {
                setYear(e.target.value)
                setError('')
              }}
              placeholder="Ej: 2012"
              className={inputBaseClass}
            />
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between gap-2">
              <label
                htmlFor="vehicle-mileage"
                className="block text-xs font-semibold text-slate-700"
              >
                Kilometraje actual
              </label>
              {hasValidMileagePreview && (
                <span className="text-[11px] font-semibold text-emerald-700 tabular-nums">
                  {formatKm(numericMileage)}
                </span>
              )}
            </div>
            <input
              id="vehicle-mileage"
              type="number"
              inputMode="numeric"
              min="0"
              value={mileage}
              onChange={(e) => {
                setMileage(e.target.value)
                setError('')
              }}
              placeholder="Ej: 180000"
              className={inputBaseClass}
            />
          </div>

          <div className="sm:col-span-2">
            <label
              htmlFor="vehicle-type"
              className="mb-1.5 block text-xs font-semibold text-slate-700"
            >
              Tipo de vehículo{' '}
              <span className="font-normal text-slate-400">(opcional)</span>
            </label>
            <select
              id="vehicle-type"
              value={vehicleType}
              onChange={(e) => setVehicleType(e.target.value)}
              className={inputBaseClass}
            >
              {VEHICLE_TYPES.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {error && (
          <p className="rounded-xl bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700 ring-1 ring-rose-200">
            {error}
          </p>
        )}

        <button
          type="submit"
          className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-2xl bg-slate-900 px-4 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-slate-800 active:scale-[0.99]"
        >
          <PlusCircle className="h-4.5 w-4.5 text-emerald-400" />
          Guardar vehículo en mi garaje
        </button>
      </form>
    </section>
  )
}
