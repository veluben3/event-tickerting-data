import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useState } from 'react';
import { LogIn } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const schema = z.object({
  email: z.string().email('Valid email required'),
  password: z.string().min(1, 'Password required'),
});

type FormValues = z.infer<typeof schema>;

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({ resolver: zodResolver(schema) });

  const onSubmit = async (values: FormValues) => {
    setServerError(null);
    try {
      const user = await login(values.email, values.password);
      const from = (location.state as { from?: Location })?.from?.pathname ?? '/';
      navigate(user.role === 'ORGANIZER' ? '/organizer' : from);
    } catch (err) {
      const anyErr = err as { response?: { data?: { error?: { message?: string } } } };
      setServerError(anyErr.response?.data?.error?.message ?? 'Login failed');
    }
  };

  return (
    <div style={{
      minHeight: 'calc(100vh - 64px)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      padding: '48px 16px',
      background: 'var(--bg-app)',
    }}>
      <div className="card" style={{ width: '100%', maxWidth: 400, padding: 32 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 24 }}>
          <span style={{
            width: 36,
            height: 36,
            borderRadius: 'var(--radius-md)',
            background: 'var(--primary)',
            color: '#fff',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0,
          }}>
            <LogIn size={17} />
          </span>
          <div>
            <h1 style={{ margin: 0, fontSize: 18, fontWeight: 600, color: 'var(--fg-1)' }}>
              Welcome back
            </h1>
            <p style={{ margin: 0, fontSize: 13, color: 'var(--fg-3)' }}>
              Sign in to manage events and tickets
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} style={{ display: 'flex', flexDirection: 'column', gap: 16 }} noValidate>
          <div>
            <label className="label">Email</label>
            <input
              type="email"
              autoComplete="email"
              className="input"
              style={{ width: '100%', boxSizing: 'border-box' }}
              placeholder="you@example.com"
              {...register('email')}
            />
            {errors.email && (
              <p style={{ fontSize: 11, color: 'var(--red-600)', marginTop: 4 }}>
                {errors.email.message}
              </p>
            )}
          </div>

          <div>
            <label className="label">Password</label>
            <input
              type="password"
              autoComplete="current-password"
              className="input"
              style={{ width: '100%', boxSizing: 'border-box' }}
              placeholder="••••••••"
              {...register('password')}
            />
            {errors.password && (
              <p style={{ fontSize: 11, color: 'var(--red-600)', marginTop: 4 }}>
                {errors.password.message}
              </p>
            )}
          </div>

          {serverError && (
            <div style={{
              fontSize: 13,
              background: 'var(--status-danger-bg)',
              color: 'var(--status-danger-fg)',
              border: '1px solid var(--status-danger-bd)',
              borderRadius: 'var(--radius-md)',
              padding: '8px 12px',
            }}>
              {serverError}
            </div>
          )}

          <button
            type="submit"
            className="btn-primary"
            style={{ width: '100%', justifyContent: 'center', marginTop: 4 }}
            disabled={isSubmitting}
          >
            {isSubmitting ? 'Signing in...' : 'Sign in'}
          </button>
        </form>

        <p style={{ fontSize: 13, color: 'var(--fg-3)', marginTop: 24, textAlign: 'center' }}>
          New to EventHub?{' '}
          <Link to="/register" style={{ color: 'var(--primary)', fontWeight: 500, textDecoration: 'none' }}>
            Create an account
          </Link>
        </p>

        <div style={{
          marginTop: 24,
          fontSize: 11,
          color: 'var(--fg-3)',
          background: 'var(--bg-sunken)',
          border: '1px solid var(--border-1)',
          borderRadius: 'var(--radius-md)',
          padding: '10px 12px',
          lineHeight: 1.6,
        }}>
          <div style={{ fontWeight: 600, color: 'var(--fg-2)', marginBottom: 4, textTransform: 'uppercase', letterSpacing: '0.06em', fontSize: 10 }}>
            Demo credentials
          </div>
          Attendee: <code style={{ fontFamily: 'var(--font-mono)', fontSize: 11 }}>user@example.com</code> / <code style={{ fontFamily: 'var(--font-mono)', fontSize: 11 }}>Password123!</code>
          <br />
          Organizer: <code style={{ fontFamily: 'var(--font-mono)', fontSize: 11 }}>organizer@example.com</code> / <code style={{ fontFamily: 'var(--font-mono)', fontSize: 11 }}>Password123!</code>
        </div>
      </div>
    </div>
  );
}
