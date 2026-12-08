import React, { useState } from 'react';
import { api } from '../api';
import { User } from '../types';
import {
  Lock,
  User as UserIcon,
  LogIn,
  UserPlus,
  AlertCircle,
  Loader2,
  X,
  KeyRound,
  CheckCircle2,
  Mail,
  ArrowLeft
} from 'lucide-react';

interface AuthModalProps {
  onSuccess: (user: User) => void;
  onClose?: () => void;
}

type AuthMode = 'login' | 'register' | 'forgot_password';

export function AuthModal({ onSuccess, onClose }: AuthModalProps) {
  const [mode, setMode] = useState<AuthMode>('login');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');

  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMessage(null);

    if (mode === 'login') {
      if (!username.trim() || !password) {
        setError('Inserisci sia lo Username che la Password.');
        return;
      }
      setIsLoading(true);
      try {
        const res = await api.login(username.trim(), password);
        onSuccess(res.user);
      } catch (err: any) {
        setError(err.message || 'Errore durante l\'accesso');
      } finally {
        setIsLoading(false);
      }
    } else if (mode === 'register') {
      if (!username.trim() || !password) {
        setError('Inserisci sia lo Username che la Password.');
        return;
      }
      setIsLoading(true);
      try {
        const res = await api.register(username.trim(), password, email.trim() || undefined, displayName.trim() || undefined);
        onSuccess(res.user);
      } catch (err: any) {
        setError(err.message || 'Errore durante la registrazione');
      } finally {
        setIsLoading(false);
      }
    } else if (mode === 'forgot_password') {
      if (!username.trim() || !email.trim() || !newPassword) {
        setError('Compila tutti i campi: Username, Email e Nuova Password.');
        return;
      }
      if (newPassword !== confirmPassword) {
        setError('Le due password digitate non coincidono.');
        return;
      }
      if (newPassword.length < 4) {
        setError('La nuova password deve contenere almeno 4 caratteri.');
        return;
      }
      setIsLoading(true);
      try {
        const res = await api.resetPassword(username.trim(), email.trim(), newPassword);
        setSuccessMessage(res.message || 'Password reimpostata con successo.');
        setPassword(newPassword);
        setTimeout(() => {
          setMode('login');
          setSuccessMessage('Password reimpostata. Ora puoi accedere.');
        }, 1500);
      } catch (err: any) {
        setError(err.message || 'Errore durante il recupero password');
      } finally {
        setIsLoading(false);
      }
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 overflow-y-auto"
      onClick={(e) => {
        if (e.target === e.currentTarget && onClose) onClose();
      }}
    >
      <div
        className="relative bg-[#16181E] border border-[#2F333E] rounded-2xl max-w-md w-full shadow-2xl overflow-hidden p-6 sm:p-7"
        onClick={(e) => e.stopPropagation()}
      >
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            className="absolute top-4 right-4 p-2 rounded-lg text-[#9CA3AF] hover:text-white hover:bg-[#22262F] cursor-pointer"
            aria-label="Chiudi finestra"
          >
            <X className="w-4 h-4" strokeWidth={1.75} />
          </button>
        )}

        <div className="flex flex-col items-center text-center mb-6">
          <div className="w-14 h-14 rounded-xl overflow-hidden border border-[#2F333E] mb-3 bg-[#111216]">
            <img src="/logo.png" alt="Comics Count" className="w-full h-full object-cover" />
          </div>
          <h2 className="text-lg font-bold text-[#F3F4F6]">Comics Count</h2>
          <p className="text-xs text-[#9CA3AF] mt-1">
            {mode === 'register' && 'Crea il tuo profilo personale per tracciare la collezione'}
            {mode === 'login' && 'Accedi per gestire acquisti, vendite e letture'}
            {mode === 'forgot_password' && 'Verifica username ed email per reimpostare la password'}
          </p>
        </div>

        {error && (
          <div className="mb-4 p-3 rounded-lg bg-[#EF4444]/10 border border-[#EF4444]/30 text-[#FCA5A5] text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-[#EF4444] shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {successMessage && (
          <div className="mb-4 p-3 rounded-lg bg-[#16A34A]/15 border border-[#16A34A]/35 text-[#4ADE80] text-xs flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{successMessage}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-[#D1D5DB] mb-1.5">
              Username {mode === 'login' && 'o Email'}
            </label>
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-[#6B7280]">
                <UserIcon className="w-4 h-4" strokeWidth={1.75} />
              </div>
              <input
                type="text"
                value={username}
                onChange={e => setUsername(e.target.value)}
                placeholder="es. Tryy_Nexus"
                autoCapitalize="none"
                autoCorrect="off"
                required
                className="w-full pl-9 pr-3 py-2.5 bg-[#13151A] border border-[#2F333E] rounded-lg text-sm text-[#F3F4F6] placeholder-[#6B7280] focus:outline-hidden focus:border-[#F59E0B]"
              />
            </div>
          </div>

          {mode === 'register' && (
            <>
              <div>
                <label className="block text-xs font-semibold text-[#D1D5DB] mb-1.5">
                  Nome Visualizzato (opzionale)
                </label>
                <input
                  type="text"
                  value={displayName}
                  onChange={e => setDisplayName(e.target.value)}
                  placeholder="Il tuo nome o nickname"
                  className="w-full px-3 py-2.5 bg-[#13151A] border border-[#2F333E] rounded-lg text-sm text-[#F3F4F6] placeholder-[#6B7280] focus:outline-hidden focus:border-[#F59E0B]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#D1D5DB] mb-1.5">
                  Email (opzionale)
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-[#6B7280]">
                    <Mail className="w-4 h-4" strokeWidth={1.75} />
                  </div>
                  <input
                    type="email"
                    value={email}
                    onChange={e => setEmail(e.target.value)}
                    placeholder="tua@email.com"
                    autoCapitalize="none"
                    className="w-full pl-9 pr-3 py-2.5 bg-[#13151A] border border-[#2F333E] rounded-lg text-sm text-[#F3F4F6] placeholder-[#6B7280] focus:outline-hidden focus:border-[#F59E0B]"
                  />
                </div>
              </div>
            </>
          )}

          {mode === 'forgot_password' && (
            <div>
              <label className="block text-xs font-semibold text-[#D1D5DB] mb-1.5">
                Email Associata all'Account
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-[#6B7280]">
                  <Mail className="w-4 h-4" strokeWidth={1.75} />
                </div>
                <input
                  type="email"
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                  placeholder="La tua email di registrazione"
                  autoCapitalize="none"
                  required
                  className="w-full pl-9 pr-3 py-2.5 bg-[#13151A] border border-[#2F333E] rounded-lg text-sm text-[#F3F4F6] placeholder-[#6B7280] focus:outline-hidden focus:border-[#F59E0B]"
                />
              </div>
            </div>
          )}

          {mode !== 'forgot_password' ? (
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-xs font-semibold text-[#D1D5DB]">Password</label>
                {mode === 'login' && (
                  <button
                    type="button"
                    onClick={() => {
                      setMode('forgot_password');
                      setError(null);
                      setSuccessMessage(null);
                    }}
                    className="text-xs text-[#F59E0B] hover:text-[#FBBF24] cursor-pointer"
                  >
                    Password dimenticata?
                  </button>
                )}
              </div>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-[#6B7280]">
                  <Lock className="w-4 h-4" strokeWidth={1.75} />
                </div>
                <input
                  type="password"
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  placeholder="••••••••"
                  required
                  className="w-full pl-9 pr-3 py-2.5 bg-[#13151A] border border-[#2F333E] rounded-lg text-sm text-[#F3F4F6] placeholder-[#6B7280] focus:outline-hidden focus:border-[#F59E0B]"
                />
              </div>
            </div>
          ) : (
            <>
              <div>
                <label className="block text-xs font-semibold text-[#D1D5DB] mb-1.5">Nuova Password</label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-[#6B7280]">
                    <Lock className="w-4 h-4" strokeWidth={1.75} />
                  </div>
                  <input
                    type="password"
                    value={newPassword}
                    onChange={e => setNewPassword(e.target.value)}
                    placeholder="Minimo 4 caratteri"
                    required
                    className="w-full pl-9 pr-3 py-2.5 bg-[#13151A] border border-[#2F333E] rounded-lg text-sm text-[#F3F4F6] placeholder-[#6B7280] focus:outline-hidden focus:border-[#F59E0B]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#D1D5DB] mb-1.5">Conferma Nuova Password</label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-[#6B7280]">
                    <Lock className="w-4 h-4" strokeWidth={1.75} />
                  </div>
                  <input
                    type="password"
                    value={confirmPassword}
                    onChange={e => setConfirmPassword(e.target.value)}
                    placeholder="Ripeti la nuova password"
                    required
                    className="w-full pl-9 pr-3 py-2.5 bg-[#13151A] border border-[#2F333E] rounded-lg text-sm text-[#F3F4F6] placeholder-[#6B7280] focus:outline-hidden focus:border-[#F59E0B]"
                  />
                </div>
              </div>
            </>
          )}

          <button
            type="submit"
            disabled={isLoading}
            className="w-full py-2.5 px-4 rounded-lg bg-[#EA580C] hover:bg-[#F97316] text-white font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 mt-2"
          >
            {isLoading ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : mode === 'register' ? (
              <>
                <UserPlus className="w-4 h-4" strokeWidth={1.75} />
                <span>Crea Account</span>
              </>
            ) : mode === 'forgot_password' ? (
              <>
                <KeyRound className="w-4 h-4" strokeWidth={1.75} />
                <span>Reimposta Password</span>
              </>
            ) : (
              <>
                <LogIn className="w-4 h-4" strokeWidth={1.75} />
                <span>Accedi a Comics Count</span>
              </>
            )}
          </button>
        </form>

        <div className="mt-5 pt-4 border-t border-[#252831] text-center">
          {mode === 'forgot_password' ? (
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError(null);
                setSuccessMessage(null);
              }}
              className="text-xs text-[#F59E0B] hover:text-[#FBBF24] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" strokeWidth={1.75} />
              <span>Torna al login</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                setMode(mode === 'login' ? 'register' : 'login');
                setError(null);
                setSuccessMessage(null);
              }}
              className="text-xs text-[#9CA3AF] hover:text-[#F3F4F6] cursor-pointer"
            >
              {mode === 'register' ? (
                <>Hai già un account? <strong className="text-[#F3F4F6]">Accedi qui</strong></>
              ) : (
                <>Nuovo utente? <strong className="text-[#F3F4F6]">Registrati gratis</strong></>
              )}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
