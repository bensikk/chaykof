// Зменшує фото в браузері перед відправкою.
// Фото з телефона важать 3–10 МБ, а Vercel приймає запит до 4.5 МБ;
// до того ж маленький файл швидше завантажується через мобільний інтернет.
const MAX_SIDE_PX = 1600;
const QUALITY = 0.85;

export default async function compressImage(file) {
  if (!file?.type?.startsWith('image/') || file.type === 'image/gif') return file;

  try {
    const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
    const scale = Math.min(1, MAX_SIDE_PX / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close?.();

    const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', QUALITY));
    if (!blob || blob.size >= file.size) return file;
    return new File([blob], file.name.replace(/\.\w+$/, '') + '.jpg', { type: 'image/jpeg' });
  } catch {
    // Формат, який браузер не вміє відкрити: відправляємо як є, сервер спробує сам
    return file;
  }
}
