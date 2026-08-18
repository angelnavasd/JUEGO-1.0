import {
  doc,
  setDoc,
  getDoc,
  deleteDoc,
  serverTimestamp,
} from 'firebase/firestore';
import { db } from '../firebase.js';

/**
 * ESQUEMA ÚNICO Y LIMPIO DE FIRESTORE:
 * 
 * Colección: players/{uid}
 * Documento:
 *   - uid: string
 *   - username: string
 *   - displayName: string
 *   - level: number
 *   - xp: number
 *   - hp: number
 *   - maxHp: number
 *   - atk: number
 *   - money: number
 *   - inventory: string[]
 *   - currentScene: string
 *   - defeatedEnemies: string[]
 *   - createdAt: timestamp
 *   - lastSeen: timestamp
 */

export const INITIAL_PLAYER_DATA = (uid, username, displayName) => ({
  uid,
  username: username.trim(),
  displayName: displayName || '',
  level: 1,
  xp: 0,
  hp: 80,
  maxHp: 80,
  atk: 10,
  money: 0,
  currentScene: 'vista_subte',
  defeatedEnemies: [],
  inventory: [],
});

/**
 * Carga el personaje de un usuario desde Firestore.
 * Retorna null si el usuario todavía no creó su personaje.
 */
export async function getPlayerDoc(uid) {
  try {
    const playerRef = doc(db, 'players', uid);
    const snap = await getDoc(playerRef);

    if (snap.exists()) {
      return { id: snap.id, ...snap.data() };
    }
    return null;
  } catch (err) {
    console.error('[Firestore] Error al cargar documento de players:', err);
    throw err;
  }
}

/**
 * Crea el personaje en Firestore cuando el usuario envía su nombre.
 */
export async function createPlayerDoc(uid, username, displayName) {
  const cleanName = username.trim().toLowerCase().replace(/[^a-z0-9_]/g, '').slice(0, 16);
  if (cleanName.length < 3) {
    throw new Error('El nombre debe tener al menos 3 caracteres.');
  }

  const playerRef = doc(db, 'players', uid);
  const newPlayerData = {
    ...INITIAL_PLAYER_DATA(uid, cleanName, displayName),
    createdAt: serverTimestamp(),
    lastSeen: serverTimestamp(),
  };

  await setDoc(playerRef, newPlayerData);
  return newPlayerData;
}

/**
 * Guarda cualquier actualización de progreso del juego (stats, inventario, escena).
 */
export async function savePlayerProgress(uid, state) {
  try {
    const playerRef = doc(db, 'players', uid);
    await setDoc(
      playerRef,
      {
        level: state.level || 1,
        xp: state.xp || 0,
        hp: state.hp !== undefined ? state.hp : 80,
        maxHp: state.maxHp || 80,
        atk: state.atk || 10,
        money: state.money !== undefined ? state.money : 0,
        currentScene: state.currentScene || 'vista_subte',
        defeatedEnemies: state.defeatedEnemies || [],
        inventory: state.inventory || [],
        username: state.username,
        lastSeen: serverTimestamp(),
      },
      { merge: true }
    );
  } catch (err) {
    console.warn('[Firestore] Error guardando progreso:', err.message);
  }
}

/**
 * Elimina el personaje de Firestore.
 */
export async function deletePlayerDoc(uid) {
  const playerRef = doc(db, 'players', uid);
  await deleteDoc(playerRef);
}

/**
 * Actualiza la presencia en tiempo real en presence/{uid}.
 */
export async function updatePresence(uid, username, scene, level) {
  try {
    const presenceRef = doc(db, 'presence', uid);
    await setDoc(presenceRef, {
      username: username || 'Anónimo',
      scene: scene || 'vista_subte',
      level: level || 1,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    console.warn('[Firestore] Error actualizando presencia:', err.message);
  }
}

/**
 * Limpia la presencia al salir.
 */
export async function removePresence(uid) {
  try {
    const presenceRef = doc(db, 'presence', uid);
    await deleteDoc(presenceRef);
  } catch (err) {
    // Ignorar si falla el cleanup
  }
}
