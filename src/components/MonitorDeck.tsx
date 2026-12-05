import React, { useEffect, useRef, useState } from 'react';

interface MonitorDeckProps {
  bpm: number;
  tapeStop: boolean;
  isPlaying: boolean;
  syncWithGame: boolean;
  onToggleSync: () => void;
  onTogglePlay: () => void;
}

const YT_RATES = [0.5, 0.75, 1, 1.25, 1.5, 1.75, 2];

function quantizeYtRate(rate: number): number {
  let best = YT_RATES[0];
  let bestDiff = Math.abs(rate - best);
  for (const r of YT_RATES) {
    const diff = Math.abs(rate - r);
    if (diff < bestDiff) {
      best = r;
      bestDiff = diff;
    }
  }
  return best;
}

type SlotKind = 'game' | 'youtube' | 'video' | 'empty';

interface MonitorSlot {
  id: string;
  label: string;
  kind: SlotKind;
  youtubeId?: string;
  videoUrl?: string;
  removable?: boolean;
}

const DEFAULT_SLOTS: MonitorSlot[] = [
  { id: 'slot-ski', label: '01 SKI', kind: 'game' },
  { id: 'slot-yt-1', label: '02 YT', kind: 'youtube', youtubeId: 'rqJDO3TWnac' },
  { id: 'slot-yt-2', label: '03 YT', kind: 'youtube', youtubeId: '9vntypeV5QU' },
  { id: 'slot-empty-1', label: '04 EMPTY', kind: 'empty' },
];

function extractYouTubeId(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) return null;
  if (/^[a-zA-Z0-9_-]{11}$/.test(trimmed)) return trimmed;
  try {
    const url = new URL(trimmed.startsWith('http') ? trimmed : `https://${trimmed}`);
    const host = url.hostname.replace(/^www\./, '');
    if (host === 'youtu.be') {
      const id = url.pathname.slice(1).split('/')[0];
      return /^[a-zA-Z0-9_-]{11}$/.test(id) ? id : null;
    }
    if (host.includes('youtube.com') || host.includes('youtube-nocookie.com')) {
      const v = url.searchParams.get('v');
      if (v && /^[a-zA-Z0-9_-]{11}$/.test(v)) return v;
      const parts = url.pathname.split('/').filter(Boolean);
      const markerIdx = parts.findIndex((p) => p === 'embed' || p === 'shorts' || p === 'live');
      if (markerIdx !== -1 && parts[markerIdx + 1]) {
        const id = parts[markerIdx + 1];
        return /^[a-zA-Z0-9_-]{11}$/.test(id) ? id : null;
      }
    }
  } catch {
    return null;
  }
  return null;
}

export const MonitorDeck: React.FC<MonitorDeckProps> = ({
  bpm,
  tapeStop,
  isPlaying,
  syncWithGame,
  onToggleSync,
  onTogglePlay,
}) => {
  const [slots, setSlots] = useState<MonitorSlot[]>(DEFAULT_SLOTS);
  const [activeSlotId, setActiveSlotId] = useState<string>('slot-ski');
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isNativeFs, setIsNativeFs] = useState(false);
  const [gameSoundVol, setGameSoundVol] = useState(0.55);
  const [mediaMuted, setMediaMuted] = useState(true);
  const [videoSpeedSync, setVideoSpeedSync] = useState(true);
  const [ytInput, setYtInput] = useState('');
  const [ytError, setYtError] = useState('');

  const rawRate = videoSpeedSync
    ? tapeStop
      ? 0.5
      : bpm <= 84
        ? Math.max(0.5, 0.5 + ((Math.max(60, bpm) - 60) / 24) * 0.5)
        : Math.min(2.0, 1.0 + ((Math.min(140, bpm) - 84) / 56) * 1.0)
    : 1;
  const ytRate = quantizeYtRate(rawRate);
  const displayRate = activeSlotId.startsWith('slot-yt') || slots.find((s) => s.id === activeSlotId)?.kind === 'youtube'
    ? ytRate
    : Number(rawRate.toFixed(2));

  const isMobileDevice =
    typeof window !== 'undefined' &&
    (window.matchMedia?.('(pointer: coarse)').matches ||
      /Mobi|Android|iPhone|iPad|iPod/i.test(navigator.userAgent));

  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const ytIframeRef = useRef<HTMLIFrameElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const activeSlot = slots.find((s) => s.id === activeSlotId) ?? slots[0];

  const postGameVolume = (vol: number) => {
    iframeRef.current?.contentWindow?.postMessage(
      { type: 'PT01_GAME_VOLUME', volume: vol },
      '*'
    );
  };

  const focusGameIframe = () => {
    if (activeSlot.kind !== 'game') return;
    window.setTimeout(() => {
      iframeRef.current?.focus();
      iframeRef.current?.contentWindow?.focus();
      iframeRef.current?.contentWindow?.postMessage({ type: 'PT01_FOCUS_GAME' }, '*');
    }, 35);
  };

  // Track native browser fullscreen (e.g. clicking Cold Smoke's own inner fullscreen button)
  // so scale-50 is removed immediately and it fills 100% of the screen
  useEffect(() => {
    const onFsChange = () => {
      setIsNativeFs(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  useEffect(() => {
    if (activeSlot.kind === 'game') {
      focusGameIframe();
    }
    if (!isFullscreen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsFullscreen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isFullscreen, activeSlot.kind]);

  // Reset media mute to true whenever switching to a new YouTube/MP4 slot so it doesn't clash with the beat
  useEffect(() => {
    if (activeSlot.kind === 'youtube' || activeSlot.kind === 'video') {
      setMediaMuted(true);
    }
  }, [activeSlot.id, activeSlot.kind]);

  // Sync playback rate to YouTube & MP4 whenever BPM / tapeStop / toggle changes
  const applyPlaybackRate = (rateForYt: number, rateForVideo: number) => {
    if (activeSlot.kind === 'video' && videoRef.current) {
      videoRef.current.playbackRate = rateForVideo;
    } else if (activeSlot.kind === 'youtube' && ytIframeRef.current?.contentWindow) {
      ytIframeRef.current.contentWindow.postMessage(
        JSON.stringify({
          event: 'command',
          func: 'setPlaybackRate',
          args: [rateForYt],
        }),
        '*'
      );
    }
  };

  useEffect(() => {
    applyPlaybackRate(ytRate, rawRate);
  }, [ytRate, rawRate, activeSlot.id, activeSlot.kind]);

  // Sync mute state to HTML5 video or YouTube IFrame API
  const toggleMediaMute = () => {
    const nextMuted = !mediaMuted;
    setMediaMuted(nextMuted);
    if (activeSlot.kind === 'video' && videoRef.current) {
      videoRef.current.muted = nextMuted;
    } else if (activeSlot.kind === 'youtube' && ytIframeRef.current?.contentWindow) {
      ytIframeRef.current.contentWindow.postMessage(
        JSON.stringify({
          event: 'command',
          func: nextMuted ? 'mute' : 'unMute',
          args: '',
        }),
        '*'
      );
    }
  };

  const handleAddEmptySlot = () => {
    const nextNum = String(slots.length + 1).padStart(2, '0');
    const newId = `slot-custom-${Date.now()}`;
    const newSlot: MonitorSlot = {
      id: newId,
      label: `${nextNum} EMPTY`,
      kind: 'empty',
      removable: true,
    };
    setSlots((prev) => [...prev, newSlot]);
    setActiveSlotId(newId);
    setYtInput('');
    setYtError('');
  };

  const handleLoadYouTube = (e: React.FormEvent) => {
    e.preventDefault();
    const ytId = extractYouTubeId(ytInput);
    if (!ytId) {
      setYtError('Paste a valid YouTube link or 11-char video ID');
      return;
    }
    setYtError('');
    setSlots((prev) =>
      prev.map((slot, idx) =>
        slot.id === activeSlot.id
          ? {
              ...slot,
              kind: 'youtube',
              youtubeId: ytId,
              videoUrl: undefined,
              label: `${String(idx + 1).padStart(2, '0')} YT`,
            }
          : slot
      )
    );
    setYtInput('');
  };

  const handleLoadMp4File = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const blobUrl = URL.createObjectURL(file);
    setSlots((prev) =>
      prev.map((slot, idx) => {
        if (slot.id !== activeSlot.id) return slot;
        if (slot.videoUrl) URL.revokeObjectURL(slot.videoUrl);
        return {
          ...slot,
          kind: 'video',
          videoUrl: blobUrl,
          youtubeId: undefined,
          label: `${String(idx + 1).padStart(2, '0')} MP4`,
        };
      })
    );
    e.target.value = '';
  };

  const handleClearSlot = () => {
    if (activeSlot.kind === 'game') return;
    setSlots((prev) =>
      prev.map((slot, idx) => {
        if (slot.id !== activeSlot.id) return slot;
        if (slot.videoUrl) URL.revokeObjectURL(slot.videoUrl);
        return {
          ...slot,
          kind: 'empty',
          youtubeId: undefined,
          videoUrl: undefined,
          label: `${String(idx + 1).padStart(2, '0')} EMPTY`,
        };
      })
    );
    setYtInput('');
    setYtError('');
  };

  const handleDeleteSlot = (slotId: string) => {
    const targetIdx = slots.findIndex((s) => s.id === slotId);
    if (targetIdx <= 0) return; // Never delete 01 SKI
    const target = slots[targetIdx];
    if (target.videoUrl) URL.revokeObjectURL(target.videoUrl);

    const remaining = slots
      .filter((s) => s.id !== slotId)
      .map((s, idx) => {
        if (s.kind === 'game') return s;
        const suffix = s.kind === 'youtube' ? 'YT' : s.kind === 'video' ? 'MP4' : 'EMPTY';
        return { ...s, label: `${String(idx + 1).padStart(2, '0')} ${suffix}` };
      });

    setSlots(remaining);
    if (activeSlotId === slotId) {
      const fallback = remaining[Math.max(0, targetIdx - 1)] ?? remaining[0];
      setActiveSlotId(fallback.id);
    }
    setYtInput('');
    setYtError('');
  };

  return (
    <div
      className={
        isFullscreen
          ? 'fixed inset-0 z-50 bg-[#141312] flex flex-col'
          : 'relative w-full h-[150px] sm:h-[180px] lg:h-full lg:min-h-[192px] rounded-xl bg-[#1a1917] border border-[#bdb6aa] shadow-[inset_0_2px_8px_rgba(0,0,0,0.45)] overflow-hidden flex flex-col'
      }
    >
      {/* Top translucent control strip */}
      <div className="relative z-20 flex items-center justify-between gap-1.5 px-2 py-1 bg-[#161513]/90 border-b border-white/10">
        {/* Left: Channel / Slot Switcher + Add Slot */}
        <div className="flex items-center gap-1 min-w-0 overflow-x-auto">
          {slots.map((slot) => {
            const isActive = slot.id === activeSlot.id;
            return (
              <button
                key={slot.id}
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={(e) => {
                  e.currentTarget.blur();
                  setActiveSlotId(slot.id);
                  setYtError('');
                }}
                className={`shrink-0 px-1.5 py-0.5 rounded font-mono-tech text-[8.5px] font-semibold tracking-wider cursor-pointer border transition-colors ${
                  isActive
                    ? 'bg-[#E24E2A] text-white border-[#b93b1d]'
                    : 'bg-[#262523] hover:bg-[#34322f] text-[#bdb7ad] border-white/10'
                }`}
              >
                {slot.label}
              </button>
            );
          })}
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={(e) => {
              e.currentTarget.blur();
              handleAddEmptySlot();
            }}
            title="Add new video slot (YouTube or MP4)"
            className="shrink-0 px-1.5 py-0.5 rounded bg-[#262523] hover:bg-[#3a3834] text-[#e5e0d7] border border-white/15 font-mono-tech text-[9px] font-bold cursor-pointer"
          >
            +
          </button>
        </div>

        {/* Right HUD: Contextual Audio Control + Clear Slot + Fullscreen Controls */}
        <div className="flex items-center gap-1.5 shrink-0">
          {activeSlot.kind === 'game' && (
            <div
              className="flex items-center gap-1"
              title={`Game sound volume: ${Math.round(gameSoundVol * 100)}%`}
            >
              <span className="font-mono-tech text-[8px] text-[#bdb7ad]">SOUND</span>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={gameSoundVol}
                onChange={(e) => {
                  const v = parseFloat(e.target.value);
                  setGameSoundVol(v);
                  postGameVolume(v);
                }}
                onPointerUp={(e) => {
                  e.currentTarget.blur();
                  focusGameIframe();
                }}
                aria-label="Game sound volume"
                className="track-slider w-12 sm:w-14"
              />
            </div>
          )}

          {activeSlot.kind === 'empty' && (
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={(e) => {
                e.currentTarget.blur();
                handleDeleteSlot(activeSlot.id);
              }}
              title="Delete this empty slot"
              className="px-1.5 py-0.5 rounded bg-[#2a2927] hover:bg-[#E24E2A] text-[#bdb7ad] hover:text-white border border-white/15 font-mono-tech text-[8.5px] font-semibold cursor-pointer"
            >
              DEL
            </button>
          )}

          {(activeSlot.kind === 'youtube' || activeSlot.kind === 'video') && (
            <>
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={(e) => {
                  e.currentTarget.blur();
                  setVideoSpeedSync((prev) => !prev);
                }}
                title={
                  videoSpeedSync
                    ? 'Video speed synced to BPM (click to lock at 1.0x)'
                    : 'Click to sync video speed with beat BPM'
                }
                className={`px-1.5 py-0.5 rounded font-mono-tech text-[8.5px] font-semibold cursor-pointer border ${
                  videoSpeedSync
                    ? 'bg-[#D49A2A] text-[#1c1b19] border-[#9e7117]'
                    : 'bg-[#2a2927] text-[#bdb7ad] border-white/15 hover:bg-[#3a3835]'
                }`}
              >
                {videoSpeedSync ? `${displayRate}x` : '1x'}
              </button>
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={(e) => {
                  e.currentTarget.blur();
                  toggleMediaMute();
                }}
                title={mediaMuted ? 'Unmute video audio' : 'Mute video audio'}
                className={`px-1.5 py-0.5 rounded font-mono-tech text-[8.5px] font-semibold cursor-pointer border ${
                  mediaMuted
                    ? 'bg-[#2a2927] text-[#bdb7ad] border-white/15 hover:bg-[#3a3835]'
                    : 'bg-[#D49A2A] text-[#1c1b19] border-[#9e7117]'
                }`}
              >
                {mediaMuted ? 'MUTED' : 'AUDIO'}
              </button>
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={(e) => {
                  e.currentTarget.blur();
                  handleClearSlot();
                }}
                title="Clear slot and load another YouTube link or MP4"
                className="px-1.5 py-0.5 rounded bg-[#2a2927] hover:bg-[#3b3936] text-[#bdb7ad] hover:text-white border border-white/10 font-mono-tech text-[8.5px] font-semibold cursor-pointer"
              >
                CLR
              </button>
            </>
          )}

          {isFullscreen && (
            <>
              {activeSlot.kind === 'game' && (
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onToggleSync();
                    focusGameIframe();
                  }}
                  className={`px-2 py-0.5 rounded font-mono-tech text-[9px] font-semibold cursor-pointer border ${
                    syncWithGame
                      ? 'bg-[#D49A2A] text-[#1c1b19] border-[#9e7117]'
                      : 'bg-[#E24E2A] text-white border-[#b93b1d]'
                  }`}
                >
                  {syncWithGame ? 'SYNC: ON' : 'SYNC BPM'}
                </button>
              )}
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onTogglePlay();
                  focusGameIframe();
                }}
                className={`px-2 py-0.5 rounded font-mono-tech text-[9px] font-semibold cursor-pointer border ${
                  isPlaying
                    ? 'bg-[#2b2a28] text-[#f3efe8] border-white/20'
                    : 'bg-[#E24E2A] text-white border-[#b93b1d]'
                }`}
              >
                {isPlaying ? 'STOP BEAT' : 'PLAY BEAT'}
              </button>
            </>
          )}

          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={(e) => {
              e.currentTarget.blur();
              setIsFullscreen((prev) => !prev);
            }}
            title={isFullscreen ? 'Exit Fullscreen (Esc)' : 'Fullscreen'}
            className="px-1.5 py-0.5 rounded bg-[#2a2927] hover:bg-[#3b3936] text-[#f3efe8] border border-white/15 font-mono-tech text-[9px] font-semibold cursor-pointer"
          >
            {isFullscreen ? 'EXIT' : '⛶'}
          </button>
        </div>
      </div>

      {/* Viewport */}
      <div className="relative flex-1 min-h-0 overflow-hidden bg-[#05080d]">
        {activeSlot.kind === 'game' && (
          <iframe
            ref={iframeRef}
            data-game-iframe="cold-smoke"
            src={isMobileDevice ? '/games/cold-smoke.html?quality=2' : '/games/cold-smoke.html'}
            title="Cold Smoke Downhill Ski"
            onLoad={() => {
              postGameVolume(gameSoundVol);
              focusGameIframe();
            }}
            className={
              isFullscreen || isNativeFs || isMobileDevice
                ? 'w-full h-full border-0 block bg-[#05080d]'
                : 'w-[200%] h-[200%] origin-top-left scale-50 border-0 block bg-[#05080d]'
            }
            allow="fullscreen"
          />
        )}

        {activeSlot.kind === 'youtube' && activeSlot.youtubeId && (
          <iframe
            key={activeSlot.youtubeId}
            ref={ytIframeRef}
            src={`https://www.youtube-nocookie.com/embed/${activeSlot.youtubeId}?autoplay=1&mute=1&loop=1&playlist=${activeSlot.youtubeId}&controls=1&rel=0&modestbranding=1&playsinline=1&enablejsapi=1&origin=${encodeURIComponent(window.location.origin)}`}
            title={`YouTube Channel ${activeSlot.label}`}
            onLoad={() => {
              const win = ytIframeRef.current?.contentWindow;
              if (!win) return;
              win.postMessage(JSON.stringify({ event: 'listening' }), '*');
              window.setTimeout(() => applyPlaybackRate(ytRate, rawRate), 600);
              window.setTimeout(() => applyPlaybackRate(ytRate, rawRate), 1600);
            }}
            className="w-full h-full border-0 block bg-black"
            allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
            allowFullScreen
          />
        )}

        {activeSlot.kind === 'video' && activeSlot.videoUrl && (
          <video
            key={activeSlot.videoUrl}
            ref={videoRef}
            src={activeSlot.videoUrl}
            autoPlay
            loop
            playsInline
            muted={mediaMuted}
            controls
            onLoadedMetadata={() => applyPlaybackRate(ytRate, rawRate)}
            className="w-full h-full object-cover bg-black"
          />
        )}

        {activeSlot.kind === 'empty' && (
          <div className="w-full h-full flex flex-col items-center justify-center p-3 bg-[#121110] text-[#e5e0d7] gap-2">
            <div className="font-mono-tech text-[9px] tracking-[0.22em] text-[#9b9488] uppercase">
              EMPTY DECK SLOT — LOAD VISUAL LOOP
            </div>
            <form
              onSubmit={handleLoadYouTube}
              className="flex items-center gap-1.5 w-full max-w-[300px]"
            >
              <input
                type="text"
                value={ytInput}
                onChange={(e) => {
                  setYtInput(e.target.value);
                  if (ytError) setYtError('');
                }}
                placeholder="Paste YouTube URL..."
                className="flex-1 min-w-0 px-2 py-1 rounded bg-[#1d1c1a] border border-white/15 text-[10px] font-mono-tech text-[#f3efe8] placeholder:text-[#787268] focus:outline-none focus:border-[#E24E2A]"
              />
              <button
                type="submit"
                className="px-2 py-1 rounded bg-[#E24E2A] hover:bg-[#cf4422] text-white font-mono-tech text-[9px] font-semibold cursor-pointer border border-[#b93b1d]"
              >
                LOAD YT
              </button>
            </form>
            {ytError && (
              <div className="font-mono-tech text-[8.5px] text-[#E24E2A]">{ytError}</div>
            )}
            <div className="flex items-center gap-2">
              <span className="font-mono-tech text-[8.5px] text-[#787268]">OR</span>
              <input
                ref={fileInputRef}
                type="file"
                accept="video/mp4,video/webm,video/quicktime"
                onChange={handleLoadMp4File}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="px-2.5 py-1 rounded bg-[#262523] hover:bg-[#353330] text-[#e5e0d7] border border-white/15 font-mono-tech text-[9px] font-semibold cursor-pointer"
              >
                UPLOAD MP4
              </button>
              <button
                type="button"
                onClick={() => handleDeleteSlot(activeSlot.id)}
                className="px-2 py-1 rounded bg-[#1d1c1a] hover:bg-[#E24E2A] text-[#9b9488] hover:text-white border border-white/10 font-mono-tech text-[9px] font-semibold cursor-pointer"
              >
                DELETE SLOT
              </button>
            </div>
          </div>
        )}

        {/* Recessed screen vignette */}
        <div
          className="pointer-events-none absolute inset-0 shadow-[inset_0_0_16px_rgba(0,0,0,0.35)]"
          aria-hidden="true"
        />
      </div>
    </div>
  );
};
