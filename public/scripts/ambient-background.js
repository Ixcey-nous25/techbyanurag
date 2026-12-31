(() => {
  const canvas = document.querySelector('[data-ambient-canvas]');
  if (!(canvas instanceof HTMLCanvasElement)) return;

  const context = canvas.getContext('2d');
  if (!context) return;

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');
  const pointer = { x: 0.5, y: 0.42 };
  let particles = [];
  let width = 0;
  let height = 0;
  let frame = 0;
  let lastFrame = 0;

  function resize() {
    width = window.innerWidth;
    height = window.innerHeight;
    const ratio = Math.min(window.devicePixelRatio || 1, 1.25);
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    context.setTransform(ratio, 0, 0, ratio, 0, 0);

    const count = Math.min(42, Math.max(12, Math.round(width / 34)));
    particles = Array.from({ length: count }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      phase: Math.random() * Math.PI * 2,
      radius: 0.7 + Math.random() * 1.1,
    }));
    render(0);
  }

  function render(now) {
    context.clearRect(0, 0, width, height);
    const time = reducedMotion.matches ? 0 : now * 0.00035;
    const offsetX = finePointer.matches ? (pointer.x - 0.5) * 14 : 0;
    const offsetY = finePointer.matches ? (pointer.y - 0.42) * 10 : 0;
    const points = particles.map((particle) => ({
      x: particle.x + Math.sin(time + particle.phase) * 5 + offsetX,
      y: particle.y + Math.cos(time * 0.8 + particle.phase) * 5 + offsetY,
      radius: particle.radius,
    }));

    for (let first = 0; first < points.length; first += 1) {
      const point = points[first];
      context.beginPath();
      context.arc(point.x, point.y, point.radius, 0, Math.PI * 2);
      context.fillStyle = 'rgba(110, 231, 183, 0.34)';
      context.fill();

      for (let second = first + 1; second < points.length; second += 1) {
        const other = points[second];
        const distance = Math.hypot(point.x - other.x, point.y - other.y);
        if (distance > 168) continue;
        context.beginPath();
        context.moveTo(point.x, point.y);
        context.lineTo(other.x, other.y);
        context.strokeStyle = `rgba(52, 211, 153, ${(1 - distance / 168) * 0.075})`;
        context.lineWidth = 0.7;
        context.stroke();
      }
    }
  }

  function animate(now) {
    frame = 0;
    if (reducedMotion.matches) {
      render(0);
      return;
    }
    if (now - lastFrame >= 33) {
      render(now);
      lastFrame = now;
    }
    frame = window.requestAnimationFrame(animate);
  }

  function startAnimation() {
    if (!frame) frame = window.requestAnimationFrame(animate);
  }

  function handleMotionPreference(event) {
    if (event.matches) {
      if (frame) window.cancelAnimationFrame(frame);
      frame = 0;
      render(0);
    } else {
      startAnimation();
    }
  }

  window.addEventListener('resize', resize, { passive: true });
  if (finePointer.matches) {
    window.addEventListener('pointermove', (event) => {
      pointer.x = event.clientX / Math.max(window.innerWidth, 1);
      pointer.y = event.clientY / Math.max(window.innerHeight, 1);
    }, { passive: true });
  }
  reducedMotion.addEventListener?.('change', handleMotionPreference);
  resize();
  startAnimation();
})();
