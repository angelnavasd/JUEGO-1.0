import React, { useState, memo, useMemo } from 'react';
import gameData from '../data/gameData.json';

const allScenes = Object.values(gameData.scenes).filter((s) => s.coords);

const VIEW_SIZE = 240;   // 240px x 240px de visor cuadrado
const STEP = 18;         // 18px por celda de cuadrícula
const MACRO_SIZE = 24;   // 24px para Landmarks destacados
const MICRO_SIZE = 16;   // 16px para celdas/baldosas de tránsito
const BARRIER_SIZE = 16; // 16px para bloques de muros/rejas

const ZOOM_LEVELS = [0.6, 0.8, 1.0, 1.25, 1.5, 2.0];

// Función para obtener el color y estilo táctico según la zona y tipo de nodo
function getZoneStyles(sceneId, isCurrent, nodeType) {
  if (isCurrent) {
    return 'bg-emerald-600 border-emerald-300 shadow-[0_0_14px_rgba(52,211,153,0.9)] z-30 text-white font-extrabold scale-105';
  }

  // 1. Bloques de Barreras Físicas / Muros / Rejas
  if (nodeType === 'barrier' || sceneId.startsWith('muro_')) {
    return 'bg-[#0a0a0d] border border-[#1e1e24] text-zinc-700/80 cursor-default opacity-80 select-none z-0';
  }

  const sceneObj = gameData.scenes[sceneId];
  const isStep = nodeType === 'step';

  // 2. Andenes y Vías Línea A (Nivel -2)
  if (
    sceneObj?.floor === -2 ||
    sceneId.includes('linea_a_') ||
    sceneId.includes('anden_linea_a')
  ) {
    return isStep
      ? 'bg-[#081e2b] border-[#0e3a53] text-[#7dd3fc] hover:bg-[#0c2b3d] z-10'
      : 'bg-[#0c2e42] border-[#38bdf8] text-[#bae6fd] hover:border-[#7dd3fc] shadow-[0_0_8px_rgba(56,189,248,0.3)] z-20';
  }

  // 3. Vestíbulo Subte / Túneles (Nivel -1 Púrpura)
  if (
    sceneObj?.floor === -1 ||
    sceneId.includes('subte_') ||
    sceneId.includes('tunel_') ||
    sceneId.includes('molinete')
  ) {
    return isStep
      ? 'bg-[#180a22] border-[#2e1442] text-[#d8b4fe] hover:bg-[#220d30] z-10'
      : 'bg-[#260e33] border-[#a855f7] text-[#f3e8ff] hover:border-[#c084fc] shadow-[0_0_8px_rgba(168,85,247,0.3)] z-20';
  }

  // 4. Estación de Trenes y Alrededores (Cyan Táctico)
  if (
    sceneId.includes('estacion') ||
    sceneId.includes('alrededores') ||
    (sceneObj?.coords?.x >= 4 && sceneObj?.coords?.y <= 0 && sceneObj?.floor === 0)
  ) {
    return isStep
      ? 'bg-[#041a22] border-[#083344] text-[#67e8f9] hover:bg-[#062430] z-10'
      : 'bg-[#083344] border-[#06b6d4] text-[#cffafe] hover:border-[#22d3ee] shadow-[0_0_8px_rgba(6,182,212,0.3)] z-20';
  }

  // 5. Dársenas Centrales (Amarillo Cálido)
  if (
    sceneId.includes('parada_tres') ||
    sceneId.includes('parada_cuatro') ||
    sceneId.includes('parada_cinco') ||
    (sceneObj?.coords?.x >= 2 && sceneObj?.coords?.y >= 1 && sceneObj?.coords?.y <= 8 && sceneObj?.floor === 0)
  ) {
    return isStep
      ? 'bg-[#1a1705] border-[#362e08] text-[#fde047] hover:bg-[#242008] z-10'
      : 'bg-[#2e260a] border-[#eab308] text-[#fef08a] hover:border-[#fde047] shadow-[0_0_8px_rgba(234,179,8,0.3)] z-20';
  }

  // 6. Plaza Once & Paseos (Naranja / Cobre Suave)
  if (
    ((sceneId.includes('plaza_') || sceneId.includes('paseo_')) &&
      !sceneId.includes('plaza_miserere_lateral')) ||
    (sceneObj?.coords?.y >= 21 && sceneObj?.coords?.x <= 4 && sceneObj?.floor === 0)
  ) {
    return isStep
      ? 'bg-[#1e0e05] border-[#3d1d0a] text-[#fdba74] hover:bg-[#2b1307] z-10'
      : 'bg-[#3b1708] border-[#ea580c] text-[#ffedd5] hover:border-[#fb923c] shadow-[0_0_8px_rgba(234,88,12,0.3)] z-20';
  }

  // 7. Vía Pública / Calles y Avenidas (Gris Azulado Suave)
  return isStep
    ? 'bg-[#09111c] border-[#132238] text-[#93c5fd] hover:bg-[#0f1d30] z-10'
    : 'bg-[#0f233d] border-[#2563eb] text-[#dbeafe] hover:border-[#60a5fa] shadow-[0_0_8px_rgba(37,99,235,0.3)] z-20';
}

function MinimapComponent({ currentSceneId, onNavigate }) {
  const [zoomIdx, setZoomIdx] = useState(2); // 1.0x por defecto
  const [isCollapsed, setIsCollapsed] = useState(false);

  const zoom = ZOOM_LEVELS[zoomIdx];
  const currentScene = gameData.scenes[currentSceneId];
  const currentFloor = currentScene?.floor ?? 0;
  const playerPos = currentScene?.coords || { x: 0, y: 0 };

  // Filtrar ÚNICAMENTE las escenas del piso actual (0, -1 o -2)
  const floorScenes = useMemo(() => {
    return allScenes.filter((s) => (s.floor ?? 0) === currentFloor);
  }, [currentFloor]);

  // Líneas de conexión solo para pisos subterráneos donde hay pasillos aislados
  const connections = useMemo(() => {
    if (currentFloor === 0) return []; // En superficie la grilla continua se lee por celdas sin líneas que generen efecto moiré

    const lines = [];
    const processedPairs = new Set();
    const floorSceneMap = new Map(floorScenes.map((s) => [s.id, s]));

    floorScenes.forEach((scene) => {
      if (!scene.exits || !scene.coords) return;
      Object.entries(scene.exits).forEach(([dir, targetId]) => {
        const targetScene = floorSceneMap.get(targetId);
        if (targetScene && targetScene.coords) {
          const pairKey = [scene.id, targetId].sort().join('__');
          if (!processedPairs.has(pairKey)) {
            processedPairs.add(pairKey);
            lines.push({
              key: pairKey,
              x1: scene.coords.x * STEP + STEP / 2,
              y1: -scene.coords.y * STEP + STEP / 2,
              x2: targetScene.coords.x * STEP + STEP / 2,
              y2: -targetScene.coords.y * STEP + STEP / 2,
            });
          }
        }
      });
    });

    return lines;
  }, [floorScenes, currentFloor]);

  const handleZoomIn = (e) => {
    e.stopPropagation();
    setZoomIdx((prev) => Math.min(prev + 1, ZOOM_LEVELS.length - 1));
  };

  const handleZoomOut = (e) => {
    e.stopPropagation();
    setZoomIdx((prev) => Math.max(prev - 1, 0));
  };

  const handleWheel = (e) => {
    if (e.deltaY < 0) {
      setZoomIdx((prev) => Math.min(prev + 1, ZOOM_LEVELS.length - 1));
    } else if (e.deltaY > 0) {
      setZoomIdx((prev) => Math.max(prev - 1, 0));
    }
  };

  // Posición centrada en la celda activa considerando el factor de escala
  const centerX = Math.round(VIEW_SIZE / 2 - (playerPos.x * STEP + STEP / 2));
  const centerY = Math.round(VIEW_SIZE / 2 - (-playerPos.y * STEP + STEP / 2));

  return (
    <div
      className="absolute top-14 right-4 z-30 w-64 bg-zinc-950/95 border border-zinc-800 rounded-md p-2.5 backdrop-blur-md shadow-2xl select-none pointer-events-auto transition-all"
      onWheel={handleWheel}
    >
      {/* Header del Radar con Piso y Controles de Zoom */}
      <div className="flex items-center justify-between border-b border-zinc-800/80 pb-1.5 mb-2">
        <div className="flex items-center gap-1.5">
          <span
            className={`w-1.5 h-1.5 rounded-full ${
              currentFloor === -2
                ? 'bg-sky-400 animate-pulse'
                : currentFloor === -1
                ? 'bg-purple-500 animate-pulse'
                : 'bg-emerald-500'
            }`}
          />
          <span
            className={`font-mono text-[9px] font-bold tracking-wider uppercase ${
              currentFloor === -2
                ? 'text-sky-400'
                : currentFloor === -1
                ? 'text-purple-400'
                : 'text-emerald-400'
            }`}
          >
            {currentFloor === -2
              ? 'RADAR · NIVEL -2 (ANDÉN A)'
              : currentFloor === -1
              ? 'RADAR · NIVEL -1 (SUBTE)'
              : 'RADAR · SUPERFICIE ONCE'}
          </span>
        </div>

        {/* Controles de Zoom y Colapso */}
        <div className="flex items-center gap-1">
          <button
            onClick={handleZoomOut}
            disabled={zoomIdx === 0}
            className="w-5 h-5 flex items-center justify-center bg-zinc-900 hover:bg-zinc-800 disabled:opacity-30 border border-zinc-700 text-zinc-300 rounded-xs font-mono text-xs cursor-pointer"
            title="Zoom Out (−)"
          >
            −
          </button>
          <span className="font-mono text-[9px] text-zinc-400 w-7 text-center font-bold">
            {zoom}x
          </span>
          <button
            onClick={handleZoomIn}
            disabled={zoomIdx === ZOOM_LEVELS.length - 1}
            className="w-5 h-5 flex items-center justify-center bg-zinc-900 hover:bg-zinc-800 disabled:opacity-30 border border-zinc-700 text-zinc-300 rounded-xs font-mono text-xs cursor-pointer"
            title="Zoom In (+)"
          >
            +
          </button>
          <button
            onClick={() => setIsCollapsed((prev) => !prev)}
            className="ml-1 w-5 h-5 flex items-center justify-center bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-zinc-400 rounded-xs font-mono text-[10px] cursor-pointer"
            title={isCollapsed ? 'Expandir' : 'Minimizar'}
          >
            {isCollapsed ? '▼' : '▲'}
          </button>
        </div>
      </div>

      {/* Visor Cuadrado Grande con Zoom */}
      {!isCollapsed && (
        <>
          <div className="relative w-full h-60 bg-[#050508] rounded-xs border border-zinc-800/90 overflow-hidden shadow-inner">
            {/* Retícula suave táctica */}
            <div className="absolute inset-0 bg-[radial-gradient(#1e293b_1px,transparent_1px)] [background-size:18px_18px] opacity-20 pointer-events-none" />

            {/* Mira central táctica */}
            <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-20">
              <div
                className={`w-8 h-8 border rounded-full ${
                  currentFloor === -2
                    ? 'border-sky-400/30'
                    : currentFloor === -1
                    ? 'border-purple-500/30'
                    : 'border-emerald-500/25'
                }`}
              />
              <div
                className={`absolute w-full h-[1px] ${
                  currentFloor === -2
                    ? 'bg-sky-400/20'
                    : currentFloor === -1
                    ? 'bg-purple-500/20'
                    : 'bg-emerald-500/15'
                }`}
              />
              <div
                className={`absolute h-full w-[1px] ${
                  currentFloor === -2
                    ? 'bg-sky-400/20'
                    : currentFloor === -1
                    ? 'bg-purple-500/20'
                    : 'bg-emerald-500/15'
                }`}
              />
            </div>

            {/* Contenedor del Mundo escalado por Zoom */}
            <div
              className="absolute w-full h-full"
              style={{
                transformOrigin: 'center center',
                transform: `scale(${zoom})`,
                transition: 'transform 150ms ease-out',
              }}
            >
              <div
                className="absolute"
                style={{
                  transform: `translate3d(${centerX}px, ${centerY}px, 0)`,
                }}
              >
                {/* CAPA SVG: LÍNEAS DE CONEXIÓN SUBTERRÁNEAS */}
                {connections.length > 0 && (
                  <svg className="absolute inset-0 pointer-events-none overflow-visible z-0">
                    {connections.map((conn) => (
                      <line
                        key={conn.key}
                        x1={conn.x1}
                        y1={conn.y1}
                        x2={conn.x2}
                        y2={conn.y2}
                        stroke="#334155"
                        strokeWidth="1.5"
                        strokeLinecap="round"
                      />
                    ))}
                  </svg>
                )}

                {/* NODOS DE CADA ESCENA (LANDMARKS, CELDAS Y BARRERAS/MUROS) */}
                {floorScenes.map((scene) => {
                  const isCurrent = scene.id === currentSceneId;
                  const isBarrier = scene.nodeType === 'barrier' || scene.id.startsWith('muro_');
                  const isStep = scene.nodeType === 'step';
                  const isLandmark = scene.nodeType === 'landmark' && !isBarrier;

                  let size = MICRO_SIZE;
                  if (isLandmark) size = MACRO_SIZE;
                  if (isBarrier) size = BARRIER_SIZE;

                  const left = scene.coords.x * STEP + (STEP - size) / 2;
                  const top = -scene.coords.y * STEP + (STEP - size) / 2;
                  const zoneStyle = getZoneStyles(scene.id, isCurrent, scene.nodeType);

                  return (
                    <div
                      key={scene.id}
                      onClick={() => !isBarrier && onNavigate && onNavigate(scene.id)}
                      title={`${scene.title} (${scene.coords.x}, ${scene.coords.y})`}
                      className={`absolute rounded-[2px] flex flex-col items-center justify-center select-none transition-all ${
                        isBarrier
                          ? 'border border-[#1a1a22]'
                          : isLandmark
                          ? 'border-2 p-0.5 shadow-md cursor-pointer'
                          : 'border border-black/30 cursor-pointer'
                      } ${zoneStyle}`}
                      style={{
                        left: `${left}px`,
                        top: `${top}px`,
                        width: `${size}px`,
                        height: `${size}px`,
                        boxSizing: 'border-box',
                      }}
                    >
                      {/* Indicador de posición activa del jugador */}
                      {isCurrent && (
                        <span className="w-2 h-2 rounded-full bg-white shadow-[0_0_6px_#fff] absolute -top-1 -right-1" />
                      )}

                      {/* Icono de Muro / Reja */}
                      {isBarrier ? (
                        <span className="font-mono text-[7px] text-zinc-600 font-bold select-none">
                          ✕
                        </span>
                      ) : isLandmark ? (
                        <span className="font-mono text-[8px] font-black text-center leading-none truncate w-full tracking-tighter">
                          {scene.navTitle ? scene.navTitle.slice(0, 4).toUpperCase() : scene.id.slice(0, 4)}
                        </span>
                      ) : (
                        <span className="w-1 h-1 rounded-full bg-current opacity-40" />
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Footer del Radar con Leyenda de Zonas */}
          <div className="mt-2 flex items-center justify-between text-[9px] font-mono border-t border-zinc-800/80 pt-1.5">
            {currentFloor === -2 ? (
              <span className="text-[8px] text-sky-400 font-mono flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-sky-400" /> Andenes & Vías Línea A
              </span>
            ) : currentFloor === -1 ? (
              <div className="flex flex-wrap items-center gap-2">
                <span className="flex items-center gap-1 text-[7.5px] text-sky-400">
                  <span className="w-1.5 h-1.5 rounded-full bg-sky-400" /> Línea A
                </span>
                <span className="flex items-center gap-1 text-[7.5px] text-yellow-300">
                  <span className="w-1.5 h-1.5 rounded-full bg-yellow-400" /> Línea H
                </span>
                <span className="flex items-center gap-1 text-[7.5px] text-zinc-400">
                  <span className="w-1.5 h-1.5 rounded-full bg-zinc-400" /> Sarmiento
                </span>
                <span className="flex items-center gap-1 text-[7.5px] text-purple-400">
                  <span className="w-1.5 h-1.5 rounded-full bg-purple-500" /> Túneles
                </span>
              </div>
            ) : (
              <div className="flex flex-wrap items-center gap-2">
                <span className="flex items-center gap-1 text-[7.5px] text-blue-400">
                  <span className="w-1.5 h-1.5 rounded-full bg-blue-500" /> Calles
                </span>
                <span className="flex items-center gap-1 text-[7.5px] text-cyan-300">
                  <span className="w-1.5 h-1.5 rounded-full bg-cyan-400" /> Estación
                </span>
                <span className="flex items-center gap-1 text-[7.5px] text-yellow-300">
                  <span className="w-1.5 h-1.5 rounded-full bg-yellow-400" /> Dársenas
                </span>
                <span className="flex items-center gap-1 text-[7.5px] text-orange-400">
                  <span className="w-1.5 h-1.5 rounded-full bg-orange-500" /> Plaza
                </span>
                <span className="flex items-center gap-1 text-[7.5px] text-zinc-500">
                  <span className="font-bold">✕</span> Muro/Reja
                </span>
              </div>
            )}
            <span className="text-[8px] font-mono text-zinc-500">
              ({playerPos.x},{playerPos.y})
            </span>
          </div>
        </>
      )}
    </div>
  );
}

export default memo(MinimapComponent);
