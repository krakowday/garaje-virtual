/**
 * Compresses an image File into a lightweight JPEG data URL suitable for localStorage.
 */
export async function compressImageToDataUrl(
  file,
  { maxDimension = 960, quality = 0.65, maxBytes = 450 * 1024 } = {}
) {
  if (!file || !file.type.startsWith('image/')) {
    throw new Error('Selecciona un archivo de imagen válido (JPG, PNG o WebP).')
  }

  const image = await loadImageFromFile(file)
  const scale = Math.min(1, maxDimension / Math.max(image.width, image.height))
  const width = Math.max(1, Math.round(image.width * scale))
  const height = Math.max(1, Math.round(image.height * scale))

  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height

  const ctx = canvas.getContext('2d')
  if (!ctx) {
    throw new Error('No se pudo procesar la imagen en este navegador.')
  }

  // White background avoids dark transparency artifacts when converting PNG to JPEG
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, width, height)
  ctx.drawImage(image, 0, 0, width, height)

  let currentQuality = quality
  const outputMime = detectPreferredMimeType(canvas)
  let dataUrl = canvas.toDataURL(outputMime, currentQuality)
  let bytes = estimateDataUrlBytes(dataUrl)

  while (bytes > maxBytes && currentQuality > 0.35) {
    currentQuality -= 0.1
    dataUrl = canvas.toDataURL(outputMime, currentQuality)
    bytes = estimateDataUrlBytes(dataUrl)
  }

  // One more resize pass if the image is still quite heavy
  if (bytes > maxBytes) {
    const smallerCanvas = document.createElement('canvas')
    smallerCanvas.width = Math.max(1, Math.round(width * 0.72))
    smallerCanvas.height = Math.max(1, Math.round(height * 0.72))
    const smallCtx = smallerCanvas.getContext('2d')
    if (smallCtx) {
      smallCtx.fillStyle = '#ffffff'
      smallCtx.fillRect(0, 0, smallerCanvas.width, smallerCanvas.height)
      smallCtx.drawImage(canvas, 0, 0, smallerCanvas.width, smallerCanvas.height)
      dataUrl = smallerCanvas.toDataURL(outputMime, 0.55)
      bytes = estimateDataUrlBytes(dataUrl)
    }
  }

  return {
    dataUrl,
    sizeKb: Math.max(1, Math.round(bytes / 1024)),
    fileName: file.name || 'comprobante.jpg',
  }
}

export function estimateDataUrlBytes(dataUrl) {
  if (!dataUrl || typeof dataUrl !== 'string') return 0
  const base64Index = dataUrl.indexOf(',')
  const base64 = base64Index >= 0 ? dataUrl.slice(base64Index + 1) : dataUrl
  return Math.round((base64.length * 3) / 4)
}

function detectPreferredMimeType(canvas) {
  try {
    const webpUrl = canvas.toDataURL('image/webp', 0.7)
    if (webpUrl.startsWith('data:image/webp')) return 'image/webp'
  } catch {
    // Fallback to JPEG cleanly
  }
  return 'image/jpeg'
}

function loadImageFromFile(file) {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file)
    const img = new Image()
    img.onload = () => {
      URL.revokeObjectURL(objectUrl)
      resolve(img)
    }
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl)
      reject(new Error('No se pudo leer la imagen seleccionada.'))
    }
    img.src = objectUrl
  })
}
