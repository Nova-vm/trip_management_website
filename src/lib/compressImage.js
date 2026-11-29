// Resizes and re-encodes a photo client-side so it's small enough to embed
// directly inside a Firestore document as a base64 data URL. There's no
// Firebase Storage here on purpose — Google now requires the paid Blaze
// plan for Storage even at free-tier-sized usage, so payment proof photos
// live straight inside paymentRequests/{id}/proofs/{uid} instead. See
// PROJECT_PLAN.md §10.11.
const MAX_DATA_URL_LENGTH = 700000 // headroom under Firestore's 1 MiB document cap

function loadImage(file) {
  return new Promise((resolve, reject) => {
    const img = new Image()
    const url = URL.createObjectURL(file)
    img.onload = () => {
      URL.revokeObjectURL(url)
      resolve(img)
    }
    img.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new Error('That file could not be read as an image.'))
    }
    img.src = url
  })
}

function drawToDataUrl(img, maxDimension, quality) {
  const scale = Math.min(1, maxDimension / Math.max(img.width, img.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(img.width * scale)
  canvas.height = Math.round(img.height * scale)
  canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height)
  return canvas.toDataURL('image/jpeg', quality)
}

// Resizes to at most `maxDimension` px on the longest side and re-encodes as
// a JPEG, retrying once at a lower quality if it's still too big for one
// Firestore field. Throws a friendly message instead of a raw encoding
// error, since this surfaces straight to a non-technical traveller.
export async function compressImageToDataUrl(file, { maxDimension = 1000, quality = 0.6 } = {}) {
  if (!file.type?.startsWith('image/')) {
    throw new Error('Please choose a photo or screenshot (image file).')
  }
  const img = await loadImage(file)
  let dataUrl = drawToDataUrl(img, maxDimension, quality)
  if (dataUrl.length > MAX_DATA_URL_LENGTH) {
    dataUrl = drawToDataUrl(img, maxDimension, 0.4)
  }
  if (dataUrl.length > MAX_DATA_URL_LENGTH) {
    throw new Error('That photo is too large even after compressing — please try a smaller screenshot.')
  }
  return dataUrl
}
