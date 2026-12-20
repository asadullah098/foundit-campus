export async function request(path, { method = 'GET', body, code, signal } = {}) {
  const response = await fetch(`/api${path}`, {
    method,
    signal,
    headers: {
      ...(body && { 'Content-Type': 'application/json' }),
      ...(code && { 'x-listing-key': code }),
    },
    body: body && JSON.stringify(body),
  });
  const data = await response.json().catch(() => null);
  if (!response.ok || data === null) {
    throw new Error(data?.error ?? 'Could not reach FoundIt. Try again in a moment.');
  }
  return data;
}

export function readSetting(key, fallback) {
  try {
    return JSON.parse(localStorage.getItem(key)) ?? fallback;
  } catch {
    return fallback;
  }
}

export function saveSetting(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // The app also works in browsers that block local storage.
  }
}

export async function preparePhoto(file) {
  if (!file?.size) return undefined;
  if (file.size > 10 * 1024 * 1024) throw new Error('Choose a photo under 10 MB.');
  const bitmap = await createImageBitmap(file).catch(() => {
    throw new Error('Choose a readable image, such as a JPEG or PNG.');
  });
  try {
    const scale = Math.min(1, 800 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const context = canvas.getContext('2d');
    context.fillStyle = '#ffffff';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const image = canvas.toDataURL('image/jpeg', 0.76);
    if (image.length > 360000) throw new Error('Try a smaller photo.');
    return image;
  } finally {
    bitmap.close();
  }
}
