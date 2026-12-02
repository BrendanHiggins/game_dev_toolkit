import { onMount, onCleanup, createEffect, createSignal, For } from 'solid-js';
import * as THREE from 'three';

export interface MeshViewerProps {
  diffuseCanvas?: () => HTMLCanvasElement | null;
  normalCanvas?: () => HTMLCanvasElement | null;
  repeat?: number;
  class?: string;
}

export type MeshShape = 'cube' | 'sphere' | 'plane' | 'cylinder';

export function MeshViewer(props: MeshViewerProps) {
  let containerRef: HTMLDivElement | undefined;
  let renderer: THREE.WebGLRenderer | undefined;
  let scene: THREE.Scene | undefined;
  let camera: THREE.PerspectiveCamera | undefined;
  let mesh: THREE.Mesh | undefined;
  let diffuseTex: THREE.CanvasTexture | undefined;
  let normalTex: THREE.CanvasTexture | undefined;
  let animationId: number | undefined;

  const [shape, setShape] = createSignal<MeshShape>('cube');
  const [autoRotate, setAutoRotate] = createSignal(true);
  const [roughness, setRoughness] = createSignal(0.4);
  const [metalness, setMetalness] = createSignal(0.1);

  let isDragging = false;
  let prevMouseX = 0;
  let prevMouseY = 0;

  const createGeometry = (s: MeshShape) => {
    switch (s) {
      case 'sphere':
        return new THREE.SphereGeometry(1.6, 64, 48);
      case 'plane':
        return new THREE.PlaneGeometry(3.0, 3.0, 32, 32);
      case 'cylinder':
        return new THREE.CylinderGeometry(1.2, 1.2, 2.6, 48);
      case 'cube':
      default:
        return new THREE.BoxGeometry(2.2, 2.2, 2.2);
    }
  };

  const updateMaterial = () => {
    if (!mesh) return;

    const diffSrc = props.diffuseCanvas?.();
    const normSrc = props.normalCanvas?.();
    const rep = props.repeat || 1;

    if (diffuseTex) diffuseTex.dispose();
    if (normalTex) normalTex.dispose();

    if (diffSrc) {
      diffuseTex = new THREE.CanvasTexture(diffSrc);
      diffuseTex.wrapS = THREE.RepeatWrapping;
      diffuseTex.wrapT = THREE.RepeatWrapping;
      diffuseTex.repeat.set(rep, rep);
      diffuseTex.colorSpace = THREE.SRGBColorSpace;
    } else {
      diffuseTex = undefined;
    }

    if (normSrc) {
      normalTex = new THREE.CanvasTexture(normSrc);
      normalTex.wrapS = THREE.RepeatWrapping;
      normalTex.wrapT = THREE.RepeatWrapping;
      normalTex.repeat.set(rep, rep);
    } else {
      normalTex = undefined;
    }

    const material = new THREE.MeshStandardMaterial({
      color: diffuseTex ? 0xffffff : 0x8899aa,
      map: diffuseTex || null,
      normalMap: normalTex || null,
      normalScale: new THREE.Vector2(1, 1),
      roughness: roughness(),
      metalness: metalness(),
      side: THREE.DoubleSide,
    });

    mesh.material = material;
  };

  const updateGeometry = () => {
    if (!mesh) return;
    mesh.geometry.dispose();
    mesh.geometry = createGeometry(shape());
  };

  onMount(() => {
    if (!containerRef) return;

    const width = containerRef.clientWidth || 500;
    const height = containerRef.clientHeight || 400;

    scene = new THREE.Scene();
    camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 100);
    camera.position.set(0, 0, 5.5);

    // Lighting setup
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.8);
    scene.add(ambientLight);

    const dirLight1 = new THREE.DirectionalLight(0xfff2e0, 2.0);
    dirLight1.position.set(4, 5, 4);
    scene.add(dirLight1);

    const dirLight2 = new THREE.DirectionalLight(0x70a0ff, 1.0);
    dirLight2.position.set(-4, -2, -3);
    scene.add(dirLight2);

    // Initial mesh
    const geom = createGeometry(shape());
    const mat = new THREE.MeshStandardMaterial({ color: 0x8899aa, roughness: 0.4, metalness: 0.1 });
    mesh = new THREE.Mesh(geom, mat);
    scene.add(mesh);

    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(window.devicePixelRatio);
    renderer.setSize(width, height);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    containerRef.appendChild(renderer.domElement);

    // Drag interaction
    const onMouseDown = (e: MouseEvent) => {
      isDragging = true;
      prevMouseX = e.clientX;
      prevMouseY = e.clientY;
    };

    const onMouseMove = (e: MouseEvent) => {
      if (!isDragging || !mesh) return;
      const deltaX = e.clientX - prevMouseX;
      const deltaY = e.clientY - prevMouseY;
      mesh.rotation.y += deltaX * 0.01;
      mesh.rotation.x += deltaY * 0.01;
      prevMouseX = e.clientX;
      prevMouseY = e.clientY;
    };

    const onMouseUp = () => {
      isDragging = false;
    };

    const onWheel = (e: WheelEvent) => {
      if (!camera) return;
      e.preventDefault();
      camera.position.z = THREE.MathUtils.clamp(camera.position.z + e.deltaY * 0.005, 2.0, 10.0);
    };

    containerRef.addEventListener('mousedown', onMouseDown);
    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', onMouseUp);
    containerRef.addEventListener('wheel', onWheel, { passive: false });

    const onResize = () => {
      if (!containerRef || !renderer || !camera) return;
      const w = containerRef.clientWidth;
      const h = containerRef.clientHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };

    const resizeObserver = new ResizeObserver(() => onResize());
    resizeObserver.observe(containerRef);

    const animate = () => {
      animationId = requestAnimationFrame(animate);

      if (autoRotate() && !isDragging && mesh) {
        mesh.rotation.y += 0.008;
      }

      renderer?.render(scene!, camera!);
    };

    animate();
    updateMaterial();

    onCleanup(() => {
      cancelAnimationFrame(animationId!);
      resizeObserver.disconnect();
      containerRef?.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
      containerRef?.removeEventListener('wheel', onWheel);
      renderer?.dispose();
      diffuseTex?.dispose();
      normalTex?.dispose();
    });
  });

  createEffect(() => {
    props.diffuseCanvas?.();
    props.normalCanvas?.();
    props.repeat;
    roughness();
    metalness();
    updateMaterial();
  });

  createEffect(() => {
    shape();
    updateGeometry();
  });

  return (
    <div class={`relative w-full h-full min-h-[300px] overflow-hidden select-none bg-[#1e2022] ${props.class || ''}`}>
      <div ref={containerRef} class="w-full h-full cursor-grab active:cursor-grabbing" />

      {/* 3D Viewport Toolbar Overlay */}
      <div class="absolute top-2 left-2 flex items-center gap-1.5 p-1 bg-[#26282b]/90 backdrop-blur-xs border border-[#1c1d1f] rounded-[3px] z-10 font-mono text-[11px]">
        <For each={['cube', 'sphere', 'plane', 'cylinder'] as MeshShape[]}>
          {(s) => (
            <button
              type="button"
              onClick={() => setShape(s)}
              class={`px-2 py-0.5 rounded-[2px] uppercase transition-colors ${
                shape() === s ? 'bg-[#007acc] text-white font-bold' : 'text-[#8b949e] hover:text-white hover:bg-white/10'
              }`}
            >
              {s}
            </button>
          )}
        </For>
        <div class="h-3 w-px bg-[#1c1d1f] mx-1" />
        <button
          type="button"
          onClick={() => setAutoRotate(!autoRotate())}
          class={`px-2 py-0.5 rounded-[2px] uppercase transition-colors ${
            autoRotate() ? 'bg-emerald-600/30 text-emerald-400 font-bold' : 'text-[#8b949e] hover:text-white'
          }`}
        >
          {autoRotate() ? 'SPIN ON' : 'SPIN OFF'}
        </button>
      </div>

      <div class="absolute bottom-2 left-2 px-2 py-1 bg-black/60 backdrop-blur-xs border border-white/10 rounded-[2px] font-mono text-[10px] text-[#8b949e] pointer-events-none">
        3D MESH VIEW // DRAG TO ROTATE • SCROLL TO ZOOM
      </div>
    </div>
  );
}
