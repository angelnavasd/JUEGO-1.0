import React, { useState } from 'react';
import { usePlayer } from '../context/PlayerContext.jsx';
import { claimUsername } from '../services/playerService.js';

export default function UsernameScreen() {
  const { user, player, setPlayer, setNeedsUsername } = usePlayer();
  
  // Sugerir el nombre de Google sanitizado si no tiene uno
  const defaultSuggested = (player?.username || user?.displayName?.toLowerCase().replace(/[^a-z0-9_]/g, '') || '').slice(0, 16);
  const [username, setUsername] = useState(defaultSuggested);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleContinueExisting = () => {
    if (player?.username) {
      setNeedsUsername(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const trimmed = username.trim().toLowerCase().replace(/[^a-z0-9_]/g, '');

    if (trimmed.length < 3) {
      setError('Mínimo 3 caracteres. Solo letras, números y _');
      return;
    }
    if (trimmed.length > 16) {
      setError('Máximo 16 caracteres');
      return;
    }

    setLoading(true);
    setError('');

    const result = await claimUsername(user.uid, trimmed, player);
    if (result.success) {
      setPlayer(result.player || { ...player, username: trimmed });
      setNeedsUsername(false);
    } else {
      setError(
        result.error === 'USERNAME_TAKEN'
          ? 'Ese nombre ya está en uso. Probá otro.'
          : 'Error al guardar. Intentá de nuevo.'
      );
    }

    setLoading(false);
  };

  return (
    <div className="fixed inset-0 bg-black flex items-center justify-center z-50">
      {/* Fondo con vigneta */}
      <div className="absolute inset-0 bg-gradient-to-b from-black via-zinc-950 to-black opacity-95" />

      <div className="relative z-10 w-full max-w-sm px-6">
        {/* Header */}
        <div className="text-center mb-8">
          <p className="text-red-500 font-mono text-xs tracking-widest mb-3 uppercase animate-pulse">
            03:00 AM · ONCE · CABA
          </p>
          <h1
            className="text-white text-3xl tracking-wider uppercase mb-2"
            style={{ fontFamily: 'Cinzel, serif' }}
          >
            Trapped in Once
          </h1>
          <p className="text-white/40 text-xs font-mono">
            {player?.username ? 'Tu personaje guardado' : 'Elegí tu nombre en el mapa'}
          </p>
        </div>

        {/* Si ya tiene un personaje con username guardado, mostrar tarjeta para entrar directo */}
        {player?.username ? (
          <div className="space-y-4">
            <div className="bg-zinc-900/80 border border-zinc-700 p-4 rounded-sm">
              <div className="flex items-center justify-between mb-2">
                <span className="font-mono text-sm font-bold text-red-400 uppercase">
                  @{player.username}
                </span>
                <span className="font-mono text-xs bg-red-950 border border-red-900 text-red-300 px-1.5 py-0.5 rounded-xs">
                  LVL {player.level || 1}
                </span>
              </div>
              <div className="text-[11px] font-mono text-zinc-400 space-y-1">
                <p>HP: {player.hp || 80}/{player.maxHp || 80}</p>
                <p>Dinero: ${player.money || 0}</p>
                <p>Inventario: {player.inventory?.length || 0} objetos</p>
              </div>
            </div>

            <button
              type="button"
              onClick={handleContinueExisting}
              className="w-full bg-red-900 hover:bg-red-800 text-white font-mono text-sm tracking-widest uppercase py-3.5 rounded-sm transition-colors duration-200 cursor-pointer shadow-lg font-bold"
            >
              ▶ Entrar con este personaje
            </button>
          </div>
        ) : (
          /* Formulario para primer ingreso */
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="tu_nombre"
                maxLength={16}
                className="w-full bg-white/5 border border-white/10 text-white font-mono text-center text-lg px-4 py-3 rounded-sm focus:outline-none focus:border-red-800 placeholder:text-white/20 tracking-widest uppercase"
                autoFocus
              />
              {error && (
                <p className="text-red-400 font-mono text-xs mt-2 text-center">
                  {error}
                </p>
              )}
              <p className="text-white/20 font-mono text-xs mt-2 text-center">
                Solo letras, números y _ · Máx 16 caracteres
              </p>
            </div>

            <button
              type="submit"
              disabled={loading || username.trim().length < 3}
              className="w-full bg-red-900/80 hover:bg-red-800 disabled:opacity-30 disabled:cursor-not-allowed text-white font-mono text-sm tracking-widest uppercase py-3 rounded-sm transition-colors duration-200 cursor-pointer font-bold"
            >
              {loading ? 'Guardando...' : 'Confirmar y Jugar'}
            </button>
          </form>
        )}

        {/* Player info */}
        <p className="text-white/20 font-mono text-xs text-center mt-6">
          Conectado como {user?.displayName}
        </p>
      </div>
    </div>
  );
}
