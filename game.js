// Super Mario: 100 Doors - Core Game Script

// Select DOM elements
const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
const overlay = document.getElementById('screen-overlay');
const overlayTitle = document.getElementById('overlay-title');
const overlaySubtitle = document.getElementById('overlay-subtitle');
const startBtn = document.getElementById('start-btn');

const hudScore = document.getElementById('hud-score');
const hudLives = document.getElementById('hud-lives');
const hudChecked = document.getElementById('hud-checked');
const hudLevel = document.getElementById('hud-level');
const hudTime = document.getElementById('hud-time');
const progressBar = document.getElementById('progress-bar');
const progressText = document.getElementById('progress-text');

// Game Configuration
const CONFIG = {
    width: 800,
    height: 480,
    levelWidth: 12000, // Very long level to fit 100 doors
    gravity: 0.6,
    friction: 0.85,
    playerSpeed: 4.5,
    jumpForce: -12.5,
    groundY: 400,
    doorSpacing: 110,
    doorCount: 100,
    numTraps: 7
};

// Game State Variables
let gameState = 'START'; // START, PLAYING, LEVEL_WIN, GAME_OVER
let score = 0;
let lives = 3;
let currentWorld = 1;
let currentStage = 1;
let gameTime = 300;
let timerInterval = null;

// Gameplay Arrays & Objects
let player = null;
let platforms = [];
let doors = [];
let enemies = [];
let particles = [];
let winningDoorNumber = -1;
let trapDoorNumbers = [];
let doorsCheckedCount = 0;
let keys = {};
let cameraX = 0;
let activeDoor = null; // Door player is currently standing in front of
let showActionPrompt = false;

// Keyboard Input Listeners
window.addEventListener('keydown', (e) => {
    keys[e.key] = true;
    keys[e.code] = true; // Support both key and code
});

window.addEventListener('keyup', (e) => {
    keys[e.key] = false;
    keys[e.code] = false;
});

// Prevent arrow keys and spacebar from scrolling the browser window
window.addEventListener('keydown', (e) => {
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].indexOf(e.code) > -1) {
        e.preventDefault();
    }
}, { passive: false });

// Player Class
class Player {
    constructor(x, y) {
        this.x = x;
        this.y = y;
        this.width = 24;
        this.height = 36;
        this.vx = 0;
        this.vy = 0;
        this.isGrounded = false;
        this.facing = 'right';
        this.isHurt = false;
        this.hurtCooldown = 0;
        this.isWarping = false;
        this.warpProgress = 0;
        this.walkAnimTimer = 0;
        this.walkFrame = 0;
    }

    update() {
        if (this.isWarping) {
            this.vx = 0;
            this.vy = 0;
            this.warpProgress += 0.02;
            if (this.warpProgress >= 1) {
                this.isWarping = false;
            }
            return;
        }

        // Hurt cooldown
        if (this.isHurt) {
            this.hurtCooldown--;
            if (this.hurtCooldown <= 0) {
                this.isHurt = false;
            }
        }

        // Movement Controls
        const moveLeft = keys['ArrowLeft'] || keys['KeyA'];
        const moveRight = keys['ArrowRight'] || keys['KeyD'];
        const jump = keys['Space'] || keys['ArrowUp'] || keys['KeyW'];

        if (moveLeft) {
            this.vx = -CONFIG.playerSpeed;
            this.facing = 'left';
            this.walkAnimTimer += 0.15;
        } else if (moveRight) {
            this.vx = CONFIG.playerSpeed;
            this.facing = 'right';
            this.walkAnimTimer += 0.15;
        } else {
            this.vx *= CONFIG.friction;
            if (Math.abs(this.vx) < 0.1) this.vx = 0;
        }

        // Walking frame calculations
        this.walkFrame = Math.floor(this.walkAnimTimer) % 3;

        // Apply Gravity
        this.vy += CONFIG.gravity;

        // Jump
        if (jump && this.isGrounded) {
            this.vy = CONFIG.jumpForce;
            this.isGrounded = false;
        }

        // Move horizontally and check platform collisions
        this.x += this.vx;
        this.checkPlatformCollisionX();

        // Move vertically and check platform collisions
        this.y += this.vy;
        this.checkPlatformCollisionY();

        // Bound Player to Level Width
        if (this.x < 0) this.x = 0;
        if (this.x > CONFIG.levelWidth - this.width) this.x = CONFIG.levelWidth - this.width;

        // Check if player fell in a pit
        if (this.y > CONFIG.height + 50) {
            this.die();
        }
    }

    checkPlatformCollisionX() {
        for (let plat of platforms) {
            if (this.collidesWith(plat)) {
                if (this.vx > 0) {
                    this.x = plat.x - this.width;
                } else if (this.vx < 0) {
                    this.x = plat.x + plat.width;
                }
                this.vx = 0;
            }
        }
    }

    checkPlatformCollisionY() {
        this.isGrounded = false;
        for (let plat of platforms) {
            if (this.collidesWith(plat)) {
                if (this.vy > 0) { // Landing
                    this.y = plat.y - this.height;
                    this.vy = 0;
                    this.isGrounded = true;
                } else if (this.vy < 0) { // Hitting head
                    this.y = plat.y + plat.height;
                    this.vy = 0;
                }
            }
        }
    }

    collidesWith(rect) {
        return this.x < rect.x + rect.width &&
               this.x + this.width > rect.x &&
               this.y < rect.y + rect.height &&
               this.y + this.height > rect.y;
    }

    hurt(damageSourceX) {
        if (this.isHurt || this.isWarping) return;

        this.isHurt = true;
        this.hurtCooldown = 60; // 1 second of invincibility frames
        lives--;
        score = Math.max(0, score - 50);
        updateHUD();

        // Apply knockback
        this.vy = -6;
        this.vx = (this.x > damageSourceX) ? 6 : -6;
        this.isGrounded = false;

        createExplosion(this.x + this.width/2, this.y + this.height/2, '#ff0000', 15);

        if (lives <= 0) {
            triggerGameOver();
        }
    }

    die() {
        lives--;
        score = Math.max(0, score - 100);
        updateHUD();

        if (lives <= 0) {
            triggerGameOver();
        } else {
            this.reset();
        }
    }

    reset() {
        this.x = 100;
        this.y = CONFIG.groundY - 150;
        this.vx = 0;
        this.vy = 0;
        this.isGrounded = false;
        this.isHurt = false;
        this.hurtCooldown = 0;
        this.isWarping = false;
        cameraX = 0;
        createExplosion(this.x + this.width/2, this.y + this.height/2, '#fffc00', 20);
    }

    draw() {
        if (this.isHurt && Math.floor(Date.now() / 100) % 2 === 0) {
            return; // Blink player on hurt
        }

        ctx.save();
        ctx.translate(this.x - cameraX, this.y);

        // Warping transition scale
        if (this.isWarping) {
            const scale = 1 - this.warpProgress;
            ctx.translate(this.width/2, this.height/2);
            ctx.scale(scale, scale);
            ctx.translate(-this.width/2, -this.height/2);
        }

        // Flip drawing context if facing left
        if (this.facing === 'left') {
            ctx.translate(this.width, 0);
            ctx.scale(-1, 1);
        }

        // Retro Character drawing (NES Mario style)
        // Cap
        ctx.fillStyle = '#e41c1c';
        ctx.fillRect(4, 0, 16, 4);
        ctx.fillRect(8, 4, 12, 4);

        // Hair / Face
        ctx.fillStyle = '#b88000'; // brown hair
        ctx.fillRect(4, 8, 6, 8);
        ctx.fillStyle = '#f8b800'; // skin tone
        ctx.fillRect(8, 8, 14, 10);
        ctx.fillStyle = '#000'; // eye
        ctx.fillRect(16, 10, 2, 4);
        ctx.fillStyle = '#b88000'; // mustache
        ctx.fillRect(14, 14, 8, 4);

        // Torso / Overall shirt
        ctx.fillStyle = '#e41c1c'; // Red shirt
        ctx.fillRect(6, 18, 12, 10);
        
        // Blue Overalls
        ctx.fillStyle = '#0020c2';
        ctx.fillRect(8, 22, 2, 10);
        ctx.fillRect(14, 22, 2, 10);
        ctx.fillRect(8, 26, 8, 6);
        // Yellow overall buttons
        ctx.fillStyle = '#fffc00';
        ctx.fillRect(8, 22, 2, 2);
        ctx.fillRect(14, 22, 2, 2);

        // Walk animation or jumping render
        ctx.fillStyle = '#e41c1c'; // Arms
        if (!this.isGrounded) {
            // Jumping arms up
            ctx.fillRect(0, 14, 4, 8);
            ctx.fillRect(20, 14, 4, 8);
            // Blue pants leg spread
            ctx.fillStyle = '#0020c2';
            ctx.fillRect(4, 32, 6, 4);
            ctx.fillRect(14, 32, 6, 4);
        } else if (Math.abs(this.vx) > 0.5) {
            // Walking legs swing
            ctx.fillStyle = '#0020c2';
            if (this.walkFrame === 0) {
                ctx.fillRect(4, 32, 6, 4);
                ctx.fillRect(12, 32, 6, 4);
            } else if (this.walkFrame === 1) {
                ctx.fillRect(6, 32, 4, 4);
                ctx.fillRect(14, 32, 4, 4);
            } else {
                ctx.fillRect(2, 32, 6, 4);
                ctx.fillRect(10, 32, 6, 4);
            }
        } else {
            // Idle legs
            ctx.fillStyle = '#0020c2';
            ctx.fillRect(5, 32, 6, 4);
            ctx.fillRect(13, 32, 6, 4);
        }

        // Shoes
        ctx.fillStyle = '#b88000';
        if (!this.isGrounded) {
            ctx.fillRect(3, 34, 6, 2);
            ctx.fillRect(15, 34, 6, 2);
        } else {
            ctx.fillRect(4, 34, 7, 2);
            ctx.fillRect(13, 34, 7, 2);
        }

        ctx.restore();
    }
}

// Platform Class
class Platform {
    constructor(x, y, width, height, type = 'normal') {
        this.x = x;
        this.y = y;
        this.width = width;
        this.height = height;
        this.type = type; // normal, dirt, spike
    }

    draw() {
        // Render block visually
        ctx.save();
        if (this.type === 'spike') {
            // Render Red/Steel Spikes
            ctx.fillStyle = '#94a3b8';
            ctx.strokeStyle = '#1e293b';
            ctx.lineWidth = 1.5;

            const numSpikes = Math.ceil(this.width / 16);
            for (let i = 0; i < numSpikes; i++) {
                ctx.beginPath();
                ctx.moveTo(this.x - cameraX + i * 16, this.y + this.height);
                ctx.lineTo(this.x - cameraX + i * 16 + 8, this.y);
                ctx.lineTo(this.x - cameraX + i * 16 + 16, this.y + this.height);
                ctx.closePath();
                ctx.fill();
                ctx.stroke();
            }
        } else {
            // Brick or ground styling
            const blockWidth = 32;
            const blockHeight = 32;
            const cols = Math.ceil(this.width / blockWidth);
            const rows = Math.ceil(this.height / blockHeight);

            for (let r = 0; r < rows; r++) {
                for (let c = 0; c < cols; c++) {
                    const bx = this.x + c * blockWidth;
                    const by = this.y + r * blockHeight;

                    // Don't draw out-of-bounds sections of the screen
                    if (bx + blockWidth < cameraX || bx > cameraX + CONFIG.width) continue;

                    if (this.type === 'dirt') {
                        // Dirt styling
                        ctx.fillStyle = '#855e42';
                        ctx.fillRect(bx - cameraX, by, blockWidth, blockHeight);
                        // Render grass top layer
                        if (r === 0) {
                            ctx.fillStyle = '#22c55e';
                            ctx.fillRect(bx - cameraX, by, blockWidth, 8);
                            ctx.fillStyle = '#16a34a';
                            ctx.fillRect(bx - cameraX, by + 6, blockWidth, 2);
                        }
                        // Dirt grid lines
                        ctx.strokeStyle = '#654321';
                        ctx.lineWidth = 1;
                        ctx.strokeRect(bx - cameraX, by, blockWidth, blockHeight);
                    } else {
                        // Orange/Brown bricks
                        ctx.fillStyle = '#d97706';
                        ctx.fillRect(bx - cameraX, by, blockWidth, blockHeight);
                        ctx.strokeStyle = '#78350f';
                        ctx.lineWidth = 2;
                        ctx.strokeRect(bx - cameraX, by, blockWidth, blockHeight);

                        // Brick shine highlights
                        ctx.fillStyle = '#f59e0b';
                        ctx.fillRect(bx - cameraX + 2, by + 2, blockWidth - 4, 2);
                        ctx.fillRect(bx - cameraX + 2, by + 2, 2, blockHeight - 4);
                    }
                }
            }
        }
        ctx.restore();
    }
}

// Door Class
class Door {
    constructor(x, y, number, type) {
        this.x = x;
        this.y = y;
        this.width = 36;
        this.height = 54;
        this.number = number;
        this.type = type; // 'normal', 'win', 'trap'
        this.visited = false;
        this.isTrapped = false; // visually changes when activated
    }

    draw() {
        if (this.x + this.width < cameraX || this.x > cameraX + CONFIG.width) return;

        ctx.save();
        ctx.translate(this.x - cameraX, this.y);

        // Back frame
        ctx.fillStyle = '#5c2e0b'; // Deep wood brown
        ctx.fillRect(0, 0, this.width, this.height);
        ctx.strokeStyle = '#ffd700'; // Golden frame outline
        ctx.lineWidth = 2;
        ctx.strokeRect(0, 0, this.width, this.height);

        // Inner panels
        ctx.fillStyle = '#80400b';
        ctx.fillRect(4, 4, this.width - 8, this.height - 8);
        
        // Glass or metal paneling inserts
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(8, 8, 8, 16);
        ctx.fillRect(20, 8, 8, 16);

        // Golden door knob
        ctx.fillStyle = '#ffd700';
        ctx.beginPath();
        ctx.arc(this.width - 6, this.height / 2 + 4, 3, 0, Math.PI * 2);
        ctx.fill();

        // Door number plaque (rendered securely on top)
        ctx.fillStyle = '#000';
        ctx.fillRect(this.width / 2 - 12, this.height - 18, 24, 10);
        ctx.strokeStyle = '#fff';
        ctx.lineWidth = 1;
        ctx.strokeRect(this.width / 2 - 12, this.height - 18, 24, 10);

        ctx.fillStyle = '#fff';
        ctx.font = '6px "Press Start 2P"';
        ctx.textAlign = 'center';
        ctx.fillText(this.number, this.width / 2, this.height - 10);

        // Red cross if checked and wrong
        if (this.visited && this.type !== 'win') {
            ctx.strokeStyle = '#e41c1c';
            ctx.lineWidth = 4;
            ctx.beginPath();
            ctx.moveTo(6, 6);
            ctx.lineTo(this.width - 6, this.height - 6);
            ctx.moveTo(this.width - 6, 6);
            ctx.lineTo(6, this.height - 6);
            ctx.stroke();
        }

        ctx.restore();
    }
}

// Enemy Class
class Enemy {
    constructor(x, y, minX, maxX) {
        this.x = x;
        this.y = y;
        this.width = 28;
        this.height = 28;
        this.vx = -1.2; // Patrol speed
        this.vy = 0;
        this.minX = minX;
        this.maxX = maxX;
        this.facing = 'left';
        this.isSquashed = false;
        this.squashTimer = 0;
        this.walkTimer = 0;
    }

    update() {
        if (this.isSquashed) {
            this.squashTimer++;
            if (this.squashTimer > 30) {
                // Remove from active list
                const index = enemies.indexOf(this);
                if (index > -1) enemies.splice(index, 1);
            }
            return;
        }

        // Patrol AI
        this.x += this.vx;

        if (this.x <= this.minX) {
            this.x = this.minX;
            this.vx = -this.vx;
            this.facing = 'right';
        } else if (this.x >= this.maxX - this.width) {
            this.x = this.maxX - this.width;
            this.vx = -this.vx;
            this.facing = 'left';
        }

        this.walkTimer += 0.12;

        // Check collision with player
        if (this.collidesWith(player) && !player.isHurt && !player.isWarping) {
            // If player is falling and hitting enemy's top (Squash mechanic)
            if (player.vy > 0 && player.y + player.height < this.y + 12) {
                this.squash();
                player.vy = -7.5; // Bounces player up
                score += 100;
                updateHUD();
            } else {
                // Hurt player
                player.hurt(this.x);
            }
        }
    }

    collidesWith(rect) {
        return this.x < rect.x + rect.width &&
               this.x + this.width > rect.x &&
               this.y < rect.y + rect.height &&
               this.y + this.height > rect.y;
    }

    squash() {
        this.isSquashed = true;
        this.vx = 0;
        this.squashTimer = 0;
        createExplosion(this.x + this.width/2, this.y + this.height/2, '#a855f7', 12);
    }

    draw() {
        if (this.x + this.width < cameraX || this.x > cameraX + CONFIG.width) return;

        ctx.save();
        ctx.translate(this.x - cameraX, this.y);

        if (this.isSquashed) {
            // Render squashed block flat
            ctx.fillStyle = '#7e22ce'; // Purple monster color
            ctx.fillRect(0, this.height - 8, this.width, 8);
            ctx.fillStyle = '#000';
            ctx.fillRect(4, this.height - 6, 4, 2);
            ctx.fillRect(this.width - 8, this.height - 6, 4, 2);
        } else {
            // Angry patrol Goomba-like purple monster
            ctx.fillStyle = '#7e22ce';
            ctx.beginPath();
            ctx.arc(this.width/2, this.height/2 + 4, this.width/2, Math.PI, 0);
            ctx.lineTo(this.width, this.height - 4);
            ctx.lineTo(0, this.height - 4);
            ctx.closePath();
            ctx.fill();

            // Angry eyebrow lines
            ctx.strokeStyle = '#000';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(4, 8); ctx.lineTo(10, 12);
            ctx.moveTo(24, 8); ctx.lineTo(18, 12);
            ctx.stroke();

            // Angry yellow eyes
            ctx.fillStyle = '#fffc00';
            ctx.fillRect(6, 13, 4, 4);
            ctx.fillRect(18, 13, 4, 4);
            ctx.fillStyle = '#000';
            ctx.fillRect(7, 14, 2, 2);
            ctx.fillRect(19, 14, 2, 2);

            // Angry underbite teeth
            ctx.fillStyle = '#fff';
            ctx.beginPath();
            ctx.moveTo(8, this.height - 4);
            ctx.lineTo(10, this.height - 8);
            ctx.lineTo(12, this.height - 4);
            ctx.moveTo(16, this.height - 4);
            ctx.lineTo(18, this.height - 8);
            ctx.lineTo(20, this.height - 4);
            ctx.fill();

            // Patrol feet
            ctx.fillStyle = '#3b0764';
            const footSwing = Math.sin(this.walkTimer) * 3;
            ctx.fillRect(2, this.height - 4 + footSwing, 8, 4);
            ctx.fillRect(18, this.height - 4 - footSwing, 8, 4);
        }

        ctx.restore();
    }
}

// Particle Class
class Particle {
    constructor(x, y, color, vx, vy, life) {
        this.x = x;
        this.y = y;
        this.color = color;
        this.vx = vx;
        this.vy = vy;
        this.maxLife = life;
        this.life = life;
    }

    update() {
        this.x += this.vx;
        this.y += this.vy;
        this.vy += 0.1; // Apply slight gravity to particles
        this.life--;
    }

    draw() {
        ctx.save();
        ctx.fillStyle = this.color;
        ctx.globalAlpha = this.life / this.maxLife;
        ctx.fillRect(this.x - cameraX, this.y, 4, 4);
        ctx.restore();
    }
}

// Trigger explosion effects
function createExplosion(x, y, color, count = 10) {
    for (let i = 0; i < count; i++) {
        const angle = Math.random() * Math.PI * 2;
        const speed = 1.5 + Math.random() * 4;
        const vx = Math.cos(angle) * speed;
        const vy = Math.sin(angle) * speed;
        const life = 20 + Math.floor(Math.random() * 20);
        particles.push(new Particle(x, y, color, vx, vy, life));
    }
}

// MAP GENERATOR: Build platforms, doors, traps, enemies
function generateMap() {
    platforms = [];
    doors = [];
    enemies = [];
    particles = [];
    activeDoor = null;
    showActionPrompt = false;
    doorsCheckedCount = 0;

    // Determine winning door and trap doors
    winningDoorNumber = Math.floor(Math.random() * CONFIG.doorCount) + 1;
    
    trapDoorNumbers = [];
    while (trapDoorNumbers.length < CONFIG.numTraps) {
        const rand = Math.floor(Math.random() * CONFIG.doorCount) + 1;
        if (rand !== winningDoorNumber && trapDoorNumbers.indexOf(rand) === -1) {
            trapDoorNumbers.push(rand);
        }
    }

    // Ground blocks (Continuous with some gaps)
    let x = 0;
    while (x < CONFIG.levelWidth) {
        // Add a regular pit sometimes, but never near the spawn or beyond level limits
        const nearSpawn = x < 800;
        const nearEnd = x > CONFIG.levelWidth - 400;
        const isPit = !nearSpawn && !nearEnd && Math.random() < 0.12;

        if (isPit) {
            const pitWidth = 96 + Math.floor(Math.random() * 2) * 32; // 96 or 128 wide gap
            x += pitWidth;
        } else {
            const groundSegmentWidth = 320 + Math.floor(Math.random() * 10) * 64;
            platforms.push(new Platform(x, CONFIG.groundY, groundSegmentWidth, CONFIG.height - CONFIG.groundY, 'dirt'));
            
            // Optionally spawn floating platforms above this segment
            const midSegmentX = x + groundSegmentWidth / 2;
            if (groundSegmentWidth > 400) {
                // Higher ledge Y=260
                platforms.push(new Platform(midSegmentX - 128, 280, 256, 32, 'brick'));
                // Multi-tier floating ledge
                if (Math.random() < 0.5) {
                    platforms.push(new Platform(midSegmentX - 64, 170, 128, 32, 'brick'));
                }
            }

            // Spawn patrols under or on top of platforms
            if (!nearSpawn && Math.random() < 0.6) {
                const enemyX = x + 80 + Math.random() * (groundSegmentWidth - 160);
                enemies.push(new Enemy(enemyX, CONFIG.groundY - 28, x + 32, x + groundSegmentWidth - 32));
            }

            x += groundSegmentWidth;
        }
    }

    // Spawn Doors spaced out nicely along the map
    for (let i = 1; i <= CONFIG.doorCount; i++) {
        const doorX = 350 + i * CONFIG.doorSpacing;
        
        // Find appropriate standing platform/ground Y
        let doorY = -1;
        for (let plat of platforms) {
            if (plat.type !== 'spike' && doorX >= plat.x + 8 && doorX + 36 <= plat.x + plat.width) {
                // Prioritize floating platforms for some doors to add jumping complexity
                if (plat.y < CONFIG.groundY && Math.random() < 0.4) {
                    doorY = plat.y - 54; // stand on floating platform
                    break;
                } else if (plat.y === CONFIG.groundY) {
                    doorY = CONFIG.groundY - 54; // stand on ground
                }
            }
        }

        // Fallback if we fell inside a pit segment or floating platform logic didn't pick
        if (doorY === -1) {
            // Find any platform that covers the door's X center
            for (let plat of platforms) {
                if (plat.type !== 'spike' && doorX + 18 >= plat.x && doorX + 18 <= plat.x + plat.width) {
                    doorY = plat.y - 54;
                    break;
                }
            }
        }

        // Final failsafe
        if (doorY === -1) {
            doorY = CONFIG.groundY - 54;
            // Force a platform under the door so player doesn't drop into a pit
            platforms.push(new Platform(doorX - 32, CONFIG.groundY, 96, CONFIG.height - CONFIG.groundY, 'dirt'));
        }

        let type = 'normal';
        if (i === winningDoorNumber) type = 'win';
        else if (trapDoorNumbers.indexOf(i) > -1) type = 'trap';

        doors.push(new Door(doorX, doorY, i, type));
    }

    // Sprinkle a few spikes/hazard obstacles to increase platforming challenge
    for (let i = 0; i < 45; i++) {
        const spikeX = 600 + Math.random() * (CONFIG.levelWidth - 1200);
        // Make sure spikes aren't overlapping doors or spawn areas
        let overlap = false;
        for (let door of doors) {
            if (Math.abs(door.x - spikeX) < 80) overlap = true;
        }
        if (spikeX < 800) overlap = true;

        if (!overlap) {
            for (let plat of platforms) {
                if (spikeX >= plat.x + 20 && spikeX + 32 <= plat.x + plat.width) {
                    platforms.push(new Platform(spikeX, plat.y - 16, 32, 16, 'spike'));
                    break;
                }
            }
        }
    }
}

// HUD Updater (uses safe innerText/textContent changes to avoid XSS)
function updateHUD() {
    // Formatting numbers with leading zeros
    const padScore = String(score).padStart(6, '0');
    hudScore.textContent = padScore;
    hudLives.textContent = `x ${lives}`;
    hudChecked.textContent = `${doorsCheckedCount} / 100`;
    hudLevel.textContent = `${currentWorld}-${currentStage}`;
    hudTime.textContent = gameTime;

    const pct = Math.round((doorsCheckedCount / CONFIG.doorCount) * 100);
    progressBar.style.width = `${pct}%`;
    progressText.textContent = `${pct}%`;
}

// Timer ticking down
function startTimer() {
    if (timerInterval) clearInterval(timerInterval);
    gameTime = 300;
    updateHUD();

    timerInterval = setInterval(() => {
        if (gameState === 'PLAYING' && !player.isWarping) {
            gameTime--;
            updateHUD();
            if (gameTime <= 0) {
                player.die();
            }
        }
    }, 1000);
}

// Action Prompts & Interactive UI Overlay rendering in Game Loop
function drawActionPrompt() {
    if (!showActionPrompt || !activeDoor) return;

    ctx.save();
    ctx.fillStyle = '#fff';
    ctx.strokeStyle = '#000';
    ctx.lineWidth = 3;
    ctx.font = '8px "Press Start 2P"';
    ctx.textAlign = 'center';

    const px = activeDoor.x + activeDoor.width/2 - cameraX;
    const py = activeDoor.y - 15;

    // Draw blinking speech bubble / prompt
    if (Math.floor(Date.now() / 300) % 2 === 0) {
        ctx.strokeText('PRESS [UP] OR [W]', px, py);
        ctx.fillText('PRESS [UP] OR [W]', px, py);
    }
    ctx.restore();
}

// Handle Door Entry Actions
function tryEnterDoor() {
    if (!activeDoor || activeDoor.visited || player.isWarping) return;

    // Enter action triggered
    player.isWarping = true;
    player.warpProgress = 0;
    createExplosion(activeDoor.x + activeDoor.width/2, activeDoor.y + activeDoor.height/2, '#ffffff', 25);

    setTimeout(() => {
        if (activeDoor.type === 'win') {
            // LEVEL COMPLETED VICTORY
            triggerLevelWin();
        } else if (activeDoor.type === 'trap') {
            // TRAP DOOR: Warps player back to spawn, loses a life, reset timer!
            activeDoor.visited = true;
            doorsCheckedCount++;
            score = Math.max(0, score - 200);
            updateHUD();
            
            // Trigger red flashing and explode player out to spawn
            createExplosion(activeDoor.x + activeDoor.width/2, activeDoor.y + activeDoor.height/2, '#ff0000', 30);
            player.reset();
            
            // Display brief alert
            showStatusMessage('IT\'S A TRAP! WARPED BACK!');
        } else {
            // Standard Wrong Door: disable it
            activeDoor.visited = true;
            doorsCheckedCount++;
            score += 50;
            updateHUD();

            createExplosion(activeDoor.x + activeDoor.width/2, activeDoor.y + activeDoor.height/2, '#e41c1c', 15);
            showStatusMessage('WRONG DOOR! TRY ANOTHER!');
            
            // Small bounce back from door
            player.vx = player.facing === 'right' ? -3 : 3;
            player.isWarping = false;
        }
    }, 800);
}

// Temporary state messages drawn dynamically onto screen
let statusMessage = '';
let statusMessageTimer = 0;
function showStatusMessage(msg) {
    statusMessage = msg;
    statusMessageTimer = 90; // 1.5 seconds at 60fps
}

function drawStatusMessage() {
    if (statusMessageTimer <= 0) return;

    ctx.save();
    ctx.fillStyle = '#fffc00';
    ctx.strokeStyle = '#000';
    ctx.lineWidth = 4;
    ctx.font = '12px "Press Start 2P"';
    ctx.textAlign = 'center';
    
    ctx.strokeText(statusMessage, CONFIG.width/2, 100);
    ctx.fillText(statusMessage, CONFIG.width/2, 100);

    statusMessageTimer--;
    ctx.restore();
}

// Start Game Setup
function startGame() {
    score = 0;
    lives = 3;
    currentWorld = 1;
    currentStage = 1;
    
    gameState = 'PLAYING';
    overlay.classList.add('hidden');

    player = new Player(100, CONFIG.groundY - 150);
    generateMap();
    updateHUD();
    startTimer();
}

// Game Over
function triggerGameOver() {
    gameState = 'GAME_OVER';
    if (timerInterval) clearInterval(timerInterval);

    overlayTitle.textContent = 'GAME OVER';
    overlayTitle.style.color = '#e41c1c';
    overlaySubtitle.innerHTML = `You reached World ${currentWorld}-${currentStage}<br>Score: ${score}<br><br>Better luck next time!`;
    startBtn.textContent = 'TRY AGAIN';
    overlay.classList.remove('hidden');
}

// Next Level Transition
function triggerLevelWin() {
    gameState = 'LEVEL_WIN';
    if (timerInterval) clearInterval(timerInterval);

    score += 1000 + gameTime * 10; // Large bonus for level clear & remaining time
    updateHUD();

    // Spawn celebration particles
    for (let i = 0; i < 5; i++) {
        setTimeout(() => {
            createExplosion(CONFIG.width/2 - 200 + Math.random() * 400, 150 + Math.random() * 100, '#fffc00', 30);
        }, i * 200);
    }

    setTimeout(() => {
        // Move to next world level
        currentStage++;
        if (currentStage > 4) {
            currentWorld++;
            currentStage = 1;
        }

        gameState = 'PLAYING';
        overlay.classList.add('hidden');
        
        // Regenerate map with fresh random door placements
        generateMap();
        player.reset();
        updateHUD();
        startTimer();
    }, 2000);
}

// Render visual clouds and backgrounds dynamically
function drawBackgroundDecorations() {
    // Render stylized white retro clouds
    ctx.fillStyle = '#fff';
    const clouds = [
        { x: 100, y: 60, w: 80 },
        { x: 450, y: 100, w: 120 },
        { x: 900, y: 50, w: 90 },
        { x: 1500, y: 80, w: 110 },
        { x: 2200, y: 120, w: 70 },
        { x: 2800, y: 70, w: 100 },
        { x: 3500, y: 90, w: 130 },
        { x: 4200, y: 50, w: 80 }
    ];

    for (let c of clouds) {
        // Repeat clouds dynamically using modulo to fit scrolling camera width
        const cx = ((c.x - cameraX * 0.3) % CONFIG.levelWidth);
        if (cx + c.w < 0 || cx > CONFIG.width) continue;

        ctx.beginPath();
        ctx.arc(cx, c.y, c.w/4, 0, Math.PI * 2);
        ctx.arc(cx + c.w/4, c.y - c.w/8, c.w/4, 0, Math.PI * 2);
        ctx.arc(cx + c.w/2, c.y, c.w/4, 0, Math.PI * 2);
        ctx.closePath();
        ctx.fill();
    }
}

// CORE GAME ENGINE LOOP
function update(timestamp) {
    if (gameState === 'PLAYING') {
        // 1. Update Player Physics & Mechanics
        player.update();

        // 2. Smooth Camera Scrolling follow player
        const targetCamX = player.x - CONFIG.width / 2 + player.width / 2;
        cameraX = Math.max(0, Math.min(CONFIG.levelWidth - CONFIG.width, targetCamX));

        // 3. Handle Doors overlapping trigger checking
        activeDoor = null;
        showActionPrompt = false;

        for (let door of doors) {
            // Check player overlap with door bounds
            if (player.x + player.width > door.x &&
                player.x < door.x + door.width &&
                player.y + player.height > door.y &&
                player.y < door.y + door.height) {
                
                activeDoor = door;
                if (!door.visited) {
                    showActionPrompt = true;
                }
                break;
            }
        }

        // Handle Action Enter trigger (pressing UP/W in front of unvisited door)
        if (showActionPrompt && (keys['ArrowUp'] || keys['KeyW'] || keys['Space'])) {
            tryEnterDoor();
        }

        // 4. Update Enemy AI and Patrol states
        for (let enemy of enemies) {
            enemy.update();
        }

        // 5. Update particle lifecycle
        for (let i = particles.length - 1; i >= 0; i--) {
            particles[i].update();
            if (particles[i].life <= 0) {
                particles.splice(i, 1);
            }
        }
    }

    // RENDER DRAW CYCLE
    // Clear Screen with sky blue canvas color
    ctx.fillStyle = '#5c94fc';
    ctx.fillRect(0, 0, CONFIG.width, CONFIG.height);

    // Draw backgrounds and scenery elements
    drawBackgroundDecorations();

    // Render Doors
    for (let door of doors) {
        door.draw();
    }

    // Render Platforms & Solid bricks
    for (let plat of platforms) {
        plat.draw();
    }

    // Render Enemies
    for (let enemy of enemies) {
        enemy.draw();
    }

    // Render Player
    if (player) {
        player.draw();
    }

    // Render dynamic particles/explosions
    for (let p of particles) {
        p.draw();
    }

    // Render interactive actions and status prompts
    drawActionPrompt();
    drawStatusMessage();

    requestAnimationFrame(update);
}

// Button click and screen handlers
startBtn.addEventListener('click', () => {
    startGame();
});

// Launch the engine!
requestAnimationFrame(update);
