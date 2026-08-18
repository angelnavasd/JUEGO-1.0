import React, { useState } from 'react';
import { usePlayer } from '../context/PlayerContext.jsx';

export default function CharacterSelectScreen({ onEnterGame }) {
  const { user, player, dbError, createCharacter, deleteCharacter, refreshPlayerData, logout } = usePlayer();
  const [usernameInput, setUsernameInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [formError, setFormError] = useState('');

  const handleCreate = async (e) => {
    e.preventDefault();
    const clean = usernameInput.trim().toLowerCase().replace(/[^a-z0-9_]/g, '');

    if (clean.length < 3) {
      setFormError('El nombre debe tener mínimo 3 caracteres (solo letras, números y _).');
      return;
    }

    setLoading(true);
    setFormError('');

    try {
      await createCharacter(clean);
      if (onEnterGame) onEnterGame();
    } catch (err) {
      setFormError(err.message || 'Error al guardar en Firestore.');
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async () => {
    if (window.confirm(`¿Eliminar tu personaje @${player.username} de la base de datos Firestore?`)) {
      setLoading(true);
      try {
        await deleteCharacter();
      } catch (err) {
        setFormError('Error al eliminar personaje.');
      } finally {
        setLoading(false);
      }
    }
  };

  return (
    <div className="fixed inset-0 bg-black flex items-center justify-center z-50 p-4 select-none">
      {/* Fondo CRT */}
      <div className="absolute inset-0 bg-gradient-to-b from-black via-zinc-950 to-black opacity-95 pointer-events-none" />

      <div className="relative z-10 w-full max-w-md">
        {/* Header */}
        <div className="text-center mb-6">
          <p className="text-red-500 font-mono text-xs tracking-widest mb-2 uppercase animate-pulse">
            03:00 AM · ONCE · CABA
          </p>
          <h1
            className="text-white text-3xl sm:text-4xl tracking-wider uppercase mb-1"
            style={{ fontFamily: 'Cinzel, serif', textShadow: '0 0 30px rgba(220,38,38,0.3)' }}
          >
            Trapped in Once
          </h1>
          <div className="flex items-center justify-center gap-2 mt-1">
            <span className="text-zinc-500 text-xs font-mono">
              Cuenta: {user?.displayName} ({user?.email})
            </span>
            <button
              onClick={refreshPlayerData}
              className="text-[10px] font-mono text-zinc-400 hover:text-white bg-zinc-900 border border-zinc-800 px-1.5 py-0.5 rounded cursor-pointer"
              title="Recargar desde Firestore"
            >
              🔄
            </button>
          </div>
        </div>

        {/* Error de base de datos si existe */}
        {dbError && (
          <div className="bg-red-950/80 border border-red-800 text-red-300 font-mono text-xs p-3 rounded mb-4">
            ⚠️ Error de base de datos: {dbError}
          </div>
        )}

        {/* CASO A: EL PERSONAJE EXISTE EN FIRESTORE */}
        {player ? (
          <div className="bg-zinc-950/90 border border-zinc-800 p-5 rounded-sm shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
              <span className="font-mono text-xs text-zinc-400 uppercase tracking-wider">
                Personaje en Firestore (players/{user.uid})
              </span>
              <button
                onClick={handleDelete}
                disabled={loading}
                className="text-zinc-600 hover:text-red-400 p-1 rounded hover:bg-red-950/40 transition-colors text-xs font-mono cursor-pointer"
                title="Eliminar este personaje de la base de datos"
              >
                🗑️ Borrar
              </button>
            </div>

            {/* Ficha de Personaje */}
            <div className="flex items-center gap-4 bg-zinc-900/60 border border-zinc-800/80 p-3.5 rounded-sm">
              <div className="w-12 h-12 bg-zinc-950 border border-zinc-800 rounded-xs flex items-center justify-center text-2xl shrink-0">
                👤
              </div>

              <div className="space-y-1 flex-1">
                <div className="flex items-center justify-between">
                  <h3 className="font-mono text-base font-bold text-white uppercase tracking-wider">
                    @{player.username}
                  </h3>
                  <span className="font-mono text-[10px] bg-red-950 border border-red-800 text-red-300 px-1.5 py-0.5 rounded-xs font-bold">
                    LVL {player.level || 1}
                  </span>
                </div>

                <div className="flex items-center gap-3 text-xs font-mono text-zinc-400">
                  <span>HP: {player.hp}/{player.maxHp || 80}</span>
                  <span>·</span>
                  <span className="text-emerald-400 font-bold">${player.money || 0}</span>
                  <span>·</span>
                  <span>{player.inventory?.length || 0} objetos</span>
                </div>
              </div>
            </div>

            {/* Botón de Entrada */}
            <button
              onClick={() => onEnterGame && onEnterGame()}
              className="w-full bg-red-900 hover:bg-red-800 text-white font-mono text-sm tracking-widest uppercase py-3.5 rounded-sm font-bold shadow-lg cursor-pointer transition-colors"
            >
              ▶ Entrar a Once
            </button>
          </div>
        ) : (
          /* CASO B: NO EXISTE PERSONAJE EN FIRESTORE (CREACIÓN LIMPIA) */
          <form onSubmit={handleCreate} className="bg-zinc-950/90 border border-zinc-800 p-6 rounded-sm space-y-4 shadow-2xl">
            <div className="text-center space-y-1">
              <h2 className="font-mono text-sm font-bold text-white uppercase tracking-wider">
                Creá tu Personaje
              </h2>
              <p className="text-zinc-500 font-mono text-xs">
                Se guardará en la colección <span className="text-zinc-300 font-bold">players/{user.uid}</span>
              </p>
            </div>

            <div>
              <label className="block text-zinc-400 font-mono text-xs mb-1.5 uppercase">
                Nombre de tu personaje:
              </label>
              <input
                type="text"
                value={usernameInput}
                onChange={(e) => setUsernameInput(e.target.value)}
                placeholder="ej: starscat"
                maxLength={16}
                className="w-full bg-zinc-900 border border-zinc-700 text-white font-mono text-sm px-3 py-2.5 rounded-sm focus:outline-none focus:border-red-700 uppercase"
                autoFocus
              />
              {formError && <p className="text-red-400 font-mono text-xs mt-1.5">{formError}</p>}
              <p className="text-zinc-600 font-mono text-[10px] mt-1.5">
                Mínimo 3 letras, números o _ (máx 16)
              </p>
            </div>

            <button
              type="submit"
              disabled={loading || usernameInput.trim().length < 3}
              className="w-full bg-red-900 hover:bg-red-800 disabled:opacity-30 border border-red-800 text-white font-mono text-xs font-bold uppercase py-3.5 rounded-sm cursor-pointer shadow-lg tracking-wider"
            >
              {loading ? 'Guardando en Firestore...' : 'Crear Personaje y Entrar'}
            </button>
          </form>
        )}

        {/* Cerrar Sesión */}
        <div className="text-center mt-4">
          <button
            onClick={logout}
            className="text-zinc-600 hover:text-zinc-400 font-mono text-[11px] uppercase tracking-wider cursor-pointer transition-colors"
          >
            Cerrar sesión de Google
          </button>
        </div>
      </div>
    </div>
  );
}
