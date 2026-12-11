// Gentle falling snow behind the screens.
export function startSnow(canvas) {
  const ctx = canvas.getContext("2d");
  if (!ctx || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  let W, H, flakes = [];
  const resize = () => {
    const d = Math.min(2, devicePixelRatio || 1);
    W = canvas.width = innerWidth * d; H = canvas.height = innerHeight * d;
    const n = Math.round(Math.min(90, innerWidth / 12));
    flakes = Array.from({ length: n }, () => ({ x: Math.random() * W, y: Math.random() * H, r: (Math.random() * 2 + .8) * d, s: (Math.random() * .6 + .3) * d, w: Math.random() * Math.PI * 2 }));
  };
  resize();
  addEventListener("resize", resize);
  const draw = () => {
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = "rgba(255,255,255,.7)";
    for (const f of flakes) {
      f.y += f.s; f.w += .01; f.x += Math.sin(f.w) * .4;
      if (f.y > H + 5) { f.y = -5; f.x = Math.random() * W; }
      ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2); ctx.fill();
    }
    requestAnimationFrame(draw);
  };
  draw();
}
