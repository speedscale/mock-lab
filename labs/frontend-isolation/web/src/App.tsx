import { useEffect, useState } from 'react';
import { Link, NavLink, Route, Routes } from 'react-router-dom';

import { bug } from './config';
import Cart from './pages/Cart';
import Catalog from './pages/Catalog';
import Checkout from './pages/Checkout';
import Confirmation from './pages/Confirmation';
import Home from './pages/Home';
import Orders from './pages/Orders';
import ProductPage from './pages/Product';
import SignIn from './pages/SignIn';
import { useStore } from './state';

// slow-render holds the page back, which a web-vitals budget on LCP catches.
function useSlowRender() {
  const [ready, setReady] = useState(!bug('slow-render'));
  useEffect(() => {
    if (ready) return;
    const t = setTimeout(() => setReady(true), 2500);
    return () => clearTimeout(t);
  }, [ready]);
  return ready;
}

// layout-shift drops a banner in above the page after it has painted.
function LateBanner() {
  const [show, setShow] = useState(false);
  useEffect(() => {
    if (!bug('layout-shift')) return;
    const t = setTimeout(() => setShow(true), 250);
    return () => clearTimeout(t);
  }, []);
  return show ? <div className='late-banner'>Free shipping on orders over $75</div> : null;
}

export default function App() {
  const { user, cart, signOut } = useStore();
  const ready = useSlowRender();
  const count = cart.reduce((n, l) => n + l.qty, 0);

  return (
    <>
      <header className='top'>
        <Link to='/' className='brand'>
          Swag Store
        </Link>
        <nav aria-label='Main'>
          <NavLink to='/catalog'>Shop</NavLink>
          {user && <NavLink to='/orders'>Orders</NavLink>}
          <NavLink to='/cart'>Cart ({count})</NavLink>
          {user ? (
            <button className='link' onClick={signOut}>
              Sign out {user.name.split(' ')[0]}
            </button>
          ) : (
            <NavLink to='/signin'>Sign in</NavLink>
          )}
        </nav>
      </header>
      <LateBanner />
      <main>
        {ready ? (
          <Routes>
            <Route path='/' element={<Home />} />
            <Route path='/catalog' element={<Catalog />} />
            <Route path='/products/:id' element={<ProductPage />} />
            <Route path='/cart' element={<Cart />} />
            <Route path='/checkout' element={<Checkout />} />
            <Route path='/orders' element={<Orders />} />
            <Route path='/orders/:id/confirmation' element={<Confirmation />} />
            <Route path='/signin' element={<SignIn />} />
          </Routes>
        ) : null}
      </main>
    </>
  );
}
