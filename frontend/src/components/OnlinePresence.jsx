import React, { useEffect, useState } from 'react';
import { collection, onSnapshot } from 'firebase/firestore';
import { db } from '../firebase.js';
import { usePlayer } from '../context/PlayerContext.jsx';

export default function OnlinePresence({ currentSceneId }) {
  const { player } = usePlayer();
  const [onlinePlayers, setOnlinePlayers] = useState([]);

  useEffect(() => {
    // Escuchar la colección de presencia en tiempo real
    const unsub = onSnapshot(collection(db, 'presence'), (snapshot) => {
      const now = Date.now();
      const active = [];

      snapshot.forEach((docSnap) => {
        const data = docSnap.data();
        // Filtrar usuarios activos en los últimos 2 minutos
        const updated = data.updatedAt?.toMillis ? data.updatedAt.toMillis() : now;
        if (now - updated < 120000) {
          active.push({ id: docSnap.id, ...data });
        }
      });

      setOnlinePlayers(active);
    });

    return unsub;
  }, []);

  const scenePlayers = onlinePlayers.filter(
    (p) => p.scene === currentSceneId && p.username !== player?.username
  );

  return (
    <div className="flex items-center gap-2">
      {/* Contador de jugadores globales */}
      <div className="bg-zinc-950/90 border border-zinc-800 px-2.5 py-1 rounded-sm backdrop-blur-md shadow-lg flex items-center gap-1.5">
        <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
        <span className="font-mono text-[10px] text-zinc-400 tracking-wider">
          {onlinePlayers.length} ONLINE
        </span>
      </div>

      {/* Jugadores en la misma escena */}
      {scenePlayers.length > 0 && (
        <div className="bg-red-950/40 border border-red-900/60 px-2 py-1 rounded-sm backdrop-blur-md shadow-lg flex items-center gap-1.5">
          <span className="text-[11px]">👥</span>
          <div className="flex items-center gap-1 max-w-[160px] overflow-hidden text-ellipsis whitespace-nowrap">
            {scenePlayers.map((p) => (
              <span
                key={p.id}
                className="font-mono text-[10px] text-red-300 font-bold uppercase tracking-wider"
                title={`LVL ${p.level || 1} · ${p.username}`}
              >
                @{p.username}
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
