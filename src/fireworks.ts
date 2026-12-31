// Reuse a soft point of light instead of blurring every spark on every frame.
function makeSpark(color: string) {
  const spark = document.createElement("canvas");
  spark.width = 40;
  spark.height = 40;
  const context = spark.getContext("2d");
  if (context) {
    const glow = context.createRadialGradient(20, 20, 0, 20, 20, 20);
    glow.addColorStop(0, "#fff");
    glow.addColorStop(0.18, color);
    glow.addColorStop(0.35, `${color}66`);
    glow.addColorStop(1, `${color}00`);
    context.fillStyle = glow;
    context.fillRect(0, 0, 40, 40);
  }
  return spark;
}

function launch(x: number, spark: HTMLCanvasElement) {
  // Two rings at different speeds, with slight variation in each direction.
  const rays = Array.from({ length: 48 }, (_, index) => {
    const angle = ((index + Math.random() * 0.6) * Math.PI) / 12;
    const speed = (index < 24 ? 0.8 : 0.4) + Math.random() * 0.25;
    return {
      dx: Math.cos(angle) * speed,
      dy: Math.sin(angle) * speed,
      phase: Math.random() * Math.PI * 2,
    };
  });
  return {
    x,
    y: 0.16 + Math.random() * 0.33,
    spark,
    rays,
    time: performance.now(),
  };
}

export function createFireworks(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext("2d");
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  const sparks = ["#ff94ce", "#ffe185", "#97efff", "#c5a1ff"].map(makeSpark);
  let fireworks: ReturnType<typeof launch>[] = [];
  let frame = 0;
  let nextBurst = 0;
  let right = false;

  function burst() {
    if (!ctx || reducedMotion.matches) return;
    const inset = 0.12 + Math.random() * 0.13;
    const spark = sparks[Math.floor(Math.random() * sparks.length)];
    fireworks.push(launch(right ? 1 - inset : inset, spark));
    if (fireworks.length > 6) fireworks.shift();
    right = !right;
    if (!frame) frame = requestAnimationFrame(draw);
  }

  function start() {
    if (!ctx || nextBurst || reducedMotion.matches) return;
    burst();
    nextBurst = performance.now() + 300;
  }

  function stop() {
    cancelAnimationFrame(frame);
    frame = 0;
    nextBurst = 0;
    fireworks = [];
    canvas.width = 0;
    canvas.height = 0;
  }

  function draw(now: number) {
    if (!ctx || reducedMotion.matches) return stop();
    if (nextBurst && now >= nextBurst) {
      burst();
      nextBurst = now + 550 + Math.random() * 300;
    }

    const duration = 1550;
    fireworks = fireworks.filter(({ time }) => now - time < duration);
    if (!fireworks.length) return stop();

    const scale = Math.min(devicePixelRatio, 2);
    const width = Math.round(canvas.clientWidth * scale);
    const height = Math.round(canvas.clientHeight * scale);
    if (canvas.width !== width) canvas.width = width;
    if (canvas.height !== height) canvas.height = height;
    ctx.clearRect(0, 0, width, height);

    const radius = Math.min(width * 0.2, height * 0.23, 230 * scale);
    const size = Math.max(10 * scale, radius * 0.09);
    for (const firework of fireworks) {
      const age = (now - firework.time) / duration;
      const fade = Math.min(1, (1 - age) * 2);
      for (const ray of firework.rays) {
        const twinkle = 0.8 + 0.2 * Math.cos(age * 20 + ray.phase);
        // Sample earlier positions along the same decelerating, falling arc.
        for (let dot = 0; dot < 9; dot++) {
          const t = age - dot * 0.018;
          if (t < 0) break;
          const distance = radius * (1 - (1 - t) ** 3);
          const x = firework.x * width + distance * ray.dx;
          const y =
            firework.y * height + distance * ray.dy + radius * 0.5 * t * t;
          const d = size * (1 - dot * 0.08);
          ctx.globalAlpha = fade * twinkle * (1 - dot * 0.1);
          ctx.drawImage(firework.spark, x - d / 2, y - d / 2, d, d);
        }
      }
    }
    frame = requestAnimationFrame(draw);
  }

  return { start, stop, burst };
}
