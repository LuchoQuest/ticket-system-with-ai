import { useState } from 'react';
import { demoCredentials, login, roleLabels } from './service';
import type { AuthUser } from './types';

interface LoginProps {
  onLogin: (user: AuthUser) => void;
}

export default function Login({ onLogin }: LoginProps) {
  const [email, setEmail] = useState('admin@sysdatec.com');
  const [password, setPassword] = useState('admin123');
  const [error, setError] = useState('');

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    setError('');

    try {
      onLogin(login(email, password));
    } catch (error: unknown) {
      setError(error instanceof Error ? error.message : 'No fue posible iniciar sesion');
    }
  };

  return (
    <main className="min-h-screen bg-gray-50 flex items-center justify-center p-6 font-sans">
      <section className="w-full max-w-[920px] bg-white border border-gray-200 rounded-lg shadow-sm overflow-hidden grid grid-cols-1 md:grid-cols-[1.05fr_0.95fr]">
        <div className="p-8 md:p-10 text-left border-b md:border-b-0 md:border-r border-gray-100">
          <div className="flex items-center gap-3 mb-8">
            <div className="w-10 h-10 rounded-lg bg-[#EC5D01]/10 text-[#EC5D01] flex items-center justify-center">
              <svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <polyline points="22 12 18 12 15 21 9 3 6 12 2 12" />
              </svg>
            </div>
            <div>
              <h1 className="text-xl font-extrabold text-gray-900">SysdatecCorp</h1>
              <p className="text-xs text-gray-500 font-medium">AI Ticket Workspace</p>
            </div>
          </div>

          <h2 className="text-2xl font-extrabold text-gray-900">Iniciar sesion</h2>
          <p className="text-sm text-gray-500 mt-2">
            Accede con un usuario demo para ver la mesa de ayuda segun su rol.
          </p>

          <form onSubmit={handleSubmit} className="mt-8 space-y-4">
            <div>
              <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-1">Correo</label>
              <input
                type="email"
                value={email}
                onChange={event => setEmail(event.target.value)}
                className="w-full border border-gray-200 rounded-lg px-3 py-2.5 text-sm focus:ring-2 focus:ring-[#F35B04]/20 focus:border-[#F35B04] focus:outline-none"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-1">Contrasena</label>
              <input
                type="password"
                value={password}
                onChange={event => setPassword(event.target.value)}
                className="w-full border border-gray-200 rounded-lg px-3 py-2.5 text-sm focus:ring-2 focus:ring-[#F35B04]/20 focus:border-[#F35B04] focus:outline-none"
                required
              />
            </div>

            {error && (
              <div className="text-sm text-red-700 bg-red-50 border border-red-100 px-3 py-2 rounded-lg">
                {error}
              </div>
            )}

            <button
              type="submit"
              className="w-full bg-[#F35B04] hover:bg-[#c2410c] text-white font-bold py-2.5 rounded-lg transition cursor-pointer"
            >
              Entrar
            </button>
          </form>
        </div>

        <div className="p-8 md:p-10 bg-gray-50 text-left">
          <h3 className="text-sm font-bold text-gray-800 mb-4">Usuarios para probar roles</h3>
          <div className="space-y-3">
            {demoCredentials.map(item => (
              <button
                type="button"
                key={item.email}
                onClick={() => {
                  setEmail(item.email);
                  setPassword(item.password);
                  setError('');
                }}
                className="w-full text-left bg-white border border-gray-200 rounded-lg p-3 hover:border-[#F35B04]/40 hover:bg-orange-50/40 transition cursor-pointer"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-bold text-gray-800">{roleLabels[item.role]}</span>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[#F35B04] bg-orange-50 px-2 py-0.5 rounded-full">
                    {item.role}
                  </span>
                </div>
                <p className="text-xs text-gray-500 mt-1">{item.email}</p>
                <p className="text-xs text-gray-400 mt-0.5">{item.password}</p>
              </button>
            ))}
          </div>
        </div>
      </section>
    </main>
  );
}
