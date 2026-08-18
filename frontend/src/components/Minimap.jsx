import React, { useState, memo, useMemo } from 'react';
import gameData from '../data/gameData.json';

const allScenes = Object.values(gameData.scenes).filter((s) => s.coords);

const VIEW_SIZE = 240; // 240px x 240px de visor cuadrado
const CELL_SIZE = 38;  // 38px cada nodo
const GAP = 18;        // 18px de separación más espaciosa y clara
const STEP = CELL_SIZE + GAP; // 56px por unidad de coordenada

const ZOOM_LEVELS = [0.6, 0.8, 1.0, 1.25, 1.5];

// Función para obtener el color según la zona y piso del mapa
function getZoneStyles(sceneId, isCurrent) {
  if (isCurrent) {
    return 'bg-emerald-950 border-emerald-400 shadow-[0_0_18px_rgba(52,211,153,0.95)] z-30 text-white font-extrabold scale-105';
  }

  const sceneObj = gameData.scenes[sceneId];

  // 1. Zona Andenes y Vías Línea A (Nivel -2): Azul Claro / Celeste Subte
  if (sceneObj?.floor === -2 || sceneId.startsWith('anden_linea_a_') || sceneId.startsWith('linea_a_nivel_')) {
    return 'bg-[#0c2b3d] border-[#38bdf8] text-[#bae6fd] hover:border-[#7dd3fc] hover:bg-[#113950] z-10';
  }

  // 2. Zona Subterránea (Nivel -1): Línea A (Azul Claro), Línea H (Amarilla), Sarmiento (Gris), Túneles (Púrpura)
  if (sceneId === 'subte_linea_a') {
    return 'bg-[#0c2b3d] border-[#38bdf8] text-[#bae6fd] hover:border-[#7dd3fc] hover:bg-[#113950] z-10';
  }
  if (sceneId === 'subte_linea_h') {
    return 'bg-[#2e260a] border-[#eab308] text-[#fef08a] hover:border-[#fde047] hover:bg-[#3d330e] z-10';
  }
  if (sceneId === 'subte_tren_sarmiento') {
    return 'bg-[#27272a] border-[#a1a1aa] text-[#f4f4f5] hover:border-[#d4d4d8] hover:bg-[#3f3f46] z-10';
  }

  if (sceneObj?.floor === -1 || sceneId.startsWith('subte_') || sceneId.startsWith('tunel_') || sceneId === 'molinete') {
    return 'bg-[#260e33] border-[#a855f7] text-[#e9d5ff] hover:border-[#c084fc] hover:bg-[#38144b] z-10';
  }

  // 2. Zona Celeste / Cyan: Lateral Estación 1, Entrada Estación y Alrededores 1, 2, 3
  const isCyanStationZone = [
    'lateral_estacion_uno',
    'entrada_estacion_trenes',
    'alrededores_estacion_uno',
    'alrededores_estacion_dos',
    'alrededores_estacion_tres',
  ].includes(sceneId);
  if (isCyanStationZone) {
    return 'bg-[#062630] border-[#06b6d4] text-[#a5f3fc] hover:border-[#22d3ee] hover:bg-[#0c3846] z-10';
  }

  // 3. Zona Amarilla Suave: Parada 3, 4 y 5
  const isYellowBusZone = ['parada_tres', 'parada_cuatro', 'parada_cinco'].includes(sceneId);
  if (isYellowBusZone) {
    return 'bg-[#2a290d] border-[#eab308] text-[#fef08a] hover:border-[#fde047] hover:bg-[#383612] z-10';
  }

  // 4. Zona Naranja / Cobre: Paseos y Plazas 1 a 6
  const isPlazaZone =
    (sceneId.startsWith('plaza_') || sceneId.startsWith('paseo_')) &&
    sceneId !== 'plaza_miserere_lateral';
  if (isPlazaZone) {
    return 'bg-[#331707] border-[#ea580c] text-[#fdba74] hover:border-[#fb923c] hover:bg-[#431f0a] z-10';
  }

  // 5. Zona Azulada: Subte, vereda lateral hasta Parada 2 y Hall de Estación
  return 'bg-[#0b1c33] border-[#2563eb] text-[#93c5fd] hover:border-[#60a5fa] hover:bg-[#102747] z-10';
}

function MinimapComponent({ currentSceneId, onNavigate }) {
  const [zoomIdx, setZoomIdx] = useState(2); // 1.0x por defecto
  const [isCollapsed, setIsCollapsed] = useState(false);

  const zoom = ZOOM_LEVELS[zoomIdx];
  const currentScene = gameData.scenes[currentSceneId];
  const currentFloor = currentScene?.floor ?? 0;
  const playerPos = currentScene?.coords || { x: 0, y: 0 };

  // Filtrar ÚNICAMENTE las escenas que pertenecen al piso actual (Nivel 0 o Nivel -1)
  const floorScenes = useMemo(() => {
    return allScenes.filter((s) => (s.floor ?? 0) === currentFloor);
  }, [currentFloor]);

  // Calcular las líneas de conexión (pasillos transitables) del piso actual
  const connections = useMemo(() => {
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
              x1: scene.coords.x * STEP + CELL_SIZE / 2,
              y1: -scene.coords.y * STEP + CELL_SIZE / 2,
              x2: targetScene.coords.x * STEP + CELL_SIZE / 2,
              y2: -targetScene.coords.y * STEP + CELL_SIZE / 2,
            });
          }
        }
      });
    });

    return lines;
  }, [floorScenes]);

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
  const centerX = Math.round(VIEW_SIZE / 2 - (playerPos.x * STEP + CELL_SIZE / 2));
  const centerY = Math.round(VIEW_SIZE / 2 - (-playerPos.y * STEP + CELL_SIZE / 2));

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
              : 'RADAR · NIVEL 0'}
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
          <div className="relative w-full h-60 bg-black/95 rounded-xs border border-zinc-800 overflow-hidden">
            {/* Retícula de fondo */}
            <div className="absolute inset-0 bg-[radial-gradient(#1e293b_1px,transparent_1px)] [background-size:16px_16px] opacity-25 pointer-events-none" />

            {/* Mira central fija */}
            <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-20">
              <div
                className={`w-10 h-10 border rounded-full ${
                  currentFloor < 0 ? 'border-purple-500/40' : 'border-emerald-500/35'
                }`}
              />
              <div
                className={`absolute w-full h-[1px] ${
                  currentFloor < 0 ? 'bg-purple-500/25' : 'bg-emerald-500/20'
                }`}
              />
              <div
                className={`absolute h-full w-[1px] ${
                  currentFloor < 0 ? 'bg-purple-500/25' : 'bg-emerald-500/20'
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
                {/* CAPA SVG: LÍNEAS DE CONEXIÓN DEL PISO ACTUAL */}
                <svg className="absolute inset-0 pointer-events-none overflow-visible z-0">
                  {connections.map((conn) => (
                    <line
                      key={conn.key}
                      x1={conn.x1}
                      y1={conn.y1}
                      x2={conn.x2}
                      y2={conn.y2}
                      stroke="#4b5563"
                      strokeWidth="3.5"
                      strokeLinecap="round"
                    />
                  ))}
                </svg>

                {/* NODOS DEL PISO ACTUAL */}
                {floorScenes.map((scene) => {
                  const isCurrent = scene.id === currentSceneId;
                  const left = scene.coords.x * STEP;
                  const top = -scene.coords.y * STEP;
                  const zoneStyle = getZoneStyles(scene.id, isCurrent);

                  return (
                    <div
                      key={scene.id}
                      onClick={() => onNavigate && onNavigate(scene.id)}
                      title={`${scene.title} (${scene.coords.x}, ${scene.coords.y})`}
                      className={`absolute rounded-xs flex flex-col items-center justify-center p-1 cursor-pointer border-2 select-none ${zoneStyle}`}
                      style={{
                        left: `${left}px`,
                        top: `${top}px`,
                        width: `${CELL_SIZE}px`,
                        height: `${CELL_SIZE}px`,
                        boxSizing: 'border-box',
                      }}
                    >
                      {/* Punto verde indicador en la celda activa */}
                      {isCurrent && (
                        <span className="w-2 h-2 rounded-full bg-emerald-400 shadow-[0_0_8px_#34d399] absolute -top-1 -right-1" />
                      )}

                      {/* Iniciales de la escena */}
                      <span className="font-mono text-[9px] font-bold text-center leading-none truncate w-full">
                        {scene.navTitle ? scene.navTitle.slice(0, 5).toUpperCase() : scene.id.slice(0, 5)}
                      </span>
                      <span className="text-[7px] font-mono opacity-70 mt-0.5 font-semibold">
                        {scene.coords.x},{scene.coords.y}
                      </span>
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
                <span className="flex items-center gap-1 text-[7.5px] text-cyan-300">
                  <span className="w-1.5 h-1.5 rounded-full bg-cyan-400" /> Estación
                </span>
                <span className="flex items-center gap-1 text-[7.5px] text-yellow-300">
                  <span className="w-1.5 h-1.5 rounded-full bg-yellow-400" /> Dársenas
                </span>
                <span className="flex items-center gap-1 text-[7.5px] text-orange-400">
                  <span className="w-1.5 h-1.5 rounded-full bg-orange-500" /> Plazas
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
