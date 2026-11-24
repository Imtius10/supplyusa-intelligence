"use client";

import React from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { ContactShadows, Environment } from "@react-three/drei";
import * as THREE from "three";
import {
  HeroProductComposition,
  type HighlightedProduct,
} from "./HeroProductComposition";

export type ProductFinish = "champagne" | "obsidian" | "silver";
export type CameraViewPreset = "three_quarter" | "front" | "side" | "top" | "detail";

interface HeroSceneProps {
  finish?: ProductFinish;
  viewPreset?: CameraViewPreset;
  onHoverProduct?: (product: HighlightedProduct | null) => void;
}

function CameraRig({ viewPreset }: { viewPreset: CameraViewPreset }) {
  const targetPositions: Record<CameraViewPreset, [number, number, number]> = {
    three_quarter: [1.4, 0.7, 3.4],
    front: [0, 0.35, 3.8],
    side: [3.4, 0.3, 0.5],
    top: [0, 3.6, 0.6],
    detail: [0.15, -0.1, 2.2],
  };

  useFrame((state, delta) => {
    const [tx, ty, tz] = targetPositions[viewPreset];
    state.camera.position.x = THREE.MathUtils.lerp(
      state.camera.position.x,
      tx,
      delta * 2.8
    );
    state.camera.position.y = THREE.MathUtils.lerp(
      state.camera.position.y,
      ty,
      delta * 2.8
    );
    state.camera.position.z = THREE.MathUtils.lerp(
      state.camera.position.z,
      tz,
      delta * 2.8
    );
    state.camera.lookAt(0, 0.05, 0);
  });

  return null;
}

export default function HeroScene({
  finish = "champagne",
  viewPreset = "three_quarter",
  onHoverProduct,
}: HeroSceneProps) {
  return (
    <div className="relative h-full w-full">
      <Canvas
        camera={{ position: [1.4, 0.7, 3.4], fov: 42 }}
        dpr={[1, 1.5]}
        gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}
        className="h-full w-full"
      >
        <CameraRig viewPreset={viewPreset} />

        {/* Soft Multi-Angle Studio Lighting */}
        <ambientLight intensity={1.1} />
        {/* Key Softbox Light */}
        <directionalLight position={[4, 7, 5]} intensity={1.65} color="#FFFDF8" castShadow />
        {/* Secondary Fill Light */}
        <directionalLight position={[-5, 3, -2]} intensity={0.85} color="#FAF5E9" />
        {/* Warm Golden Rim / Kicker Light */}
        <directionalLight position={[0, -2, -4]} intensity={0.55} color="#D4B483" />

        {/* 4-Product Balanced Floating Composition */}
        <HeroProductComposition finish={finish} onHoverProduct={onHoverProduct} />

        {/* Seamless Warm Ivory Contact Shadows on Floor Plane */}
        <ContactShadows
          position={[0, -1.05, 0]}
          opacity={0.36}
          scale={7.0}
          blur={2.6}
          far={3.5}
          color="#26231E"
        />

        <Environment preset="studio" />
      </Canvas>
    </div>
  );
}
