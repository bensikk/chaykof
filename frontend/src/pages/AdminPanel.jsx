import React, { useState, useEffect } from 'react';
import api, { getErrorMessage } from '../api/client';
import { useRequireRole } from '../context/AuthContext';
import { PRODUCT_LABELS } from '../constants/labels';
import ProductPhotoCell from '../components/ProductPhotoCell';
import CafeInfoEditor from '../components/CafeInfoEditor';
import '../styles/AdminPanel.css';

export default function AdminPanel() {
  const allowed = useRequireRole('admin');
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [selectedCategory, setSelectedCategory] = useState(null);
  const [onlyWithoutPhoto, setOnlyWithoutPhoto] = useState(false);
  const [productSearch, setProductSearch] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [variants, setVariants] = useState([{ label: 'Стандарт', grams: '', price: '', is_default: true }]);
  const [imageFile, setImageFile] = useState(null);
  const [formData, setFormData] = useState({
    name: '',
    description: '',
    price: '',
    category_id: '',
    image_url: '',
    available: true,
    labels: []
  });
  const [lastSync, setLastSync] = useState(null);
  const [syncing, setSyncing] = useState(false);
  const editingProduct = editingId ? products.find(p => p.id === editingId) : null;

  useEffect(() => {
    if (allowed) {
      fetchProducts();
      fetchCategories();
      fetchSyncStatus();
    }
  }, [allowed]);

  const fetchSyncStatus = async () => {
    try {
      const response = await api.get('/menu/sync');
      setLastSync(response.data.last);
    } catch (err) {
      console.error('Error fetching sync status:', err);
    }
  };

  // Імпорт актуального меню з choiceqr
  const syncMenu = async () => {
    setSyncing(true);
    try {
      const { data } = await api.post('/menu/sync');
      const s = data.stats;
      alert(`${data.message}\nНових товарів: ${s.productsCreated}\nОновлено: ${s.productsUpdated}\nПриховано: ${s.productsHidden}`);
      fetchProducts();
      fetchCategories();
      fetchSyncStatus();
    } catch (err) {
      alert(getErrorMessage(err, 'Не вдалося оновити меню'));
    } finally {
      setSyncing(false);
    }
  };

  const toggleLabel = (label) => {
    setFormData(prev => ({
      ...prev,
      labels: prev.labels.includes(label) ? prev.labels.filter(l => l !== label) : [...prev.labels, label]
    }));
  };

  const fetchProducts = async () => {
    try {
      const response = await api.get('/products');
      setProducts(response.data);
    } catch (err) {
      console.error('Error fetching products:', err);
    }
  };

  const fetchCategories = async () => {
    try {
      const response = await api.get('/categories');
      setCategories(response.data);
      if (response.data.length > 0) {
        setSelectedCategory(response.data[0].id);
        setFormData(prev => prev.category_id ? prev : { ...prev, category_id: response.data[0].id });
      }
    } catch (err) {
      console.error('Error fetching categories:', err);
    }
  };

  const handleInputChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value
    }));
  };

  const handleVariantChange = (index, field, value) => {
    setVariants(prev => prev.map((v, i) => i === index ? { ...v, [field]: value } : v));
  };

  const addVariantRow = () => {
    setVariants(prev => [...prev, { label: '', grams: '', price: '', is_default: prev.length === 0 }]);
  };

  const removeVariantRow = (index) => {
    setVariants(prev => {
      const next = prev.filter((_, i) => i !== index);
      if (next.length === 0) return [{ label: 'Стандарт', grams: '', price: '', is_default: true }];
      if (!next.some(v => v.is_default)) {
        next[0] = { ...next[0], is_default: true };
      }
      return next;
    });
  };

  const setDefaultVariant = (index) => {
    setVariants(prev => prev.map((v, i) => ({ ...v, is_default: i === index })));
  };

  const handleImageFile = (e) => {
    const file = e.target.files?.[0];
    setImageFile(file || null);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      let imageUrl = formData.image_url;

      if (imageFile) {
        const uploadData = new FormData();
        uploadData.append('image', imageFile);
        const uploadRes = await api.post('/products/upload', uploadData);
        // У БД зберігаємо відносний шлях /uploads/...
        imageUrl = uploadRes.data.url;
        setFormData(prev => ({ ...prev, image_url: imageUrl }));
        setImageFile(null);
      }

      const fallbackPrice = formData.price ? Number(formData.price) : 0;
      const preparedVariants = variants.map(v => ({
        id: v.id ?? null,
        label: v.label || 'Варіант',
        grams: v.grams ? Number(v.grams) : null,
        price: v.price ? Number(v.price) : fallbackPrice,
        is_default: v.is_default === true
      }));

      const payload = { ...formData, image_url: imageUrl, variants: preparedVariants };

      if (editingId) {
        await api.put(`/products/${editingId}`, payload);
        alert('Товар оновлено!');
      } else {
        await api.post('/products', payload);
        alert('Товар додано!');
      }
      resetForm();
      fetchProducts();
    } catch (err) {
      alert('Помилка: ' + getErrorMessage(err));
    }
  };

  const handleEdit = (product) => {
    setFormData({
      name: product.name,
      description: product.description || '',
      price: product.price,
      category_id: product.category_id,
      image_url: product.image_url || '',
      available: product.available,
      labels: product.labels || []
    });
    const productVariants = Array.isArray(product.variants) && product.variants.length > 0
      ? product.variants.map(v => ({
          id: v.id,
          label: v.label,
          grams: v.grams ?? '',
          price: v.price,
          is_default: v.is_default
        }))
      : [{ label: 'Стандарт', grams: '', price: product.price, is_default: true }];
    setVariants(productVariants);
    setImageFile(null);
    setEditingId(product.id);
    setShowForm(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDelete = async (id) => {
    if (window.confirm('Ви впевнені?')) {
      try {
        const response = await api.delete(`/products/${id}`);
        alert(response.data.message);
        fetchProducts();
      } catch (err) {
        alert('Помилка: ' + getErrorMessage(err));
      }
    }
  };

  const resetForm = () => {
    setFormData({
      name: '',
      description: '',
      price: '',
      category_id: categories[0]?.id || '',
      image_url: '',
      available: true,
      labels: []
    });
    setVariants([{ label: 'Стандарт', grams: '', price: '', is_default: true }]);
    setImageFile(null);
    setEditingId(null);
    setShowForm(false);
  };

  const previewImage = imageFile ? URL.createObjectURL(imageFile) : (formData.image_url || '');
  
  // Товари обраної категорії
  const query = productSearch.trim().toLowerCase();
  const filteredProducts = products.filter(p =>
    (selectedCategory === null || p.category_id === selectedCategory) &&
    (!onlyWithoutPhoto || !p.image_url) &&
    (!query || p.name.toLowerCase().includes(query))
  );
  const withPhotoCount = products.filter(p => p.image_url).length;

  // Після завантаження фото оновлюємо лише цей товар, без перезавантаження списку
  const handlePhotoChange = (productId, imageUrl) => {
    setProducts(prev => prev.map(p => (p.id === productId ? { ...p, image_url: imageUrl } : p)));
  };

  if (!allowed) return null;

  return (
    <div className="admin-panel">
      <h1>🔧 Адмін-панель</h1>
      
      <div className="admin-actions">
        <button className="btn btn-primary" onClick={() => setShowForm(!showForm)}>
          {showForm ? 'Скасувати' : '+ Додати товар'}
        </button>
        <button className="btn btn-secondary" onClick={syncMenu} disabled={syncing}>
          {syncing ? 'Оновлюємо...' : '🔄 Оновити меню з choiceqr'}
        </button>
        <span className="sync-info">
          {lastSync
            ? `Останнє оновлення: ${new Date(lastSync.at).toLocaleString('uk-UA')}`
            : 'Меню ще не імпортувалось з choiceqr'}
        </span>
      </div>

      <CafeInfoEditor />

      {showForm && (
        <form className="product-form" onSubmit={handleSubmit}>
          <h2>{editingId ? 'Редагування товару' : 'Додання нового товару'}</h2>
          {editingProduct?.source === 'choiceqr' && (
            <p className="sync-note">
              Цей товар імпортовано з choiceqr. Зміни назви, опису, ціни, варіантів і позначок перезапишуться при наступному оновленні меню,
              тож змінюйте їх на choiceqr. Фото, яке ви завантажите тут, збережеться.
            </p>
          )}
          
          <div className="form-group">
            <label>Назва *</label>
            <input
              type="text"
              name="name"
              value={formData.name}
              onChange={handleInputChange}
              required
            />
          </div>

          <div className="form-group">
            <label>Опис</label>
            <textarea
              name="description"
              value={formData.description}
              onChange={handleInputChange}
              rows="3"
            />
          </div>

          <div className="form-row">
            <div className="form-group">
              <label>Базова ціна (₴) *</label>
              <input
                type="number"
                name="price"
                value={formData.price}
                onChange={handleInputChange}
                step="0.01"
                required
              />
            </div>

            <div className="form-group">
              <label>Категорія *</label>
              <select
                name="category_id"
                value={formData.category_id}
                onChange={handleInputChange}
                required
              >
                {categories.map(cat => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="form-group">
            <label>Зображення</label>
            <input type="file" accept="image/*" onChange={handleImageFile} />
            {(previewImage) && (
              <div className="image-preview">
                <img src={previewImage} alt="Прев'ю" />
                {!imageFile && formData.image_url && (
                  <small>Поточне зображення використовується, якщо не завантажувати нове</small>
                )}
              </div>
            )}
          </div>

          <div className="variants-block">
            <div className="variants-header">
              <h3>Варіанти (грамовка / ціна)</h3>
              <button type="button" className="btn btn-secondary btn-sm" onClick={addVariantRow}>+ Додати варіант</button>
            </div>
            <div className="variant-list">
              {variants.map((variant, index) => (
                <div key={index} className="variant-row">
                  <div className="form-group">
                    <label>Назва</label>
                    <input
                      type="text"
                      value={variant.label}
                      onChange={(e) => handleVariantChange(index, 'label', e.target.value)}
                      placeholder="Напр., 310 г"
                    />
                  </div>
                  <div className="form-group">
                    <label>Вага (г)</label>
                    <input
                      type="number"
                      value={variant.grams}
                      onChange={(e) => handleVariantChange(index, 'grams', e.target.value)}
                      placeholder="310"
                    />
                  </div>
                  <div className="form-group">
                    <label>Ціна (₴)</label>
                    <input
                      type="number"
                      value={variant.price}
                      onChange={(e) => handleVariantChange(index, 'price', e.target.value)}
                      step="0.01"
                      required
                    />
                  </div>
                  <div className="variant-actions">
                    <label className="default-radio">
                      <input
                        type="radio"
                        name="defaultVariant"
                        checked={variant.is_default === true}
                        onChange={() => setDefaultVariant(index)}
                      />
                      За замовчуванням
                    </label>
                    {variants.length > 1 && (
                      <button type="button" className="btn btn-sm btn-danger" onClick={() => removeVariantRow(index)}>
                        Видалити
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="form-group">
            <label>Позначки</label>
            <div className="label-checkboxes">
              {Object.entries(PRODUCT_LABELS).map(([key, label]) => (
                <label key={key} className="label-checkbox">
                  <input
                    type="checkbox"
                    checked={formData.labels.includes(key)}
                    onChange={() => toggleLabel(key)}
                  />
                  {label.icon} {label.text}
                </label>
              ))}
            </div>
          </div>

          <div className="form-group checkbox">
            <input
              type="checkbox"
              name="available"
              checked={formData.available}
              onChange={handleInputChange}
              id="available"
            />
            <label htmlFor="available">Доступно</label>
          </div>

          <div className="form-actions">
            <button type="submit" className="btn btn-success">
              {editingId ? 'Оновити' : 'Додати'}
            </button>
            <button type="button" className="btn btn-secondary" onClick={resetForm}>
              Скасувати
            </button>
          </div>
        </form>
      )}

      <div className="products-table">
        <div className="table-header">
          <h2>Список товарів ({filteredProducts.length} / {products.length})</h2>
          <span className="photo-stats">📷 Фото є у {withPhotoCount} з {products.length}</span>
        </div>

        <div className="admin-list-tools">
          <input
            type="search"
            className="admin-search"
            placeholder="🔍 Пошук товару..."
            value={productSearch}
            onChange={(e) => setProductSearch(e.target.value)}
          />
          <label className="label-checkbox">
            <input
              type="checkbox"
              checked={onlyWithoutPhoto}
              onChange={(e) => setOnlyWithoutPhoto(e.target.checked)}
            />
            Лише без фото ({products.length - withPhotoCount})
          </label>
        </div>
        
        <div className="categories-filter">
          <button 
            className={`category-btn ${selectedCategory === null ? 'active' : ''}`}
            onClick={() => setSelectedCategory(null)}
          >
            Всі ({products.length})
          </button>
          {categories.map(category => (
            <button
              key={category.id}
              className={`category-btn ${selectedCategory === category.id ? 'active' : ''}`}
              onClick={() => setSelectedCategory(category.id)}
            >
              <span>{category.icon}</span> {category.name} ({products.filter(p => p.category_id === category.id).length})
            </button>
          ))}
        </div>
        
        <div className="products-list">
          <table>
            <thead>
              <tr>
                <th>Фото</th>
                <th>Назва</th>
                <th>Категорія</th>
                <th>Ціна</th>
                <th>Доступно</th>
                <th>Дії</th>
              </tr>
            </thead>
            <tbody>
              {filteredProducts.map(product => (
                <tr key={product.id}>
                  <td data-label="Фото">
                    <ProductPhotoCell product={product} onChange={handlePhotoChange} />
                  </td>
                  <td data-label="Назва">{product.name}</td>
                  <td data-label="Категорія">{product.category_name}</td>
                  <td data-label="Ціна">{product.price} ₴</td>
                  <td data-label="Доступно">{product.available ? '✓' : '✗'}</td>
                  <td data-label="Дії" className="actions-cell">
                    <button
                      className="btn btn-sm btn-primary"
                      onClick={() => handleEdit(product)}
                    >
                      Редагувати
                    </button>
                    <button
                      className="btn btn-sm btn-danger"
                      onClick={() => handleDelete(product.id)}
                    >
                      Видалити
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
