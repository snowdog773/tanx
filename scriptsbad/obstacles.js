let obstacles = []; // Store obstacles in this module

export function initializeObstacles(levelObstacles) {
  obstacles = levelObstacles;
}

export function drawObstacles(ctx) {
  ctx.fillStyle = "#654321"; // Brown color for obstacles
  for (const obstacle of obstacles) {
    ctx.fillRect(obstacle.x, obstacle.y, obstacle.width, obstacle.height);
  }
}

export function resolveTankCollision(tank, prevX, prevY) {
  for (const obstacle of obstacles) {
    if (
      tank.x + tank.width / 2 > obstacle.x &&
      tank.x - tank.width / 2 < obstacle.x + obstacle.width &&
      tank.y + tank.height / 2 > obstacle.y &&
      tank.y - tank.height / 2 < obstacle.y + obstacle.height
    ) {
      // Collision detected; reset tank position
      tank.x = prevX;
      tank.y = prevY;
      break;
    }
  }
}

export function resolveShotCollision(shots) {
  for (let i = shots.length - 1; i >= 0; i--) {
    const shot = shots[i];
    for (const obstacle of obstacles) {
      if (
        shot.x > obstacle.x &&
        shot.x < obstacle.x + obstacle.width &&
        shot.y > obstacle.y &&
        shot.y < obstacle.y + obstacle.height
      ) {
        shots.splice(i, 1); // Remove the shot
        break;
      }
    }
  }
}
