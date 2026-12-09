import { Link } from 'react-router-dom';

import { money, ProductSummary } from '../api';
import { bug } from '../config';

const SALE_BADGE =
  'data:image/svg+xml,' +
  encodeURIComponent(
    "<svg xmlns='http://www.w3.org/2000/svg' width='48' height='20'><rect width='48' height='20' rx='4' fill='#e5484d'/>" +
      "<text x='24' y='14' font-size='12' fill='white' text-anchor='middle' font-family='sans-serif'>SALE</text></svg>",
  );

export default function ProductCard({ product }: { product: ProductSummary }) {
  // a11y: a badge image with no text alternative and a low-contrast price. The
  // journeys still pass; only the accessibility scan notices.
  const broken = bug('a11y');
  return (
    <Link to={`/products/${product.id}`} className='card'>
      <div className='tile' aria-hidden='true'>
        {product.image}
      </div>
      <h3>{product.name}</h3>
      <div className={broken ? 'price low-contrast' : 'price'}>
        {money(product.price)}
        {broken && product.featured && <img className='badge' src={SALE_BADGE} />}
      </div>
      <div className='muted'>★ {product.rating.toFixed(1)}</div>
    </Link>
  );
}
