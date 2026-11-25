"use client";

import React, { useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { AiCoreModel } from "./models/AiCoreModel";
import type { ProductFinish } from "./HeroScene";

export interface HighlightedProduct {
  id: string;
  category: string;
  title: string;
  badge: string;
}

export const HERO_PRODUCTS: Record<string, HighlightedProduct> = {
  core: {
    id: "core",
    category: "Elena · Editorial Advisor",
    title: "Grounded Laboratory Benchmark Studio",
    badge: "1,532 tested products across 258 buying guides",
  },
};

interface HeroProductCompositionProps {
  finish?: ProductFinish;
  onHoverProduct?: (product: HighlightedProduct | null) => void;
}

/**
 * Minimal & Aesthetic Hero 3D Composition.
 *
 * Simple, uncluttered sculptural design: a single iconic Elena Advisor
 * jewel in champagne gold and porcelain, with gentle sinusoidal floating
 * and subtle mouse parallax. Clean, serene luxury.
 */
export function HeroProductComposition({
  finish = "champagne",
  onHoverProduct,
}: HeroProductCompositionProps) {
  const masterGroupRef = useRef<THREE.Group>(null);
  const coreRef = useRef<THREE.Group>(null);
  const ringRef = useRef<THREE.Mesh>(null);

  const [isHovered, setIsHovered] = useState(false);
  const entranceProgress = useRef(0);

  const handleOver = () => {
    setIsHovered(true);
    onHoverProduct?.(HERO_PRODUCTS.core);
  };

  const handleOut = () => {
    setIsHovered(false);
    onHoverProduct?.(null);
  };

  useFrame((state, delta) => {
    // 1. Smooth entrance animation
    if (entranceProgress.current < 1) {
      entranceProgress.current = Math.min(1, entranceProgress.current + delta * 1.2);
    }
    const scaleEase = THREE.MathUtils.lerp(0.88, 1, entranceProgress.current);

    if (masterGroupRef.current) {
      masterGroupRef.current.scale.setScalar(scaleEase);

      // 2. Silky, subtle mouse parallax tilt (soft luxury inertia)
      const targetRotX = (state.pointer.y * Math.PI) / 32;
      const targetRotY = (state.pointer.x * Math.PI) / 28;
      masterGroupRef.current.rotation.x = THREE.MathUtils.lerp(
        masterGroupRef.current.rotation.x,
        targetRotX,
        delta * 2.5
      );
      masterGroupRef.current.rotation.y = THREE.MathUtils.lerp(
        masterGroupRef.current.rotation.y,
        targetRotY,
        delta * 2.5
      );
    }

    const clockTime = state.clock.elapsedTime;

    // 3. Calm vertical breathing float
    if (coreRef.current) {
      const coreFloat = Math.sin(clockTime * 0.9) * 0.06;
      coreRef.current.position.y = coreFloat;

      // Gentle scale up on hover
      const targetScale = isHovered ? 1.55 : 1.45;
      coreRef.current.scale.setScalar(
        THREE.MathUtils.lerp(coreRef.current.scale.x, targetScale, delta * 3.5)
      );
    }

    // 4. Subtle halo ring drift
    if (ringRef.current) {
      ringRef.current.rotation.z = clockTime * 0.05;
      ringRef.current.position.y = Math.sin(clockTime * 0.9) * 0.06;
    }
  });

  return (
    <group ref={masterGroupRef} position={[0, 0, 0]}>
      {/* Delicate ambient halo ring */}
      <mesh ref={ringRef} position={[0, 0, 0]} rotation={[Math.PI / 2.4, 0, 0]}>
        <torusGeometry args={[1.15, 0.0035, 8, 96]} />
        <meshBasicMaterial
          color="#A68A56"
          transparent
          opacity={0.2}
        />
      </mesh>

      {/* Centre: Minimalist Elena Advisory Jewel */}
      <group
        ref={coreRef}
        position={[0, 0, 0]}
        scale={[1.45, 1.45, 1.45]}
      >
        <AiCoreModel
          finish={finish}
          isHovered={isHovered}
          onPointerOver={handleOver}
          onPointerOut={handleOut}
        />
      </group>
    </group>
  );
}
