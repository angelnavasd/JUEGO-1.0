import React, { useState, useEffect, useRef } from 'react';

/**
 * Reproductor de video de doble instancia con Crossfade perfecto de audio y video.
 * Superpone un fragmento del principio con el final para eliminar el corte o chasquido de audio.
 */
export default function SeamlessVideoLooper({
  src,
  fallbackImage,
  fallbackColor,
  title,
  objectFit = 'cover',
  objectPosition = 'center',
  crossfadeTime = 0.8, // Segundos de superposición al final del loop
}) {
  const [mediaFailed, setMediaFailed] = useState(false);
  const [isAudioLocked, setIsAudioLocked] = useState(false);

  const videoRefA = useRef(null);
  const videoRefB = useRef(null);

  // 'A' o 'B' representa el video principal activo en primer plano
  const activeRef = useRef('A');
  const isCrossfadingRef = useRef(false);

  useEffect(() => {
    setMediaFailed(false);
    isCrossfadingRef.current = false;
    activeRef.current = 'A';
  }, [src]);

  useEffect(() => {
    const vidA = videoRefA.current;
    const vidB = videoRefB.current;

    if (!vidA || !vidB) return;

    // Inicialización de fuentes y modos
    vidA.src = src;
    vidB.src = src;

    vidA.volume = 1.0;
    vidB.volume = 0.0;
    vidA.muted = false;
    vidB.muted = false;

    // Intentar reproducir vidA sin silenciar
    const startPlay = async () => {
      try {
        await vidA.play();
        setIsAudioLocked(false);
      } catch (err) {
        // Autoplay sin silencio bloqueado por el navegador: reproducir silenciado inicialmente
        vidA.muted = true;
        vidB.muted = true;
        setIsAudioLocked(true);
        try {
          await vidA.play();
        } catch (e) {
          setMediaFailed(true);
        }
      }
    };

    startPlay();

    // Desbloquear sonido al primer clic/interacción del usuario
    const unlockSound = () => {
      if (vidA) {
        vidA.muted = false;
        vidB.muted = false;
        vidA.volume = 1.0;
        if (vidA.paused) vidA.play().catch(() => {});
        setIsAudioLocked(false);
      }
    };

    window.addEventListener('click', unlockSound, { once: true });
    window.addEventListener('pointerdown', unlockSound, { once: true });
    window.addEventListener('keydown', unlockSound, { once: true });

    return () => {
      window.removeEventListener('click', unlockSound);
      window.removeEventListener('pointerdown', unlockSound);
      window.removeEventListener('keydown', unlockSound);
    };
  }, [src]);

  // Controlador de timeupdate para coordinar el Crossfade de audio y video
  const handleTimeUpdate = (e) => {
    const activeVid = e.target;
    const isA = activeVid === videoRefA.current;

    // Verificar si esta instancia es la activa actualmente
    if ((isA && activeRef.current !== 'A') || (!isA && activeRef.current !== 'B')) {
      return;
    }

    const duration = activeVid.duration;
    const currentTime = activeVid.currentTime;

    if (!duration || isNaN(duration)) return;

    const triggerTime = duration - crossfadeTime;

    if (currentTime >= triggerTime && !isCrossfadingRef.current) {
      isCrossfadingRef.current = true;

      const standbyVid = isA ? videoRefB.current : videoRefA.current;
      if (!standbyVid) return;

      // Iniciar el video secundario desde el principio
      standbyVid.currentTime = 0;
      standbyVid.volume = 0.0;
      standbyVid.style.opacity = '1';
      standbyVid.play().catch(() => {});

      let startTime = null;

      const performCrossfade = (timestamp) => {
        if (!startTime) startTime = timestamp;
        const elapsed = (timestamp - startTime) / 1000;
        const progress = Math.min(1, elapsed / crossfadeTime);

        // Ajustar volúmenes y opacidad cruzada
        activeVid.volume = Math.max(0, 1 - progress);
        standbyVid.volume = Math.min(1, progress);

        if (progress < 1) {
          requestAnimationFrame(performCrossfade);
        } else {
          // Finalizar transicion
          activeVid.pause();
          activeVid.currentTime = 0;
          activeVid.style.opacity = '0';

          activeRef.current = isA ? 'B' : 'A';
          isCrossfadingRef.current = false;
        }
      };

      requestAnimationFrame(performCrossfade);
    }
  };

  if (mediaFailed) {
    if (fallbackImage) {
      return (
        <img
          src={fallbackImage}
          alt={title}
          className="absolute inset-0 w-full h-full transition-all duration-500"
          style={{ objectFit, objectPosition }}
        />
      );
    }
    return (
      <div
        className="absolute inset-0 w-full h-full flex items-center justify-center bg-zinc-950"
        style={{ backgroundColor: fallbackColor || '#111111' }}
      >
        <span className="text-white/25 font-mono text-xs uppercase">{title}</span>
      </div>
    );
  }

  return (
    <div className="absolute inset-0 w-full h-full overflow-hidden bg-black">
      {/* Instancia A */}
      <video
        ref={videoRefA}
        onTimeUpdate={handleTimeUpdate}
        onError={() => setMediaFailed(true)}
        playsInline
        className="absolute inset-0 w-full h-full transition-opacity duration-300"
        style={{ objectFit, objectPosition, opacity: 1 }}
      />

      {/* Instancia B (para el Crossfade sin cortes) */}
      <video
        ref={videoRefB}
        onTimeUpdate={handleTimeUpdate}
        onError={() => setMediaFailed(true)}
        playsInline
        className="absolute inset-0 w-full h-full transition-opacity duration-300"
        style={{ objectFit, objectPosition, opacity: 0 }}
      />

      {/* Cartel discreto si el audio requiere un primer clic del navegador */}
      {isAudioLocked && (
        <div
          onClick={() => {
            if (videoRefA.current) {
              videoRefA.current.muted = false;
              videoRefA.current.volume = 1.0;
              videoRefA.current.play().catch(() => {});
            }
            setIsAudioLocked(false);
          }}
          className="absolute top-14 left-4 z-40 bg-red-950/80 border border-red-800 text-red-200 px-3 py-1 rounded text-xs font-mono tracking-wider animate-pulse cursor-pointer shadow-lg"
        >
          🔊 Haz clic en cualquier lugar para activar el sonido
        </div>
      )}
    </div>
  );
}
