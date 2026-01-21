import { getCannonReloadProgress, isCannonReady } from "./reloading.js";
import { getMachineGunStatus } from "./reloading.js";

export function updateInfoBox(health) {
  const healthDisplay = document.getElementById("healthDisplay");
  if (healthDisplay) {
    healthDisplay.textContent = `${health} / 100`;
  }

  // Update the cannon reload status
  const cannonDisplay = document.getElementById("cannonDisplay");
  if (cannonDisplay) {
    if (isCannonReady()) {
      cannonDisplay.innerHTML = `<strong>Ready to fire!</strong>`;
    } else {
      const progressBar = renderProgressBar(getCannonReloadProgress());
      cannonDisplay.innerHTML = `<strong>Reloading</strong> ${progressBar}`;
    }
  }

  // Update the machine gun reload status
  const machineGunDisplay = document.getElementById("machineGunDisplay");
  if (machineGunDisplay) {
    const machineGunStatus = getMachineGunStatus();

    if (machineGunStatus.isReloading) {
      const progressBar = renderProgressBar(machineGunStatus.reloadProgress);
      machineGunDisplay.innerHTML = `<strong>Reloading</strong> ${progressBar}`;
    } else {
      machineGunDisplay.innerHTML = `Shots remaining: <strong>${machineGunStatus.shotsRemaining}</strong>`;
    }
  }
}

// Helper function to render a progress bar
function renderProgressBar(progress) {
  const progressBarWidth = 100; // Width in pixels
  const progressBarFilledWidth = Math.floor(progress * progressBarWidth);

  return `
    <div style="display: inline-block; margin-left: 10px; width: ${progressBarWidth}px; height: 10px; background-color: black; position: relative;">
      <div style="width: ${progressBarFilledWidth}px; height: 100%; background-color: red; position: absolute;"></div>
    </div>
  `;
}
