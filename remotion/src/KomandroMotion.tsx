import React from 'react';
import {
  AbsoluteFill,
  Easing,
  interpolate,
  Sequence,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';

export const FPS = 30;
export const DURATION_SEC = 15;

const NAVY = '#030164';
const BLUE = '#2D7495';
const CYAN = '#5FE9FF';
const INK = '#DCEBFF';
const DIM = '#7A9CC4';

const press = (frame: number, delay = 0, stiffness = 90, damping = 20) =>
  spring({
    frame: Math.max(0, frame - delay),
    fps: FPS,
    config: {stiffness, damping, mass: 0.9},
  });

const fadeUp = (frame: number, delay = 0) => {
  const p = press(frame, delay, 100, 22);
  return {opacity: p, transform: `translateY(${(1 - p) * 26}px)`};
};

/* ---------- shared background ---------- */
const Backdrop: React.FC<{frame: number; bright?: number}> = ({frame, bright = 1}) => (
  <AbsoluteFill
    style={{
      background: `radial-gradient(circle at 50% 38%, #0a2d73 0%, ${NAVY} 46%, #01023a 100%)`,
    }}
  >
    <AbsoluteFill
      style={{
        backgroundImage:
          'linear-gradient(rgba(95,233,255,.045) 1px,transparent 1px),linear-gradient(90deg,rgba(95,233,255,.045) 1px,transparent 1px)',
        backgroundSize: '54px 54px',
        maskImage: 'radial-gradient(circle at 50% 45%,#000 20%,transparent 78%)',
        WebkitMaskImage: 'radial-gradient(circle at 50% 45%,#000 20%,transparent 78%)',
      }}
    />
    <AbsoluteFill
      style={{
        background: `radial-gradient(circle at 78% 18%, rgba(45,116,149,${0.32 * bright}) 0%, transparent 42%)`,
      }}
    />
    <div
      style={{
        position: 'absolute',
        left: 0,
        right: 0,
        top: 0,
        height: 2,
        background: `linear-gradient(90deg, transparent, ${CYAN}, transparent)`,
        opacity: 0.35 + 0.15 * Math.sin(frame / 9),
      }}
    />
  </AbsoluteFill>
);

/* ---------- scene 1: intro ---------- */
const CircuitLines: React.FC<{frame: number}> = ({frame}) => {
  const paths = [
    'M -20 170 L 210 170 L 270 230 L 520 230 L 580 170 L 820 170',
    'M 1300 135 L 1070 135 L 1010 195 L 760 195 L 700 255 L 470 255',
    'M -20 560 L 180 560 L 250 490 L 480 490 L 540 430 L 780 430',
    'M 1300 590 L 1090 590 L 1020 520 L 820 520 L 760 460 L 560 460',
    'M 300 720 L 300 610 L 380 530 L 380 360',
    'M 980 0 L 980 120 L 900 200 L 900 340',
  ];
  const draw = interpolate(frame, [0, 58], [0, 1], {
    extrapolateRight: 'clamp',
    easing: Easing.out(Easing.cubic),
  });
  return (
    <svg
      width="100%"
      height="100%"
      viewBox="0 0 1280 720"
      style={{position: 'absolute', inset: 0}}
    >
      {paths.map((d, i) => (
        <g key={i}>
          <path
            d={d}
            fill="none"
            stroke={CYAN}
            strokeWidth={i % 2 ? 1 : 1.6}
            strokeDasharray={900}
            strokeDashoffset={900 * (1 - draw)}
            opacity={0.16 + 0.22 * draw}
            style={{filter: `drop-shadow(0 0 7px ${CYAN})`}}
          />
          <circle
            r={3}
            fill={CYAN}
            opacity={draw}
            style={{filter: `drop-shadow(0 0 9px ${CYAN})`}}
          >
            <animateMotion dur="3s" repeatCount="indefinite" path={d} />
          </circle>
        </g>
      ))}
    </svg>
  );
};

const Intro: React.FC = () => {
  const f = useCurrentFrame();
  const titleP = press(f, 6, 80, 18);
  const sub = fadeUp(f, 40);
  const glitch = f < 78 && f % 21 < 3;
  const gx = glitch ? Math.sin(f * 13) * 4 : 0;
  const gy = glitch ? Math.cos(f * 9) * 2 : 0;
  const line = interpolate(f, [26, 68], [0, 1], {
    extrapolateRight: 'clamp',
    easing: Easing.out(Easing.cubic),
  });
  return (
    <AbsoluteFill>
      <Backdrop frame={f} bright={1.1} />
      <CircuitLines frame={f} />
      <AbsoluteFill
        style={{
          alignItems: 'center',
          justifyContent: 'center',
          flexDirection: 'column',
        }}
      >
        <div style={{position: 'relative', opacity: titleP}}>
          {[0, 1].map((k) => (
            <div
              key={k}
              style={{
                position: 'absolute',
                inset: 0,
                fontFamily: 'Arial, Helvetica, sans-serif',
                fontSize: 118,
                fontWeight: 800,
                letterSpacing: 14,
                color: k === 0 ? CYAN : '#FF4D8D',
                opacity: glitch ? 0.55 : 0,
                transform: `translate(${gx + (k ? 3 : -3)}px, ${gy}px)`,
                whiteSpace: 'nowrap',
              }}
            >
              KOMANDRO
            </div>
          ))}
          <div
            style={{
              fontFamily: 'Arial, Helvetica, sans-serif',
              fontSize: 118,
              fontWeight: 800,
              letterSpacing: 14,
              color: INK,
              textShadow: `0 0 38px rgba(95,233,255,.55)`,
              transform: `scale(${0.94 + 0.06 * titleP})`,
              whiteSpace: 'nowrap',
            }}
          >
            KOMANDRO
          </div>
        </div>
        <div
          style={{
            width: 520 * line,
            height: 2,
            marginTop: 18,
            background: `linear-gradient(90deg,transparent,${CYAN},transparent)`,
            boxShadow: `0 0 18px ${CYAN}`,
          }}
        />
        <div
          style={{
            marginTop: 20,
            fontFamily: 'Arial, Helvetica, sans-serif',
            fontSize: 21,
            letterSpacing: 4,
            color: DIM,
            textTransform: 'uppercase',
            ...sub,
          }}
        >
          Kendali energi · satu sistem
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

/* ---------- scene 2: dashboard ---------- */
const Gauge: React.FC<{
  value: number;
  label: string;
  note: string;
  color: string;
  frame: number;
  delay: number;
}> = ({value, label, note, color, frame, delay}) => {
  const p = press(frame, delay, 90, 22);
  const angle = interpolate(p, [0, 1], [-90, -90 + (180 * value) / 100]);
  const shown = Math.round(value * p);
  const arc = 220;
  return (
    <div
      style={{
        width: 440,
        padding: '22px 26px 26px',
        borderRadius: 18,
        border: `1px solid rgba(95,233,255,.22)`,
        background: 'linear-gradient(160deg,rgba(8,32,86,.92),rgba(3,1,60,.94))',
        boxShadow: `0 24px 70px -30px ${color}, inset 0 0 30px rgba(45,116,149,.18)`,
        opacity: p,
        transform: `translateY(${(1 - p) * 34}px)`,
      }}
    >
      <div style={{display: 'flex', alignItems: 'baseline', justifyContent: 'space-between'}}>
        <span
          style={{
            fontFamily: 'Arial, Helvetica, sans-serif',
            fontSize: 30,
            fontWeight: 800,
            letterSpacing: 3,
            color: INK,
          }}
        >
          {label}
        </span>
        <span style={{fontSize: 13, color: DIM, letterSpacing: 2}}>{note}</span>
      </div>
      <div style={{display: 'flex', alignItems: 'center', gap: 18, marginTop: 6}}>
        <svg width="188" height="116" viewBox="0 0 180 116">
          <path
            d="M 20 100 A 70 70 0 0 1 160 100"
            fill="none"
            stroke="#123a63"
            strokeWidth="11"
            strokeLinecap="round"
          />
          <path
            d="M 20 100 A 70 70 0 0 1 160 100"
            fill="none"
            stroke={color}
            strokeWidth="11"
            strokeLinecap="round"
            strokeDasharray={arc}
            strokeDashoffset={arc * (1 - p * (value / 100))}
            style={{filter: `drop-shadow(0 0 9px ${color})`}}
          />
          <g transform={`rotate(${angle} 90 100)`}>
            <line
              x1={90}
              y1={100}
              x2={90}
              y2={42}
              stroke={INK}
              strokeWidth={3}
              strokeLinecap="round"
              style={{filter: `drop-shadow(0 0 7px ${color})`}}
            />
          </g>
          <circle cx={90} cy={100} r={7} fill={color} />
        </svg>
        <div>
          <div
            style={{
              fontFamily: 'Arial, Helvetica, sans-serif',
              fontSize: 62,
              fontWeight: 800,
              color: color,
              lineHeight: 1,
              textShadow: `0 0 24px ${color}`,
            }}
          >
            {shown}
            <span style={{fontSize: 25}}>%</span>
          </div>
          <div style={{fontSize: 13, color: DIM, letterSpacing: 2, marginTop: 8}}>
            EFISIENSI TERMAL
          </div>
        </div>
      </div>
    </div>
  );
};

const FlowBars: React.FC<{frame: number}> = ({frame}) => {
  const heights = [0.32, 0.55, 0.44, 0.72, 0.61, 0.88, 0.74, 0.95, 0.82, 1];
  return (
    <div style={{display: 'flex', alignItems: 'flex-end', gap: 10, height: 96}}>
      {heights.map((h, i) => {
        const p = press(frame, 40 + i * 5, 110, 20);
        return (
          <div
            key={i}
            style={{
              width: 36,
              height: 96 * h * p,
              borderRadius: '6px 6px 2px 2px',
              background: `linear-gradient(180deg, ${CYAN}, ${BLUE})`,
              boxShadow: `0 0 ${8 + 12 * p}px rgba(95,233,255,.45)`,
              opacity: 0.55 + 0.45 * p,
            }}
          />
        );
      })}
    </div>
  );
};

const Showcase: React.FC = () => {
  const f = useCurrentFrame();
  const head = fadeUp(f, 2);
  const panel = fadeUp(f, 18);
  const lineP = interpolate(f, [20, 120], [0, 1], {
    extrapolateRight: 'clamp',
    easing: Easing.out(Easing.cubic),
  });
  return (
    <AbsoluteFill>
      <Backdrop frame={f} bright={0.8} />
      <AbsoluteFill style={{padding: '52px 72px'}}>
        <div style={{...head}}>
          <div style={{fontSize: 13, letterSpacing: 5, color: CYAN}}>MODUL 02 · ANALISIS</div>
          <div
            style={{
              fontFamily: 'Arial, Helvetica, sans-serif',
              fontSize: 40,
              fontWeight: 800,
              color: INK,
              marginTop: 6,
            }}
          >
            Efisiensi sistem pembangkit
          </div>
        </div>
        <div
          style={{
            display: 'flex',
            gap: 28,
            marginTop: 26,
            ...panel,
          }}
        >
          <Gauge label="PLTU" note="Uap · batu bara" value={38} color={CYAN} frame={f} delay={24} />
          <Gauge label="PLTN" note="Fisi · uap" value={33} color="#7A9CFF" frame={f} delay={38} />
        </div>
        <div
          style={{
            marginTop: 24,
            padding: '18px 26px',
            borderRadius: 16,
            border: '1px solid rgba(95,233,255,.18)',
            background: 'rgba(3,12,54,.7)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            ...fadeUp(f, 30),
          }}
        >
          <div>
            <div style={{fontSize: 13, letterSpacing: 3, color: DIM}}>ALIRAN DAYA LISTRIK</div>
            <div style={{fontSize: 22, color: INK, marginTop: 4}}>
              Distribusi beban real-time
            </div>
          </div>
          <FlowBars frame={f} />
          <div style={{textAlign: 'right'}}>
            <div style={{fontSize: 46, fontWeight: 800, color: CYAN}}>
              {Math.round(71 * lineP)}
              <span style={{fontSize: 20}}> MW</span>
            </div>
            <div style={{fontSize: 12, color: DIM, letterSpacing: 2}}>TOTAL DAYA KELUAR</div>
          </div>
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

/* ---------- scene 3: outro ---------- */
const ArchNode: React.FC<{label: string; sub: string; delay: number; f: number}> = ({
  label,
  sub,
  delay,
  f,
}) => {
  const p = press(f, delay, 95, 20);
  return (
    <div
      style={{
        minWidth: 150,
        padding: '14px 18px',
        borderRadius: 12,
        border: `1px solid rgba(95,233,255,${0.2 + 0.35 * p})`,
        background: 'rgba(6,26,76,.85)',
        textAlign: 'center',
        opacity: p,
        transform: `scale(${0.9 + 0.1 * p}) translateY(${(1 - p) * 14}px)`,
        boxShadow: `0 0 ${10 + 18 * p}px rgba(95,233,255,.18)`,
      }}
    >
      <div style={{fontSize: 16, fontWeight: 700, color: INK, letterSpacing: 1}}>{label}</div>
      <div style={{fontSize: 11, color: DIM, marginTop: 4}}>{sub}</div>
    </div>
  );
};

const Outro: React.FC = () => {
  const f = useCurrentFrame();
  const zoom = press(f, 0, 70, 24);
  const scale = interpolate(zoom, [0, 1], [1.28, 0.86]);
  const cta = press(f, 40, 110, 19);
  const out = interpolate(f, [135, 150], [1, 0], {extrapolateLeft: 'clamp'});
  const nodes = [
    ['SUMBER', 'Air · Uap · Surya'],
    ['TURBIN', 'Mekanik'],
    ['GENERATOR', 'Listrik'],
    ['JARINGAN', 'SUTT · Gardu'],
    ['RUMAH', '220 V'],
  ];
  return (
    <AbsoluteFill style={{opacity: out}}>
      <Backdrop frame={f} bright={1} />
      <AbsoluteFill
        style={{
          alignItems: 'center',
          justifyContent: 'center',
          flexDirection: 'column',
        }}
      >
        <div
          style={{
            transform: `scale(${scale})`,
            display: 'flex',
            alignItems: 'center',
            gap: 6,
          }}
        >
          {nodes.map(([label, sub], i) => (
            <React.Fragment key={label}>
              <ArchNode label={label} sub={sub} delay={6 + i * 7} f={f} />
              {i < nodes.length - 1 && (
                <div
                  style={{
                    width: 44,
                    height: 2,
                    background: CYAN,
                    opacity: interpolate(f, [12 + i * 7, 34 + i * 7], [0, 0.8], {
                      extrapolateRight: 'clamp',
                    }),
                    boxShadow: `0 0 10px ${CYAN}`,
                  }}
                />
              )}
            </React.Fragment>
          ))}
        </div>
        <div
          style={{
            marginTop: 52,
            textAlign: 'center',
            opacity: cta,
            transform: `translateY(${(1 - cta) * 24}px)`,
          }}
        >
          <div
            style={{
              fontFamily: 'Arial, Helvetica, sans-serif',
              fontSize: 46,
              fontWeight: 800,
              color: INK,
              letterSpacing: 1,
            }}
          >
            Satu kendali, seluruh energi
          </div>
          <div
            style={{
              marginTop: 22,
              display: 'inline-block',
              padding: '14px 34px',
              borderRadius: 999,
              background: `linear-gradient(90deg, ${BLUE}, ${CYAN})`,
              color: '#021033',
              fontWeight: 800,
              fontSize: 18,
              letterSpacing: 1,
              boxShadow: `0 0 36px rgba(95,233,255,.5)`,
            }}
          >
            LIHAT SISTEMNYA →
          </div>
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

export const KomandroMotion: React.FC = () => {
  const {fps} = useVideoConfig();
  void fps;
  return (
    <AbsoluteFill style={{backgroundColor: NAVY}}>
      <Sequence from={0} durationInFrames={120}>
        <Intro />
      </Sequence>
      <Sequence from={120} durationInFrames={180}>
        <Showcase />
      </Sequence>
      <Sequence from={300} durationInFrames={150}>
        <Outro />
      </Sequence>
    </AbsoluteFill>
  );
};
