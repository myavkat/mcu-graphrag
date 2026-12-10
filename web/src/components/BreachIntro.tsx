import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Lock, LockOpen, SkipForward, ShieldAlert, Volume2 } from 'lucide-react';
import { soundEngine } from '../lib/sound';
import type { SoundEffect } from '../lib/sound';

interface BreachIntroProps {
  onComplete: () => void;
}

type IntroPhase =
  | 'jarvis_center'      // 0: JARVIS appears at center
  | 'branching'          // 1: Jagged circuit lines grow outward from JARVIS; red target line extends off-screen
  | 'approaching'        // 2: World/mat pans (JARVIS shifts left / upper-left, SHIELD enters from right / bottom-right)
  | 'hacking'            // 3: Binary 0/1 stream attacks left-side lock along solid connection line
  | 'unlocked'           // 4: Energy shockwave dissipates, lock opens & turns green, solid line turns green
  | 'shield_zoom'        // 5: SHIELD logo zooms to cover entire screen
  | 'welcome_fury'       // 6: Database welcomes Nicholas J. Fury WITH Fury's portrait (clearly readable)
  | 'glitch_compromise'  // 7: Box turns JARVIS orange, Fury portrait & text glitch into JARVIS Full Access
  | 'morph_topbar';      // 8: Message box resizes/flies into top-right ID card

const FURY_MSG = 'Welcome Nicholas J. Fury — Security Clearance Level 10 + Alpha + Omega';
const JARVIS_MSG = 'System Compromised by J.A.R.V.I.S. — Full Access';
const GLITCH_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789#$%&*@/\\[]';

// One cinematic cue per breach phase. Hacking ticks are driven by hackProgress.
const PHASE_CUES: Record<
  IntroPhase,
  { id: SoundEffect; volume: number; loop?: boolean }
> = {
  jarvis_center: { id: 'breach_ambient', volume: 0.5, loop: true },
  branching: { id: 'breach_branch', volume: 0.72 },
  approaching: { id: 'breach_approach', volume: 0.78 },
  hacking: { id: 'breach_hack_tick', volume: 0.42 },
  unlocked: { id: 'breach_unlock', volume: 1 },
  shield_zoom: { id: 'breach_shield_zoom', volume: 0.92 },
  welcome_fury: { id: 'breach_welcome', volume: 0.85 },
  glitch_compromise: { id: 'breach_glitch', volume: 0.9 },
  morph_topbar: { id: 'breach_morph', volume: 0.82 },
};

const BREACH_SOUNDS: SoundEffect[] = [
  'breach_ambient',
  'breach_branch',
  'breach_approach',
  'breach_hack_tick',
  'breach_unlock',
  'breach_shield_zoom',
  'breach_welcome',
  'breach_glitch',
  'breach_morph',
];

function stopBreachAudio(): void {
  BREACH_SOUNDS.forEach((id) => soundEngine.stop(id));
}

// Strictly 0° / 45° / 90° PCB-style circuit branches originating from JARVIS at (0, 0)
const DESKTOP_BRANCHES = [
  { d: 'M 0 0 L -80 -80 L -180 -80 L -260 -160', len: 360, label: 'STARK_SAT_04', tx: -270, ty: -160, align: 'end' as const },
  { d: 'M 0 0 L -90 90 L -210 90 L -290 170', len: 390, label: 'AVENGERS_TOWER', tx: -250, ty: 170, align: 'end' as const },
  { d: 'M 0 0 L 0 -110 L -110 -220 L -180 -220', len: 360, label: 'NORAD_RELAY', tx: -190, ty: -220, align: 'end' as const },
  { d: 'M 0 0 L 0 110 L -110 220 L -180 220', len: 360, label: 'DOD_SUBNET', tx: -190, ty: 220, align: 'end' as const },
  { d: 'M 0 0 L 110 -110 L 190 -110 L 260 -180', len: 360, label: 'HEL_CARRIER_64', tx: 270, ty: -180, align: 'start' as const },
  { d: 'M 0 0 L 110 110 L 190 110 L 260 180', len: 360, label: 'PEGASUS_NODE', tx: 270, ty: 180, align: 'start' as const },
];

const MOBILE_BRANCHES = [
  { d: 'M 0 0 L -70 -70 L -70 -140 L -120 -190', len: 280, label: 'STARK_SAT_04', tx: -110, ty: -202, align: 'start' as const },
  { d: 'M 0 0 L 70 -70 L 70 -140 L 120 -190', len: 280, label: 'NORAD_RELAY', tx: 120, ty: -202, align: 'middle' as const },
  { d: 'M 0 0 L -80 80 L -140 80 L -180 120', len: 260, label: 'DOD_SUBNET', tx: -100, ty: 138, align: 'start' as const },
  { d: 'M 0 0 L 80 0 L 150 70 L 190 70', len: 250, label: 'PEGASUS_NODE', tx: 190, ty: 88, align: 'end' as const },
];

export const BreachIntro: React.FC<BreachIntroProps> = ({ onComplete }) => {
  const [phase, setPhase] = useState<IntroPhase>('jarvis_center');
  const [displayText, setDisplayText] = useState(FURY_MSG);
  const [hackProgress, setHackProgress] = useState(0);
  const [isMobile, setIsMobile] = useState(false);
  const [isMedium, setIsMedium] = useState(false);
  const [isShortViewport, setIsShortViewport] = useState(false);
  const [furyImgFailed, setFuryImgFailed] = useState(false);
  const [audioLocked, setAudioLocked] = useState(false);
  const completedRef = useRef(false);
  const phaseRef = useRef<IntroPhase>('jarvis_center');

  const playPhaseCue = useCallback((nextPhase: IntroPhase) => {
    if (completedRef.current) return;
    const cue = PHASE_CUES[nextPhase];
    soundEngine.play(cue.id, { volume: cue.volume, loop: cue.loop });
  }, []);

  const finish = (withClick = false) => {
    if (completedRef.current) return;
    completedRef.current = true;
    stopBreachAudio();
    if (withClick) soundEngine.play('ui_click', { volume: 0.85 });
    onComplete();
  };

  // Audio bootstrap: init the context, mirror the locked state, and resync the
  // current phase cue as soon as a gesture unlocks playback.
  useEffect(() => {
    soundEngine.init();
    let wasLocked = !soundEngine.isUnlocked() && !soundEngine.isMuted();
    setAudioLocked(wasLocked);
    const unsubscribe = soundEngine.subscribe(() => {
      const locked = !soundEngine.isUnlocked() && !soundEngine.isMuted();
      setAudioLocked(locked);
      if (wasLocked && !locked) playPhaseCue(phaseRef.current);
      wasLocked = locked;
    });
    return () => {
      unsubscribe();
      stopBreachAudio();
    };
  }, [playPhaseCue]);

  // Phase-synced cinematic cues.
  useEffect(() => {
    phaseRef.current = phase;
    if (completedRef.current) return;
    if (phase === 'unlocked' || phase === 'shield_zoom') {
      soundEngine.stop('breach_ambient');
      soundEngine.stop('breach_hack_tick');
    }
    if (phase === 'glitch_compromise') soundEngine.stop('breach_welcome');
    if (phase === 'morph_topbar') soundEngine.stop('breach_glitch');
    playPhaseCue(phase);
  }, [phase, playPhaseCue]);

  // Telemetry ticks run at the same cadence as the hack progress counter, with
  // a slight pitch rise as the firewall gives way.
  useEffect(() => {
    if (phase !== 'hacking' || hackProgress <= 0) return;
    soundEngine.play('breach_hack_tick', {
      rate: 0.85 + (hackProgress / 100) * 0.65,
      volume: 0.38,
    });
  }, [phase, hackProgress]);

  useEffect(() => {
    const check = () => {
      const width = window.innerWidth;
      setIsMobile(width < 768);
      // 768-1199px cannot fit the full desktop circuit composition; scale it
      // down and centre it instead of clipping the outer branch labels.
      setIsMedium(width >= 768 && width < 1200);
      setIsShortViewport(window.innerHeight < 740);
    };
    check();
    window.addEventListener('resize', check);
    return () => window.removeEventListener('resize', check);
  }, []);

  // ~25% slower overall (~11.4s total), giving generous time for growing lines, camera pan, and Fury -> JARVIS reveal
  useEffect(() => {
    const timers: number[] = [];
    const schedule = (ms: number, fn: () => void) => {
      timers.push(window.setTimeout(fn, ms));
    };

    schedule(950, () => setPhase('branching'));
    schedule(2450, () => setPhase('approaching'));
    schedule(3850, () => setPhase('hacking'));
    schedule(5650, () => setPhase('unlocked'));
    schedule(6850, () => setPhase('shield_zoom'));
    schedule(7750, () => {
      setDisplayText(FURY_MSG);
      setPhase('welcome_fury');
    });
    // Hold Nick Fury's welcome + photo for a full 1.85s so the user clearly reads it
    schedule(9600, () => setPhase('glitch_compromise'));
    schedule(11200, () => setPhase('morph_topbar'));
    schedule(12000, () => finish());

    return () => {
      timers.forEach((t) => window.clearTimeout(t));
    };
  }, []);

  // Animate hack percentage during hacking phase
  useEffect(() => {
    if (phase !== 'hacking') return;
    setHackProgress(0);
    const interval = window.setInterval(() => {
      setHackProgress((p) => {
        if (p >= 100) {
          window.clearInterval(interval);
          return 100;
        }
        return Math.min(100, p + 6);
      });
    }, 95);
    return () => window.clearInterval(interval);
  }, [phase]);

  // Scramble-glitch text from Fury welcome -> JARVIS Full Access
  useEffect(() => {
    if (phase !== 'glitch_compromise') return;
    let step = 0;
    const totalSteps = 26;
    const interval = window.setInterval(() => {
      step++;
      const progress = step / totalSteps;
      const resolvedCount = Math.floor(progress * JARVIS_MSG.length);
      let out = '';
      for (let i = 0; i < JARVIS_MSG.length; i++) {
        if (i < resolvedCount) {
          out += JARVIS_MSG[i];
        } else if (JARVIS_MSG[i] === ' ') {
          out += ' ';
        } else {
          out += GLITCH_CHARS[Math.floor(Math.random() * GLITCH_CHARS.length)];
        }
      }
      setDisplayText(out);
      if (step >= totalSteps) {
        setDisplayText(JARVIS_MSG);
        window.clearInterval(interval);
      }
    }, 52);
    return () => window.clearInterval(interval);
  }, [phase]);

  const isActiveJarvis =
    phase === 'approaching' || phase === 'hacking' || phase === 'unlocked';

  const showNetworkStage =
    phase === 'jarvis_center' ||
    phase === 'branching' ||
    phase === 'approaching' ||
    phase === 'hacking' ||
    phase === 'unlocked' ||
    phase === 'shield_zoom';

  const isPanned =
    phase === 'approaching' ||
    phase === 'hacking' ||
    phase === 'unlocked' ||
    phase === 'shield_zoom';

  const isUnlocked = phase === 'unlocked' || phase === 'shield_zoom';
  const isZooming = phase === 'shield_zoom';

  const showWelcomeStage =
    phase === 'welcome_fury' ||
    phase === 'glitch_compromise' ||
    phase === 'morph_topbar';

  const isCompromised =
    phase === 'glitch_compromise' || phase === 'morph_topbar';

  // World-space positions relative to JARVIS at (0, 0):
  // Desktop: SHIELD sits far right (+430, 0), off-screen until the camera mat pans left by -215px!
  // Mobile:  SHIELD sits far bottom-right (+140, +260), approached at exact 45° from top-left!
  const shieldWorldX = isMobile ? 140 : 430;
  const shieldWorldY = isMobile ? 260 : 0;

  // Camera pan transform on the entire "mat" (JARVIS + lines + SHIELD all move together!)
  const worldScale = isMedium ? 0.82 : 1;
  const matOffsetX = isZooming
    ? -shieldWorldX * worldScale
    : isPanned
      ? isMobile
        ? -70
        : isMedium
          ? -96
          : -215
      : 0;
  const matOffsetY = isZooming
    ? -shieldWorldY * worldScale
    : isPanned
      ? isMobile
        ? -130
        : 0
      : 0;

  // Strictly 0° / 45° / 90° solid target connection path from JARVIS (0,0) -> SHIELD (shieldWorldX, shieldWorldY)
  // Desktop enters horizontally (0°) into the left-side lock.
  // Mobile enters at exact 45° from top-left into the top-left-aligned lock.
  const targetLinePath = isMobile
    ? `M 0 0 L 0 80 L 40 120 L 40 160 L ${shieldWorldX} ${shieldWorldY}`
    : `M 0 0 L 140 0 L 164 -24 L 220 -24 L 244 0 L ${shieldWorldX} 0`;

  const targetLineLen = isMobile ? 390 : 490;
  const branches = isMobile ? MOBILE_BRANCHES : DESKTOP_BRANCHES;

  // Binary 0/1 stream runs from JARVIS edge all the way into the SHIELD lock with soft edge fade
  const totalDist = Math.hypot(shieldWorldX, shieldWorldY);
  const startInset = isMobile ? 82 : 108;
  const endInset = isMobile ? 58 : 78;
  const binaryAngleRad = Math.atan2(shieldWorldY, shieldWorldX);
  const binaryAngleDeg = (binaryAngleRad * 180) / Math.PI;
  const binaryWidth = Math.max(120, totalDist - startInset - endInset);
  const binaryStartX = Math.cos(binaryAngleRad) * startInset;
  const binaryStartY = Math.sin(binaryAngleRad) * startInset;

  return (
    <div
      className={`fixed inset-0 z-50 flex items-center justify-center overflow-hidden transition-colors duration-500 ${
        phase === 'morph_topbar'
          ? 'bg-transparent pointer-events-none'
          : 'bg-[#020710]'
      }`}
    >
      {/* Subtle tactical grid & scanlines */}
      {phase !== 'morph_topbar' && (
        <>
          <div className="absolute inset-0 hud-bg opacity-90" />
          <div className="absolute inset-0 hud-scanlines" />
        </>
      )}

      {/* Skip Breach button */}
      {phase !== 'morph_topbar' && (
        <button
          onClick={() => finish(true)}
          onMouseEnter={() => soundEngine.play('ui_hover', { volume: 0.6 })}
          className="fixed bottom-4 right-4 z-[70] flex min-h-9 items-center gap-2 border border-sky-400/40 bg-slate-950/85 px-4 py-2 font-mono-tech text-xs tracking-[0.2em] text-sky-300 uppercase backdrop-blur-md transition hover:border-amber-400 hover:text-amber-300 sm:bottom-5 sm:right-5 cursor-pointer hud-chamfer-sm"
        >
          <SkipForward className="h-3.5 w-3.5" />
          SKIP BREACH
        </button>
      )}

      {/* Non-blocking audio unlock pill (autoplay policy) */}
      {audioLocked && phase !== 'morph_topbar' && (
        <button
          type="button"
          onClick={() => {
            void soundEngine.unlock();
          }}
          className="fixed bottom-[72px] left-4 right-4 z-[75] flex min-h-9 items-center justify-center gap-2.5 border border-amber-400/55 bg-slate-950/85 px-3.5 py-2 font-mono-tech text-[10px] tracking-[0.14em] sm:bottom-5 sm:left-5 sm:right-auto sm:justify-start sm:tracking-[0.18em] text-amber-200 uppercase shadow-[0_0_22px_rgba(245,158,11,0.28)] backdrop-blur-md transition hover:border-amber-300 hover:bg-amber-950/50 cursor-pointer hud-chamfer-sm"
          title="Audio is blocked by the browser until you interact. Click to engage."
        >
          <span className="relative flex h-2 w-2 shrink-0">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-amber-400 opacity-70" />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-amber-400 shadow-[0_0_8px_#f59e0b]" />
          </span>
          <Volume2 className="h-3.5 w-3.5" />
          <span>AUDIO LOCKED</span>
          <span className="text-amber-500/60">·</span>
          <span className="text-sky-200/90">
            <span className="hidden sm:inline">CLICK TO </span>ENGAGE
          </span>
        </button>
      )}

      {/* Top-left live intrusion telemetry */}
      {phase !== 'morph_topbar' && (
        <div className="fixed top-5 left-5 z-[60] max-w-[80vw] font-mono-tech text-[10px] md:text-[11px] tracking-[0.16em] text-sky-400/80 uppercase">
          <div className="flex items-center gap-2">
            <span
              className={`inline-block h-2 w-2 shrink-0 rounded-full ${
                isCompromised
                  ? 'bg-amber-400 shadow-[0_0_8px_#f59e0b]'
                  : phase === 'hacking'
                    ? 'bg-red-500 animate-ping'
                    : 'bg-sky-400 animate-pulse'
              }`}
            />
            <span className="leading-snug">
              {phase === 'jarvis_center' && 'J.A.R.V.I.S. // NEURAL CORE ONLINE'}
              {phase === 'branching' && 'SCANNING EXTERNAL DEFENSE NETWORKS...'}
              {phase === 'approaching' && 'TARGET LOCKED // S.H.I.E.L.D. MAINFRAME'}
              {phase === 'hacking' && `BYPASSING LEVEL 10 ENCRYPTION [${hackProgress}%]`}
              {phase === 'unlocked' && 'FIREWALL BREACHED // ACCESS GRANTED'}
              {phase === 'shield_zoom' && 'ENTERING S.H.I.E.L.D. TACTICAL DATABASE...'}
              {phase === 'welcome_fury' && 'S.H.I.E.L.D. OS v10.4 // DIRECTOR AUTH VERIFIED'}
              {phase === 'glitch_compromise' && 'OVERRIDE INJECTED // ROOT PRIVILEGES'}
            </span>
          </div>
        </div>
      )}

      {/* STAGE 1-6: WORLD MAT (JARVIS + GROWING JAGGED LINES + SHIELD NODE ALL MOVE TOGETHER) */}
      {showNetworkStage && (
        <div className="relative h-full w-full overflow-hidden">
          {/* Camera-panned world mat centered at (50%, 50%) */}
          <div
            className="absolute left-1/2 top-1/2 transition-transform duration-[1150ms] ease-in-out"
            style={{
              transform: `translate(${matOffsetX}px, ${matOffsetY}px) scale(${worldScale})`,
            }}
          >
            {/* SVG Circuit Lines anchored to JARVIS at (0, 0) */}
            <svg
              className={`pointer-events-none absolute left-0 top-0 overflow-visible transition-opacity duration-500 ${
                isZooming ? 'opacity-0' : 'opacity-100'
              }`}
              width="1"
              height="1"
            >
              <defs>
                <filter id="glowRed" x="-40%" y="-40%" width="180%" height="180%">
                  <feGaussianBlur stdDeviation="4" result="blur" />
                  <feMerge>
                    <feMergeNode in="blur" />
                    <feMergeNode in="SourceGraphic" />
                  </feMerge>
                </filter>
                <filter id="glowCyan" x="-40%" y="-40%" width="180%" height="180%">
                  <feGaussianBlur stdDeviation="2.5" result="blur" />
                  <feMerge>
                    <feMergeNode in="blur" />
                    <feMergeNode in="SourceGraphic" />
                  </feMerge>
                </filter>
              </defs>

              {phase !== 'jarvis_center' && (
                <g>
                  {/* Ambient jagged branches growing outward from JARVIS (0,0) */}
                  {branches.map((b, i) => (
                    <g
                      key={b.label}
                      className="transition-opacity duration-700"
                      opacity={isPanned ? 0.32 : 0.78}
                    >
                      <path
                        d={b.d}
                        fill="none"
                        stroke="#38bdf8"
                        strokeWidth="1.4"
                        strokeLinejoin="miter"
                        filter="url(#glowCyan)"
                        className="animate-grow-line"
                        style={
                          {
                            '--line-len': b.len,
                            animationDelay: `${i * 110}ms`,
                          } as React.CSSProperties
                        }
                      />
                      <text
                        x={b.tx}
                        y={b.ty + 4}
                        className={isShortViewport && isMobile && b.ty < -180 ? 'hidden' : undefined}
                        textAnchor={b.align}
                        fill="#7dd3fc"
                        fontSize="10"
                        fontFamily="JetBrains Mono, monospace"
                        opacity="0.72"
                      >
                        {b.label}
                      </text>
                    </g>
                  ))}

                  {/* SOLID target connection line from JARVIS (0,0) -> SHIELD (always stays solid & connected!) */}
                  <path
                    d={targetLinePath}
                    fill="none"
                    stroke={isUnlocked ? '#22c55e' : '#ef4444'}
                    strokeWidth={phase === 'hacking' ? '3.4' : '2.8'}
                    strokeLinejoin="miter"
                    filter="url(#glowRed)"
                    className="animate-grow-line transition-colors duration-400"
                    style={
                      {
                        '--line-len': targetLineLen,
                        animationDelay: '220ms',
                      } as React.CSSProperties
                    }
                  />
                </g>
              )}
            </svg>

            {/* Binary 0/1 attack stream flowing smoothly from JARVIS right into the SHIELD lock */}
            {phase === 'hacking' && (
              <div
                className="pointer-events-none absolute z-20 overflow-hidden"
                style={{
                  left: `${binaryStartX}px`,
                  top: `${binaryStartY}px`,
                  width: `${binaryWidth}px`,
                  transformOrigin: '0% 50%',
                  transform: `translateY(-50%) rotate(${binaryAngleDeg}deg)`,
                  WebkitMaskImage:
                    'linear-gradient(90deg, transparent 0%, black 12%, black 88%, transparent 100%)',
                  maskImage:
                    'linear-gradient(90deg, transparent 0%, black 12%, black 88%, transparent 100%)',
                }}
              >
                {[0, 1, 2].map((row) => (
                  <div
                    key={row}
                    className="animate-binary-flow whitespace-nowrap font-mono-tech text-[11px] font-bold tracking-[0.22em] text-amber-300 drop-shadow-[0_0_8px_rgba(245,158,11,0.95)]"
                    style={{
                      animationDelay: `${row * 0.24}s`,
                      opacity: row === 1 ? 1 : 0.72,
                    }}
                  >
                    {row === 0 && '01101010 01100001 01110010 01110110 01101001 01110011'}
                    {row === 1 && '10110011 11001010 01011101 11100010 00110101 10101110'}
                    {row === 2 && '01001111 01010110 01000101 01010010 01010010 01001001'}
                  </div>
                ))}
              </div>
            )}

            {/* J.A.R.V.I.S. 3D WebM Hologram Core at World (0, 0) */}
            <div
              className={`absolute left-0 top-0 z-30 -translate-x-1/2 -translate-y-1/2 flex flex-col items-center transition-all duration-700 ${
                isZooming ? 'opacity-0 scale-50' : 'opacity-100 scale-100'
              }`}
            >
              <div className="relative h-36 w-36 md:h-52 md:w-52">
                <div
                  className={`absolute inset-0 rounded-full border transition-all duration-500 ${
                    isActiveJarvis
                      ? 'border-amber-400/75 shadow-[0_0_45px_rgba(245,158,11,0.5)] scale-105'
                      : 'border-amber-500/35 shadow-[0_0_25px_rgba(245,158,11,0.22)]'
                  }`}
                />
                <video
                  src="/assets/jarvis_idle.webm"
                  autoPlay
                  loop
                  muted
                  playsInline
                  className={`absolute inset-0 h-full w-full object-contain transition-opacity duration-300 ${
                    isActiveJarvis ? 'opacity-0' : 'opacity-100'
                  }`}
                />
                <video
                  src="/assets/jarvis_active.webm"
                  autoPlay
                  loop
                  muted
                  playsInline
                  className={`absolute inset-0 h-full w-full object-contain transition-opacity duration-300 ${
                    isActiveJarvis ? 'opacity-100' : 'opacity-0'
                  }`}
                />
              </div>
              <div className="mt-2 max-md:absolute max-md:bottom-full max-md:left-1/2 max-md:mb-2 max-md:mt-0 max-md:-translate-x-1/2 max-md:whitespace-nowrap font-display text-[11px] md:text-xs tracking-[0.35em] text-amber-300/95 uppercase">
                J.A.R.V.I.S.
              </div>
            </div>

            {/* S.H.I.E.L.D. Logo + LEFT-SIDE Lock + UNAUTHORIZED at World (shieldWorldX, shieldWorldY) */}
            <div
              className={`absolute z-40 -translate-x-1/2 -translate-y-1/2 flex flex-col items-center transition-all duration-700 ease-in-out ${
                isZooming
                  ? 'scale-[10] opacity-0'
                  : isPanned
                    ? 'scale-100 opacity-100'
                    : 'scale-95 opacity-0'
              }`}
              style={{
                left: `${shieldWorldX}px`,
                top: `${shieldWorldY}px`,
              }}
            >
              {/* Circular energy shockwave when unlocked */}
              {isUnlocked && (
                <>
                  <div className="pointer-events-none absolute left-1/2 top-1/2 h-36 w-36 md:h-44 md:w-44 rounded-full border-2 border-emerald-400 shadow-[0_0_35px_rgba(52,211,153,0.9)] animate-shockwave" />
                  <div className="pointer-events-none absolute left-1/2 top-1/2 h-36 w-36 md:h-44 md:w-44 rounded-full border border-sky-300 shadow-[0_0_25px_rgba(56,189,248,0.8)] animate-shockwave-delayed" />
                </>
              )}

              <div
                className={`relative flex h-32 w-32 md:h-44 md:w-44 items-center justify-center rounded-full border-2 p-2.5 backdrop-blur-md transition-all duration-500 ${
                  isUnlocked
                    ? 'border-emerald-400 bg-emerald-950/35 shadow-[0_0_55px_rgba(34,197,94,0.65)]'
                    : 'border-red-500/85 bg-red-950/25 shadow-[0_0_40px_rgba(239,68,68,0.45)]'
                }`}
              >
                <img
                  src="/assets/shieldlogo.png"
                  alt="S.H.I.E.L.D. Emblem"
                  className={`h-full w-full rounded-full object-contain transition-all duration-500 ${
                    isUnlocked ? 'brightness-125' : 'brightness-90'
                  }`}
                />

                {/* Lock badge aligned directly with the incoming connection:
                    Desktop: horizontal left edge (0°)
                    Mobile: exact 45° top-left rim (14.6%, 14.6%) */}
                <div
                  className={`absolute flex h-10 w-10 items-center justify-center rounded-full border-2 transition-all duration-300 ${
                    isMobile
                      ? 'left-[14.6%] top-[14.6%] -translate-x-1/2 -translate-y-1/2'
                      : '-left-5 top-1/2 -translate-y-1/2'
                  } ${
                    isUnlocked
                      ? 'border-emerald-300 bg-emerald-500/30 text-emerald-300 shadow-[0_0_22px_rgba(52,211,153,0.95)]'
                      : 'border-red-400 bg-red-950/95 text-red-400 shadow-[0_0_18px_rgba(239,68,68,0.85)]'
                  }`}
                >
                  {isUnlocked ? (
                    <LockOpen className="h-5 w-5" />
                  ) : (
                    <Lock className="h-5 w-5" />
                  )}
                </div>
              </div>

              {/* Status label beneath SHIELD logo */}
              <div
                className={`mt-4 flex items-center gap-2 border px-3 py-1 font-mono-tech text-[11px] font-semibold tracking-[0.22em] uppercase transition-all duration-300 hud-chamfer-sm ${
                  isUnlocked
                    ? 'border-emerald-400/70 bg-emerald-950/75 text-emerald-300'
                    : 'border-red-500/70 bg-red-950/75 text-red-400'
                }`}
              >
                {!isUnlocked && <ShieldAlert className="h-3.5 w-3.5 animate-pulse" />}
                <span>{isUnlocked ? 'ACCESS GRANTED' : 'UNAUTHORIZED'}</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* STAGE 7-9: WELCOME FURY (WITH FURY PORTRAIT) -> GLITCH COMPROMISE -> MORPH TO TOP-RIGHT ID CARD */}
      {showWelcomeStage && (
        <div
          className={`fixed z-[65] transition-all duration-700 ease-in-out ${
            phase === 'morph_topbar'
              ? 'top-2 right-4 translate-x-0 translate-y-0 scale-[0.5] opacity-0 origin-top-right'
              : 'left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 scale-100 opacity-100'
          }`}
        >
          <div
            className={`w-[92vw] max-w-2xl border-2 px-5 py-5 md:px-7 md:py-6 backdrop-blur-xl transition-all duration-500 hud-chamfer ${
              isCompromised
                ? 'border-amber-400 bg-amber-950/45 shadow-[0_0_65px_rgba(245,158,11,0.5)]'
                : 'border-sky-400/85 bg-slate-950/90 shadow-[0_0_55px_rgba(56,189,248,0.4)]'
            }`}
          >
            <div className="mb-3.5 flex items-center justify-between border-b border-current/20 pb-2.5">
              <div className="flex min-w-0 items-center gap-2.5">
                <img
                  src="/assets/shieldlogo.png"
                  alt="S.H.I.E.L.D."
                  className="h-7 w-7 shrink-0 rounded-full"
                />
                <span
                  className={`min-w-0 truncate font-mono-tech text-[9px] sm:text-[10px] md:text-[11px] tracking-[0.12em] sm:tracking-[0.18em] md:tracking-[0.22em] uppercase ${
                    isCompromised ? 'text-amber-300' : 'text-sky-300'
                  }`}
                >
                  {isCompromised ? (
                    <>
                      <span className="sm:hidden">SECURITY OVERRIDE // ROOT</span>
                      <span className="hidden sm:inline">SECURITY OVERRIDE // ROOT SESSION</span>
                    </>
                  ) : (
                    <>
                      <span className="sm:hidden">S.H.I.E.L.D. // AUTH VERIFIED</span>
                      <span className="hidden sm:inline">S.H.I.E.L.D. TACTICAL DATABASE // AUTH VERIFIED</span>
                    </>
                  )}
                </span>
              </div>
              <span
                className={`shrink-0 font-mono-tech text-[10px] tracking-[0.18em] px-2 py-0.5 border ${
                  isCompromised
                    ? 'border-amber-400/65 bg-amber-500/20 text-amber-200'
                    : 'border-sky-400/55 bg-sky-500/15 text-sky-200'
                }`}
              >
                {isCompromised ? 'BREACHED' : 'LVL 10'}
              </span>
            </div>

            <div className="flex items-center justify-between gap-4">
              <div className="min-w-0 flex-1">
                <div
                  className={`mb-1 font-mono-tech text-[10px] tracking-[0.2em] uppercase ${
                    isCompromised ? 'text-amber-400/90' : 'text-sky-400/85'
                  }`}
                >
                  {isCompromised ? 'ACTIVE IDENTITY // OVERRIDDEN' : 'DIRECTOR CREDENTIALS'}
                </div>
                <p
                  className={`font-display text-base md:text-xl font-bold tracking-wider leading-snug ${
                    isCompromised ? 'text-amber-300 animate-glitch' : 'text-sky-50'
                  }`}
                >
                  {displayText}
                </p>
              </div>

              {/* Right-side ID portrait: Nick Fury -> glitches into J.A.R.V.I.S. active hologram */}
              <div
                className={`relative h-20 w-20 md:h-24 md:w-24 shrink-0 overflow-hidden border-2 transition-all duration-300 hud-chamfer-sm ${
                  isCompromised
                    ? 'border-amber-400 bg-black/75 shadow-[0_0_24px_rgba(245,158,11,0.6)]'
                    : 'border-sky-400/75 bg-slate-900 shadow-[0_0_20px_rgba(56,189,248,0.4)]'
                }`}
              >
                {!isCompromised ? (
                  !furyImgFailed ? (
                    <img
                      src="/images/nodes/nick-fury.jpg"
                      alt="Director Nicholas J. Fury"
                      onError={() => setFuryImgFailed(true)}
                      className="h-full w-full object-cover object-top"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center font-display text-xl font-bold text-sky-300">
                      NF
                    </div>
                  )
                ) : (
                  <video
                    src="/assets/jarvis_active.webm"
                    autoPlay
                    loop
                    muted
                    playsInline
                    className="h-full w-full object-contain p-1"
                  />
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
