import type {
  LevelDifficulty,
  ObstacleKind,
  RobotSkinSpec,
  RunnerLevel,
  WorldDefinition,
} from '../types.js';

export const RUNNER_WORLDS: WorldDefinition[] = [
  {
    id: 1,
    slug: 'green-forest',
    name: 'Green Forest',
    themeLabel: 'Sunlit woodland trails & wooden bridges',
    difficultyLabel: 'Beginner – Easy',
    accentHex: '#228B45',
    secondaryHex: '#A3D977',
    skyTop: [0.33, 0.72, 0.95],
    skyHorizon: [0.65, 0.87, 1.0],
    fogColor: [0.62, 0.84, 0.92],
    deckColor: [0.46, 0.34, 0.22],
    laneColor: [0.64, 0.85, 0.47],
    railColor: [0.5, 0.31, 0.18],
    propPrimary: [0.08, 0.33, 0.18],
    propSecondary: [0.4, 0.66, 0.26],
    obstaclePrimary: [0.48, 0.3, 0.17],
    overheadColor: [0.13, 0.45, 0.24],
    coinColor: [1.0, 0.84, 0.22],
    coinLabel: 'Gold Coins',
  },
  {
    id: 2,
    slug: 'river-crossing',
    name: 'River Crossing',
    themeLabel: 'Timber bridges over flowing blue rivers',
    difficultyLabel: 'Easy – Normal',
    accentHex: '#087EBA',
    secondaryHex: '#39BDEB',
    skyTop: [0.28, 0.68, 0.94],
    skyHorizon: [0.62, 0.86, 0.99],
    fogColor: [0.52, 0.8, 0.93],
    deckColor: [0.5, 0.31, 0.18],
    laneColor: [0.22, 0.74, 0.92],
    railColor: [0.42, 0.25, 0.14],
    propPrimary: [0.03, 0.49, 0.73],
    propSecondary: [0.13, 0.55, 0.27],
    obstaclePrimary: [0.44, 0.28, 0.16],
    overheadColor: [0.5, 0.31, 0.18],
    coinColor: [0.22, 0.74, 0.92],
    coinLabel: 'River Gems',
  },
  {
    id: 3,
    slug: 'mountain-trail',
    name: 'Mountain Trail',
    themeLabel: 'Alpine stone paths & snow-capped peaks',
    difficultyLabel: 'Normal – Hard',
    accentHex: '#647C70',
    secondaryHex: '#A7DFFF',
    skyTop: [0.3, 0.66, 0.92],
    skyHorizon: [0.74, 0.89, 0.98],
    fogColor: [0.66, 0.8, 0.88],
    deckColor: [0.4, 0.45, 0.43],
    laneColor: [0.85, 0.92, 0.95],
    railColor: [0.48, 0.32, 0.2],
    propPrimary: [0.39, 0.49, 0.44],
    propSecondary: [0.12, 0.35, 0.22],
    obstaclePrimary: [0.42, 0.46, 0.44],
    overheadColor: [0.45, 0.3, 0.18],
    coinColor: [1.0, 0.82, 0.34],
    coinLabel: 'Amber Tokens',
  },
  {
    id: 4,
    slug: 'autumn-forest',
    name: 'Autumn Forest',
    themeLabel: 'Golden foliage & warm timber trails',
    difficultyLabel: 'Hard',
    accentHex: '#D97706',
    secondaryHex: '#FFD580',
    skyTop: [0.38, 0.7, 0.92],
    skyHorizon: [0.96, 0.82, 0.62],
    fogColor: [0.86, 0.72, 0.56],
    deckColor: [0.48, 0.32, 0.2],
    laneColor: [0.96, 0.66, 0.24],
    railColor: [0.52, 0.3, 0.16],
    propPrimary: [0.82, 0.34, 0.12],
    propSecondary: [0.94, 0.68, 0.18],
    obstaclePrimary: [0.48, 0.27, 0.14],
    overheadColor: [0.76, 0.26, 0.12],
    coinColor: [1.0, 0.8, 0.24],
    coinLabel: 'Maple Seals',
  },
  {
    id: 5,
    slug: 'tropical-paradise',
    name: 'Tropical Paradise',
    themeLabel: 'Turquoise lagoons, palms & waterfalls',
    difficultyLabel: 'Very Hard',
    accentHex: '#0EA5E9',
    secondaryHex: '#65A843',
    skyTop: [0.24, 0.72, 0.96],
    skyHorizon: [0.68, 0.92, 1.0],
    fogColor: [0.56, 0.86, 0.95],
    deckColor: [0.56, 0.44, 0.28],
    laneColor: [0.22, 0.78, 0.88],
    railColor: [0.5, 0.34, 0.2],
    propPrimary: [0.13, 0.58, 0.28],
    propSecondary: [0.22, 0.74, 0.92],
    obstaclePrimary: [0.48, 0.33, 0.19],
    overheadColor: [0.15, 0.52, 0.26],
    coinColor: [0.98, 0.88, 0.42],
    coinLabel: 'Lagoon Pearls',
  },
  {
    id: 6,
    slug: 'sky-valley',
    name: 'Sky Valley',
    themeLabel: 'Elevated cloud-kissed valley bridges',
    difficultyLabel: 'Extreme',
    accentHex: '#F59E0B',
    secondaryHex: '#65A843',
    skyTop: [0.32, 0.64, 0.92],
    skyHorizon: [1.0, 0.84, 0.56],
    fogColor: [0.82, 0.84, 0.88],
    deckColor: [0.45, 0.46, 0.42],
    laneColor: [1.0, 0.84, 0.5],
    railColor: [0.5, 0.31, 0.18],
    propPrimary: [0.39, 0.49, 0.44],
    propSecondary: [0.4, 0.66, 0.26],
    obstaclePrimary: [0.44, 0.44, 0.4],
    overheadColor: [0.52, 0.33, 0.18],
    coinColor: [0.42, 0.92, 0.76],
    coinLabel: 'Sky Crystals',
  },
];

export const ROBOT_SKINS: RobotSkinSpec[] = [
  {
    id: 'classic-blue',
    name: 'Forest Trailblazer',
    tagline: 'Breathable woodland trail gear built for rapid agile sprints.',
    costCoins: 0,
    bodyHex: '#1F3A2C',
    armorHex: '#228B45',
    accentHex: '#A3D977',
    eyeHex: '#FFD580',
    metalness: 0.14,
    roughness: 0.56,
    unlockRequirementLabel: 'Unlocked by default',
  },
  {
    id: 'cyber-silver',
    name: 'River Sprinter',
    tagline: 'Hydro-repellent coastal running kit tuned for wet river crossings.',
    costCoins: 140,
    bodyHex: '#102A3B',
    armorHex: '#087EBA',
    accentHex: '#39BDEB',
    eyeHex: '#A7DFFF',
    metalness: 0.18,
    roughness: 0.48,
    unlockRequirementLabel: '140 Coins',
  },
  {
    id: 'shadow-bot',
    name: 'Alpine Explorer',
    tagline: 'Insulated slate mountaineering shell for high-altitude ridge trails.',
    costCoins: 260,
    bodyHex: '#26302C',
    armorHex: '#647C70',
    accentHex: '#FFD580',
    eyeHex: '#A7DFFF',
    metalness: 0.15,
    roughness: 0.6,
    unlockRequirementLabel: '260 Coins',
  },
  {
    id: 'neon-purple',
    name: 'Autumn Nomad',
    tagline: 'Warm amber-leaf trailwear crafted for crisp woodland marathons.',
    costCoins: 400,
    bodyHex: '#3E2414',
    armorHex: '#D97706',
    accentHex: '#FFD580',
    eyeHex: '#FDE68A',
    metalness: 0.14,
    roughness: 0.58,
    unlockRequirementLabel: '400 Coins & Clear Level 5',
    unlockMinLevel: 5,
  },
  {
    id: 'lava-core-bot',
    name: 'Tropical Voyager',
    tagline: 'Lightweight sun-ready island runner gear with turquoise trims.',
    costCoins: 560,
    bodyHex: '#13382C',
    armorHex: '#0EA5E9',
    accentHex: '#65A843',
    eyeHex: '#FFD580',
    metalness: 0.16,
    roughness: 0.5,
    unlockRequirementLabel: '560 Coins & Clear Level 10',
    unlockMinLevel: 10,
  },
  {
    id: 'golden-elite',
    name: 'Sunrise Summit',
    tagline: 'Championship gold-trimmed mountain attire for Sky Valley masters.',
    costCoins: 800,
    bodyHex: '#29221A',
    armorHex: '#EAB308',
    accentHex: '#FFD580',
    eyeHex: '#FEF08A',
    metalness: 0.25,
    roughness: 0.42,
    unlockRequirementLabel: '800 Coins & Clear Level 20',
    unlockMinLevel: 20,
  },
];

interface LevelSeed {
  name: string;
  summary: string;
  difficulty: LevelDifficulty;
  obstaclePool: ObstacleKind[];
  targetDist: number;
  baseSpeed: number;
  maxSpeed: number;
  density: number;
  coinsGoal: number;
  movesGoal: number;
  moveType: 'jumps' | 'slides';
}

const LEVEL_SEEDS: LevelSeed[] = [
  // WORLD 1: Green Forest (1-5)
  { name: 'Woodland Gate', summary: 'Sunlit trail bridges lined with fallen trees, mossy river rocks, and ancient trunks.', difficulty: 'beginner', obstaclePool: ['low', 'tall', 'boulder', 'overhead'], targetDist: 380, baseSpeed: 23, maxSpeed: 34, density: 0.42, coinsGoal: 12, movesGoal: 4, moveType: 'jumps' },
  { name: 'Timber Path', summary: 'Duck beneath carved wooden gates and leap across fallen logs and bridge gaps.', difficulty: 'beginner', obstaclePool: ['low', 'overhead', 'moving_gate', 'bridge_gap'], targetDist: 440, baseSpeed: 25, maxSpeed: 37, density: 0.46, coinsGoal: 16, movesGoal: 4, moveType: 'slides' },
  { name: 'Canopy Sprint', summary: 'Glowing energy pylons, emerald crystal spires, and mossy timber hurdles.', difficulty: 'easy', obstaclePool: ['low', 'tall', 'overhead', 'energy_barrier', 'crystal_cluster'], targetDist: 500, baseSpeed: 26, maxSpeed: 39, density: 0.5, coinsGoal: 18, movesGoal: 5, moveType: 'jumps' },
  { name: 'Fern Hollow', summary: 'Mechanical timber gates, bridge gaps, and low woodland branch arches.', difficulty: 'easy', obstaclePool: ['moving_gate', 'overhead', 'low', 'bridge_gap', 'boulder'], targetDist: 540, baseSpeed: 27, maxSpeed: 41, density: 0.54, coinsGoal: 20, movesGoal: 5, moveType: 'slides' },
  { name: 'Emerald Clearing', summary: 'Fast-paced woodland finale featuring crystals, energy gates, and rolling wheels.', difficulty: 'easy', obstaclePool: ['low', 'tall', 'overhead', 'moving_gate', 'crystal_cluster', 'energy_barrier'], targetDist: 620, baseSpeed: 29, maxSpeed: 44, density: 0.58, coinsGoal: 24, movesGoal: 6, moveType: 'jumps' },

  // WORLD 2: River Crossing (6-10)
  { name: 'Riverbank Bridge', summary: 'Cross wide wooden plank bridges speckled with river boulders and bridge gaps.', difficulty: 'easy', obstaclePool: ['low', 'boulder', 'gear', 'bridge_gap'], targetDist: 640, baseSpeed: 28, maxSpeed: 43, density: 0.56, coinsGoal: 22, movesGoal: 6, moveType: 'jumps' },
  { name: 'Cascade Falls', summary: 'Mist-sprayed timber decks with turquoise energy gates and rolling waterwheels.', difficulty: 'normal', obstaclePool: ['gear', 'overhead', 'moving_gate', 'energy_barrier'], targetDist: 700, baseSpeed: 30, maxSpeed: 46, density: 0.6, coinsGoal: 24, movesGoal: 6, moveType: 'slides' },
  { name: 'Rapids Run', summary: 'Weave past mossy river stones, glowing crystals, and wooden archways.', difficulty: 'normal', obstaclePool: ['moving_gate', 'boulder', 'overhead', 'crystal_cluster', 'low'], targetDist: 740, baseSpeed: 31, maxSpeed: 47, density: 0.64, coinsGoal: 26, movesGoal: 7, moveType: 'slides' },
  { name: 'Waterwheel Span', summary: 'Turning timber wheels, broken bridge spans, and stacked logs along the bend.', difficulty: 'normal', obstaclePool: ['gear', 'low', 'tall', 'bridge_gap', 'moving_gate'], targetDist: 790, baseSpeed: 32, maxSpeed: 49, density: 0.66, coinsGoal: 28, movesGoal: 7, moveType: 'jumps' },
  { name: 'Delta Crest', summary: 'High-speed river finale across crystals, energy barriers, and rushing rapids.', difficulty: 'normal', obstaclePool: ['gear', 'overhead', 'moving_gate', 'energy_barrier', 'crystal_cluster', 'boulder'], targetDist: 860, baseSpeed: 33, maxSpeed: 52, density: 0.7, coinsGoal: 32, movesGoal: 8, moveType: 'jumps' },

  // WORLD 3: Mountain Trail (11-15)
  { name: 'Alpine Ridge', summary: 'Rocky mountain climb with crystal formations, timber gates, and pine trunks.', difficulty: 'normal', obstaclePool: ['moving_gate', 'overhead', 'low', 'crystal_cluster'], targetDist: 820, baseSpeed: 32, maxSpeed: 50, density: 0.66, coinsGoal: 28, movesGoal: 7, moveType: 'slides' },
  { name: 'Granite Switchback', summary: 'Weathered mountain rocks, rolling wheels, and exposed alpine bridge gaps.', difficulty: 'normal', obstaclePool: ['low', 'gear', 'boulder', 'bridge_gap'], targetDist: 880, baseSpeed: 33, maxSpeed: 52, density: 0.68, coinsGoal: 30, movesGoal: 8, moveType: 'jumps' },
  { name: 'Pine Gorge', summary: 'Narrow mountain trestles guarded by energy pylons and tall pine trunks.', difficulty: 'hard', obstaclePool: ['moving_gate', 'tall', 'overhead', 'energy_barrier'], targetDist: 920, baseSpeed: 35, maxSpeed: 54, density: 0.72, coinsGoal: 32, movesGoal: 8, moveType: 'slides' },
  { name: 'Glacier Overlook', summary: 'Crisp highland sprint past violet crystal spires and wooden barrier gates.', difficulty: 'hard', obstaclePool: ['gear', 'moving_gate', 'overhead', 'crystal_cluster', 'bridge_gap'], targetDist: 970, baseSpeed: 36, maxSpeed: 56, density: 0.74, coinsGoal: 34, movesGoal: 9, moveType: 'jumps' },
  { name: 'Summit Ascent', summary: 'High-velocity ridge run blending rocks, energy gates, and crystal clusters.', difficulty: 'hard', obstaclePool: ['gear', 'moving_gate', 'boulder', 'overhead', 'energy_barrier', 'crystal_cluster'], targetDist: 1040, baseSpeed: 37, maxSpeed: 58, density: 0.76, coinsGoal: 38, movesGoal: 9, moveType: 'slides' },

  // WORLD 4: Autumn Forest (16-20)
  { name: 'Maple Grove', summary: 'Golden afternoon sunlight across sandstone rocks, fallen trunks, and crystals.', difficulty: 'hard', obstaclePool: ['boulder', 'low', 'tall', 'crystal_cluster'], targetDist: 960, baseSpeed: 35, maxSpeed: 55, density: 0.72, coinsGoal: 32, movesGoal: 8, moveType: 'jumps' },
  { name: 'Amber Canopy', summary: 'Leaf-strewn timber bridges with broken plank gaps and swinging wood arches.', difficulty: 'hard', obstaclePool: ['boulder', 'moving_gate', 'overhead', 'bridge_gap'], targetDist: 1020, baseSpeed: 36, maxSpeed: 57, density: 0.75, coinsGoal: 34, movesGoal: 9, moveType: 'slides' },
  { name: 'Harvest Hollow', summary: 'Mechanical wheels, turquoise barriers, and weathered woodland logs in amber haze.', difficulty: 'hard', obstaclePool: ['boulder', 'gear', 'overhead', 'energy_barrier', 'low'], targetDist: 1080, baseSpeed: 38, maxSpeed: 59, density: 0.78, coinsGoal: 36, movesGoal: 9, moveType: 'jumps' },
  { name: 'Crimson Woods', summary: 'Fast slalom past maple trunks, amber crystals, and rolling timber gates.', difficulty: 'hard', obstaclePool: ['boulder', 'moving_gate', 'gear', 'tall', 'crystal_cluster'], targetDist: 1140, baseSpeed: 39, maxSpeed: 60, density: 0.8, coinsGoal: 40, movesGoal: 10, moveType: 'slides' },
  { name: 'Sunset Ridge', summary: 'Golden-hour endurance sprint with bridge gaps and shimmering energy pylons.', difficulty: 'hard', obstaclePool: ['boulder', 'moving_gate', 'gear', 'overhead', 'bridge_gap', 'energy_barrier'], targetDist: 1200, baseSpeed: 40, maxSpeed: 62, density: 0.82, coinsGoal: 44, movesGoal: 10, moveType: 'jumps' },

  // WORLD 5: Tropical Paradise (21-25)
  { name: 'Palm Lagoon', summary: 'Run across driftwood bridges framed by swaying palms, stones, and bridge gaps.', difficulty: 'very-hard', obstaclePool: ['low', 'tall', 'overhead', 'bridge_gap', 'boulder'], targetDist: 1100, baseSpeed: 38, maxSpeed: 59, density: 0.78, coinsGoal: 36, movesGoal: 9, moveType: 'slides' },
  { name: 'Turquoise Reef', summary: 'Crystal-clear lagoon crossings with glowing turquoise shields and bamboo arches.', difficulty: 'very-hard', obstaclePool: ['moving_gate', 'tall', 'overhead', 'energy_barrier'], targetDist: 1160, baseSpeed: 40, maxSpeed: 61, density: 0.8, coinsGoal: 38, movesGoal: 10, moveType: 'jumps' },
  { name: 'Waterfall Cove', summary: 'Cascading jungle falls with amethyst crystal reefs and rolling log gears.', difficulty: 'very-hard', obstaclePool: ['gear', 'overhead', 'moving_gate', 'crystal_cluster'], targetDist: 1220, baseSpeed: 41, maxSpeed: 63, density: 0.83, coinsGoal: 42, movesGoal: 10, moveType: 'slides' },
  { name: 'Hibiscus Trail', summary: 'Coastal cliff boulders, broken pier spans, and moving wooden gates at speed.', difficulty: 'very-hard', obstaclePool: ['boulder', 'gear', 'low', 'moving_gate', 'bridge_gap'], targetDist: 1280, baseSpeed: 42, maxSpeed: 65, density: 0.86, coinsGoal: 46, movesGoal: 11, moveType: 'jumps' },
  { name: 'Island Zenith', summary: 'Peak tropical velocity across turquoise barriers, crystals, and timber spans.', difficulty: 'very-hard', obstaclePool: ['boulder', 'gear', 'moving_gate', 'overhead', 'energy_barrier', 'crystal_cluster'], targetDist: 1350, baseSpeed: 43, maxSpeed: 67, density: 0.88, coinsGoal: 50, movesGoal: 11, moveType: 'slides' },

  // WORLD 6: Sky Valley (26-30)
  { name: 'Cloudwalk Bridge', summary: 'Elevated stone-and-timber span with alpine chasms and energy pylons.', difficulty: 'extreme', obstaclePool: ['moving_gate', 'gear', 'overhead', 'bridge_gap', 'energy_barrier'], targetDist: 1260, baseSpeed: 42, maxSpeed: 65, density: 0.85, coinsGoal: 44, movesGoal: 10, moveType: 'jumps' },
  { name: 'Dawn Waterfall', summary: 'Sunrise rays piercing crystal clusters and cascading sky valley cliffs.', difficulty: 'extreme', obstaclePool: ['moving_gate', 'tall', 'boulder', 'overhead', 'crystal_cluster'], targetDist: 1320, baseSpeed: 43, maxSpeed: 67, density: 0.88, coinsGoal: 48, movesGoal: 11, moveType: 'slides' },
  { name: 'Highland Overpass', summary: 'Rolling stone boulders, spinning wheels, and broken skyway gaps.', difficulty: 'extreme', obstaclePool: ['gear', 'boulder', 'moving_gate', 'overhead', 'bridge_gap'], targetDist: 1380, baseSpeed: 44, maxSpeed: 69, density: 0.9, coinsGoal: 52, movesGoal: 12, moveType: 'jumps' },
  { name: 'Sunburst Canyon', summary: 'Maximum-pace run threading crystal clusters, energy gates, and mountain arches.', difficulty: 'extreme', obstaclePool: ['gear', 'boulder', 'moving_gate', 'overhead', 'energy_barrier', 'crystal_cluster'], targetDist: 1450, baseSpeed: 45, maxSpeed: 71, density: 0.92, coinsGoal: 56, movesGoal: 12, moveType: 'slides' },
  { name: 'The Last Horizon', summary: 'Ultimate 30th-level sprint featuring every obstacle across Sky Valley.', difficulty: 'extreme', obstaclePool: ['gear', 'boulder', 'moving_gate', 'overhead', 'tall', 'low', 'energy_barrier', 'crystal_cluster', 'bridge_gap'], targetDist: 1600, baseSpeed: 46, maxSpeed: 74, density: 0.95, coinsGoal: 65, movesGoal: 14, moveType: 'jumps' },
];

export const RUNNER_LEVELS: RunnerLevel[] = LEVEL_SEEDS.map((seed, idx) => {
  const id = idx + 1;
  const worldIdx = Math.floor(idx / 5);
  const world = RUNNER_WORLDS[worldIdx];
  const orderInWorld = (idx % 5) + 1;

  const star1 = seed.targetDist + 200;
  const star2 = Math.round(star1 * 1.45);
  const star3 = Math.round(star1 * 2.0);

  return {
    id,
    name: seed.name,
    worldId: world.id,
    worldSlug: world.slug,
    orderInWorld,
    summary: seed.summary,
    difficulty: seed.difficulty,
    environmentId: world.slug,
    obstaclePool: seed.obstaclePool,
    obstacleDensity: seed.density,
    baseSpeed: seed.baseSpeed,
    maxSpeed: seed.maxSpeed,
    speedRamp: 0.4 + worldIdx * 0.08 + orderInWorld * 0.02,
    collectibleDensity: Math.max(0.55, 1.0 - worldIdx * 0.06),
    targetDistance: seed.targetDist,
    starThresholds: [star1, star2, star3],
    missions: [
      { id: `l${id}-dist`, type: 'distance', label: `Run ${seed.targetDist}m`, target: seed.targetDist },
      { id: `l${id}-coins`, type: 'coins', label: `Collect ${seed.coinsGoal} ${world.coinLabel}`, target: seed.coinsGoal },
      {
        id: `l${id}-move`,
        type: seed.moveType,
        label: seed.moveType === 'jumps' ? `Jump ${seed.movesGoal} hazards` : `Slide ${seed.movesGoal} gates`,
        target: seed.movesGoal,
      },
    ],
    rewards: {
      xp: 90 + id * 18,
      bonusCoins: 25 + id * 5,
      achievementId:
        id === 5
          ? 'world-1-clear'
          : id === 10
            ? 'world-2-clear'
            : id === 15
              ? 'world-3-clear'
              : id === 20
                ? 'world-4-clear'
                : id === 25
                  ? 'world-5-clear'
                  : id === 30
                    ? 'omega-champion'
                    : undefined,
    },
  };
});

export function getLevelsByWorld(worldId: number): RunnerLevel[] {
  return RUNNER_LEVELS.filter((l) => l.worldId === worldId);
}
