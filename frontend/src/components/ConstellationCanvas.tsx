// components/ConstellationCanvas.tsx
// Canvas 2D constellation — proper polygon stars, visible lines, no layout drift
// Pattern: same rAF loop as AmbientParticles, ctx.shadowBlur for glow

import { useEffect, useRef, useState, useMemo, useCallback } from 'react';
import type { RecentStory, ChildProfile } from '../types';

// ── Colour palette ─────────────────────────────────────────────────────────────
const STAR_COLOURS = [
  '#8B9FD4', '#7FB685', '#F0B775', '#D4838F',
  '#FFD166', '#E88B72', '#9880C8', '#5BBEEA',
];
function starColour(seed: string) {
  let h = 0;
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) >>> 0;
  return STAR_COLOURS[h % STAR_COLOURS.length];
}

// ── Star polygon — proper pointy ✦ shape ───────────────────────────────────────
// numPoints=4 + innerRatio=0.12 gives the classic sharp 4-point star
function drawStarPolygon(
  ctx: CanvasRenderingContext2D,
  x: number, y: number,
  outerR: number,
  colour: string,
  alpha: number,
  glowPx: number,
  numPoints = 4,
  innerRatio = 0.12,
) {
  const innerR = outerR * innerRatio;
  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
  ctx.shadowColor = colour;
  ctx.shadowBlur = glowPx;
  ctx.fillStyle = colour;
  ctx.beginPath();
  const step = Math.PI / numPoints;
  for (let i = 0; i < numPoints * 2; i++) {
    const angle = i * step - Math.PI / 2;
    const r = i % 2 === 0 ? outerR : innerR;
    const px = x + Math.cos(angle) * r;
    const py = y + Math.sin(angle) * r;
    i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  // Core bright disc
  ctx.shadowBlur = glowPx * 0.5;
  ctx.globalAlpha = alpha * 0.9;
  ctx.beginPath();
  ctx.arc(x, y, outerR * 0.22, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

// ── Profile hexagon ─────────────────────────────────────────────────────────────
function drawHexagon(
  ctx: CanvasRenderingContext2D,
  x: number, y: number,
  r: number,
  alpha: number,
  t: number,
) {
  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, alpha));

  // Outer pulsing ring
  const ringR = r * 1.7 + 3 * Math.sin(t * 0.002);
  ctx.shadowColor = '#FFD166';
  ctx.shadowBlur = 20;
  ctx.strokeStyle = 'rgba(255,209,102,0.35)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(x, y, ringR, 0, Math.PI * 2);
  ctx.stroke();

  // Hex fill
  ctx.shadowBlur = 30;
  ctx.fillStyle = '#FFD166';
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = (Math.PI / 3) * i - Math.PI / 6;
    const px = x + r * Math.cos(a);
    const py = y + r * Math.sin(a);
    i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();

  // Hex border
  ctx.shadowBlur = 0;
  ctx.strokeStyle = 'rgba(255,248,240,0.5)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Emoji — rendered via fillText
  ctx.shadowBlur = 0;
  ctx.globalAlpha = alpha;
  ctx.font = `${r * 0.95}px serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('🦊', x, y + r * 0.05);

  ctx.restore();
}

// ── Edge line ───────────────────────────────────────────────────────────────────
function drawLine(
  ctx: CanvasRenderingContext2D,
  x1: number, y1: number,
  x2: number, y2: number,
  alpha: number,
  gold = false,
) {
  if (alpha <= 0) return;
  ctx.save();
  ctx.globalAlpha = Math.min(alpha, 1);
  ctx.setLineDash([5, 8]);
  ctx.lineDashOffset = 0;
  ctx.strokeStyle = gold ? 'rgba(255,209,102,0.85)' : 'rgba(200,192,184,0.55)';
  ctx.lineWidth = gold ? 1.8 : 1.2;
  ctx.shadowColor = gold ? '#FFD166' : 'transparent';
  ctx.shadowBlur = gold ? 6 : 0;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
  ctx.restore();
}

// ── Label ───────────────────────────────────────────────────────────────────────
function drawLabel(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number, y: number,
  alpha: number,
) {
  if (alpha <= 0) return;
  const label = text.length > 14 ? text.slice(0, 13) + '…' : text;
  ctx.save();
  ctx.globalAlpha = alpha * 0.8;
  ctx.font = '500 11px Nunito, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.shadowColor = 'rgba(0,0,0,0.9)';
  ctx.shadowBlur = 5;
  ctx.fillStyle = '#FFF8F0';
  ctx.fillText(label, x, y);
  ctx.restore();
}

// ── Layout — star-of-stars hierarchy ─────────────────────────────────────────
//
//  Ring 0:  Profile hexagon (center)
//  Ring 1:  5 story-stars in a pentagon around profile (R1 = 140px)
//  Ring 2:  Extra stories fill ring-1[0] COMPLETELY (5 children) first,
//           then ring-1[1], then ring-1[2], etc. — sequential, not round-robin
//
//  Each ring-1 star holds MAX_CHILDREN=5, so a full galaxy = 1+5+25 = 31

export interface StarNode {
  id: string;
  label: string;
  x: number; y: number;
  r: number;
  colour: string;
  isProfile: boolean;
  story: RecentStory | null;
  parentId: string | null;
}

const R1 = 150;         // profile → ring-1 radius
const R_OUTER = 270;    // outer circle radius (ring-2 children all sit here)
const MAX_CHILDREN = 3; // 3 children per ring-1 star

// Angular step per child: 360° / (5 parents × 3 children) = 24° = 2π/15
const CHILD_STEP = (2 * Math.PI) / (5 * MAX_CHILDREN); // ≈ 0.4189 rad

function buildNodes(
  profile: ChildProfile,
  stories: RecentStory[],
  W: number, H: number,
): StarNode[] {
  const cx = W * 0.5;
  const cy = H * 0.42;

  const nodes: StarNode[] = [];

  // ── Profile center ──
  nodes.push({
    id: 'profile', label: profile.name || 'You',
    x: cx, y: cy, r: 18, colour: '#FFD166',
    isProfile: true, story: null, parentId: null,
  });

  const ring1: StarNode[] = [];

  stories.forEach((story, i) => {
    if (i < 5) {
      // ── Ring 1: pentagon, start from top (−90°), 72° apart ──
      const angle = (i / 5) * Math.PI * 2 - Math.PI / 2;
      const node: StarNode = {
        id: story.id, label: story.title,
        x: cx + Math.cos(angle) * R1,
        y: cy + Math.sin(angle) * R1,
        r: 24, colour: starColour(story.id),
        isProfile: false, story, parentId: 'profile',
      };
      nodes.push(node);
      ring1.push(node);
    } else {
      // ── Ring 2: all children on outer circle ──
      // storyIdx=0..14, parentIdx=0..4, childIdx=0..2
      const storyIdx  = i - 5;
      const parentIdx = Math.floor(storyIdx / MAX_CHILDREN);
      const childIdx  = storyIdx % MAX_CHILDREN;

      if (parentIdx >= ring1.length) return; // no parent yet (ring-1 still building)

      const parent = ring1[parentIdx];
      // Center of this parent's child-group = parent's angle from center
      const parentAngle = Math.atan2(parent.y - cy, parent.x - cx);

      // Child angle: spread evenly around parentAngle
      // childIdx 0 → −1 step, 1 → 0 step, 2 → +1 step
      const childAngle = parentAngle + (childIdx - 1) * CHILD_STEP;

      nodes.push({
        id: story.id, label: story.title,
        x: cx + Math.cos(childAngle) * R_OUTER,
        y: cy + Math.sin(childAngle) * R_OUTER,
        r: 18, colour: starColour(story.id),
        isProfile: false, story, parentId: parent.id,
      });
    }
  });

  return nodes;
}

// ── Edge set — parent → child only (no crossing) ─────────────────────────────
function buildEdges(nodes: StarNode[]) {
  const edges: Array<{ from: StarNode; to: StarNode }> = [];
  const byId = new Map(nodes.map(n => [n.id, n]));
  for (const node of nodes) {
    if (node.parentId === null) continue;
    const parent = byId.get(node.parentId);
    if (parent) edges.push({ from: parent, to: node });
  }
  return edges;
}

// ── Hit test ────────────────────────────────────────────────────────────────────
function hitTest(nodes: StarNode[], wx: number, wy: number) {
  for (const n of [...nodes].reverse()) {
    if (Math.hypot(wx - n.x, wy - n.y) <= n.r * 2.2) return n;
  }
  return null;
}

// ── Component ──────────────────────────────────────────────────────────────────

export interface ConstellationCanvasProps {
  profile: ChildProfile;
  stories: RecentStory[];
  mode: 'library' | 'completion';
  newStory?: RecentStory;
  highlightId?: string;
  onStarSelect?: (story: RecentStory | null) => void;
  onProfileTap?: () => void;   // fires when user taps the center profile hexagon
}

export default function ConstellationCanvas({
  profile, stories, mode, newStory, highlightId, onStarSelect, onProfileTap,
}: ConstellationCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const rafRef = useRef<number>(0);
  const startTime = useRef(performance.now());

  // Pan: starts so canvas center is at screen center
  const panOffset = useRef({ x: 0, y: 0 });
  const [dims, setDims] = useState({ w: 0, h: 0 });
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const ro = new ResizeObserver(e => {
      const { width, height } = e[0].contentRect;
      setDims({ w: width, h: height });
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Canvas = screen size. World pans via ctx.translate.
  const W = dims.w || 390;
  const H = dims.h || 844;

  // All nodes — in completion mode ensure newStory is LAST so it gets the
  // correct outer ring position (recentStories is newest-first, so without
  // this fix newStory lands at ring-1 slot 0 instead of the next outer slot).
  const allNodes = useMemo(() => {
    if (mode === 'completion' && newStory) {
      const others = stories.filter(s => s.id !== newStory.id);
      return buildNodes(profile, [...others, newStory], W, H);
    }
    return buildNodes(profile, stories, W, H);
  }, [profile, stories, mode, newStory, W, H]);

  const existingNodes = useMemo(() =>
    newStory
      ? buildNodes(profile, stories.filter(s => s.id !== newStory.id), W, H)
      : allNodes,
    [profile, stories, newStory, allNodes, W, H]);

  const newNode = useMemo(() =>
    newStory ? allNodes.find(n => n.id === newStory.id) ?? null : null,
    [allNodes, newStory]);

  // prevNode is the parent of newNode (via parentId), not the array predecessor
  const prevNode = useMemo(() => {
    if (!newNode) return null;
    return allNodes.find(n => n.id === newNode.parentId) ?? allNodes[0];
  }, [allNodes, newNode]);

  const edges = useMemo(() =>
    buildEdges(mode === 'completion' ? existingNodes : allNodes),
    [mode, existingNodes, allNodes]);

  const [selectedId, setSelectedId] = useState<string | null>(null);

  // In completion mode: pan so the new star appears in the top third of screen
  useEffect(() => {
    if (mode !== 'completion' || !newNode || dims.w === 0) return;
    panOffset.current = {
      x: dims.w * 0.5  - newNode.x,
      y: dims.h * 0.25 - newNode.y,
    };
  }, [mode, newNode, dims]);

  // ── Render loop ──────────────────────────────────────────────────────────────
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || dims.w === 0) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const EDGE_STAGGER = 280;  // ms between edges starting
    const EDGE_DUR = 800;      // ms to draw each edge
    const NODE_STAGGER = 120;
    const NODE_DUR = 500;

    const draw = (now: number) => {
      const elapsed = now - startTime.current;
      const t = elapsed;

      ctx.clearRect(0, 0, canvas.width, canvas.height);

      const ox = panOffset.current.x;
      const oy = panOffset.current.y;

      const displayNodes = mode === 'completion' ? existingNodes : allNodes;

      // ── Draw edges ──
      edges.forEach((edge, i) => {
        // In completion mode existing edges draw instantly — only the birth line animates
        const prog = mode === 'completion'
          ? 1
          : Math.min(1, Math.max(0, (elapsed - (i * EDGE_STAGGER + 100)) / EDGE_DUR));
        if (prog <= 0) return;
        const ex = edge.from.x + (edge.to.x - edge.from.x) * prog;
        const ey = edge.from.y + (edge.to.y - edge.from.y) * prog;
        drawLine(ctx,
          edge.from.x + ox, edge.from.y + oy,
          ex + ox, ey + oy,
          Math.min(prog * 1.5, 1),
        );
      });

      // ── Birth line (completion mode) ──
      if (mode === 'completion' && newNode && prevNode) {
        const lineStart = 500;
        const lineProg = Math.min(1, Math.max(0, (elapsed - lineStart) / 1200));
        if (lineProg > 0) {
          const tx = prevNode.x + (newNode.x - prevNode.x) * lineProg;
          const ty = prevNode.y + (newNode.y - prevNode.y) * lineProg;
          drawLine(ctx,
            prevNode.x + ox, prevNode.y + oy,
            tx + ox, ty + oy,
            lineProg, true // gold birth line
          );
        }
      }

      // ── Draw nodes ──
      displayNodes.forEach((node, i) => {
        // In completion mode existing nodes appear instantly
        const alpha = mode === 'completion'
          ? 1
          : Math.min(1, Math.max(0, (elapsed - (i * NODE_STAGGER + 300)) / NODE_DUR));
        if (alpha <= 0) return;

        const twinkle = 0.85 + 0.15 * Math.sin(t * 0.002 + i * 0.85);
        const glow = node.isProfile ? 36 : (16 + 10 * Math.sin(t * 0.0018 + i));
        const nx = node.x + ox;
        const ny = node.y + oy;

        if (node.isProfile) {
          drawHexagon(ctx, nx, ny, node.r, alpha, t);
          drawLabel(ctx, node.label, nx, ny + node.r * 1.9, alpha);
        } else {
          drawStarPolygon(ctx, nx, ny, node.r, node.colour, alpha * twinkle, glow);
          // Selected / highlighted ring
          if (selectedId === node.id || highlightId === node.id) {
            ctx.save();
            ctx.globalAlpha = 0.6;
            ctx.strokeStyle = node.colour;
            ctx.lineWidth = 2;
            ctx.setLineDash([]);
            ctx.shadowColor = node.colour;
            ctx.shadowBlur = 14;
            ctx.beginPath();
            ctx.arc(nx, ny, node.r * 2 + 4 * Math.sin(t * 0.004), 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
          }
          drawLabel(ctx, node.label, nx, ny + node.r + 6, alpha);
        }
      });

      // ── New star birth (completion mode) ──
      if (mode === 'completion' && newNode) {
        const starStart = 1800; // after line finishes
        const starProg = Math.min(1, Math.max(0, (elapsed - starStart) / 700));
        if (starProg > 0) {
          const scale = 0.2 + 0.8 * (1 - Math.pow(1 - starProg, 3));
          const glow = 20 + 30 * scale;
          const nx = newNode.x + ox;
          const ny = newNode.y + oy;
          ctx.save();
          ctx.translate(nx, ny);
          ctx.scale(scale, scale);
          ctx.translate(-nx, -ny);
          drawStarPolygon(ctx, nx, ny, newNode.r * 1.4, newNode.colour, starProg, glow);
          // Draw highlight ring on new star once it's fully born
          if (starProg > 0.9) {
            ctx.save();
            ctx.globalAlpha = 0.6 * (starProg - 0.9) / 0.1;
            ctx.strokeStyle = newNode.colour;
            ctx.lineWidth = 2;
            ctx.setLineDash([]);
            ctx.shadowColor = newNode.colour;
            ctx.shadowBlur = 14;
            ctx.beginPath();
            ctx.arc(nx, ny, newNode.r * 1.4 * 2 + 4 * Math.sin(t * 0.004), 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
          }
          ctx.restore();
          if (starProg > 0.95) {
            drawLabel(ctx, newNode.label, nx, ny + newNode.r * 1.4 + 6, starProg);
          }
        }
      }

      rafRef.current = requestAnimationFrame(draw);
    };

    rafRef.current = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(rafRef.current);
  }, [dims, mode, allNodes, existingNodes, edges, newNode, prevNode, selectedId, highlightId]);

  // ── Pointer events ───────────────────────────────────────────────────────────
  const pointerDown = useRef<{ px: number; py: number; ox: number; oy: number } | null>(null);
  const dragged = useRef(false);

  const maxPan = useMemo(() => {
    // Nodes can spread up to ~600px outside the screen centre
    return { x: 300, y: 300 };
  }, []);

  const handlePointerDown = useCallback((e: React.PointerEvent) => {
    pointerDown.current = {
      px: e.clientX, py: e.clientY,
      ox: panOffset.current.x, oy: panOffset.current.y,
    };
    dragged.current = false;
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
  }, []);

  const handlePointerMove = useCallback((e: React.PointerEvent) => {
    if (!pointerDown.current) return;
    const dx = e.clientX - pointerDown.current.px;
    const dy = e.clientY - pointerDown.current.py;
    if (Math.hypot(dx, dy) > 5) dragged.current = true;
    if (!dragged.current) return;
    panOffset.current = {
      x: Math.max(-maxPan.x, Math.min(maxPan.x, pointerDown.current.ox + dx)),
      y: Math.max(-maxPan.y, Math.min(maxPan.y, pointerDown.current.oy + dy)),
    };
  }, [maxPan]);

  const handlePointerUp = useCallback((e: React.PointerEvent) => {
    if (!pointerDown.current) return;
    if (!dragged.current) {
      // Tap → hit test
      const rect = canvasRef.current!.getBoundingClientRect();
      const cx = e.clientX - rect.left - panOffset.current.x;
      const cy = e.clientY - rect.top - panOffset.current.y;
      const hit = hitTest(allNodes, cx, cy);
      if (hit?.isProfile) {
        // Profile hexagon tapped → parent controls
        onProfileTap?.();
      } else {
        const nextId = hit ? (selectedId === hit.id ? null : hit.id) : null;
        setSelectedId(nextId);
        onStarSelect?.(nextId ? (hit?.story ?? null) : null);
      }
    }
    pointerDown.current = null;
  }, [allNodes, selectedId, onStarSelect, onProfileTap]);

  return (
    <div ref={containerRef} style={{ position: 'absolute', inset: 0, overflow: 'hidden' }}>
      <canvas
        ref={canvasRef}
        width={W}
        height={H}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        style={{
          width: '100%', height: '100%',
          cursor: mode === 'library' ? 'grab' : 'default',
          touchAction: 'none',
          display: 'block',
        }}
      />
    </div>
  );
}
