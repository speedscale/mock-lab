import { Link, useLocation, useParams } from 'react-router-dom';

import { money, Order } from '../api';

export default function Confirmation() {
  const { id } = useParams();
  const order = useLocation().state as Order | undefined;
  return (
    <div className='panel'>
      <h1>Thanks for your order</h1>
      <p>
        Order <strong data-testid='order-id'>{id}</strong> is {order?.status ?? 'placed'}.
      </p>
      {order && <p>Total charged: {money(order.total)}</p>}
      <Link to='/orders'>See all your orders</Link>
    </div>
  );
}
