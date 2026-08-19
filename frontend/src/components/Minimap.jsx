import React, { useState, memo, useMemo } from 'react';
import gameData from '../data/gameData.json';

const allScenes = Object.values(gameData.scenes).filter((s) => s.coords);

const VIEW_SIZE = 240;   // 240px x 240px de visor cuadrado
const STEP = 20;         // 20px por paso en la cuadrícula
const MACRO_SIZE = 26;   // 26px para Macro-Nodos (Landmarks)
const MICRO_SIZE = 12;   // 12px para Micro-Nodos (Steps)
const BARRIER_SIZE = 14; // 14px para bloques de muros/rejas

const ZOOM_LEVELS = [0.5, 0.75, 1.0, 1.25, 1.5, 2.0];

// Función para obtener el color según la zona y tipo de nodo
function getZoneStyles(sceneId, isCurrent, nodeType) {
  if (isCurrent) {
    return 'bg-emerald-950 border-emerald-400 shadow-[0_0_18px_rgba(52,211,153,0.95)] z-30 text-white font-extrabold scale-110';
  }

  // 1. Bloques de Barreras Físicas / Muros / Rejas
  if (nodeType === 'barrier' || sceneId.startsWith('muro_')) {
    return 'bg-[#0d0d12] border border-[#1f1f28] text-zinc-600/80 cursor-default select-none z-0';
  }

  // 2. Kiosko 24hs (Shop / Tienda - Verde Esmeralda Mercader Único)
  if (sceneId === 'kiosko') {
    return 'bg-[#064e3b] border-[#10b981] text-[#a7f3d0] hover:border-[#34d399] shadow-[0_0_14px_rgba(16,185,129,0.7)] font-black z-25';
  }

  const sceneObj = gameData.scenes[sceneId];
  const isStep = nodeType === 'step';

  // 2. Línea H (Amarillo en Nivel -1)
  if (sceneId.includes('linea_h')) {
    return isStep
      ? 'bg-[#201d08] border-[#eab308]/60 hover:border-[#eab308] z-10'
      : 'bg-[#2e260a] border-[#eab308] text-[#fef08a] hover:border-[#fde047] hover:bg-[#3d330e] z-20';
  }

  // 3. Tren Sarmiento (Gris en Nivel -1)
  if (sceneId.includes('sarmiento')) {
    return isStep
      ? 'bg-[#18181b] border-[#a1a1aa]/60 hover:border-[#a1a1aa] z-10'
      : 'bg-[#27272a] border-[#a1a1aa] text-[#f4f4f5] hover:border-[#d4d4d8] hover:bg-[#3f3f46] z-20';
  }

  // 4. Andenes y Vías Línea A (Nivel -2 Celeste / Sky)
  if (
    sceneObj?.floor === -2 ||
    sceneId.includes('linea_a_') ||
    sceneId.includes('anden_linea_a')
  ) {
    return isStep
      ? 'bg-[#082030] border-[#38bdf8]/60 hover:border-[#38bdf8] z-10'
      : 'bg-[#0c2b3d] border-[#38bdf8] text-[#bae6fd] hover:border-[#7dd3fc] hover:bg-[#113950] z-20';
  }

  // 5. Vestíbulo Subte / Túneles (Nivel -1 Púrpura)
  if (
    sceneObj?.floor === -1 ||
    sceneId.includes('subte_') ||
    sceneId.includes('tunel_') ||
    sceneId.includes('molinete')
  ) {
    return isStep
      ? 'bg-[#1c0a26] border-[#a855f7]/60 hover:border-[#a855f7] z-10'
      : 'bg-[#260e33] border-[#a855f7] text-[#e9d5ff] hover:border-[#c084fc] hover:bg-[#38144b] z-20';
  }

  // 6. Estación de Trenes y Alrededores (Celeste / Cyan)
  if (
    sceneId.includes('estacion') ||
    sceneId.includes('alrededores') ||
    (sceneObj?.coords?.x >= 4 && sceneObj?.coords?.y <= 0 && sceneObj?.floor === 0)
  ) {
    return isStep
      ? 'bg-[#041c24] border-[#06b6d4]/60 hover:border-[#06b6d4] z-10'
      : 'bg-[#062630] border-[#06b6d4] text-[#a5f3fc] hover:border-[#22d3ee] hover:bg-[#0c3846] z-20';
  }

  // 7. Dársenas Este (Paradas 3, 4 y 5 - Amarillo)
  if (
    sceneId.includes('parada_tres') ||
    sceneId.includes('parada_cuatro') ||
    sceneId.includes('parada_cinco') ||
    (sceneObj?.coords?.x >= 2 && sceneObj?.coords?.y >= 1 && sceneObj?.coords?.y <= 8 && sceneObj?.floor === 0)
  ) {
    return isStep
      ? 'bg-[#1f1e0a] border-[#eab308]/60 hover:border-[#eab308] z-10'
      : 'bg-[#2a290d] border-[#eab308] text-[#fef08a] hover:border-[#fde047] hover:bg-[#383612] z-20';
  }

  // 8. Plaza Once & Paseos (Naranja / Cobre)
  if (
    sceneObj?.isDangerZone ||
    ((sceneId.includes('plaza_') || sceneId.includes('paseo_')) &&
      !sceneId.includes('plaza_miserere_lateral')) ||
    (sceneObj?.coords?.y >= 22 && sceneObj?.coords?.x <= 4 && sceneObj?.floor === 0)
  ) {
    return isStep
      ? 'bg-[#241005] border-[#ea580c]/60 hover:border-[#ea580c] z-10'
      : 'bg-[#331707] border-[#ea580c] text-[#fdba74] hover:border-[#fb923c] hover:bg-[#431f0a] z-20';
  }

  // 9. Vía Pública / Subte Superficie / Paradas 1 y 2 (Azul)
  return isStep
    ? 'bg-[#081526] border-[#2563eb]/60 hover:border-[#2563eb] z-10'
    : 'bg-[#0b1c33] border-[#2563eb] text-[#93c5fd] hover:border-[#60a5fa] hover:bg-[#102747] z-20';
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

  // Líneas de conexión para pisos subterráneos donde hay pasillos aislados
  const connections = useMemo(() => {
    if (currentFloor === 0) return []; // En superficie la grilla continua se lee por celdas sin líneas superpuestas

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
          <div className="relative w-full h-60 bg-black/95 rounded-xs border border-zinc-800 overflow-hidden shadow-inner">
            {/* Retícula de fondo */}
            <div className="absolute inset-0 bg-[radial-gradient(#1e293b_1px,transparent_1px)] [background-size:16px_16px] opacity-20 pointer-events-none" />

            {/* Mira central fija */}
            <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-20">
              <div
                className={`w-8 h-8 border rounded-full ${
                  currentFloor === -2
                    ? 'border-sky-400/35'
                    : currentFloor === -1
                    ? 'border-purple-500/35'
                    : 'border-emerald-500/30'
                }`}
              />
              <div
                className={`absolute w-full h-[1px] ${
                  currentFloor === -2
                    ? 'bg-sky-400/25'
                    : currentFloor === -1
                    ? 'bg-purple-500/25'
                    : 'bg-emerald-500/20'
                }`}
              />
              <div
                className={`absolute h-full w-[1px] ${
                  currentFloor === -2
                    ? 'bg-sky-400/25'
                    : currentFloor === -1
                    ? 'bg-purple-500/25'
                    : 'bg-emerald-500/20'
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
                {/* CAPA SVG: LÍNEAS DE CONEXIÓN ENTRE ESCENAS EN PISOS SUBTERRÁNEOS */}
                {connections.length > 0 && (
                  <svg className="absolute inset-0 pointer-events-none overflow-visible z-0">
                    {connections.map((conn) => (
                      <line
                        key={conn.key}
                        x1={conn.x1}
                        y1={conn.y1}
                        x2={conn.x2}
                        y2={conn.y2}
                        stroke="#475569"
                        strokeWidth="2.5"
                        strokeLinecap="round"
                      />
                    ))}
                  </svg>
                )}

                {/* NODOS DE CADA ESCENA (LANDMARKS GRANDES vs STEPS CHICOS vs BARRERAS) */}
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
                      className={`absolute rounded-xs flex flex-col items-center justify-center select-none transition-transform ${
                        isBarrier
                          ? 'border border-[#1f1f28]'
                          : isLandmark
                          ? 'border-2 p-0.5 shadow-md cursor-pointer'
                          : 'border cursor-pointer'
                      } ${zoneStyle}`}
                      style={{
                        left: `${left}px`,
                        top: `${top}px`,
                        width: `${size}px`,
                        height: `${size}px`,
                        boxSizing: 'border-box',
                      }}
                    >
                      {/* Punto indicador en la celda activa */}
                      {isCurrent && (
                        <span className="w-2 h-2 rounded-full bg-emerald-400 shadow-[0_0_8px_#34d399] absolute -top-1 -right-1" />
                      )}

                      {/* Icono de Muro / Reja */}
                      {isBarrier ? (
                        <span className="font-mono text-[7px] text-zinc-600 font-bold select-none leading-none">
                          ✕
                        </span>
                      ) : isLandmark ? (
                        <span className="font-mono text-[8px] font-bold text-center leading-none truncate w-full">
                          {scene.navTitle ? scene.navTitle.slice(0, 4).toUpperCase() : scene.id.slice(0, 4)}
                        </span>
                      ) : (
                        <span className="w-1 h-1 rounded-full bg-current opacity-70" />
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
                  <span className="w-1.5 h-1.5 rounded-full bg-blue-500" /> Vía Pública
                </span>
                <span className="flex items-center gap-1 text-[7.5px] text-emerald-400">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" /> Kiosco (Shop)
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
