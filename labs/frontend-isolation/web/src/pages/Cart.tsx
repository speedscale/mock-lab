import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';

import { api, money, Quote, quoteTotal } from '../api';
import { useStore } from '../state';

export default function Cart() {
  const { cart, setQty, user } = useStore();
  const navigate = useNavigate();
  const [quote, setQuote] = useState<Quote>();
  const [error, setError] = useState('');

  useEffect(() => {
    if (cart.length === 0) return setQuote(undefined);
    api<Quote>('/cart/quote', { method: 'POST', body: { items: cart.map(({ productId, qty }) => ({ productId, qty })) } }).then(
      setQuote,
      (e) => setError(e.message),
    );
  }, [cart]);

  if (cart.length === 0) {
    return (
      <>
        <h1>Your cart</h1>
        <p>
          Your cart is empty. <Link to='/catalog'>Find some swag</Link>.
        </p>
      </>
    );
  }
  return (
    <>
      <h1>Your cart</h1>
      {error && <p className='error'>{error}</p>}
      <div className='panel'>
        <table>
          <thead>
            <tr>
              <th>Item</th>
              <th>Qty</th>
              <th>Price</th>
            </tr>
          </thead>
          <tbody>
            {cart.map((line) => (
              <tr key={line.productId}>
                <td>{line.name}</td>
                <td>
                  <input
                    aria-label={`Quantity of ${line.name}`}
                    type='number'
                    min={0}
                    max={10}
                    value={line.qty}
                    onChange={(e) => setQty(line.productId, Number(e.target.value))}
                    style={{ width: 70 }}
                  />
                </td>
                <td>{quote ? money((quote.lines.find((l) => l.productId === line.productId)?.price ?? 0) * line.qty) : '…'}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {quote && (
          <div style={{ marginTop: 14 }}>
            <div>Subtotal {money(quote.subtotal)}</div>
            {quote.discount > 0 && <div>Discount −{money(quote.discount)}</div>}
            <div>Shipping {quote.shipping === 0 ? 'Free' : money(quote.shipping)}</div>
            <div>Tax {money(quote.tax)}</div>
            <div className='price' data-testid='cart-total'>
              Total {quoteTotal(quote)}
            </div>
          </div>
        )}
      </div>
      <button className='primary' onClick={() => navigate(user ? '/checkout' : '/signin?next=/checkout')}>
        Check out
      </button>
    </>
  );
}
