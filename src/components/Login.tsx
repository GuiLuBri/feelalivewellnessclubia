import React, { useState } from 'react';
import { User } from '../types';
import { loginWithSheet } from '../services/auth';

type LoginProps = {
  onLogin: (user: User) => void;
};

export default function Login({ onLogin }: LoginProps) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [logoError, setLogoError] = useState(false);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;

    setError(null);
    setLoading(true);

    try {
      const user = await loginWithSheet(username.trim(), password);
      onLogin(user);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Erro ao autenticar';
      setError(message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#FDFCFB] px-6">
      <div className="w-full max-w-md bg-white p-10 rounded-[2.5rem] shadow-xl shadow-stone-200/40 border border-stone-100">
        <div className="text-center mb-8">
          {!logoError ? (
            <img
              src="/logo.png"
              alt="Logo"
              className="h-32 w-auto mx-auto mb-6"
              onError={() => setLogoError(true)}
            />
          ) : (
            <div className="text-left select-none mb-6">
              <div className="text-5xl font-light tracking-[0.16em] text-stone-900 leading-none mb-2 text-center">
                FEEL ALIVE
              </div>
              <div className="text-xs tracking-[0.55em] text-stone-400 font-bold uppercase text-center">
                WELLNESS CLUB
              </div>
            </div>
          )}
          <h2 className="text-2xl font-extrabold text-stone-900 tracking-tight">Acesse sua conta</h2>
          <p className="text-stone-400 mt-2 text-sm">Entre com seu login e senha cadastrados na planilha.</p>
        </div>

        <form onSubmit={onSubmit} className="space-y-5">
          <div>
            <label className="block text-[10px] font-black text-stone-300 uppercase tracking-widest mb-2 ml-1">Usuário</label>
            <input
              type="text"
              className="w-full px-6 py-4 rounded-2xl bg-stone-50 border border-stone-200 focus:ring-1 focus:ring-stone-400 focus:bg-white outline-none transition-all font-medium text-sm text-stone-800"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              required
              autoComplete="username"
            />
          </div>

          <div>
            <label className="block text-[10px] font-black text-stone-300 uppercase tracking-widest mb-2 ml-1">Senha</label>
            <input
              type="password"
              className="w-full px-6 py-4 rounded-2xl bg-stone-50 border border-stone-200 focus:ring-1 focus:ring-stone-400 focus:bg-white outline-none transition-all font-medium text-sm text-stone-800"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              autoComplete="current-password"
            />
          </div>

          {error && (
            <div className="bg-red-50 border border-red-100 text-red-700 text-sm rounded-2xl px-5 py-4">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full py-5 bg-stone-900 text-white rounded-2xl font-bold uppercase tracking-widest text-xs hover:bg-black transition-all shadow-xl shadow-stone-200 flex items-center justify-center gap-3 active:scale-[0.98] disabled:opacity-60"
          >
            {loading ? 'Entrando...' : 'Entrar'}
          </button>
        </form>
      </div>
    </div>
  );
}
