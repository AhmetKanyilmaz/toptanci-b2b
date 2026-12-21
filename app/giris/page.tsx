'use client';

import { FormEvent, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import BrandLogo from '../components/BrandLogo';
import { IS_STATIC_DEMO, loginDemoSession } from '../lib/demoClient';

export default function LoginPage() {
  const router = useRouter();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    if (IS_STATIC_DEMO) {
      const demoUser = loginDemoSession(username, password);
      if (!demoUser) {
        setError('Kullanıcı adı veya şifre hatalı.');
        setSubmitting(false);
        return;
      }
      router.push(demoUser.role === 'admin' ? '/admin' : '/');
      router.refresh();
      return;
    }
    try {
      const res = await fetch('/api/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        role?: 'admin' | 'customer';
        error?: string;
      };
      if (!res.ok) {
        setError(data.error || 'Giriş başarısız.');
        setSubmitting(false);
        return;
      }
      router.push(data.role === 'admin' ? '/admin' : '/');
      router.refresh();
    } catch {
      setError('Sunucuya bağlanılamadı.');
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#f4f6f8] px-4">
      <div className="w-full max-w-md rounded-3xl border bg-white p-8 shadow-xl">
        <div className="mb-6 flex items-center justify-between">
          <BrandLogo compact />
          <Link href="/" className="text-xs font-bold text-slate-500 hover:text-slate-900">
            ← Vitrine Dön
          </Link>
        </div>

        <h1 className="text-2xl font-black text-[#17213a]">Hesap Girişi</h1>
        <p className="mt-1 text-xs text-slate-500">Devam etmek için kullanıcı adı ve şifrenizle giriş yapın.</p>
        {IS_STATIC_DEMO && (
          <p className="mt-3 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] font-semibold text-amber-800">
            Statik Demo Modu: Bu oturum yalnızca tarayıcıda gösterim amaçlıdır ve sunucu API yetkisi vermez.
          </p>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <label className="block text-xs font-black text-slate-600">
            Kullanıcı Adı
            <input
              type="text"
              required
              autoComplete="username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="input mt-1"
              placeholder="Kullanıcı adınız"
            />
          </label>
          <label className="block text-xs font-black text-slate-600">
            Şifre
            <input
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="input mt-1"
              placeholder="••••••••"
            />
          </label>
          {error && <p className="rounded-xl bg-red-50 px-3 py-2 text-xs font-bold text-red-600">{error}</p>}
          <button
            disabled={submitting}
            className="w-full rounded-xl bg-[#17213a] py-3.5 text-sm font-black text-white transition hover:bg-slate-800 disabled:opacity-60"
          >
            {submitting ? 'Giriş yapılıyor...' : 'Giriş Yap'}
          </button>
        </form>
      </div>
    </div>
  );
}
