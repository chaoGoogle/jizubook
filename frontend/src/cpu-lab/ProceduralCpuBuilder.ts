import * as THREE from 'three';

function createIhsTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d')!;

  // Brushed metallic nickel base
  const grad = ctx.createLinearGradient(0, 0, 1024, 1024);
  grad.addColorStop(0, '#c8d1db');
  grad.addColorStop(0.45, '#aeb8c4');
  grad.addColorStop(1, '#8c96a4');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1024, 1024);

  // Fine brushed metal lines
  ctx.strokeStyle = 'rgba(255,255,255,0.06)';
  ctx.lineWidth = 1;
  for (let y = 0; y < 1024; y += 3) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(1024, y);
    ctx.stroke();
  }

  // Subtle etched border
  ctx.strokeStyle = 'rgba(55, 65, 80, 0.25)';
  ctx.lineWidth = 6;
  ctx.strokeRect(72, 72, 880, 880);

  // Laser-etched CPU markings
  ctx.fillStyle = 'rgba(42, 48, 58, 0.72)';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '700 132px "Segoe UI", Arial, sans-serif';
  ctx.fillText('CPU', 512, 430);

  ctx.font = '500 58px "Segoe UI", Arial, sans-serif';
  ctx.fillStyle = 'rgba(50, 58, 68, 0.58)';
  ctx.fillText('Intel® Core™', 512, 560);

  ctx.font = '400 28px "Consolas", monospace';
  ctx.fillStyle = 'rgba(60, 68, 78, 0.48)';
  ctx.fillText('x86-64 ARCHITECTURE · 3D LAB', 512, 650);

  // Corner triangle marker
  ctx.fillStyle = 'rgba(205, 165, 65, 0.85)';
  ctx.beginPath();
  ctx.moveTo(95, 929);
  ctx.lineTo(165, 929);
  ctx.lineTo(95, 859);
  ctx.closePath();
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function createSubstrateTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#1d563c';
  ctx.fillRect(0, 0, 1024, 1024);

  // Micro copper trace grid
  ctx.strokeStyle = 'rgba(84, 178, 120, 0.35)';
  ctx.lineWidth = 2;
  for (let i = 48; i < 976; i += 24) {
    ctx.beginPath();
    ctx.moveTo(i, 48);
    ctx.lineTo(i, 976);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(48, i);
    ctx.lineTo(976, i);
    ctx.stroke();
  }

  // Central inner pad area
  ctx.fillStyle = '#174330';
  ctx.fillRect(210, 210, 604, 604);
  ctx.strokeStyle = '#d4af37';
  ctx.lineWidth = 5;
  ctx.strokeRect(210, 210, 604, 604);

  // Gold perimeter micro-pads
  ctx.fillStyle = '#d8b44c';
  for (let i = 80; i <= 944; i += 28) {
    ctx.fillRect(i - 6, 48, 12, 22);
    ctx.fillRect(i - 6, 954, 12, 22);
    ctx.fillRect(48, i - 6, 22, 12);
    ctx.fillRect(954, i - 6, 22, 12);
  }

  // Corner gold alignment markers
  ctx.fillStyle = '#eab308';
  ctx.beginPath();
  ctx.arc(92, 92, 18, 0, Math.PI * 2);
  ctx.arc(932, 92, 18, 0, Math.PI * 2);
  ctx.arc(932, 932, 18, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function createDieTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d')!;

  // Iridescent holographic silicon wafer gradient
  const grad = ctx.createLinearGradient(0, 0, 1024, 1024);
  grad.addColorStop(0, '#38f2ff');
  grad.addColorStop(0.25, '#4b7bff');
  grad.addColorStop(0.5, '#a855f7');
  grad.addColorStop(0.75, '#f59e0b');
  grad.addColorStop(1, '#22d3ee');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1024, 1024);

  // Simulated CPU core & SRAM cache die blocks
  const blocks = [
    [40, 40, 280, 280],
    [350, 40, 280, 280],
    [660, 40, 320, 280],
    [40, 350, 440, 290],
    [510, 350, 470, 290],
    [40, 670, 280, 310],
    [350, 670, 280, 310],
    [660, 670, 320, 310],
  ];

  blocks.forEach(([x, y, w, h], idx) => {
    ctx.fillStyle = idx % 2 === 0 ? 'rgba(15, 28, 58, 0.36)' : 'rgba(255, 255, 255, 0.14)';
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.42)';
    ctx.lineWidth = 3;
    ctx.strokeRect(x, y, w, h);

    // Fine wafer sub-grid inside each core/cache block
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
    ctx.lineWidth = 1;
    for (let gx = x + 16; gx < x + w; gx += 16) {
      ctx.beginPath();
      ctx.moveTo(gx, y);
      ctx.lineTo(gx, y + h);
      ctx.stroke();
    }
    for (let gy = y + 16; gy < y + h; gy += 16) {
      ctx.beginPath();
      ctx.moveTo(x, gy);
      ctx.lineTo(x + w, gy);
      ctx.stroke();
    }
  });

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

export function buildProceduralCpu(): THREE.Group {
  const root = new THREE.Group();
  root.name = 'Procedural_CPU_Root';

  // 1. Layer_IHS (Top brushed metallic silver heat spreader)
  const ihsGroup = new THREE.Group();
  ihsGroup.name = 'Layer_IHS';
  ihsGroup.position.y = 1.52;

  const ihsMat = new THREE.MeshStandardMaterial({
    map: createIhsTexture(),
    metalness: 0.88,
    roughness: 0.24,
  });
  const ihsSideMat = new THREE.MeshStandardMaterial({
    color: 0xbcc6d2,
    metalness: 0.9,
    roughness: 0.22,
  });

  const ihsTop = new THREE.Mesh(new THREE.BoxGeometry(2.86, 0.24, 2.86), [
    ihsSideMat,
    ihsSideMat,
    ihsMat,
    ihsSideMat,
    ihsSideMat,
    ihsSideMat,
  ]);
  ihsTop.position.y = 0.08;
  ihsGroup.add(ihsTop);

  const ihsFlange = new THREE.Mesh(
    new THREE.BoxGeometry(3.26, 0.1, 3.26),
    ihsSideMat
  );
  ihsFlange.position.y = -0.08;
  ihsGroup.add(ihsFlange);
  root.add(ihsGroup);

  // 2. Layer_Substrate (Emerald green multi-layer PCB substrate)
  const subGroup = new THREE.Group();
  subGroup.name = 'Layer_Substrate';
  subGroup.position.y = 0.92;

  const subTopMat = new THREE.MeshStandardMaterial({
    map: createSubstrateTexture(),
    metalness: 0.28,
    roughness: 0.42,
  });
  const subSideMat = new THREE.MeshStandardMaterial({
    color: 0x1a4731,
    metalness: 0.25,
    roughness: 0.5,
  });
  const subMesh = new THREE.Mesh(new THREE.BoxGeometry(3.38, 0.14, 3.38), [
    subSideMat,
    subSideMat,
    subTopMat,
    subSideMat,
    subSideMat,
    subSideMat,
  ]);
  subGroup.add(subMesh);
  root.add(subGroup);

  // 3. Layer_Die (Iridescent holographic silicon die + interposer frame)
  const dieGroup = new THREE.Group();
  dieGroup.name = 'Layer_Die';
  dieGroup.position.y = 0.34;

  const interposerMat = new THREE.MeshPhysicalMaterial({
    color: 0x16243b,
    metalness: 0.35,
    roughness: 0.25,
    transparent: true,
    opacity: 0.72,
  });
  const interposer = new THREE.Mesh(
    new THREE.BoxGeometry(3.12, 0.06, 3.12),
    interposerMat
  );
  interposer.position.y = -0.05;
  dieGroup.add(interposer);

  const dieMat = new THREE.MeshPhysicalMaterial({
    map: createDieTexture(),
    metalness: 0.75,
    roughness: 0.12,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
    emissive: new THREE.Color('#2b6cb0'),
    emissiveIntensity: 0.35,
  });
  const dieSideMat = new THREE.MeshStandardMaterial({
    color: 0x263144,
    metalness: 0.8,
    roughness: 0.25,
  });
  const dieMesh = new THREE.Mesh(new THREE.BoxGeometry(1.92, 0.16, 1.92), [
    dieSideMat,
    dieSideMat,
    dieMat,
    dieSideMat,
    dieSideMat,
    dieSideMat,
  ]);
  dieMesh.position.y = 0.05;
  dieGroup.add(dieMesh);
  root.add(dieGroup);

  // 4. Layer_InternalCircuit (Gunmetal frame + micro SMD components)
  const circuitGroup = new THREE.Group();
  circuitGroup.name = 'Layer_InternalCircuit';
  circuitGroup.position.y = -0.26;

  const frameMat = new THREE.MeshStandardMaterial({
    color: 0x242b36,
    metalness: 0.72,
    roughness: 0.34,
  });
  const frameBase = new THREE.Mesh(
    new THREE.BoxGeometry(3.42, 0.22, 3.42),
    frameMat
  );
  circuitGroup.add(frameBase);

  const chipMat = new THREE.MeshStandardMaterial({
    color: 0x111824,
    metalness: 0.55,
    roughness: 0.35,
  });
  const smdGoldMat = new THREE.MeshStandardMaterial({
    color: 0xd9a93b,
    metalness: 0.9,
    roughness: 0.22,
  });

  // Populate miniature silicon dies & SMD capacitors
  const chipGeo = new THREE.BoxGeometry(0.42, 0.1, 0.42);
  for (let gx = -1; gx <= 1; gx++) {
    for (let gz = -1; gz <= 1; gz++) {
      const chip = new THREE.Mesh(chipGeo, chipMat);
      chip.position.set(gx * 0.72, 0.14, gz * 0.72);
      circuitGroup.add(chip);
    }
  }

  const smdGeo = new THREE.BoxGeometry(0.11, 0.06, 0.06);
  const smdCount = 64;
  const smdInst = new THREE.InstancedMesh(smdGeo, smdGoldMat, smdCount);
  const dummy = new THREE.Object3D();
  let idx = 0;
  for (let side = 0; side < 4; side++) {
    for (let k = 0; k < 16; k++) {
      const t = -1.35 + (k / 15) * 2.7;
      if (side === 0) dummy.position.set(t, 0.13, -1.42);
      else if (side === 1) dummy.position.set(t, 0.13, 1.42);
      else if (side === 2) dummy.position.set(-1.42, 0.13, t);
      else dummy.position.set(1.42, 0.13, t);
      dummy.rotation.y = side >= 2 ? Math.PI / 2 : 0;
      dummy.updateMatrix();
      smdInst.setMatrixAt(idx++, dummy.matrix);
    }
  }
  circuitGroup.add(smdInst);
  root.add(circuitGroup);

  // 5. Layer_Pins (Green base + 18x18 instanced gold pins)
  const pinsGroup = new THREE.Group();
  pinsGroup.name = 'Layer_Pins';
  pinsGroup.position.y = -0.84;

  const pinPlate = new THREE.Mesh(
    new THREE.BoxGeometry(3.38, 0.12, 3.38),
    subSideMat
  );
  pinPlate.position.y = 0.06;
  pinsGroup.add(pinPlate);

  const gridN = 18;
  const pinGeo = new THREE.CylinderGeometry(0.022, 0.022, 0.26, 6);
  const pinMat = new THREE.MeshStandardMaterial({
    color: 0xf0c24b,
    metalness: 0.94,
    roughness: 0.18,
  });
  const totalPins = gridN * gridN;
  const pinsInst = new THREE.InstancedMesh(pinGeo, pinMat, totalPins);
  let pIdx = 0;
  const span = 2.92;
  for (let ix = 0; ix < gridN; ix++) {
    for (let iz = 0; iz < gridN; iz++) {
      const px = -span / 2 + (ix / (gridN - 1)) * span;
      const pz = -span / 2 + (iz / (gridN - 1)) * span;
      dummy.position.set(px, -0.12, pz);
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      pinsInst.setMatrixAt(pIdx++, dummy.matrix);
    }
  }
  pinsGroup.add(pinsInst);
  root.add(pinsGroup);

  // 6. Pedestal_Base (Sci-fi circular stage + double glowing neon blue LED rings)
  const pedestalGroup = new THREE.Group();
  pedestalGroup.name = 'Pedestal_Base';
  pedestalGroup.position.y = -1.48;

  const darkMetal = new THREE.MeshStandardMaterial({
    color: 0x0e1829,
    metalness: 0.85,
    roughness: 0.25,
  });
  const coreColumn = new THREE.Mesh(
    new THREE.CylinderGeometry(1.15, 1.32, 0.5, 48),
    darkMetal
  );
  coreColumn.position.y = 0.22;
  pedestalGroup.add(coreColumn);

  const baseDisc = new THREE.Mesh(
    new THREE.CylinderGeometry(3.3, 3.6, 0.2, 64),
    darkMetal
  );
  baseDisc.position.y = -0.05;
  pedestalGroup.add(baseDisc);

  const neonMat = new THREE.MeshStandardMaterial({
    color: 0x0088ff,
    emissive: new THREE.Color('#0088ff'),
    emissiveIntensity: 0.95,
    roughness: 0.15,
    metalness: 0.1,
  });

  const innerRing = new THREE.Mesh(
    new THREE.TorusGeometry(2.15, 0.045, 16, 96),
    neonMat
  );
  innerRing.rotation.x = Math.PI / 2;
  innerRing.position.y = 0.06;
  pedestalGroup.add(innerRing);

  const outerRing = new THREE.Mesh(
    new THREE.TorusGeometry(2.85, 0.055, 16, 112),
    neonMat
  );
  outerRing.rotation.x = Math.PI / 2;
  outerRing.position.y = 0.05;
  pedestalGroup.add(outerRing);

  root.add(pedestalGroup);
  return root;
}
