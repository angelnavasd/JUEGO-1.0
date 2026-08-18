import React from 'react';
import { CigaretteIcon, CardIcon, FoodIcon, InventoryIcon, CloseIcon } from './Icons.jsx';

const ITEM_DETAILS = {
  CIGARRILLOS: {
    name: 'Atado de Cigarrillos',
    Icon: CigaretteIcon,
    category: 'Supervivencia',
    description: 'Un atado a medio terminar rescatado de la vereda de Jujuy. En Once a las 3:00 AM, unos cigarrillos valen más que la moneda oficial para abrir ciertas puertas.',
  },
  SUBE: {
    name: 'Tarjeta SUBE',
    Icon: CardIcon,
    category: 'Transporte',
    description: 'Encontrada entre hojas secas en el cantero del 68. Tiene raspaduras de uso nocturno. Con suerte conservará algún saldo negativo utilizable.',
  },
  JOCKEY_CLUB: {
    name: 'Jockey Club',
    Icon: CigaretteIcon,
    category: 'Consumo',
    description: 'Comprado en el Kiosco El Jevi por $500. El clásico atado de paquete suave. Ideal para calmar los nervios antes de bajar al subte.',
  },
  CAPITAN_DEL_ESPACIO: {
    name: 'Capitán del Espacio',
    Icon: FoodIcon,
    category: 'Consumo / Alimento',
    description: 'El legendario alfajor del conurbano y la capital. Cobertura de chocolate y dulce de leche denso. Un amuleto de supervivencia para la madrugada.',
  },
};

export default function ItemDetailsModal({ itemKey, onClose }) {
  if (!itemKey) return null;

  const item = ITEM_DETAILS[itemKey] || {
    name: itemKey,
    Icon: InventoryIcon,
    category: 'Objeto de Inventario',
    description: 'Un objeto recolectado en tu recorrido por Once.',
  };

  const IconComponent = item.Icon;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-xs animate-fade-in"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md bg-zinc-950 border border-white/15 rounded-xl shadow-2xl p-6 relative overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start gap-4 mb-4">
          <div className="w-12 h-12 rounded-lg bg-black border border-white/15 flex items-center justify-center text-white shrink-0">
            <IconComponent className="w-6 h-6 text-white" />
          </div>
          <div>
            <span className="text-[10px] font-mono tracking-widest text-white/50 uppercase block">
              {item.category}
            </span>
            <h3 className="text-lg font-bold font-title text-white">{item.name}</h3>
          </div>
        </div>

        <p className="text-white/80 text-sm leading-relaxed mb-6 bg-black/50 p-3.5 rounded border border-white/10">
          {item.description}
        </p>

        <div className="flex justify-end">
          <button
            onClick={onClose}
            className="px-4 py-2 rounded bg-black hover:bg-white/10 border border-white/20 text-white text-xs font-medium tracking-wide transition-all cursor-pointer flex items-center gap-1.5"
          >
            <CloseIcon className="w-3.5 h-3.5" />
            <span>Cerrar</span>
          </button>
        </div>
      </div>
    </div>
  );
}
