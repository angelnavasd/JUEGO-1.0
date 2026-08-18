import React, { useState, useEffect } from 'react';
import SeamlessVideoLooper from './SeamlessVideoLooper.jsx';

export default function SceneMedia({ media, title }) {
  const [mediaFailed, setMediaFailed] = useState(false);

  // Resetear el estado de error al cambiar de escena
  useEffect(() => {
    setMediaFailed(false);
  }, [media]);

  const showColor = media.type === 'color' || mediaFailed;
  const bgColor = media.fallbackColor || media.value || '#111111';

  // Posición e integración CSS personalizables desde JSON
  const objectPos = media.position || 'center';
  const fitMode = media.fit || 'cover';

  if (showColor) {
    if (media.fallbackImage) {
      return (
        <img
          src={media.fallbackImage}
          alt={title}
          className="absolute inset-0 w-full h-full transition-all duration-500"
          style={{ objectFit: fitMode, objectPosition: objectPos }}
        />
      );
    }
    return (
      <div
        className="absolute inset-0 w-full h-full flex items-center justify-center"
        style={{ backgroundColor: bgColor }}
      >
        <span className="text-white/25 font-mono text-sm tracking-widest uppercase select-none px-4 text-center">
          {title} — placeholder
        </span>
      </div>
    );
  }

  if (media.type === 'video') {
    return (
      <SeamlessVideoLooper
        src={media.url}
        fallbackImage={media.fallbackImage}
        fallbackColor={media.fallbackColor}
        title={title}
        objectFit={fitMode}
        objectPosition={objectPos}
        crossfadeTime={0.8}
      />
    );
  }

  return (
    <img
      src={media.url}
      alt={title}
      onError={() => setMediaFailed(true)}
      className="absolute inset-0 w-full h-full object-cover object-center pointer-events-none select-none"
      style={{
        objectFit: fitMode || 'cover',
        objectPosition: objectPos || 'center center',
      }}
    />
  );
}
