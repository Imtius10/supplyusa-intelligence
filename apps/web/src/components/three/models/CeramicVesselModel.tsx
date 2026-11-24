"use client";

import React, { useRef, useEffect } from "react";
import { useFrame } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import * as THREE from "three";
import type { ProductFinish } from "../HeroScene";

interface CeramicVesselModelProps {
  finish?: ProductFinish;
  isHovered?: boolean;
  onPointerOver?: () => void;
  onPointerOut?: () => void;
}

export function CeramicVesselModel({
  finish = "champagne",
  isHovered = false,
  onPointerOver,
  onPointerOut,
}: CeramicVesselModelProps) {
  const groupRef = useRef<THREE.Group>(null);
  const { scene } = useGLTF("/models/product.glb");
  const clone = React.useMemo(() => scene.clone(), [scene]);

  const palettes = React.useMemo(() => {
    return {
      champagne: {
        ceramicColor: "#FAF6EE",
        ceramicRoughness: 0.28,
        ceramicMetalness: 0.04,
        goldColor: "#D4B483",
        goldRoughness: 0.22,
        goldMetalness: 0.95,
        accentColor: "#8A6D3B",
      },
      obsidian: {
        ceramicColor: "#1F1D1A",
        ceramicRoughness: 0.35,
        ceramicMetalness: 0.08,
        goldColor: "#C99A52",
        goldRoughness: 0.25,
        goldMetalness: 0.92,
        accentColor: "#A68A56",
      },
      silver: {
        ceramicColor: "#FFFFFF",
        ceramicRoughness: 0.2,
        ceramicMetalness: 0.02,
        goldColor: "#E0DFDB",
        goldRoughness: 0.18,
        goldMetalness: 0.96,
        accentColor: "#9E9C96",
      },
    }[finish];
  }, [finish]);

  useEffect(() => {
    clone.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        const m = child as THREE.Mesh;
        const mat = m.material as THREE.MeshStandardMaterial;

        if (m.name.includes("flacon") || m.name.includes("base")) {
          mat.color.set(palettes.ceramicColor);
          mat.roughness = palettes.ceramicRoughness;
          mat.metalness = palettes.ceramicMetalness;
        } else if (m.name.includes("cap") || m.name.includes("neck")) {
          mat.color.set(palettes.goldColor);
          mat.roughness = palettes.goldRoughness;
          mat.metalness = palettes.goldMetalness;
        } else if (m.name.includes("knurl") || m.name.includes("emboss")) {
          mat.color.set(palettes.accentColor);
          mat.roughness = 0.3;
          mat.metalness = 0.9;
        }
        mat.needsUpdate = true;
      }
    });
  }, [clone, palettes]);

  useFrame((_, delta) => {
    if (groupRef.current) {
      groupRef.current.rotation.y += delta * 0.2;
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
      scale={isHovered ? 6.8 : 6.2}
      position={[0, -0.4, 0]}
    >
      <primitive object={clone} />
    </group>
  );
}
