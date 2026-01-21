import Tank from "./tank.js"; // Import the Tank class
import levels from "./levels.js"; // Import the level data

// Setup the canvas and context
const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

// Default canvas dimensions
const defaultWidth = 1000;
const defaultHeight = 600;
canvas.width = defaultWidth;
canvas.height = defaultHeight;

// Initialize the tank
const tank = new Tank(defaultWidth / 2, defaultHeight / 2);

// Load the current level (first level in this case)
const currentLevel = levels[0];
const obstacles = currentLevel.obstacles;

// Function to check rectangle collision
function isCollidingRect(r1, r2) {
  return (
    r1.x < r2.x + r2.width &&
    r1.x + r1.width > r2.x &&
    r1.y < r2.y + r2.height &&
    r1.y + r1.height > r2.y
  );
}

// Function to check if the tank is colliding with any obstacles
function checkTankCollision() {
  const tankRect = {
    x: tank.x - tank.width / 2,
    y: tank.y - tank.height / 2,
    width: tank.width,
    height: tank.height,
  };

  for (const obstacle of obstacles) {
    if (isCollidingRect(tankRect, obstacle)) {
      return true;
    }
  }
  return false;
}

// Adjust tank position after movement
function resolveTankCollision(prevX, prevY) {
  if (checkTankCollision()) {
    tank.x = prevX; // Reset to previous position
    tank.y = prevY;
  }
}

// Function to check and handle bullet collisions with obstacles
function handleBulletCollisions() {
  for (let i = shots.length - 1; i >= 0; i--) {
    const shot = shots[i];
    const shotRect = {
      x: shot.x,
      y: shot.y,
      width: shot.width,
      height: shot.height,
    };

    for (const obstacle of obstacles) {
      if (isCollidingRect(shotRect, obstacle)) {
        shots.splice(i, 1); // Remove the bullet if it collides
        break;
      }
    }
  }
}

// Function to draw obstacles
function drawObstacles() {
  ctx.fillStyle = "#654321"; // Brown color for obstacles
  for (const obstacle of obstacles) {
    ctx.fillRect(obstacle.x, obstacle.y, obstacle.width, obstacle.height);
  }
}

// Shots array
const shots = [];

// Key state tracking
const keys = {
  up: false,
  down: false,
  left: false,
  right: false,
};

// Add event listeners for movement
document.addEventListener("keydown", (e) => {
  if (e.key === "ArrowUp") keys.up = true;
  if (e.key === "ArrowDown") keys.down = true;
  if (e.key === "ArrowLeft") keys.left = true;
  if (e.key === "ArrowRight") keys.right = true;
});
document.addEventListener("keyup", (e) => {
  if (e.key === "ArrowUp") keys.up = false;
  if (e.key === "ArrowDown") keys.down = false;
  if (e.key === "ArrowLeft") keys.left = false;
  if (e.key === "ArrowRight") keys.right = false;
});

// Mouse tracking
let mouseX = 0;
let mouseY = 0;
let isMouseOverCanvas = false;

// Update mouse position only if cursor is over the canvas
canvas.addEventListener("mousemove", (e) => {
  const rect = canvas.getBoundingClientRect();

  if (isMouseOverCanvas) {
    mouseX = ((e.clientX - rect.left) / rect.width) * canvas.width;
    mouseY = ((e.clientY - rect.top) / rect.height) * canvas.height;
  }
});

// Track when the mouse enters the canvas
canvas.addEventListener("mouseenter", () => {
  isMouseOverCanvas = true;
});

// Track when the mouse leaves the canvas
canvas.addEventListener("mouseleave", () => {
  isMouseOverCanvas = false;
});

// Track shot timing for single shots
let lastShotTime = 0;

// Machine gun interval
let machineGunInterval = null;

// Disable the default context menu on right-click
document.addEventListener("contextmenu", (e) => {
  e.preventDefault();
});

/// Add mouse click event listener for firing the cannon
document.addEventListener("mousedown", (e) => {
  if (!isMouseOverCanvas) return; // Do nothing if the mouse is outside the canvas
  if (e.button === 0) {
    const currentTime = Date.now();
    if (currentTime - lastCannonShotTime >= 1000) {
      shots.push({
        x: tank.x,
        y: tank.y,
        angle: tank.turretAngle,
        speed: 10,
        width: 12,
        height: 5,
        color: "#ff0000",
      });
      lastCannonShotTime = currentTime; // Update the last shot time
    }
  } else if (e.button === 2) {
    if (!machineGunInterval && !isMachineGunReloading) {
      machineGunInterval = setInterval(() => {
        if (machineGunShotsFired >= maxMachineGunShots) {
          clearInterval(machineGunInterval);
          machineGunInterval = null;

          // Trigger reload
          isMachineGunReloading = true;
          lastMachineGunReloadTime = Date.now();
        } else {
          const randomOffset = (Math.random() - 0.5) * Math.PI * 0.02;
          shots.push({
            x: tank.x,
            y: tank.y,
            angle: tank.turretAngle + randomOffset,
            speed: 20,
            width: 2,
            height: 2,
            color: "#ffffff",
          });
          machineGunShotsFired++;
        }
      }, 50);
    }
  }
});

// Stop firing on mouse button release
document.addEventListener("mouseup", (e) => {
  if (e.button === 2) {
    clearInterval(machineGunInterval);
    machineGunInterval = null;
  }
});

// Update bullets
function updateShots() {
  for (let i = shots.length - 1; i >= 0; i--) {
    const shot = shots[i];
    shot.x += Math.cos(shot.angle) * shot.speed;
    shot.y += Math.sin(shot.angle) * shot.speed;

    if (
      shot.x < 0 ||
      shot.x > canvas.width ||
      shot.y < 0 ||
      shot.y > canvas.height
    ) {
      shots.splice(i, 1);
    }
  }

  handleBulletCollisions(); // Handle collisions with obstacles
}

// Draw bullets
function drawShots() {
  for (let shot of shots) {
    ctx.fillStyle = shot.color;
    ctx.fillRect(shot.x, shot.y, shot.width, shot.height);
  }
}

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

function createInfoBox() {
  const infoBox = document.createElement("div");
  infoBox.id = "infoBox";
  infoBox.style.width = `${canvas.style.width}`;
  infoBox.style.margin = "20px auto";
  infoBox.style.padding = "10px";
  infoBox.style.border = "1px solid #000";
  infoBox.style.backgroundColor = "#f4f4f4";
  infoBox.style.fontFamily = "Arial, sans-serif";
  infoBox.style.fontSize = "14px";
  infoBox.style.textAlign = "left";

  // Add player information
  infoBox.innerHTML = `
      <p><strong>Player:</strong> Player1</p>
      <p><strong>Team:</strong> <span style="color: ${tank.color};">${tank.color}</span></p>
      <p><strong>Health:</strong> <span id="healthDisplay">${tank.health} / 100</span></p>
      <p><strong>Cannon:</strong> <span id="cannonDisplay">-</span></p>
      <p><strong>Machine Gun:</strong> <span id="machineGunDisplay">-</span></p>
    `;

  // Append the info box to the body
  document.body.appendChild(infoBox);
}

let lastCannonShotTime = 0; // Track the last cannon shot time

// Update the info box to include reload animation for the cannon
let machineGunShotsFired = 0; // Track the number of shots fired
let isMachineGunReloading = false; // Track if the machine gun is reloading
let lastMachineGunReloadTime = 0; // Track the last machine gun reload time
const maxMachineGunShots = 100; // Maximum shots before reloading

// Update the info box to include the machine gun reload status
function updateInfoBox() {
  const healthDisplay = document.getElementById("healthDisplay");
  if (healthDisplay) {
    healthDisplay.textContent = `${tank.health} / 100`;
  }

  // Update the cannon reload status
  const cannonDisplay = document.getElementById("cannonDisplay");
  if (cannonDisplay) {
    const currentTime = Date.now();
    const timeSinceLastShot = currentTime - lastCannonShotTime;

    if (timeSinceLastShot >= 1000) {
      cannonDisplay.innerHTML = `<strong>Ready to fire!</strong>`;
    } else {
      // Calculate progress percentage
      const progress = Math.min(timeSinceLastShot / 1000, 1);

      // Render a progress bar
      const progressBarWidth = 100; // Width in pixels
      const progressBarFilledWidth = Math.floor(progress * progressBarWidth);

      cannonDisplay.innerHTML = `
        <span><strong>Reloading</strong></span>
        <div style="display: inline-block; margin-left: 10px; width: ${progressBarWidth}px; height: 10px; background-color: black; position: relative;">
          <div style="width: ${progressBarFilledWidth}px; height: 100%; background-color: red; position: absolute;"></div>
        </div>
      `;
    }
  }

  // Update the machine gun reload status
  const machineGunDisplay = document.getElementById("machineGunDisplay");
  if (machineGunDisplay) {
    const currentTime = Date.now();

    if (isMachineGunReloading) {
      const timeSinceReloadStart = currentTime - lastMachineGunReloadTime;

      if (timeSinceReloadStart >= 1000) {
        isMachineGunReloading = false;
        machineGunShotsFired = 0; // Reset shots fired
      } else {
        // Calculate progress percentage
        const progress = Math.min(timeSinceReloadStart / 1000, 1);

        // Render a progress bar
        const progressBarWidth = 100; // Width in pixels
        const progressBarFilledWidth = Math.floor(progress * progressBarWidth);

        machineGunDisplay.innerHTML = `
          <span><strong>Reloading</strong></span>
          <div style="display: inline-block; margin-left: 10px; width: ${progressBarWidth}px; height: 10px; background-color: black; position: relative;">
            <div style="width: ${progressBarFilledWidth}px; height: 100%; background-color: red; position: absolute;"></div>
          </div>
        `;
      }
    } else {
      const remainingShots = maxMachineGunShots - machineGunShotsFired;
      machineGunDisplay.innerHTML = `Shots remaining: <strong>${remainingShots}</strong>`;
    }
  }
}

// Add the information box once the canvas is set up
createInfoBox();

function gameLoop() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  const prevX = tank.x;
  const prevY = tank.y;

  tank.updateMovement(keys, canvas);
  resolveTankCollision(prevX, prevY); // Check and resolve tank collision

  tank.updateTurret(mouseX, mouseY);

  drawObstacles();
  updateShots();
  drawShots();
  drawHealthBar(tank.health);

  tank.draw(ctx);
  updateInfoBox(); // Update the info box in each frame
  requestAnimationFrame(gameLoop);
}

gameLoop();
