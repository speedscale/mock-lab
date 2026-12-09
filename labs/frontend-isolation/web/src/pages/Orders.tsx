import { useEffect, useState } from 'react';
import { Navigate } from 'react-router-dom';

import { api, money, Order } from '../api';
import { useStore } from '../state';
import { daysAgo } from '../time';

export default function Orders() {
  const { user, token } = useStore();
  const [orders, setOrders] = useState<Order[]>();
  const [error, setError] = useState('');

  useEffect(() => {
    if (token) api<Order[]>('/orders', { token }).then(setOrders, (e) => setError(e.message));
  }, [token]);

  if (!user) return <Navigate to='/signin?next=/orders' replace />;
  return (
    <>
      <h1>Your orders</h1>
      {error && <p className='error'>{error}</p>}
      {orders?.length === 0 && <p>No orders yet.</p>}
      {orders && orders.length > 0 && (
        <div className='panel'>
          <table aria-label='Orders'>
            <thead>
              <tr>
                <th>Order</th>
                <th>Placed</th>
                <th>Items</th>
                <th>Total</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {orders.map((o) => (
                <tr key={o.id}>
                  <td>{o.id}</td>
                  <td>{daysAgo(o.placedAt)}</td>
                  <td>{o.items.map((i) => `${i.qty} × ${i.name}`).join(', ')}</td>
                  <td>{money(o.total)}</td>
                  <td>{o.status}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
