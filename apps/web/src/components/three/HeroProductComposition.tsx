"use client";

import React, { useMemo, useRef, useState } from "react";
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
    category: "Elena · AI Shopping Core",
    title: "Real-Time Retrieval & Recommendation Engine",
    badge: "Grounded in 1,532 verified lab records",
  },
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

/** Orbital radius of the satellite products. */
const ORBIT_R = 1.92;
/** Vertical squash of the orbit ellipse (keeps the ring reading as a circle in perspective). */
const ORBIT_Y = 0.5;
/** Depth sway so satellites drift slightly in front of / behind the core. */
const ORBIT_Z = 0.34;
/** Radians per second of orbital travel. */
const ORBIT_SPEED = 0.17;
/** Orbital centre height inside the master group. */
const ORBIT_Y_OFFSET = 0.06;

interface SatelliteDef {
  id: string;
  angle: number;
  /** Relative size so every satellite reads at a comparable visual weight in orbit. */
  scale: number;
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
    render: (p) => <AirPurifierModel {...p} />,
  },
  {
    id: "headphones",
    angle: Math.PI / 2,
    scale: 1.0,
    render: (p) => <HeadphonesModel {...p} />,
  },
  {
    id: "skillet",
    angle: Math.PI,
    scale: 0.72,
    render: (p) => <SkilletModel {...p} />,
  },
  {
    id: "vessel",
    angle: (3 * Math.PI) / 2,
    scale: 0.92,
    render: (p) => <CeramicVesselModel {...p} />,
  },
];

interface HeroProductCompositionProps {
  finish?: ProductFinish;
  onHoverProduct?: (product: HighlightedProduct | null) => void;
}

export function HeroProductComposition({
  finish = "champagne",
  onHoverProduct,
}: HeroProductCompositionProps) {
  const masterGroupRef = useRef<THREE.Group>(null);
  const coreRef = useRef<THREE.Group>(null);
  const ringRef = useRef<THREE.Mesh>(null);
  const satelliteRefs = useRef<Array<THREE.Group | null>>([]);
  const connectorRefs = useRef<Array<THREE.Mesh | null>>([]);
  const packetRefs = useRef<Array<THREE.Mesh | null>>([]);

  const [hoveredId, setHoveredId] = useState<string | null>(null);

  const entranceProgress = useRef(0);
  const orbitTime = useRef(0);

  // Cached scratch vectors to avoid per-frame allocation
  const scratch = useMemo(
    () => ({
      dir: new THREE.Vector3(),
      up: new THREE.Vector3(0, 1, 0),
      pos: new THREE.Vector3(),
      quat: new THREE.Quaternion(),
    }),
    []
  );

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
      entranceProgress.current = Math.min(1, entranceProgress.current + delta * 1.4);
    }
    const scaleEase = THREE.MathUtils.lerp(0.86, 1, entranceProgress.current);

    if (masterGroupRef.current) {
      masterGroupRef.current.scale.setScalar(scaleEase);

      // 2. Dampened mouse parallax tilt
      const targetRotX = (state.pointer.y * Math.PI) / 26;
      const targetRotY = (state.pointer.x * Math.PI) / 22;
      masterGroupRef.current.rotation.x = THREE.MathUtils.lerp(
        masterGroupRef.current.rotation.x,
        targetRotX,
        delta * 3.2
      );
      masterGroupRef.current.rotation.y = THREE.MathUtils.lerp(
        masterGroupRef.current.rotation.y,
        targetRotY,
        delta * 3.2
      );
    }

    // 3. Orbit advances smoothly, easing down while a satellite is being inspected
    const speedTarget = hoveredId ? 0.18 : 1;
    orbitTime.current += delta * speedTarget;
    const t = orbitTime.current * ORBIT_SPEED;

    // 4. Place satellites along the ellipse
    SATELLITES.forEach((sat, i) => {
      const ref = satelliteRefs.current[i];
      if (!ref) return;

      const a = sat.angle + t;
      const x = Math.cos(a) * ORBIT_R;
      const y = Math.sin(a) * ORBIT_R * ORBIT_Y + ORBIT_Y_OFFSET;
      const z = Math.sin(a) * ORBIT_Z;

      ref.position.set(x, y, z);
      ref.scale.setScalar(sat.scale);
      // Lean into the arc so satellites follow the ring's curvature
      ref.rotation.z = Math.cos(a) * -0.12;

      // 5. Stretch a light-trail connector from the core to each satellite
      const connector = connectorRefs.current[i];
      if (connector) {
        scratch.pos.set(x, y, z);
        scratch.dir.copy(scratch.pos).sub(new THREE.Vector3(0, ORBIT_Y_OFFSET, 0));
        const len = scratch.dir.length();
        if (len > 0.0001) {
          connector.position.copy(scratch.pos).multiplyScalar(0.5);
          connector.position.y = (y + ORBIT_Y_OFFSET) / 2;
          scratch.quat.setFromUnitVectors(scratch.up, scratch.dir.normalize());
          connector.quaternion.copy(scratch.quat);
          connector.scale.set(1, len, 1);
        }
      }
    });

    // 6. Data packets flowing inward along the orbit ring
    packetRefs.current.forEach((packet, i) => {
      if (!packet) return;
      const a = (i / 8) * Math.PI * 2 - t * 1.6;
      packet.position.set(
        Math.cos(a) * ORBIT_R,
        Math.sin(a) * ORBIT_R * ORBIT_Y + ORBIT_Y_OFFSET,
        Math.sin(a) * ORBIT_Z
      );
      const mat = packet.material as THREE.MeshStandardMaterial;
      mat.emissiveIntensity = 1.2 + Math.sin(state.clock.elapsedTime * 3 + i) * 0.6;
    });

    if (ringRef.current) {
      ringRef.current.rotation.z = t * 0.06;
    }

    if (coreRef.current) {
      const targetY = hoveredId === "core" ? 1 : 0;
      coreRef.current.position.y = THREE.MathUtils.lerp(
        coreRef.current.position.y,
        targetY,
        delta * 4
      );
    }
  });

  return (
    <group ref={masterGroupRef} position={[0, 0, 0]}>
      {/* Faint orbital ring the products travel along */}
      <mesh ref={ringRef} position={[0, ORBIT_Y_OFFSET, 0]} scale={[1, ORBIT_Y, 1]}>
        <torusGeometry args={[ORBIT_R, 0.0045, 6, 160]} />
        <meshStandardMaterial
          color="#A68A56"
          emissive="#D4B483"
          emissiveIntensity={0.5}
          transparent
          opacity={0.5}
          roughness={0.3}
          metalness={0.9}
        />
      </mesh>

      {/* Centre: Elena AI core */}
      <group ref={coreRef} position={[0, ORBIT_Y_OFFSET, 0]}>
        <AiCoreModel
          finish={finish}
          isHovered={hoveredId === "core"}
          onPointerOver={() => handleOver("core")}
          onPointerOut={handleOut}
        />
      </group>

      {/* Light-trail connectors core -> satellite */}
      {SATELLITES.map((sat, i) => (
        <mesh
          key={`link-${sat.id}`}
          ref={(el) => {
            connectorRefs.current[i] = el;
          }}
          position={[0, ORBIT_Y_OFFSET, 0]}
        >
          <cylinderGeometry args={[0.004, 0.004, 1, 6, 1, true]} />
          <meshBasicMaterial
            color="#D4B483"
            transparent
            opacity={0.34}
            side={THREE.DoubleSide}
          />
        </mesh>
      ))}

      {/* Orbiting data packets */}
      {Array.from({ length: 8 }).map((_, i) => (
        <mesh
          key={`packet-${i}`}
          ref={(el) => {
            packetRefs.current[i] = el;
          }}
          position={[0, ORBIT_Y_OFFSET, 0]}
        >
          <sphereGeometry args={[0.026, 12, 12]} />
          <meshStandardMaterial
            color="#D4B483"
            emissive="#E8C88A"
            emissiveIntensity={1.3}
            roughness={0.2}
            metalness={0.7}
          />
        </mesh>
      ))}

      {/* Four benchmark products in orbit */}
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
