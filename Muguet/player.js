const players = [...document.querySelectorAll(".track audio")];
const minuteSecond = (seconds) => {
  const wholeSeconds = Math.max(0, Math.floor(seconds));
  return `${Math.floor(wholeSeconds / 60)}:${String(wholeSeconds % 60).padStart(2, "0")}`;
};

function drawWave(canvas, peaks, color, progress) {
  const { width, height } = canvas.getBoundingClientRect();
  if (!width || !height) return;
  const ratio = window.devicePixelRatio || 1;
  const pixelWidth = Math.round(width * ratio);
  const pixelHeight = Math.round(height * ratio);
  if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
    canvas.width = pixelWidth;
    canvas.height = pixelHeight;
  }
  const ctx = canvas.getContext("2d");
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  ctx.clearRect(0, 0, width, height);
  const middle = height / 2;
  const step = width / peaks.length;
  const barWidth = Math.max(0.75, step * 0.68);
  ctx.fillStyle = color;
  for (const [index, peak] of peaks.entries()) {
    ctx.globalAlpha = index / peaks.length <= progress ? 1 : 0.43;
    const barHeight = Math.max(1, peak / 100 * (height - 5));
    ctx.fillRect(index * step, middle - barHeight / 2, barWidth, barHeight);
  }
  ctx.globalAlpha = 1;
  if (progress > 0 && progress < 1) {
    ctx.fillRect(width * progress, 2, 1.2, height - 4);
  }
}

for (const player of players) {
  player.addEventListener("play", () => {
    for (const other of players) {
      if (other !== player) other.pause();
    }
  });
  const track = player.closest(".track");
  const button = track.querySelector(".play");
  const canvas = track.querySelector("canvas");
  const range = track.querySelector("input");
  const time = track.querySelector(".timestamp");
  const error = track.querySelector(".audio-error");
  const transport = track.querySelector(".transport");
  const peaks = JSON.parse(canvas.dataset.peaks);
  const color = getComputedStyle(track).getPropertyValue("--role").trim();
  const label = player.getAttribute("aria-label");
  const expectedDuration = Number(range.max);
  let frame = 0;
  let pendingSeek = null;

  const duration = () => Number.isFinite(player.duration) ? player.duration : expectedDuration;
  const updateTime = () => {
    const position = pendingSeek ?? player.currentTime;
    range.value = String(position);
    range.setAttribute("aria-valuetext", `${minuteSecond(position)} of ${minuteSecond(duration())}`);
    time.textContent = `${minuteSecond(position)} / ${minuteSecond(duration())}`;
    drawWave(canvas, peaks, color, position / duration());
  };
  const animate = () => {
    updateTime();
    if (!player.paused) frame = requestAnimationFrame(animate);
  };
  const setPlaying = (playing) => {
    button.setAttribute("aria-pressed", String(playing));
    button.setAttribute("aria-label", `${playing ? "Pause" : "Play"} ${label}`);
    track.classList.toggle("playing", playing);
    cancelAnimationFrame(frame);
    if (playing) animate();
    else updateTime();
  };
  player.addEventListener("loadedmetadata", () => {
    range.max = String(duration());
    if (pendingSeek !== null) {
      player.currentTime = Math.min(pendingSeek, duration());
      pendingSeek = null;
    }
    updateTime();
  });
  player.addEventListener("play", () => setPlaying(true));
  player.addEventListener("pause", () => setPlaying(false));
  player.addEventListener("ended", () => setPlaying(false));
  player.addEventListener("error", () => {
    error.hidden = false;
    setPlaying(false);
  });
  button.addEventListener("click", async () => {
    if (!player.paused) {
      player.pause();
      return;
    }
    try {
      error.hidden = true;
      await player.play();
    } catch (failure) {
      if (failure.name !== "AbortError") error.hidden = false;
      setPlaying(false);
    }
  });
  range.addEventListener("input", () => {
    const position = Number(range.value);
    if (player.readyState > 0) {
      player.currentTime = position;
    } else {
      pendingSeek = position;
      if (player.networkState !== HTMLMediaElement.NETWORK_LOADING) player.load();
    }
    updateTime();
  });

  if (canvas.getContext("2d") && "ResizeObserver" in window) {
    player.hidden = true;
    transport.hidden = false;
    time.hidden = false;
    const resize = new ResizeObserver(updateTime);
    resize.observe(canvas);
    updateTime();
  }
}

const hero = document.querySelector(".hero-wave");
if (hero?.getContext("2d") && "ResizeObserver" in window) {
  const peaks = JSON.parse(hero.dataset.peaks);
  const resize = new ResizeObserver(() => drawWave(hero, peaks, "#65d5bf", 1));
  resize.observe(hero);
}
