import { useEffect, useRef, useState } from "react";
import heroImage from "./assets/hero.png";
import "./App.css";

const UPLOAD_IMG = heroImage;
const SONGS = [
  ["Kangana Tera Ni", "Abeer Arora, Hardbazy", "Kangana Tera Ni (New Version) Abeer Arora Hardbazy Laung Mare Lashkare 2026.mp3", "--:--", "#e7b85c", "/music/KanganaTeraNi-cover.svg"],
  ["Mi-Amor", "Sharn, 40k & The Paul", "Mi Amor_320(PagalWorld).mp3", "4:43", "#e88c9a", "/music/MiAmor-cover.svg"],
  ["Dard hua", "Acoustic Soul", "Dard - 320Kbps-(Mr-Jat.in).mp3", "2:25", "#f16a7d", "/music/Dard-cover.svg"],
  ["Ve haniya", "Danny • Romantic Vibes", "Ve Haniya_320(PagalWorld.com.sb).mp3", "4:00", "#ffd08a", "/music/VeHaniya-cover.svg"],
  ["Call aundi", "Yo Yo Honey Singh", "Call Aundi - Zorawar (Yo Yo Honey Singh) 190Kbps.mp3", "3:36", "#ce82fa", "/music/CallAundi-cover.svg"],
  ["Dakku", "Badshah & Sharvi Yadav", "Daaku - Badshah.mp3", "2:40", "#f5822c", "/music/Daaku-cover.svg"],
  ["Crazy 4 U", "Kunwarr & Dishant", "Crazy4U.mp3", "2:00", "#f58ad2", "/music/Crazy4U-cover.svg"],
  ["Piche Tere", "Kunwarr", "Piche Tere_320(KoshalWorld.Com).mp3", "2:00", "#ffd99e", "/music/PicheTere-cover.svg"],
  ["Why", "Kunwarr & Dishant", "Why(KoshalWorld.Com).mp3", "2:38", "#d8ef69", "/music/Why-cover.svg"],
  ["Nishani", "Rishi Roy", "Nishani-Rishi-Roy.mp3", "2:48", "#c5a3f6", "/music/Nishani-cover.svg"],
  ["Nafrat", "Darshan Raval", "Nafrat_320(KoshalWorld.Com).mp3", "3:34", "#ef5553", "/music/Nafrat-cover.svg"],
  ["Obsessed", "Riar Saab, Abhijay Sharma", "Obsessed_320(KoshalWorld.Com).mp3", "3:10", "#ffa373", "/music/Obsessed-cover.svg"],
  ["SOFTLY", "Karan Aujla", "SOFTLY_320(KoshalWorld.Com).mp3", "2:35", "#7db6cf", "/music/Softly-cover.svg"],
].map(([name, artist, file, length, accent, image]) => ({
  id: file,
  name,
  artist,
  length,
  accent,
  image,
  url: `/music/${encodeURIComponent(file)}`,
  isUpload: false,
}));

const SPEEDS = [1, 1.25, 1.5, 0.75];
const SLEEP_PRESETS = [0, 15, 30, 60];
const randomIndex = (max) => Math.floor(Math.random() * max);

const load = (key, fallback) => {
  try {
    const val = JSON.parse(localStorage.getItem(key));
    return val ?? fallback;
  } catch {
    return fallback;
  }
};

const save = (key, value) => {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* storage blocked */
  }
};

const fmt = (s) => {
  if (!Number.isFinite(s) || s < 0) return "0:00";
  return `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
};

const fallbackImg = (e) => {
  if (e.currentTarget.src !== UPLOAD_IMG) e.currentTarget.src = UPLOAD_IMG;
};

const Btn = ({ icon, label, ...props }) => (
  <button type="button" aria-label={label} title={label} {...props}>
    <i className={`ri-${icon}`} />
  </button>
);

export default function App() {
  const audio = useRef(null);
  const canvas = useRef(null);
  const graph = useRef(null);
  const autoplay = useRef(false);
  const blobUrls = useRef([]);
  const activeRowRef = useRef(null);
  const toastTimer = useRef(null);
  const handlersRef = useRef({});

  const [songs, setSongs] = useState(SONGS);
  const [current, setCurrent] = useState(() => {
    const savedIdx = load("rhythm_current", 0);
    return savedIdx >= 0 && savedIdx < SONGS.length ? savedIdx : 0;
  });
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(() => load("rhythm_volume", 85));
  const [muted, setMuted] = useState(false);
  const [shuffle, setShuffle] = useState(() => load("rhythm_shuffle", false));
  const [repeat, setRepeat] = useState(() => load("rhythm_repeat", 0)); // 0 off, 1 all, 2 one
  const [speed, setSpeed] = useState(0);
  const [liked, setLiked] = useState(() => load("rhythm_liked", []));
  const [offlineTracks, setOfflineTracks] = useState([]);
  const [savingTrack, setSavingTrack] = useState("");
  const [tab, setTab] = useState("all"); // "all" | "liked"
  const [query, setQuery] = useState("");
  const [playlistOpen, setPlaylistOpen] = useState(false);
  const [sleepLeft, setSleepLeft] = useState(0); // seconds
  const [toast, setToast] = useState("");
  const [error, setError] = useState("");

  const song = songs[current] || songs[0];
  const nextIndex = songs.length > 1 ? (current + 1) % songs.length : current;
  const nextSong = songs[nextIndex] || song;
  const isLiked = liked.includes(song.id);
  const displayVol = muted ? 0 : volume;
  const sleepTimerActive = sleepLeft > 0;

  const showToast = (msg) => {
    setToast(msg);
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(""), 2000);
  };

  // Restore offline track indicators from the service worker cache.
  useEffect(() => {
    if (!("caches" in window)) return;
    let active = true;
    caches.open("rhythm-offline-v1").then(async (cache) => {
      const keys = await cache.keys();
      const cachedUrls = new Set(keys.map((request) => request.url));
      if (active) {
        setOfflineTracks(songs
          .filter((track) => cachedUrls.has(new URL(track.url, window.location.href).href))
          .map((track) => track.id));
      }
    }).catch((cacheError) => {
      console.error("Could not read offline songs:", cacheError);
    });
    return () => { active = false; };
  }, [songs]);

  // Cleanup Blob URLs & AudioContext on unmount
  useEffect(() => {
    return () => {
      clearTimeout(toastTimer.current);
      blobUrls.current.forEach((url) => URL.revokeObjectURL(url));
      if (graph.current?.ctx && graph.current.ctx.state !== "closed") {
        graph.current.ctx.close().catch(() => {});
      }
    };
  }, []);

  const play = () => {
    if (!audio.current) return;
    if (!graph.current) {
      try {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (AudioCtx) {
          const ctx = new AudioCtx();
          const analyser = ctx.createAnalyser();
          analyser.fftSize = 128;
          analyser.smoothingTimeConstant = 0.82;
          ctx.createMediaElementSource(audio.current).connect(analyser);
          analyser.connect(ctx.destination);
          graph.current = { ctx, analyser };
        }
      } catch (audioContextError) {
        console.warn("Audio visualizer is unavailable:", audioContextError);
      }
    }
    if (graph.current?.ctx.state === "suspended") {
      graph.current.ctx.resume().catch(() => {});
    }
    audio.current.play().catch((e) => {
      if (e.name !== "AbortError") setError("Song load nahi hua. public/music me file check karo.");
    });
  };

  const toggle = () => {
    if (!audio.current) return;
    audio.current.paused ? play() : audio.current.pause();
  };

  const go = (i) => {
    if (i < 0 || i >= songs.length) return;
    if (i === current) {
      audio.current.currentTime = 0;
      play();
      return;
    }
    autoplay.current = true;
    setTime(0);
    setDuration(0);
    setError("");
    setCurrent(i);
    if (!songs[i].isUpload) save("rhythm_current", i);
  };

  const next = () => {
    const n = songs.length;
    if (n <= 1) return go(0);
    const step = shuffle ? 1 + randomIndex(n - 1) : 1;
    go((current + step) % n);
  };

  const prev = () => {
    if (!audio.current) return;
    if (audio.current.currentTime > 3) audio.current.currentTime = 0;
    else go((current - 1 + songs.length) % songs.length);
  };

  const seek = (t) => {
    if (!audio.current) return;
    const clamped = Math.max(0, Math.min(t, duration || 0));
    audio.current.currentTime = clamped;
    setTime(clamped);
  };

  const ended = () => {
    if (repeat === 2) go(current);
    else if (repeat === 1 || shuffle || current < songs.length - 1) next();
  };

  const toggleLike = (id = song.id) => {
    setLiked((prevLiked) => {
      const exists = prevLiked.includes(id);
      const updated = exists ? prevLiked.filter((x) => x !== id) : [...prevLiked, id];
      save("rhythm_liked", updated);
      showToast(exists ? "Removed from Liked" : "Added to Liked");
      return updated;
    });
  };

  const cycleRepeat = () => {
    setRepeat((r) => {
      const nextR = (r + 1) % 3;
      save("rhythm_repeat", nextR);
      showToast(["Repeat: Off", "Repeat: All", "Repeat: One"][nextR]);
      return nextR;
    });
  };

  const toggleShuffle = () => {
    setShuffle((s) => {
      save("rhythm_shuffle", !s);
      showToast(!s ? "Shuffle: On" : "Shuffle: Off");
      return !s;
    });
  };

  const cycleSleep = () => {
    const currentMin = Math.ceil(sleepLeft / 60);
    const nextPreset = SLEEP_PRESETS.find((m) => m > currentMin) ?? 0;
    setSleepLeft(nextPreset * 60);
    showToast(nextPreset ? `Sleep timer: ${nextPreset} min` : "Sleep timer: Off");
  };

  const changeVolume = (val) => {
    const clamped = Math.max(0, Math.min(100, val));
    setVolume(clamped);
    setMuted(false);
    save("rhythm_volume", clamped);
  };

  const addFiles = (e) => {
    const files = [...e.target.files];
    if (!files.length) return;
    const colors = ["#74f9ff", "#ff9de2", "#d4ff66", "#ffd166"];
    const added = files.map((f, i) => {
      const url = URL.createObjectURL(f);
      blobUrls.current.push(url);
      return {
        id: `upload-${Date.now()}-${i}-${f.name}`,
        name: f.name.replace(/\.[^.]+$/, ""),
        artist: "Device se added",
        length: "--:--",
        accent: colors[i % colors.length],
        image: UPLOAD_IMG,
        url,
        isUpload: true,
      };
    });
    const nextIndex = songs.length;
    setSongs((prevSongs) => [...prevSongs, ...added]);
    autoplay.current = true;
    setCurrent(nextIndex);
    showToast(`${files.length} song${files.length > 1 ? "s" : ""} added`);
    e.target.value = "";
  };

  const toggleOffline = async (track) => {
    if (!("caches" in window)) {
      showToast("Is browser me offline save support nahi hai.");
      return;
    }
    const url = new URL(track.url, window.location.href).href;
    setSavingTrack(track.id);
    try {
      const cache = await caches.open("rhythm-offline-v1");
      if (offlineTracks.includes(track.id)) {
        await cache.delete(url);
        setOfflineTracks((saved) => saved.filter((id) => id !== track.id));
        showToast("Offline copy removed");
      } else {
        const response = await fetch(url);
        if (!response.ok) throw new Error(`Song request failed (${response.status})`);
        await cache.put(url, response);
        const imageUrl = new URL(track.image, window.location.href).href;
        const imageResponse = await fetch(imageUrl);
        if (imageResponse.ok) await cache.put(imageUrl, imageResponse);
        setOfflineTracks((saved) => [...saved, track.id]);
        showToast("Song offline ke liye save ho gaya");
      }
    } catch (cacheError) {
      console.error("Could not save offline song:", cacheError);
      showToast("Offline save nahi hua. Storage ya internet check karein.");
    } finally {
      setSavingTrack("");
    }
  };

  const removeSong = (e, idx) => {
    e.stopPropagation();
    const target = songs[idx];
    if (!target?.isUpload) return;
    URL.revokeObjectURL(target.url);
    blobUrls.current = blobUrls.current.filter((u) => u !== target.url);
    setSongs((prevSongs) => prevSongs.filter((_, i) => i !== idx));
    if (idx < current) {
      setCurrent((c) => c - 1);
    } else if (idx === current) {
      autoplay.current = false;
      setCurrent((c) => Math.max(0, Math.min(c, songs.length - 2)));
    }
    showToast("Song removed");
  };

  // Autoplay when song changes
  useEffect(() => {
    if (autoplay.current) play();
  }, [song.url]);

  // Sync audio volume, mute, playback speed
  useEffect(() => {
    if (!audio.current) return;
    audio.current.volume = volume / 100;
    audio.current.muted = muted;
    audio.current.defaultPlaybackRate = audio.current.playbackRate = SPEEDS[speed];
  }, [volume, muted, speed, song.url]);

  // Sleep timer countdown
  useEffect(() => {
    if (!sleepTimerActive) return;
    const id = setInterval(() => {
      setSleepLeft((sec) => {
        if (sec <= 1) {
          audio.current?.pause();
          showToast("Sleep timer ended — paused");
          return 0;
        }
        return sec - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [sleepTimerActive]);

  // Media Session metadata & position state
  useEffect(() => {
    if ("mediaSession" in navigator && "MediaMetadata" in window) {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: song.name,
        artist: song.artist,
        artwork: [{ src: song.image }],
      });
    }
  }, [song.name, song.artist, song.image]);

  useEffect(() => {
    if ("mediaSession" in navigator && "setPositionState" in navigator.mediaSession && duration > 0) {
      try {
        navigator.mediaSession.setPositionState({
          duration,
          playbackRate: SPEEDS[speed],
          position: Math.min(time, duration),
        });
      } catch {
        /* ignore unsupported state */
      }
    }
  }, [duration, speed, time, playing]);

  // Keep latest handlers in ref so global listeners attach ONCE
  // eslint-disable-next-line react-hooks/exhaustive-deps -- Refresh these callbacks without reattaching the global listeners.
  useEffect(() => {
    handlersRef.current = {
      play,
      pause: () => audio.current?.pause(),
      toggle,
      prev,
      next,
      seek,
      toggleMute: () => setMuted((m) => !m),
      toggleShuffle,
      cycleRepeat,
      toggleLike,
      changeVolume,
      volume,
      playlistOpen,
      setPlaylistOpen,
    };
  });

  // Global keyboard shortcuts + lock-screen controls (runs once)
  useEffect(() => {
    if ("mediaSession" in navigator) {
      const actions = {
        play: () => handlersRef.current.play(),
        pause: () => handlersRef.current.pause(),
        previoustrack: () => handlersRef.current.prev(),
        nexttrack: () => handlersRef.current.next(),
        seekto: (d) => {
          if (d.seekTime != null) handlersRef.current.seek(d.seekTime);
        },
      };
      Object.entries(actions).forEach(([k, fn]) => {
        try {
          navigator.mediaSession.setActionHandler(k, fn);
        } catch {
          /* unsupported action */
        }
      });
    }

    const onKey = (e) => {
      if (e.key === "Escape" && handlersRef.current.playlistOpen) {
        handlersRef.current.setPlaylistOpen(false);
        return;
      }
      if (e.target.tagName === "INPUT" || e.ctrlKey || e.metaKey || e.altKey) return;
      const h = handlersRef.current;
      const key = e.key.toLowerCase();
      const map = {
        " ": h.toggle,
        arrowright: () => (e.shiftKey ? h.next() : h.seek((audio.current?.currentTime || 0) + 5)),
        arrowleft: () => (e.shiftKey ? h.prev() : h.seek((audio.current?.currentTime || 0) - 5)),
        arrowup: () => h.changeVolume(h.volume + 5),
        arrowdown: () => h.changeVolume(h.volume - 5),
        m: h.toggleMute,
        s: h.toggleShuffle,
        r: h.cycleRepeat,
        l: () => h.toggleLike(),
      };
      if (map[key]) {
        e.preventDefault();
        map[key]();
      }
    };

    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // Scroll active track into view when playlist opens
  useEffect(() => {
    if (playlistOpen) {
      activeRowRef.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
    }
  }, [playlistOpen]);

  // Optimized spectrum visualizer (stops RAF when paused & settled)
  useEffect(() => {
    const c = canvas.current;
    if (!c) return;
    const g = c.getContext("2d");
    const bars = 40;
    const data = new Uint8Array(64);
    const heights = new Float32Array(bars).fill(3);
    let frame = 0;

    const renderBars = () => {
      g.clearRect(0, 0, c.width, c.height);
      g.fillStyle = song.accent;
      for (let i = 0; i < bars; i++) {
        const h = heights[i];
        const x = i * 12 + 2;
        const y = c.height - h;
        if (g.roundRect) {
          g.beginPath();
          g.roundRect(x, y, 7, h, 4);
          g.fill();
        } else {
          g.fillRect(x, y, 7, h);
        }
      }
    };

    const draw = () => {
      let active = playing;
      if (playing && graph.current?.analyser) {
        graph.current.analyser.getByteFrequencyData(data);
        for (let i = 0; i < bars; i++) {
          const target = Math.max(3, (data[i] / 255) * c.height);
          heights[i] += (target - heights[i]) * 0.45;
        }
      } else {
        for (let i = 0; i < bars; i++) {
          heights[i] = Math.max(3, heights[i] * 0.85);
          if (heights[i] > 3.2) active = true;
        }
      }
      renderBars();
      if (active) frame = requestAnimationFrame(draw);
    };

    draw();
    return () => cancelAnimationFrame(frame);
  }, [playing, song.accent]);

  const q = query.trim().toLowerCase();
  const list = songs
    .map((s, i) => ({ s, i }))
    .filter(({ s }) => (tab === "liked" ? liked.includes(s.id) : true))
    .filter(({ s }) => `${s.name} ${s.artist}`.toLowerCase().includes(q));

  return (
    <div className={`app ${playing ? "on" : ""}`} style={{ "--accent": song.accent }}>
      <img className="backdrop" src={song.image} alt="" onError={fallbackImg} />
      <audio
        ref={audio}
        src={song.url}
        preload="metadata"
        onPlay={() => {
          setPlaying(true);
          setError("");
        }}
        onPause={() => setPlaying(false)}
        onTimeUpdate={(e) => setTime(e.target.currentTime)}
        onLoadedMetadata={(e) => {
          const d = e.target.duration;
          setDuration(d);
          setSongs((all) => all.map((s) => (s.url === song.url ? { ...s, length: fmt(d) } : s)));
        }}
        onEnded={ended}
        onError={() => setError("Ye track available nahi hai.")}
      />

      {toast && (
        <div className="toast" role="status" aria-live="polite">
          {toast}
        </div>
      )}

      <header>
        <div className="brand">
          <i className="ri-sound-module-line" /> rhythm
        </div>
        <div className="header-actions">
          <label className="add">
            <i className="ri-add-line" /> Add songs
            <input type="file" accept="audio/*" multiple hidden onChange={addFiles} />
          </label>
          <button
            type="button"
            className={`playlist-toggle ${playlistOpen ? "active" : ""}`}
            aria-label={playlistOpen ? "Close playlist" : "Open playlist"}
            aria-expanded={playlistOpen}
            onClick={() => setPlaylistOpen((open) => !open)}
          >
            <i className={playlistOpen ? "ri-close-line" : "ri-play-list-line"} />
            Playlist
          </button>
        </div>
      </header>

      {playlistOpen && (
        <button
          type="button"
          className="playlist-backdrop"
          aria-label="Close playlist"
          onClick={() => setPlaylistOpen(false)}
        />
      )}

      <main className={playlistOpen ? "playlist-open" : ""}>
        <section className="panel stage" aria-label="Now playing">
          <div className="art">
            <img src={song.image} alt={`${song.name} cover`} onError={fallbackImg} />
          </div>
          <div className="meta">
            <div>
              <h1>{song.name}</h1>
              <p role="status">{error || song.artist}</p>
            </div>
            <Btn
              icon={isLiked ? "heart-3-fill" : "heart-3-line"}
              label={isLiked ? "Unlike song" : "Like song"}
              className={`like-btn ${isLiked ? "liked" : ""}`}
              onClick={() => toggleLike(song.id)}
            />
          </div>
          <canvas ref={canvas} width="480" height="40" aria-hidden="true" />
          <div>
            <input
              type="range"
              aria-label="Seek"
              min="0"
              max={duration || 1}
              step="0.1"
              value={time}
              style={{ "--p": `${duration ? (time / duration) * 100 : 0}%` }}
              onChange={(e) => seek(+e.target.value)}
            />
            <div className="times">
              <span>{fmt(time)}</span>
              <span>{duration ? fmt(duration) : song.length}</span>
            </div>
          </div>
          <div className="controls">
            <Btn icon="shuffle-line" label="Shuffle" className={shuffle ? "active" : ""} onClick={toggleShuffle} />
            <Btn icon="skip-back-fill" label="Previous" onClick={prev} />
            <Btn
              icon={playing ? "pause-fill" : "play-fill"}
              label={playing ? "Pause" : "Play"}
              className="play"
              onClick={toggle}
            />
            <Btn icon="skip-forward-fill" label="Next" onClick={next} />
            <Btn
              icon={repeat === 2 ? "repeat-one-line" : "repeat-2-line"}
              label="Repeat"
              className={repeat ? "active" : ""}
              onClick={cycleRepeat}
            />
          </div>
          <div className="extras">
            <Btn
              icon={muted || !volume ? "volume-mute-line" : "volume-up-line"}
              label={muted ? "Unmute" : "Mute"}
              onClick={() => setMuted((m) => !m)}
            />
            <input
              type="range"
              aria-label="Volume"
              min="0"
              max="100"
              value={displayVol}
              style={{ "--p": `${displayVol}%` }}
              onChange={(e) => changeVolume(+e.target.value)}
            />
            <button
              type="button"
              className={`pill ${sleepLeft > 0 ? "active" : ""}`}
              title="Sleep timer"
              onClick={cycleSleep}
            >
              <i className="ri-moon-line" />
              {sleepLeft > 0 ? fmt(sleepLeft) : "Sleep"}
            </button>
            <button
              type="button"
              className="pill"
              title="Playback speed"
              onClick={() => setSpeed((s) => (s + 1) % SPEEDS.length)}
            >
              {SPEEDS[speed]}x
            </button>
          </div>
          <button
            type="button"
            className="up-next-card"
            aria-label={shuffle ? "Play a random next song" : `Play next: ${nextSong.name}`}
            onClick={() => (shuffle ? next() : go(nextIndex))}
          >
            <span className={`up-next-art ${shuffle ? "shuffling" : ""}`}>
              {shuffle ? <i className="ri-shuffle-line" /> : <img src={nextSong.image} alt="" onError={fallbackImg} />}
            </span>
            <span className="up-next-copy">
              <small>{shuffle ? "SHUFFLE MIX" : "UP NEXT"}</small>
              <strong>{shuffle ? "Surprise track" : nextSong.name}</strong>
              <span>{shuffle ? "Tap to pick a random song" : nextSong.artist}</span>
            </span>
            <span className="up-next-play" aria-hidden="true">
              <i className="ri-play-fill" />
            </span>
          </button>
        </section>

        <aside className={`panel queue ${playlistOpen ? "open" : ""}`} aria-hidden={!playlistOpen}>
          <div className="queue-head">
            <div>
              <h2>Your playlist</h2>
              <span>{songs.length} songs</span>
            </div>
            <button
              type="button"
              className="queue-close"
              aria-label="Close playlist"
              onClick={() => setPlaylistOpen(false)}
            >
              <i className="ri-close-line" />
            </button>
          </div>

          <div className="queue-tabs">
            <button type="button" className={tab === "all" ? "active" : ""} onClick={() => setTab("all")}>
              All ({songs.length})
            </button>
            <button type="button" className={tab === "liked" ? "active" : ""} onClick={() => setTab("liked")}>
              Liked ({liked.length})
            </button>
          </div>

          <div className="search-wrap">
            <input
              className="search"
              type="search"
              placeholder="Search song ya artist"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
            {query && (
              <button type="button" className="search-clear" aria-label="Clear search" onClick={() => setQuery("")}>
                <i className="ri-close-circle-fill" />
              </button>
            )}
          </div>

          <ul>
            {list.map(({ s, i }) => (
              <li key={s.id} ref={i === current ? activeRowRef : null}>
                <div className={`row ${i === current ? "active" : ""}`}>
                  <button
                    type="button"
                    className="row-main"
                    onClick={() => (i === current ? toggle() : go(i))}
                  >
                    <img src={s.image} alt="" loading="lazy" onError={fallbackImg} />
                    <span>
                      <strong>{s.name}</strong>
                      <small>{s.artist}</small>
                    </span>
                  </button>
                  <div className="row-right">
                    {s.isUpload && (
                      <button
                        type="button"
                        className="row-del"
                        aria-label={`Remove ${s.name}`}
                        title="Remove song"
                        onClick={(e) => removeSong(e, i)}
                      >
                        <i className="ri-delete-bin-line" />
                      </button>
                    )}
                    {!s.isUpload && (
                      <button
                        type="button"
                        className={`offline-save ${offlineTracks.includes(s.id) ? "saved" : ""}`}
                        aria-label={offlineTracks.includes(s.id) ? `Remove ${s.name} offline copy` : `Save ${s.name} for offline`}
                        title={offlineTracks.includes(s.id) ? "Remove offline copy" : "Save for offline"}
                        disabled={savingTrack === s.id}
                        onClick={() => toggleOffline(s)}
                      >
                        <i className={savingTrack === s.id ? "ri-loader-4-line" : offlineTracks.includes(s.id) ? "ri-check-line" : "ri-download-line"} />
                      </button>
                    )}
                    {i === current && playing ? (
                      <span className="eq" aria-hidden="true">
                        <b />
                        <b />
                        <b />
                      </span>
                    ) : (
                      <em>{s.length}</em>
                    )}
                  </div>
                </div>
              </li>
            ))}
            {!list.length && (
              <li className="empty">
                {tab === "liked" && !query
                  ? "Abhi koi liked song nahi hai. Heart icon dabake add karo."
                  : "Koi song nahi mila. Search ya filter badal ke dekho."}
              </li>
            )}
          </ul>
        </aside>
      </main>
    </div>
  );
}