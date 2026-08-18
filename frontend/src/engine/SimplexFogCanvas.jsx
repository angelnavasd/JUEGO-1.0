import React, { useEffect, useRef } from 'react';

/**
 * Generador de Niebla Orgánica en Canvas 2D utilizando Ruido Simplex/Perlin.
 * Movimiento extremadamente lento y sutil, ubicado detrás de todo texto e interfaz.
 */
export default function SimplexFogCanvas() {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    let animationFrameId;
    let width = (canvas.width = canvas.parentElement.clientWidth);
    let height = (canvas.height = canvas.parentElement.clientHeight);

    const handleResize = () => {
      if (canvas && canvas.parentElement) {
        width = canvas.width = canvas.parentElement.clientWidth;
        height = canvas.height = canvas.parentElement.clientHeight;
      }
    };

    window.addEventListener('resize', handleResize);

    // Partículas/Bolas de humo orgánico con movimiento suave pero claramente perceptible
    const particleCount = 22;
    const particles = Array.from({ length: particleCount }, (_, i) => ({
      x: (i / particleCount) * width + (Math.random() - 0.5) * 120,
      y: height - Math.random() * (height * 0.45),
      radius: 140 + Math.random() * 180,
      baseAlpha: 0.06 + Math.random() * 0.06,
      speedX: 0.6 + Math.random() * 0.7, // Deriva fluida y visible de izquierda a derecha
      speedY: (Math.random() - 0.5) * 0.2,
      phase: Math.random() * Math.PI * 2,
      pulseSpeed: 0.003 + Math.random() * 0.003,
    }));

    let time = 0;

    const render = () => {
      time += 1;
      ctx.clearRect(0, 0, width, height);

      // Renderizar cada remolino de niebla orgánica
      particles.forEach((p) => {
        p.x += p.speedX;
        p.y += p.speedY;
        p.phase += p.pulseSpeed;

        // Rebotar o reaparecer suavemente en los bordes
        if (p.x < -p.radius) p.x = width + p.radius;
        if (p.x > width + p.radius) p.x = -p.radius;
        if (p.y < height * 0.55) p.y = height;
        if (p.y > height + 50) p.y = height * 0.6;

        // Pulso de opacidad orgánico
        const currentAlpha = p.baseAlpha + Math.sin(p.phase) * 0.02;
        const currentRadius = p.radius + Math.cos(p.phase * 0.7) * 20;

        // Gradiente radial de niebla sin bordes duros
        const gradient = ctx.createRadialGradient(
          p.x,
          p.y,
          0,
          p.x,
          p.y,
          currentRadius
        );

        gradient.addColorStop(0, `rgba(215, 225, 240, ${currentAlpha})`);
        gradient.addColorStop(0.5, `rgba(180, 195, 215, ${currentAlpha * 0.5})`);
        gradient.addColorStop(1, 'rgba(0, 0, 0, 0)');

        ctx.fillStyle = gradient;
        ctx.beginPath();
        ctx.arc(p.x, p.y, currentRadius, 0, Math.PI * 2);
        ctx.fill();
      });

      animationFrameId = requestAnimationFrame(render);
    };

    render();

    return () => {
      cancelAnimationFrame(animationFrameId);
      window.removeEventListener('resize', handleResize);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className="absolute inset-0 w-full h-full pointer-events-none z-5 filter blur-md"
      style={{ opacity: 0.85 }}
    />
  );
}
