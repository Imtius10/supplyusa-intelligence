"use client";

import React, { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import type { ProductFinish } from "../HeroScene";

interface AiCoreModelProps {
  finish?: ProductFinish;
  isHovered?: boolean;
  onPointerOver?: () => void;
  onPointerOut?: () => void;
}

/**
 * Minimal & Aesthetic "Elena" AI Shopping Core.
 *
 * A serene, sculptural emblem: a soft warm golden emissive jewel enveloped
 * in a frosted translucent shell with a single thin, calm equatorial ring.
 * Pure luxury aesthetics without chaotic spinning or visual clutter.
 */
export function AiCoreModel({
  finish = "champagne",
  isHovered = false,
  onPointerOver,
  onPointerOut,
}: AiCoreModelProps) {
  const groupRef = useRef<THREE.Group>(null);
  const ringRef = useRef<THREE.Mesh>(null);
  const innerRef = useRef<THREE.Mesh>(null);

  const palette = useMemo(() => {
    return {
      champagne: {
        glow: "#E8C88A",
        metal: "#D4AF37",
        shell: "#FAF8F5",
        ring: "#C9A468",
      },
      obsidian: {
        glow: "#F2D9A5",
        metal: "#C99A52",
        shell: "#1F1D1A",
        ring: "#8A6D3B",
      },
      silver: {
        glow: "#EDF0F4",
        metal: "#E0DFDB",
        shell: "#FFFFFF",
        ring: "#9E9C96",
      },
    }[finish];
  }, [finish]);

  const materials = useMemo(() => {
    return {
      innerJewel: new THREE.MeshStandardMaterial({
        color: palette.metal,
        emissive: new THREE.Color(palette.glow),
        emissiveIntensity: 0.8,
        roughness: 0.2,
        metalness: 0.85,
      }),
      frostedShell: new THREE.MeshStandardMaterial({
        color: palette.shell,
        roughness: 0.15,
        metalness: 0.1,
        transparent: true,
        opacity: 0.28,
        roughnessMap: null,
      }),
      fineRing: new THREE.MeshStandardMaterial({
        color: palette.ring,
        roughness: 0.25,
        metalness: 0.9,
      }),
    };
  }, [palette]);

  useFrame((state, delta) => {
    const t = state.clock.elapsedTime;

    if (groupRef.current) {
      // Gentle, subtle floating scale on hover
      const targetScale = isHovered ? 1.08 : 1;
      const s = THREE.MathUtils.lerp(groupRef.current.scale.x, targetScale, delta * 4);
      groupRef.current.scale.set(s, s, s);

      // Very slow, calm, meditative drift
      groupRef.current.rotation.y += delta * 0.04;
    }

    if (ringRef.current) {
      // Slow, subtle ring inclination tilt
      ringRef.current.rotation.z = Math.sin(t * 0.5) * 0.08;
      ringRef.current.rotation.x = Math.PI / 2.3 + Math.cos(t * 0.4) * 0.05;
    }

    if (innerRef.current) {
      // Calm breathing glow (slow sinusoidal pulse)
      const mat = innerRef.current.material as THREE.MeshStandardMaterial;
      mat.emissiveIntensity = 0.75 + Math.sin(t * 1.2) * 0.25;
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
    >
      {/* Soft warm golden inner jewel */}
      <mesh ref={innerRef} material={materials.innerJewel}>
        <sphereGeometry args={[0.26, 32, 32]} />
      </mesh>

      {/* Frosted translucent minimalist outer shell */}
      <mesh material={materials.frostedShell}>
        <sphereGeometry args={[0.42, 32, 32]} />
      </mesh>

      {/* Single fine, minimalist equatorial halo ring */}
      <mesh ref={ringRef} material={materials.fineRing}>
        <torusGeometry args={[0.62, 0.006, 12, 96]} />
      </mesh>
    </group>
  );
}
