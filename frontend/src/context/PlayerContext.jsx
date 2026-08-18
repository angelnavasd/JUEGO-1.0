import React, { createContext, useContext, useState, useEffect } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut } from 'firebase/auth';
import { auth, googleProvider } from '../firebase.js';
import {
  getPlayerDoc,
  createPlayerDoc,
  deletePlayerDoc,
  savePlayerProgress,
  updatePresence,
  removePresence,
} from '../services/playerService.js';

const PlayerContext = createContext(null);

// Stats por nivel
const LEVEL_CONFIG = {
  1: { maxHp: 80,  atk: 10, xpRequired: 0   },
  2: { maxHp: 100, atk: 15, xpRequired: 50  },
  3: { maxHp: 120, atk: 20, xpRequired: 150 },
  4: { maxHp: 150, atk: 28, xpRequired: 300 },
  5: { maxHp: 200, atk: 38, xpRequired: 500 },
};

export function PlayerProvider({ children }) {
  const [user, setUser] = useState(null);           // Firebase Auth user
  const [player, setPlayer] = useState(null);       // Documento de players/{uid}
  const [authLoading, setAuthLoading] = useState(true);
  const [dbError, setDbError] = useState(null);

  // Cargar datos de Firestore al iniciar sesión
  const loadPlayerData = async (uid) => {
    try {
      setDbError(null);
      const data = await getPlayerDoc(uid);
      setPlayer(data); // data es el objeto completo o null si no existe
      return data;
    } catch (err) {
      console.error('Error cargando jugador de Firestore:', err);
      setDbError(err.message || 'Error de conexión con Firestore');
      setPlayer(null);
      return null;
    }
  };

  // Escuchar estado de autenticación
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (firebaseUser) => {
      try {
        if (firebaseUser) {
          setUser(firebaseUser);
          await loadPlayerData(firebaseUser.uid);
        } else {
          setUser(null);
          setPlayer(null);
          setDbError(null);
        }
      } catch (err) {
        console.error('Error en onAuthStateChanged:', err);
      } finally {
        setAuthLoading(false);
      }
    });
    return unsub;
  }, []);

  // Crear un nuevo personaje
  const createCharacter = async (username) => {
    if (!user) throw new Error('No hay sesión de usuario activa.');
    const newPlayerData = await createPlayerDoc(user.uid, username, user.displayName);
    setPlayer(newPlayerData);
    await updatePresence(user.uid, newPlayerData.username, newPlayerData.currentScene, newPlayerData.level);
    return newPlayerData;
  };

  // Eliminar el personaje
  const deleteCharacter = async () => {
    if (!user) return;
    await deletePlayerDoc(user.uid);
    await removePresence(user.uid);
    setPlayer(null);
  };

  // Login con Google
  const loginWithGoogle = async () => {
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      console.error('Login error:', err);
      alert('Error al iniciar sesión con Google: ' + err.message);
    }
  };

  // Logout
  const logout = async () => {
    try {
      if (user && player) await removePresence(user.uid);
      await signOut(auth);
    } catch (err) {
      console.error('Logout error:', err);
    }
  };

  // Actualizar estado local + Firestore
  const updatePlayer = async (changes) => {
    if (!player || !user) return;
    const updated = { ...player, ...changes };

    // Verificar si subió de nivel
    const nextLevel = updated.level + 1;
    if (LEVEL_CONFIG[nextLevel] && updated.xp >= LEVEL_CONFIG[nextLevel].xpRequired) {
      updated.level = nextLevel;
      updated.maxHp = LEVEL_CONFIG[nextLevel].maxHp;
      updated.atk = LEVEL_CONFIG[nextLevel].atk;
      updated.hp = Math.min(updated.hp + 20, updated.maxHp);
    }

    setPlayer(updated);
    await savePlayerProgress(user.uid, updated);
    return updated;
  };

  // Cambiar escena + actualizar presencia
  const changeScene = async (sceneId) => {
    if (!player || !user) return;
    const updated = await updatePlayer({ currentScene: sceneId });
    if (player.username) {
      await updatePresence(user.uid, player.username, sceneId, updated.level);
    }
  };

  // Agregar item al inventario
  const addItem = (itemId) => {
    if (!player) return;
    return updatePlayer({
      inventory: player.inventory?.includes(itemId)
        ? player.inventory
        : [...(player.inventory || []), itemId],
    });
  };

  // Remover item del inventario
  const removeItem = (itemId) => {
    if (!player) return;
    return updatePlayer({
      inventory: (player.inventory || []).filter(id => id !== itemId),
    });
  };

  // Marcar enemigo como derrotado + sumar XP + loot
  const defeatEnemy = (enemyId, xpReward, moneyReward = 0, lootItemId = null) => {
    if (!player) return;
    const changes = {
      xp: (player.xp || 0) + xpReward,
      money: (player.money || 0) + moneyReward,
      defeatedEnemies: [...(player.defeatedEnemies || []), enemyId],
    };
    if (lootItemId) changes.inventory = [...(player.inventory || []), lootItemId];
    return updatePlayer(changes);
  };

  // Recibir daño
  const takeDamage = (amount) => {
    if (!player) return;
    const newHp = Math.max(0, (player.hp || 80) - amount);
    return updatePlayer({ hp: newHp });
  };

  // Curar HP
  const heal = (amount) => {
    if (!player) return;
    const newHp = Math.min(player.maxHp || 80, (player.hp || 80) + amount);
    return updatePlayer({ hp: newHp });
  };

  const value = {
    user,
    player,
    dbError,
    createCharacter,
    deleteCharacter,
    refreshPlayerData: () => user && loadPlayerData(user.uid),
    authLoading,
    loginWithGoogle,
    logout,
    updatePlayer,
    changeScene,
    addItem,
    removeItem,
    defeatEnemy,
    takeDamage,
    heal,
    LEVEL_CONFIG,
  };

  return <PlayerContext.Provider value={value}>{children}</PlayerContext.Provider>;
}

export function usePlayer() {
  const ctx = useContext(PlayerContext);
  if (!ctx) throw new Error('usePlayer must be used within PlayerProvider');
  return ctx;
}
