import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { BenchGeometryModel } from '../../types/workbench';
import type { ProjectCuttingSummary } from '../../utils/cuttingGroups';
import { createGuideSceneContext, GuideSceneContext } from './guideScenes/guideSceneTypes';
import { buildGuidePhase0to3 } from './guideScenes/guidePhases0to3';
import { buildGuidePhase4to8 } from './guideScenes/guidePhases4to8';

interface ExecutionLiveThreeStageProps {
  model: BenchGeometryModel;
  cutting?: ProjectCuttingSummary;
  activeStepId: string;
  isPlaying: boolean;
}

function clearThreeGroup(g: THREE.Group) {
  while (g.children.length > 0) {
    const c = g.children[0];
    g.remove(c);
    c.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        (obj as THREE.Mesh).geometry?.dispose();
      }
    });
  }
}

export const ExecutionLiveThreeStage: React.FC<ExecutionLiveThreeStageProps> = ({
  model,
  cutting,
  activeStepId,
  isPlaying
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const isPlayingRef = useRef(isPlaying);
  isPlayingRef.current = isPlaying;

  const stageRef = useRef<THREE.Group | null>(null);
  const ctxRef = useRef<GuideSceneContext | null>(null);
  const activeObjRef = useRef<THREE.Group | null>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#0b111a');

    const { config: cfg } = model;
    const L = cfg.tableLengthMm / 1000;
    const D = cfg.tableDepthMm / 1000;
    const H = cfg.workingHeightMm / 1000;
    const maxSpan = Math.max(L, D * 1.4, H * 1.8, 2.0);
    const camDist = maxSpan * 1.95;

    const w = Math.max(1, container.clientWidth);
    const h = Math.max(1, container.clientHeight);
    const camera = new THREE.PerspectiveCamera(38, w / h, 0.05, 40);
    camera.position.set(0.15, camDist * 0.24, camDist);
    camera.lookAt(0, -0.05, 0);

    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setSize(w, h);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    container.appendChild(renderer.domElement);

    scene.add(new THREE.AmbientLight(0xffffff, 0.65));
    scene.add(new THREE.HemisphereLight(0xe0f2fe, 0x1e293b, 0.6));
    const keyLight = new THREE.DirectionalLight(0xfffbeb, 1.45);
    keyLight.position.set(3.5, 5.0, 4.0);
    scene.add(keyLight);
    const rimLight = new THREE.DirectionalLight(0x38bdf8, 0.45);
    rimLight.position.set(-3.0, 2.0, -2.0);
    scene.add(rimLight);

    scene.add(new THREE.GridHelper(14, 28, '#1e3a5f', '#111c2d').translateY(-H / 2 - 0.12));

    const stageGroup = new THREE.Group();
    stageGroup.position.set(0.25, 0.05, 0);
    scene.add(stageGroup);

    stageRef.current = stageGroup;
    ctxRef.current = createGuideSceneContext(model, cutting);

    let rafId = 0;
    let angle = 0.45;
    let lastTime = performance.now();

    const animate = () => {
      rafId = requestAnimationFrame(animate);
      const now = performance.now();
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      const activeObj = activeObjRef.current;
      if (activeObj?.userData?.noAutoRotate) {
        if (isPlayingRef.current) {
          angle = Math.sin(now * 0.0007) * 0.55;
        }
      } else if (isPlayingRef.current) {
        angle += dt * 0.36;
      }
      stageGroup.rotation.set(0.2, angle, 0);

      if (activeObj) {
        const tWave = (Math.sin(now * 0.0022) + 1) * 0.5;
        activeObj.children.forEach((child) => {
          const anim = child.userData.animType as string | undefined;
          if (anim === 'float' && typeof child.userData.baseY === 'number') {
            child.position.y =
              child.userData.baseY + Math.sin(now * 0.002 + (child.userData.floatIdx ?? 0)) * 0.022;
          } else if (anim === 'pressTop' && typeof child.userData.baseY === 'number') {
            child.position.y = child.userData.baseY + (1 - tWave) * 0.18;
          } else if (anim === 'foldLeg') {
            const xSign = (child.userData.xSign as number) || 1;
            child.rotation.z = -xSign * tWave * (Math.PI / 2);
          } else if (anim === 'flipCaster') {
            const dir = (child.userData.inwardDir as number) || 1;
            child.rotation.z = dir * tWave * Math.PI;
          } else if (anim === 'animateFlipCasters' && Array.isArray(child.userData.flipCasters)) {
            for (const fc of child.userData.flipCasters as Array<{ pivot: THREE.Group; inwardDir: number }>) {
              fc.pivot.rotation.z = fc.inwardDir * tWave * Math.PI;
            }
          } else if (anim === 'tiltCycle') {
            child.rotation.x = tWave * 0.45;
          } else if (anim === 'wallFoldCycle') {
            const u = child.userData.foldDir === 1 ? 1 - tWave : tWave;
            child.rotation.x = -u * (Math.PI / 2);
          } else if (anim === 'slideShelf' && typeof child.userData.baseZ === 'number') {
            child.position.z = child.userData.baseZ + (1 - tWave) * 0.38;
          } else if (anim === 'pulse') {
            const sc = 1 + Math.sin(now * 0.006) * 0.14;
            child.scale.setScalar(sc);
          } else if (anim === 'orbitalSand') {
            const rx = (child.userData.rangeX as number) || 0.6;
            const rz = (child.userData.rangeZ as number) || 0.28;
            child.position.x = Math.sin(now * 0.0022) * rx;
            child.position.z = Math.cos(now * 0.0033) * rz;
          } else if (anim === 'sawPass') {
            const bx = (child.userData.baseX as number) ?? 0;
            const rx = (child.userData.rangeX as number) || 0.65;
            child.position.x = bx + Math.sin(now * 0.002) * rx;
            const blade = child.userData.blade as THREE.Object3D | undefined;
            if (blade) blade.rotation.z -= dt * 18;
          } else if (anim === 'routerPass') {
            const bx = (child.userData.baseX as number) ?? 0;
            const bz = (child.userData.baseZ as number) ?? 0;
            const rx = (child.userData.rangeX as number) || 0.28;
            const rz = (child.userData.rangeZ as number) || 0.16;
            child.position.x = bx + Math.cos(now * 0.0026) * rx;
            child.position.z = bz + Math.sin(now * 0.0026) * rz;
            const bit = child.userData.bit as THREE.Object3D | undefined;
            if (bit) bit.rotation.y += dt * 24;
          }
        });
      }

      renderer.render(scene, camera);
    };

    animate();

    const ro = new ResizeObserver(() => {
      const nw = Math.max(1, container.clientWidth);
      const nh = Math.max(1, container.clientHeight);
      camera.aspect = nw / nh;
      camera.updateProjectionMatrix();
      renderer.setSize(nw, nh);
    });
    ro.observe(container);

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      clearThreeGroup(stageGroup);
      stageRef.current = null;
      ctxRef.current = null;
      activeObjRef.current = null;
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [model]);

  // Atualiza a geometria sempre que o passo mudar ou quando os módulos de cena atualizarem via HMR
  useEffect(() => {
    const stageGroup = stageRef.current;
    const ctx = ctxRef.current;
    if (!stageGroup || !ctx) return;

    clearThreeGroup(stageGroup);
    ctx.cutting = cutting;
    const nextObj = buildGuidePhase0to3(ctx, activeStepId) ?? buildGuidePhase4to8(ctx, activeStepId);
    activeObjRef.current = nextObj;
    if (nextObj) {
      stageGroup.add(nextObj);
    }
  }, [activeStepId, model, cutting]);

  return <div ref={containerRef} style={{ width: '100%', height: '100%' }} />;
};
