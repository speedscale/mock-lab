import { FormEvent, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';

import { api, Page, ProductSummary } from '../api';
import { bug } from '../config';
import { useStore } from '../state';
import ProductCard from './ProductCard';

export default function Catalog() {
  const [params, setParams] = useSearchParams();
  const q = params.get('q') ?? '';
  const category = params.get('category') ?? '';
  const page = Number(params.get('page') ?? '1');
  const [categories, setCategories] = useState<{ id: string; name: string }[]>([]);
  const [result, setResult] = useState<Page<ProductSummary>>();
  const [error, setError] = useState('');
  const [draft, setDraft] = useState(q);
  const { addToCart } = useStore();

  useEffect(() => {
    api<{ id: string; name: string }[]>('/catalog/categories').then(setCategories, () => setCategories([]));
  }, []);

  useEffect(() => {
    const query = new URLSearchParams({ page: String(page), pageSize: '8' });
    // search-param is the regression: the API filters on q, so a search that
    // sends "query" silently shows every product.
    if (q) query.set(bug('search-param') ? 'query' : 'q', q);
    if (category) query.set('category', category);
    api<Page<ProductSummary>>(`/catalog/products?${query}`).then(setResult, (e) => setError(e.message));
  }, [q, category, page]);

  // Changing the search or category goes back to page 1.
  const update = (next: Record<string, string>) =>
    setParams((prev) => {
      const out = new URLSearchParams(prev);
      if (!('page' in next)) out.delete('page');
      for (const [k, v] of Object.entries(next)) {
        if (v && !(k === 'page' && v === '1')) out.set(k, v);
        else out.delete(k);
      }
      return out;
    });
  const search = (e: FormEvent) => {
    e.preventDefault();
    update({ q: draft.trim() });
  };

  return (
    <>
      <h1>Shop</h1>
      <form className='toolbar' role='search' onSubmit={search}>
        <input aria-label='Search products' placeholder='Search swag' value={draft} onChange={(e) => setDraft(e.target.value)} />
        <button className='primary' type='submit'>
          Search
        </button>
        <select aria-label='Category' value={category} onChange={(e) => update({ category: e.target.value })}>
          <option value=''>All categories</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      </form>
      {error && <p className='error'>{error}</p>}
      {result && (
        <>
          <p className='muted'>
            {result.total} {result.total === 1 ? 'product' : 'products'}
            {q && <> matching “{q}”</>}
          </p>
          <div className='grid'>
            {result.items.map((p) => (
              <div key={p.id}>
                <ProductCard product={p} />
                {/* missing-add-button: the mug loses its button, its neighbours keep theirs. */}
                {!(bug('missing-add-button') && p.id === 'etcd-mug') && (
                  <button className='secondary add' disabled={p.stock === 0} onClick={() => addToCart({ productId: p.id, name: p.name })}>
                    Add {p.name} to cart
                  </button>
                )}
              </div>
            ))}
          </div>
          {result.totalPages > 1 && (
            <div className='pager'>
              <button className='secondary' disabled={page <= 1} onClick={() => update({ page: String(page - 1) })}>
                Previous page
              </button>
              <span>
                Page {result.page} of {result.totalPages}
              </span>
              <button className='secondary' disabled={page >= result.totalPages} onClick={() => update({ page: String(page + 1) })}>
                Next page
              </button>
            </div>
          )}
        </>
      )}
    </>
  );
}
