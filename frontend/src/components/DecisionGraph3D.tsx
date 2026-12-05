import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';

export interface Graph3DNode {
  id: string;
  col: number;
  row: number;
  totalInCol: number;
  header: string;
  label: string;
  finding: string;
  tone: 'positive' | 'warning' | 'critical' | 'neutral' | 'accent';
}

export interface Graph3DEdge {
  id: string;
  source: string;
  target: string;
  severity: 'normal' | 'positive' | 'warning' | 'critical';
}

interface DecisionGraph3DProps {
  nodes: Graph3DNode[];
  edges: Graph3DEdge[];
  selectedNodeId: string | null;
  theme: 'dark' | 'light';
  resetSignal: number;
  onSelectNode: (id: string) => void;
  onWebglError: () => void;
}

function getTonePalette(tone: Graph3DNode['tone'], isDark: boolean, isSelected: boolean) {
  const cardBg = isSelected
    ? isDark
      ? '#252934'
      : '#fff5f0'
    : isDark
    ? '#1a1d24'
    : '#ffffff';

  const borderMap: Record<Graph3DNode['tone'], string> = {
    positive: isDark ? '#46b586' : '#176940',
    warning: isDark ? '#dfa13b' : '#b86e00',
    critical: isDark ? '#df6962' : '#b42820',
    accent: isDark ? '#ec7442' : '#c44b1d',
    neutral: isDark ? '#64748b' : '#7a8290',
  };

  return {
    cardBg,
    border: isSelected ? (isDark ? '#ec7442' : '#c44b1d') : borderMap[tone],
    badgeText: borderMap[tone],
    titleText: isDark ? '#f3f4f6' : '#16181d',
    findingText: isDark ? '#b4bac6' : '#4b5563',
    badgeBg: isDark ? 'rgba(255,255,255,0.06)' : 'rgba(22,24,29,0.05)',
  };
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number | number[]
) {
  if (typeof ctx.roundRect === 'function') {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
    return;
  }
  const rad = Array.isArray(r) ? r[0] : r;
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number
): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = '';
  let truncated = false;

  for (let i = 0; i < words.length; i++) {
    const word = words[i];
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      if (current) {
        lines.push(current);
        current = word;
      } else {
        lines.push(word);
        current = '';
      }
      if (lines.length === maxLines) {
        truncated = i < words.length - 1 || current.length > 0;
        current = '';
        break;
      }
    }
  }
  if (current && lines.length < maxLines) {
    lines.push(current);
  }
  if (lines.length === maxLines) {
    let last = lines[maxLines - 1];
    if (truncated || ctx.measureText(last).width > maxWidth) {
      while (ctx.measureText(last + '…').width > maxWidth && last.length > 3) {
        last = last.slice(0, -1);
      }
      lines[maxLines - 1] = last.endsWith('…') ? last : `${last}…`;
    }
  }
  return lines;
}

function createNodeTexture(
  node: Graph3DNode,
  isDark: boolean,
  isSelected: boolean
): THREE.CanvasTexture {
  const w = 512;
  const h = 236;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const pal = getTonePalette(node.tone, isDark, isSelected);
    const r = 22;

    // Card background
    ctx.fillStyle = pal.cardBg;
    drawRoundedRect(ctx, 6, 6, w - 12, h - 12, r);
    ctx.fill();

    // Left accent strip
    ctx.fillStyle = pal.border;
    drawRoundedRect(ctx, 6, 6, 12, h - 12, [r, 0, 0, r]);
    ctx.fill();

    // Border
    ctx.strokeStyle = pal.border;
    ctx.lineWidth = isSelected ? 5 : 2.5;
    drawRoundedRect(ctx, 6, 6, w - 12, h - 12, r);
    ctx.stroke();

    // Category pill
    ctx.font = '700 20px "Plus Jakarta Sans", sans-serif';
    const tagText = node.header.toUpperCase();
    const tagW = Math.min(ctx.measureText(tagText).width + 26, w - 70);
    ctx.fillStyle = pal.badgeBg;
    drawRoundedRect(ctx, 34, 24, tagW, 34, 8);
    ctx.fill();

    ctx.fillStyle = pal.badgeText;
    ctx.textBaseline = 'middle';
    ctx.fillText(tagText, 47, 41, tagW - 22);

    // Main title (up to 2 lines)
    ctx.fillStyle = pal.titleText;
    ctx.font = '700 26px "Plus Jakarta Sans", sans-serif';
    ctx.textBaseline = 'top';
    const titleLines = wrapText(ctx, node.label, w - 68, 2);
    titleLines.forEach((line, i) => {
      ctx.fillText(line, 34, 74 + i * 32);
    });

    // Short real finding (up to 2 lines)
    ctx.fillStyle = pal.findingText;
    ctx.font = '500 21px "Plus Jakarta Sans", sans-serif';
    const findingY = titleLines.length > 1 ? 148 : 124;
    const findingLines = wrapText(ctx, node.finding, w - 68, 2);
    findingLines.forEach((line, i) => {
      ctx.fillText(line, 34, findingY + i * 27);
    });
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  return texture;
}

export const DecisionGraph3D: React.FC<DecisionGraph3DProps> = ({
  nodes,
  edges,
  selectedNodeId,
  theme,
  resetSignal,
  onSelectNode,
  onWebglError,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const selectedRef = useRef<string | null>(selectedNodeId);
  selectedRef.current = selectedNodeId;
  const onSelectRef = useRef(onSelectNode);
  onSelectRef.current = onSelectNode;

  // Store mutable refs for pulse and camera reset without recreating WebGL context on selection
  const sceneObjectsRef = useRef<{
    nodeMap: Map<
      string,
      {
        data: Graph3DNode;
        pos: THREE.Vector3;
        group: THREE.Group;
        faceMat: THREE.MeshBasicMaterial;
        baseMat: THREE.MeshStandardMaterial;
      }
    >;
    edgeObjects: Array<{
      edge: Graph3DEdge;
      curve: THREE.CatmullRomCurve3;
      line: THREE.Line;
      mat: THREE.LineBasicMaterial;
    }>;
    pulsePool: Array<{
      mesh: THREE.Mesh;
      curve: THREE.CatmullRomCurve3;
      progress: number;
    }>;
    pulseGroup: THREE.Group;
    camera: THREE.PerspectiveCamera;
    spherical: { theta: number; phi: number; radius: number; targetX: number; targetY: number };
    updateCamera: () => void;
    renderFrame: () => void;
  } | null>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'default' });
      if (!renderer.getContext()) {
        renderer.dispose();
        onWebglError();
        return;
      }
    } catch {
      onWebglError();
      return;
    }

    const isDark = theme === 'dark';
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(container.clientWidth || 800, container.clientHeight || 540);
    renderer.setClearColor(isDark ? 0x101216 : 0xf4f3ef, 1);
    container.innerHTML = '';
    container.appendChild(renderer.domElement);
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';

    const scene = new THREE.Scene();
    const width = container.clientWidth || 800;
    const height = container.clientHeight || 540;
    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 200);

    // Subtle matte studio lighting
    const ambient = new THREE.AmbientLight(0xffffff, isDark ? 0.9 : 1.1);
    scene.add(ambient);
    const keyLight = new THREE.DirectionalLight(0xffffff, 0.65);
    keyLight.position.set(10, 18, 16);
    scene.add(keyLight);

    // Subtle ground grid plane in architectural space
    const grid = new THREE.GridHelper(
      46,
      23,
      isDark ? 0x2a2e38 : 0xd6d2c8,
      isDark ? 0x1a1d24 : 0xe8e5dc
    );
    grid.position.y = -7.2;
    scene.add(grid);

    const maxCol = Math.max(1, ...nodes.map((n) => n.col));
    const colSpacing = 4.6;
    const rowSpacing = 2.45;
    const xCenterOffset = (maxCol * colSpacing) / 2;

    const nodeMap = new Map<
      string,
      {
        data: Graph3DNode;
        pos: THREE.Vector3;
        group: THREE.Group;
        faceMat: THREE.MeshBasicMaterial;
        baseMat: THREE.MeshStandardMaterial;
      }
    >();

    const clickableMeshes: THREE.Mesh[] = [];
    const disposables: Array<{ dispose: () => void }> = [];

    const cardGeom = new THREE.BoxGeometry(3.45, 1.58, 0.14);
    const faceGeom = new THREE.PlaneGeometry(3.4, 1.54);
    disposables.push(cardGeom, faceGeom);

    for (const n of nodes) {
      const yOffset = ((n.totalInCol - 1) * rowSpacing) / 2;
      const x = n.col * colSpacing - xCenterOffset;
      const y = yOffset - n.row * rowSpacing;
      // Branching depth along Z axis so sources/checks form a genuine multi-plane 3D structure
      const z =
        n.col === 1 || n.col === 2
          ? (n.row % 2 === 0 ? 0.85 : -0.85)
          : n.col === 4
          ? (n.row % 2 === 0 ? 0.65 : -0.65)
          : 0;

      const pos = new THREE.Vector3(x, y, z);
      const group = new THREE.Group();
      group.position.copy(pos);

      const baseMat = new THREE.MeshStandardMaterial({
        color: isDark ? 0x222630 : 0xe5e2da,
        roughness: 0.7,
        metalness: 0.08,
      });
      const baseMesh = new THREE.Mesh(cardGeom, baseMat);
      baseMesh.userData.nodeId = n.id;

      const isSel = n.id === selectedRef.current;
      const tex = createNodeTexture(n, isDark, isSel);
      const faceMat = new THREE.MeshBasicMaterial({ map: tex });
      const faceMesh = new THREE.Mesh(faceGeom, faceMat);
      faceMesh.position.z = 0.075;
      faceMesh.userData.nodeId = n.id;

      disposables.push(baseMat, tex, faceMat);
      group.add(baseMesh);
      group.add(faceMesh);
      scene.add(group);
      clickableMeshes.push(faceMesh, baseMesh);

      nodeMap.set(n.id, { data: n, pos, group, faceMat, baseMat });
    }

    const edgeObjects: Array<{
      edge: Graph3DEdge;
      curve: THREE.CatmullRomCurve3;
      line: THREE.Line;
      mat: THREE.LineBasicMaterial;
    }> = [];

    for (const e of edges) {
      const src = nodeMap.get(e.source);
      const tgt = nodeMap.get(e.target);
      if (!src || !tgt) continue;

      const start = src.pos.clone().add(new THREE.Vector3(1.75, 0, 0));
      const end = tgt.pos.clone().add(new THREE.Vector3(-1.75, 0, 0));
      const midX = (start.x + end.x) / 2;
      const mid1 = new THREE.Vector3(midX, start.y, (start.z + end.z) * 0.5);
      const mid2 = new THREE.Vector3(midX, end.y, (start.z + end.z) * 0.5);
      const curve = new THREE.CatmullRomCurve3([start, mid1, mid2, end]);
      const pts = curve.getPoints(24);
      const geom = new THREE.BufferGeometry().setFromPoints(pts);

      const defaultColor =
        e.severity === 'critical'
          ? 0xdf6962
          : e.severity === 'warning'
          ? 0xdfa13b
          : e.severity === 'positive'
          ? 0x46b586
          : isDark
          ? 0x525a6b
          : 0x8b92a1;

      const mat = new THREE.LineBasicMaterial({
        color: defaultColor,
        transparent: true,
        opacity: 0.72,
      });
      const line = new THREE.Line(geom, mat);
      scene.add(line);
      disposables.push(geom, mat);
      edgeObjects.push({ edge: e, curve, line, mat });
    }

    const pulseGroup = new THREE.Group();
    scene.add(pulseGroup);

    const spherical = {
      theta: 0.22,
      phi: 1.38,
      radius: Math.max(22, maxCol * 4.1),
      targetX: 0,
      targetY: 0,
    };

    const updateCamera = () => {
      const sinPhi = Math.sin(spherical.phi);
      camera.position.set(
        spherical.targetX + spherical.radius * sinPhi * Math.sin(spherical.theta),
        spherical.targetY + spherical.radius * Math.cos(spherical.phi),
        spherical.radius * sinPhi * Math.cos(spherical.theta)
      );
      camera.lookAt(spherical.targetX, spherical.targetY, 0);
    };
    updateCamera();

    const renderFrame = () => {
      renderer.render(scene, camera);
    };

    sceneObjectsRef.current = {
      nodeMap,
      edgeObjects,
      pulsePool: [],
      pulseGroup,
      camera,
      spherical,
      updateCamera,
      renderFrame,
    };

    // Interaction: orbit drag, click pick, hover cursor, zoom
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let isDragging = false;
    let moved = false;
    let lastX = 0;
    let lastY = 0;

    const onPointerDown = (ev: PointerEvent) => {
      isDragging = true;
      moved = false;
      lastX = ev.clientX;
      lastY = ev.clientY;
    };

    const onPointerMove = (ev: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      if (isDragging) {
        const dx = ev.clientX - lastX;
        const dy = ev.clientY - lastY;
        if (Math.abs(dx) > 3 || Math.abs(dy) > 3) moved = true;
        lastX = ev.clientX;
        lastY = ev.clientY;
        spherical.theta -= dx * 0.006;
        spherical.phi = Math.max(0.65, Math.min(2.2, spherical.phi - dy * 0.005));
        updateCamera();
        renderFrame();
        return;
      }

      pointer.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(clickableMeshes, false);
      renderer.domElement.style.cursor = hits.length > 0 ? 'pointer' : 'grab';
    };

    const onPointerUp = (ev: PointerEvent) => {
      if (isDragging && !moved) {
        const rect = renderer.domElement.getBoundingClientRect();
        pointer.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
        pointer.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
        raycaster.setFromCamera(pointer, camera);
        const hits = raycaster.intersectObjects(clickableMeshes, false);
        const hitId = hits[0]?.object?.userData?.nodeId as string | undefined;
        if (hitId) {
          onSelectRef.current(hitId);
        }
      }
      isDragging = false;
    };

    const onWheel = (ev: WheelEvent) => {
      ev.preventDefault();
      spherical.radius = Math.max(11, Math.min(42, spherical.radius + ev.deltaY * 0.015));
      updateCamera();
      renderFrame();
    };

    const dom = renderer.domElement;
    dom.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    dom.addEventListener('wheel', onWheel, { passive: false });

    const resizeObserver = new ResizeObserver(() => {
      if (!container) return;
      const w = container.clientWidth || 800;
      const h = container.clientHeight || 540;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      renderFrame();
    });
    resizeObserver.observe(container);

    renderFrame();

    return () => {
      resizeObserver.disconnect();
      dom.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      dom.removeEventListener('wheel', onWheel);
      for (const d of disposables) {
        d.dispose();
      }
      renderer.dispose();
      if (dom.parentNode === container) {
        container.removeChild(dom);
      }
      sceneObjectsRef.current = null;
    };
  }, [nodes, edges, theme, onWebglError]);

  // Reset camera cleanly on button press
  useEffect(() => {
    const ctx = sceneObjectsRef.current;
    if (!ctx || resetSignal === 0) return;
    const maxCol = Math.max(1, ...nodes.map((n) => n.col));
    ctx.spherical.theta = 0.22;
    ctx.spherical.phi = 1.38;
    ctx.spherical.radius = Math.max(22, maxCol * 4.1);
    ctx.spherical.targetX = 0;
    ctx.spherical.targetY = 0;
    ctx.updateCamera();
    ctx.renderFrame();
  }, [resetSignal, nodes]);

  // Selection highlight + single-shot orange pulse along connected edges on state change
  useEffect(() => {
    const ctx = sceneObjectsRef.current;
    if (!ctx) return;

    const isDark = theme === 'dark';
    for (const [id, entry] of ctx.nodeMap.entries()) {
      const isSel = id === selectedNodeId;
      const nextTex = createNodeTexture(entry.data, isDark, isSel);
      entry.faceMat.map?.dispose();
      entry.faceMat.map = nextTex;
      entry.faceMat.needsUpdate = true;
      entry.group.scale.setScalar(isSel ? 1.07 : 1.0);
    }

    // Clear any previous pulse meshes
    while (ctx.pulseGroup.children.length > 0) {
      const child = ctx.pulseGroup.children[0] as THREE.Mesh;
      ctx.pulseGroup.remove(child);
      child.geometry.dispose();
      (child.material as THREE.Material).dispose();
    }

    const activeEdges: THREE.CatmullRomCurve3[] = [];
    for (const eo of ctx.edgeObjects) {
      const connected =
        Boolean(selectedNodeId) &&
        (eo.edge.source === selectedNodeId || eo.edge.target === selectedNodeId);

      if (connected) {
        eo.mat.color.setHex(isDark ? 0xec7442 : 0xc44b1d);
        eo.mat.opacity = 1;
        activeEdges.push(eo.curve);
      } else {
        const baseHex =
          eo.edge.severity === 'critical'
            ? 0xdf6962
            : eo.edge.severity === 'warning'
            ? 0xdfa13b
            : eo.edge.severity === 'positive'
            ? 0x46b586
            : isDark
            ? 0x525a6b
            : 0x8b92a1;
        eo.mat.color.setHex(baseHex);
        eo.mat.opacity = selectedNodeId ? 0.35 : 0.72;
      }
    }

    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (reducedMotion || activeEdges.length === 0) {
      ctx.renderFrame();
      return;
    }

    const pulseMeshes: Array<{ mesh: THREE.Mesh; curve: THREE.CatmullRomCurve3 }> = [];
    const sphereGeom = new THREE.SphereGeometry(0.14, 12, 12);
    const sphereMat = new THREE.MeshBasicMaterial({ color: isDark ? 0xec7442 : 0xc44b1d });

    for (const curve of activeEdges.slice(0, 8)) {
      const mesh = new THREE.Mesh(sphereGeom, sphereMat);
      ctx.pulseGroup.add(mesh);
      pulseMeshes.push({ mesh, curve });
    }

    let rafId = 0;
    const start = performance.now();
    const duration = 850;

    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      for (const item of pulseMeshes) {
        item.mesh.position.copy(item.curve.getPointAt(t));
      }
      ctx.renderFrame();
      if (t < 1) {
        rafId = requestAnimationFrame(tick);
      } else {
        for (const item of pulseMeshes) {
          ctx.pulseGroup.remove(item.mesh);
        }
        sphereGeom.dispose();
        sphereMat.dispose();
        ctx.renderFrame();
      }
    };
    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      for (const item of pulseMeshes) {
        ctx.pulseGroup.remove(item.mesh);
      }
      sphereGeom.dispose();
      sphereMat.dispose();
    };
  }, [selectedNodeId, theme]);

  return <div ref={containerRef} className="h-full w-full select-none" />;
};
