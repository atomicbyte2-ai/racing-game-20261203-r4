// Trackside dressing: skid marks, tyre smoke, wall sparks and dust. All of it
// is drawn from the simulation, so a screenshot shows what really happened.

export function createEffects() {
  return {
    skids: [], // {x1,y1,x2,y2,alpha}
    particles: [], // {x,y,vx,vy,life,maxLife,size,color}
  };
}

function rearWheelPositions(car) {
  const back = 14;
  const side = 11;
  const cx = car.x - Math.cos(car.angle) * back;
  const cy = car.y - Math.sin(car.angle) * back;
  const px = -Math.sin(car.angle);
  const py = Math.cos(car.angle);
  return [
    { x: cx + px * side, y: cy + py * side },
    { x: cx - px * side, y: cy - py * side },
  ];
}

// Record this frame's skid segment for both rear wheels. Called from the
// physics step while the car is really sliding.
export function addSkidMarks(fx, car) {
  const wheels = rearWheelPositions(car);
  for (const w of wheels) {
    fx.skids.push({ x: w.x, y: w.y, px: w.x - car.vx * 0.016, py: w.y - car.vy * 0.016, alpha: 0.55 });
  }
  if (fx.skids.length > 900) fx.skids.splice(0, fx.skids.length - 900);
}

export function addSmoke(fx, x, y) {
  if (fx.particles.length > 260) return;
  fx.particles.push({
    x: x + (Math.random() - 0.5) * 14,
    y: y + (Math.random() - 0.5) * 14,
    vx: (Math.random() - 0.5) * 24,
    vy: -18 - Math.random() * 22,
    life: 0.7,
    maxLife: 0.7,
    size: 7 + Math.random() * 7,
    color: 'smoke',
  });
}

export function addSparks(fx, x, y) {
  for (let i = 0; i < 6; i++) {
    if (fx.particles.length > 260) return;
    const a = Math.random() * Math.PI * 2;
    const sp = 90 + Math.random() * 160;
    fx.particles.push({
      x, y,
      vx: Math.cos(a) * sp,
      vy: Math.sin(a) * sp,
      life: 0.35,
      maxLife: 0.35,
      size: 2.5,
      color: 'spark',
    });
  }
}

export function addDust(fx, x, y) {
  if (fx.particles.length > 260) return;
  fx.particles.push({
    x: x + (Math.random() - 0.5) * 20,
    y: y + (Math.random() - 0.5) * 20,
    vx: (Math.random() - 0.5) * 30,
    vy: (Math.random() - 0.5) * 30,
    life: 0.5,
    maxLife: 0.5,
    size: 5 + Math.random() * 5,
    color: 'dust',
  });
}

export function updateEffects(fx, dt) {
  for (const s of fx.skids) s.alpha -= dt * 0.03;
  fx.skids = fx.skids.filter((s) => s.alpha > 0.04);
  for (const p of fx.particles) {
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= 0.96;
    p.vy *= 0.96;
    p.size += dt * 14;
  }
  fx.particles = fx.particles.filter((p) => p.life > 0);
}

// The effect hooks the physics step calls. `enabled` is false while a staged
// screenshot fast-forwards, so it does not drown in particles.
export function makeFxHooks(fx, enabled) {
  return {
    skid(car) {
      if (enabled()) addSkidMarks(fx, car);
    },
    smoke(x, y) {
      if (enabled()) addSmoke(fx, x, y);
    },
    spark(x, y) {
      if (enabled()) addSparks(fx, x, y);
    },
    dust(x, y) {
      if (enabled()) addDust(fx, x, y);
    },
  };
}

export function drawSkids(ctx, fx) {
  ctx.save();
  ctx.lineCap = 'round';
  for (const s of fx.skids) {
    ctx.strokeStyle = `rgba(20, 16, 14, ${s.alpha.toFixed(3)})`;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(s.px, s.py);
    ctx.lineTo(s.x, s.y);
    ctx.stroke();
  }
  ctx.restore();
}

export function drawParticles(ctx, fx) {
  ctx.save();
  for (const p of fx.particles) {
    const t = Math.max(0, p.life / p.maxLife);
    if (p.color === 'smoke') {
      ctx.fillStyle = `rgba(235, 235, 230, ${(0.5 * t).toFixed(3)})`;
    } else if (p.color === 'spark') {
      ctx.fillStyle = `rgba(255, 196, 66, ${(0.95 * t).toFixed(3)})`;
    } else {
      ctx.fillStyle = `rgba(214, 186, 138, ${(0.45 * t).toFixed(3)})`;
    }
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size * (p.color === 'spark' ? t : 1), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}
