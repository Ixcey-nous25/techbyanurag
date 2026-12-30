import {
  AmbientLight,
  BufferGeometry,
  DirectionalLight,
  Group,
  IcosahedronGeometry,
  Line,
  LineBasicMaterial,
  Mesh,
  MeshStandardMaterial,
  PerspectiveCamera,
  Raycaster,
  Scene,
  Vector2,
  Vector3,
  WebGLRenderer,
} from 'three';

interface VulnerabilityNode {
  id: string;
  label: string;
  severity: string;
}

export function mountVulnCanvas(
  wrap: HTMLElement,
  canvas: HTMLCanvasElement,
  tooltip: HTMLElement,
) {
  const raw = canvas.dataset.nodes ?? '[]';
  let nodes: VulnerabilityNode[] = [];
  try {
    const parsed: unknown = JSON.parse(raw);
    if (Array.isArray(parsed)) nodes = parsed as VulnerabilityNode[];
  } catch {
    nodes = [];
  }

  const colors: Record<string, number> = {
    critical: 0xf87171,
    high: 0xfbbf24,
    medium: 0x22d3ee,
    low: 0x34d399,
  };

  const scene = new Scene();
  const camera = new PerspectiveCamera(55, 1, 0.1, 100);
  camera.position.set(0, 0, 9);

  const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true });

  const group = new Group();
  scene.add(group);

  const meshes: Mesh[] = [];
  const positions: Vector3[] = [];
  const count = Math.max(nodes.length, 1);

  nodes.forEach((node, i) => {
    const color = colors[node.severity] ?? colors.low;
    const sphere = new Mesh(
      new IcosahedronGeometry(0.42, 2),
      new MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.55, roughness: 0.35 })
    );
    const golden = Math.PI * (3 - Math.sqrt(5));
    const y = 1 - (i / Math.max(count - 1, 1)) * 2;
    const radius = Math.sqrt(Math.max(0, 1 - y * y));
    const theta = golden * i;
    const pos = new Vector3(Math.cos(theta) * radius * 3.2, y * 2.4, Math.sin(theta) * radius * 3.2);
    sphere.position.copy(pos);
    sphere.userData = { label: node.label, severity: node.severity, base: pos.clone(), phase: i * 0.7 };
    positions.push(pos);
    group.add(sphere);
    meshes.push(sphere);
  });

  const lineMat = new LineBasicMaterial({ color: 0x34d399, transparent: true, opacity: 0.22 });
  for (let i = 0; i < positions.length; i++) {
    const j = (i + 2) % positions.length;
    if (i === j) continue;
    const geo = new BufferGeometry().setFromPoints([positions[i], positions[j]]);
    group.add(new Line(geo, lineMat));
  }

  scene.add(new AmbientLight(0xffffff, 0.5));
  const key = new DirectionalLight(0x34d399, 1.6);
  key.position.set(4, 6, 8);
  scene.add(key);

  const raycaster = new Raycaster();
  const pointer = new Vector2(-10, -10);
  let hovering: Mesh | null = null;

  let dragging = false;
  let lastX = 0;
  let lastY = 0;
  let velX = 0.0022;
  let velY = 0;
  let targetZoom = 9;

  canvas.addEventListener('pointerdown', (e) => {
    dragging = true;
    lastX = e.clientX;
    lastY = e.clientY;
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointerup', () => (dragging = false));
  canvas.addEventListener('pointerleave', () => (dragging = false));
  canvas.addEventListener('pointermove', (e) => {
    const rect = canvas.getBoundingClientRect();
    pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

    if (dragging) {
      velX = (e.clientX - lastX) * 0.0004;
      velY = (e.clientY - lastY) * 0.0004;
      group.rotation.y += (e.clientX - lastX) * 0.006;
      group.rotation.x += (e.clientY - lastY) * 0.006;
      lastX = e.clientX;
      lastY = e.clientY;
    }
  });
  canvas.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault();
      targetZoom = Math.min(16, Math.max(5, targetZoom + e.deltaY * 0.01));
    },
    { passive: false }
  );

  const resize = () => {
    const w = wrap.clientWidth;
    const h = wrap.clientHeight;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, window.innerWidth < 768 ? 1.5 : 2));
    renderer.setSize(w, h, false);
  };
  resize();
  new ResizeObserver(resize).observe(wrap);

  let t = 0;
  let animationFrame: number | undefined;
  let inViewport = false;
  const updateAnimation = () => {
    if (inViewport && document.visibilityState === 'visible') {
      if (animationFrame === undefined) animationFrame = requestAnimationFrame(animate);
    } else if (animationFrame !== undefined) {
      cancelAnimationFrame(animationFrame);
      animationFrame = undefined;
      tooltip.classList.add('hidden');
      document.body.style.cursor = '';
    }
  };

  function animate() {
    t += 0.016;
    if (!dragging) {
      group.rotation.y += velX;
      group.rotation.x += velY;
      velX = Math.abs(velX) > 0.0022 ? velX : 0.0022;
      velY *= 0.96;
    }
    camera.position.z += (targetZoom - camera.position.z) * 0.08;

    for (const mesh of meshes) {
      const d = mesh.userData as { base: Vector3; phase: number };
      mesh.position.set(
        d.base.x + Math.sin(t * 0.8 + d.phase) * 0.12,
        d.base.y + Math.cos(t * 0.6 + d.phase) * 0.12,
        d.base.z
      );
    }

    raycaster.setFromCamera(pointer, camera);
    const hit = raycaster.intersectObjects(meshes)[0]?.object as Mesh | undefined;
    if (hit !== hovering) {
      hovering = hit ?? null;
      if (hit) {
        const d = hit.userData as { label: string; severity: string };
        tooltip.textContent = `${d.label} · ${d.severity}`;
        tooltip.classList.remove('hidden');
        document.body.style.cursor = 'pointer';
      } else {
        tooltip.classList.add('hidden');
        document.body.style.cursor = '';
      }
    }
    if (hit) {
      const rect = wrap.getBoundingClientRect();
      tooltip.style.left = `${pointer.x * rect.width * 0.5 + rect.width / 2 - tooltip.offsetWidth / 2}px`;
      tooltip.style.top = `${-pointer.y * rect.height * 0.5 + rect.height / 2 - 40}px`;
    }

    renderer.render(scene, camera);
    animationFrame = requestAnimationFrame(animate);
  }

  const visibilityObserver = new IntersectionObserver(([entry]) => {
    inViewport = entry.isIntersecting;
    updateAnimation();
  });
  visibilityObserver.observe(wrap);
  document.addEventListener('visibilitychange', updateAnimation);
}
