import { useEffect, useRef } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import type { CameraState } from "../protocol";
import type { ViewerPlugin, ViewerProps } from "./types";

interface ThreeState {
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  controls: OrbitControls;
  frame: number;
  pickables: THREE.Mesh[];
  tween: CameraTween | null;
}

interface CameraTween {
  start: number;
  duration: number;
  fromPosition: THREE.Vector3;
  toPosition: THREE.Vector3;
  fromTarget: THREE.Vector3;
  toTarget: THREE.Vector3;
  fromFov: number;
  toFov: number;
}

function readCamera(camera: THREE.PerspectiveCamera, controls: OrbitControls): CameraState {
  return {
    position: [camera.position.x, camera.position.y, camera.position.z],
    target: [controls.target.x, controls.target.y, controls.target.z],
    fov: camera.fov,
  };
}

function easeOutCubic(t: number): number {
  return 1 - Math.pow(1 - t, 3);
}

export function ModelViewer({
  generation,
  file,
  overlay,
  fileUrl,
  sharedState,
  onSharedStateChange,
  annotations,
  numbersById,
  selectedId,
  onSelectAnnotation,
  onRegionDrawn,
  interactive,
  spaceHeld,
  focus,
}: ViewerProps) {
  const mountRef = useRef<HTMLDivElement>(null);
  const threeRef = useRef<ThreeState | null>(null);
  const sharedRef = useRef(sharedState);
  const changeRef = useRef(onSharedStateChange);
  const urlRef = useRef(fileUrl);
  const appliedRef = useRef("");
  const suppressRef = useRef(false);
  const pinRefs = useRef(new Map<string, HTMLButtonElement>());
  const interactiveRef = useRef(interactive);
  const regionRef = useRef(onRegionDrawn);
  const spaceRef = useRef(spaceHeld);
  const annotationsRef = useRef(annotations);
  annotationsRef.current = annotations;
  sharedRef.current = sharedState;
  changeRef.current = onSharedStateChange;
  urlRef.current = fileUrl;
  interactiveRef.current = interactive;
  regionRef.current = onRegionDrawn;
  spaceRef.current = spaceHeld;

  const animateCamera = (state: ThreeState, camera: CameraState, duration = 360) => {
    // Clear residual orbit inertia so the animation settles exactly on the anchor.
    state.controls.enableDamping = false;
    state.tween = {
      start: performance.now(),
      duration,
      fromPosition: state.camera.position.clone(),
      toPosition: new THREE.Vector3(...camera.position),
      fromTarget: state.controls.target.clone(),
      toTarget: new THREE.Vector3(...camera.target),
      fromFov: state.camera.fov,
      toFov: camera.fov,
    };
  };

  const applyCamera = (state: ThreeState, target: CameraState, serialized: string, animate = false) => {
    appliedRef.current = serialized;
    if (animate) {
      animateCamera(state, target);
      return;
    }
    suppressRef.current = true;
    state.camera.position.set(target.position[0], target.position[1], target.position[2]);
    state.camera.fov = target.fov;
    state.camera.updateProjectionMatrix();
    state.controls.target.set(target.target[0], target.target[1], target.target[2]);
    state.controls.update();
    suppressRef.current = false;
  };

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(mount.clientWidth, Math.max(1, mount.clientHeight));
    mount.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(45, mount.clientWidth / Math.max(1, mount.clientHeight), 0.01, 2000);
    camera.position.set(3, 2, 4);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.target.set(0, 0.5, 0);

    scene.add(new THREE.HemisphereLight(0xffffff, 0x444444, 2.2));
    const key = new THREE.DirectionalLight(0xffffff, 2.4);
    key.position.set(4, 6, 5);
    scene.add(key);
    const fill = new THREE.DirectionalLight(0xffffff, 1.2);
    fill.position.set(-5, 2, -4);
    scene.add(fill);
    const grid = new THREE.GridHelper(10, 10, 0x8a8a8a, 0xc9c9c9);
    grid.position.y = -0.001;
    scene.add(grid);

    const state: ThreeState = {
      renderer,
      scene,
      camera,
      controls,
      frame: 0,
      pickables: [],
      tween: null,
    };
    threeRef.current = state;

    const emit = () => {
      if (suppressRef.current) return;
      const cameraState = readCamera(camera, controls);
      const serialized = JSON.stringify(cameraState);
      if (serialized === appliedRef.current) return;
      appliedRef.current = serialized;
      changeRef.current?.({ ...(sharedRef.current ?? {}), camera: cameraState });
    };
    controls.addEventListener("change", emit);

    let disposed = false;
    const loader = new GLTFLoader();
    loader.load(
      urlRef.current(file.path),
      (gltf) => {
        if (disposed) return;
        scene.add(gltf.scene);
        gltf.scene.traverse((child) => {
          const mesh = child as THREE.Mesh;
          if (mesh.isMesh) state.pickables.push(mesh);
        });
        const box = new THREE.Box3().setFromObject(gltf.scene);
        const sphere = box.getBoundingSphere(new THREE.Sphere());
        const distance = (Math.max(sphere.radius, 0.001) / Math.sin((camera.fov * Math.PI) / 360)) * 1.15;
        const direction = new THREE.Vector3(0.65, 0.4, 0.75).normalize().multiplyScalar(distance);
        camera.position.copy(sphere.center).add(direction);
        camera.near = Math.max(0.001, distance / 100);
        camera.far = distance * 100;
        camera.updateProjectionMatrix();
        controls.target.copy(sphere.center);
        controls.update();
        const shared = sharedRef.current?.camera;
        if (shared) applyCamera(state, shared, JSON.stringify(shared));
        else emit();
      },
      undefined,
      (error) => console.error("Failed to load model", error),
    );

    // Click on the model to drop a 3D pin. Orbit drags keep working around it.
    let down: { x: number; y: number; button: number } | null = null;
    const onPointerDown = (event: PointerEvent) => {
      down = { x: event.clientX, y: event.clientY, button: event.button };
    };
    const onPointerUp = (event: PointerEvent) => {
      const start = down;
      down = null;
      if (!start || start.button !== 0 || spaceRef.current || !interactiveRef.current) return;
      if (Math.hypot(event.clientX - start.x, event.clientY - start.y) > 4) return;
      const rect = renderer.domElement.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const ndc = new THREE.Vector2(
        ((event.clientX - rect.left) / rect.width) * 2 - 1,
        -((event.clientY - rect.top) / rect.height) * 2 + 1,
      );
      const raycaster = new THREE.Raycaster();
      raycaster.setFromCamera(ndc, camera);
      const hits = raycaster.intersectObjects(state.pickables, false);
      if (!hits.length) return;
      const hit = hits[0];
      const point = hit.point.clone();
      const world: [number, number, number] = [point.x, point.y, point.z];
      const projected = point.clone().project(camera);
      const cx = Math.min(0.96, Math.max(0.04, projected.x * 0.5 + 0.5));
      const cy = Math.min(0.96, Math.max(0.04, -projected.y * 0.5 + 0.5));
      const size = 0.14;
      const cropRect = {
        x: Math.min(1 - size, Math.max(0, cx - size / 2)),
        y: Math.min(1 - size, Math.max(0, cy - size / 2)),
        w: size,
        h: size,
      };
      const cameraState = readCamera(camera, controls);
      void captureCrop(renderer.domElement, cropRect).then((crop) => {
        regionRef.current?.({
          anchorKind: "view",
          rect: cropRect,
          camera: cameraState,
          world,
          canvas: { width: Math.round(rect.width), height: Math.round(rect.height) },
          mediaSize: { width: Math.round(rect.width), height: Math.round(rect.height) },
          crop,
        });
      });
    };
    renderer.domElement.addEventListener("pointerdown", onPointerDown);
    renderer.domElement.addEventListener("pointerup", onPointerUp);

    const resize = new ResizeObserver(() => {
      const width = mount.clientWidth;
      const height = mount.clientHeight;
      if (!width || !height) return;
      renderer.setSize(width, height);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
    });
    resize.observe(mount);

    const projected = new THREE.Vector3();
    const animate = () => {
      state.frame = requestAnimationFrame(animate);
      if (state.tween) {
        const tween = state.tween;
        const t = Math.min(1, (performance.now() - tween.start) / tween.duration);
        const k = easeOutCubic(t);
        suppressRef.current = true;
        controls.enableDamping = false;
        suppressRef.current = true;
        camera.position.lerpVectors(tween.fromPosition, tween.toPosition, k);
        controls.target.lerpVectors(tween.fromTarget, tween.toTarget, k);
        camera.fov = tween.fromFov + (tween.toFov - tween.fromFov) * k;
        camera.updateProjectionMatrix();
        controls.update();
        suppressRef.current = false;
        if (t >= 1) {
          state.tween = null;
          state.controls.enableDamping = true;
          emit();
        }
      } else {
        controls.update();
      }
      renderer.render(scene, camera);

      // Project world pins every frame so they stay stuck to the mesh.
      const width = mount.clientWidth;
      const height = mount.clientHeight;
      for (const [id, element] of pinRefs.current) {
        const annotation = annotationsRef.current?.find((item) => item.id === id);
        const world = annotation?.anchor.kind === "view" ? annotation.anchor.world : undefined;
        if (!world) {
          element.style.display = "none";
          continue;
        }
        projected.set(world[0], world[1], world[2]).project(camera);
        const visible = projected.z > -1 && projected.z < 1 && Math.abs(projected.x) <= 1.05 && Math.abs(projected.y) <= 1.05;
        if (!visible) {
          element.style.display = "none";
          continue;
        }
        const x = (projected.x * 0.5 + 0.5) * width;
        const y = (-projected.y * 0.5 + 0.5) * height;
        element.style.display = "";
        element.style.transform = `translate(${x}px, ${y}px) translate(-50%, -50%)`;
      }
    };
    animate();

    return () => {
      disposed = true;
      cancelAnimationFrame(state.frame);
      resize.disconnect();
      controls.removeEventListener("change", emit);
      controls.dispose();
      renderer.domElement.removeEventListener("pointerdown", onPointerDown);
      renderer.domElement.removeEventListener("pointerup", onPointerUp);
      renderer.dispose();
      renderer.domElement.remove();
      scene.traverse((child) => {
        const mesh = child as THREE.Mesh;
        if (mesh.geometry) mesh.geometry.dispose();
        const material = mesh.material;
        if (Array.isArray(material)) material.forEach((item) => item.dispose());
        else if (material) material.dispose();
      });
      threeRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [file.path, generation.generationId]);

  // Shared camera in compare mode.
  useEffect(() => {
    const cameraState = sharedState?.camera;
    const state = threeRef.current;
    if (!cameraState || !state) return;
    const serialized = JSON.stringify(cameraState);
    if (serialized === appliedRef.current) return;
    applyCamera(state, cameraState, serialized);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sharedState?.camera]);

  // Focusing a comment smoothly returns the camera to where it was made.
  useEffect(() => {
    if (!focus || !threeRef.current) return;
    const state = threeRef.current;
    if (focus.camera) {
      applyCamera(state, focus.camera, JSON.stringify(focus.camera), true);
    } else if (focus.world) {
      const target = new THREE.Vector3(...focus.world);
      const offset = state.camera.position.clone().sub(state.controls.target);
      const distance = Math.max(0.5, offset.length());
      const direction = offset.lengthSq() > 0.0001 ? offset.normalize() : new THREE.Vector3(0.65, 0.4, 0.75).normalize();
      const cameraState: CameraState = {
        position: [
          target.x + direction.x * distance,
          target.y + direction.y * distance,
          target.z + direction.z * distance,
        ],
        target: [target.x, target.y, target.z],
        fov: state.camera.fov,
      };
      animateCamera(state, cameraState);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focus?.nonce]);

  const worldAnnotations = (annotations ?? []).filter(
    (annotation) => annotation.anchor.kind === "view" && annotation.anchor.world,
  );

  return (
    <div className="model-viewer">
      <div className="model-canvas" ref={mountRef} />
      <div className="model-overlay">
        {overlay}
        {worldAnnotations.map((annotation) => {
          const number = numbersById?.[annotation.id] ?? "";
          return (
            <button
              key={annotation.id}
              type="button"
              ref={(element) => {
                if (element) pinRefs.current.set(annotation.id, element);
                else pinRefs.current.delete(annotation.id);
              }}
              className={`model-pin kind-${annotation.kind} severity-${annotation.severity} status-${annotation.status}${
                selectedId === annotation.id ? " selected" : ""
              }`}
              aria-label={`Annotation ${number}: ${annotation.note || "no note"}`}
              title={annotation.note}
              onClick={(event) => {
                event.stopPropagation();
                onSelectAnnotation?.(annotation.id);
              }}
            >
              <span className="ann-badge">{number}</span>
              {selectedId === annotation.id && (
                <span className="ann-label">{annotation.note || "No note yet"}</span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}

async function captureCrop(
  canvas: HTMLCanvasElement,
  rect: { x: number; y: number; w: number; h: number },
): Promise<Blob | undefined> {
  try {
    const image = await new Promise<HTMLImageElement>((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error("Could not read the canvas"));
      img.src = canvas.toDataURL("image/png");
    });
    const W = image.naturalWidth;
    const H = image.naturalHeight;
    const x = rect.x * W;
    const y = rect.y * H;
    const w = rect.w * W;
    const h = rect.h * H;
    const pad = Math.max(12, Math.max(w, h) * 0.25);
    const left = Math.max(0, Math.floor(x - pad));
    const top = Math.max(0, Math.floor(y - pad));
    const right = Math.min(W, Math.ceil(x + w + pad));
    const bottom = Math.min(H, Math.ceil(y + h + pad));
    const out = document.createElement("canvas");
    out.width = Math.max(1, right - left);
    out.height = Math.max(1, bottom - top);
    const context = out.getContext("2d");
    if (!context) return undefined;
    context.drawImage(image, left, top, out.width, out.height, 0, 0, out.width, out.height);
    return (await new Promise<Blob | null>((resolve) => out.toBlob(resolve, "image/png"))) ?? undefined;
  } catch {
    return undefined;
  }
}

export const model3dPlugin: ViewerPlugin = {
  id: "model3d",
  label: "3D model",
  priority: 50,
  matches: ({ assetType, mediaType }) => assetType === "model3d" || mediaType.includes("gltf"),
  capabilities: { anchorKind: "view", sharedCamera: true, worldPins: true },
  Component: ModelViewer,
};
