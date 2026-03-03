(() => {
  const canvas = document.getElementById("gameCanvas");
  const ctx = canvas.getContext("2d");

  const TWO_PI = Math.PI * 2;
  const KEY = {
    left: "ArrowLeft",
    right: "ArrowRight",
    thrust: "ArrowUp",
    fire: " ",
    restart: "r"
  };

  const asteroidSizes = [
    { radius: 46, points: 20, speed: 1.1 },
    { radius: 28, points: 50, speed: 1.6 },
    { radius: 16, points: 100, speed: 2.2 }
  ];

  const state = {
    width: window.innerWidth,
    height: window.innerHeight,
    stars: [],
    keys: { left: false, right: false, thrust: false },
    lasers: [],
    asteroids: [],
    score: 0,
    lives: 3,
    gameOver: false,
    wave: 1,
    spawnCooldown: 0,
    ship: null
  };

  // Erstellt einen Sternenhimmel, der auf die aktuelle Canvasgröße skaliert.
  function createStars() {
    const amount = Math.max(90, Math.floor((state.width * state.height) / 10000));
    state.stars = Array.from({ length: amount }, () => ({
      x: Math.random() * state.width,
      y: Math.random() * state.height,
      r: Math.random() * 1.8 + 0.4,
      alpha: Math.random() * 0.8 + 0.2,
      twinkle: Math.random() * 0.015 + 0.003
    }));
  }

  // Setzt Spielfigur und Spielwerte auf Anfangszustand.
  function resetGame() {
    state.score = 0;
    state.lives = 3;
    state.wave = 1;
    state.gameOver = false;
    state.spawnCooldown = 0;
    state.lasers = [];
    state.asteroids = [];
    state.ship = {
      x: state.width / 2,
      y: state.height / 2,
      vx: 0,
      vy: 0,
      angle: -Math.PI / 2,
      radius: 16,
      invulnerable: 0,
      shootCooldown: 0
    };
    spawnWave();
  }

  // Erstellt eine neue Asteroidenwelle mit ansteigendem Schwierigkeitsgrad.
  function spawnWave() {
    const amount = Math.min(5 + state.wave, 12);
    for (let i = 0; i < amount; i += 1) {
      state.asteroids.push(createAsteroid(0));
    }
  }

  // Erzeugt einen Asteroiden am Bildschirmrand mit zufälliger Flugrichtung.
  function createAsteroid(sizeIndex, x = null, y = null) {
    const size = asteroidSizes[sizeIndex];
    const edge = Math.floor(Math.random() * 4);

    let spawnX = x;
    let spawnY = y;

    if (spawnX === null || spawnY === null) {
      if (edge === 0) {
        spawnX = Math.random() * state.width;
        spawnY = -size.radius;
      } else if (edge === 1) {
        spawnX = state.width + size.radius;
        spawnY = Math.random() * state.height;
      } else if (edge === 2) {
        spawnX = Math.random() * state.width;
        spawnY = state.height + size.radius;
      } else {
        spawnX = -size.radius;
        spawnY = Math.random() * state.height;
      }
    }

    const angleToCenter = Math.atan2(state.height / 2 - spawnY, state.width / 2 - spawnX);
    const randomDrift = (Math.random() - 0.5) * 0.9;
    const speed = size.speed + Math.random() * 0.8;
    const angle = angleToCenter + randomDrift;

    return {
      x: spawnX,
      y: spawnY,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      radius: size.radius,
      sizeIndex,
      rotation: Math.random() * TWO_PI,
      spin: (Math.random() - 0.5) * 0.03,
      points: createAsteroidShape(size.radius)
    };
  }

  // Baut eine gezackte Asteroiden-Form als Polygon.
  function createAsteroidShape(radius) {
    const count = 10;
    const points = [];
    for (let i = 0; i < count; i += 1) {
      const baseAngle = (i / count) * TWO_PI;
      const jagged = radius * (0.68 + Math.random() * 0.5);
      points.push({
        angle: baseAngle,
        dist: jagged
      });
    }
    return points;
  }

  // Sorgt dafür, dass Objekte an gegenüberliegenden Rändern wieder erscheinen.
  function wrapEntity(entity, margin = entity.radius || 0) {
    if (entity.x < -margin) entity.x = state.width + margin;
    if (entity.x > state.width + margin) entity.x = -margin;
    if (entity.y < -margin) entity.y = state.height + margin;
    if (entity.y > state.height + margin) entity.y = -margin;
  }

  function handleInput() {
    if (!state.ship || state.gameOver) return;

    if (state.keys.left) state.ship.angle -= 0.08;
    if (state.keys.right) state.ship.angle += 0.08;

    if (state.keys.thrust) {
      state.ship.vx += Math.cos(state.ship.angle) * 0.16;
      state.ship.vy += Math.sin(state.ship.angle) * 0.16;
    }
  }

  function shootLaser() {
    if (!state.ship || state.gameOver) return;
    if (state.ship.shootCooldown > 0) return;

    const speed = 8;
    state.lasers.push({
      x: state.ship.x + Math.cos(state.ship.angle) * (state.ship.radius + 3),
      y: state.ship.y + Math.sin(state.ship.angle) * (state.ship.radius + 3),
      vx: Math.cos(state.ship.angle) * speed + state.ship.vx,
      vy: Math.sin(state.ship.angle) * speed + state.ship.vy,
      life: 75,
      radius: 2
    });

    state.ship.shootCooldown = 12;
  }

  function updateShip() {
    const ship = state.ship;
    if (!ship) return;

    ship.vx *= 0.992;
    ship.vy *= 0.992;
    ship.x += ship.vx;
    ship.y += ship.vy;
    wrapEntity(ship, ship.radius);

    if (ship.invulnerable > 0) ship.invulnerable -= 1;
    if (ship.shootCooldown > 0) ship.shootCooldown -= 1;
  }

  function updateLasers() {
    for (let i = state.lasers.length - 1; i >= 0; i -= 1) {
      const laser = state.lasers[i];
      laser.x += laser.vx;
      laser.y += laser.vy;
      wrapEntity(laser, 0);
      laser.life -= 1;
      if (laser.life <= 0) state.lasers.splice(i, 1);
    }
  }

  function updateAsteroids() {
    for (const asteroid of state.asteroids) {
      asteroid.x += asteroid.vx;
      asteroid.y += asteroid.vy;
      asteroid.rotation += asteroid.spin;
      wrapEntity(asteroid, asteroid.radius);
    }
  }

  // Prüft Distanz-basierte Kollisionen zwischen kreisförmigen Objekten.
  function isColliding(a, b) {
    const dx = a.x - b.x;
    const dy = a.y - b.y;
    const r = a.radius + b.radius;
    return dx * dx + dy * dy <= r * r;
  }

  function splitAsteroid(index) {
    const asteroid = state.asteroids[index];
    state.score += asteroidSizes[asteroid.sizeIndex].points;

    if (asteroid.sizeIndex < asteroidSizes.length - 1) {
      const children = 2;
      for (let i = 0; i < children; i += 1) {
        const child = createAsteroid(
          asteroid.sizeIndex + 1,
          asteroid.x + (Math.random() - 0.5) * 10,
          asteroid.y + (Math.random() - 0.5) * 10
        );

        const burst = Math.random() * TWO_PI;
        child.vx += Math.cos(burst) * 1.2;
        child.vy += Math.sin(burst) * 1.2;
        state.asteroids.push(child);
      }
    }

    state.asteroids.splice(index, 1);
  }

  function handleCollisions() {
    for (let l = state.lasers.length - 1; l >= 0; l -= 1) {
      const laser = state.lasers[l];
      let hit = false;

      for (let a = state.asteroids.length - 1; a >= 0; a -= 1) {
        if (isColliding(laser, state.asteroids[a])) {
          splitAsteroid(a);
          hit = true;
          break;
        }
      }

      if (hit) state.lasers.splice(l, 1);
    }

    if (!state.ship || state.ship.invulnerable > 0 || state.gameOver) return;

    for (const asteroid of state.asteroids) {
      if (isColliding(state.ship, asteroid)) {
        state.lives -= 1;
        state.ship.invulnerable = 140;
        state.ship.x = state.width / 2;
        state.ship.y = state.height / 2;
        state.ship.vx = 0;
        state.ship.vy = 0;

        if (state.lives <= 0) {
          state.gameOver = true;
        }
        break;
      }
    }
  }

  function updateGame() {
    handleInput();
    updateShip();
    updateLasers();
    updateAsteroids();
    handleCollisions();

    if (!state.gameOver && state.asteroids.length === 0) {
      state.wave += 1;
      spawnWave();
    }
  }

  function drawStars() {
    for (const star of state.stars) {
      star.alpha += (Math.random() - 0.5) * star.twinkle;
      star.alpha = Math.max(0.2, Math.min(1, star.alpha));
      ctx.globalAlpha = star.alpha;
      ctx.fillStyle = "#f8fafc";
      ctx.beginPath();
      ctx.arc(star.x, star.y, star.r, 0, TWO_PI);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawShip() {
    const ship = state.ship;
    if (!ship) return;

    // Blinkeffekt während Unverwundbarkeit.
    if (ship.invulnerable > 0 && Math.floor(ship.invulnerable / 8) % 2 === 0) return;

    ctx.save();
    ctx.translate(ship.x, ship.y);
    ctx.rotate(ship.angle + Math.PI / 2);

    ctx.strokeStyle = "#e2e8f0";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, -ship.radius);
    ctx.lineTo(ship.radius * 0.72, ship.radius);
    ctx.lineTo(0, ship.radius * 0.45);
    ctx.lineTo(-ship.radius * 0.72, ship.radius);
    ctx.closePath();
    ctx.stroke();

    if (state.keys.thrust && !state.gameOver) {
      ctx.strokeStyle = "#f97316";
      ctx.beginPath();
      ctx.moveTo(-5, ship.radius * 0.95);
      ctx.lineTo(0, ship.radius + Math.random() * 16 + 7);
      ctx.lineTo(5, ship.radius * 0.95);
      ctx.stroke();
    }

    ctx.restore();
  }

  function drawLasers() {
    ctx.fillStyle = "#fef08a";
    for (const laser of state.lasers) {
      ctx.beginPath();
      ctx.arc(laser.x, laser.y, laser.radius, 0, TWO_PI);
      ctx.fill();
    }
  }

  function drawAsteroids() {
    ctx.strokeStyle = "#94a3b8";
    ctx.lineWidth = 2;

    for (const asteroid of state.asteroids) {
      ctx.save();
      ctx.translate(asteroid.x, asteroid.y);
      ctx.rotate(asteroid.rotation);
      ctx.beginPath();

      asteroid.points.forEach((point, i) => {
        const px = Math.cos(point.angle) * point.dist;
        const py = Math.sin(point.angle) * point.dist;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });

      ctx.closePath();
      ctx.stroke();
      ctx.restore();
    }
  }

  function drawHUD() {
    ctx.fillStyle = "#e2e8f0";
    ctx.font = "600 24px Segoe UI, sans-serif";
    ctx.fillText(`Score: ${state.score}`, 20, 36);
    ctx.fillText(`Lives: ${state.lives}`, 20, 68);

    ctx.font = "500 18px Segoe UI, sans-serif";
    ctx.fillStyle = "#cbd5e1";
    ctx.fillText("Steuerung: ←/→ drehen, ↑ Schub, Space schießen, R Neustart", 20, state.height - 20);

    if (state.gameOver) {
      ctx.fillStyle = "rgba(2, 6, 23, 0.75)";
      ctx.fillRect(0, 0, state.width, state.height);

      ctx.fillStyle = "#f8fafc";
      ctx.textAlign = "center";
      ctx.font = "700 64px Segoe UI, sans-serif";
      ctx.fillText("GAME OVER", state.width / 2, state.height / 2 - 10);
      ctx.font = "500 24px Segoe UI, sans-serif";
      ctx.fillText("Drücke R zum Neustart", state.width / 2, state.height / 2 + 38);
      ctx.textAlign = "left";
    }
  }

  function render() {
    ctx.clearRect(0, 0, state.width, state.height);
    drawStars();
    drawAsteroids();
    drawLasers();
    drawShip();
    drawHUD();
  }

  function gameLoop() {
    if (!state.gameOver) updateGame();
    render();
    requestAnimationFrame(gameLoop);
  }

  function resizeCanvas() {
    state.width = window.innerWidth;
    state.height = window.innerHeight;
    canvas.width = state.width;
    canvas.height = state.height;
    createStars();

    if (state.ship) {
      state.ship.x = Math.min(Math.max(state.ship.x, 0), state.width);
      state.ship.y = Math.min(Math.max(state.ship.y, 0), state.height);
    }
  }

  window.addEventListener("resize", resizeCanvas);

  window.addEventListener("keydown", (event) => {
    const key = event.key;

    if (key === KEY.left) state.keys.left = true;
    if (key === KEY.right) state.keys.right = true;
    if (key === KEY.thrust) state.keys.thrust = true;

    if (key === KEY.fire) {
      event.preventDefault();
      shootLaser();
    }

    if (key.toLowerCase() === KEY.restart) {
      resetGame();
    }
  });

  window.addEventListener("keyup", (event) => {
    if (event.key === KEY.left) state.keys.left = false;
    if (event.key === KEY.right) state.keys.right = false;
    if (event.key === KEY.thrust) state.keys.thrust = false;
  });

  resizeCanvas();
  resetGame();
  gameLoop();
})();
