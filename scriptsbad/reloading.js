let lastCannonShotTime = 0;
const cannonReloadTime = 1000; // 1 second

let machineGunShotsFired = 0;
const maxMachineGunShots = 100;
let isMachineGunReloading = false;
let lastMachineGunReloadTime = 0;

// Cannon-related functions
export function getCannonReloadProgress() {
  const currentTime = Date.now();
  return Math.min((currentTime - lastCannonShotTime) / cannonReloadTime, 1);
}

export function isCannonReady() {
  return getCannonReloadProgress() >= 1;
}

export function registerCannonShot() {
  lastCannonShotTime = Date.now();
}

// Machine gun-related functions
export function getMachineGunStatus() {
  if (isMachineGunReloading) {
    const currentTime = Date.now();
    const reloadProgress = Math.min(
      (currentTime - lastMachineGunReloadTime) / 1000,
      1
    );

    if (reloadProgress >= 1) {
      isMachineGunReloading = false;
      machineGunShotsFired = 0;
    }

    return { isReloading: true, reloadProgress };
  }

  return {
    isReloading: false,
    shotsRemaining: maxMachineGunShots - machineGunShotsFired,
  };
}

export function registerMachineGunShot() {
  machineGunShotsFired++;
  if (machineGunShotsFired >= maxMachineGunShots) {
    isMachineGunReloading = true;
    lastMachineGunReloadTime = Date.now();
  }
}
