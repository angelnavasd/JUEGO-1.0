import { useState, useEffect, useRef, useMemo } from 'react';
import { usePlayer } from '../context/PlayerContext.jsx';

/**
 * Hook de Auto-Ataque continuo con cadencia (~1.2s).
 * Totalmente blindado contra loops infinitos de re-render.
 */
export function useAutoCombat({
  activeEnemies = [],
  onVictory,
  onDefeat,
  showNotification,
}) {
  const { player, takeDamage, defeatEnemy } = usePlayer();
  const [targetEnemyId, setTargetEnemyId] = useState(null);
  const [enemiesHp, setEnemiesHp] = useState({});
  const [floatingDamage, setFloatingDamage] = useState({});

  const playerRef = useRef(player);
  const enemiesHpRef = useRef(enemiesHp);
  const activeEnemiesRef = useRef(activeEnemies);
  const targetEnemyIdRef = useRef(targetEnemyId);

  playerRef.current = player;
  enemiesHpRef.current = enemiesHp;
  activeEnemiesRef.current = activeEnemies;
  targetEnemyIdRef.current = targetEnemyId;

  // Clave estable de IDs para evitar ejecuciones innecesarias del effect
  const enemiesKey = useMemo(() => {
    return activeEnemies.map((e) => `${e.id}_${e.hp}`).join(',');
  }, [activeEnemies]);

  // Inicializar HP solo si hay enemigos nuevos que no tengan HP registrado
  useEffect(() => {
    let hasMissingHp = false;
    const currentMap = { ...enemiesHpRef.current };

    activeEnemies.forEach((e) => {
      if (currentMap[e.id] === undefined) {
        currentMap[e.id] = e.hp;
        hasMissingHp = true;
      }
    });

    if (hasMissingHp) {
      enemiesHpRef.current = currentMap;
      setEnemiesHp(currentMap);
    }
  }, [enemiesKey]);

  // Cálculo de daño con variación (±20%)
  const calcDmg = (base) => {
    const variance = 0.2;
    const factor = 1 - variance + Math.random() * variance * 2;
    return Math.max(1, Math.round((base || 10) * factor));
  };

  // Función individual que ejecuta un ciclo de ataque
  const executeCombatCycle = async (targetId) => {
    const p = playerRef.current;
    const currentEnemy = activeEnemiesRef.current.find((e) => e.id === targetId);
    if (!currentEnemy || !p) return false;

    // 1. Golpe del Jugador
    const playerDmg = calcDmg(p.atk || 10);
    const currentHp = enemiesHpRef.current[targetId] !== undefined ? enemiesHpRef.current[targetId] : currentEnemy.hp;
    const newEnemyHp = Math.max(0, currentHp - playerDmg);

    // Actualizar HP y daño flotante
    enemiesHpRef.current[targetId] = newEnemyHp;
    setEnemiesHp((prev) => ({ ...prev, [targetId]: newEnemyHp }));
    setFloatingDamage((prev) => ({
      ...prev,
      [targetId]: { dmg: playerDmg, key: Date.now() },
    }));

    // Verificar si el enemigo murió
    if (newEnemyHp <= 0) {
      setTargetEnemyId(null);
      if (showNotification) {
        showNotification(`¡Derrotaste a ${currentEnemy.name}! +${currentEnemy.xp} XP`);
      }
      await defeatEnemy(
        currentEnemy.id,
        currentEnemy.xp,
        currentEnemy.money || 0,
        currentEnemy.loot || null
      );
      if (onVictory) onVictory(currentEnemy);
      return false; // Detener combate
    }

    // 2. Contraataque del Enemigo (tras 350ms)
    setTimeout(() => {
      if (targetEnemyIdRef.current !== targetId) return;
      const enemyDmg = calcDmg(currentEnemy.atk || 8);
      takeDamage(enemyDmg);

      const remainingPlayerHp = (p.hp || 80) - enemyDmg;
      if (remainingPlayerHp <= 0) {
        setTargetEnemyId(null);
        if (showNotification) {
          showNotification('Caíste en combate. La noche de Once no perdona.');
        }
        if (onDefeat) onDefeat();
      }
    }, 350);

    return true; // Continuar combate
  };

  // Ciclo automático con setInterval
  useEffect(() => {
    if (!targetEnemyId) return;

    // Ejecutar el primer golpe de inmediato para feedback instantáneo
    executeCombatCycle(targetEnemyId);

    // Continuar con la cadencia de auto-ataque cada 1.2 segundos
    const interval = setInterval(() => {
      const currentTarget = targetEnemyIdRef.current;
      if (!currentTarget) {
        clearInterval(interval);
        return;
      }
      executeCombatCycle(currentTarget);
    }, 1200);

    return () => clearInterval(interval);
  }, [targetEnemyId]);

  const toggleTarget = (enemyId) => {
    if (targetEnemyId === enemyId) {
      setTargetEnemyId(null);
    } else {
      setTargetEnemyId(enemyId);
    }
  };

  return {
    targetEnemyId,
    setTargetEnemyId,
    enemiesHp,
    floatingDamage,
    toggleTarget,
  };
}
