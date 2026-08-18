import React, { useState, useEffect } from 'react';
import { usePlayer } from './context/PlayerContext.jsx';
import LoginScreen from './screens/LoginScreen.jsx';
import CharacterSelectScreen from './screens/CharacterSelectScreen.jsx';
import GameEngine from './engine/GameEngine.jsx';

export default function App() {
  const { user, player, authLoading } = usePlayer();
  const [isInGame, setIsInGame] = useState(false);

  // Si el usuario cambia o el personaje se borra, volver al menú
  useEffect(() => {
    if (!player) setIsInGame(false);
  }, [player]);

  // Cargando estado de autenticación
  if (authLoading) {
    return (
      <div className="fixed inset-0 bg-black flex items-center justify-center">
        <p className="text-red-500 font-mono text-xs tracking-widest animate-pulse uppercase">
          03:00 AM · Cargando Firestore...
        </p>
      </div>
    );
  }

  // 1. Si no está logueado en Google
  if (!user) return <LoginScreen />;

  // 2. Si no ha entrado al juego (o si no tiene personaje creado)
  if (!isInGame || !player) {
    return <CharacterSelectScreen onEnterGame={() => setIsInGame(true)} />;
  }

  // 3. Dentro de la partida
  return <GameEngine />;
}
