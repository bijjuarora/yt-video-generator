import React from "react";
import {
  AbsoluteFill, Audio, Easing, Freeze, Img, interpolate, OffthreadVideo, Sequence, spring,
  staticFile, useCurrentFrame, useVideoConfig,
} from "remotion";
import { DepthPicture, Move } from "./DepthPicture";
import { Graphic, GraphicCard } from "./Graphics";

export interface Word { text: string; from: number; to: number }
export interface Shot {
  from: number; to: number; file: string; kind: "image" | "video" | "none";
  wide?: string; // the same picture with its sides continued, for landscape videos (factory/motion.py)
  depth?: string; move?: Move; // how near each part of the picture is, and how the camera moves
  mood: string; keyword: string; cue: number; words: Word[]; graphic?: Graphic;
}
export type Props = { frames: number; shots: Shot[]; thumbnailText: string; width?: number; height?: number;
  music?: string; musicMood?: string;
  newsCuts?: boolean; // fast news channel transitions instead of the soft dissolves
  thumbHighlight?: string; thumbBadge?: string; thumbShot?: number; // the thumbnail's bright word, label and picture
  thumbPhotos?: string[]; thumbLayout?: string; // one or two real news photos, cut to size by factory/thumbs.py
  thumbImage?: string; // a picture made only for the thumbnail (content videos)
};
// A soft colour wash so that each mood also looks different.
const TINTS: Record<string, string> = {
  devotional: "#ff9d2e", mystery: "#3b3bd6", energetic: "#ff2e6c", sports: "#2e6cff", calm: "#2ec4b6", sad: "#4a6fa5",
}

const FONT = "'Nirmala UI', 'Noto Sans Devanagari', 'Segoe UI', sans-serif";
const YELLOW = "#ffd60a";
const OVERLAP = 12; // frames two pictures overlap: a slower, softer dissolve
const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
const outline = (px: number): React.CSSProperties => ({ WebkitTextStroke: `${px}px #0a0a10`, paintOrder: "stroke fill" });

const Media: React.FC<{ shot: Shot; style?: React.CSSProperties; still?: boolean }> = ({ shot, style, still }) => {
  const { width, height } = useVideoConfig();
  const file = shot.wide ?? shot.file;
  // Wide frames crop a tall or square picture: keep the upper part, where faces usually are.
  const base: React.CSSProperties = { width: "100%", height: "100%", objectFit: "cover", objectPosition: width > height ? "50% 30%" : "50% 50%", ...style };
  if (shot.depth && shot.move && !still) {
    return <DepthPicture file={file} depth={shot.depth} move={shot.move} length={shot.to - shot.from + OVERLAP} style={base} />;
  }
  if (shot.kind === "video") return <OffthreadVideo muted src={staticFile(shot.file)} style={base} />;
  if (shot.kind === "image") return <Img src={staticFile(file)} style={base} />;
  return <AbsoluteFill style={{ background: "radial-gradient(circle at 50% 35%, #5b2a86, #12081f 60%, #05030a)" }} />;
};

// News channel cuts, in turn: white flash with a punch, whip pan, colour stinger, zoom blast. All are over in a third of
// a second. Cut n is the one into shot n + 1.
const newsEnter = (cut: number, frame: number): React.CSSProperties => {
  const go = (to: number) => interpolate(frame, [0, to], [0, 1], { ...clamp, easing: Easing.out(Easing.cubic) });
  switch (cut % 4) {
    case 0: return { scale: `${1.16 - 0.16 * go(10)}`, filter: `brightness(${1 + 1.2 * (1 - go(8))})` };
    case 1: return { translate: `${(cut % 8 < 4 ? 100 : -100) * (1 - go(9))}% 0`, filter: `blur(${(1 - go(9)) * 14}px)` };
    case 2: return {}; // the stinger covers the cut itself
    default: return { scale: `${1.5 - 0.5 * go(10)}`, opacity: go(4), filter: `blur(${(1 - go(10)) * 12}px)` };
  }
};

/** What passes over a news cut. Starts STING frames before it, so the stinger's bars cover the frame at the cut. */
const STING = 8;
const NewsCut: React.FC<{ cut: number }> = ({ cut }) => {
  const frame = useCurrentFrame();
  if (cut % 4 === 2) {
    return (
      <AbsoluteFill style={{ overflow: "hidden" }}>
        {["#c8102e", "#0b2a6f", "#ffffff"].map((color, i) => (
          <div key={color} style={{ position: "absolute", top: "-10%", height: "120%", width: i === 2 ? "14%" : "190%", background: color,
            transform: "skewX(-16deg)", boxShadow: "0 0 60px rgba(0,0,0,0.5)",
            left: i === 2 ? `${interpolate(frame, [0, 2 * STING], [-60, 160], clamp)}%`
              : `${interpolate(frame, [i * 2, STING - 1 + i, STING + 1 + i, 2 * STING + 2 + i], [-230, -45, -45, 145], clamp)}%` }} />
        ))}
      </AbsoluteFill>
    );
  }
  // one short flash at the cut (never a flicker: cuts are seconds apart)
  const strength = [0.85, 0.25, 0, 0.45][cut % 4];
  return <AbsoluteFill style={{ background: "#fff", opacity: interpolate(frame, [STING - 2, STING, STING + 7], [0, strength, 0], clamp) }} />;
};

const Scene: React.FC<{ shot: Shot; index: number; news?: boolean }> = ({ shot, index, news }) => {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const gentle = width > height ? 0.4 : 1; // a wide frame has little height to spare: big zooms cut heads off
  const length = shot.to - shot.from;
  const cue = shot.cue - shot.from;
  // the camera starts and stops softly (ease in and out), like a slow dolly, never at a constant mechanical speed
  const p = interpolate(frame, [0, length + OVERLAP], [0, 1], { ...clamp, easing: Easing.inOut(Easing.sin) });
  const kick = frame >= cue ? 0.025 * Math.exp(-(frame - cue) / 10) : 0; // a soft push on the key word
  // small, calm moves: a slow push in, a slow pull out, or a gentle drift
  const [scale, x, y] = [
    [1.04 + 0.08 * p, 0, 0],
    [1.1, 2.5 - 5 * p, 0],
    [1.13 - 0.08 * p, 0, 0],
    [1.1, 0, -2 + 4 * p],
    [1.1, -2.5 + 5 * p, 0],
  ][index % 5].map((v, i) => (i === 0 ? 1 + (v - 1) * gentle : v * gentle));
  // A picture held for long gets a second, closer framing at a word near its middle, like a cut to another camera.
  const middle = shot.graphic || length < 3.6 * fps ? undefined
    : shot.words.map((w) => w.from - shot.from).find((at) => at >= length * 0.45 && at <= length * 0.75);
  const closer = middle !== undefined ? interpolate(frame, [middle, middle + 24], [0, 1], { ...clamp, easing: Easing.inOut(Easing.sin) }) : 0;
  const enter = index === 0 ? 1 : spring({ frame, fps, config: { damping: 200 }, durationInFrames: OVERLAP });
  // Smooth, classic light transitions: a soft dissolve out of blur, with a warm glow passing over the cut (LightLeak).
  const soft = (1 - enter) * 8;
  const transition: React.CSSProperties = news && index > 0 ? newsEnter(index - 1, frame) : [
    { opacity: enter, filter: `blur(${soft}px) brightness(${1 + (1 - enter) * 0.35})`, scale: `${1.04 - 0.04 * enter}` },
    { opacity: enter, filter: `blur(${soft}px) brightness(${1 + (1 - enter) * 0.35})` },
    { opacity: enter, filter: `blur(${soft}px) brightness(${1 + (1 - enter) * 0.35})`, translate: `0 ${(1 - enter) * 2}%` },
  ][index % 3];

  return (
    <AbsoluteFill style={{ overflow: "hidden", ...transition }}>
      <AbsoluteFill style={closer ? { scale: `${1 + 0.1 * closer * (gentle < 1 ? 0.5 : 1)}`, transformOrigin: `${index % 2 ? 58 : 42}% ${gentle < 1 ? 25 : 36}%` } : undefined}>
      <Media shot={shot} style={{ transform: shot.depth ? `scale(${1.01 + kick})` /* the depth motion already moves */ : `scale(${scale + kick}) translate(${x}%, ${y}%)`, filter: shot.graphic ? "blur(18px) brightness(0.38) saturate(1.3)" : "saturate(1.2) contrast(1.08)" }} />
      </AbsoluteFill>
      {/* no floating particles (bubbles, bokeh, coins, hearts...): they looked cheap; the look stays clean */}
      {shot.graphic ? <GraphicCard graphic={shot.graphic} /> : null}
    </AbsoluteFill>
  );
};

/** At most 3-4 words on screen, lit up exactly as they are spoken. */
const Captions: React.FC<{ words: Word[] }> = ({ words }) => {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const phrases: Word[][] = [];
  for (const word of words) {
    const last = phrases[phrases.length - 1];
    const prev = last?.[last.length - 1];
    if (!last || !prev || /[।,.?!…]$/.test(prev.text) || word.from - prev.to > 10) phrases.push([word]);
    else last.push(word);
  }
  // shared out evenly, so a phrase of five is 3 + 2 and never 4 + one lonely word
  const groups = phrases.flatMap((phrase) => {
    const parts = Math.ceil(phrase.length / 4);
    return Array.from({ length: parts }, (_, i) =>
      phrase.slice(Math.ceil((i * phrase.length) / parts), Math.ceil(((i + 1) * phrase.length) / parts)));
  });
  const group = [...groups].reverse().find((g) => frame >= g[0].from - 2);
  if (!group || frame > group[group.length - 1].to + 12) return null;
  const enter = spring({ frame: frame - group[0].from + 2, fps, config: { damping: 14, stiffness: 200 } });
  return (
    <div
      style={{
        position: "absolute", left: width * 0.06, right: width * 0.06, bottom: height * (height > width * 1.4 ? 0.22 : 0.09), display: "flex",
        flexWrap: "wrap", justifyContent: "center", gap: "6px 20px", fontFamily: FONT, fontSize: 82,
        fontWeight: 900, lineHeight: 1.3, transform: `scale(${interpolate(enter, [0, 1], [0.8, 1])})`,
      }}
    >
      {group.map((w, i) => {
        const active = frame >= w.from && frame < (group[i + 1]?.from ?? w.to + 12);
        return (
          <span
            key={w.from + w.text}
            style={{
              color: active ? "#111" : "#fff", background: active ? YELLOW : "transparent", borderRadius: 18,
              padding: "0 14px", rotate: active ? "-2deg" : "0deg", ...outline(active ? 0 : 11),
            }}
          >
            {w.text}
          </span>
        );
      })}
    </div>
  );
};

/** A fine moving film grain and soft dark corners: the clean "cinema" look of documentary channels. */
const Grain: React.FC = () => {
  const frame = useCurrentFrame();
  const shift = (frame * 37) % 100;
  return (
    <>
      <AbsoluteFill style={{ background: "radial-gradient(ellipse at 50% 45%, transparent 55%, rgba(0,0,0,0.42) 100%)" }} />
      <AbsoluteFill style={{ opacity: 0.07, mixBlendMode: "overlay", backgroundSize: "180px 180px",
        backgroundPosition: `${shift}px ${(shift * 7) % 100}px`,
        backgroundImage: "url(\"data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='180' height='180'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='2' stitchTiles='stitch'/></filter><rect width='100%' height='100%' filter='url(%23n)'/></svg>\")" }} />
    </>
  );
};

/** A soft glow of warm light over every cut: a wide, blurred light leak that blooms and fades (no hard edges). */
const LightLeak: React.FC<{ index: number }> = ({ index }) => {
  const frame = useCurrentFrame();
  const x = interpolate(frame, [0, 22], [-20, 120], { ...clamp, easing: Easing.inOut(Easing.sin) });
  const glow = interpolate(frame, [0, 7, 22], [0, 0.5, 0], { ...clamp, easing: Easing.inOut(Easing.sin) });
  const color = ["255,190,110", "255,140,170", "150,200,255"][index % 3];
  return (
    <AbsoluteFill style={{ mixBlendMode: "screen", opacity: glow, filter: "blur(40px)",
      background: `radial-gradient(ellipse 70% 90% at ${x}% 40%, rgba(${color},0.95), rgba(${color},0.35) 40%, transparent 70%)` }} />
  );
};

export const Reel: React.FC<Props> = ({ frames, shots, music = "music.wav", musicMood = "", newsCuts = false }) => {
  const frame = useCurrentFrame();
  const { width } = useVideoConfig();
  return (
    <AbsoluteFill style={{ background: "#05030a" }}>
      <Audio src={staticFile("narration.wav")} />
      {music ? <Audio src={staticFile(music)} volume={music === "music.wav" ? 0.18 : 0.45} loop /> : null}
      <Audio src={staticFile("sfx.wav")} volume={0.55} />
      {shots.map((shot, i) => (
        <Sequence key={i} from={shot.from} durationInFrames={shot.to - shot.from + OVERLAP}>
          <Scene shot={shot} index={i} news={newsCuts} />
        </Sequence>
      ))}
      {shots.slice(1).map((shot, i) => (
        newsCuts ? (
          <Sequence key={`n${i}`} from={Math.max(0, shot.from - STING)} durationInFrames={22}>
            <NewsCut cut={i} />
          </Sequence>
        ) : (
          <Sequence key={`l${i}`} from={Math.max(0, shot.from - 6)} durationInFrames={24}>
            <LightLeak index={i} />
          </Sequence>
        )
      ))}
      <AbsoluteFill style={{ boxShadow: "inset 0 0 220px 40px rgba(0,0,0,0.55)" }} />
      {TINTS[musicMood] ? <AbsoluteFill style={{ background: TINTS[musicMood], opacity: 0.16, mixBlendMode: "soft-light" }} /> : null}
      <AbsoluteFill style={{ background: "linear-gradient(rgba(0,0,0,0.4), transparent 22%, transparent 55%, rgba(0,0,0,0.7))" }} />
      <Grain />
      <Captions words={shots.flatMap((s) => s.words)} />
      <div style={{ position: "absolute", top: 0, left: 0, height: 12, background: YELLOW, width: (width * frame) / frames }} />
    </AbsoluteFill>
  );
};

// Colours of the thumbnail's label and glow, per music mood.
const BADGE: Record<string, string> = {
  mystery: "#7c3aed", facts: "#e11d48", energetic: "#ef4444", sports: "#ef4444", calm: "#0ea5a4", sad: "#2563eb", devotional: "#f97316",
};

/** The largest size at which the words fit into the space, and their lines. Measured with the real font. */
const fitWords = (words: string[], maxWidth: number, maxHeight: number, biggest: number): { size: number; lines: number[][] } => {
  const ctx = document.createElement("canvas").getContext("2d")!;
  ctx.font = `900 100px ${FONT}`;
  const wide = words.map((w) => ctx.measureText(w).width / 100);
  for (let size = biggest; ; size -= 6) {
    const lines: number[][] = [[]];
    let used = 0;
    wide.forEach((w, i) => {
      const need = w * size + 0.42 * size; // the gaps and the box around the bright word
      if (used + need > maxWidth && lines[lines.length - 1].length) { lines.push([]); used = 0; }
      lines[lines.length - 1].push(i);
      used += need;
    });
    const fits = wide.every((w) => w * size + 0.42 * size <= maxWidth) && lines.length * size * 1.28 <= maxHeight;
    if (fits || size <= 60) return { size, lines };
  }
};

/** News thumbnail: one or two real photos, a news panel below them with the headline. Nothing covers a face. */
const NewsThumbnail: React.FC<{ photos: string[]; layout: string; words: string[]; bright: number; badge: string; accent: string }> = (
  { photos, layout, words, bright, badge, accent }) => {
  const { width, height } = useVideoConfig();
  const tall = height > width * 1.4;
  const unit = Math.min(width, height) / 1080;
  const room = tall ? Math.round(height * 0.67) : height; // the photos' part, as in factory/thumbs.py
  const textTop = tall ? room + 15 * unit : height * 0.6;
  const textHeight = tall ? 400 * unit : height * 0.34; // ends above the strip that phones cover with the title
  const { size, lines } = fitWords(words, width - 80 * unit, textHeight, 230 * unit);
  const side = layout === "faces" || !tall;
  const slant = 90 * unit;
  const two = photos.length > 1;
  const pic = (file: string, style: React.CSSProperties) => <Img src={staticFile(file)} style={{ position: "absolute", objectFit: "cover", ...style }} />;
  const half = side ? Math.round(width * 0.56) : Math.round(room * 0.54);
  const mid = side ? width / 2 : room / 2;
  const edge = (d: number) => side // the slanted line between the photos, moved by d
    ? [[mid + slant / 2 + d, 0], [mid - slant / 2 + d, room]] : [[0, mid + slant / 2 + d], [width, mid - slant / 2 + d]];
  const points = (list: number[][]) => list.map(([x, y]) => `${x},${y}`).join(" ");
  const line = 9 * unit;
  return (
    <AbsoluteFill style={{ background: "#070b1f", overflow: "hidden" }}>
      {two ? (
        <>
          <div style={{ position: "absolute", inset: 0 }}>{pic(photos[0], side ? { left: 0, top: 0, width: half, height: room } : { left: 0, top: 0, width, height: half })}</div>
          <div style={{ position: "absolute", left: 0, top: 0, width, height: room, clipPath: `polygon(${[...edge(0), ...(side ? [[width, room], [width, 0]] : [[width, room], [0, room]])]
            .map(([x, y]) => `${x}px ${y}px`).join(",")})` }}>
            {pic(photos[1], side ? { right: 0, top: 0, width: half, height: room } : { left: 0, bottom: 0, width, height: half })}
          </div>
          <svg width={width} height={room} style={{ position: "absolute", left: 0, top: 0, filter: "drop-shadow(0 0 14px rgba(0,0,0,0.8))" }}>
            <polygon points={points([...edge(-line), ...edge(line).reverse()])} fill="#fff" />
          </svg>
        </>
      ) : pic(photos[0], { left: 0, top: 0, width, height: room })}
      <div style={{ position: "absolute", left: 0, top: 0, width, height: room, boxShadow: `inset 0 0 ${150 * unit}px rgba(0,0,0,0.5)`,
        background: tall ? "linear-gradient(transparent 78%, rgba(7,11,31,0.75) 100%)" : "linear-gradient(transparent 45%, rgba(7,11,31,0.95) 82%)" }} />
      {tall ? (
        <svg width={width} height={height} style={{ position: "absolute", left: 0, top: 0 }}>
          <defs>
            <linearGradient id="panel" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#14226b" /><stop offset="1" stopColor="#070b1f" />
            </linearGradient>
          </defs>
          <polygon points={points([[0, room - 50 * unit], [width, room - 110 * unit], [width, height], [0, height]])} fill={accent} />
          <polygon points={points([[0, room - 26 * unit], [width, room - 86 * unit], [width, height], [0, height]])} fill="url(#panel)" />
        </svg>
      ) : null}
      {badge ? (
        <div style={{ position: "absolute", left: 40 * unit, top: textTop - (tall ? 150 : 120) * unit, transform: "rotate(-3.2deg)", background: accent,
          color: "#fff", fontFamily: FONT, fontWeight: 900, fontSize: 62 * unit, lineHeight: 1.3, padding: `${8 * unit}px ${30 * unit}px`,
          borderRadius: 14 * unit, border: `${5 * unit}px solid #fff`, boxShadow: `0 ${10 * unit}px ${30 * unit}px rgba(0,0,0,0.6)` }}>
          {badge}
        </div>
      ) : null}
      <div style={{ position: "absolute", left: 0, width, top: textTop, height: textHeight, display: "flex", flexDirection: "column", justifyContent: "center",
        fontFamily: FONT, fontWeight: 900, fontSize: size, lineHeight: 1.28, whiteSpace: "nowrap" }}>
        {lines.map((group, l) => (
          <div key={l} style={{ display: "flex", justifyContent: "center", gap: size * 0.2 }}>
            {group.map((i) => (
              <span key={i} style={i === bright
                ? { background: YELLOW, color: "#0a0a10", padding: `0 ${size * 0.13}px`, borderRadius: size * 0.1, transform: "rotate(-2deg)", boxShadow: `0 ${size * 0.06}px 0 ${accent}` }
                : { color: "#fff", ...outline(size * 0.09), textShadow: `0 ${size * 0.05}px ${size * 0.14}px rgba(0,0,0,0.8)` }}>
                {words[i]}
              </span>
            ))}
          </div>
        ))}
      </div>
    </AbsoluteFill>
  );
};

export const Thumbnail: React.FC<Props> = ({ thumbPhotos = [], thumbLayout = "one", shots, thumbnailText, thumbHighlight = "", thumbBadge = "", thumbShot, thumbImage = "", musicMood = "" }) => {
  const picked = thumbShot !== undefined ? shots[thumbShot] : undefined;
  const shot = picked && picked.kind !== "none" && !picked.graphic ? picked : shots.find((s) => s.kind !== "none" && !s.graphic) ?? shots[0];
  const words = thumbnailText.split(" ").filter(Boolean);
  const clean = (w: string) => w.replace(/[?!।,.:"'“”‘’]/g, "");
  // the word in the bright box: the one the AI chose, else the longest one
  const hi = words.findIndex((w) => thumbHighlight && clean(w) === clean(thumbHighlight));
  const bright = hi >= 0 ? hi : words.reduce((b, w, i) => (clean(w).length > clean(words[b]).length ? i : b), 0);
  const { width, height } = useVideoConfig();
  const tall = height > width * 1.4;
  const unit = Math.min(width, height) / 1080;
  const size = (words.length <= 2 ? 205 : words.length === 3 ? 180 : 160) * unit;
  const accent = BADGE[musicMood] ?? "#e11d48";
  if (thumbPhotos.length) {
    return <NewsThumbnail photos={thumbPhotos} layout={thumbLayout} words={words} bright={bright} badge={thumbBadge} accent={accent} />;
  }
  return (
    <AbsoluteFill style={{ background: "#05030a", overflow: "hidden" }}>
      {thumbImage ? (
        <Img src={staticFile(thumbImage)} style={{ width: "100%", height: "100%", objectFit: "cover",
          filter: "saturate(1.35) contrast(1.12) brightness(1.04)", scale: "1.06" }} />
      ) : (
        <Freeze frame={15}>
          <Media shot={shot} still style={{ filter: "saturate(1.55) contrast(1.22) brightness(1.06)", scale: "1.14" }} />
        </Freeze>
      )}
      {/* dark edges pull the eye to the middle; the bottom is darker so the words always read */}
      <AbsoluteFill style={{ background: "radial-gradient(ellipse at 50% 42%, transparent 45%, rgba(0,0,0,0.55) 100%)" }} />
      <AbsoluteFill style={{ background: `linear-gradient(transparent ${tall ? 42 : 30}%, rgba(0,0,0,0.9) ${tall ? 88 : 95}%)` }} />
      <AbsoluteFill style={{ background: `linear-gradient(0deg, ${accent}55, transparent 35%)`, mixBlendMode: "screen" }} />
      {thumbBadge ? (
        <div style={{ position: "absolute", top: height * (tall ? 0.075 : 0.07), left: 50 * unit, transform: "rotate(-3deg)",
          background: accent, color: "#fff", fontFamily: FONT, fontWeight: 900, fontSize: 70 * unit, padding: `${14 * unit}px ${34 * unit}px`,
          borderRadius: 22 * unit, boxShadow: `0 ${10 * unit}px ${34 * unit}px rgba(0,0,0,0.55)`, border: `${6 * unit}px solid #fff` }}>
          {thumbBadge}
        </div>
      ) : null}
      <div style={{ position: "absolute", left: 40 * unit, right: 40 * unit, bottom: height * (tall ? 0.2 : 0.08), textAlign: "center",
        fontFamily: FONT, fontWeight: 900, fontSize: size, lineHeight: 1.12, transform: "rotate(-2deg)" }}>
        {words.map((w, i) =>
          i === bright ? (
            <span key={i} style={{ display: "inline-block", margin: `${10 * unit}px ${14 * unit}px`, padding: `0 ${26 * unit}px ${10 * unit}px`,
              background: YELLOW, color: "#0a0a10", borderRadius: 18 * unit, transform: "rotate(-2deg)",
              boxShadow: `0 ${12 * unit}px 0 #0a0a10, 0 ${18 * unit}px ${40 * unit}px rgba(0,0,0,0.6)` }}>
              {w}
            </span>
          ) : (
            <span key={i} style={{ display: "inline-block", margin: `0 ${14 * unit}px`, color: "#fff", ...outline(18 * unit),
              textShadow: `0 ${10 * unit}px ${26 * unit}px rgba(0,0,0,0.85)` }}>
              {w}
            </span>
          ),
        )}
      </div>
    </AbsoluteFill>
  );
};
