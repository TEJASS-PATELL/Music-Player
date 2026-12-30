import { useEffect, useRef, useState } from "react";
import "./App.css";

// MP3 files public/music/ folder me rakho
const UPLOAD_IMG = "https://images.unsplash.com/photo-1614613534508-65cbf2c3a4f7?auto=format&fit=crop&w=600&q=80";
const SONGS = [
  ["Mi-Amor", "Sharn, 40k & The Paul", "Mi Amor_320(PagalWorld).mp3", "4:43", "#a2ff00", "https://i1.sndcdn.com/artworks-HCf5JiBjqJhAAoUW-nCoqiA-t500x500.jpg"],
  ["Dard hua", "Acoustic Soul", "Dard - 320Kbps-(Mr-Jat.in).mp3", "2:25", "#ff0037", "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcR2owZOuUc-Q4CXvHTNJQ64cPANEN4BGznKKW1pTSARjVexf-bHwLplERdwmgStWgPgufY&usqp=CAU"],
  ["Ve haniya", "Danny • Romantic Vibes", "Ve Haniya_320(PagalWorld.com.sb).mp3", "4:00", "#00f7ff", "https://i.ytimg.com/vi/7pA-CV9sIeU/maxresdefault.jpg"],
  ["Call aundi", "Yo Yo Honey Singh", "Call Aundi - Zorawar (Yo Yo Honey Singh) 190Kbps.mp3", "3:36", "#6f00ff", "https://i.ytimg.com/vi/OIv0FLrbnGE/maxresdefault.jpg"],
  ["Dakku", "Badshah & Sharvi Yadav", "Daaku - Badshah.mp3", "2:40", "#ff6200", "https://c.saavncdn.com/158/Daaku-Hindi-2024-20240220053613-500x500.jpg"],
  ["Crazy 4 U", "Kunwarr & Dishant", "Crazy4U.mp3", "2:00", "#00f2ff", "/music/Crazy4U-cover.jpg"],
  ["Piche Tere", "Kunwarr", "Piche Tere_320(KoshalWorld.Com).mp3", "2:00", "#ff00b3", "/music/PicheTere-cover.svg"],
  ["Why", "Kunwarr & Dishant", "Why(KoshalWorld.Com).mp3", "2:38", "#b7ff00", "/music/Why-cover.jpg"],
  ["Nishani", "Rishi Roy", "Nishani-Rishi-Roy.mp3", "2:48", "#3c00ff", "/music/Nishani-cover.svg"],
].map(([name, artist, file, length, accent, image]) => ({
  name, artist, length, accent, image, url: `/music/${encodeURI(file)}`,
}));

const SPEEDS = [1, 1.25, 1.5, 0.75];

const load = (key, fallback) => {
  try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; }
};
const save = (key, value) => {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* storage blocked */ }
};
const fmt = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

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

  const [songs, setSongs] = useState(SONGS);
  const [current, setCurrent] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(() => load("rhythm_volume", 85));
  const [muted, setMuted] = useState(false);
  const [shuffle, setShuffle] = useState(false);
  const [repeat, setRepeat] = useState(0); // 0 off, 1 all, 2 one
  const [speed, setSpeed] = useState(0);
  const [query, setQuery] = useState("");
  const [playlistOpen, setPlaylistOpen] = useState(false);
  const [error, setError] = useState("");

  const song = songs[current];

  const play = () => {
    if (!graph.current) {
      const ctx = new AudioContext();
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 128;
      ctx.createMediaElementSource(audio.current).connect(analyser);
      analyser.connect(ctx.destination);
      graph.current = { ctx, analyser };
    }
    graph.current.ctx.resume();
    audio.current.play().catch((e) => {
      if (e.name !== "AbortError") setError("Song load nahi hua. public/music me file check karo.");
    });
  };
  const toggle = () => (audio.current.paused ? play() : audio.current.pause());
  const go = (i) => {
    if (i === current) { audio.current.currentTime = 0; play(); return; }
    autoplay.current = true;
    setTime(0);
    setDuration(0);
    setError("");
    setCurrent(i);
  };
  const next = () => {
    const n = songs.length;
    const step = shuffle ? 1 + Math.floor(Math.random() * (n - 1)) : 1;
    go((current + step) % n);
  };
  const prev = () => {
    if (audio.current.currentTime > 3) audio.current.currentTime = 0;
    else go((current - 1 + songs.length) % songs.length);
  };
  const seek = (t) => { audio.current.currentTime = Math.max(0, Math.min(t, duration || 0)); };
  const ended = () => {
    if (repeat === 2) go(current);
    else if (repeat === 1 || shuffle || current < songs.length - 1) next();
  };
  const addFiles = (e) => {
    const files = [...e.target.files];
    if (!files.length) return;
    const colors = ["#74f9ff", "#ff9de2", "#d4ff66", "#ffd166"];
    setSongs([...songs, ...files.map((f, i) => ({
      name: f.name.replace(/\.[^.]+$/, ""), artist: "Device se added", length: "--:--",
      accent: colors[i % colors.length], image: UPLOAD_IMG, url: URL.createObjectURL(f),
    }))]);
    autoplay.current = true;
    setCurrent(songs.length);
    e.target.value = "";
  };

  useEffect(() => {
    if (autoplay.current) play();
  }, [song.url]);

  useEffect(() => {
    if ("mediaSession" in navigator) {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: song.name, artist: song.artist, artwork: [{ src: song.image }],
      });
    }
  }, [song.name, song.artist, song.image]);

  useEffect(() => {
    audio.current.volume = volume / 100;
    audio.current.muted = muted;
    audio.current.defaultPlaybackRate = audio.current.playbackRate = SPEEDS[speed];
  }, [volume, muted, speed, song.url]);

  // Keyboard + lock-screen controls
  useEffect(() => {
    if ("mediaSession" in navigator) {
      const actions = { play, pause: () => audio.current.pause(), previoustrack: prev, nexttrack: next };
      Object.entries(actions).forEach(([k, fn]) => navigator.mediaSession.setActionHandler(k, fn));
    }
    const onKey = (e) => {
      if (e.target.tagName === "INPUT" || e.ctrlKey || e.metaKey) return;
      const keys = {
        " ": toggle,
        arrowright: () => (e.shiftKey ? next() : seek(audio.current.currentTime + 5)),
        arrowleft: () => (e.shiftKey ? prev() : seek(audio.current.currentTime - 5)),
        m: () => setMuted(!muted),
        s: () => setShuffle(!shuffle),
        r: () => setRepeat((repeat + 1) % 3),
      };
      const action = keys[e.key.toLowerCase()];
      if (action) { e.preventDefault(); action(); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  // Live spectrum
  useEffect(() => {
    let frame;
    const data = new Uint8Array(64);
    const draw = () => {
      frame = requestAnimationFrame(draw);
      const c = canvas.current;
      const g = c.getContext("2d");
      graph.current?.analyser.getByteFrequencyData(data);
      g.clearRect(0, 0, c.width, c.height);
      g.fillStyle = getComputedStyle(c).color;
      for (let i = 0; i < 40; i++) {
        const h = Math.max(3, (data[i] / 255) * c.height);
        g.fillRect(i * 12 + 2, c.height - h, 7, h);
      }
    };
    draw();
    return () => cancelAnimationFrame(frame);
  }, []);

  const q = query.trim().toLowerCase();
  const list = songs
    .map((s, i) => ({ s, i }))
    .filter(({ s }) => `${s.name} ${s.artist}`.toLowerCase().includes(q));

  return (
    <div className={`app ${playing ? "on" : ""}`} style={{ "--accent": song.accent }}>
      <img className="backdrop" src={song.image} alt="" />
      <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/remixicon@4.9.1/fonts/remixicon.css" />
      <audio
        ref={audio}
        src={song.url}
        onPlay={() => { setPlaying(true); setError(""); }}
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

      <header>
        <div className="brand"><i className="ri-sound-module-line" /> rhythm</div>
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

      {playlistOpen && <button type="button" className="playlist-backdrop" aria-label="Close playlist" onClick={() => setPlaylistOpen(false)} />}

      <main className={playlistOpen ? "playlist-open" : ""}>
        <section className="panel stage" aria-label="Now playing">
          <div className="art"><img src={song.image} alt={`${song.name} cover`} /></div>
          <div className="meta">
            <div>
              <h1>{song.name}</h1>
              <p role="status">{error || song.artist}</p>
            </div>
          </div>
          <canvas ref={canvas} width="480" height="40" aria-hidden="true" />
          <div>
            <input
              type="range" aria-label="Seek" min="0" max={duration || 1} step="0.1" value={time}
              style={{ "--p": `${duration ? (time / duration) * 100 : 0}%` }}
              onChange={(e) => seek(+e.target.value)}
            />
            <div className="times"><span>{fmt(time)}</span><span>{duration ? fmt(duration) : song.length}</span></div>
          </div>
          <div className="controls">
            <Btn icon="shuffle-line" label="Shuffle" className={shuffle ? "active" : ""} onClick={() => setShuffle(!shuffle)} />
            <Btn icon="skip-back-fill" label="Previous" onClick={prev} />
            <Btn icon={playing ? "pause-fill" : "play-fill"} label={playing ? "Pause" : "Play"} className="play" onClick={toggle} />
            <Btn icon="skip-forward-fill" label="Next" onClick={next} />
            <Btn icon={repeat === 2 ? "repeat-one-line" : "repeat-2-line"} label="Repeat" className={repeat ? "active" : ""} onClick={() => setRepeat((repeat + 1) % 3)} />
          </div>
          <div className="extras">
            <Btn icon={muted || !volume ? "volume-mute-line" : "volume-up-line"} label="Mute" onClick={() => setMuted(!muted)} />
            <input
              type="range" aria-label="Volume" min="0" max="100" value={volume} style={{ "--p": `${volume}%` }}
              onChange={(e) => { setVolume(+e.target.value); setMuted(false); save("rhythm_volume", +e.target.value); }}
            />
            <button type="button" className="speed" onClick={() => setSpeed((speed + 1) % SPEEDS.length)}>{SPEEDS[speed]}x</button>
          </div>
        </section>

        <aside className={`panel queue ${playlistOpen ? "open" : ""}`} aria-hidden={!playlistOpen}>
          <div className="queue-head">
            <h2>Your playlist</h2>
            <button type="button" className="queue-close" aria-label="Close playlist" onClick={() => setPlaylistOpen(false)}>
              <i className="ri-close-line" />
            </button>
            <span>{songs.length} songs</span>
          </div>
          <input className="search" type="search" placeholder="Search song ya artist" value={query} onChange={(e) => setQuery(e.target.value)} />
          <ul>
            {list.map(({ s, i }) => (
              <li key={s.url}>
                <button type="button" className={`row ${i === current ? "active" : ""}`} onClick={() => (i === current ? toggle() : go(i))}>
                  <img src={s.image} alt="" loading="lazy" />
                  <span><strong>{s.name}</strong><small>{s.artist}</small></span>
                  {i === current && playing ? <span className="eq"><b /><b /><b /></span> : <em>{s.length}</em>}
                </button>
              </li>
            ))}
            {!list.length && <li className="empty">Koi song nahi mila. Search ya filter badal ke dekho.</li>}
          </ul>
        </aside>
      </main>
    </div>
  );
}