"use client";

import React, { useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import type { ProductFinish } from "../HeroScene";

interface AirPurifierModelProps {
  finish?: ProductFinish;
  isHovered?: boolean;
  onPointerOver?: () => void;
  onPointerOut?: () => void;
}

export function AirPurifierModel({
  finish = "champagne",
  isHovered = false,
  onPointerOver,
  onPointerOut,
}: AirPurifierModelProps) {
  const groupRef = useRef<THREE.Group>(null);
  const fanRef = useRef<THREE.Group>(null);

  const materials = React.useMemo(() => {
    const isChampagne = finish === "champagne";
    const isObsidian = finish === "obsidian";

    return {
      body: new THREE.MeshStandardMaterial({
        color: isObsidian ? "#1C1A18" : isChampagne ? "#FAF7F0" : "#FFFFFF",
        roughness: 0.28,
        metalness: isObsidian ? 0.08 : 0.03,
      }),
      accentRing: new THREE.MeshStandardMaterial({
        color: isObsidian ? "#C99A52" : isChampagne ? "#D4B483" : "#D1D0CB",
        roughness: 0.2,
        metalness: 0.95,
      }),
      grill: new THREE.MeshStandardMaterial({
        color: isObsidian ? "#121110" : "#2E2A24",
        roughness: 0.6,
        metalness: 0.2,
      }),
      ledRing: new THREE.MeshStandardMaterial({
        color: "#8A6D3B",
        emissive: new THREE.Color("#A68A56"),
        emissiveIntensity: 0.8,
        roughness: 0.1,
      }),
    };
  }, [finish]);

  useFrame((_, delta) => {
    if (fanRef.current) {
      fanRef.current.rotation.y += delta * 0.4;
    }
    if (groupRef.current) {
      // Gentle self rotation
      groupRef.current.rotation.y += delta * 0.15;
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
      scale={isHovered ? 1.06 : 1}
    >
      {/* Main Cylindrical Body */}
      <mesh material={materials.body} position={[0, 0, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.42, 0.45, 1.25, 36]} />
      </mesh>

      {/* Metallic Separation Ring */}
      <mesh material={materials.accentRing} position={[0, 0.4, 0]} castShadow>
        <cylinderGeometry args={[0.425, 0.425, 0.05, 36]} />
      </mesh>

      {/* Lower Intake Perforation Grid Band */}
      <mesh position={[0, -0.22, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.452, 0.452, 0.5, 32, 1, true]} />
        <meshStandardMaterial
          color={finish === "obsidian" ? "#141312" : "#E8DFD1"}
          roughness={0.8}
          metalness={0.1}
          wireframe
        />
      </mesh>

      {/* Top Air Expulsion Bevel Cap */}
      <mesh material={materials.body} position={[0, 0.64, 0]} castShadow>
        <cylinderGeometry args={[0.39, 0.42, 0.06, 36]} />
      </mesh>

      {/* Top Recessed Grill Chamber */}
      <group position={[0, 0.66, 0]}>
        <mesh material={materials.grill} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.08, 0.38, 32]} />
        </mesh>

        {/* Concentric Aerodynamic Vent Blades */}
        <group ref={fanRef}>
          {Array.from({ length: 8 }).map((_, i) => (
            <mesh
              key={i}
              material={materials.accentRing}
              rotation={[0, (i * Math.PI) / 4, 0.1]}
              position={[0, 0.01, 0]}
            >
              <boxGeometry args={[0.32, 0.015, 0.02]} />
            </mesh>
          ))}
        </group>

        {/* Center Smart Status Touch Display */}
        <mesh material={materials.body} position={[0, 0.02, 0]}>
          <cylinderGeometry args={[0.08, 0.08, 0.02, 24]} />
        </mesh>
        <mesh material={materials.ledRing} position={[0, 0.025, 0]}>
          <torusGeometry args={[0.06, 0.006, 16, 32]} />
        </mesh>
      </group>

      {/* Base Pedestal with Soft Non-Slip Ring */}
      <mesh position={[0, -0.63, 0]} castShadow>
        <cylinderGeometry args={[0.44, 0.43, 0.03, 36]} />
        <meshStandardMaterial color="#2B2723" roughness={0.9} metalness={0.1} />
      </mesh>
    </group>
  );
}
