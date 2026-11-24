"use client";

import React, { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import type { ProductFinish } from "../HeroScene";

interface SkilletModelProps {
  finish?: ProductFinish;
  isHovered?: boolean;
  onPointerOver?: () => void;
  onPointerOut?: () => void;
}

export function SkilletModel({
  finish = "champagne",
  isHovered = false,
  onPointerOver,
  onPointerOut,
}: SkilletModelProps) {
  const groupRef = useRef<THREE.Group>(null);

  const materials = React.useMemo(() => {
    const isChampagne = finish === "champagne";
    const isObsidian = finish === "obsidian";

    return {
      iron: new THREE.MeshStandardMaterial({
        color: isObsidian ? "#161514" : isChampagne ? "#262320" : "#2F2D2A",
        roughness: 0.82,
        metalness: 0.28,
      }),
      brassRivet: new THREE.MeshStandardMaterial({
        color: isObsidian ? "#C99A52" : isChampagne ? "#D4B483" : "#D4D2CD",
        roughness: 0.25,
        metalness: 0.95,
      }),
      cookingSurface: new THREE.MeshStandardMaterial({
        color: isObsidian ? "#1A1918" : "#2B2824",
        roughness: 0.72,
        metalness: 0.35,
      }),
    };
  }, [finish]);

  useFrame((_, delta) => {
    if (groupRef.current) {
      groupRef.current.rotation.y += delta * 0.12;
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
      rotation={[0.55, -0.4, 0.3]}
    >
      {/* Pan Basin - Flared Circular Sidewalls */}
      <mesh material={materials.iron} position={[0, 0, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.58, 0.46, 0.18, 36, 1, true]} />
      </mesh>

      {/* Pan Interior Cooking Base */}
      <mesh material={materials.cookingSurface} position={[0, -0.08, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <circleGeometry args={[0.46, 36]} />
      </mesh>

      {/* Pan Exterior Bottom Plate */}
      <mesh material={materials.iron} position={[0, -0.09, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow>
        <circleGeometry args={[0.465, 36]} />
      </mesh>

      {/* Soft Chamfered Top Lip Rim */}
      <mesh material={materials.iron} position={[0, 0.09, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow>
        <torusGeometry args={[0.58, 0.02, 16, 36]} />
      </mesh>

      {/* Left Pouring Spout */}
      <mesh material={materials.iron} position={[-0.59, 0.08, 0]} rotation={[0, 0, 0.4]} castShadow>
        <boxGeometry args={[0.06, 0.03, 0.14]} />
      </mesh>

      {/* Right Pouring Spout */}
      <mesh material={materials.iron} position={[0.59, 0.08, 0]} rotation={[0, 0, -0.4]} castShadow>
        <boxGeometry args={[0.06, 0.03, 0.14]} />
      </mesh>

      {/* Ergonomic Cast Handle */}
      <group position={[0, 0.07, 0.58]} rotation={[0.1, 0, 0]}>
        {/* Handle Shaft */}
        <mesh material={materials.iron} position={[0, 0, 0.28]} castShadow>
          <boxGeometry args={[0.09, 0.03, 0.56]} />
        </mesh>
        {/* Handle Teardrop Loop End */}
        <mesh material={materials.iron} position={[0, 0, 0.58]} rotation={[Math.PI / 2, 0, 0]} castShadow>
          <torusGeometry args={[0.06, 0.02, 16, 24]} />
        </mesh>
        {/* Solid Brass Rivet Inlay */}
        <mesh material={materials.brassRivet} position={[0, 0.018, 0.15]} castShadow>
          <cylinderGeometry args={[0.025, 0.025, 0.01, 16]} />
        </mesh>
      </group>

      {/* Opposite Helper Grip Tab */}
      <mesh material={materials.iron} position={[0, 0.08, -0.6]} castShadow>
        <boxGeometry args={[0.14, 0.025, 0.06]} />
      </mesh>
    </group>
  );
}
