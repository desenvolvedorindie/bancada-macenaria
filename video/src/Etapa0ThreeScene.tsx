import React, { useMemo } from 'react';
import { interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import * as THREE from 'three';

interface Props {
  activeSegmentId: string;
  segmentLocalFrame: number;
}

export const Etapa0ThreeScene: React.FC<Props> = ({ activeSegmentId, segmentLocalFrame }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const slowSpin = frame * 0.012;
  const enter = spring({ frame: segmentLocalFrame, fps, config: { damping: 16, stiffness: 120 } });

  const woodMat = useMemo(
    () => new THREE.MeshStandardMaterial({ color: '#d4b483', roughness: 0.65, metalness: 0.05 }),
    []
  );
  const darkWoodMat = useMemo(
    () => new THREE.MeshStandardMaterial({ color: '#b58d58', roughness: 0.72, metalness: 0.05 }),
    []
  );
  const steelMat = useMemo(
    () => new THREE.MeshStandardMaterial({ color: '#94a3b8', roughness: 0.3, metalness: 0.8 }),
    []
  );
  const wheelMat = useMemo(
    () => new THREE.MeshStandardMaterial({ color: '#ea580c', roughness: 0.45, metalness: 0.15 }),
    []
  );
  const accentMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#38bdf8',
        emissive: '#0284c7',
        emissiveIntensity: 0.45,
        roughness: 0.3,
        metalness: 0.4
      }),
    []
  );

  // Posição da bancada no centro-direita para deixar o lado esquerdo livre para o card de texto
  const basePos: [number, number, number] = [0.65, -0.35, 0];

  return (
    <>
      <color attach="background" args={['#0b111a']} />
      <ambientLight intensity={0.65} />
      <hemisphereLight args={['#e0f2fe', '#1e293b', 0.6]} />
      <directionalLight position={[3.5, 5.0, 4.0]} intensity={1.5} castShadow />
      <directionalLight position={[-3.0, 2.0, -2.0]} intensity={0.45} color="#38bdf8" />

      {/* Grade de piso */}
      <gridHelper args={[12, 24, '#1e3a5f', '#111c2d']} position={[0, -0.85, 0]} />

      {/* INTRO: Bancada completa girando */}
      {activeSegmentId === 'intro' && (
        <group position={basePos} rotation={[0.18, slowSpin + 0.45, 0]} scale={0.9 + 0.1 * enter}>
          {/* Tampo */}
          <mesh position={[0, 0.45, 0]} material={woodMat}>
            <boxGeometry args={[2.2, 0.036, 1.1]} />
          </mesh>
          {/* Quadro estrutural */}
          <mesh position={[0, 0.35, 0.52]} material={darkWoodMat}>
            <boxGeometry args={[2.15, 0.16, 0.025]} />
          </mesh>
          <mesh position={[0, 0.35, -0.52]} material={darkWoodMat}>
            <boxGeometry args={[2.15, 0.16, 0.025]} />
          </mesh>
          <mesh position={[-1.06, 0.35, 0]} material={darkWoodMat}>
            <boxGeometry args={[0.025, 0.16, 1.07]} />
          </mesh>
          <mesh position={[1.06, 0.35, 0]} material={darkWoodMat}>
            <boxGeometry args={[0.025, 0.16, 1.07]} />
          </mesh>
          {/* Pernas */}
          {[
            [-0.95, 0, -0.45],
            [-0.95, 0, 0.45],
            [0.95, 0, -0.45],
            [0.95, 0, 0.45]
          ].map((p, i) => (
            <mesh key={i} position={[p[0], -0.02, p[2]]} material={woodMat}>
              <boxGeometry args={[0.06, 0.78, 0.06]} />
            </mesh>
          ))}
          {/* Prateleira inferior */}
          <mesh position={[0, -0.22, 0]} material={darkWoodMat}>
            <boxGeometry args={[1.95, 0.022, 0.92]} />
          </mesh>
          {/* Rodízios */}
          {[
            [-0.95, -0.44, -0.45],
            [-0.95, -0.44, 0.45],
            [0.95, -0.44, -0.45],
            [0.95, -0.44, 0.45]
          ].map((p, i) => (
            <mesh key={i} position={[p[0], p[1], p[2]]} rotation={[0, 0, Math.PI / 2]} material={wheelMat}>
              <cylinderGeometry args={[0.04, 0.04, 0.032, 16]} />
            </mesh>
          ))}
        </group>
      )}

      {/* PASSO 1: Dimensões & Bounding Box */}
      {activeSegmentId === 'f0-1' && (
        <group position={basePos} rotation={[0.24, slowSpin * 0.8 + 0.5, 0]}>
          <mesh position={[0, 0.45, 0]} material={woodMat}>
            <boxGeometry args={[2.2, 0.036, 1.1]} />
          </mesh>
          {/* Caixa wireframe de cota */}
          <mesh position={[0, 0.02, 0]} scale={enter}>
            <boxGeometry args={[2.26, 0.9, 1.16]} />
            <meshBasicMaterial color="#38bdf8" wireframe transparent opacity={0.48} />
          </mesh>
          {/* Barras luminosas de cota (Comprimento, Profundidade, Altura) */}
          <mesh
            position={[0, 0.56, 0.62]}
            scale={[interpolate(enter, [0, 1], [0.05, 1]), 1, 1]}
            material={accentMat}
          >
            <boxGeometry args={[2.2, 0.022, 0.022]} />
          </mesh>
          <mesh
            position={[1.18, 0.56, 0]}
            scale={[1, 1, interpolate(enter, [0, 1], [0.05, 1])]}
            material={accentMat}
          >
            <boxGeometry args={[0.022, 0.022, 1.1]} />
          </mesh>
          <mesh
            position={[1.18, 0.02, 0.62]}
            scale={[1, interpolate(enter, [0, 1], [0.05, 1]), 1]}
            material={accentMat}
          >
            <boxGeometry args={[0.022, 0.9, 0.022]} />
          </mesh>
        </group>
      )}

      {/* PASSO 2: Chapas explodidas flutuando */}
      {activeSegmentId === 'f0-2' && (
        <group position={basePos} rotation={[0.22, slowSpin * 0.9 + 0.3, 0]}>
          {[
            { y: 0.42, size: [2.2, 0.028, 1.1] as [number, number, number], mat: woodMat, delay: 0 },
            { y: 0.22, size: [2.15, 0.024, 0.16] as [number, number, number], mat: darkWoodMat, delay: 0.15 },
            { y: 0.06, size: [2.15, 0.024, 0.16] as [number, number, number], mat: darkWoodMat, delay: 0.3 },
            { y: -0.12, size: [1.95, 0.02, 0.9] as [number, number, number], mat: woodMat, delay: 0.45 },
            { y: -0.32, size: [2.2, 0.022, 0.55] as [number, number, number], mat: darkWoodMat, delay: 0.6 }
          ].map((sheet, idx) => {
            const floatY = Math.sin(frame * 0.06 + idx) * 0.025;
            const s = interpolate(enter, [0, 1], [0.6, 1]);
            return (
              <mesh key={idx} position={[0, sheet.y + floatY, 0]} scale={[s, 1, s]} material={sheet.mat}>
                <boxGeometry args={sheet.size} />
              </mesh>
            );
          })}
        </group>
      )}

      {/* PASSO 3: Kit de ferragens (4 rodízios + dobradiças + trincos) */}
      {activeSegmentId === 'f0-3' && (
        <group position={[0.65, -0.15, 0]} rotation={[0.28, slowSpin * 1.4, 0]} scale={1.15 * enter}>
          {/* Base expositora */}
          <mesh position={[0, -0.18, 0]} material={darkWoodMat}>
            <cylinderGeometry args={[0.95, 0.98, 0.04, 32]} />
          </mesh>
          {/* 4 Rodízios */}
          {[0, 1, 2, 3].map((i) => {
            const ang = (i * Math.PI) / 2 + 0.4;
            const r = 0.55;
            return (
              <group key={i} position={[Math.cos(ang) * r, -0.02, Math.sin(ang) * r]}>
                <mesh position={[0, 0.09, 0]} material={steelMat}>
                  <boxGeometry args={[0.14, 0.015, 0.14]} />
                </mesh>
                <mesh rotation={[0, 0, Math.PI / 2]} material={wheelMat}>
                  <cylinderGeometry args={[0.09, 0.09, 0.06, 20]} />
                </mesh>
              </group>
            );
          })}
          {/* Dobradiças / Fechos centrais */}
          {[-0.18, 0.18].map((x, idx) => (
            <mesh key={idx} position={[x, -0.06, 0]} material={steelMat}>
              <boxGeometry args={[0.16, 0.08, 0.12]} />
            </mesh>
          ))}
        </group>
      )}
    </>
  );
};
