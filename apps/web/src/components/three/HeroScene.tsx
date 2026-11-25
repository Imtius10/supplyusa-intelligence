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

interface HeroSceneProps {
  finish?: ProductFinish;
  onHoverProduct?: (product: HighlightedProduct | null) => void;
}

function CameraRig() {
  useFrame((state, delta) => {
    // Gentle, subtle camera parallax following cursor
    const targetX = state.pointer.x * 0.35;
    const targetY = 0.25 + state.pointer.y * 0.25;
    state.camera.position.x = THREE.MathUtils.lerp(
      state.camera.position.x,
      targetX,
      delta * 2.5
    );
    state.camera.position.y = THREE.MathUtils.lerp(
      state.camera.position.y,
      targetY,
      delta * 2.5
    );
    state.camera.lookAt(0, 0.05, 0);
  });

  return null;
}

export default function HeroScene({
  finish = "champagne",
  onHoverProduct,
}: HeroSceneProps) {
  return (
    <div className="relative h-full w-full">
      <Canvas
        camera={{ position: [0, 0.25, 4.2], fov: 38 }}
        dpr={[1, 1.5]}
        gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}
        className="h-full w-full"
      >
        <CameraRig />

        {/* Soft Studio Lighting */}
        <ambientLight intensity={1.2} />
        {/* Key Softbox Light */}
        <directionalLight position={[4, 7, 5]} intensity={1.65} color="#FFFDF8" castShadow />
        {/* Secondary Fill Light */}
        <directionalLight position={[-5, 3, -2]} intensity={0.85} color="#FAF5E9" />
        {/* Warm Golden Rim / Kicker Light */}
        <directionalLight position={[0, -2, -4]} intensity={0.65} color="#D4B483" />

        {/* Minimalist Elena Advisory Jewel Centerpiece */}
        <HeroProductComposition finish={finish} onHoverProduct={onHoverProduct} />

        {/* Seamless Warm Ivory Contact Shadows on Floor Plane */}
        <ContactShadows
          position={[0, -1.25, 0]}
          opacity={0.3}
          scale={7.0}
          blur={2.4}
          far={3.5}
          color="#26231E"
        />

        {/* Clean Studio Environment */}
        <Environment preset="studio" />
      </Canvas>
    </div>
  );
}
