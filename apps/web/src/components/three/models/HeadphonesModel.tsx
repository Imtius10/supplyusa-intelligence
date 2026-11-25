"use client";

import React, { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import type { ProductFinish } from "../HeroScene";

interface HeadphonesModelProps {
  finish?: ProductFinish;
  isHovered?: boolean;
  onPointerOver?: () => void;
  onPointerOut?: () => void;
}

export function HeadphonesModel({
  finish = "champagne",
  isHovered = false,
  onPointerOver,
  onPointerOut,
}: HeadphonesModelProps) {
  const groupRef = useRef<THREE.Group>(null);

  const materials = React.useMemo(() => {
    const isChampagne = finish === "champagne";
    const isObsidian = finish === "obsidian";

    return {
      metal: new THREE.MeshStandardMaterial({
        color: isObsidian ? "#C99A52" : isChampagne ? "#D4B483" : "#E0DFDB",
        roughness: 0.22,
        metalness: 0.96,
      }),
      cushion: new THREE.MeshStandardMaterial({
        color: isObsidian ? "#171615" : isChampagne ? "#38332C" : "#D4D2CD",
        roughness: 0.85,
        metalness: 0.05,
      }),
      shell: new THREE.MeshStandardMaterial({
        color: isObsidian ? "#1F1D1A" : isChampagne ? "#F5EFE4" : "#FFFFFF",
        roughness: 0.28,
        metalness: isObsidian ? 0.12 : 0.05,
      }),
    };
  }, [finish]);

  useFrame((_, delta) => {
    if (groupRef.current) {
      // Slow drift only — the orbit itself supplies the primary motion
      groupRef.current.rotation.y -= delta * 0.05;
    }
  });

  return (
    <group
      ref={groupRef}
      onPointerOver={(e) => {
        e.stopPropagation();
        onPointerOver?.();
      }}
      onPointerOut={(e) => {
        e.stopPropagation();
        onPointerOut?.();
      }}
      scale={isHovered ? 1.08 : 1}
      rotation={[0.22, 0.18, -0.12]}
    >
      {/* Headband Arch (Top Half Torus) */}
      <mesh material={materials.metal} position={[0, 0.4, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
        <torusGeometry args={[0.55, 0.035, 16, 48, Math.PI]} />
      </mesh>

      {/* Headband Soft Leather Cushion */}
      <mesh material={materials.cushion} position={[0, 0.42, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
        <torusGeometry args={[0.52, 0.045, 16, 48, Math.PI * 0.7]} />
      </mesh>

      {/* Left Earcup Assembly */}
      <group position={[-0.55, 0.35, 0]} rotation={[0, 0, 0.15]}>
        {/* Telescoping Arm Slider */}
        <mesh material={materials.metal} position={[0, -0.12, 0]} castShadow>
          <cylinderGeometry args={[0.02, 0.02, 0.22, 16]} />
        </mesh>
        {/* Pivot Yoke */}
        <mesh material={materials.metal} position={[0, -0.24, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.07, 0.015, 16, 24, Math.PI]} />
        </mesh>
        {/* Outer Acoustic Earcup Shell */}
        <mesh material={materials.shell} position={[-0.04, -0.28, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
          <cylinderGeometry args={[0.22, 0.22, 0.09, 32]} />
        </mesh>
        {/* Brushed Metal Inlay Medallion */}
        <mesh material={materials.metal} position={[-0.09, -0.28, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.15, 0.15, 0.01, 32]} />
        </mesh>
        {/* Memory Foam Ear Cushion */}
        <mesh material={materials.cushion} position={[0.03, -0.28, 0]} rotation={[0, 0, Math.PI / 2]}>
          <torusGeometry args={[0.16, 0.065, 16, 32]} />
        </mesh>
      </group>

      {/* Right Earcup Assembly */}
      <group position={[0.55, 0.35, 0]} rotation={[0, 0, -0.15]}>
        {/* Telescoping Arm Slider */}
        <mesh material={materials.metal} position={[0, -0.12, 0]} castShadow>
          <cylinderGeometry args={[0.02, 0.02, 0.22, 16]} />
        </mesh>
        {/* Pivot Yoke */}
        <mesh material={materials.metal} position={[0, -0.24, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.07, 0.015, 16, 24, Math.PI]} />
        </mesh>
        {/* Outer Acoustic Earcup Shell */}
        <mesh material={materials.shell} position={[0.04, -0.28, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
          <cylinderGeometry args={[0.22, 0.22, 0.09, 32]} />
        </mesh>
        {/* Brushed Metal Inlay Medallion */}
        <mesh material={materials.metal} position={[0.09, -0.28, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.15, 0.15, 0.01, 32]} />
        </mesh>
        {/* Memory Foam Ear Cushion */}
        <mesh material={materials.cushion} position={[-0.03, -0.28, 0]} rotation={[0, 0, Math.PI / 2]}>
          <torusGeometry args={[0.16, 0.065, 16, 32]} />
        </mesh>
      </group>
    </group>
  );
}
