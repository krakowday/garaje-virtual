import { useState, useEffect } from 'react'
import sedanOutline from '../assets/vehicles/outline sedan.png'
import suvOutline from '../assets/vehicles/outline suv.png'
import pickupOutline from '../assets/vehicles/outline pickup.png'
import hatchbackOutline from '../assets/vehicles/outline hatchback.png'
import motoOutline from '../assets/vehicles/outline moto.png'

export const VEHICLE_TYPES = [
  { id: 'sedan', label: 'Sedán' },
  { id: 'suv', label: 'SUV' },
  { id: 'pickup', label: 'Pick-up' },
  { id: 'hatchback', label: 'Hatchback' },
  { id: 'moto', label: 'Moto' },
]

const VEHICLE_OUTLINE_IMAGES = {
  sedan: sedanOutline,
  suv: suvOutline,
  pickup: pickupOutline,
  hatchback: hatchbackOutline,
  moto: motoOutline,
}

export function getVehicleTypeLabel(typeId) {
  const found = VEHICLE_TYPES.find((t) => t.id === typeId)
  return found ? found.label : 'Sedán'
}

/**
 * Renders the transparent outline PNG for the vehicle type, falling back to a clean SVG outline.
 */
export default function VehicleSilhouette({
  type = 'sedan',
  className = '',
  variant = 'card',
}) {
  const [imgFailed, setImgFailed] = useState(false)
  const imageSrc = VEHICLE_OUTLINE_IMAGES[type] || VEHICLE_OUTLINE_IMAGES.sedan

  useEffect(() => {
    setImgFailed(false)
  }, [type, imageSrc])

  if (!imgFailed && imageSrc) {
    const sizeClass =
      variant === 'passport'
        ? type === 'moto'
          ? 'h-44 w-44 sm:h-48 sm:w-48'
          : 'h-52 w-52 sm:h-60 sm:w-60'
        : type === 'moto'
          ? 'h-52 w-52 sm:h-60 sm:w-60'
          : 'h-72 w-72 sm:h-80 sm:w-80'

    return (
      <img
        src={imageSrc}
        alt=""
        aria-hidden="true"
        onError={() => setImgFailed(true)}
        className={`pointer-events-none select-none object-contain ${sizeClass} ${className}`}
      />
    )
  }

  return <FallbackOutlineSvg type={type} className={className} />
}

function FallbackOutlineSvg({ type = 'sedan', className = '' }) {
  switch (type) {
    case 'suv':
      return (
        <svg viewBox="0 0 280 110" fill="none" aria-hidden="true" className={className}>
          <path
            d="M28 74V56c0-4 2.5-7.5 6.2-9L62 39l24-21c3.6-3.2 8.2-5 13-5h96c8 0 15.6 3.7 20.5 10l18.5 23 12 3.2c4.7 1.3 8 5.5 8 10.4V74c0 3.3-2.7 6-6 6h-18a20 20 0 0 0-39.6 0H93.6A20 20 0 0 0 54 80H34c-3.3 0-6-2.7-6-6Z"
            stroke="currentColor"
            strokeOpacity="0.65"
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
          <circle cx="74" cy="80" r="15" stroke="currentColor" strokeOpacity="0.7" strokeWidth="2.4" />
          <circle cx="211" cy="80" r="15" stroke="currentColor" strokeOpacity="0.7" strokeWidth="2.4" />
        </svg>
      )

    case 'pickup':
      return (
        <svg viewBox="0 0 280 110" fill="none" aria-hidden="true" className={className}>
          <path
            d="M22 74V50c0-3.3 2.7-6 6-6h86V22c0-4.4 3.6-8 8-8h58c6.8 0 13.1 3.4 16.9 9L211 44l35 6c5.8 1 10 6 10 11.9V74c0 3.3-2.7 6-6 6h-17a20 20 0 0 0-39.6 0H93.6A20 20 0 0 0 54 80H28c-3.3 0-6-2.7-6-6Z"
            stroke="currentColor"
            strokeOpacity="0.65"
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
          <circle cx="74" cy="80" r="15" stroke="currentColor" strokeOpacity="0.7" strokeWidth="2.4" />
          <circle cx="213" cy="80" r="15" stroke="currentColor" strokeOpacity="0.7" strokeWidth="2.4" />
        </svg>
      )

    case 'hatchback':
      return (
        <svg viewBox="0 0 280 110" fill="none" aria-hidden="true" className={className}>
          <path
            d="M42 74V56c0-4 1.6-7.8 4.4-10.6L67 24c4.5-4.5 10.6-7 17-7h66c10 0 19.4 4.7 25.5 12.7L193 48l34 5.5c5.8.9 10 5.9 10 11.7V74c0 3.3-2.7 6-6 6h-15a19 19 0 0 0-37.6 0H102.6A19 19 0 0 0 65 80H48c-3.3 0-6-2.7-6-6Z"
            stroke="currentColor"
            strokeOpacity="0.65"
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
          <circle cx="84" cy="80" r="14" stroke="currentColor" strokeOpacity="0.7" strokeWidth="2.4" />
          <circle cx="197" cy="80" r="14" stroke="currentColor" strokeOpacity="0.7" strokeWidth="2.4" />
        </svg>
      )

    case 'moto':
      return (
        <svg viewBox="0 0 280 110" fill="none" aria-hidden="true" className={className}>
          <path
            d="M74 74 102 44h36l16-14h24M148 30l24 44M102 44l12 24h44"
            stroke="currentColor"
            strokeOpacity="0.65"
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="72" cy="74" r="20" stroke="currentColor" strokeOpacity="0.7" strokeWidth="3" />
          <circle cx="204" cy="74" r="20" stroke="currentColor" strokeOpacity="0.7" strokeWidth="3" />
        </svg>
      )

    case 'sedan':
    default:
      return (
        <svg viewBox="0 0 280 110" fill="none" aria-hidden="true" className={className}>
          <path
            d="M24 74V57c0-4.2 2.8-8 6.8-9.2L66 42l29-18c4.6-2.9 10-4.5 15.5-4.5h56c7.6 0 14.9 3 20.3 8.3L204 45l36 5.2c5.7.8 10 5.7 10 11.5V74c0 3.3-2.7 6-6 6h-15a19.5 19.5 0 0 0-38.6 0H95.6A19.5 19.5 0 0 0 57 80H30c-3.3 0-6-2.7-6-6Z"
            stroke="currentColor"
            strokeOpacity="0.65"
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
          <circle cx="76" cy="80" r="14.5" stroke="currentColor" strokeOpacity="0.7" strokeWidth="2.4" />
          <circle cx="210" cy="80" r="14.5" stroke="currentColor" strokeOpacity="0.7" strokeWidth="2.4" />
        </svg>
      )
  }
}
