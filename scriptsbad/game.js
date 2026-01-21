import Tank from "../scripts/tank.js";
import levels from "../scripts/levels.js";
import { updateInfoBox } from "./infoBox.js";
import { updateShots, drawShots, initializeShots } from "./shots.js";
import {
  drawObstacles,
  initializeObstacles,
  resolveTankCollision,
} from "./obstacles.js";
import { initializeEvents, keys, mouseX, mouseY } from "./events.js";

// Setup canvas and context
const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

// Default canvas dimensions
const defaultWidth = 1000;
const defaultHeight = 600;
canvas.width = defaultWidth;
canvas.height = defaultHeight;

// Initialize the tank
const tank = new Tank(defaultWidth / 2, defaultHeight / 2);

// Load the first level
const currentLevel = levels[0];

// Initialize obstacles and shots
initializeObstacles(currentLevel.obstacles);
initializeShots();

// Scale the canvas while preserving the 10:6 aspect ratio
function scaleCanvas() {
  const windowWidth = window.innerWidth * 0.7;
  const windowHeight = window.innerHeight * 0.7;

  const scaleFactor = Math.min(
    windowWidth / defaultWidth,
    windowHeight / defaultHeight
  );

  const scaledWidth = defaultWidth * scaleFactor;
  const scaledHeight = defaultHeight * scaleFactor;

  canvas.style.width = `${scaledWidth}px`;
  canvas.style.height = `${scaledHeight}px`;

  canvas.width = defaultWidth;
  canvas.height = defaultHeight;
}

window.addEventListener("resize", scaleCanvas);
scaleCanvas();

// Draw health bar
function drawHealthBar(health) {
  const barWidth = 40;
  const barHeight = 5;
  const barX = tank.x - barWidth / 2;
  const barY = tank.y - tank.height / 2 - 20;

  ctx.fillStyle = "#000000";
  ctx.fillRect(barX, barY, barWidth, barHeight);

  const healthWidth = (health / 100) * barWidth;
  ctx.fillStyle = "#FF0000";
  ctx.fillRect(barX, barY, healthWidth, barHeight);
}

// Main game loop
function gameLoop() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  const prevX = tank.x;
  const prevY = tank.y;

  tank.updateMovement(keys, canvas);
  resolveTankCollision(tank, prevX, prevY);

  tank.updateTurret(mouseX, mouseY);

  drawObstacles(ctx);
  updateShots(canvas.width, canvas.height);
  drawShots(ctx);
  drawHealthBar(tank.health);

  tank.draw(ctx);

  updateInfoBox(tank.health);

  requestAnimationFrame(gameLoop);
}

// Initialize event listeners
initializeEvents(canvas, tank);

gameLoop();
