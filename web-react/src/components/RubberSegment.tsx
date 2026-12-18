'use client';

import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from 'react';

import './RubberSegment.css';

const SPRING_UI = { type: 'spring', duration: 0.3, bounce: 0 } as const;
const SPRING_MOMENTUM = { type: 'spring', duration: 0.4, bounce: 0.2 } as const;
const SPRING_RELAX = { type: 'spring', duration: 0.16, bounce: 0 } as const;
const DILATE = 0.19;
const HANDOFF = 0.105;
const FLICK = 110;
const MAX_VELOCITY = 2000;
const DEADZONE = 4;
const SLOP = 10;
const RUBBER = 0.55;
const SIZES = {
  sm: { height: 28, font: 12, pad: 10, min: 36 },
  md: { height: 40, font: 13, pad: 15, min: 44 },
  lg: { height: 44, font: 14, pad: 18, min: 48 },
} as const;

type Size = keyof typeof SIZES;

interface Slot {
  l: number;
  r: number;
}

interface DragState {
  id: number;
  x0: number;
  slot: number;
  onThumb: boolean;
  live: boolean;
  offset: number;
  w: number;
  hist: [number, number][];
}

interface EdgeValue {
  value: number;
  velocity: number;
  cancel: (() => void) | null;
}

interface SpringAnimation {
  type: 'spring';
  duration: number;
  bounce: number;
}

interface TweenAnimation {
  type: 'tween';
  duration: number;
  ease: (progress: number) => number;
}

type AnimationConfig = SpringAnimation | TweenAnimation;

export interface RubberSegmentItem {
  value: string;
  label: ReactNode;
  icon?: ReactNode;
}

export interface RubberSegmentProps {
  items: (string | RubberSegmentItem)[];
  value?: string;
  defaultValue?: string;
  onChange?: (value: string, index: number) => void;
  trackColor?: string;
  thumbColor?: string;
  textColor?: string;
  activeTextColor?: string;
  size?: Size;
  radius?: number;
  inset?: number;
  equalSlots?: boolean;
  stretch?: number;
  squash?: number;
  speed?: number;
  glide?: number;
  draggable?: boolean;
  disabled?: boolean;
  className?: string;
  'aria-label'?: string;
}

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));
const rubber = (over: number, dim: number) => (over * dim * RUBBER) / (dim + RUBBER * Math.abs(over));
const project = (v: number, glide: number) => {
  const d = 1 - 0.1 * Math.pow(0.05, glide / 100);
  return ((v / 1000) * d) / (1 - d);
};
const velocityOf = (hist: [number, number][], now: number) => {
  const recent = hist.filter(([t]) => now - t <= 100);
  if (recent.length < 2) return 0;
  const [t0, x0] = recent[0];
  const [t1, x1] = recent[recent.length - 1];
  return t1 - t0 >= 8 ? ((x1 - x0) / (t1 - t0)) * 1000 : 0;
};
const nearestSlot = (slots: Slot[], x: number) => {
  let best = 0;
  for (let i = 1; i < slots.length; i++) {
    if (
      Math.abs((slots[i].l + slots[i].r) / 2 - x) <
      Math.abs((slots[best].l + slots[best].r) / 2 - x)
    )
      best = i;
  }
  return best;
};

// Curva de easing equivalente a cubic-bezier(0.23, 1, 0.32, 1).
const crearCubicBezier = (x1: number, y1: number, x2: number, y2: number) => {
  const ax = 1 - 3 * x2 + 3 * x1;
  const bx = 3 * x2 - 6 * x1;
  const cx = 3 * x1;
  const ay = 1 - 3 * y2 + 3 * y1;
  const by = 3 * y2 - 6 * y1;
  const cy = 3 * y1;
  const sampleX = (t: number) => ((ax * t + bx) * t + cx) * t;
  const sampleY = (t: number) => ((ay * t + by) * t + cy) * t;
  const sampleDX = (t: number) => (3 * ax * t + 2 * bx) * t + cx;
  return (x: number) => {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    let t = x;
    for (let i = 0; i < 8; i++) {
      const dx = sampleX(t) - x;
      if (Math.abs(dx) < 1e-5) break;
      const d = sampleDX(t);
      if (Math.abs(d) < 1e-6) break;
      t = clamp(t - dx / d, 0, 1);
    }
    return sampleY(t);
  };
};
const EASE_OUT = crearCubicBezier(0.23, 1, 0.32, 1);

const stopEdge = (edge: EdgeValue) => {
  edge.cancel?.();
  edge.cancel = null;
};

function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  });

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return undefined;
    }
    const query = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = () => setReduced(query.matches);
    onChange();
    query.addEventListener?.('change', onChange);
    return () => query.removeEventListener?.('change', onChange);
  }, []);

  return reduced;
}

export default function RubberSegment({
  items,
  value,
  defaultValue,
  onChange,
  trackColor = '#1c1c1e',
  thumbColor = '#fafafa',
  textColor = '#fafafa',
  activeTextColor = '#18181b',
  size = 'md',
  radius = 13,
  inset = 4,
  equalSlots = true,
  stretch = 100,
  squash = 3,
  speed = 1,
  glide = 75,
  draggable = true,
  disabled = false,
  className = '',
  'aria-label': ariaLabel = 'Segmented control',
}: RubberSegmentProps) {
  const list = items.map((item) =>
    typeof item === 'string' ? { value: item, label: item } : item,
  );
  const [inner, setInner] = useState<string | undefined>(defaultValue ?? list[0]?.value);
  const current = value !== undefined ? value : inner;
  const index = Math.max(
    0,
    list.findIndex((item) => item.value === current),
  );
  const reduce = useReducedMotion();

  const trackRef = useRef<HTMLDivElement | null>(null);
  const thumbRef = useRef<HTMLDivElement | null>(null);
  const itemRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const slots = useRef<Slot[]>([]);
  const box = useRef<DOMRect | null>(null);
  const committed = useRef(index);
  const handoff = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const drag = useRef<DragState | null>(null);
  const gen = useRef(0);
  const innerW = useRef(0);
  const edgeL = useRef<EdgeValue>({ value: 0, velocity: 0, cancel: null });
  const edgeR = useRef<EdgeValue>({ value: 0, velocity: 0, cancel: null });

  const thumbRadius = Math.max(0, radius - inset);

  const applyClip = () => {
    const thumb = thumbRef.current;
    if (!thumb) return;
    const left = Math.max(0, edgeL.current.value);
    const right = Math.max(0, innerW.current - edgeR.current.value);
    thumb.style.clipPath = `inset(0 ${right}px 0 ${left}px round ${thumbRadius}px)`;
  };

  const jumpEdge = (edge: EdgeValue, next: number) => {
    stopEdge(edge);
    edge.value = next;
    edge.velocity = 0;
    applyClip();
  };

  const setEdge = (edge: EdgeValue, next: number) => {
    edge.value = next;
    edge.velocity = 0;
    applyClip();
  };

  const animateEdge = (
    edge: EdgeValue,
    target: number,
    animation: AnimationConfig,
    initialVelocity?: number,
  ): Promise<void> => {
    stopEdge(edge);
    return new Promise((resolve) => {
      const startValue = edge.value;
      const durationMs = animation.duration * 1000;
      if (!(durationMs > 0)) {
        edge.value = target;
        edge.velocity = 0;
        applyClip();
        resolve();
        return;
      }

      let rafId = 0;
      let finished = false;
      let lastTime = 0;

      const finish = (finalValue: number, finalVelocity: number) => {
        if (finished) return;
        finished = true;
        edge.value = finalValue;
        edge.velocity = finalVelocity;
        edge.cancel = null;
        applyClip();
        resolve();
      };

      edge.cancel = () => {
        cancelAnimationFrame(rafId);
        if (finished) return;
        finished = true;
        edge.cancel = null;
        resolve();
      };

      const startTime = performance.now();

      if (animation.type === 'tween') {
        const total = animation.duration * 1000;
        const step = (now: number) => {
          const progress = clamp((now - startTime) / total, 0, 1);
          const next = startValue + (target - startValue) * animation.ease(progress);
          if (lastTime) {
            edge.velocity = ((next - edge.value) / Math.max(now - lastTime, 1)) * 1000;
          }
          lastTime = now;
          edge.value = next;
          applyClip();
          if (progress >= 1) {
            finish(target, 0);
            return;
          }
          rafId = requestAnimationFrame(step);
        };
        rafId = requestAnimationFrame(step);
        return;
      }

      const bounce = clamp(animation.bounce, 0, 1);
      const zeta = clamp(1 - bounce, 0.05, 1);
      const wn = (2 * Math.PI) / Math.max(animation.duration, 0.001);
      const x0 = startValue - target;
      const v0 = initialVelocity ?? edge.velocity;
      if (Math.abs(x0) < 1e-4 && Math.abs(v0) < 1e-2) {
        finish(target, 0);
        return;
      }

      const criticallyDamped = zeta >= 0.999;
      const wd = criticallyDamped ? 0 : wn * Math.sqrt(1 - zeta * zeta);
      const bCoef = criticallyDamped ? v0 + wn * x0 : (v0 + zeta * wn * x0) / wd;
      const maxDuration = Math.max(animation.duration * 2.5, 0.5);

      const step = (now: number) => {
        const elapsed = (now - startTime) / 1000;
        const t = Math.min(elapsed, maxDuration);
        const exp = Math.exp(-zeta * wn * t);
        let offset: number;
        let velocity: number;
        if (criticallyDamped) {
          offset = exp * (x0 + bCoef * t);
          velocity = exp * (bCoef - wn * (x0 + bCoef * t));
        } else {
          const cos = Math.cos(wd * t);
          const sin = Math.sin(wd * t);
          offset = exp * (x0 * cos + bCoef * sin);
          velocity =
            exp *
            ((-zeta * wn * x0 + wd * bCoef) * cos + (-zeta * wn * bCoef - wd * x0) * sin);
        }
        edge.value = target + offset;
        edge.velocity = velocity;
        applyClip();
        if (
          elapsed >= maxDuration ||
          (Math.abs(offset) < 0.02 && Math.abs(velocity) < 1)
        ) {
          finish(target, 0);
          return;
        }
        rafId = requestAnimationFrame(step);
      };
      rafId = requestAnimationFrame(step);
    });
  };

  const t = (seconds: number) => seconds / speed;

  const jumpTo = (i: number) => {
    const s = slots.current[i];
    if (!s) return;
    clearTimeout(handoff.current);
    gen.current += 1;
    jumpEdge(edgeL.current, s.l);
    jumpEdge(edgeR.current, s.r);
  };

  const measure = () => {
    const track = trackRef.current;
    if (!track) return;
    const rect = track.getBoundingClientRect();
    box.current = rect;
    slots.current = list.map((_, i) => {
      const el = itemRefs.current[i];
      if (!el) return { l: 0, r: 0 };
      const r = el.getBoundingClientRect();
      return { l: r.left - rect.left - inset, r: r.right - rect.left - inset };
    });
    innerW.current = rect.width - inset * 2;
    jumpTo(committed.current);
  };

  const listKey = list.map((item) => item.value).join('|');
  useLayoutEffect(() => {
    measure();
    const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(measure) : null;
    if (trackRef.current) observer?.observe(trackRef.current);
    if (typeof document !== 'undefined' && document.fonts?.ready) {
      void document.fonts.ready.then(measure);
    }
    return () => observer?.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [listKey, size, inset, equalSlots, radius]);

  useEffect(() => {
    if (!drag.current && committed.current !== index) {
      committed.current = index;
      jumpTo(index);
    }
  });

  useEffect(
    () => () => {
      clearTimeout(handoff.current);
      stopEdge(edgeL.current);
      stopEdge(edgeR.current);
    },
    [],
  );

  const commit = (i: number) => {
    committed.current = i;
    if (i === index) return;
    if (value === undefined) setInner(list[i].value);
    onChange?.(list[i].value, i);
  };

  const land = (to: number, v: number | null, flick: boolean, withSquash: boolean) => {
    const b = slots.current[to];
    if (!b) return;
    const g = ++gen.current;
    const dir =
      Math.sign((b.l + b.r) / 2 - (edgeL.current.value + edgeR.current.value) / 2) || 1;
    const [lead, leadTo, trail, trailTo] =
      dir > 0
        ? [edgeR.current, b.r, edgeL.current, b.l]
        : [edgeL.current, b.l, edgeR.current, b.r];
    const velocityFor = (edge: EdgeValue) =>
      clamp(v === null ? edge.velocity : v, -MAX_VELOCITY, MAX_VELOCITY);
    const uiConfig = flick ? SPRING_MOMENTUM : SPRING_UI;
    void animateEdge(
      lead,
      leadTo,
      { ...uiConfig, duration: t(uiConfig.duration) },
      velocityFor(lead),
    );
    const trailVelocity = velocityFor(trail);
    if (!withSquash || squash <= 0) {
      void animateEdge(
        trail,
        trailTo,
        { ...SPRING_UI, duration: t(SPRING_UI.duration) },
        trailVelocity,
      );
      return;
    }
    void animateEdge(
      trail,
      trailTo + dir * squash,
      { ...SPRING_UI, duration: t(SPRING_UI.duration) },
      trailVelocity,
    ).then(() => {
      if (gen.current === g) {
        void animateEdge(
          trail,
          trailTo,
          { ...SPRING_RELAX, duration: t(SPRING_RELAX.duration) },
          0,
        );
      }
    });
  };

  const travel = (from: number, to: number) => {
    const a = slots.current[from];
    const b = slots.current[to];
    if (!a || !b) return;
    clearTimeout(handoff.current);
    gen.current += 1;
    if (reduce) {
      jumpEdge(edgeL.current, b.l);
      jumpEdge(edgeR.current, b.r);
      return;
    }
    const u = stretch / (100 * Math.sqrt(Math.abs(to - from) || 1));
    const tween: TweenAnimation = { type: 'tween', duration: t(DILATE), ease: EASE_OUT };
    void animateEdge(
      edgeL.current,
      b.l + (Math.min(a.l, b.l) - b.l) * u,
      tween,
    );
    void animateEdge(
      edgeR.current,
      b.r + (Math.max(a.r, b.r) - b.r) * u,
      tween,
    );
    handoff.current = setTimeout(() => land(to, null, false, true), t(HANDOFF) * 1000);
  };

  const localX = (e: { clientX: number }) =>
    e.clientX - (box.current ? box.current.left : 0) - inset;

  const handlePointerDown = (e: ReactPointerEvent<HTMLButtonElement>, i: number) => {
    if (disabled || drag.current || e.button !== 0) return;
    const track = trackRef.current;
    if (!track) return;
    box.current = track.getBoundingClientRect();
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // pointer capture no disponible
    }
    const x = localX(e);
    const onThumb =
      draggable && x >= edgeL.current.value && x <= edgeR.current.value;
    drag.current = {
      id: e.pointerId,
      x0: x,
      slot: i,
      onThumb,
      live: false,
      offset: 0,
      w: 0,
      hist: [[e.timeStamp, x]],
    };
    if (onThumb) {
      clearTimeout(handoff.current);
      gen.current += 1;
      stopEdge(edgeL.current);
      stopEdge(edgeR.current);
    } else if (!reduce) {
      e.currentTarget.dataset.pressed = '';
    }
  };

  const handlePointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d || e.pointerId !== d.id || !d.onThumb) return;
    const x = localX(e);
    d.hist.push([e.timeStamp, x]);
    if (d.hist.length > 8) d.hist.shift();
    if (!d.live) {
      if (Math.abs(x - d.x0) < DEADZONE) return;
      d.live = true;
      d.offset = d.x0 - edgeL.current.value;
      d.w = edgeR.current.value - edgeL.current.value;
      if (trackRef.current) trackRef.current.dataset.held = '';
    }
    const width = innerW.current;
    const l = x - d.offset;
    const maxL = width - d.w;
    if (reduce) {
      const c = clamp(l, 0, maxL);
      setEdge(edgeL.current, c);
      setEdge(edgeR.current, c + d.w);
    } else if (l < 0) {
      setEdge(edgeL.current, 0);
      setEdge(edgeR.current, d.w - rubber(-l, d.w));
    } else if (l > maxL) {
      setEdge(edgeR.current, width);
      setEdge(edgeL.current, maxL + rubber(l - maxL, d.w));
    } else {
      setEdge(edgeL.current, l);
      setEdge(edgeR.current, l + d.w);
    }
  };

  const release = () => {
    const d = drag.current;
    drag.current = null;
    if (trackRef.current) delete trackRef.current.dataset.held;
    if (!d) return null;
    const el = itemRefs.current[d.slot];
    if (el) delete el.dataset.pressed;
    return d;
  };

  const handlePointerUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d || e.pointerId !== d.id) return;
    release();
    const x = localX(e);
    if (!d.live) {
      if (Math.abs(x - d.x0) <= SLOP && d.slot !== committed.current) {
        const from = committed.current;
        commit(d.slot);
        travel(from, d.slot);
      } else if (d.onThumb) {
        if (reduce) jumpTo(committed.current);
        else land(committed.current, null, false, false);
      }
      return;
    }
    const v = velocityOf(d.hist, e.timeStamp);
    const flick = Math.abs(v) > FLICK;
    let to = nearestSlot(
      slots.current,
      (edgeL.current.value + edgeR.current.value) / 2 + project(v, glide),
    );
    if (flick && to === committed.current) to = clamp(to + Math.sign(v), 0, list.length - 1);
    commit(to);
    if (reduce) jumpTo(to);
    else land(to, v, flick, flick);
  };

  const handlePointerCancel = (e: ReactPointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d || e.pointerId !== d.id) return;
    release();
    if (!d.onThumb) return;
    if (reduce) jumpTo(committed.current);
    else land(committed.current, null, false, false);
  };

  const handleKeyDown = (e: ReactKeyboardEvent<HTMLButtonElement>) => {
    if (disabled) return;
    const last = list.length - 1;
    let next: number | null = null;
    const rtl = getComputedStyle(e.currentTarget).direction === 'rtl';
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown')
      next = clamp(index + (rtl && e.key === 'ArrowRight' ? -1 : 1), 0, last);
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp')
      next = clamp(index + (rtl && e.key === 'ArrowLeft' ? 1 : -1), 0, last);
    else if (e.key === 'Home') next = 0;
    else if (e.key === 'End') next = last;
    if (next === null) return;
    e.preventDefault();
    if (next === index) return;
    commit(next);
    travel(index, next);
    itemRefs.current[next]?.focus();
  };

  const preset = SIZES[size] || SIZES.md;
  const cssVars = {
    '--rs-track': trackColor,
    '--rs-thumb': thumbColor,
    '--rs-ink': textColor,
    '--rs-ink-active': activeTextColor,
    '--rs-radius': `${radius}px`,
    '--rs-inset': `${inset}px`,
    '--rs-thumb-radius': `${thumbRadius}px`,
    '--rs-h': `${preset.height}px`,
    '--rs-font': `${preset.font}px`,
    '--rs-pad': `${preset.pad}px`,
    '--rs-min': `${preset.min}px`,
  } as CSSProperties;

  return (
    <div
      ref={trackRef}
      role="radiogroup"
      aria-label={ariaLabel}
      aria-disabled={disabled || undefined}
      data-equal={equalSlots ? '' : undefined}
      data-draggable={draggable && !disabled ? '' : undefined}
      className={`rubber-segment${className ? ` ${className}` : ''}`}
      style={cssVars}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerCancel}
      onLostPointerCapture={handlePointerCancel}
    >
      {list.map((item, i) => (
        <button
          key={item.value}
          ref={(el) => {
            itemRefs.current[i] = el;
          }}
          type="button"
          role="radio"
          aria-checked={i === index}
          tabIndex={i === index ? 0 : -1}
          disabled={disabled}
          className="rubber-segment__item"
          onPointerDown={(e) => handlePointerDown(e, i)}
          onKeyDown={handleKeyDown}
          onClick={(e) => {
            if (e.detail !== 0 || i === index) return;
            commit(i);
            travel(index, i);
          }}
        >
          {item.icon}
          {item.label}
        </button>
      ))}
      <div ref={thumbRef} className="rubber-segment__thumb" aria-hidden="true">
        {list.map((item) => (
          <span key={item.value} className="rubber-segment__item rubber-segment__copy">
            {item.icon}
            {item.label}
          </span>
        ))}
      </div>
    </div>
  );
}
