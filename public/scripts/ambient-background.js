(() => {
  const canvas = document.querySelector('[data-ambient-canvas]');
  if (!(canvas instanceof HTMLCanvasElement) || canvas.dataset.ambientReady === 'true') return;
  canvas.dataset.ambientReady = 'true';
  const context = canvas.getContext('2d');
  if (!context) return;

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let width = 0;
  let height = 0;
  let frame = 0;
  let lastFrame = 0;

  const resize = () => {
    width = window.innerWidth;
    height = window.innerHeight;
    const ratio = Math.min(window.devicePixelRatio || 1, 1.35);
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    render(0);
  };

  const render = (now) => {
    context.clearRect(0, 0, width, height);
    const time = reducedMotion.matches ? 0 : now * 0.00018;
    const fields = [
      { x: width * (0.18 + Math.sin(time) * 0.025), y: height * 0.12, radius: Math.max(width, height) * 0.65, color: 'rgba(34, 211, 238, 0.11)' },
      { x: width * (0.84 + Math.cos(time * 0.7) * 0.025), y: height * 0.34, radius: Math.max(width, height) * 0.58, color: 'rgba(99, 102, 241, 0.10)' },
      { x: width * 0.52, y: height * (0.88 + Math.sin(time * 0.55) * 0.02), radius: Math.max(width, height) * 0.62, color: 'rgba(16, 185, 129, 0.07)' },
    ];
    for (const field of fields) {
      const gradient = context.createRadialGradient(field.x, field.y, 0, field.x, field.y, field.radius);
      gradient.addColorStop(0, field.color);
      gradient.addColorStop(1, 'rgba(5, 7, 13, 0)');
      context.fillStyle = gradient;
      context.fillRect(0, 0, width, height);
    }

    const horizon = height * 0.26;
    const grid = context.createLinearGradient(0, horizon, 0, height);
    grid.addColorStop(0, 'rgba(34, 211, 238, 0)');
    grid.addColorStop(1, 'rgba(34, 211, 238, 0.075)');
    context.strokeStyle = grid;
    context.lineWidth = 0.7;
    for (let index = 0; index <= 16; index += 1) {
      const progress = index / 16;
      const y = horizon + (height - horizon) * progress * progress;
      context.beginPath();
      context.moveTo(0, y);
      context.lineTo(width, y);
      context.stroke();
    }
    for (let index = 0; index <= 20; index += 1) {
      const edgeX = (width / 2) + ((index / 10) - 1) * width * 0.75;
      context.beginPath();
      context.moveTo(width / 2, horizon);
      context.lineTo(edgeX, height);
      context.stroke();
    }
  };

  const animate = (now) => {
    frame = 0;
    if (reducedMotion.matches) {
      render(0);
      return;
    }
    if (now - lastFrame >= 42) {
      render(now);
      lastFrame = now;
    }
    frame = window.requestAnimationFrame(animate);
  };

  const start = () => {
    if (!frame) frame = window.requestAnimationFrame(animate);
  };
  window.addEventListener('resize', resize, { passive: true });
  reducedMotion.addEventListener?.('change', () => {
    if (reducedMotion.matches) {
      if (frame) window.cancelAnimationFrame(frame);
      frame = 0;
      render(0);
    } else start();
  });
  resize();
  start();
})();
