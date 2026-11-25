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
 * Central "Elena" AI shopping core.
 *
 * A layered kinetic orb: an emissive heart, a faceted shell, a counter-rotating
 * wireframe lattice and two gyroscopic rings — the visual anchor that the four
 * benchmark products orbit around.
 */
export function AiCoreModel({
  finish = "champagne",
  isHovered = false,
  onPointerOver,
  onPointerOut,
}: AiCoreModelProps) {
  const groupRef = useRef<THREE.Group>(null);
  const shellRef = useRef<THREE.Mesh>(null);
  const latticeRef = useRef<THREE.Mesh>(null);
  const ringARef = useRef<THREE.Mesh>(null);
  const ringBRef = useRef<THREE.Mesh>(null);
  const heartRef = useRef<THREE.Mesh>(null);
  const pulseRef = useRef(0);

  const palette = useMemo(() => {
    return {
      champagne: {
        heart: "#E8C88A",
        metal: "#D4B483",
        shell: "#FAF7F0",
        accent: "#A68A56",
        lattice: "#C9A468",
      },
      obsidian: {
        heart: "#F2D9A5",
        metal: "#C99A52",
        shell: "#1F1D1A",
        accent: "#8A6D3B",
        lattice: "#D4B483",
      },
      silver: {
        heart: "#EDF0F4",
        metal: "#E0DFDB",
        shell: "#FFFFFF",
        accent: "#9E9C96",
        lattice: "#CFCEC9",
      },
    }[finish];
  }, [finish]);

  const materials = useMemo(() => {
    return {
      heart: new THREE.MeshStandardMaterial({
        color: palette.metal,
        emissive: new THREE.Color(palette.heart),
        emissiveIntensity: 1.35,
        roughness: 0.16,
        metalness: 0.9,
      }),
      shell: new THREE.MeshStandardMaterial({
        color: palette.shell,
        roughness: 0.24,
        metalness: 0.12,
        transparent: true,
        opacity: 0.34,
        flatShading: true,
        side: THREE.DoubleSide,
      }),
      lattice: new THREE.MeshBasicMaterial({
        color: palette.lattice,
        wireframe: true,
        transparent: true,
        opacity: 0.55,
      }),
      ring: new THREE.MeshStandardMaterial({
        color: palette.accent,
        emissive: new THREE.Color(palette.metal),
        emissiveIntensity: 0.75,
        roughness: 0.2,
        metalness: 0.95,
      }),
      node: new THREE.MeshStandardMaterial({
        color: palette.metal,
        emissive: new THREE.Color(palette.heart),
        emissiveIntensity: 1.6,
        roughness: 0.2,
        metalness: 0.8,
      }),
    };
  }, [palette]);

  // Six tiny data nodes riding the outer lattice
  const nodes = useMemo(() => {
    return Array.from({ length: 6 }).map((_, i) => {
      const a = (i / 6) * Math.PI * 2;
      return [Math.cos(a) * 0.86, Math.sin(a) * 0.86, Math.sin(a * 2) * 0.22] as [
        number,
        number,
        number,
      ];
    });
  }, []);

  useFrame((state, delta) => {
    const t = state.clock.elapsedTime;

    if (groupRef.current) {
      const targetScale = isHovered ? 1.1 : 1;
      const s = THREE.MathUtils.lerp(groupRef.current.scale.x, targetScale, delta * 6);
      groupRef.current.scale.set(s, s, s);
      groupRef.current.rotation.y += delta * 0.12;
    }

    if (shellRef.current) shellRef.current.rotation.y -= delta * 0.28;
    if (latticeRef.current) {
      latticeRef.current.rotation.y += delta * 0.42;
      latticeRef.current.rotation.x += delta * 0.14;
    }

    if (ringARef.current) {
      ringARef.current.rotation.x = t * 0.55;
      ringARef.current.rotation.y = t * 0.32;
    }
    if (ringBRef.current) {
      ringBRef.current.rotation.x = -t * 0.4;
      ringBRef.current.rotation.z = t * 0.48;
    }

    // Gentle breathing pulse on the emissive heart
    pulseRef.current += delta;
    const pulse = 1.15 + Math.sin(pulseRef.current * 1.9) * 0.45;
    if (heartRef.current) {
      const mat = heartRef.current.material as THREE.MeshStandardMaterial;
      mat.emissiveIntensity = pulse;
      const hs = 1 + Math.sin(pulseRef.current * 1.9) * 0.035;
      heartRef.current.scale.set(hs, hs, hs);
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
      {/* Emissive heart */}
      <mesh ref={heartRef} material={materials.heart}>
        <icosahedronGeometry args={[0.3, 2]} />
      </mesh>

      {/* Faceted translucent shell */}
      <mesh ref={shellRef} material={materials.shell}>
        <icosahedronGeometry args={[0.5, 1]} />
      </mesh>

      {/* Counter-rotating wireframe lattice */}
      <mesh ref={latticeRef} material={materials.lattice}>
        <icosahedronGeometry args={[0.64, 1]} />
      </mesh>

      {/* Gyroscopic rings */}
      <mesh ref={ringARef} material={materials.ring}>
        <torusGeometry args={[0.78, 0.011, 10, 96]} />
      </mesh>
      <mesh ref={ringBRef} material={materials.ring}>
        <torusGeometry args={[0.88, 0.007, 10, 96]} />
      </mesh>

      {/* Data nodes travelling the lattice */}
      {nodes.map((p, i) => (
        <mesh key={i} position={p} material={materials.node}>
          <sphereGeometry args={[0.032, 14, 14]} />
        </mesh>
      ))}
    </group>
  );
}
