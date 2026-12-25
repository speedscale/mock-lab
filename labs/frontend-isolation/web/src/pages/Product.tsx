import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';

import { api, money, Product } from '../api';
import { bug } from '../config';
import { useStore } from '../state';
import { arrivesBy } from '../time';

// wrong-review puts a hoodie's review on the mug, as a wrong product id would.
const reviewText = (productId: string, text: string) =>
  bug('wrong-review') && productId === 'etcd-mug' ? 'Fits true to size, and the sleeves are nice and long.' : text;

// raw-template shows the placeholder where the number of items should be.
const inStock = (stock: number) => `${bug('raw-template') ? '{{stock}}' : stock} in stock`;

export default function ProductPage() {
  const { id = '' } = useParams();
  const { addToCart } = useStore();
  const [product, setProduct] = useState<Product>();
  const [error, setError] = useState('');
  const [zip, setZip] = useState('94107');
  const [days, setDays] = useState<number>();
  const [added, setAdded] = useState(false);

  useEffect(() => {
    api<Product>(`/catalog/products/${id}`).then(setProduct, (e) => setError(e.message));
  }, [id]);
  useEffect(() => {
    if (zip.length !== 5) return;
    api<{ businessDays: number }>(`/shipping/estimate?zip=${zip}`).then((r) => setDays(r.businessDays), () => setDays(undefined));
  }, [zip]);

  if (error) return <p className='error'>{error}</p>;
  if (!product) return <p className='muted'>Loading…</p>;

  return (
    <div className='detail'>
      <div className='tile' aria-hidden='true'>
        {product.image}
      </div>
      <div>
        <Link to='/catalog'>← Back to shop</Link>
        <h1>{product.name}</h1>
        <p className='price' data-testid='price'>
          {money(product.price)}
        </p>
        <p>{product.description}</p>
        <p className='muted'>{product.stock > 0 ? inStock(product.stock) : 'Out of stock'}</p>
        <div className='panel'>
          <label>
            Ship to ZIP{' '}
            <input aria-label='ZIP code' value={zip} maxLength={5} onChange={(e) => setZip(e.target.value.replace(/\D/g, ''))} style={{ width: 90 }} />
          </label>
          {days !== undefined && zip.length === 5 && (
            <p data-testid='arrives-by'>
              Arrives by <strong>{arrivesBy(days)}</strong>
            </p>
          )}
        </div>
        <button
          className='primary'
          disabled={product.stock === 0}
          onClick={() => (addToCart({ productId: product.id, name: product.name }), setAdded(true))}
        >
          Add to cart
        </button>
        {added && (
          <p role='status'>
            Added. <Link to='/cart'>View cart</Link>
          </p>
        )}
        <h2>Reviews</h2>
        {product.reviews.map((r, i) => (
          <div key={i} className='panel'>
            <strong>{'★'.repeat(r.rating)}</strong> {reviewText(product.id, r.text)} <span className='muted'>– {r.author}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
