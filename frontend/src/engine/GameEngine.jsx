import React, { useState, useEffect, useRef, useMemo } from 'react';
import gameData from '../data/gameData.json';
import SceneMedia from './SceneMedia.jsx';
import ItemDetailsModal from './ItemDetailsModal.jsx';
import SimplexFogCanvas from './SimplexFogCanvas.jsx';
import EnemiesGridPanel from '../components/EnemiesGridPanel.jsx';
import OnlinePresence from '../components/OnlinePresence.jsx';
import OnlineChat from '../components/OnlineChat.jsx';
import Minimap from '../components/Minimap.jsx';
import { usePlayer } from '../context/PlayerContext.jsx';
import { useAutoCombat } from '../hooks/useAutoCombat.js';
import {
  InventoryIcon,
  CashIcon,
  AlertIcon,
  SearchIcon,
  TalkIcon,
  CartIcon,
  DoorIcon,
  CloseIcon,
  LockIcon,
  CigaretteIcon,
  CardIcon,
  FoodIcon,
} from './Icons.jsx';

export default function GameEngine() {
  const { player, changeScene, addItem, updatePlayer } = usePlayer();

  const [currentSceneId, setCurrentSceneId] = useState(gameData.initialScene);
  const [stats, setStats] = useState({
    dinero: gameData.initialState.dinero,
    cautela: gameData.initialState.cautela,
  });
  const [inventory, setInventory] = useState(gameData.initialState.inventory);
  const [foundHotspots, setFoundHotspots] = useState([]);
  const [notification, setNotification] = useState('');
  const [activeDialogue, setActiveDialogue] = useState(null);
  const [debugMode, setDebugMode] = useState(false);
  const [selectedItemKey, setSelectedItemKey] = useState(null);
  const [highlightHotspots, setHighlightHotspots] = useState(false);
  const [isInventoryOpen, setIsInventoryOpen] = useState(false);
  const [dangerWarning, setDangerWarning] = useState(null);

  const notifTimeoutRef = useRef(null);

  const currentScene = gameData.scenes[currentSceneId];
  const currentHub = currentScene?.hub ? gameData.hubs[currentScene.hub] : null;
  const viewIndex = currentHub ? currentHub.views.indexOf(currentSceneId) : -1;
  const isImmersive = currentScene?.ui === 'immersive';

  // Notificación flotante de juego
  const showNotification = (msg) => {
    if (notifTimeoutRef.current) clearTimeout(notifTimeoutRef.current);
    setNotification(msg);
    notifTimeoutRef.current = setTimeout(() => setNotification(''), 3000);
  };

  // Evaluador de condiciones (minStat, maxStat, hasItem, notHasItem, and, or)
  const checkCondition = (condition) => {
    if (!condition) return true;
    switch (condition.type) {
      case 'minStat':
        return stats[condition.stat] >= condition.value;
      case 'maxStat':
        return stats[condition.stat] <= condition.value;
      case 'hasItem':
        return inventory.includes(condition.item);
      case 'notHasItem':
        return !inventory.includes(condition.item);
      case 'and':
        return condition.conditions.every((c) => checkCondition(c));
      case 'or':
        return condition.conditions.some((c) => checkCondition(c));
      default:
        console.warn(`Condición desconocida: ${condition.type}`);
        return true;
    }
  };

  // Manejo de clicks en Hotspots
  const handleHotspotClick = (hotspot) => {
    if (hotspot.condition && !checkCondition(hotspot.condition)) {
      showNotification(hotspot.lockedMessage || 'Bloqueado.');
      return;
    }

    if (hotspot.reward) {
      if (foundHotspots.includes(hotspot.id)) return;
      setFoundHotspots((prev) => [...prev, hotspot.id]);

      if (hotspot.reward.type === 'dinero') {
        setStats((prev) => ({ ...prev, dinero: prev.dinero + hotspot.reward.value }));
        if (player) updatePlayer({ money: (player.money || 0) + hotspot.reward.value });
      } else if (hotspot.reward.type === 'item') {
        setInventory((prev) => [...prev, hotspot.reward.value]);
        if (player) addItem(hotspot.reward.value);
      }

      showNotification(hotspot.message);
      return;
    }

    if (hotspot.buy) {
      setStats((prev) => ({ ...prev, dinero: prev.dinero - hotspot.buy.cost }));
      setInventory((prev) => [...prev, hotspot.buy.item]);
      if (player) {
        updatePlayer({ money: Math.max(0, (player.money || 0) - hotspot.buy.cost) });
        addItem(hotspot.buy.item);
      }
      showNotification(hotspot.buy.message);
      return;
    }

    if (hotspot.dialogue) {
      setActiveDialogue({
        speaker: getSpeakerName(hotspot.id),
        text: hotspot.dialogue,
      });
      return;
    }

    if (hotspot.targetScene) {
      setActiveDialogue(null);
      goToScene(hotspot.targetScene);
      return;
    }
  };

  // Navegar a escena
  const goToScene = (sceneId) => {
    const scene = gameData.scenes[sceneId];
    if (!scene) return;
    setCurrentSceneId(sceneId);
    changeScene(sceneId);
  };

  // Enemigos activos no derrotados en la escena actual (memoizado para evitar re-renders)
  const currentSceneEnemies = useMemo(() => {
    return (currentScene?.enemies || [])
      .map((eid) => gameData.enemies?.[eid])
      .filter((e) => e && !player?.defeatedEnemies?.includes(e.id));
  }, [currentSceneId, currentScene?.enemies, player?.defeatedEnemies]);

  // Hook de Auto-Ataque continuo con cadencia
  const {
    targetEnemyId,
    enemiesHp,
    floatingDamage,
    toggleTarget,
  } = useAutoCombat({
    activeEnemies: currentSceneEnemies,
    onDefeat: () => {
      goToScene('vista_subte');
      updatePlayer({ hp: 40 });
    },
    showNotification,
  });


  // Mapear nombre del hablante para diálogos
  const getSpeakerName = (hotspotId) => {
    if (hotspotId.includes('fisura')) return 'Fisura de Subte';
    if (hotspotId.includes('kioskero')) return 'Kiosquero';
    if (hotspotId.includes('marquesina') || hotspotId.includes('cartel')) return 'Marquesina 68';
    return 'Observación';
  };

  // Manejo de Opciones en escenas tradicionales
  const handleOptionClick = (option) => {
    setActiveDialogue(null);

    if (option.showText) {
      setActiveDialogue({ speaker: 'Info', text: option.showText });
      return;
    }

    if (option.reset) {
      setStats({
        dinero: gameData.initialState.dinero,
        cautela: gameData.initialState.cautela,
      });
      setInventory([...gameData.initialState.inventory]);
      setFoundHotspots([]);
    }

    if (option.effects) {
      setStats((prev) => ({
        dinero: prev.dinero + (option.effects.dinero || 0),
        cautela: Math.min(10, Math.max(0, prev.cautela + (option.effects.cautela || 0))),
      }));
      if (option.effects.item) {
        setInventory((prev) => [...prev, option.effects.item]);
      }
    }

    if (option.message) showNotification(option.message);
    if (option.targetScene) setCurrentSceneId(option.targetScene);
  };

  // Solicitud de navegación con intercepción de reglas y zonas peligrosas/bloqueadas
  const handleNavigateRequest = (targetSceneId) => {
    // REGLA 1: Zonas Bloqueadas (Hall de Estación, Línea H y Transbordo Subterráneo Sarmiento)
    if (
      targetSceneId === 'entrada_estacion_trenes' ||
      targetSceneId.includes('subte_tren_sarmiento') ||
      targetSceneId.includes('subte_linea_h')
    ) {
      setDangerWarning({
        isBlocked: true,
        title: '⛔ ZONA BLOQUEADA',
        text: 'Esta zona se encuentra cerrada por el momento.',
      });
      return;
    }

    // REGLA 2: Advertencia de zona de alto nivel ÚNICAMENTE al ENTRAR a Plaza Once a través del portón
    const currentScene = gameData.scenes[currentSceneId];
    const targetScene = gameData.scenes[targetSceneId];
    
    const isEnteringPlaza =
      currentScene?.floor === 0 &&
      targetScene?.floor === 0 &&
      currentScene?.coords?.y <= 20 &&
      targetScene?.coords?.y >= 21 &&
      targetScene?.coords?.x <= 4;

    if (isEnteringPlaza) {
      setDangerWarning({
        isBlocked: false,
        targetScene: targetSceneId,
        fallbackScene: currentSceneId || 'parada_dos',
        title: '⚠️ ZONA DE ALTO PELIGRO',
        text: 'Los hostiles dentro de Plaza Miserere son de nivel alto.',
      });
      return;
    }

    setActiveDialogue(null);
    goToScene(targetSceneId);
  };

  // Navegación Direccional (Arriba, Abajo, Izquierda, Derecha)
  const navigateDirection = (dir) => {
    const exits = currentScene?.exits;
    if (exits && exits[dir]) {
      handleNavigateRequest(exits[dir]);
    }
  };

  // Teclado (Flechas o WASD para navegar direccionalmente; H o Espacio para resaltar hotspots)
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'ArrowUp' || e.key.toLowerCase() === 'w') {
        navigateDirection('up');
      } else if (e.key === 'ArrowDown' || e.key.toLowerCase() === 's') {
        navigateDirection('down');
      } else if (e.key === 'ArrowLeft' || e.key.toLowerCase() === 'a') {
        navigateDirection('left');
      } else if (e.key === 'ArrowRight' || e.key.toLowerCase() === 'd') {
        navigateDirection('right');
      } else if (e.key.toLowerCase() === 'h' || e.key === ' ') {
        setHighlightHotspots(true);
      }
    };

    const handleKeyUp = (e) => {
      if (e.key.toLowerCase() === 'h' || e.key === ' ') {
        setHighlightHotspots(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, [currentScene]);

  // Game Over por Cautela
  useEffect(() => {
    if (stats.cautela >= 10 && currentSceneId !== gameData.gameOverScene) {
      setCurrentSceneId(gameData.gameOverScene);
    }
  }, [stats.cautela, currentSceneId]);

  // Clicks para coordenadas de debug
  const handleDebugClick = (e) => {
    if (!debugMode) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = (((e.clientX - rect.left) / rect.width) * 100).toFixed(1);
    const y = (((e.clientY - rect.top) / rect.height) * 100).toFixed(1);
    showNotification(`Coords: x=${x}%, y=${y}%`);
  };

  if (!currentScene) return <div className="p-10 text-white font-mono">Cargando motor de juego...</div>;

  // Icono SVG según la acción del Hotspot
  const renderHotspotActionIcon = (hotspot) => {
    if (hotspot.dialogue) return <TalkIcon className="w-3.5 h-3.5" />;
    if (hotspot.buy) return <CartIcon className="w-3.5 h-3.5" />;
    if (hotspot.targetScene) return <DoorIcon className="w-3.5 h-3.5" />;
    if (hotspot.reward) return <SearchIcon className="w-3.5 h-3.5" />;
    return <SearchIcon className="w-3.5 h-3.5" />;
  };

  // Renderizar Hotspot
  const renderHotspot = (hotspot) => {
    const isLocked = !checkCondition(hotspot.condition);
    const isFound = hotspot.reward && foundHotspots.includes(hotspot.id);
    const isBought = hotspot.buy && inventory.includes(hotspot.buy.item);

    if (isFound) return null;

    // Hotspot visible con etiqueta discreta e icono SVG
    if (hotspot.label) {
      return (
        <button
          key={hotspot.id}
          onClick={(e) => {
            e.stopPropagation();
            if (!isLocked && !isBought) handleHotspotClick(hotspot);
            else if (hotspot.lockedMessage) showNotification(hotspot.lockedMessage);
          }}
          disabled={isBought}
          style={{ left: `${hotspot.x}%`, top: `${hotspot.y}%`, transform: 'translate(-50%, -50%)' }}
          className={`absolute z-25 px-3 py-1 rounded border text-xs font-normal transition-all cursor-pointer flex items-center gap-1.5 ${
            isLocked
              ? 'bg-black/40 border-white/10 text-white/40 cursor-not-allowed'
              : isBought
              ? 'bg-black/30 border-white/10 text-white/30 cursor-not-allowed'
              : 'bg-black/60 hover:bg-black/90 border-white/20 hover:border-white/50 text-white cursor-pointer'
          }`}
        >
          {renderHotspotActionIcon(hotspot)}
          <span>{isBought ? 'Comprado' : hotspot.label}</span>
          {isLocked && <LockIcon className="w-3 h-3 text-white/40" />}
        </button>
      );
    }

    // Hotspot discreto de exploración / recompensa
    return (
      <div
        key={hotspot.id}
        onClick={(e) => {
          e.stopPropagation();
          handleHotspotClick(hotspot);
        }}
        style={{
          left: `${hotspot.x}%`,
          top: `${hotspot.y}%`,
          width: `${hotspot.width}%`,
          height: `${hotspot.height}%`,
        }}
        className={`absolute z-10 flex items-center justify-center cursor-pointer transition-all ${
          debugMode
            ? 'border border-yellow-400/80 bg-yellow-400/20 text-yellow-200 text-[10px] font-mono'
            : highlightHotspots
            ? 'border border-white/40 bg-white/10 rounded'
            : 'group'
        }`}
        title={debugMode ? hotspot.id : 'Inspeccionar'}
      >
        {!debugMode && (
          <div className="w-2 h-2 rounded-full bg-white/40 group-hover:bg-white group-hover:scale-150 transition-all shadow" />
        )}
        {debugMode && (hotspot.id || hotspot.label)}
      </div>
    );
  };

  return (
    <div className="relative w-full h-full flex flex-col bg-black text-white font-sans select-none overflow-hidden">

      {/* MODAL DE INSPECCIÓN DE OBJETOS */}
      <ItemDetailsModal
        itemKey={selectedItemKey}
        onClose={() => setSelectedItemKey(null)}
      />

      {/* HUD DE TERROR & RPG — WIDGETS DISCRETOS FLOTANTES EN LAS ESQUINAS */}
      
      {/* 1. Esquina Superior Izquierda: Reloj & Ubicación CRT + Presencia Online */}
      <div className="absolute top-3 left-4 z-30 flex items-center gap-2">
        <div className="flex items-center gap-2.5 bg-zinc-950/90 border border-red-950/80 px-3 py-1.5 rounded-sm backdrop-blur-md shadow-[0_4px_15px_rgba(0,0,0,0.9)]">
          <div className="w-1.5 h-1.5 rounded-full bg-red-600 animate-ping" />
          <div className="flex flex-col">
            <span className="font-mono text-xs font-bold tracking-widest text-red-500 text-glow-red uppercase leading-none">
              03:00 AM
            </span>
            <span className="text-[9px] font-mono tracking-wider text-zinc-500 uppercase mt-0.5">
              ONCE · CABA
            </span>
          </div>
        </div>

        <OnlinePresence currentSceneId={currentSceneId} />
      </div>

      {/* 2. Centro Superior: Selector de Vistas del Hub (Subte / Kiosco / Parada 68) */}
      {currentHub && (
        <div className="absolute top-3 left-1/2 -translate-x-1/2 z-30 flex items-center gap-2 bg-zinc-950/90 border border-zinc-800/90 backdrop-blur-md px-3 py-1 rounded-sm shadow-xl">
          {currentHub.views.map((viewKey, idx) => {
            const sceneObj = gameData.scenes[viewKey];
            const isActive = idx === viewIndex;
            return (
              <button
                key={viewKey}
                onClick={() => {
                  setActiveDialogue(null);
                  goToScene(viewKey);
                }}
                className={`font-mono text-[11px] px-2 py-0.5 rounded-xs transition-all cursor-pointer ${
                  isActive
                    ? 'text-red-400 bg-red-950/40 border border-red-900/60 font-bold'
                    : 'text-zinc-500 hover:text-zinc-300 border border-transparent'
                }`}
              >
                {sceneObj.navTitle}
              </button>
            );
          })}
        </div>
      )}

      {/* 3. Esquina Superior Derecha: Player Profile, HP Bar, Billetera e Inventario */}
      <div className="absolute top-3 right-4 z-30 flex items-center gap-2">
        {/* Player Profile & HP */}
        {player && (
          <div className="bg-zinc-950/90 border border-zinc-800 px-3 py-1 rounded-sm backdrop-blur-md shadow-lg flex items-center gap-2.5">
            <div className="flex flex-col">
              <div className="flex items-center gap-1.5">
                <span className="font-mono text-[10px] text-red-400 font-bold uppercase tracking-wider">
                  @{player.username || 'PLAYER'}
                </span>
                <span className="font-mono text-[9px] bg-red-950/60 border border-red-900/40 text-red-300 px-1 rounded-xs">
                  LVL {player.level || 1}
                </span>
              </div>
              <div className="flex items-center gap-1 mt-0.5">
                <div className="w-16 bg-zinc-800 rounded-full h-1">
                  <div
                    className="bg-emerald-500 h-1 rounded-full transition-all duration-300"
                    style={{
                      width: `${Math.max(0, Math.min(100, (player.hp / (player.maxHp || 80)) * 100))}%`,
                    }}
                  />
                </div>
                <span className="font-mono text-[8px] text-zinc-500">
                  {player.hp}/{player.maxHp || 80}
                </span>
              </div>
            </div>
          </div>
        )}

        {/* Efectivo ARS */}
        <div className="bg-zinc-950/90 border border-zinc-800 px-2.5 py-1.5 rounded-sm backdrop-blur-md shadow-lg flex items-center gap-1.5">
          <CashIcon className="w-3.5 h-3.5 text-emerald-500" />
          <span className="font-mono text-xs font-bold tracking-wider text-emerald-400">
            ${player?.money !== undefined ? player.money : stats.dinero}
          </span>
        </div>

        {/* Botón de INVENTARIO */}
        <button
          onClick={() => setIsInventoryOpen(true)}
          className="bg-zinc-950/90 hover:bg-red-950/50 border border-zinc-800 hover:border-red-800/80 text-zinc-300 hover:text-red-200 text-xs px-3 py-1.5 rounded-sm backdrop-blur-md transition-all cursor-pointer flex items-center gap-1.5 shadow-lg group"
        >
          <InventoryIcon className="w-3.5 h-3.5 text-zinc-400 group-hover:text-red-400" />
          <span className="font-mono text-[11px] tracking-widest font-semibold uppercase">
            INVENTARIO [{player?.inventory?.length !== undefined ? player.inventory.length : inventory.length}]
          </span>
        </button>
      </div>

      {/* DRAWER DE INVENTARIO LATERAL DERECHO */}
      {isInventoryOpen && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-black/60 backdrop-blur-xs animate-fade-in"
          onClick={() => setIsInventoryOpen(false)}
        >
          <div
            className="w-80 h-full bg-zinc-950/95 border-l border-white/10 shadow-2xl p-5 flex flex-col justify-between"
            onClick={(e) => e.stopPropagation()}
          >
            <div>
              {/* Header del Drawer */}
              <div className="flex justify-between items-center border-b border-white/10 pb-3 mb-4">
                <div className="flex items-center gap-2">
                  <InventoryIcon className="w-4 h-4 text-white" />
                  <h3 className="font-title text-white font-bold text-sm tracking-wider uppercase">
                    INVENTARIO
                  </h3>
                </div>
                <button
                  onClick={() => setIsInventoryOpen(false)}
                  className="text-white/40 hover:text-white text-xs font-mono p-1 rounded hover:bg-white/10 cursor-pointer flex items-center gap-1"
                >
                  <CloseIcon className="w-4 h-4" />
                  <span>Cerrar</span>
                </button>
              </div>

              {/* Lista de Objetos en el Inventario */}
              {inventory.length === 0 ? (
                <div className="text-white/40 text-xs italic py-8 text-center border border-dashed border-white/10 rounded">
                  El inventario está vacío.
                </div>
              ) : (
                <div className="flex flex-col gap-2">
                  {inventory.map((item, idx) => {
                    const ItemIconComp = getItemIconComponent(item);
                    return (
                      <button
                        key={idx}
                        onClick={() => setSelectedItemKey(item)}
                        className="w-full text-left bg-black/50 hover:bg-white/10 border border-white/15 rounded p-3 text-xs text-white transition-all flex items-center gap-3 cursor-pointer group"
                      >
                        <div className="w-7 h-7 rounded bg-black border border-white/10 flex items-center justify-center shrink-0">
                          <ItemIconComp className="w-4 h-4 text-white/90" />
                        </div>
                        <div className="flex-1">
                          <div className="font-semibold text-white group-hover:text-amber-200">
                            {item}
                          </div>
                          <div className="text-[10px] text-white/50">Clic para inspeccionar</div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Footer del Drawer */}
            <div className="border-t border-white/10 pt-3 text-[10px] text-white/40 font-mono text-center">
              {inventory.length} objeto(s) en tu inventario
            </div>
          </div>
        </div>
      )}

      {/* NOTIFICACIÓN DIEGÉTICA DISCRETA */}
      {notification && (
        <div className="absolute top-10 left-1/2 -translate-x-1/2 z-50 bg-black/70 border border-white/20 text-white px-4 py-1.5 rounded text-xs animate-fade-in shadow-lg">
          {notification}
        </div>
      )}

      {/* ÁREA VISUAL PRINCIPAL (ESCENA + HOTSPOTS + NAVEGACIÓN) */}
      <main
        className={`relative w-full flex-1 min-h-0 bg-black overflow-hidden ${
          debugMode ? 'cursor-crosshair' : ''
        }`}
        onClick={handleDebugClick}
      >
        <div className="absolute inset-0">
          {/* Fondo de Escena */}
          <SceneMedia media={currentScene?.media} title={currentScene?.title} />

          {/* Viñeta sutil */}
          <div className="absolute inset-0 game-vignette" />

          {/* Canvas de Niebla Orgánica Lenta (Detrás de la UI en z-5) */}
          <SimplexFogCanvas />

          {/* PANEL LATERAL DE ENEMIGOS EN 2 COLUMNAS (Estilo Dark Swords / MMORPG) */}
          <EnemiesGridPanel
            enemies={currentSceneEnemies}
            targetEnemyId={targetEnemyId}
            enemiesHp={enemiesHp}
            floatingDamage={floatingDamage}
            onSelectEnemy={toggleTarget}
          />

          {/* MINIMAPA DINÁMICO AUTO-CONSTRUIBLE */}
          <Minimap currentSceneId={currentSceneId} onNavigate={handleNavigateRequest} />

          {/* Renderizado de Hotspots */}
          {currentScene.hotspots && currentScene.hotspots.map((hotspot) => renderHotspot(hotspot))}

          {/* NAVEGACIÓN DIRECCIONAL EN PANTALLA (ARRIBA, ABAJO, IZQUIERDA, DERECHA) */}
          {currentScene.exits && (
            <>
              {/* Arriba */}
              {currentScene.exits.up && (
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    navigateDirection('up');
                  }}
                  className="absolute top-2 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center gap-0.5 px-4 py-1.5 rounded-sm bg-zinc-950/80 hover:bg-zinc-900 border border-zinc-800 hover:border-red-800 text-zinc-400 hover:text-white transition-all cursor-pointer backdrop-blur-md shadow-lg group"
                >
                  <span className="text-xs group-hover:-translate-y-0.5 transition-transform">▲</span>
                  <span className="font-mono text-[10px] uppercase tracking-wider font-bold">
                    {gameData.scenes[currentScene.exits.up]?.nodeType === 'landmark'
                      ? gameData.scenes[currentScene.exits.up]?.navTitle
                      : 'Arriba'}
                  </span>
                </button>
              )}

              {/* Abajo */}
              {currentScene.exits.down && (
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    navigateDirection('down');
                  }}
                  className="absolute bottom-2 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center gap-0.5 px-4 py-1.5 rounded-sm bg-zinc-950/80 hover:bg-zinc-900 border border-zinc-800 hover:border-red-800 text-zinc-400 hover:text-white transition-all cursor-pointer backdrop-blur-md shadow-lg group"
                >
                  <span className="font-mono text-[10px] uppercase tracking-wider font-bold">
                    {gameData.scenes[currentScene.exits.down]?.nodeType === 'landmark'
                      ? gameData.scenes[currentScene.exits.down]?.navTitle
                      : 'Abajo'}
                  </span>
                  <span className="text-xs group-hover:translate-y-0.5 transition-transform">▼</span>
                </button>
              )}

              {/* Izquierda */}
              {currentScene.exits.left && (
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    navigateDirection('left');
                  }}
                  className="absolute left-2 top-1/2 -translate-y-1/2 z-20 flex items-center gap-1.5 px-3 py-2 rounded-sm bg-zinc-950/80 hover:bg-zinc-900 border border-zinc-800 hover:border-red-800 text-zinc-400 hover:text-white transition-all cursor-pointer backdrop-blur-md shadow-lg group"
                >
                  <span className="text-xs group-hover:-translate-x-0.5 transition-transform">◀</span>
                  <span className="font-mono text-[10px] uppercase tracking-wider font-bold">
                    {gameData.scenes[currentScene.exits.left]?.nodeType === 'landmark'
                      ? gameData.scenes[currentScene.exits.left]?.navTitle
                      : 'Izquierda'}
                  </span>
                </button>
              )}

              {/* Derecha */}
              {currentScene.exits.right && (
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    navigateDirection('right');
                  }}
                  className="absolute right-2 top-1/2 -translate-y-1/2 z-20 flex items-center gap-1.5 px-3 py-2 rounded-sm bg-zinc-950/80 hover:bg-zinc-900 border border-zinc-800 hover:border-red-800 text-zinc-400 hover:text-white transition-all cursor-pointer backdrop-blur-md shadow-lg group"
                >
                  <span className="font-mono text-[10px] uppercase tracking-wider font-bold">
                    {gameData.scenes[currentScene.exits.right]?.nodeType === 'landmark'
                      ? gameData.scenes[currentScene.exits.right]?.navTitle
                      : 'Derecha'}
                  </span>
                  <span className="text-xs group-hover:translate-x-0.5 transition-transform">▶</span>
                </button>
              )}
            </>
          )}

          {/* BOTÓN CENTRAL: ENTRAR AL SUBTE (DESDE SUPERFICIE A NIVEL -1) */}
          {currentSceneId === 'entrada_subte_uno' && (
            <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-20">
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  setDangerWarning({
                    isBlocked: false,
                    targetScene: 'subte_nivel_menos_uno_entrada',
                    fallbackScene: 'entrada_subte_uno',
                    title: '⚠️ DESCENSO AL SUBTERRÁNEO',
                    text: 'Estás a punto de descender al Subte Línea A. Los enemigos en el Nivel -1 tienen una dificultad muy alta.',
                    confirmText: 'Bajar al Subte (-1) ⬇',
                    cancelText: '◀ Quedarse en Superficie',
                  });
                }}
                className="pointer-events-auto group relative flex items-center gap-2.5 px-6 py-3 rounded-sm bg-zinc-950/95 hover:bg-purple-950 border-2 border-purple-500 hover:border-purple-400 text-purple-200 hover:text-white font-mono text-xs uppercase tracking-widest font-extrabold shadow-[0_0_30px_rgba(168,85,247,0.5)] hover:shadow-[0_0_45px_rgba(168,85,247,0.85)] transition-all cursor-pointer animate-pulse"
              >
                <span className="text-sm group-hover:translate-y-0.5 transition-transform">⬇</span>
                <span>Entrar al Subte</span>
              </button>
            </div>
          )}

          {/* BOTÓN CENTRAL: SUBIR A LA SUPERFICIE (DESDE NIVEL -1 A NIVEL 0) */}
          {currentSceneId === 'subte_nivel_menos_uno_entrada' && (
            <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-20">
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  goToScene('entrada_subte_uno');
                }}
                className="pointer-events-auto group relative flex items-center gap-2.5 px-6 py-3 rounded-sm bg-zinc-950/95 hover:bg-emerald-950 border-2 border-emerald-500 hover:border-emerald-400 text-emerald-200 hover:text-white font-mono text-xs uppercase tracking-widest font-extrabold shadow-[0_0_30px_rgba(16,185,129,0.5)] hover:shadow-[0_0_45px_rgba(16,185,129,0.85)] transition-all cursor-pointer"
              >
                <span className="text-sm group-hover:-translate-y-0.5 transition-transform">⬆</span>
                <span>Subir a la Superficie (Nivel 0)</span>
              </button>
            </div>
          )}

          {/* BOTÓN CENTRAL: BAJAR AL ANDÉN LÍNEA A (DESDE NIVEL -1 A NIVEL -2) */}
          {currentSceneId === 'subte_linea_a' && (
            <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-20">
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  setDangerWarning({
                    isBlocked: false,
                    targetScene: 'linea_a_nivel_menos_dos_entrada',
                    fallbackScene: 'subte_linea_a',
                    title: '⚠️ DESCENSO A VÍAS Y ANDENES',
                    text: 'Estás a punto de descender al nivel profundo de andenes y vías de la Línea A (-2). El peligro es extremo.',
                    confirmText: 'Bajar al Andén (-2) ⬇',
                    cancelText: '◀ Quedarse en Vestíbulo',
                  });
                }}
                className="pointer-events-auto group relative flex items-center gap-2.5 px-6 py-3 rounded-sm bg-zinc-950/95 hover:bg-sky-950 border-2 border-sky-500 hover:border-sky-400 text-sky-200 hover:text-white font-mono text-xs uppercase tracking-widest font-extrabold shadow-[0_0_30px_rgba(56,189,248,0.5)] hover:shadow-[0_0_45px_rgba(56,189,248,0.85)] transition-all cursor-pointer animate-pulse"
              >
                <span className="text-sm group-hover:translate-y-0.5 transition-transform">⬇</span>
                <span>Bajar al Andén (Línea A)</span>
              </button>
            </div>
          )}

          {/* BOTÓN CENTRAL: SUBIR AL VESTÍBULO LÍNEA A (DESDE NIVEL -2 A NIVEL -1) */}
          {currentSceneId === 'linea_a_nivel_menos_dos_entrada' && (
            <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-20">
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  goToScene('subte_linea_a');
                }}
                className="pointer-events-auto group relative flex items-center gap-2.5 px-6 py-3 rounded-sm bg-zinc-950/95 hover:bg-purple-950 border-2 border-purple-500 hover:border-purple-400 text-purple-200 hover:text-white font-mono text-xs uppercase tracking-widest font-extrabold shadow-[0_0_30px_rgba(168,85,247,0.5)] hover:shadow-[0_0_45px_rgba(168,85,247,0.85)] transition-all cursor-pointer"
              >
                <span className="text-sm group-hover:-translate-y-0.5 transition-transform">⬆</span>
                <span>Subir al Vestíbulo (Nivel -1)</span>
              </button>
            </div>
          )}

          {/* =========================================================================
              NARRATIVA DE ESCENA INMERSIVA (Oculto temporalmente para reubicar después)
              ========================================================================= */}
          {/* 
          {isImmersive && !activeDialogue && (
            <div className="absolute bottom-0 left-0 z-10 max-w-sm bg-black/40 backdrop-blur-xs py-5 px-4.5 text-white/95 leading-relaxed rounded-tr-xl pointer-events-none select-none">
              <h2 className="font-title text-white font-bold text-base tracking-wide mb-2">
                {currentScene.title}
              </h2>
              <p className="text-white/90 text-sm font-normal leading-relaxed">{currentScene.text}</p>
            </div>
          )}
          */}

          {/* VENTANA DE DIÁLOGO DISCRETA (ABAJO) */}
          {activeDialogue && (
            <div
              onClick={() => setActiveDialogue(null)}
              className="absolute bottom-0 left-0 right-0 z-40 bg-black/75 backdrop-blur-xs border-t border-white/10 p-4 shadow-2xl cursor-pointer"
            >
              <div className="max-w-3xl mx-auto flex flex-col gap-1.5">
                <div className="flex justify-between items-center text-[11px] text-white/60 font-mono">
                  <span className="font-title font-bold text-white text-xs tracking-wider uppercase">
                    {activeDialogue.speaker}
                  </span>
                  <span className="text-[10px] text-white/40 flex items-center gap-1">
                    <CloseIcon className="w-3 h-3" />
                    <span>clic para cerrar</span>
                  </span>
                </div>
                <p className="text-white text-sm leading-relaxed font-normal">
                  {activeDialogue.text}
                </p>
              </div>
            </div>
          )}

          {/* INDICADOR DE MODO DEBUG */}
          {debugMode && (
            <div className="absolute bottom-2 right-2 z-30 bg-yellow-400 text-black text-[10px] font-mono px-2 py-1 rounded font-bold shadow">
              DEBUG MODE (D)
            </div>
          )}
        </div>
      </main>

      {/* PANEL INFERIOR PARA ESCENAS TRADICIONALES (NO INMERSIVAS) */}
      {!isImmersive && (
        <footer className="p-5 bg-black border-t border-white/10 max-h-[40vh] overflow-y-auto z-30">
          <h2 className="text-white text-sm font-semibold mb-2 uppercase tracking-wider">
            {currentScene.title}
          </h2>
          <p className="text-sm leading-relaxed mb-4 text-white/80 font-normal">
            {currentScene.text}
          </p>

          <div className="grid grid-cols-1 gap-2 max-w-xl">
            {currentScene.options.map((option, idx) => {
              const isLocked = !checkCondition(option.condition);

              return (
                <button
                  key={idx}
                  disabled={isLocked}
                  onClick={() => handleOptionClick(option)}
                  className={`w-full text-left px-3 py-2 rounded border text-xs font-normal transition-all cursor-pointer flex justify-between items-center gap-3 ${
                    isLocked
                      ? 'border-white/5 bg-white/5 text-white/30 cursor-not-allowed'
                      : 'border-white/15 bg-black hover:bg-white/10 text-white cursor-pointer'
                  }`}
                >
                  <span>{option.text}</span>
                  {isLocked && option.lockedMessage && (
                    <span className="text-[11px] text-red-400 font-mono flex items-center gap-1">
                      <LockIcon className="w-3 h-3" />
                      <span>{option.lockedMessage}</span>
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </footer>
      )}

      {/* MODAL DE ADVERTENCIA / ZONA BLOQUEADA (Sin oscurecer ni blurear el fondo) */}
      {dangerWarning && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 select-none pointer-events-none">
          <div className="bg-zinc-950/98 border-2 border-red-700 max-w-md w-full p-6 rounded-sm shadow-[0_10px_50px_rgba(0,0,0,0.95)] text-center space-y-4 pointer-events-auto">
            <div className="inline-flex items-center justify-center w-14 h-14 rounded-full bg-red-950/80 border border-red-600 text-red-400 text-3xl mb-1 animate-pulse">
              {dangerWarning.isBlocked ? '⛔' : '⚠️'}
            </div>
            
            <h2 className="font-mono text-base font-bold text-red-500 uppercase tracking-widest">
              {dangerWarning.title}
            </h2>

            <p className="font-mono text-sm text-zinc-300 leading-relaxed border-y border-zinc-800/80 py-3 px-2">
              {dangerWarning.text}
            </p>

            {dangerWarning.isBlocked ? (
              /* Caso Zona Bloqueada */
              <div className="pt-2">
                <button
                  onClick={() => setDangerWarning(null)}
                  className="w-full bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 hover:border-zinc-500 text-white font-mono text-xs uppercase py-3 rounded-sm font-bold tracking-wider cursor-pointer transition-all shadow-md"
                >
                  Entendido
                </button>
              </div>
            ) : (
              /* Caso Zona Peligrosa */
              <div className="flex flex-col sm:flex-row gap-3 pt-2">
                <button
                  onClick={() => {
                    const fallback = dangerWarning.fallbackScene;
                    setDangerWarning(null);
                    if (fallback) goToScene(fallback);
                  }}
                  className="flex-1 bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 hover:border-zinc-500 text-zinc-200 font-mono text-xs uppercase py-3 rounded-sm font-bold tracking-wider cursor-pointer transition-all shadow-md"
                >
                  {dangerWarning.cancelText || '◀ Volver a Parada 2'}
                </button>

                <button
                  onClick={() => {
                    const target = dangerWarning.targetScene;
                    setDangerWarning(null);
                    if (target) goToScene(target);
                  }}
                  className="flex-1 bg-red-900 hover:bg-red-800 border border-red-700 text-white font-mono text-xs uppercase py-3 rounded-sm font-bold tracking-wider cursor-pointer transition-all shadow-lg hover:shadow-red-900/50"
                >
                  {dangerWarning.confirmText || 'Continuar de todos modos ▶'}
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* CHAT EN TIEMPO REAL ONCE */}
      <OnlineChat currentSceneId={currentSceneId} />
    </div>
  );
}

// Icono helper para los ítems de inventario
function getItemIconComponent(item) {
  switch (item) {
    case 'CIGARRILLOS':
    case 'JOCKEY_CLUB':
      return CigaretteIcon;
    case 'SUBE':
      return CardIcon;
    case 'CAPITAN_DEL_ESPACIO':
      return FoodIcon;
    default:
      return InventoryIcon;
  }
}
