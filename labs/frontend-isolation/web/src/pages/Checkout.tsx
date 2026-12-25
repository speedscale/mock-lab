import { FormEvent, useEffect, useRef, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';

import { api, Order, Quote, quoteTotal } from '../api';
import { bug } from '../config';
import { useStore } from '../state';

export default function Checkout() {
  const { user, token, cart, clearCart, signOut } = useStore();
  const navigate = useNavigate();
  const [address, setAddress] = useState({ name: user?.name ?? '', street: '', city: '', zip: '' });
  const [card, setCard] = useState('tok_visa');
  const [quote, setQuote] = useState<Quote>();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  // Set once the order is placed, so the emptied cart does not redirect to /cart.
  const placed = useRef(false);

  useEffect(() => {
    if (cart.length === 0) return;
    api<Quote>('/cart/quote', { method: 'POST', body: { items: cart.map(({ productId, qty }) => ({ productId, qty })), zip: address.zip } }).then(
      setQuote,
      (e) => setError(e.message),
    );
    // The quote only changes with the cart; ZIP changes don't reprice.
  }, [cart]);

  if (!user) return <Navigate to='/signin?next=/checkout' replace />;
  if (cart.length === 0 && !placed.current) return <Navigate to='/cart' replace />;

  const field = (key: keyof typeof address, label: string, autoComplete: string) => (
    <label>
      {label}
      <input value={address[key]} autoComplete={autoComplete} onChange={(e) => setAddress({ ...address, [key]: e.target.value })} required />
    </label>
  );

  const placeOrder = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const order = await api<Order>('/orders', {
        method: 'POST',
        token,
        body: { items: cart.map(({ productId, qty }) => ({ productId, qty })), address, cardToken: card },
      });
      placed.current = true;
      navigate(`/orders/${order.id}/confirmation`, { state: order });
      clearCart();
    } catch (err) {
      const status = (err as { status?: number }).status;
      if (status === 401) signOut();
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <h1>Checkout</h1>
      <form className='form panel' onSubmit={placeOrder}>
        {/* mixed-language: one heading from the German translation. */}
        <h2>{bug('mixed-language') ? 'Lieferadresse' : 'Shipping address'}</h2>
        {field('name', 'Full name', 'name')}
        {field('street', 'Street address', 'street-address')}
        {field('city', 'City', 'address-level2')}
        {field('zip', 'ZIP code', 'postal-code')}
        <h2>Payment</h2>
        <label>
          Card
          <select value={card} onChange={(e) => setCard(e.target.value)}>
            <option value='tok_visa'>Visa ending 4242</option>
            <option value='tok_declined'>Visa ending 0002</option>
          </select>
        </label>
        {quote && (
          <p className='price' data-testid='order-total'>
            Order total {quoteTotal(quote)}
          </p>
        )}
        {error && (
          <p className='error' role='alert'>
            {error}
          </p>
        )}
        {/* rename-checkout is the change Heal repairs: same button, new label. */}
        <button className='primary' type='submit' disabled={busy}>
          {bug('rename-checkout') ? 'Complete purchase' : 'Place order'}
        </button>
      </form>
    </>
  );
}
