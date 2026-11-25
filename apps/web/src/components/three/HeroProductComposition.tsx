"use client";

import React, { useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { AirPurifierModel } from "./models/AirPurifierModel";
import { HeadphonesModel } from "./models/HeadphonesModel";
import { SkilletModel } from "./models/SkilletModel";
import { CeramicVesselModel } from "./models/CeramicVesselModel";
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
    category: "Elena · AI Shopping Advisor",
    title: "Grounded Laboratory Retrieval Engine",
    badge: "1,532 verified test specifications",
  },
  purifier: {
    id: "purifier",
    category: "Home & Garden",
    title: "Cylindrical HEPA Pure Air Tower",
    badge: "99.97% Tested Particle Capture",
  },
  headphones: {
    id: "headphones",
    category: "Tech & Gadgets",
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

/** Orbital radius of the products. */
const ORBIT_R = 1.95;
/** Vertical squash of the orbit ellipse. */
const ORBIT_Y = 0.42;
/** Depth sway so satellites drift smoothly in 3D perspective. */
const ORBIT_Z = 0.32;
/** Minimal, calm radians per second (ultra-slow luxury drift). */
const ORBIT_SPEED = 0.042;
/** Orbital centre height. */
const ORBIT_Y_OFFSET = 0.05;

interface SatelliteDef {
  id: string;
  angle: number;
  scale: number;
  floatPhase: number;
  render: (props: {
    finish: ProductFinish;
    isHovered: boolean;
    onPointerOver: () => void;
    onPointerOut: () => void;
  }) => React.ReactNode;
}

const SATELLITES: SatelliteDef[] = [
  {
    id: "purifier",
    angle: 0,
    scale: 0.62,
    floatPhase: 0,
    render: (p) => <AirPurifierModel {...p} />,
  },
  {
    id: "headphones",
    angle: Math.PI / 2,
    scale: 0.98,
    floatPhase: 1.5,
    render: (p) => <HeadphonesModel {...p} />,
  },
  {
    id: "skillet",
    angle: Math.PI,
    scale: 0.72,
    floatPhase: 3.0,
    render: (p) => <SkilletModel {...p} />,
  },
  {
    id: "vessel",
    angle: (3 * Math.PI) / 2,
    scale: 0.92,
    floatPhase: 4.5,
    render: (p) => <CeramicVesselModel {...p} />,
  },
];

interface HeroProductCompositionProps {
  finish?: ProductFinish;
  onHoverProduct?: (product: HighlightedProduct | null) => void;
}

/**
 * Minimal & Aesthetic Hero 3D Composition.
 *
 * Clean, sculptural, museum-grade arrangement: the 4 benchmark products
 * float in a slow, serene, meditative orbital plane around the minimal Elena
 * AI Core. No chaotic lines, no flying particle balls — pure calm aesthetics.
 */
export function HeroProductComposition({
  finish = "champagne",
  onHoverProduct,
}: HeroProductCompositionProps) {
  const masterGroupRef = useRef<THREE.Group>(null);
  const coreRef = useRef<THREE.Group>(null);
  const ringRef = useRef<THREE.Mesh>(null);
  const satelliteRefs = useRef<Array<THREE.Group | null>>([]);

  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const entranceProgress = useRef(0);
  const orbitTime = useRef(0);

  const handleOver = (id: string) => {
    setHoveredId(id);
    onHoverProduct?.(HERO_PRODUCTS[id]);
  };

  const handleOut = () => {
    setHoveredId(null);
    onHoverProduct?.(null);
  };

  useFrame((state, delta) => {
    // 1. Smooth entrance animation
    if (entranceProgress.current < 1) {
      entranceProgress.current = Math.min(1, entranceProgress.current + delta * 1.2);
    }
    const scaleEase = THREE.MathUtils.lerp(0.9, 1, entranceProgress.current);

    if (masterGroupRef.current) {
      masterGroupRef.current.scale.setScalar(scaleEase);

      // 2. Silky, subtle mouse parallax tilt (soft inertia)
      const targetRotX = (state.pointer.y * Math.PI) / 28;
      const targetRotY = (state.pointer.x * Math.PI) / 24;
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

    // 3. Calm, slow orbital advancement (further gently eases on hover)
    const speedMultiplier = hoveredId ? 0.25 : 1;
    orbitTime.current += delta * speedMultiplier;
    const t = orbitTime.current * ORBIT_SPEED;
    const clockTime = state.clock.elapsedTime;

    // 4. Place products along the calm ellipse with gentle vertical floating
    SATELLITES.forEach((sat, i) => {
      const ref = satelliteRefs.current[i];
      if (!ref) return;

      const a = sat.angle + t;
      const x = Math.cos(a) * ORBIT_R;
      // Gentle sinusoidal vertical float
      const gentleFloat = Math.sin(clockTime * 0.8 + sat.floatPhase) * 0.05;
      const y = Math.sin(a) * ORBIT_R * ORBIT_Y + ORBIT_Y_OFFSET + gentleFloat;
      const z = Math.sin(a) * ORBIT_Z;

      ref.position.set(x, y, z);

      // Subtle scale up on hover
      const isThisHovered = hoveredId === sat.id;
      const targetScale = isThisHovered ? sat.scale * 1.08 : sat.scale;
      ref.scale.setScalar(THREE.MathUtils.lerp(ref.scale.x, targetScale, delta * 4));

      // Subtle lean into the curve
      ref.rotation.z = Math.cos(a) * -0.08;
    });

    // 5. Very subtle orbital ring rotation
    if (ringRef.current) {
      ringRef.current.rotation.z = t * 0.04;
    }

    // 6. Calm core vertical float
    if (coreRef.current) {
      const coreFloat = Math.sin(clockTime * 0.9) * 0.035;
      coreRef.current.position.y = ORBIT_Y_OFFSET + coreFloat;
    }
  });

  return (
    <group ref={masterGroupRef} position={[0, 0, 0]}>
      {/* Delicate, minimalist orbital guide ring (pure aesthetic whisper) */}
      <mesh ref={ringRef} position={[0, ORBIT_Y_OFFSET, 0]} scale={[1, ORBIT_Y, 1]}>
        <torusGeometry args={[ORBIT_R, 0.003, 8, 128]} />
        <meshBasicMaterial
          color="#A68A56"
          transparent
          opacity={0.18}
        />
      </mesh>

      {/* Centre: Minimalist Elena AI Core */}
      <group ref={coreRef} position={[0, ORBIT_Y_OFFSET, 0]}>
        <AiCoreModel
          finish={finish}
          isHovered={hoveredId === "core"}
          onPointerOver={() => handleOver("core")}
          onPointerOut={handleOut}
        />
      </group>

      {/* Four benchmark products in serene floating orbit */}
      {SATELLITES.map((sat, i) => (
        <group
          key={sat.id}
          ref={(el) => {
            satelliteRefs.current[i] = el;
          }}
        >
          {sat.render({
            finish,
            isHovered: hoveredId === sat.id,
            onPointerOver: () => handleOver(sat.id),
            onPointerOut: handleOut,
          })}
        </group>
      ))}
    </group>
  );
}
