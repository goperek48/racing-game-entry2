// Particles: dust puffs, boost sparks and finish confetti, plus skid marks
// left on the asphalt. Everything here is visual only.
export function createParticles() {
  const parts = [];
  const skids = [];
  return {
    dust(x, y, n, color = 'rgba(190,170,130,0.55)') {
      for (let i = 0; i < n; i++) {
        parts.push({
          x: x + (Math.random() - 0.5) * 14, y: y + (Math.random() - 0.5) * 14,
          vx: (Math.random() - 0.5) * 40, vy: (Math.random() - 0.5) * 40,
          life: 0.5 + Math.random() * 0.4, age: 0, size: 3 + Math.random() * 5,
          color,
        });
      }
    },
    sparks(x, y, n, color = '#7df3ff') {
      for (let i = 0; i < n; i++) {
        const a = Math.random() * Math.PI * 2, s = 120 + Math.random() * 220;
        parts.push({
          x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s,
          life: 0.3 + Math.random() * 0.3, age: 0, size: 2 + Math.random() * 2,
          color,
        });
      }
    },
    confetti(x, y, n) {
      const colors = ['#f2a007', '#e63b2e', '#2e7de6', '#7ac74f', '#b45fe0'];
      for (let i = 0; i < n; i++) {
        const a = -Math.PI / 2 + (Math.random() - 0.5) * 1.6, s = 180 + Math.random() * 320;
        parts.push({
          x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s,
          life: 1.2 + Math.random() * 0.8, age: 0, size: 3 + Math.random() * 4,
          color: colors[(Math.random() * colors.length) | 0], gravity: 320,
        });
      }
    },
    skidMark(x1, y1, x2, y2) {
      skids.push({ x1, y1, x2, y2, life: 6 });
      if (skids.length > 500) skids.splice(0, skids.length - 500);
    },
    update(dt) {
      for (let i = parts.length - 1; i >= 0; i--) {
        const p = parts[i];
        p.age += dt;
        if (p.age >= p.life) { parts.splice(i, 1); continue; }
        p.x += p.vx * dt; p.y += p.vy * dt;
        if (p.gravity) p.vy += p.gravity * dt;
        p.vx *= 1 - 1.6 * dt; p.vy *= 1 - 1.6 * dt;
      }
      for (let i = skids.length - 1; i >= 0; i--) {
        skids[i].life -= dt;
        if (skids[i].life <= 0) skids.splice(i, 1);
      }
    },
    draw(ctx) {
      for (const s of skids) {
        ctx.strokeStyle = `rgba(20,16,12,${Math.min(0.4, s.life * 0.09)})`;
        ctx.lineWidth = 4;
        ctx.beginPath(); ctx.moveTo(s.x1, s.y1); ctx.lineTo(s.x2, s.y2); ctx.stroke();
      }
      for (const p of parts) {
        const a = 1 - p.age / p.life;
        ctx.globalAlpha = a;
        ctx.fillStyle = p.color;
        ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
      }
      ctx.globalAlpha = 1;
    },
  };
}
