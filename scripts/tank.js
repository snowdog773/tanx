class Tank {
  constructor(x, y, width = 40, height = 30, color = "#008000") {
    this.x = x; // Tank's x-coordinate
    this.y = y; // Tank's y-coordinate
    this.width = width; // Tank body width
    this.height = height; // Tank body height
    this.color = color; // Tank color
    this.health = 100; // Tank health
    this.angle = 0; // Tank's movement angle
    this.speed = 0; // Tank's movement speed
    this.maxSpeed = 5; // Maximum tank speed
    this.acceleration = 0.1; // Tank acceleration
    this.deceleration = 0.2; // Tank deceleration
    this.turretAngle = 0; // Turret rotation angle
    this.maxTurretRotationSpeed = 0.05; // Max turret rotation speed
  }

  updateMovement(keys, canvas) {
    // Accelerate forward or backward
    if (keys.up && this.speed < this.maxSpeed) {
      this.speed += this.acceleration;
    } else if (keys.down && this.speed > -this.maxSpeed) {
      this.speed -= this.acceleration;
    } else {
      // Apply inertia (deceleration when no input)
      if (this.speed > 0) {
        this.speed -= this.deceleration;
        if (this.speed < 0) this.speed = 0;
      } else if (this.speed < 0) {
        this.speed += this.deceleration;
        if (this.speed > 0) this.speed = 0;
      }
    }

    // Update the position based on speed and direction
    this.x += Math.cos(this.angle) * this.speed;
    this.y += Math.sin(this.angle) * this.speed;

    // Tank rotation (left/right)
    if (keys.left) this.angle -= 0.05;
    if (keys.right) this.angle += 0.05;

    // Boundary collision check
    const halfWidth = this.width / 2;
    const halfHeight = this.height / 2;
    if (this.x - halfWidth < 0) this.x = halfWidth;
    if (this.x + halfWidth > canvas.width) this.x = canvas.width - halfWidth;
    if (this.y - halfHeight < 0) this.y = halfHeight;
    if (this.y + halfHeight > canvas.height)
      this.y = canvas.height - halfHeight;
  }

  updateTurret(mouseX, mouseY) {
    const dx = mouseX - this.x;
    const dy = mouseY - this.y;
    const targetTurretAngle = Math.atan2(dy, dx);

    // Calculate the angular difference
    let angleDifference = targetTurretAngle - this.turretAngle;

    // Normalize the angle difference to the range [-π, π]
    angleDifference = Math.atan2(
      Math.sin(angleDifference),
      Math.cos(angleDifference)
    );

    // Limit the turret rotation speed
    if (Math.abs(angleDifference) > this.maxTurretRotationSpeed) {
      this.turretAngle +=
        Math.sign(angleDifference) * this.maxTurretRotationSpeed;
    } else {
      this.turretAngle = targetTurretAngle;
    }
  }

  draw(ctx) {
    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.rotate(this.angle);

    // Draw tank body
    ctx.fillStyle = this.color;
    ctx.fillRect(-this.width / 2, -this.height / 2, this.width, this.height);

    // Draw tank tracks
    ctx.fillStyle = "#000000"; // Black for tracks
    const trackWidth = 4;
    ctx.fillRect(
      -this.width / 2 - 6,
      -this.height / 2,
      trackWidth,
      this.height
    ); // Left track
    ctx.fillRect(this.width / 2 + 2, -this.height / 2, trackWidth, this.height); // Right track

    // Draw white stripe at the front
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(-this.width / 2, -this.height / 4, this.width, 6);

    // Draw circular turret base
    ctx.beginPath();
    ctx.arc(0, 0, 15, 0, Math.PI * 2);
    ctx.fillStyle = "#006400"; // Dark green for the turret base
    ctx.fill();
    ctx.strokeStyle = "#004d00"; // Darker border
    ctx.lineWidth = 3;
    ctx.stroke();

    // Draw turret barrel
    const turretLength = (50 * 2) / 3; // Shorter barrel
    ctx.beginPath();
    ctx.moveTo(0, 0); // Center of tank
    ctx.lineTo(
      Math.cos(this.turretAngle - this.angle) * turretLength,
      Math.sin(this.turretAngle - this.angle) * turretLength
    );
    ctx.strokeStyle = this.color;
    ctx.lineWidth = 6;
    ctx.stroke();

    ctx.restore();
  }
}

export default Tank;
