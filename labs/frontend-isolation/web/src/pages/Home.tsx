import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';

import { api, ProductSummary } from '../api';
import { bug } from '../config';
import { shuffled, timeLeft } from '../time';
import ProductCard from './ProductCard';

interface Deals {
  title: string;
  endsAt: string;
  products: ProductSummary[];
}

export default function Home() {
  const [deals, setDeals] = useState<Deals>();
  const [error, setError] = useState('');
  const [now, setNow] = useState(Date.now());

  useEffect(() => {
    api<Deals>('/deals').then(setDeals, (e) => setError(e.message));
  }, []);
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(t);
  }, []);
  // A random order on every visit; a replay seeds the browser's randomness.
  const picks = useMemo(() => shuffled(deals?.products ?? []), [deals]);

  return (
    <>
      <section className='hero'>
        <h1>Cloud native swag, {bug('typo') ? 'shiped' : 'shipped'} fast</h1>
        <p>Hoodies, mugs and stickers for the projects you run in production.</p>
        <Link to='/catalog' className='primary' style={{ background: '#fff', color: '#3346d3' }}>
          Shop all swag
        </Link>
      </section>
      {error && <p className='error'>{error}</p>}
      {deals && (
        <>
          <div className='deal' role='status'>
            <strong>{deals.title}</strong>
            <span>Ends in {timeLeft(deals.endsAt, now)}</span>
          </div>
          <h2>Picked for you</h2>
          <div className='grid'>
            {picks.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        </>
      )}
    </>
  );
}
