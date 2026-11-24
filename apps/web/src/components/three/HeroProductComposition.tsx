"use client";

import React, { useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
import { Float } from "@react-three/drei";
import * as THREE from "three";
import { AirPurifierModel } from "./models/AirPurifierModel";
import { HeadphonesModel } from "./models/HeadphonesModel";
import { SkilletModel } from "./models/SkilletModel";
import { CeramicVesselModel } from "./models/CeramicVesselModel";
import type { ProductFinish } from "./HeroScene";

export interface HighlightedProduct {
  id: string;
  category: string;
  title: string;
  badge: string;
}

export const HERO_PRODUCTS: Record<string, HighlightedProduct> = {
  purifier: {
    id: "purifier",
    category: "Home & Air Quality",
    title: "Cylindrical HEPA Pure Air Tower",
    badge: "99.97% Tested Particle Capture",
  },
  headphones: {
    id: "headphones",
    category: "Tech & Audio",
    title: "Acoustic Over-Ear Studio Monitors",
    badge: "Active Hybrid Noise Cancellation",
  },
  skillet: {
    id: "skillet",
    category: "Kitchen & Cookware",
    title: "Artisanal Seasoned Cast Iron Skillet",
    badge: "Superior Heat Retention & Dual Spouts",
  },
  vessel: {
    id: "vessel",
    category: "Health & Lifestyle",
    title: "Editorial Ceramic Ultrasonic Vessel",
    badge: "Hermetic Gold Seal & PBR Glaze",
  },
};

interface HeroProductCompositionProps {
  finish?: ProductFinish;
  onHoverProduct?: (product: HighlightedProduct | null) => void;
}

export function HeroProductComposition({
  finish = "champagne",
  onHoverProduct,
}: HeroProductCompositionProps) {
  const masterGroupRef = useRef<THREE.Group>(null);
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  // Smooth entrance tracking
  const entranceProgress = useRef(0);

  const handleOver = (id: string) => {
    setHoveredId(id);
    onHoverProduct?.(HERO_PRODUCTS[id]);
  };

  const handleOut = () => {
    setHoveredId(null);
    onHoverProduct?.(null);
  };

  useFrame((state, delta) => {
    if (masterGroupRef.current) {
      // 1. Smooth entrance animation on initial mount
      if (entranceProgress.current < 1) {
        entranceProgress.current = Math.min(1, entranceProgress.current + delta * 1.5);
      }
      const scaleEase = THREE.MathUtils.lerp(0.85, 1.0, entranceProgress.current);
      masterGroupRef.current.scale.set(scaleEase, scaleEase, scaleEase);

      // 2. Mouse parallax tilt: dampened and elegant
      const targetRotX = (state.pointer.y * Math.PI) / 24;
      const targetRotY = (state.pointer.x * Math.PI) / 20;

      masterGroupRef.current.rotation.x = THREE.MathUtils.lerp(
        masterGroupRef.current.rotation.x,
        targetRotX,
        delta * 3.5
      );
      masterGroupRef.current.rotation.y = THREE.MathUtils.lerp(
        masterGroupRef.current.rotation.y,
        targetRotY,
        delta * 3.5
      );
    }
  });

  return (
    <group ref={masterGroupRef} position={[0, 0, 0]}>
      {/* 1. Center Hero: Air Purifier (Home & Air Quality) */}
      <Float
        speed={1.6}
        rotationIntensity={0.12}
        floatIntensity={0.25}
        floatingRange={[-0.04, 0.04]}
        position={[0.05, -0.32, 0]}
      >
        <AirPurifierModel
          finish={finish}
          isHovered={hoveredId === "purifier"}
          onPointerOver={() => handleOver("purifier")}
          onPointerOut={handleOut}
        />
      </Float>

      {/* 2. Left Floating: Studio Headphones (Tech & Audio) */}
      <Float
        speed={1.8}
        rotationIntensity={0.22}
        floatIntensity={0.35}
        floatingRange={[-0.05, 0.05]}
        position={[-1.38, 0.42, 0.25]}
      >
        <HeadphonesModel
          finish={finish}
          isHovered={hoveredId === "headphones"}
          onPointerOver={() => handleOver("headphones")}
          onPointerOut={handleOut}
        />
      </Float>

      {/* 3. Right Floating: Cast Iron Skillet (Kitchen & Cookware) */}
      <Float
        speed={1.4}
        rotationIntensity={0.18}
        floatIntensity={0.3}
        floatingRange={[-0.05, 0.05]}
        position={[1.32, -0.28, 0.15]}
      >
        <SkilletModel
          finish={finish}
          isHovered={hoveredId === "skillet"}
          onPointerOver={() => handleOver("skillet")}
          onPointerOut={handleOut}
        />
      </Float>

      {/* 4. Top-Right Delicate Floating: Ceramic Vessel (Health & Lifestyle) */}
      <Float
        speed={2.1}
        rotationIntensity={0.25}
        floatIntensity={0.4}
        floatingRange={[-0.06, 0.06]}
        position={[0.92, 0.72, -0.32]}
      >
        <CeramicVesselModel
          finish={finish}
          isHovered={hoveredId === "vessel"}
          onPointerOver={() => handleOver("vessel")}
          onPointerOut={handleOut}
        />
      </Float>
    </group>
  );
}
