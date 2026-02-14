// ============================
// 곡괭이 채굴 게임 OBS 오버레이
// ============================

const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
const notifications = document.getElementById('notifications');
const leaderboardList = document.getElementById('leaderboard-list');

// WebSocket 연결
const wsProtocol = location.protocol === 'https:' ? 'wss:' : 'ws:';
const ws = new WebSocket(`${wsProtocol}//${location.host}`);

// 파티클 시스템
const particles = [];
const pickaxeAnimations = [];

// 지면 레이어 데이터
const groundLayers = [
  { name: '흙', color: '#8B6914', depth: 0 },
  { name: '점토', color: '#A0522D', depth: 100 },
  { name: '돌', color: '#808080', depth: 300 },
  { name: '화강암', color: '#696969', depth: 600 },
  { name: '흑요석', color: '#2F2F2F', depth: 1000 },
  { name: '마그마층', color: '#8B0000', depth: 2000 },
];

// 캔버스 크기 조정
function resizeCanvas() {
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
}
resizeCanvas();
window.addEventListener('resize', resizeCanvas);

// WebSocket 이벤트 처리
ws.onopen = () => console.log('WebSocket 연결됨');
ws.onclose = () => {
  console.log('WebSocket 연결 끊김, 재연결 시도...');
  setTimeout(() => location.reload(), 3000);
};

ws.onmessage = (event) => {
  const gameEvent = JSON.parse(event.data);
  handleGameEvent(gameEvent);
};

function handleGameEvent(event) {
  switch (event.type) {
    case 'mine_hit':
      handleMineHit(event);
      break;
    case 'item_found':
      handleItemFound(event);
      break;
    case 'level_up':
      handleLevelUp(event);
      break;
    case 'leaderboard_update':
      handleLeaderboard(event);
      break;
    case 'cooldown_active':
      showNotification(
        `${event.username}: 쿨다운 ${event.data.remainingSeconds}초`,
        'mine'
      );
      break;
    case 'status_report':
      showNotification(
        `${event.username} | Lv.${event.data.level} | 자원:${event.data.resources} | 깊이:${event.data.depth}m`,
        'mine'
      );
      break;
    case 'upgrade_success':
      showNotification(
        `${event.username} 곡괭이 업그레이드! Lv.${event.data.newPickaxeLevel}`,
        'levelup'
      );
      break;
    case 'upgrade_fail':
      showNotification(
        `${event.username}: ${event.data.reason}`,
        'mine'
      );
      break;
  }
}

function handleMineHit(event) {
  const { x, y, power, resourcesGained, depth } = event.data;
  const canvasX = (x / 100) * canvas.width;
  const canvasY = canvas.height * 0.6 + Math.random() * canvas.height * 0.3;

  // 곡괭이 애니메이션 추가
  pickaxeAnimations.push({
    x: canvasX,
    y: canvasY,
    startY: canvasY - 100,
    phase: 'falling', // falling -> hitting -> done
    timer: 0,
    power,
    username: event.username,
  });

  // 파티클 (히트 시점에 생성됨)
  setTimeout(() => {
    spawnParticles(canvasX, canvasY, power, depth);
  }, 300);

  showNotification(
    `⛏️ ${event.username} 채굴! +${resourcesGained} 자원 (깊이: ${depth}m)`,
    'mine'
  );
}

function handleItemFound(event) {
  const { itemName, rarity } = event.data;
  showNotification(
    `💎 ${event.username}님이 ${itemName}을(를) 발견! [${rarity.toUpperCase()}]`,
    `item-${rarity}`
  );
}

function handleLevelUp(event) {
  const { previousLevel, newLevel, unlockedFeature } = event.data;
  let msg = `🎉 ${event.username} 레벨 업! Lv.${previousLevel} → Lv.${newLevel}`;
  if (unlockedFeature) msg += ` | ${unlockedFeature}`;
  showNotification(msg, 'levelup');
}

function handleLeaderboard(event) {
  const { rankings } = event.data;
  leaderboardList.innerHTML = '';

  rankings.forEach((entry) => {
    const div = document.createElement('div');
    div.className = 'rank-entry';
    div.innerHTML = `
      <span class="rank">#${entry.rank}</span>
      <span class="name">${entry.username}</span>
      <span class="score">Lv.${entry.level} | ${entry.score}</span>
    `;
    leaderboardList.appendChild(div);
  });
}

function showNotification(text, className) {
  const div = document.createElement('div');
  div.className = `notification ${className}`;
  div.textContent = text;
  notifications.appendChild(div);

  // 4초 후 제거
  setTimeout(() => {
    if (div.parentNode) div.parentNode.removeChild(div);
  }, 4000);

  // 최대 5개 알림
  while (notifications.children.length > 5) {
    notifications.removeChild(notifications.firstChild);
  }
}

function spawnParticles(x, y, power, depth) {
  const layer = getGroundLayer(depth);
  const count = Math.floor(10 + power * 5);

  for (let i = 0; i < count; i++) {
    particles.push({
      x,
      y,
      vx: (Math.random() - 0.5) * 8 * power,
      vy: -Math.random() * 6 * power,
      size: 2 + Math.random() * 4,
      color: layer.color,
      life: 1.0,
      decay: 0.01 + Math.random() * 0.02,
      gravity: 0.15,
    });
  }
}

function getGroundLayer(depth) {
  for (let i = groundLayers.length - 1; i >= 0; i--) {
    if (depth >= groundLayers[i].depth) return groundLayers[i];
  }
  return groundLayers[0];
}

// 곡괭이 그리기
function drawPickaxe(x, y, angle, size) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);

  // 자루
  ctx.strokeStyle = '#8B4513';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(0, size * 0.7);
  ctx.stroke();

  // 머리
  ctx.fillStyle = '#708090';
  ctx.beginPath();
  ctx.moveTo(-size * 0.3, 0);
  ctx.lineTo(size * 0.3, 0);
  ctx.lineTo(size * 0.2, -size * 0.15);
  ctx.lineTo(-size * 0.2, -size * 0.15);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#555';
  ctx.lineWidth = 2;
  ctx.stroke();

  // 뾰족한 끝
  ctx.fillStyle = '#708090';
  ctx.beginPath();
  ctx.moveTo(size * 0.3, 0);
  ctx.lineTo(size * 0.5, -size * 0.1);
  ctx.lineTo(size * 0.3, -size * 0.15);
  ctx.closePath();
  ctx.fill();

  ctx.restore();
}

// 애니메이션 루프
function update() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  // 곡괭이 애니메이션 업데이트
  for (let i = pickaxeAnimations.length - 1; i >= 0; i--) {
    const anim = pickaxeAnimations[i];
    anim.timer++;

    if (anim.phase === 'falling') {
      const progress = Math.min(anim.timer / 20, 1);
      const currentY = anim.startY + (anim.y - anim.startY) * easeInQuad(progress);
      const angle = -Math.PI / 4 + (Math.PI / 3) * progress;

      drawPickaxe(anim.x, currentY, angle, 30 + anim.power * 5);

      // 이름 표시
      ctx.fillStyle = '#FFD700';
      ctx.font = 'bold 14px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(anim.username, anim.x, currentY - 40);

      if (progress >= 1) {
        anim.phase = 'hitting';
        anim.timer = 0;
      }
    } else if (anim.phase === 'hitting') {
      // 충격 이펙트
      const shake = Math.sin(anim.timer * 0.5) * (5 - anim.timer * 0.3);
      drawPickaxe(anim.x + shake, anim.y, Math.PI / 6, 30 + anim.power * 5);

      if (anim.timer > 15) {
        anim.phase = 'done';
      }
    } else {
      pickaxeAnimations.splice(i, 1);
    }
  }

  // 파티클 업데이트
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.x += p.vx;
    p.y += p.vy;
    p.vy += p.gravity;
    p.life -= p.decay;

    if (p.life <= 0) {
      particles.splice(i, 1);
      continue;
    }

    ctx.globalAlpha = p.life;
    ctx.fillStyle = p.color;
    ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
  }

  ctx.globalAlpha = 1;
  requestAnimationFrame(update);
}

function easeInQuad(t) {
  return t * t;
}

// 시작
update();
