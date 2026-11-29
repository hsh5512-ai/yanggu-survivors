// 양구 몬스터 서바이버즈 - 게임 데이터 정의

const MONSTER_TYPES = {
  siraegi: {
    id: 'siraegi',
    name: '시래기몬',
    evolvedName: '황금시래기왕',
    emoji: '🥬',
    evolvedEmoji: '🌿',
    color: '#74c69d',
    evolvedColor: '#ffd166',
    role: '근거리 채찍 광역',
    desc: '펀치볼의 정기를 받은 시래기! 주변 적을 줄기 채찍으로 강하게 후려칩니다.',
    attackType: 'whip',
    baseDamage: 24,
    cooldown: 1.05,
    range: 115,
    starter: true
  },
  sagwa: {
    id: 'sagwa',
    name: '사과몬',
    evolvedName: '꿀사과가디언',
    emoji: '🍎',
    evolvedEmoji: '🍏',
    color: '#ff6b6b',
    evolvedColor: '#ff9f1c',
    role: '원거리 탄환 연사',
    desc: '아삭한 양구 사과! 가장 가까운 적에게 고당도 사과 탄환을 발사합니다.',
    attackType: 'projectile',
    baseDamage: 18,
    cooldown: 0.72,
    range: 340,
    starter: true
  },
  sanyang: {
    id: 'sanyang',
    name: '산양몬',
    evolvedName: '청정산양로드',
    emoji: '🐐',
    evolvedEmoji: '🦌',
    color: '#e9c46a',
    evolvedColor: '#f4a261',
    role: '고속 돌진 관통',
    desc: 'DMZ 천연기념물 산양! 적 무리를 향해 빠르게 돌진해 들이받습니다.',
    attackType: 'dash',
    baseDamage: 28,
    cooldown: 1.35,
    range: 240,
    starter: true
  },
  baekja: {
    id: 'baekja',
    name: '백자몬',
    evolvedName: '천년백자용',
    emoji: '🏺',
    evolvedEmoji: '🐉',
    color: '#e0fbfc',
    evolvedColor: '#98c1d9',
    role: '회전 도자기 방어막',
    desc: '양구 백자의 혼! 트레이너 주변을 도는 도자기 구슬로 적을 밀쳐냅니다.',
    attackType: 'orbit',
    baseDamage: 16,
    cooldown: 0.35,
    range: 95,
    starter: false
  },
  baekkop: {
    id: 'baekkop',
    name: '배꼽정령',
    evolvedName: '정중앙수호신',
    emoji: '🧭',
    evolvedEmoji: '☀️',
    color: '#ffd166',
    evolvedColor: '#ffbe0b',
    role: '정중앙 광역 파동',
    desc: '국토정중앙 양구의 정령! 주기적으로 강력한 에너지 파동을 방출합니다.',
    attackType: 'nova',
    baseDamage: 32,
    cooldown: 2.1,
    range: 165,
    starter: false
  },
  yeolmok: {
    id: 'yeolmok',
    name: '열목어몬',
    evolvedName: '두타연용왕',
    emoji: '🐟',
    evolvedEmoji: '🐳',
    color: '#48cae4',
    evolvedColor: '#00b4d8',
    role: '부채꼴 물방울 3연사',
    desc: '두타연 1급수에 사는 열목어! 전방에 시원한 물방울 3발을 날립니다.',
    attackType: 'spread',
    baseDamage: 14,
    cooldown: 0.95,
    range: 300,
    starter: false
  }
};

const UPGRADE_POOL = [
  {
    id: 'atk_up',
    emoji: '⚔️',
    title: '양구 시래기 파워',
    desc: '파티 전체 몬스터의 공격력이 20% 증가합니다.',
    apply: (game) => { game.buffs.damageMult += 0.2; }
  },
  {
    id: 'spd_up',
    emoji: '👟',
    title: '두타연 트레킹화',
    desc: '트레이너 이동 속도가 15% 빨라집니다.',
    apply: (game) => { game.player.speed *= 1.15; }
  },
  {
    id: 'cdr_up',
    emoji: '⚡',
    title: '정중앙 기운',
    desc: '파티 몬스터의 공격 쿨타임이 12% 빨라집니다.',
    apply: (game) => { game.buffs.cooldownMult *= 0.88; }
  },
  {
    id: 'heal_up',
    emoji: '🍯',
    title: '양구 꿀사과 간식',
    desc: '체력을 40 회복하고 최대 체력이 20 증가합니다.',
    apply: (game) => {
      game.player.maxHp += 20;
      game.player.hp = Math.min(game.player.maxHp, game.player.hp + 40);
    }
  },
  {
    id: 'magnet_up',
    emoji: '🧲',
    title: '한반도섬 자석',
    desc: '경험치 구슬 및 아이템 흡수 범위가 45% 넓어집니다.',
    apply: (game) => { game.buffs.pickupRange *= 1.45; }
  },
  {
    id: 'recruit_random',
    emoji: '🔴',
    title: '양구볼 긴급 영입',
    desc: '무작위 양구 몬스터 1마리를 즉시 포획(또는 성급업)합니다!',
    apply: (game) => { game.recruitRandomMonster(); }
  }
];
