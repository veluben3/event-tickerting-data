import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Link, useNavigate } from 'react-router-dom';
import { useState } from 'react';
import { UserPlus } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const schema = z
  .object({
    name: z.string().min(2, 'Name is required'),
    email: z.string().email(),
    password: z.string().min(8, 'At least 8 characters'),
    role: z.enum(['USER', 'ORGANIZER']),
    companyName: z.string().optional(),
  })
  .refine((v) => v.role !== 'ORGANIZER' || (v.companyName && v.companyName.length > 1), {
    path: ['companyName'],
    message: 'Company name is required for organizers',
  });

type FormValues = z.infer<typeof schema>;

export default function RegisterPage() {
  const { register: doRegister } = useAuth();
  const navigate = useNavigate();
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    watch,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { role: 'USER' },
  });

  const role = watch('role');

  const onSubmit = async (values: FormValues) => {
    setServerError(null);
    try {
      const user = await doRegister(values);
      navigate(user.role === 'ORGANIZER' ? '/organizer' : '/');
    } catch (err) {
      const anyErr = err as { response?: { data?: { error?: { message?: string } } } };
      setServerError(anyErr.response?.data?.error?.message ?? 'Registration failed');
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
            <UserPlus size={17} />
          </span>
          <div>
            <h1 style={{ margin: 0, fontSize: 18, fontWeight: 600, color: 'var(--fg-1)' }}>
              Create your account
            </h1>
            <p style={{ margin: 0, fontSize: 13, color: 'var(--fg-3)' }}>
              Discover events or list your own
            </p>
          </div>
        </div>

        {/* Role selector */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginBottom: 20 }}>
          <label style={{
            cursor: 'pointer',
            border: `1px solid ${role === 'USER' ? 'var(--primary)' : 'var(--border-2)'}`,
            borderRadius: 'var(--radius-md)',
            padding: '10px 12px',
            textAlign: 'center',
            fontSize: 13,
            color: role === 'USER' ? 'var(--blue-700)' : 'var(--fg-2)',
            background: role === 'USER' ? 'var(--primary-tint)' : '#fff',
            transition: 'all 120ms',
          }}>
            <input type="radio" value="USER" {...register('role')} style={{ display: 'none' }} />
            Attending events
          </label>
          <label style={{
            cursor: 'pointer',
            border: `1px solid ${role === 'ORGANIZER' ? 'var(--primary)' : 'var(--border-2)'}`,
            borderRadius: 'var(--radius-md)',
            padding: '10px 12px',
            textAlign: 'center',
            fontSize: 13,
            color: role === 'ORGANIZER' ? 'var(--blue-700)' : 'var(--fg-2)',
            background: role === 'ORGANIZER' ? 'var(--primary-tint)' : '#fff',
            transition: 'all 120ms',
          }}>
            <input type="radio" value="ORGANIZER" {...register('role')} style={{ display: 'none' }} />
            Organizing events
          </label>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} style={{ display: 'flex', flexDirection: 'column', gap: 16 }} noValidate>
          <div>
            <label className="label">Full name</label>
            <input
              className="input"
              style={{ width: '100%', boxSizing: 'border-box' }}
              placeholder="Jane Doe"
              {...register('name')}
            />
            {errors.name && (
              <p style={{ fontSize: 11, color: 'var(--red-600)', marginTop: 4 }}>{errors.name.message}</p>
            )}
          </div>

          <div>
            <label className="label">Email</label>
            <input
              type="email"
              className="input"
              style={{ width: '100%', boxSizing: 'border-box' }}
              placeholder="you@example.com"
              {...register('email')}
            />
            {errors.email && (
              <p style={{ fontSize: 11, color: 'var(--red-600)', marginTop: 4 }}>{errors.email.message}</p>
            )}
          </div>

          <div>
            <label className="label">Password</label>
            <input
              type="password"
              className="input"
              style={{ width: '100%', boxSizing: 'border-box' }}
              placeholder="Min. 8 characters"
              {...register('password')}
            />
            {errors.password && (
              <p style={{ fontSize: 11, color: 'var(--red-600)', marginTop: 4 }}>{errors.password.message}</p>
            )}
          </div>

          {role === 'ORGANIZER' && (
            <div>
              <label className="label">Company name</label>
              <input
                className="input"
                style={{ width: '100%', boxSizing: 'border-box' }}
                placeholder="Acme Events Pvt Ltd"
                {...register('companyName')}
              />
              {errors.companyName && (
                <p style={{ fontSize: 11, color: 'var(--red-600)', marginTop: 4 }}>{errors.companyName.message}</p>
              )}
            </div>
          )}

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
            {isSubmitting ? 'Creating account...' : 'Create account'}
          </button>
        </form>

        <p style={{ fontSize: 13, color: 'var(--fg-3)', marginTop: 24, textAlign: 'center' }}>
          Already have an account?{' '}
          <Link to="/login" style={{ color: 'var(--primary)', fontWeight: 500, textDecoration: 'none' }}>
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
