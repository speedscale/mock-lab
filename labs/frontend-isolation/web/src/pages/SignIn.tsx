import { FormEvent, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';

import { api, User } from '../api';
import { useStore } from '../state';

export default function SignIn() {
  const { signIn } = useStore();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const r = await api<{ token: string; user: User }>('/auth/login', { method: 'POST', body: { email, password } });
      signIn(r.token, r.user);
      navigate(params.get('next') ?? '/');
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <h1>Sign in</h1>
      <form className='form panel' onSubmit={submit}>
        <label>
          Email
          <input type='email' autoComplete='username' value={email} onChange={(e) => setEmail(e.target.value)} required />
        </label>
        <label>
          Password
          <input type='password' autoComplete='current-password' value={password} onChange={(e) => setPassword(e.target.value)} required />
        </label>
        {error && <p className='error'>{error}</p>}
        <button className='primary' type='submit' disabled={busy}>
          Sign in
        </button>
        <p className='muted'>Demo account: alice@example.com / swag-demo-pass</p>
      </form>
    </>
  );
}
