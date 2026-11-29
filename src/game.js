// 양구 몬스터 서바이버즈 - 메인 게임 엔진 (뱀서류 + 포켓몬 하이브리드)

class YangguGame {
  constructor() {
    this.canvas = document.getElementById('game-canvas');
    this.ctx = this.canvas.getContext('2d');

    this.resize();
    window.addEventListener('resize', () => this.resize());

    this.state = 'menu'; // menu, playing, paused, win, lose
    this.keys = {};
    this.joystick = { active: false, startX: 0, startY: 0, dx: 0, dy: 0 };

    this.setupInputs();
    this.renderStarterScreen();

    document.getElementById('btn-restart-win').addEventListener('click', () => this.backToMenu());
    document.getElementById('btn-restart-lose').addEventListener('click', () => this.backToMenu());

    this.lastTime = performance.now();
    requestAnimationFrame((t) => this.loop(t));
  }

  resize() {
    this.canvas.width = window.innerWidth;
    this.canvas.height = window.innerHeight;
  }

  setupInputs() {
    window.addEventListener('keydown', (e) => {
      this.keys[e.key.toLowerCase()] = true;
    });
    window.addEventListener('keyup', (e) => {
      this.keys[e.key.toLowerCase()] = false;
    });

    const jZone = document.getElementById('joystick-zone');
    const jBase = document.getElementById('joystick-base');
    const jStick = document.getElementById('joystick-stick');

    const startTouch = (x, y) => {
      if (this.state !== 'playing') return;
      this.joystick.active = true;
      this.joystick.startX = x;
      this.joystick.startY = y;
      this.joystick.dx = 0;
      this.joystick.dy = 0;
      jZone.classList.remove('hidden');
      jBase.style.left = `${x}px`;
      jBase.style.top = `${y}px`;
      jStick.style.left = '50%';
      jStick.style.top = '50%';
    };

    const moveTouch = (x, y) => {
      if (!this.joystick.active) return;
      const maxR = 40;
      let dx = x - this.joystick.startX;
      let dy = y - this.joystick.startY;
      const dist = Math.hypot(dx, dy);
      if (dist > maxR) {
        dx = (dx / dist) * maxR;
        dy = (dy / dist) * maxR;
      }
      this.joystick.dx = dx / maxR;
      this.joystick.dy = dy / maxR;
      jStick.style.left = `${50 + (dx / maxR) * 35}%`;
      jStick.style.top = `${50 + (dy / maxR) * 35}%`;
    };

    const endTouch = () => {
      this.joystick.active = false;
      this.joystick.dx = 0;
      this.joystick.dy = 0;
      jZone.classList.add('hidden');
    };

    this.canvas.addEventListener('pointerdown', (e) => startTouch(e.clientX, e.clientY));
    window.addEventListener('pointermove', (e) => moveTouch(e.clientX, e.clientY));
    window.addEventListener('pointerup', endTouch);
    window.addEventListener('pointercancel', endTouch);
  }

  renderStarterScreen() {
    const grid = document.getElementById('starter-grid');
    grid.innerHTML = '';
    Object.values(MONSTER_TYPES).filter(m => m.starter).forEach((m) => {
      const card = document.createElement('button');
      card.className = 'choice-card';
      card.innerHTML = `
        <div class="choice-emoji">${m.emoji}</div>
        <div class="choice-title">${m.name}</div>
        <div class="choice-sub"><strong>${m.role}</strong><br>${m.desc}</div>
      `;
      card.addEventListener('click', () => this.startGame(m.id));
      grid.appendChild(card);
    });
  }

  backToMenu() {
    document.getElementById('victory-screen').classList.add('hidden');
    document.getElementById('gameover-screen').classList.add('hidden');
    document.getElementById('hud').classList.add('hidden');
    document.getElementById('start-screen').classList.remove('hidden');
    this.state = 'menu';
  }

  startGame(starterId) {
    document.getElementById('start-screen').classList.add('hidden');
    document.getElementById('hud').classList.remove('hidden');
    document.getElementById('boss-hud').classList.add('hidden');

    this.worldRadius = 1400;
    this.elapsed = 0;
    this.targetDuration = 120; // 2분 클리어 목표
    this.kills = 0;
    this.captures = 0;
    this.bossSpawned = false;
    this.bossDefeated = false;

    this.player = {
      x: 0,
      y: 0,
      radius: 18,
      speed: 195,
      hp: 100,
      maxHp: 100,
      invuln: 0,
      xp: 0,
      nextXp: 25,
      level: 1,
      facingX: 1,
      facingY: 0,
      trail: []
    };

    this.buffs = {
      damageMult: 1,
      cooldownMult: 1,
      pickupRange: 75
    };

    this.party = [];
    this.enemies = [];
    this.projectiles = [];
    this.effects = [];
    this.gems = [];
    this.floatingTexts = [];

    this.spawnTimer = 0;
    this.wildTimer = 6; // 6초 후 첫 야생 포획 몬스터 등장

    this.addMonsterToParty(starterId);
    this.updateHUD();
    this.showToast('한반도섬 수호 시작! 야생 양구 몬스터를 약화시켜 포획하세요!');
    this.state = 'playing';
  }

  addMonsterToParty(typeId) {
    const existing = this.party.find(p => p.typeId === typeId);
    const meta = MONSTER_TYPES[typeId];

    if (existing) {
      if (existing.stars < 3) {
        existing.stars += 1;
        this.captures += 1;
        if (existing.stars === 3) {
          existing.evolved = true;
          this.showToast(`✨ ${meta.name}이(가) ${meta.evolvedName}(으)로 진화했습니다!`);
        } else {
          this.showToast(`⭐ ${meta.name} ★${existing.stars} 강화!`);
        }
      } else {
        // 이미 최대 진화면 전체 회복 + 경험치 보너스
        this.player.hp = Math.min(this.player.maxHp, this.player.hp + 15);
        this.gainXp(15);
        this.showToast(`💖 ${meta.evolvedName} 응원! 체력 & 경험치 획득!`);
      }
    } else if (this.party.length < 6) {
      this.party.push({
        typeId,
        stars: 1,
        evolved: false,
        x: this.player.x,
        y: this.player.y,
        cooldownTimer: 0.2,
        orbitAngle: Math.random() * Math.PI * 2
      });
      this.captures += 1;
      if (this.party.length > 1) {
        this.showToast(`🔴 야생 ${meta.name} 포획 성공! 파티 합류!`);
      }
    } else {
      // 파티가 6마리 꽉 찼으면 랜덤 기존 멤버 강화 또는 경험치
      this.gainXp(25);
      this.showToast(`🔴 포획 보너스! 경험치 +25`);
    }
    this.renderPartyBar();
  }

  recruitRandomMonster() {
    const ids = Object.keys(MONSTER_TYPES);
    const pick = ids[Math.floor(Math.random() * ids.length)];
    this.addMonsterToParty(pick);
  }

  renderPartyBar() {
    const bar = document.getElementById('party-bar');
    bar.innerHTML = '';
    for (let i = 0; i < 6; i++) {
      const slot = document.createElement('div');
      const member = this.party[i];
      if (member) {
        const meta = MONSTER_TYPES[member.typeId];
        slot.className = `party-slot ${member.evolved ? 'evolved' : ''}`;
        slot.innerHTML = `
          <div class="party-emoji">${member.evolved ? meta.evolvedEmoji : meta.emoji}</div>
          <div class="party-name">${member.evolved ? meta.evolvedName : meta.name}</div>
          <div class="party-stars">${'★'.repeat(member.stars)}</div>
        `;
      } else {
        slot.className = 'party-slot empty';
        slot.innerHTML = `
          <div class="party-emoji">⚪</div>
          <div class="party-name">빈 슬롯</div>
          <div class="party-stars">-</div>
        `;
      }
      bar.appendChild(slot);
    }
  }

  showToast(msg) {
    const el = document.getElementById('toast-banner');
    el.textContent = msg;
    el.classList.remove('hidden');
    clearTimeout(this.toastTimeout);
    this.toastTimeout = setTimeout(() => el.classList.add('hidden'), 2800);
  }

  loop(now) {
    const dt = Math.min(0.05, (now - this.lastTime) / 1000);
    this.lastTime = now;

    if (this.state === 'playing') {
      this.update(dt);
    }
    this.render();
    requestAnimationFrame((t) => this.loop(t));
  }

  update(dt) {
    this.elapsed += dt;

    // 1. 플레이어 이동
    let mx = 0;
    let my = 0;
    if (this.keys['w'] || this.keys['arrowup']) my -= 1;
    if (this.keys['s'] || this.keys['arrowdown']) my += 1;
    if (this.keys['a'] || this.keys['arrowleft']) mx -= 1;
    if (this.keys['d'] || this.keys['arrowright']) mx += 1;

    if (this.joystick.active) {
      mx += this.joystick.dx;
      my += this.joystick.dy;
    }

    const len = Math.hypot(mx, my);
    if (len > 0.05) {
      mx /= len;
      my /= len;
      this.player.x += mx * this.player.speed * dt;
      this.player.y += my * this.player.speed * dt;
      this.player.facingX = mx;
      this.player.facingY = my;
    }

    // 월드 경계 (한반도섬 외곽 강)
    const distFromCenter = Math.hypot(this.player.x, this.player.y);
    if (distFromCenter > this.worldRadius - 30) {
      const scale = (this.worldRadius - 30) / distFromCenter;
      this.player.x *= scale;
      this.player.y *= scale;
    }

    if (this.player.invuln > 0) this.player.invuln -= dt;

    // 2. 파티 몬스터 따라다니기 & 자동 공격
    this.updateParty(dt);

    // 3. 적 & 야생 포획 몬스터 스폰
    this.updateSpawning(dt);

    // 4. 투사체 & 이펙트
    this.updateProjectiles(dt);
    this.updateEffects(dt);

    // 5. 적 AI & 충돌
    this.updateEnemies(dt);

    // 6. 경험치 구슬
    this.updateGems(dt);

    // 7. 플로팅 텍스트
    this.floatingTexts = this.floatingTexts.filter((ft) => {
      ft.y -= 26 * dt;
      ft.life -= dt;
      return ft.life > 0;
    });

    // 8. 승리 체크 (2분 도달 또는 보스 처치)
    if (this.elapsed >= this.targetDuration || this.bossDefeated) {
      this.triggerVictory();
    }

    this.updateHUD();
  }

  updateParty(dt) {
    this.party.forEach((member, idx) => {
      // 포켓몬처럼 뒤를 줄지어 따라다님
      const angle = idx * ((Math.PI * 2) / Math.max(1, this.party.length)) + this.elapsed * 1.4;
      const followDist = 42 + Math.floor(idx / 3) * 26;
      const targetX = this.player.x + Math.cos(angle) * followDist;
      const targetY = this.player.y + Math.sin(angle) * followDist;

      member.x += (targetX - member.x) * Math.min(1, dt * 8);
      member.y += (targetY - member.y) * Math.min(1, dt * 8);

      const meta = MONSTER_TYPES[member.typeId];
      const dmg = meta.baseDamage * (1 + (member.stars - 1) * 0.45) * (member.evolved ? 1.45 : 1) * this.buffs.damageMult;

      if (meta.attackType === 'orbit') {
        member.orbitAngle += dt * (member.evolved ? 4.4 : 3.2);
        const orbCount = member.evolved ? 3 : 2;
        const orbitR = meta.range;
        member.cooldownTimer -= dt;
        const canHit = member.cooldownTimer <= 0;
        if (canHit) member.cooldownTimer = meta.cooldown * this.buffs.cooldownMult;

        if (canHit) {
          for (let k = 0; k < orbCount; k++) {
            const a = member.orbitAngle + (k * Math.PI * 2) / orbCount;
            const ox = this.player.x + Math.cos(a) * orbitR;
            const oy = this.player.y + Math.sin(a) * orbitR;
            this.damageEnemiesInRadius(ox, oy, 28, dmg, 140);
          }
        }
        return;
      }

      member.cooldownTimer -= dt;
      if (member.cooldownTimer <= 0) {
        const nearest = this.findNearestEnemy(member.x, member.y, meta.range);
        if (!nearest && meta.attackType !== 'nova') return;

        member.cooldownTimer = meta.cooldown * this.buffs.cooldownMult;

        if (meta.attackType === 'whip') {
          this.effects.push({
            type: 'whip',
            x: member.x,
            y: member.y,
            radius: meta.range * (member.evolved ? 1.25 : 1),
            color: member.evolved ? meta.evolvedColor : meta.color,
            life: 0.25,
            maxLife: 0.25
          });
          this.damageEnemiesInRadius(member.x, member.y, meta.range * (member.evolved ? 1.25 : 1), dmg, 90);
        } else if (meta.attackType === 'projectile' && nearest) {
          const ang = Math.atan2(nearest.y - member.y, nearest.x - member.x);
          const count = member.evolved ? 2 : 1;
          for (let c = 0; c < count; c++) {
            const spread = count === 2 ? (c === 0 ? -0.09 : 0.09) : 0;
            this.projectiles.push({
              x: member.x,
              y: member.y,
              vx: Math.cos(ang + spread) * 430,
              vy: Math.sin(ang + spread) * 430,
              radius: member.evolved ? 10 : 7,
              damage: dmg,
              color: member.evolved ? meta.evolvedColor : meta.color,
              emoji: member.evolved ? '🍏' : '🍎',
              pierce: member.evolved ? 2 : 1,
              life: 1.2
            });
          }
        } else if (meta.attackType === 'dash' && nearest) {
          const ang = Math.atan2(nearest.y - member.y, nearest.x - member.x);
          this.projectiles.push({
            x: member.x,
            y: member.y,
            vx: Math.cos(ang) * 520,
            vy: Math.sin(ang) * 520,
            radius: 16,
            damage: dmg,
            color: meta.color,
            emoji: member.evolved ? '🦌' : '🐐',
            pierce: member.evolved ? 5 : 3,
            life: 0.45
          });
        } else if (meta.attackType === 'nova') {
          const r = meta.range * (member.evolved ? 1.3 : 1);
          this.effects.push({
            type: 'nova',
            x: this.player.x,
            y: this.player.y,
            radius: r,
            color: member.evolved ? meta.evolvedColor : meta.color,
            life: 0.35,
            maxLife: 0.35
          });
          this.damageEnemiesInRadius(this.player.x, this.player.y, r, dmg, 120);
        } else if (meta.attackType === 'spread' && nearest) {
          const baseAng = Math.atan2(nearest.y - member.y, nearest.x - member.x);
          const shots = member.evolved ? 5 : 3;
          for (let s = 0; s < shots; s++) {
            const offset = (s - (shots - 1) / 2) * 0.22;
            this.projectiles.push({
              x: member.x,
              y: member.y,
              vx: Math.cos(baseAng + offset) * 360,
              vy: Math.sin(baseAng + offset) * 360,
              radius: 7,
              damage: dmg,
              color: meta.color,
              emoji: '💧',
              pierce: 1,
              life: 0.9
            });
          }
        }
      }
    });
  }

  updateSpawning(dt) {
    const progress = Math.min(1, this.elapsed / this.targetDuration);
    const spawnInterval = Math.max(0.28, 1.15 - progress * 0.8);

    this.spawnTimer -= dt;
    if (this.spawnTimer <= 0 && this.enemies.length < 90) {
      this.spawnTimer = spawnInterval;
      const count = 1 + Math.floor(progress * 3);
      for (let i = 0; i < count; i++) {
        this.spawnEnemy(false);
      }
    }

    // 야생 포획 몬스터 주기적 등장
    this.wildTimer -= dt;
    if (this.wildTimer <= 0) {
      this.wildTimer = 11;
      this.spawnEnemy(true);
    }

    // 80초 시점에 보스 등장
    if (!this.bossSpawned && this.elapsed >= 80) {
      this.bossSpawned = true;
      this.spawnBoss();
    }
  }

  spawnEnemy(isWild) {
    const ang = Math.random() * Math.PI * 2;
    const dist = Math.max(this.canvas.width, this.canvas.height) * 0.55 + 60;
    const x = this.player.x + Math.cos(ang) * dist;
    const y = this.player.y + Math.sin(ang) * dist;
    const scale = 1 + this.elapsed / 55;

    if (isWild) {
      const ids = Object.keys(MONSTER_TYPES);
      const pick = ids[Math.floor(Math.random() * ids.length)];
      const meta = MONSTER_TYPES[pick];
      this.enemies.push({
        x, y,
        isWild: true,
        wildTypeId: pick,
        emoji: meta.emoji,
        name: `야생 ${meta.name}`,
        radius: 20,
        hp: 75 * scale,
        maxHp: 75 * scale,
        speed: 82,
        damage: 10,
        xp: 18
      });
      this.showToast(`✨ 야생 ${meta.name} 출현! 약화시켜서 포획하세요!`);
    } else {
      const roll = Math.random();
      let emoji = '👾';
      let hp = 28 * scale;
      let speed = 78 + Math.random() * 25;
      let radius = 15;
      if (roll > 0.72) {
        emoji = '🏭';
        hp = 52 * scale;
        speed = 62;
        radius = 19;
      } else if (roll > 0.4) {
        emoji = '💨';
        hp = 20 * scale;
        speed = 108;
      }
      this.enemies.push({
        x, y,
        isWild: false,
        emoji,
        radius,
        hp,
        maxHp: hp,
        speed,
        damage: 12,
        xp: 7
      });
    }
  }

  spawnBoss() {
    const ang = Math.random() * Math.PI * 2;
    const x = this.player.x + Math.cos(ang) * 420;
    const y = this.player.y + Math.sin(ang) * 420;
    this.enemies.push({
      x, y,
      isBoss: true,
      emoji: '👹',
      name: '거대 매연 괴수',
      radius: 36,
      hp: 950,
      maxHp: 950,
      speed: 74,
      damage: 22,
      xp: 120
    });
    document.getElementById('boss-hud').classList.remove('hidden');
    this.showToast('⚠️ 보스 [거대 매연 괴수] 등장! 처치하거나 끝까지 생존하세요!');
  }

  findNearestEnemy(x, y, maxRange) {
    let best = null;
    let bestDist = maxRange;
    for (const e of this.enemies) {
      const d = Math.hypot(e.x - x, e.y - y);
      if (d < bestDist) {
        bestDist = d;
        best = e;
      }
    }
    return best;
  }

  damageEnemiesInRadius(x, y, radius, damage, knockback = 0) {
    for (const e of this.enemies) {
      const dx = e.x - x;
      const dy = e.y - y;
      const d = Math.hypot(dx, dy);
      if (d <= radius + e.radius) {
        this.damageEnemy(e, damage, dx, dy, d, knockback);
      }
    }
  }

  damageEnemy(e, damage, dx, dy, dist, knockback) {
    e.hp -= damage;
    this.floatingTexts.push({
      x: e.x + (Math.random() - 0.5) * 14,
      y: e.y - e.radius,
      text: Math.round(damage),
      color: e.isWild ? '#ffd166' : '#ffffff',
      life: 0.45
    });

    if (knockback > 0 && dist > 1 && !e.isBoss) {
      e.x += (dx / dist) * (knockback * 0.14);
      e.y += (dy / dist) * (knockback * 0.14);
    }
  }

  updateProjectiles(dt) {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;

      for (const e of this.enemies) {
        const dx = e.x - p.x;
        const dy = e.y - p.y;
        const d = Math.hypot(dx, dy);
        if (d < e.radius + p.radius) {
          this.damageEnemy(e, p.damage, dx, dy, d, 60);
          p.pierce -= 1;
          if (p.pierce <= 0) break;
        }
      }

      if (p.life <= 0 || p.pierce <= 0) {
        this.projectiles.splice(i, 1);
      }
    }
  }

  updateEffects(dt) {
    this.effects = this.effects.filter((ef) => {
      ef.life -= dt;
      return ef.life > 0;
    });
  }

  updateEnemies(dt) {
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];

      // 야생 몬스터는 HP가 35% 이하로 내려가면 자동 포획!
      if (e.isWild && e.hp > 0 && e.hp <= e.maxHp * 0.35) {
        this.addMonsterToParty(e.wildTypeId);
        this.effects.push({
          type: 'capture',
          x: e.x,
          y: e.y,
          radius: 42,
          color: '#ffd166',
          life: 0.4,
          maxLife: 0.4
        });
        this.enemies.splice(i, 1);
        continue;
      }

      if (e.hp <= 0) {
        this.kills += 1;
        this.gems.push({ x: e.x, y: e.y, xp: e.xp });
        if (e.isWild) {
          this.addMonsterToParty(e.wildTypeId);
        }
        if (e.isBoss) {
          this.bossDefeated = true;
          document.getElementById('boss-hud').classList.add('hidden');
        }
        this.enemies.splice(i, 1);
        continue;
      }

      // 플레이어를 향해 이동
      const dx = this.player.x - e.x;
      const dy = this.player.y - e.y;
      const dist = Math.hypot(dx, dy);
      if (dist > 1) {
        e.x += (dx / dist) * e.speed * dt;
        e.y += (dy / dist) * e.speed * dt;
      }

      if (e.isBoss) {
        const fill = document.getElementById('boss-hp-fill');
        fill.style.width = `${Math.max(0, (e.hp / e.maxHp) * 100)}%`;
      }

      // 플레이어 피격
      if (dist < e.radius + this.player.radius - 4 && this.player.invuln <= 0) {
        this.player.hp -= e.damage;
        this.player.invuln = 0.55;
        if (this.player.hp <= 0) {
          this.player.hp = 0;
          this.triggerGameOver();
          return;
        }
      }
    }
  }

  updateGems(dt) {
    for (let i = this.gems.length - 1; i >= 0; i--) {
      const g = this.gems[i];
      const dx = this.player.x - g.x;
      const dy = this.player.y - g.y;
      const dist = Math.hypot(dx, dy);

      if (dist < this.buffs.pickupRange) {
        g.x += (dx / Math.max(1, dist)) * 340 * dt;
        g.y += (dy / Math.max(1, dist)) * 340 * dt;
      }

      if (dist < this.player.radius + 10) {
        this.gainXp(g.xp);
        this.gems.splice(i, 1);
      }
    }
  }

  gainXp(amount) {
    this.player.xp += amount;
    if (this.player.xp >= this.player.nextXp) {
      this.player.xp -= this.player.nextXp;
      this.player.level += 1;
      this.player.nextXp = Math.round(this.player.nextXp * 1.35 + 10);
      this.openLevelUpModal();
    }
  }

  openLevelUpModal() {
    this.state = 'paused';
    const grid = document.getElementById('upgrade-grid');
    grid.innerHTML = '';

    const shuffled = [...UPGRADE_POOL].sort(() => Math.random() - 0.5).slice(0, 3);
    shuffled.forEach((up) => {
      const card = document.createElement('button');
      card.className = 'choice-card';
      card.innerHTML = `
        <div class="choice-emoji">${up.emoji}</div>
        <div class="choice-title">${up.title}</div>
        <div class="choice-sub">${up.desc}</div>
      `;
      card.addEventListener('click', () => {
        up.apply(this);
        document.getElementById('levelup-screen').classList.add('hidden');
        this.state = 'playing';
      });
      grid.appendChild(card);
    });

    document.getElementById('levelup-screen').classList.remove('hidden');
  }

  triggerVictory() {
    this.state = 'win';
    const code = `YG-${Math.floor(1000 + Math.random() * 9000)}-${Math.floor(1000 + Math.random() * 9000)}`;
    document.getElementById('coupon-code').textContent = code;
    document.getElementById('victory-stats').textContent =
      `처치: ${this.kills}마리 | 포획/진화: ${this.captures}회 | 최종 레벨: LV.${this.player.level}`;
    document.getElementById('victory-screen').classList.remove('hidden');
  }

  triggerGameOver() {
    this.state = 'lose';
    const sec = Math.floor(this.elapsed);
    document.getElementById('gameover-stats').textContent =
      `생존 시간: ${sec}초 | 처치: ${this.kills}마리 | 파티 수: ${this.party.length}마리`;
    document.getElementById('gameover-screen').classList.remove('hidden');
  }

  updateHUD() {
    const pct = Math.min(100, (this.player.xp / this.player.nextXp) * 100);
    document.getElementById('xp-bar-fill').style.width = `${pct}%`;
    document.getElementById('level-text').textContent = `LV. ${this.player.level}`;

    const fmt = (s) => {
      const m = String(Math.floor(s / 60)).padStart(2, '0');
      const r = String(Math.floor(s % 60)).padStart(2, '0');
      return `${m}:${r}`;
    };
    document.getElementById('timer-text').textContent = `${fmt(this.elapsed)} / ${fmt(this.targetDuration)}`;
    document.getElementById('kill-text').textContent = `처치: ${this.kills}`;
  }

  render() {
    const ctx = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;

    ctx.fillStyle = '#1d3c2b';
    ctx.fillRect(0, 0, w, h);

    if (this.state === 'menu') return;

    const camX = this.player.x - w / 2;
    const camY = this.player.y - h / 2;

    ctx.save();
    ctx.translate(-camX, -camY);

    // 한반도섬 타일 배경 그리드
    const tileSize = 100;
    const startX = Math.floor(camX / tileSize) * tileSize;
    const startY = Math.floor(camY / tileSize) * tileSize;
    ctx.strokeStyle = 'rgba(255,255,255,0.05)';
    ctx.lineWidth = 1;
    for (let x = startX; x < camX + w + tileSize; x += tileSize) {
      ctx.beginPath();
      ctx.moveTo(x, camY);
      ctx.lineTo(x, camY + h);
      ctx.stroke();
    }
    for (let y = startY; y < camY + h + tileSize; y += tileSize) {
      ctx.beginPath();
      ctx.moveTo(camX, y);
      ctx.lineTo(camX + w, y);
      ctx.stroke();
    }

    // 한반도섬 외곽 경계 (파란 강물)
    ctx.beginPath();
    ctx.arc(0, 0, this.worldRadius, 0, Math.PI * 2);
    ctx.strokeStyle = '#3a86ff';
    ctx.lineWidth = 24;
    ctx.stroke();

    // 경험치 구슬
    for (const g of this.gems) {
      ctx.beginPath();
      ctx.arc(g.x, g.y, 5.5, 0, Math.PI * 2);
      ctx.fillStyle = g.xp > 15 ? '#ffd166' : '#80ed99';
      ctx.fill();
    }

    // 이펙트
    for (const ef of this.effects) {
      const alpha = ef.life / ef.maxLife;
      ctx.beginPath();
      ctx.arc(ef.x, ef.y, ef.radius * (ef.type === 'nova' ? 1 - alpha * 0.4 : 1), 0, Math.PI * 2);
      ctx.strokeStyle = ef.color;
      ctx.globalAlpha = alpha;
      ctx.lineWidth = ef.type === 'capture' ? 6 : 4;
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    // 적 & 야생 포획 몬스터
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const e of this.enemies) {
      if (e.isWild) {
        ctx.beginPath();
        ctx.arc(e.x, e.y, e.radius + 7, 0, Math.PI * 2);
        ctx.strokeStyle = '#ffd166';
        ctx.lineWidth = 2.5;
        ctx.stroke();
      }
      ctx.font = `${e.radius * 1.65}px sans-serif`;
      ctx.fillText(e.emoji, e.x, e.y);

      // HP 바 (야생 또는 피해 입은 적)
      if (e.isWild || e.hp < e.maxHp) {
        const bw = e.radius * 2;
        ctx.fillStyle = 'rgba(0,0,0,0.65)';
        ctx.fillRect(e.x - bw / 2, e.y - e.radius - 10, bw, 5);
        ctx.fillStyle = e.isWild ? '#ffd166' : '#ff6b6b';
        ctx.fillRect(e.x - bw / 2, e.y - e.radius - 10, bw * Math.max(0, e.hp / e.maxHp), 5);
      }
    }

    // 파티 몬스터 & 백자몬 궤도 구슬
    for (const member of this.party) {
      const meta = MONSTER_TYPES[member.typeId];
      if (member.evolved) {
        ctx.beginPath();
        ctx.arc(member.x, member.y, 18, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(255, 209, 102, 0.25)';
        ctx.fill();
      }
      ctx.font = member.evolved ? '28px sans-serif' : '22px sans-serif';
      ctx.fillText(member.evolved ? meta.evolvedEmoji : meta.emoji, member.x, member.y);

      if (meta.attackType === 'orbit') {
        const orbCount = member.evolved ? 3 : 2;
        for (let k = 0; k < orbCount; k++) {
          const a = member.orbitAngle + (k * Math.PI * 2) / orbCount;
          const ox = this.player.x + Math.cos(a) * meta.range;
          const oy = this.player.y + Math.sin(a) * meta.range;
          ctx.font = '20px sans-serif';
          ctx.fillText(member.evolved ? '🐉' : '🏺', ox, oy);
        }
      }
    }

    // 투사체
    for (const p of this.projectiles) {
      ctx.font = `${p.radius * 2.1}px sans-serif`;
      ctx.fillText(p.emoji, p.x, p.y);
    }

    // 플레이어 (양구 관광객 트레이너)
    ctx.save();
    if (this.player.invuln > 0 && Math.floor(this.elapsed * 16) % 2 === 0) {
      ctx.globalAlpha = 0.45;
    }
    ctx.beginPath();
    ctx.arc(this.player.x, this.player.y, this.player.radius, 0, Math.PI * 2);
    ctx.fillStyle = '#52b788';
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#ffffff';
    ctx.stroke();
    ctx.font = '24px sans-serif';
    ctx.fillText('🎒', this.player.x, this.player.y);
    ctx.restore();

    // 플레이어 체력 바
    const hpW = 46;
    ctx.fillStyle = 'rgba(0,0,0,0.7)';
    ctx.fillRect(this.player.x - hpW / 2, this.player.y + 24, hpW, 6);
    ctx.fillStyle = '#52b788';
    ctx.fillRect(this.player.x - hpW / 2, this.player.y + 24, hpW * (this.player.hp / this.player.maxHp), 6);

    // 데미지 플로팅 텍스트
    ctx.font = 'bold 13px sans-serif';
    for (const ft of this.floatingTexts) {
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);
    }

    ctx.restore();
  }
}

window.addEventListener('DOMContentLoaded', () => {
  new YangguGame();
});
