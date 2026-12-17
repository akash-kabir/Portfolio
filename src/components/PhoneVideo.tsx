import { useRef, useState, type PointerEvent } from "react";
import type { GalleryPhoneVideo } from "../data/projects";
import "./PhoneVideo.css";

const debug = import.meta.env.DEV && new URLSearchParams(location.search).has("mockup-debug");

function clock(seconds: number) {
  const whole = Math.max(0, Math.floor(seconds));
  return [Math.floor(whole / 60), whole % 60].map(n => String(n).padStart(2, "0")).join(":");
}

function Player({ video, alt }: Pick<GalleryPhoneVideo, "video" | "alt">) {
  const media = useRef<HTMLVideoElement>(null);
  const [paused, setPaused] = useState(true);
  const [duration, setDuration] = useState(0);
  const [time, setTime] = useState(0);
  const [preview, setPreview] = useState<number | null>(null);

  function toggle() {
    const el = media.current!;
    if (el.paused) void el.play().catch(() => setPaused(true));
    else el.pause();
  }

  function seek(seconds: number) {
    const target = Math.min(duration, Math.max(0, seconds));
    media.current!.currentTime = target;
    setTime(target);
  }

  function point(event: PointerEvent<HTMLDivElement>) {
    const bar = event.currentTarget;
    const { left, width } = bar.getBoundingClientRect();
    const fraction = Math.min(1, Math.max(0, (event.clientX - left) / width));
    setPreview(fraction);
    if (bar.hasPointerCapture(event.pointerId)) seek(fraction * duration);
  }

  return (
    <>
      <video ref={media} autoPlay muted loop playsInline aria-hidden="true"
        onLoadedMetadata={e => setDuration(e.currentTarget.duration)}
        onTimeUpdate={e => setTime(e.currentTarget.currentTime)}
        onPlay={() => setPaused(false)} onPause={() => setPaused(true)}>
        <source src={video.webm} type="video/webm" />
        <source src={video.mp4} type="video/mp4" />
      </video>
      <div className="phone-controls" data-paused={paused}>
        <button type="button" aria-label={`${paused ? "Play" : "Pause"} ${alt}`} onClick={toggle}>
          <span className="phone-times" aria-hidden="true">
            <svg viewBox="0 0 16 16" fill="currentColor">
              <path d={paused ? "M3 1L15 8L3 15Z" : "M3 2H7V14H3ZM10 2H14V14H10Z"} />
            </svg>
            <span>{clock(time)}</span>
            <span>−{clock(Math.ceil(duration - time))}</span>
          </span>
        </button>
        <div className="phone-seek" role="slider" tabIndex={0} aria-label="Seek video"
          aria-valuemin={0} aria-valuemax={duration} aria-valuenow={Math.min(time, duration)}
          aria-valuetext={`${clock(time)} of ${clock(duration)}`}
          onKeyDownCapture={e => {
            const keys: Record<string, number> = {
              Home: 0, End: duration, ArrowLeft: time - 5, ArrowRight: time + 5,
              ArrowDown: time - 5, ArrowUp: time + 5, PageDown: time - 10, PageUp: time + 10,
            };
            if (e.key === " ") { e.preventDefault(); toggle(); }
            else if (Object.hasOwn(keys, e.key)) { e.preventDefault(); seek(keys[e.key]); }
          }}
          onPointerDown={e => {
            if (!e.isPrimary || e.button !== 0) return;
            e.currentTarget.setPointerCapture(e.pointerId);
            point(e);
          }}
          onPointerMove={point}
          onPointerLeave={e => { if (!e.currentTarget.hasPointerCapture(e.pointerId)) setPreview(null); }}
          onLostPointerCapture={() => setPreview(null)}>
          <span className="phone-track">
            <span style={{ width: duration ? time / duration * 100 + "%" : 0 }} />
          </span>
          {preview !== null && <>
            <span className="phone-tick" style={{ left: preview * 100 + "%" }} />
            <span className="phone-preview" style={{ left: `clamp(2em, ${preview * 100}%, 100% - 2em)` }}>
              {clock(preview * duration)}
            </span>
          </>}
        </div>
      </div>
    </>
  );
}

export function PhoneVideo({ board, frame, screen, video, alt }: GalleryPhoneVideo) {
  const place = ({ x, y, w, h }: GalleryPhoneVideo["screen"] | GalleryPhoneVideo["frame"]) => ({
    position: "absolute" as const,
    left: x / board.width * 100 + "%",
    top: y / board.height * 100 + "%",
    width: w / board.width * 100 + "%",
    height: h / board.height * 100 + "%",
  });
  const display = {
    ...place(screen),
    borderRadius: `${screen.r / screen.w * 100}% / ${screen.r / screen.h * 100}%`,
  };
  return (
    <figure className="phone-crop">
      <div className="phone-board">
        <img {...board} alt={alt} decoding="async" />
        <div className="phone-display" style={display}>
          <Player video={video} alt={alt} />
        </div>
        <div style={{ ...place(frame), pointerEvents: "none", background: `url("${frame.src}") center / 100% 100% no-repeat` }} />
        {debug && <div style={{ ...display, pointerEvents: "none", outline: "1px solid magenta" }} />}
      </div>
    </figure>
  );
}
