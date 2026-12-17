import React, { useState, useEffect, useMemo, useRef } from 'react';
import api from '../api/client';
import ProductCard from '../components/ProductCard';
import CafeInfo from '../components/CafeInfo';
import '../styles/Menu.css';

const POPULAR = 'popular';

const matchesSearch = (product, query) =>
  product.name.toLowerCase().includes(query) ||
  (product.description || '').toLowerCase().includes(query) ||
  (product.category_name || '').toLowerCase().includes(query);

export default function Menu() {
  const [categories, setCategories] = useState([]);
  const [products, setProducts] = useState([]);
  const [popular, setPopular] = useState([]);
  const [selectedCategory, setSelectedCategory] = useState(null);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const productsGridRef = useRef(null);

  useEffect(() => {
    Promise.all([
      api.get('/categories'),
      api.get('/products', { params: { available: true } }),
      api.get('/products/popular').catch(() => ({ data: [] })),
    ])
      .then(([categoriesRes, productsRes, popularRes]) => {
        setCategories(categoriesRes.data);
        setProducts(productsRes.data);
        setPopular(popularRes.data);
      })
      .catch((err) => console.error('Error loading menu:', err))
      .finally(() => setLoading(false));
  }, []);

  // Розділи меню («Поїсти», «Попити»...) беремо з категорій; порожні категорії не показуємо
  const sections = useMemo(() => {
    const withProducts = new Set(products.map((p) => p.category_id));
    const result = [];
    for (const category of categories) {
      if (!withProducts.has(category.id)) continue;
      const name = category.section || 'Інше';
      let section = result.find((s) => s.name === name);
      if (!section) {
        section = { name, categories: [] };
        result.push(section);
      }
      section.categories.push(category);
    }
    return result;
  }, [categories, products]);

  // Спочатку відкриваємо «Популярне», якщо воно є, інакше першу категорію
  useEffect(() => {
    if (selectedCategory !== null || loading) return;
    if (popular.length > 0) setSelectedCategory(POPULAR);
    else if (sections[0]) setSelectedCategory(sections[0].categories[0].id);
  }, [loading, popular, sections, selectedCategory]);

  const query = search.trim().toLowerCase();
  const visibleProducts = query
    ? products.filter((p) => matchesSearch(p, query))
    : selectedCategory === POPULAR
      ? popular
      : products.filter((p) => p.category_id === selectedCategory);

  // Після вибору категорії прокручуємо до страв
  const selectCategory = (id) => {
    setSearch('');
    setSelectedCategory(id);
    setTimeout(() => productsGridRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50);
  };

  return (
    <div className="menu">
      <h1>Наше меню</h1>

      <CafeInfo />

      <div className="menu-search">
        <input
          type="search"
          placeholder="🔍 Пошук страви або напою..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      <div className="menu-sections">
        {popular.length > 0 && (
          <div className="categories">
            <button
              className={`category-btn ${!query && selectedCategory === POPULAR ? 'active' : ''}`}
              onClick={() => selectCategory(POPULAR)}
            >
              <span>⭐</span>
              Популярне
            </button>
          </div>
        )}

        {sections.map((section) => (
          <div key={section.name} className="category-group">
            <h2 className="group-title">{section.name}</h2>
            <div className="categories">
              {section.categories.map((category) => (
                <button
                  key={category.id}
                  className={`category-btn ${!query && selectedCategory === category.id ? 'active' : ''}`}
                  onClick={() => selectCategory(category.id)}
                >
                  {category.icon && <span>{category.icon}</span>}
                  {category.name}
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>

      {query && (
        <p className="search-results-info">
          Знайдено: {visibleProducts.length}
        </p>
      )}

      <div className="products-grid" ref={productsGridRef}>
        {loading ? (
          <p className="loading">Завантаження...</p>
        ) : visibleProducts.length > 0 ? (
          visibleProducts.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))
        ) : (
          <p className="no-products">{query ? 'Нічого не знайдено' : 'Немає товарів у цій категорії'}</p>
        )}
      </div>
    </div>
  );
}
