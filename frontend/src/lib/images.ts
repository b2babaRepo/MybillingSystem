// Shop photos of items, and photos of lists for the AI to read. The phone shrinks a photo before upload, so
// nothing heavy goes over the network or into the database, and no image library is needed anywhere.

/**
 * Where a product's photo is served. The photo's time is in the URL, so a new photo is a new URL. `thumb`: the
 * small copy for card grids (about 320 px, a quarter of the phone memory); the full photo when there is none yet.
 */
export function imageUrl(shopId: string, productId: string, imageAt: string | null | undefined, size: 'full' | 'thumb' = 'full') {
  return imageAt ? `/api/v1/images/${shopId}/${productId}?v=${Date.parse(imageAt)}${size === 'thumb' ? '&size=thumb' : ''}` : undefined
}

/** Where one of an item's extra photos is served; its id never changes, so it can be cached for good. */
export function extraPhotoUrl(shopId: string, productId: string, photoId: string, size: 'full' | 'thumb' = 'full') {
  return `/api/v1/images/${shopId}/${productId}/${photoId}${size === 'thumb' ? '?size=thumb' : ''}`
}

/** Every photo of an item, main first, in both sizes, for the gallery. */
export function allPhotos(shopId: string, item: { id: string; imageAt?: string | null; extraPhotos?: string[] | null }) {
  const main = item.imageAt ? [{ full: imageUrl(shopId, item.id, item.imageAt)!, thumb: imageUrl(shopId, item.id, item.imageAt, 'thumb')! }] : []
  return [...main, ...(item.extraPhotos ?? []).map((p) => ({ full: extraPhotoUrl(shopId, item.id, p), thumb: extraPhotoUrl(shopId, item.id, p, 'thumb') }))]
}

/** An item photo in two sizes: 512 px for the item page, 320 px for card grids. Pack shots on white stay well under these budgets. */
export async function itemPhotos(file: File): Promise<{ dataUrl: string; thumbDataUrl: string }> {
  return { dataUrl: await shrinkPhoto(file, 512, 60_000), thumbDataUrl: await shrinkPhoto(file, 320, 20_000) }
}

/**
 * A camera or gallery photo as a WebP data URL, at most `size` px on its longer side and about `maxBytes`:
 * quality steps down until it fits. `square` crops the centre (item photos, white behind, like shopping apps);
 * otherwise the whole photo is kept (a list or screenshot for the AI to read).
 */
export async function shrinkPhoto(file: File, size = 512, maxBytes = 140_000, square = true, crop?: { x: number; y: number; side: number }): Promise<string> {
  const bitmap = await createImageBitmap(file)
  const side = crop ? crop.side : Math.min(bitmap.width, bitmap.height)
  const scale = Math.min(1, size / (square ? side : Math.max(bitmap.width, bitmap.height)))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round((square ? side : bitmap.width) * scale)
  canvas.height = Math.round((square ? side : bitmap.height) * scale)
  const context = canvas.getContext('2d')!
  context.fillStyle = '#ffffff'
  context.fillRect(0, 0, canvas.width, canvas.height)
  if (square) {
    // A chosen square (the crop screen), else the centre.
    context.drawImage(bitmap, crop ? crop.x : (bitmap.width - side) / 2, crop ? crop.y : (bitmap.height - side) / 2, side, side, 0, 0, canvas.width, canvas.height)
  } else {
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  }
  bitmap.close()
  // A browser that can't make WebP hands back PNG instead (large): use JPEG then.
  const type = canvas.toDataURL('image/webp', 0.8).startsWith('data:image/webp') ? 'image/webp' : 'image/jpeg'
  for (const quality of [0.8, 0.7, 0.55, 0.4]) {
    const url = canvas.toDataURL(type, quality)
    if (url.length * 0.75 <= maxBytes) return url
  }
  return canvas.toDataURL('image/jpeg', 0.4)
}
