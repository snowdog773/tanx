let shots = [];

export function initializeShots() {
  shots = [];
}

export function updateShots(canvasWidth, canvasHeight) {
  for (let i = shots.length - 1; i >= 0; i--) {
    const shot = shots[i];
    shot.x += Math.cos(shot.angle) * shot.speed;
    shot.y += Math.sin(shot.angle) * shot.speed;

    // Remove shots that are off-screen
    if (
      shot.x < 0 ||
      shot.x > canvasWidth ||
      shot.y < 0 ||
      shot.y > canvasHeight
    ) {
      shots.splice(i, 1);
    }
  }
}

export function drawShots(ctx) {
  for (const shot of shots) {
    ctx.fillStyle = shot.color;
    ctx.fillRect(shot.x, shot.y, shot.width, shot.height);
  }
}

export function addShot(shot) {
  shots.push(shot);
}

export function getShots() {
  return shots;
}
