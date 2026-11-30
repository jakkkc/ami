// AMI Designs & Events — Image uploads that survive phones and weak connections
// 1. Reads the picked file into memory first (some Android pickers hand over a file the
//    browser cannot re-read mid-upload, which surfaces only as "Failed to fetch").
// 2. Shrinks large photos before sending, so uploads are quick on mobile data.
// 3. Retries when the connection drops.

const UPLOAD_MAX_SIDE = 1600;
const UPLOAD_SKIP_RESIZE_BYTES = 600 * 1024;
const UPLOAD_ATTEMPTS = 3;
const UPLOAD_EXTENSIONS = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/gif': 'gif' };

async function prepareImageForUpload(file) {
  let buffer;
  try {
    buffer = await file.arrayBuffer();
  } catch (err) {
    throw new Error('Could not read that photo from this device. Save it to your phone gallery, then choose it again.');
  }

  const original = new Blob([buffer], { type: file.type || 'image/jpeg' });
  if (!/^image\/(jpeg|png|webp)$/.test(original.type)) return original;

  try {
    const bitmap = await createImageBitmap(original);
    const scale = Math.min(1, UPLOAD_MAX_SIDE / Math.max(bitmap.width, bitmap.height));
    if (scale === 1 && original.size <= UPLOAD_SKIP_RESIZE_BYTES) return original;

    const canvas = document.createElement('canvas');
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();

    // JPEG stays JPEG; PNG becomes WebP, which is far smaller and keeps transparency
    const targetType = original.type === 'image/jpeg' ? 'image/jpeg' : 'image/webp';
    const resized = await new Promise((resolve) => canvas.toBlob(resolve, targetType, 0.85));
    if (resized && resized.size < original.size) return resized;
  } catch (err) {
    console.warn('Could not resize image, uploading the original:', err);
  }
  return original;
}

/* Returns { path } on success or { error } with a message that is safe to show. */
async function uploadImage(bucket, file) {
  let blob;
  try {
    blob = await prepareImageForUpload(file);
  } catch (err) {
    return { error: err };
  }

  const baseName = file.name.replace(/\.[^.]*$/, '').replace(/[^a-zA-Z0-9_-]+/g, '-').slice(0, 60) || 'image';
  const extension = UPLOAD_EXTENSIONS[blob.type] || (file.name.split('.').pop() || 'img').toLowerCase();

  let lastError;
  for (let attempt = 1; attempt <= UPLOAD_ATTEMPTS; attempt++) {
    const path = `${Date.now()}-${baseName}.${extension}`;
    const { error } = await supabaseClient.storage.from(bucket).upload(path, blob, { contentType: blob.type });
    if (!error) return { path };

    lastError = error;
    if (!/fetch|network|load failed/i.test(error.message || '')) return { error };
    if (attempt < UPLOAD_ATTEMPTS) await new Promise((resolve) => setTimeout(resolve, attempt * 1500));
  }

  const sizeKb = Math.round(blob.size / 1024);
  return {
    error: new Error(`The connection dropped while uploading (${sizeKb} KB, ${UPLOAD_ATTEMPTS} tries). Switch between Wi-Fi and mobile data, turn off any VPN or data saver, and try again. Details: ${lastError && lastError.message}`),
  };
}
