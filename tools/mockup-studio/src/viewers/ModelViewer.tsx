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
}

function readCamera(camera: THREE.PerspectiveCamera, controls: OrbitControls): CameraState {
  return {
    position: [camera.position.x, camera.position.y, camera.position.z],
    target: [controls.target.x, controls.target.y, controls.target.z],
    fov: camera.fov,
  };
}

export function ModelViewer({ generation, file, overlay, fileUrl, sharedState, onSharedStateChange }: ViewerProps) {
  const mountRef = useRef<HTMLDivElement>(null);
  const threeRef = useRef<ThreeState | null>(null);
  const sharedRef = useRef(sharedState);
  const changeRef = useRef(onSharedStateChange);
  const urlRef = useRef(fileUrl);
  const appliedRef = useRef("");
  const suppressRef = useRef(false);
  sharedRef.current = sharedState;
  changeRef.current = onSharedStateChange;
  urlRef.current = fileUrl;

  const applyCamera = (state: ThreeState, target: CameraState, serialized: string) => {
    suppressRef.current = true;
    state.camera.position.set(target.position[0], target.position[1], target.position[2]);
    state.camera.fov = target.fov;
    state.camera.updateProjectionMatrix();
    state.controls.target.set(target.target[0], target.target[1], target.target[2]);
    state.controls.update();
    suppressRef.current = false;
    appliedRef.current = serialized;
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

    const state: ThreeState = { renderer, scene, camera, controls, frame: 0 };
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
        const box = new THREE.Box3().setFromObject(gltf.scene);
        const size = box.getSize(new THREE.Vector3());
        const center = box.getCenter(new THREE.Vector3());
        const maxDim = Math.max(size.x, size.y, size.z, 0.001);
        const distance = (maxDim / (2 * Math.tan((camera.fov * Math.PI) / 360))) * 1.8;
        camera.position.set(center.x + distance, center.y + distance * 0.55, center.z + distance);
        camera.near = Math.max(0.001, distance / 100);
        camera.far = distance * 100;
        camera.updateProjectionMatrix();
        controls.target.copy(center);
        controls.update();
        const shared = sharedRef.current?.camera;
        if (shared) applyCamera(state, shared, JSON.stringify(shared));
        else emit();
      },
      undefined,
      (error) => console.error("Failed to load model", error),
    );

    const resize = new ResizeObserver(() => {
      const width = mount.clientWidth;
      const height = mount.clientHeight;
      if (!width || !height) return;
      renderer.setSize(width, height);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
    });
    resize.observe(mount);

    const animate = () => {
      state.frame = requestAnimationFrame(animate);
      controls.update();
      renderer.render(scene, camera);
    };
    animate();

    return () => {
      disposed = true;
      cancelAnimationFrame(state.frame);
      resize.disconnect();
      controls.removeEventListener("change", emit);
      controls.dispose();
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

  useEffect(() => {
    const cameraState = sharedState?.camera;
    const state = threeRef.current;
    if (!cameraState || !state) return;
    const serialized = JSON.stringify(cameraState);
    if (serialized === appliedRef.current) return;
    applyCamera(state, cameraState, serialized);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sharedState?.camera]);

  return (
    <div className="model-viewer" ref={mountRef}>
      {overlay}
    </div>
  );
}

export const model3dPlugin: ViewerPlugin = {
  id: "model3d",
  label: "3D model",
  priority: 50,
  matches: ({ assetType, mediaType }) => assetType === "model3d" || mediaType.includes("gltf"),
  capabilities: { anchorKind: "view", sharedCamera: true },
  Component: ModelViewer,
};