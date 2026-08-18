import React from 'react';

/**
 * Panel Lateral Izquierdo de Enemigos en 2 Columnas (Estilo Dark Swords / MMORPG).
 * Cuenta con un placeholder dedicado para la imagen/avatar de cada enemigo.
 */
export default function EnemiesGridPanel({
  enemies = [],
  targetEnemyId,
  enemiesHp = {},
  floatingDamage = {},
  onSelectEnemy,
}) {
  if (enemies.length === 0) return null;

  return (
    <div className="absolute top-16 left-4 z-30 w-56 sm:w-64 pointer-events-auto">
      {/* Header del Panel */}
      <div className="flex items-center justify-between mb-1.5 px-1">
        <div className="flex items-center gap-1.5">
          <span className="w-1.5 h-1.5 rounded-full bg-red-600 animate-pulse" />
          <span className="font-mono text-[10px] font-bold tracking-widest text-red-500 uppercase">
            HOSTILES ({enemies.length})
          </span>
        </div>
        <span className="font-mono text-[9px] text-zinc-500 uppercase">
          Clic para atacar
        </span>
      </div>

      {/* Grid de 2 Columnas de Enemigos */}
      <div className="grid grid-cols-2 gap-2">
        {enemies.map((enemy) => {
          const isTarget = targetEnemyId === enemy.id;
          const currentHp = enemiesHp[enemy.id] !== undefined ? enemiesHp[enemy.id] : enemy.hp;
          const hpPct = Math.max(0, Math.min(100, (currentHp / enemy.hp) * 100));
          const hit = floatingDamage[enemy.id];

          return (
            <div
              key={enemy.id}
              onClick={() => onSelectEnemy(enemy.id)}
              className={`relative bg-zinc-950/90 border rounded-sm p-1.5 flex flex-col justify-between backdrop-blur-md cursor-pointer transition-all duration-200 select-none overflow-hidden group shadow-xl ${
                isTarget
                  ? 'border-red-600 bg-red-950/30 shadow-[0_0_20px_rgba(220,38,38,0.4)] scale-[1.02]'
                  : 'border-zinc-800 hover:border-zinc-700 hover:bg-zinc-900/60'
              }`}
            >
              {/* Daño flotante animado */}
              {hit && (
                <div
                  key={hit.key}
                  className="absolute top-1/3 left-1/2 -translate-x-1/2 -translate-y-1/2 z-20 font-mono text-sm font-bold text-red-400 drop-shadow-[0_2px_8px_rgba(0,0,0,1)] animate-bounce pointer-events-none"
                >
                  -{hit.dmg}
                </div>
              )}

              {/* PLACEHOLDER / CONTENEDOR DEDICADO DE IMAGEN DEL ENEMIGO */}
              <div className="relative w-full h-20 bg-zinc-900/90 border border-zinc-800 rounded-xs overflow-hidden flex items-center justify-center mb-1.5 group-hover:border-zinc-700 transition-colors">
                {enemy.image ? (
                  <img
                    src={enemy.image}
                    alt={enemy.name}
                    className="w-full h-full object-cover opacity-90 group-hover:opacity-100 transition-opacity"
                  />
                ) : (
                  /* Placeholder estilizado para cuando se agregue la imagen */
                  <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-b from-zinc-900 to-black/80 text-zinc-600 p-1">
                    <span className="text-xl mb-0.5 opacity-60">👤</span>
                    <span className="font-mono text-[7px] tracking-wider text-zinc-600 uppercase text-center">
                      [IMG HOSTIL]
                    </span>
                  </div>
                )}

                {/* Badge de Target o ATK sobre la imagen */}
                <div className="absolute top-1 right-1">
                  {isTarget ? (
                    <span className="font-mono text-[8px] bg-red-600 text-white font-bold px-1 py-0.2 rounded-xs animate-pulse tracking-wider">
                      ⚔️ ATK
                    </span>
                  ) : (
                    <span className="font-mono text-[8px] bg-zinc-950/80 border border-zinc-800 text-zinc-400 px-1 py-0.2 rounded-xs">
                      ATK {enemy.atk}
                    </span>
                  )}
                </div>
              </div>

              {/* Middle: Nombre del Enemigo */}
              <div className="mb-1.5">
                <p className="font-mono text-[11px] font-bold text-zinc-200 uppercase truncate leading-tight">
                  {enemy.name}
                </p>
                <p className="text-[8px] font-mono text-zinc-500 uppercase truncate">
                  {enemy.description || 'Hostil de Once'}
                </p>
              </div>

              {/* Bottom: Barra de HP */}
              <div>
                <div className="flex justify-between items-center text-[8px] font-mono text-zinc-400 mb-0.5">
                  <span>HP</span>
                  <span>{currentHp}/{enemy.hp}</span>
                </div>
                <div className="w-full bg-zinc-900 rounded-full h-1.5 overflow-hidden border border-zinc-800">
                  <div
                    className="h-full rounded-full transition-all duration-300"
                    style={{
                      width: `${hpPct}%`,
                      backgroundColor: hpPct > 50 ? '#ef4444' : hpPct > 25 ? '#f97316' : '#991b1b',
                    }}
                  />
                </div>
              </div>

              {/* Efecto de borde activo al estar en combate */}
              {isTarget && (
                <div className="absolute inset-0 border border-red-500/50 pointer-events-none animate-pulse rounded-sm" />
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
