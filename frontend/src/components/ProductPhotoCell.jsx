import React, { useRef, useState } from 'react';
import api, { getErrorMessage, imageUrl } from '../api/client';
import compressImage from '../utils/compressImage';

// Фото товару в списку адмінки: додати, замінити або прибрати одним кліком.
// На телефоні вибір файлу пропонує й камеру, тож страву можна сфотографувати і одразу завантажити.
export default function ProductPhotoCell({ product, onChange }) {
  const inputRef = useRef(null);
  const [busy, setBusy] = useState(false);
  const [broken, setBroken] = useState(false);

  const upload = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setBusy(true);
    try {
      const data = new FormData();
      data.append('image', await compressImage(file));
      const response = await api.post(`/products/${product.id}/image`, data);
      setBroken(false);
      onChange(product.id, response.data.image_url);
    } catch (err) {
      alert('Помилка: ' + getErrorMessage(err, 'Не вдалося завантажити фото'));
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    if (!window.confirm(`Прибрати фото «${product.name}»?`)) return;
    setBusy(true);
    try {
      await api.delete(`/products/${product.id}/image`);
      onChange(product.id, null);
    } catch (err) {
      alert('Помилка: ' + getErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const hasImage = Boolean(product.image_url) && !broken;

  return (
    <div className="photo-cell">
      <input ref={inputRef} type="file" accept="image/*" hidden onChange={upload} />
      {hasImage ? (
        <>
          <img
            src={imageUrl(product.image_url)}
            alt={product.name}
            className="photo-thumb"
            loading="lazy"
            onError={() => setBroken(true)}
            onClick={() => !busy && inputRef.current?.click()}
            title="Замінити фото"
          />
          <button type="button" className="photo-remove" onClick={remove} disabled={busy} title="Прибрати фото">
            ✕
          </button>
        </>
      ) : (
        <button
          type="button"
          className="btn btn-sm btn-secondary photo-add"
          onClick={() => inputRef.current?.click()}
          disabled={busy}
        >
          {busy ? '...' : '📷 Додати'}
        </button>
      )}
      {busy && hasImage && <span className="photo-busy">...</span>}
    </div>
  );
}
