import { Component, HostListener, OnInit } from '@angular/core';

@Component({
  selector: 'app-root',
  templateUrl: './app.component.html',
  styleUrls: ['./app.component.css']
})
export class AppComponent implements OnInit {

  showStart: boolean = true;
  isGameOver: boolean = false;
  score: number = 0;
  highScore: number = 0;

  private canvas!: HTMLCanvasElement;
  private ctx!: CanvasRenderingContext2D;
  private animationId: any;

  private bullets: any[] = [];
  private enemies: any[] = [];
  private particles: any[] = [];

  private playerColor = `hsla(19, 100%, 50%, 1)`;
  private playerRadius = 20;
  private playerX = 0;
  private playerY = 0;
private enemyIntervalId: any;
  ngOnInit(): void {
    this.highScore = JSON.parse(localStorage.getItem('HighScore') || '0');
  }

  startGame(): void {
    this.showStart = false;
    this.isGameOver = false;
    this.score = 0;
    this.setupCanvas();
    this.spawnEnemies();
    this.animate();
  }

  playAgain(): void {
    this.isGameOver = false;
    this.score = 0;
    this.highScore = JSON.parse(localStorage.getItem('HighScore') || '0');
    this.startGame();
  }

  setupCanvas(): void {
    this.canvas = document.getElementById('canvas') as HTMLCanvasElement;
    this.ctx = this.canvas.getContext('2d')!;
    this.canvas.width = window.innerWidth;
    this.canvas.height = window.innerHeight;

    this.playerX = this.canvas.width / 2;
    this.playerY = this.canvas.height / 2;

    this.bullets = [];
    this.enemies = [];
    this.particles = [];
  }

  @HostListener('window:click', ['$event'])
  onCanvasClick(e: MouseEvent): void {
    if (!this.showStart && !this.isGameOver) {
      const bulletX = this.canvas.width / 2;
      const bulletY = this.canvas.height / 2;

      const dx = e.clientX - bulletX;
      const dy = e.clientY - bulletY;
      const distance = Math.hypot(dx, dy);

      const vx = dx / distance;
      const vy = dy / distance;

      // 🔫 Bullet speed scales with score
      const bulletSpeed = 10 + Math.min(this.score / 50, 5);

      this.bullets.push({ x: bulletX, y: bulletY, radius: 6, vx, vy, speed: bulletSpeed });
    }
  }

  getRandomInt(min: number, max: number): number {
    return Math.floor(Math.random() * (max - min) + min);
  }

  // 🌀 Enemy spawn logic with increasing speed
spawnEnemies(): void {
  // Clear any previous interval
  if (this.enemyIntervalId) clearInterval(this.enemyIntervalId);

  this.enemyIntervalId = setInterval(() => {
    if (this.isGameOver) return;

    const color = `rgb(${Math.floor(Math.random() * 255)},${Math.floor(Math.random() * 255)},${Math.floor(Math.random() * 255)})`;
    const edge = Math.floor(Math.random() * 4);
    let x = 0, y = 0;

    switch (edge) {
      case 0: x = this.getRandomInt(0, this.canvas.width); y = -50; break;
      case 1: x = this.canvas.width + 50; y = this.getRandomInt(0, this.canvas.height); break;
      case 2: x = this.getRandomInt(0, this.canvas.width); y = this.canvas.height + 50; break;
      case 3: x = -50; y = this.getRandomInt(0, this.canvas.height); break;
    }

    const targetX = this.canvas.width / 2;
    const targetY = this.canvas.height / 2;
    const dx = targetX - x;
    const dy = targetY - y;
    const distance = Math.sqrt(dx * dx + dy * dy);

    // Reset speed based on **current score at spawn time** (starts at 0 each game)
    const baseSpeed = 2;
    const speedIncrease = Math.min(this.score / 100, 4);
    const finalSpeed = baseSpeed + speedIncrease;

    const vx = (dx / distance) * finalSpeed;
    const vy = (dy / distance) * finalSpeed;

    const radiusChoices = [25, 30, 35, 40, 45, 50];
    const radius = radiusChoices[Math.floor(Math.random() * radiusChoices.length)];

    this.enemies.push({ x, y, radius, color, vx, vy });
  }, 2000);
}


  drawPlayer(): void {
    this.ctx.beginPath();
    this.ctx.strokeStyle = this.playerColor;
    this.ctx.fillStyle = this.playerColor;
    this.ctx.arc(this.playerX, this.playerY, this.playerRadius, 0, 2 * Math.PI);
    this.ctx.fill();
    this.ctx.stroke();
  }

  // 🎇 Explosion Effect when bubble pops
  createExplosion(x: number, y: number, color: string): void {
    for (let i = 0; i < 15; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = Math.random() * 4 + 1;
      this.particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        radius: Math.random() * 4 + 2,
        color,
        alpha: 1
      });
    }
  }

  animate(): void {
    this.animationId = requestAnimationFrame(() => this.animate());
    this.ctx.fillStyle = 'rgba(0,0,0,0.3)';
    this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);

    this.drawPlayer();

    // 💥 Draw particles
    this.particles.forEach((p, index) => {
      const colorValues = p.color.match(/\d+/g);
      if (!colorValues) return;

      this.ctx.beginPath();
      this.ctx.fillStyle = `rgba(${colorValues.join(',')},${p.alpha})`;
      this.ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
      this.ctx.fill();

      p.x += p.vx;
      p.y += p.vy;
      p.alpha -= 0.02;

      if (p.alpha <= 0) this.particles.splice(index, 1);
    });

    // Bullets
    this.bullets.forEach((b, i) => {
      this.ctx.beginPath();
      this.ctx.fillStyle = this.playerColor;
      this.ctx.arc(b.x, b.y, b.radius, 0, Math.PI * 2);
      this.ctx.fill();
      b.x += b.vx * b.speed;
      b.y += b.vy * b.speed;

      if (b.x < 0 || b.y < 0 || b.x > this.canvas.width || b.y > this.canvas.height) {
        this.bullets.splice(i, 1);
      }
    });

    // Enemies
    this.enemies.forEach((enemy: any, eIndex: number) => {
      this.ctx.beginPath();
      this.ctx.fillStyle = enemy.color;
      this.ctx.arc(enemy.x, enemy.y, enemy.radius, 0, Math.PI * 2);
      this.ctx.fill();

      enemy.x += enemy.vx;
      enemy.y += enemy.vy;

      const dist = Math.hypot(enemy.x - this.playerX, enemy.y - this.playerY);
      if (dist - enemy.radius - this.playerRadius < 1) {
        cancelAnimationFrame(this.animationId);
        this.isGameOver = true;
        if (this.enemyIntervalId) clearInterval(this.enemyIntervalId); // <-- CLEAR INTERVAL
        return;
      }

      // Bullet collision
      this.bullets.forEach((bullet, bIndex) => {
        const dist = Math.hypot(bullet.x - enemy.x, bullet.y - enemy.y);
        if (dist - enemy.radius < 1) {
          this.score += 5;
          enemy.radius -= 16;
          this.bullets.splice(bIndex, 1);

          // 💫 Explosion effect when enemy is hit
          this.createExplosion(enemy.x, enemy.y, enemy.color);

          if (enemy.radius < 20) {
            this.enemies.splice(eIndex, 1);
          }

          if (this.score > this.highScore) {
            this.highScore = this.score;
            localStorage.setItem('HighScore', JSON.stringify(this.highScore));
          }
        }
      });
    });
  }
}
