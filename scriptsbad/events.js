import { addShot } from "./shots.js";
import { registerCannonShot, registerMachineGunShot } from "./reloading.js";

export const keys = {
  up: false,
  down: false,
  left: false,
  right: false,
};

export let mouseX = 0;
export let mouseY = 0;

export function initializeEvents(canvas) {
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

  canvas.addEventListener("mousemove", (e) => {
    const rect = canvas.getBoundingClientRect();
    mouseX = ((e.clientX - rect.left) / rect.width) * canvas.width;
    mouseY = ((e.clientY - rect.top) / rect.height) * canvas.height;
  });

  document.addEventListener("mousedown", (e) => {
    if (e.button === 0) {
      // Fire cannon
      if (registerCannonShot()) {
        addShot({
          x: tank.x,
          y: tank.y,
          angle: tank.turretAngle,
          speed: 10,
          width: 12,
          height: 5,
          color: "#ff0000",
        });
      }
    } else if (e.button === 2) {
      // Fire machine gun
      if (registerMachineGunShot()) {
        addShot({
          x: tank.x,
          y: tank.y,
          angle: tank.turretAngle,
          speed: 20,
          width: 2,
          height: 2,
          color: "#ffffff",
        });
      }
    }
  });
}
