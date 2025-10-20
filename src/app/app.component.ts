import { Component, HostListener, OnDestroy, OnInit } from '@angular/core';

interface Bullet {
  x: number;
  y: number;
  radius: number;
  vx: number;
  vy: number;
  speed?: number;
}

interface Enemy {
  x: number;
  y: number;
  radius: number;
  vy: number;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  alpha: number;
  color?: string;
}

@Component({
  selector: 'app-root',
  templateUrl: './app.component.html',
  styleUrls: ['./app.component.css']
})
export class AppComponent implements OnInit, OnDestroy {

  showStart = true;
  isGameOver = false;
  score = 0;
  highScore = 0;

  private canvas!: HTMLCanvasElement | null;
  private ctx: CanvasRenderingContext2D | null = null;
  private animationId: number | null = null;

  private bullets: Bullet[] = [];
  private enemies: Enemy[] = [];
  private enemyBullets: Bullet[] = [];
  private particles: Particle[] = [];

  private playerX = 0;
  private playerY = 0;
  private playerRadius = 30;
  private playerSpeed = 8;
  private moveLeft = false;
  private moveRight = false;

  private enemyIntervalId: any = null;
  private enemyBulletIntervalId: any = null;
  private autoFireIntervalId: any = null;

  private playerImage = new Image();
  private enemyImage = new Image();

  // caps to avoid runaway arrays
  private readonly MAX_PARTICLES = 1000;
  private readonly MAX_ENEMIES = 200;

  ngOnInit(): void {
    this.playerImage.src = 'assets/spaceship.png';
    this.enemyImage.src = 'assets/enimes.png';
    this.highScore = JSON.parse(localStorage.getItem('HighScore') || '0') || 0;
  }

  startGame(): void {
    this.showStart = false;
    this.isGameOver = false;
    this.score = 0;
    this.setupCanvas();
    this.spawnEnemies();
    this.startAutoFire();
    this.animate();
  }

  playAgain(): void {
    this.isGameOver = false;
    this.score = 0;
    this.highScore = JSON.parse(localStorage.getItem('HighScore') || '0') || 0;
    this.startGame();
  }

  setupCanvas(): void {
    this.canvas = document.getElementById('canvas') as HTMLCanvasElement | null;
    if (!this.canvas) return;
    this.ctx = this.canvas.getContext('2d');
    if (!this.ctx) return;

    this.resizeCanvas();

    // Position player near bottom center
    this.playerX = this.canvas.width / 2;
    this.playerY = this.canvas.height * 0.9 - this.playerRadius;

    this.bullets.length = 0;
    this.enemies.length = 0;
    this.enemyBullets.length = 0;
    this.particles.length = 0;
  }

  @HostListener('window:keydown', ['$event'])
  handleKeyDown(event: KeyboardEvent) {
    if (event.key === 'ArrowLeft' || event.key === 'a') this.moveLeft = true;
    if (event.key === 'ArrowRight' || event.key === 'd') this.moveRight = true;
  }

  @HostListener('window:keyup', ['$event'])
  handleKeyUp(event: KeyboardEvent) {
    if (event.key === 'ArrowLeft' || event.key === 'a') this.moveLeft = false;
    if (event.key === 'ArrowRight' || event.key === 'd') this.moveRight = false;
  }

  @HostListener('window:touchmove', ['$event'])
  handleTouchMove(event: TouchEvent) {
    if (this.isGameOver || this.showStart) return;
    if (!this.canvas) return;
    const touch = event.touches[0];
    const rect = this.canvas.getBoundingClientRect();
    const touchX = touch.clientX - rect.left;

    this.playerX = Math.min(Math.max(touchX, this.playerRadius), this.canvas.width - this.playerRadius);
  }

  @HostListener('window:resize')
  resizeCanvas() {
    if (!this.canvas) return;
    this.canvas.width = window.innerWidth;
    this.canvas.height = window.innerHeight;
  }

  getRandomInt(min: number, max: number): number {
    return Math.floor(Math.random() * (max - min) + min);
  }

  spawnEnemies(): void {
    if (this.enemyIntervalId) clearInterval(this.enemyIntervalId);
    if (this.enemyBulletIntervalId) clearInterval(this.enemyBulletIntervalId);

    this.enemyIntervalId = setInterval(() => {
      if (this.isGameOver || !this.canvas) return;
      if (this.enemies.length > this.MAX_ENEMIES) return;
      const x = this.getRandomInt(50, this.canvas.width - 50);
      const y = -50;
      const radius = this.getRandomInt(25, 40);
      const vy = 2 + Math.min(this.score / 100, 4);
      this.enemies.push({ x, y, radius, vy });
    }, 1200);

    // spawn enemy bullets less frequently and in batches to reduce allocations
    this.enemyBulletIntervalId = setInterval(() => {
      if (this.isGameOver) return;
      for (let i = 0; i < this.enemies.length; i++) {
        const enemy = this.enemies[i];
        this.enemyBullets.push({
          x: enemy.x,
          y: enemy.y + enemy.radius,
          radius: 6,
          vx: 0,
          vy: 4 + Math.min(this.score / 50, 3),
          speed: 0
        });
      }
    }, 900);
  }

  drawPlayer(): void {
    if (!this.ctx) return;
    const size = this.playerRadius * 2;
    // draw only if image loaded
    if (this.playerImage.complete) {
      this.ctx.drawImage(this.playerImage, this.playerX - this.playerRadius, this.playerY - this.playerRadius, size, size);
    } else {
      this.ctx.beginPath();
      this.ctx.fillStyle = 'cyan';
      this.ctx.arc(this.playerX, this.playerY, this.playerRadius, 0, Math.PI * 2);
      this.ctx.fill();
    }
  }

  private startAutoFire() {
    if (this.autoFireIntervalId) clearInterval(this.autoFireIntervalId);
    this.autoFireIntervalId = setInterval(() => {
      if (this.isGameOver) return;
      this.bullets.push({ x: this.playerX, y: this.playerY - this.playerRadius, radius: 6, vx: 0, vy: -1, speed: 10 + Math.min(this.score / 50, 5) });
    }, 300);
  }

  private endGame() {
    this.createExplosion(this.playerX, this.playerY, 'red');
    if (this.animationId) cancelAnimationFrame(this.animationId);
    this.animationId = null;
    this.isGameOver = true;
    if (this.enemyIntervalId) clearInterval(this.enemyIntervalId);
    if (this.enemyBulletIntervalId) clearInterval(this.enemyBulletIntervalId);
    if (this.autoFireIntervalId) clearInterval(this.autoFireIntervalId);
  }

  private createExplosion(x: number, y: number, color: string = 'orange') {
    const particleCount = 20;
    for (let i = 0; i < particleCount; i++) {
      if (this.particles.length > this.MAX_PARTICLES) break;
      const angle = Math.random() * 2 * Math.PI;
      const speed = Math.random() * 5 + 2;
      const vx = Math.cos(angle) * speed;
      const vy = Math.sin(angle) * speed;
      const radius = Math.random() * 4 + 2;
      this.particles.push({ x, y, vx, vy, radius, alpha: 1, color });
    }
  }

  // use arrow to preserve `this`
  animate = (): void => {
    if (!this.ctx || !this.canvas) return;

    this.animationId = requestAnimationFrame(this.animate);

    const cw = this.canvas.width;
    const ch = this.canvas.height;

    // clear with slight trail
    this.ctx.fillStyle = 'rgba(0,0,0,0.3)';
    this.ctx.fillRect(0, 0, cw, ch);

    // Player movement
    if (this.moveLeft) this.playerX -= this.playerSpeed;
    if (this.moveRight) this.playerX += this.playerSpeed;
    this.playerX = Math.min(Math.max(this.playerX, this.playerRadius), cw - this.playerRadius);

    this.drawPlayer();

    // Player bullets (iterate backwards for safe removal)
    for (let i = this.bullets.length - 1; i >= 0; i--) {
      const b = this.bullets[i];
      this.ctx.beginPath();
      this.ctx.fillStyle = 'cyan';
      this.ctx.arc(b.x, b.y, b.radius, 0, Math.PI * 2);
      this.ctx.fill();
      b.x += (b.vx || 0) * (b.speed || 1);
      b.y += (b.vy || 0) * (b.speed || 1);
      if (b.y < -10 || b.x < -10 || b.x > cw + 10 || b.y > ch + 10) {
        this.bullets.splice(i, 1);
      }
    }

    // Enemy bullets
    for (let i = this.enemyBullets.length - 1; i >= 0; i--) {
      const b = this.enemyBullets[i];
      this.ctx.beginPath();
      this.ctx.fillStyle = 'red';
      this.ctx.arc(b.x, b.y, b.radius, 0, Math.PI * 2);
      this.ctx.fill();
      b.y += b.vy;

      const distToPlayer = Math.hypot(b.x - this.playerX, b.y - this.playerY);
      if (distToPlayer - b.radius - this.playerRadius < 1) {
        this.createExplosion(b.x, b.y, 'orange');
        this.createExplosion(this.playerX, this.playerY, 'red');
        this.endGame();
        return; // stop processing after game end
      }

      if (b.y > ch + 10) {
        this.createExplosion(b.x, b.y, 'orange');
        this.enemyBullets.splice(i, 1);
      }
    }

    // Player bullets vs enemy bullets (iterate backwards)
    for (let pb = this.bullets.length - 1; pb >= 0; pb--) {
      const playerBullet = this.bullets[pb];
      for (let eb = this.enemyBullets.length - 1; eb >= 0; eb--) {
        const enemyBullet = this.enemyBullets[eb];
        const d = Math.hypot(playerBullet.x - enemyBullet.x, playerBullet.y - enemyBullet.y);
        if (d - playerBullet.radius - enemyBullet.radius < 1) {
          this.createExplosion(enemyBullet.x, enemyBullet.y, 'orange');
          this.bullets.splice(pb, 1);
          this.enemyBullets.splice(eb, 1);
          break;
        }
      }
    }

    // Enemies (iterate backwards)
    for (let ei = this.enemies.length - 1; ei >= 0; ei--) {
      const enemy = this.enemies[ei];
      const size = enemy.radius * 2;
      if (this.enemyImage.complete) {
        this.ctx.drawImage(this.enemyImage, enemy.x - enemy.radius, enemy.y - enemy.radius, size, size);
      } else {
        this.ctx.beginPath();
        this.ctx.fillStyle = 'lightgreen';
        this.ctx.arc(enemy.x, enemy.y, enemy.radius, 0, Math.PI * 2);
        this.ctx.fill();
      }

      enemy.y += enemy.vy;

      const distPlayer = Math.hypot(enemy.x - this.playerX, enemy.y - this.playerY);
      if (distPlayer - enemy.radius - this.playerRadius < 1) {
        this.createExplosion(this.playerX, this.playerY, 'red');
        this.endGame();
        return;
      }

      // Check bullets collision (iterate backwards)
      for (let bi = this.bullets.length - 1; bi >= 0; bi--) {
        const bullet = this.bullets[bi];
        const d = Math.hypot(bullet.x - enemy.x, bullet.y - enemy.y);
        if (d - enemy.radius < 1) {
          this.score += 5;
          this.createExplosion(enemy.x, enemy.y, 'orange');
          this.enemies.splice(ei, 1);
          this.bullets.splice(bi, 1);
          if (this.score > this.highScore) {
            this.highScore = this.score;
            localStorage.setItem('HighScore', JSON.stringify(this.highScore));
          }
          break;
        }
      }
    }

    // Particles (iterate backwards)
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      this.ctx.beginPath();
      this.ctx.fillStyle = `rgba(255, ${Math.floor(Math.random() * 255)}, 0, ${p.alpha})`;
      this.ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
      this.ctx.fill();
      p.x += p.vx;
      p.y += p.vy;
      p.alpha -= 0.02;
      if (p.alpha <= 0) this.particles.splice(i, 1);
    }
  }

  ngOnDestroy(): void {
    if (this.animationId) cancelAnimationFrame(this.animationId);
    if (this.enemyIntervalId) clearInterval(this.enemyIntervalId);
    if (this.enemyBulletIntervalId) clearInterval(this.enemyBulletIntervalId);
    if (this.autoFireIntervalId) clearInterval(this.autoFireIntervalId);
  }
}
