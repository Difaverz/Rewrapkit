import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { createPortal } from 'react-dom';
import {
  ACESFilmicToneMapping, Box3, DirectionalLight, Group, MathUtils, Mesh, MeshStandardMaterial,
  PerspectiveCamera, PMREMGenerator, Quaternion, Scene, SRGBColorSpace, Texture, Vector3, WebGLRenderer,
} from 'three';
import type { BufferGeometry, Material, Object3D, WebGLRenderTarget } from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { CSS3DObject, CSS3DRenderer } from 'three/addons/renderers/CSS3DRenderer.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import './phone3d.css';

const screenName = 'COLOUR_Black_Screen';
const groundName = '__none__'; // the current model has no ground plane
const phoneHeight = 10;
const screenPixelWidth = 390;

function collectResources(root: Object3D) {
  const materials = new Set<Material>();
  const geometries = new Set<BufferGeometry>();
  root.traverse((object) => {
    if (!(object instanceof Mesh)) return;
    geometries.add(object.geometry);
    for (const material of [object.material].flat()) materials.add(material);
  });

  return () => {
    const textures = new Set<Texture>();
    const images = new Set<ImageBitmap>();
    for (const material of materials) {
      for (const value of Object.values(material)) {
        if (value instanceof Texture) textures.add(value);
      }
      material.dispose();
    }
    for (const texture of textures) {
      if (typeof ImageBitmap !== 'undefined' && texture.source.data instanceof ImageBitmap) {
        images.add(texture.source.data);
      }
      texture.dispose();
    }
    for (const image of images) image.close();
    for (const geometry of geometries) geometry.dispose();
  };
}

// Turn the model so its screen faces +Z (the camera) with the camera lenses at the top, whatever the file's axes.
function orientToViewer(body: Group, screen: Mesh) {
  body.updateMatrixWorld(true);
  const normals = screen.geometry.getAttribute('normal');
  const normal = new Vector3();
  const item = new Vector3();
  if (normals) for (let i = 0; i < normals.count; i += 1) normal.add(item.fromBufferAttribute(normals, i));
  if (normal.lengthSq() === 0) return;
  normal.transformDirection(screen.matrixWorld);
  body.quaternion.premultiply(new Quaternion().setFromUnitVectors(normal, new Vector3(0, 0, 1)));
  body.updateMatrixWorld(true);

  const zAxis = new Vector3(0, 0, 1);
  const screenSize = new Box3().setFromObject(screen, true).getSize(new Vector3());
  if (screenSize.x > screenSize.y) body.rotateOnWorldAxis(zAxis, Math.PI / 2);
  body.updateMatrixWorld(true);

  const lens = new Box3();
  body.traverse((object) => {
    if (object instanceof Mesh && [object.material].flat().some(({ name }) => /lens/i.test(name))) lens.expandByObject(object, true);
  });
  const centre = new Box3().setFromObject(body, true).getCenter(new Vector3());
  if (!lens.isEmpty() && lens.getCenter(new Vector3()).y < centre.y) body.rotateOnWorldAxis(zAxis, Math.PI);
  body.updateMatrixWorld(true);
}

function preparePhone(model: Object3D, matte: MeshStandardMaterial) {
  const body = new Group();
  body.add(model);

  const screenMeshes: Mesh[] = [];
  const groundMeshes: Mesh[] = [];
  body.traverse((object) => {
    if (!(object instanceof Mesh)) return;
    const materials: Material[] = [object.material].flat();
    if (materials.some(({ name }) => name === groundName)) {
      groundMeshes.push(object);
      return;
    }
    if (materials.some(({ name }) => name === screenName)) screenMeshes.push(object);
    const replacement = materials.map((material) => material.name === screenName ? matte : material);
    object.material = Array.isArray(object.material) ? replacement : replacement[0];
  });
  for (const mesh of groundMeshes) mesh.removeFromParent();
  if (screenMeshes.length) orientToViewer(body, screenMeshes[0]);

  body.updateMatrixWorld(true);
  const original = new Box3().setFromObject(body, true);
  const height = original.getSize(new Vector3()).y;
  if (!screenMeshes.length || !Number.isFinite(height) || height <= 0) throw new Error('Invalid phone model');

  const scale = phoneHeight / height;
  body.position.copy(original.getCenter(new Vector3())).multiplyScalar(-scale);
  body.scale.setScalar(scale);
  body.updateMatrixWorld(true);

  const screen = new Box3();
  for (const mesh of screenMeshes) screen.expandByObject(mesh, true);
  const size = screen.getSize(new Vector3());
  if (!Number.isFinite(size.x + size.y + size.z) || size.x <= 0 || size.y <= 0) {
    throw new Error('Invalid screen geometry');
  }
  return { body, screen, size, bounds: new Box3().setFromObject(body, true).getSize(new Vector3()) };
}

interface Phone3DProps {
  /** Share of the host height the phone body fills (when height-limited). */
  fill?: number;
  children: ReactNode;
  className?: string;
}

/** The 3D phone's screen: its height as a share of the phone body, and width/height. Updated when the model loads. */
export const phoneScreen = { heightOfBody: 0.967, aspect: 0.46 };

let modelBuffer: Promise<ArrayBuffer> | null = null;
const modelUrl = () => new URL(`${import.meta.env.BASE_URL}models/iphone.glb`, document.baseURI);

/** Starts downloading the phone model once; later Phone3D mounts reuse the bytes. Call early (app start). */
export function preloadPhoneModel(onProgress?: (share: number) => void): Promise<ArrayBuffer> {
  modelBuffer ??= fetch(modelUrl())
    .then(async (response) => {
      if (!response.ok) throw new Error('Could not load the phone model');
      const total = Number(response.headers.get('content-length')) || 0;
      if (!response.body || !total || !onProgress) return response.arrayBuffer();
      // Stream the body so the loading screen can show real progress (capped: compressed lengths can be smaller).
      const reader = response.body.getReader();
      const chunks: Uint8Array<ArrayBuffer>[] = [];
      let received = 0;
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        chunks.push(value);
        received += value.length;
        onProgress(Math.min(received / total, 1));
      }
      return new Blob(chunks).arrayBuffer();
    })
    .catch((error: unknown) => {
      modelBuffer = null;
      throw error;
    });
  return modelBuffer;
}

export function Phone3D({ children, className, fill = 0.85 }: Phone3DProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const fallbackRef = useRef<HTMLDivElement>(null);
  const layersRef = useRef<HTMLDivElement>(null);
  const [screenElement] = useState(() => {
    const element = document.createElement('div');
    element.className = 'phone-3d__screen';
    return element;
  });

  useEffect(() => {
    if (!hostRef.current || !fallbackRef.current || !layersRef.current) return;
    const host: HTMLDivElement = hostRef.current;
    const fallback: HTMLDivElement = fallbackRef.current;
    const layers: HTMLDivElement = layersRef.current;

    const canvas = document.createElement('canvas');
    const scene = new Scene();
    const pivot = new Group();
    const camera = new PerspectiveCamera(28, 1, 0.1, 100);
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const keyLight = new DirectionalLight('#fff8ee', 2);
    keyLight.position.set(-5, 8, 10);
    scene.add(pivot, keyLight);

    const abort = new AbortController();
    const matte = new MeshStandardMaterial({ color: '#0a0a0b', roughness: 1, metalness: 0 });
    let webgl: WebGLRenderer | undefined;
    let css: CSS3DRenderer | undefined;
    let environment: WebGLRenderTarget | undefined;
    let screenObject: CSS3DObject | undefined;
    let releaseModel: (() => void) | undefined;
    let dimensions: Vector3 | undefined;
    let frame = 0;
    let targetX = 0;
    let targetY = 0;
    let disposed = false;

    function showFallback() {
      host.classList.remove('is-ready');
      screenObject?.removeFromParent();
      screenElement.removeAttribute('style');
      fallback.append(screenElement);
      fallback.hidden = false;
      layers.hidden = true;
    }

    function stopLoop() {
      cancelAnimationFrame(frame);
      frame = 0;
    }

    function teardown() {
      if (disposed) return;
      disposed = true;
      abort.abort();
      stopLoop();
      observer.disconnect();
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('blur', resetPivot);
      document.documentElement.removeEventListener('pointerleave', resetPivot);
      document.removeEventListener('visibilitychange', resize);
      motion.removeEventListener('change', onMotionChange);
      canvas.removeEventListener('webglcontextlost', teardown);
      showFallback();
      pivot.clear();
      releaseModel?.();
      environment?.dispose();
      matte.dispose();
      webgl?.dispose();
      webgl?.forceContextLoss();
      layers.replaceChildren();
    }

    function draw() {
      if (!dimensions || disposed || document.hidden) return;
      try {
        webgl?.render(scene, camera);
        css?.render(scene, camera);
      } catch {
        teardown();
      }
    }

    function tick() {
      frame = 0;
      if (disposed || document.hidden || !dimensions || motion.matches) return;
      pivot.rotation.x = MathUtils.lerp(pivot.rotation.x, targetX, 0.08);
      pivot.rotation.y = MathUtils.lerp(pivot.rotation.y, targetY, 0.08);
      draw();
      if (!disposed) frame = requestAnimationFrame(tick);
    }

    function renderIfVisible() {
      if (document.hidden || motion.matches) stopLoop();
      if (document.hidden || !dimensions || disposed) return;
      draw();
      if (!disposed && !motion.matches && !frame) frame = requestAnimationFrame(tick);
    }

    function resize() {
      if (!dimensions || disposed) return;
      const width = Math.max(host.clientWidth, 1);
      const height = Math.max(host.clientHeight, 1);
      camera.aspect = width / height;
      const tangent = Math.tan(MathUtils.degToRad(camera.fov / 2));
      camera.position.z = Math.max(
        dimensions.y / (2 * fill * tangent),
        dimensions.x / (2 * fill * tangent * camera.aspect),
      ) + dimensions.z / 2;
      camera.updateProjectionMatrix();
      webgl?.setSize(width, height);
      css?.setSize(width, height);
      renderIfVisible();
    }

    function resetPivot() {
      targetX = 0;
      targetY = 0;
    }

    function onMotionChange() {
      if (motion.matches) {
        resetPivot();
        pivot.rotation.set(0, 0, 0);
      }
      renderIfVisible();
    }

    function onPointerMove(event: PointerEvent) {
      if (motion.matches || event.pointerType === 'touch') return;
      const rect = host.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const nx = MathUtils.clamp((event.clientX - rect.left) / rect.width * 2 - 1, -1, 1);
      const ny = MathUtils.clamp((event.clientY - rect.top) / rect.height * 2 - 1, -1, 1);
      targetY = MathUtils.degToRad(nx * 14);
      targetX = MathUtils.degToRad(ny * 8);
    }

    const observer = new ResizeObserver(resize);

    async function initialize() {
      try {
        const context = canvas.getContext('webgl2', { alpha: true, antialias: true });
        if (!context) {
          teardown();
          return;
        }
        webgl = new WebGLRenderer({ canvas, context, alpha: true, antialias: true });
        webgl.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
        webgl.outputColorSpace = SRGBColorSpace;
        webgl.toneMapping = ACESFilmicToneMapping;
        canvas.addEventListener('webglcontextlost', teardown, { once: true });
        css = new CSS3DRenderer();
        css.domElement.className = 'phone-3d__dom-layer';

        const url = modelUrl();
        const buffer = await preloadPhoneModel();
        if (disposed) return;
        const { scene: model } = await new GLTFLoader().parseAsync(buffer, new URL('.', url).href);
        const release = collectResources(model);
        if (disposed) {
          release();
          return;
        }
        releaseModel = release;
        const { body, screen, size, bounds } = preparePhone(model, matte);
        dimensions = bounds;

        const room = new RoomEnvironment();
        const generator = new PMREMGenerator(webgl);
        try {
          environment = generator.fromScene(room, 0.04);
          scene.environment = environment.texture;
        } finally {
          room.dispose();
          generator.dispose();
        }

        // The screen mesh includes the black bezel: inset the live content so the bezel stays visible.
        const contentWidth = size.x * 0.995;
        const contentHeight = size.y * 0.997;
        phoneScreen.heightOfBody = contentHeight / bounds.y;
        phoneScreen.aspect = contentWidth / contentHeight;
        screenElement.style.width = `${screenPixelWidth}px`;
        screenElement.style.height = `${screenPixelWidth * contentHeight / contentWidth}px`;
        screenObject = new CSS3DObject(screenElement);
        screenObject.position.copy(screen.getCenter(new Vector3()));
        screenObject.position.z = screen.max.z + size.y * 0.001;
        screenObject.scale.setScalar(contentWidth / screenPixelWidth);
        pivot.add(body, screenObject);
        layers.append(canvas, css.domElement);

        if (!document.hidden) {
          resize();
          if (disposed) return;
        }
        fallback.hidden = true;
        layers.hidden = false;
        // Fade the finished phone in after its first frame, instead of showing a half-built one.
        requestAnimationFrame(() => {
          if (disposed) return;
          host.classList.add('is-ready');
          window.dispatchEvent(new Event('phone3d-ready'));
        });
        observer.observe(host);
        window.addEventListener('pointermove', onPointerMove, { passive: true });
        window.addEventListener('blur', resetPivot);
        document.documentElement.addEventListener('pointerleave', resetPivot);
        document.addEventListener('visibilitychange', resize);
        motion.addEventListener('change', onMotionChange);
      } catch {
        teardown();
      }
    }

    void initialize();
    return teardown;
  }, [screenElement]);

  return (
    <div ref={hostRef} className={className ? `phone-3d ${className}` : 'phone-3d'}>
      <div ref={fallbackRef} className="phone-3d__fallback" />
      <div ref={layersRef} className="phone-3d__layers" hidden />
      {createPortal(children, screenElement)}
    </div>
  );
}
