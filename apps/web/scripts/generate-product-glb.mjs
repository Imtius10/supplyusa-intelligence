import * as THREE from "three";
import { GLTFExporter } from "three/examples/jsm/exporters/GLTFExporter.js";
import fs from "node:fs";
import path from "node:path";

// Node.js FileReader polyfill for Three.js GLTFExporter
if (typeof globalThis.FileReader === "undefined") {
  globalThis.FileReader = class FileReader {
    readAsArrayBuffer(blob) {
      blob.arrayBuffer().then((buf) => {
        this.result = buf;
        if (this.onloadend) this.onloadend();
      });
    }
  };
}

function createLuxuryFlacon() {
  const root = new THREE.Group();
  root.name = "luxury_ceramic_flacon";

  // Materials
  const matCeramic = new THREE.MeshStandardMaterial({
    name: "mat_ceramic_ivory",
    color: 0xfaf6ee,
    roughness: 0.28,
    metalness: 0.04,
  });

  const matGold = new THREE.MeshStandardMaterial({
    name: "mat_gold_brushed",
    color: 0xd4b483,
    roughness: 0.22,
    metalness: 0.95,
  });

  const matAccent = new THREE.MeshStandardMaterial({
    name: "mat_brass_knurled",
    color: 0x8a6d3b,
    roughness: 0.32,
    metalness: 0.9,
  });

  // 1. Inset Base Pedestal (origin at Y = 0)
  const baseGeo = new THREE.CylinderGeometry(0.046, 0.044, 0.008, 64);
  const baseMesh = new THREE.Mesh(baseGeo, matCeramic);
  baseMesh.name = "base_pedestal";
  baseMesh.position.y = 0.004;
  root.add(baseMesh);

  // 2. Main Sculptural Flacon Body (0.09m high, soft bevel transitions)
  const bodyGeo = new THREE.CylinderGeometry(0.044, 0.046, 0.088, 64);
  const bodyMesh = new THREE.Mesh(bodyGeo, matCeramic);
  bodyMesh.name = "flacon_body";
  bodyMesh.position.y = 0.052;
  root.add(bodyMesh);

  // 3. Shoulder Beveled Taper
  const shoulderGeo = new THREE.CylinderGeometry(0.02, 0.044, 0.018, 64);
  const shoulderMesh = new THREE.Mesh(shoulderGeo, matCeramic);
  shoulderMesh.name = "flacon_shoulder";
  shoulderMesh.position.y = 0.105;
  root.add(shoulderMesh);

  // 4. Gold Collar Neck
  const neckGeo = new THREE.CylinderGeometry(0.016, 0.018, 0.014, 64);
  const neckMesh = new THREE.Mesh(neckGeo, matGold);
  neckMesh.name = "neck_collar_gold";
  neckMesh.position.y = 0.119;
  root.add(neckMesh);

  // 5. Heavy Brushed Gold Cap
  const capGeo = new THREE.CylinderGeometry(0.024, 0.024, 0.042, 64);
  const capMesh = new THREE.Mesh(capGeo, matGold);
  capMesh.name = "cap_brushed_gold";
  capMesh.position.y = 0.147;
  root.add(capMesh);

  // 6. Tactile Knurled Micro-Rings on Cap
  for (let i = 0; i < 6; i++) {
    const ringGeo = new THREE.TorusGeometry(0.0242, 0.0006, 16, 64);
    const ringMesh = new THREE.Mesh(ringGeo, matAccent);
    ringMesh.name = `cap_knurl_ring_${i + 1}`;
    ringMesh.rotation.x = Math.PI / 2;
    ringMesh.position.y = 0.136 + i * 0.005;
    root.add(ringMesh);
  }

  // 7. Top Medallion Bevel & Seal
  const sealGeo = new THREE.CylinderGeometry(0.021, 0.024, 0.004, 64);
  const sealMesh = new THREE.Mesh(sealGeo, matGold);
  sealMesh.name = "cap_medallion_seal";
  sealMesh.position.y = 0.17;
  root.add(sealMesh);

  const crestGeo = new THREE.CylinderGeometry(0.016, 0.016, 0.002, 48);
  const crestMesh = new THREE.Mesh(crestGeo, matAccent);
  crestMesh.name = "cap_medallion_emboss";
  crestMesh.position.y = 0.173;
  root.add(crestMesh);

  // Return root with all transforms at origin
  return root;
}

const scene = new THREE.Scene();
const model = createLuxuryFlacon();
scene.add(model);

// Export to GLB
const outputPath = path.resolve(process.cwd(), "apps/web/public/models/product.glb");
fs.mkdirSync(path.dirname(outputPath), { recursive: true });

const exporter = new GLTFExporter();
exporter.parse(
  scene,
  (glb) => {
    fs.writeFileSync(outputPath, Buffer.from(glb));
    console.log(
      `✓ Successfully generated photorealistic GLB: ${outputPath} (${(
        glb.byteLength / 1024
      ).toFixed(1)} KB)`
    );
  },
  (err) => {
    console.error("Export failure:", err);
    process.exit(1);
  },
  { binary: true }
);
