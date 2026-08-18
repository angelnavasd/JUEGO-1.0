import React, { useState, useEffect, useRef } from 'react';
import { usePlayer } from '../context/PlayerContext.jsx';

const COMBAT_MESSAGES = {
  playerAttack: (dmg) => `Atacás y hacés ${dmg} de daño.`,
  enemyAttack: (name, dmg) => `${name} te golpea por ${dmg} de daño.`,
  playerDodge: () => `Esquivás el ataque.`,
  enemyDodge: () => `El enemigo esquiva parcialmente.`,
  victory: (name, xp, money) => `Derrotaste a ${name}. +${xp} XP${money ? ` +$${money}` : ''}.`,
  defeat: () => `Caíste. Volvés a Plaza Miserere.`,
  fled: () => `Salís corriendo. El enemigo queda atrás.`,
  levelUp: (lvl) => `¡SUBISTE AL NIVEL ${lvl}!`,
};

export default function CombatModal({ enemy, onVictory, onDefeat, onFlee }) {
  const { player, takeDamage, defeatEnemy, heal } = usePlayer();

  const [enemyHp, setEnemyHp] = useState(enemy.hp);
  const [playerHp, setPlayerHp] = useState(player.hp);
  const [log, setLog] = useState([`Aparece ${enemy.name}. ¡A combatir!`]);
  const [phase, setPhase] = useState('player'); // 'player' | 'enemy' | 'end'
  const [result, setResult] = useState(null); // 'victory' | 'defeat'
  const [showLevelUp, setShowLevelUp] = useState(null);
  const logRef = useRef(null);

  // Auto-scroll del log
  useEffect(() => {
    if (logRef.current) logRef.current.scrollTop = logRef.current.scrollHeight;
  }, [log]);

  const addLog = (msg) => setLog((l) => [...l, msg]);

  // Calcular daño con algo de variación (±20%)
  const calcDmg = (base) => {
    const variance = 0.2;
    const factor = 1 - variance + Math.random() * variance * 2;
    return Math.max(1, Math.round(base * factor));
  };

  const handleAttack = async () => {
    if (phase !== 'player') return;
    setPhase('busy');

    // Turno del jugador
    const playerDmg = calcDmg(player.atk);
    const newEnemyHp = Math.max(0, enemyHp - playerDmg);
    setEnemyHp(newEnemyHp);
    addLog(COMBAT_MESSAGES.playerAttack(playerDmg));

    if (newEnemyHp <= 0) {
      // Victoria
      addLog(COMBAT_MESSAGES.victory(enemy.name, enemy.xp, enemy.money));
      const updated = await defeatEnemy(enemy.id, enemy.xp, enemy.money || 0, enemy.loot || null);
      if (updated.level > player.level) {
        setShowLevelUp(updated.level);
        setTimeout(() => setShowLevelUp(null), 2500);
      }
      setResult('victory');
      setPhase('end');
      return;
    }

    // Turno del enemigo (con delay)
    setTimeout(() => {
      const enemyDmg = calcDmg(enemy.atk);
      const newPlayerHp = Math.max(0, playerHp - enemyDmg);
      setPlayerHp(newPlayerHp);
      addLog(COMBAT_MESSAGES.enemyAttack(enemy.name, enemyDmg));
      takeDamage(enemyDmg);

      if (newPlayerHp <= 0) {
        addLog(COMBAT_MESSAGES.defeat());
        setResult('defeat');
        setPhase('end');
      } else {
        setPhase('player');
      }
    }, 600);
  };

  const handleUseItem = async () => {
    if (phase !== 'player') return;
    // Buscar item de curación en inventario
    const healItems = {
      AGUA: 30,
      ALFAJOR: 15,
      MEDICINA: 50,
    };
    const healItem = player.inventory.find((id) => healItems[id]);
    if (!healItem) {
      addLog('No tenés items de curación.');
      return;
    }
    const healAmt = healItems[healItem];
    const newHp = Math.min(player.maxHp, playerHp + healAmt);
    setPlayerHp(newHp);
    await heal(healAmt);
    addLog(`Usás ${healItem}. Recuperás ${healAmt} HP.`);
    // Turno del enemigo igual
    setTimeout(() => {
      const enemyDmg = calcDmg(enemy.atk);
      const afterHp = Math.max(0, newHp - enemyDmg);
      setPlayerHp(afterHp);
      addLog(COMBAT_MESSAGES.enemyAttack(enemy.name, enemyDmg));
      takeDamage(enemyDmg);
      if (afterHp <= 0) {
        addLog(COMBAT_MESSAGES.defeat());
        setResult('defeat');
        setPhase('end');
      } else {
        setPhase('player');
      }
    }, 600);
  };

  const handleFlee = () => {
    if (phase !== 'player') return;
    // 50% de chance de huir
    if (Math.random() > 0.5) {
      addLog(COMBAT_MESSAGES.fled());
      setResult('flee');
      setPhase('end');
    } else {
      addLog('Intentás huir pero no podés.');
      const enemyDmg = calcDmg(enemy.atk);
      const newHp = Math.max(0, playerHp - enemyDmg);
      setPlayerHp(newHp);
      addLog(COMBAT_MESSAGES.enemyAttack(enemy.name, enemyDmg));
      takeDamage(enemyDmg);
      if (newHp <= 0) {
        addLog(COMBAT_MESSAGES.defeat());
        setResult('defeat');
        setPhase('end');
      }
    }
  };

  const handleEnd = () => {
    if (result === 'victory') onVictory();
    else if (result === 'defeat') onDefeat();
    else if (result === 'flee') onFlee();
  };

  const playerHpPct = Math.max(0, (playerHp / player.maxHp) * 100);
  const enemyHpPct = Math.max(0, (enemyHp / enemy.hp) * 100);

  return (
    <div className="fixed inset-0 z-50 bg-black/90 flex items-center justify-center p-4">
      {/* Level Up Banner */}
      {showLevelUp && (
        <div className="absolute top-8 left-1/2 -translate-x-1/2 z-60 bg-yellow-500/20 border border-yellow-500/50 text-yellow-300 font-mono text-sm tracking-widest uppercase px-6 py-3 rounded animate-pulse">
          ⚡ {COMBAT_MESSAGES.levelUp(showLevelUp)}
        </div>
      )}

      <div className="w-full max-w-md bg-zinc-950 border border-white/10 rounded-lg overflow-hidden shadow-2xl">

        {/* ENEMIGO */}
        <div className="relative h-44 bg-zinc-900 overflow-hidden">
          {enemy.image ? (
            <img src={enemy.image} alt={enemy.name} className="w-full h-full object-cover opacity-80" />
          ) : (
            <div className="w-full h-full flex items-center justify-center">
              <span className="text-6xl opacity-30">👤</span>
            </div>
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-zinc-950 via-transparent to-transparent" />
          <div className="absolute bottom-3 left-4 right-4">
            <div className="flex justify-between items-end mb-1">
              <span className="text-white font-mono text-sm tracking-wider uppercase">{enemy.name}</span>
              <span className="text-red-400 font-mono text-xs">{enemyHp}/{enemy.hp} HP</span>
            </div>
            <div className="w-full bg-white/10 rounded-full h-1.5">
              <div
                className="h-1.5 rounded-full transition-all duration-300"
                style={{
                  width: `${enemyHpPct}%`,
                  backgroundColor: enemyHpPct > 50 ? '#ef4444' : enemyHpPct > 25 ? '#f97316' : '#dc2626',
                }}
              />
            </div>
          </div>
        </div>

        {/* LOG DE COMBATE */}
        <div
          ref={logRef}
          className="h-28 overflow-y-auto px-4 py-3 space-y-1 bg-zinc-950 border-y border-white/5"
        >
          {log.map((line, i) => (
            <p key={i} className={`font-mono text-xs leading-relaxed ${i === log.length - 1 ? 'text-white' : 'text-white/40'}`}>
              {i === log.length - 1 ? '▶ ' : '  '}{line}
            </p>
          ))}
        </div>

        {/* PLAYER STATS */}
        <div className="px-4 py-3 bg-zinc-900/50 flex items-center justify-between">
          <div>
            <p className="text-white/40 font-mono text-xs mb-1">TU HP</p>
            <div className="w-36 bg-white/10 rounded-full h-1.5">
              <div
                className="h-1.5 rounded-full transition-all duration-300"
                style={{
                  width: `${playerHpPct}%`,
                  backgroundColor: playerHpPct > 50 ? '#22c55e' : playerHpPct > 25 ? '#f97316' : '#ef4444',
                }}
              />
            </div>
            <p className="text-white/50 font-mono text-xs mt-1">{playerHp}/{player.maxHp}</p>
          </div>
          <div className="text-right">
            <p className="text-white/40 font-mono text-xs">LVL {player.level}</p>
            <p className="text-white/40 font-mono text-xs">ATK {player.atk}</p>
            <p className="text-white/40 font-mono text-xs">XP {player.xp}</p>
          </div>
        </div>

        {/* ACCIONES */}
        <div className="p-4">
          {phase === 'end' ? (
            <button
              onClick={handleEnd}
              className="w-full bg-red-900/60 hover:bg-red-800/80 border border-red-800/50 text-white font-mono text-sm tracking-wider uppercase py-3 rounded transition-all"
            >
              {result === 'victory' ? '+ Continuar' : result === 'defeat' ? 'Volver a Plaza Miserere' : 'Huir'}
            </button>
          ) : (
            <div className="grid grid-cols-3 gap-2">
              <button
                onClick={handleAttack}
                disabled={phase !== 'player'}
                className="bg-red-900/40 hover:bg-red-800/60 disabled:opacity-30 border border-red-900/50 text-white font-mono text-xs tracking-wider uppercase py-3 rounded transition-all"
              >
                ⚔ Atacar
              </button>
              <button
                onClick={handleUseItem}
                disabled={phase !== 'player'}
                className="bg-zinc-800/60 hover:bg-zinc-700/60 disabled:opacity-30 border border-white/10 text-white font-mono text-xs tracking-wider uppercase py-3 rounded transition-all"
              >
                🧪 Item
              </button>
              <button
                onClick={handleFlee}
                disabled={phase !== 'player'}
                className="bg-zinc-800/40 hover:bg-zinc-700/40 disabled:opacity-30 border border-white/10 text-white/70 font-mono text-xs tracking-wider uppercase py-3 rounded transition-all"
              >
                ↩ Huir
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
