export type GameEngine = 'babylonjs' | 'threejs' | 'phaser3' | 'html5' | 'unity-webgl';

export type GameDimension = '2d' | '3d';

export type PlayerMode = 'singleplayer' | 'multiplayer' | 'both';

export type GameStatus = 'draft' | 'published' | 'archived' | 'maintenance';

export type UserRole = 'player' | 'developer' | 'admin';

export type GraphicsQuality = 'low' | 'medium' | 'high';

export type GraphicsBackend = 'webgl2' | 'webgpu';

export interface ControlBinding {
  action: string;
  keys: string[];
  touchLabel?: string;
}

export interface MultiplayerConfig {
  roomName: string;
  minPlayers: number;
  maxPlayers: number;
  supportsPrivateRooms: boolean;
  supportsMatchmaking: boolean;
  tickRateHz: number;
  matchDurationSeconds: number;
}

export interface LaunchConfig {
  entryModule?: string;
  iframeUrl?: string;
  allowFullscreen: boolean;
  aspectRatio?: string;
  recommendedBackend?: GraphicsBackend;
  supportsWebGPU?: boolean;
  sandboxPermissions?: string[];
}

export interface GameRegistryEntry {
  id: string;
  title: string;
  slug: string;
  shortDescription: string;
  description: string;
  instructions: string;
  thumbnail: string;
  bannerImage?: string;
  engine: GameEngine;
  gameType: GameDimension;
  playerMode: PlayerMode;
  launchConfig: LaunchConfig;
  assetLocation: string;
  controls: ControlBinding[];
  categories: string[];
  primaryCategory: string;
  supportedDevices: ('desktop' | 'mobile' | 'tablet')[];
  multiplayerConfig?: MultiplayerConfig;
  version: string;
  status: GameStatus;
  featured?: boolean;
  trending?: boolean;
  rating: number;
  playCount: number;
  createdAt: string;
}

export interface CategorySummary {
  id: string;
  name: string;
  slug: string;
  description: string;
  icon: string;
  gameCount?: number;
}

export interface UserProfile {
  id: string;
  email: string;
  username: string;
  displayName: string;
  avatarUrl: string | null;
  role: UserRole;
  createdAt: string;
  stats: {
    gamesPlayed: number;
    totalPlaytimeSeconds: number;
    multiplayerMatches: number;
    multiplayerWins: number;
    bestScore: number;
  };
}

export interface LeaderboardEntry {
  rank: number;
  userId: string;
  username: string;
  avatarUrl: string | null;
  gameId: string;
  gameTitle: string;
  gameSlug: string;
  score: number;
  verified: boolean;
  achievedAt: string;
}

export interface AchievementItem {
  id: string;
  code: string;
  title: string;
  description: string;
  icon: string;
  points: number;
  unlockedAt?: string;
}

export interface GameSessionRecord {
  id: string;
  userId: string;
  gameId: string;
  gameSlug: string;
  gameTitle: string;
  gameThumbnail: string;
  startedAt: string;
  endedAt?: string;
  durationSeconds: number;
  score?: number;
}

export interface RoomSummary {
  roomId: string;
  roomCode: string;
  gameSlug: string;
  hostUsername: string;
  isPrivate: boolean;
  status: 'waiting' | 'in_progress' | 'finished';
  playerCount: number;
  maxPlayers: number;
  createdAt: string;
}

export interface DeveloperSubmission {
  id: string;
  developerName: string;
  developerEmail: string;
  gameTitle: string;
  gameSlug: string;
  engine: GameEngine;
  assetUrl: string;
  licenseType: string;
  status: 'pending' | 'approved' | 'rejected';
  notes?: string;
  submittedAt: string;
}

export interface AdminAnalytics {
  totalUsers: number;
  totalGames: number;
  publishedGames: number;
  totalSessions: number;
  activePlayers: number;
  activeMultiplayerRooms: number;
  popularGames: Array<{
    id: string;
    title: string;
    slug: string;
    playCount: number;
    rating: number;
  }>;
  recentRooms: RoomSummary[];
}

export type HeroButtonIcon = 'play' | 'gamepad' | 'compass' | 'sparkles' | 'zap' | 'trophy';
export type HeroButtonStyle = '3d-extruded' | 'metallic' | 'outline';
export type HeroButtonSize = 'md' | 'lg' | 'xl';
export type HeroHeightPreset = 'compact' | 'standard' | 'cinematic' | 'fullscreen';
export type HeroAlignment = 'left' | 'center' | 'right';
export type HeroVerticalPosition = 'top' | 'center' | 'bottom';
export type HeroHeadingSize = 'md' | 'lg' | 'xl';
export type HeroDestinationType = 'internal' | 'external';

export interface HeroButtonConfig {
  enabled: boolean;
  label: string;
  icon: HeroButtonIcon;
  destinationType: HeroDestinationType;
  destination: string;
  openInNewTab: boolean;
}

export interface HomepageHeroConfig {
  id: string;
  isEnabled: boolean;
  eyebrowText: string;
  headingLine1: string;
  headingLine2: string;
  highlightedText: string;
  description: string;
  supportingText: string;
  desktopBackgroundImage: string;
  mobileBackgroundImage: string;
  backgroundPositionX: number;
  backgroundPositionY: number;
  backgroundZoom: number;
  overlayOpacity: number;
  vignetteIntensity: number;
  bottomFadeOpacity: number;
  heroHeight: HeroHeightPreset;
  headingSize: HeroHeadingSize;
  contentAlignment: HeroAlignment;
  contentVerticalPosition: HeroVerticalPosition;
  headingMaxWidth: number;
  descriptionMaxWidth: number;
  buttonStyle: HeroButtonStyle;
  buttonSize: HeroButtonSize;
  buttonSpacing: number;
  primaryColor: string;
  primaryButton: HeroButtonConfig;
  secondaryButton: HeroButtonConfig;
  createdAt: string;
  updatedAt: string;
  publishedAt: string | null;
}

export interface HomepageHeroRevision {
  id: string;
  config: HomepageHeroConfig;
  savedAt: string;
  savedBy: string;
  note?: string;
}

export interface UploadedMediaAsset {
  filename: string;
  url: string;
  mimeType: string;
  sizeBytes: number;
  uploadedAt: string;
}

export interface HomepageHeroAdminState {
  draft: HomepageHeroConfig;
  published: HomepageHeroConfig | null;
  revisions: HomepageHeroRevision[];
  mediaLibrary: UploadedMediaAsset[];
}

export function createDefaultHomepageHeroConfig(nowIso = new Date().toISOString()): HomepageHeroConfig {
  return {
    id: 'hero-homepage-default',
    isEnabled: true,
    eyebrowText: 'THE ULTIMATE GAMING DESTINATION',
    headingLine1: 'LEVEL UP YOUR',
    headingLine2: 'GAMING EXPERIENCE',
    highlightedText: 'GAMING EXPERIENCE',
    description:
      'Discover immersive worlds, challenge your skills, and play incredible 2D and 3D games — all in one place.',
    supportingText: '',
    desktopBackgroundImage: '/hero/playgrid-hero-desktop.png',
    mobileBackgroundImage: '/hero/playgrid-hero-mobile.png',
    backgroundPositionX: 50,
    backgroundPositionY: 42,
    backgroundZoom: 1.06,
    overlayOpacity: 0.5,
    vignetteIntensity: 0.78,
    bottomFadeOpacity: 1,
    heroHeight: 'cinematic',
    headingSize: 'xl',
    contentAlignment: 'center',
    contentVerticalPosition: 'center',
    headingMaxWidth: 920,
    descriptionMaxWidth: 640,
    buttonStyle: '3d-extruded',
    buttonSize: 'lg',
    buttonSpacing: 16,
    primaryColor: '#6E3218',
    primaryButton: {
      enabled: true,
      label: 'PLAY NOW',
      icon: 'play',
      destinationType: 'internal',
      destination: '/games',
      openInNewTab: false,
    },
    secondaryButton: {
      enabled: true,
      label: 'EXPLORE GAMES',
      icon: 'compass',
      destinationType: 'internal',
      destination: '/#explore-games',
      openInNewTab: false,
    },
    createdAt: nowIso,
    updatedAt: nowIso,
    publishedAt: nowIso,
  };
}

export type PopularLayoutPreset = 'swiss-editorial' | 'cinematic-split' | 'gallery-asymmetric';
export type PopularSpacingPreset = 'compact' | 'editorial' | 'spacious';
export type PopularFeaturedSize = 'lg' | 'xl';
export type PopularAspectPreset = '16/10' | '16/9' | '4/3';
export type PopularAnimationIntensity = 'minimal' | 'cinematic' | 'dynamic';
export type PopularHoverStyle = 'subtle-lift' | 'copper-glow' | 'depth-tilt';

export interface PopularRightNowGameItem {
  gameId: string;
  gameSlug: string;
  enabled: boolean;
  isFeatured: boolean;
  badgeLabel: string;
  customThumbnailDesktop: string;
  customThumbnailMobile: string;
  focalX: number;
  focalY: number;
  altText: string;
}

export interface HomepagePopularConfig {
  id: string;
  isEnabled: boolean;
  eyebrowText: string;
  heading: string;
  supportingText: string;
  viewAllLabel: string;
  viewAllHref: string;
  layoutPreset: PopularLayoutPreset;
  spacingPreset: PopularSpacingPreset;
  featuredSize: PopularFeaturedSize;
  secondaryAspect: PopularAspectPreset;
  animationIntensity: PopularAnimationIntensity;
  enableParallax: boolean;
  hoverEffect: PopularHoverStyle;
  items: PopularRightNowGameItem[];
  createdAt: string;
  updatedAt: string;
  publishedAt: string | null;
}

export interface HomepagePopularRevision {
  id: string;
  config: HomepagePopularConfig;
  savedAt: string;
  savedBy: string;
  note?: string;
}

export interface HomepagePopularAdminState {
  draft: HomepagePopularConfig;
  published: HomepagePopularConfig | null;
  revisions: HomepagePopularRevision[];
  mediaLibrary: UploadedMediaAsset[];
}

export function createDefaultHomepagePopularConfig(
  games: GameRegistryEntry[] = [],
  nowIso = new Date().toISOString()
): HomepagePopularConfig {
  const candidates = games
    .filter((g) => g.status === 'published')
    .sort((a, b) => {
      const scoreA = (a.trending ? 100000 : 0) + (a.featured ? 50000 : 0) + a.playCount;
      const scoreB = (b.trending ? 100000 : 0) + (b.featured ? 50000 : 0) + b.playCount;
      return scoreB - scoreA;
    })
    .slice(0, 5);

  const items: PopularRightNowGameItem[] = candidates.map((g, idx) => ({
    gameId: g.id,
    gameSlug: g.slug,
    enabled: true,
    isFeatured: idx === 0,
    badgeLabel: idx === 0 ? 'FEATURED' : g.trending ? 'TRENDING' : '',
    customThumbnailDesktop: '',
    customThumbnailMobile: '',
    focalX: 50,
    focalY: 45,
    altText: `${g.title} — ${g.primaryCategory.replace('-', ' ')} key art`,
  }));

  return {
    id: 'popular-homepage-default',
    isEnabled: true,
    eyebrowText: 'DISCOVER YOUR NEXT GAME',
    heading: 'Popular Right Now.',
    supportingText: 'Curated worlds with high-craft 3D key art and instant browser play.',
    viewAllLabel: 'View All Games',
    viewAllHref: '/games?sort=popular',
    layoutPreset: 'swiss-editorial',
    spacingPreset: 'editorial',
    featuredSize: 'xl',
    secondaryAspect: '16/10',
    animationIntensity: 'cinematic',
    enableParallax: true,
    hoverEffect: 'depth-tilt',
    items,
    createdAt: nowIso,
    updatedAt: nowIso,
    publishedAt: nowIso,
  };
}

export type CategoryExplorerLayoutPreset = 'swiss-editorial' | 'bento-asymmetric' | 'gallery-grid';
export type CategoryExplorerSpacingPreset = 'compact' | 'editorial' | 'spacious';
export type CategoryExplorerBackgroundPreset = 'obsidian' | 'slate-dark' | 'gradient-subtle';
export type CategoryExplorerCardSize = 'md' | 'lg' | 'xl';
export type CategoryExplorerCardSpacing = 'tight' | 'editorial' | 'airy';
export type CategoryExplorerAnimationIntensity = 'minimal' | 'cinematic' | 'dynamic';
export type CategoryExplorerCopperIntensity = 'subtle' | 'balanced' | 'bold';
export type CategoryExplorerShadowIntensity = 'subtle' | 'balanced' | 'dramatic';

export interface CategoryExplorerItem {
  categorySlug: string;
  enabled: boolean;
  featuredSlot: boolean;
  customName: string;
  customDescription: string;
  destination: string;
  customIllustration: string;
  imagePositionX: number;
  imagePositionY: number;
  imageScale: number;
  altText: string;
}

export interface HomepageCategoriesConfig {
  id: string;
  isEnabled: boolean;
  eyebrowText: string;
  heading: string;
  description: string;
  viewAllLabel: string;
  viewAllHref: string;
  sectionSpacing: CategoryExplorerSpacingPreset;
  layoutPreset: CategoryExplorerLayoutPreset;
  backgroundStyle: CategoryExplorerBackgroundPreset;
  cardSize: CategoryExplorerCardSize;
  cardSpacing: CategoryExplorerCardSpacing;
  columnsDesktop: 3 | 4;
  animationIntensity: CategoryExplorerAnimationIntensity;
  enableHoverAnimation: boolean;
  enableFallingReveal: boolean;
  copperAccentIntensity: CategoryExplorerCopperIntensity;
  wheelRadiusDesktop: number;
  cardWidthDesktop: number;
  cardHeightDesktop: number;
  rotationSpeed: number;
  autoRotate: boolean;
  shadowIntensity: CategoryExplorerShadowIntensity;
  perspectiveDepth: number;
  items: CategoryExplorerItem[];
  createdAt: string;
  updatedAt: string;
  publishedAt: string | null;
}

export interface HomepageCategoriesRevision {
  id: string;
  config: HomepageCategoriesConfig;
  savedAt: string;
  savedBy: string;
  note?: string;
}

export interface HomepageCategoriesAdminState {
  draft: HomepageCategoriesConfig;
  published: HomepageCategoriesConfig | null;
  revisions: HomepageCategoriesRevision[];
  mediaLibrary: UploadedMediaAsset[];
}

const DEFAULT_CATEGORY_EXPLORER_ORDER = [
  'arcade',
  'racing',
  'puzzle',
  'adventure',
  '3d-games',
  'multiplayer',
  'action',
  'sports',
  'simulation',
  'shooting',
  'casual-games',
];

export function createDefaultHomepageCategoriesConfig(
  categories: CategorySummary[] = [],
  games: GameRegistryEntry[] = [],
  nowIso = new Date().toISOString()
): HomepageCategoriesConfig {
  const counts = new Map<string, number>();
  for (const g of games) {
    if (g.status !== 'published') continue;
    for (const c of g.categories) {
      counts.set(c, (counts.get(c) ?? 0) + 1);
    }
  }

  const orderedCats = [
    ...DEFAULT_CATEGORY_EXPLORER_ORDER.map((slug) => categories.find((c) => c.slug === slug)).filter(
      (c): c is CategorySummary => Boolean(c)
    ),
    ...categories.filter((c) => !DEFAULT_CATEGORY_EXPLORER_ORDER.includes(c.slug)),
  ];

  const nonEmptyCats = orderedCats.filter((c) => {
    const computed = counts.get(c.slug);
    const count = computed ?? c.gameCount ?? 0;
    return games.length === 0 ? count !== 0 : count > 0;
  });

  const items: CategoryExplorerItem[] = nonEmptyCats.map((cat, idx) => ({
    categorySlug: cat.slug,
    enabled: true,
    featuredSlot: idx === 0 || idx === 1,
    customName: '',
    customDescription: '',
    destination: `/category/${cat.slug}`,
    customIllustration: '',
    imagePositionX: 50,
    imagePositionY: 50,
    imageScale: 1,
    altText: `${cat.name} stylized 3D game category illustration`,
  }));

  return {
    id: 'categories-homepage-default',
    isEnabled: true,
    eyebrowText: 'EXPLORE YOUR PLAYSTYLE',
    heading: 'Find Your Kind of Fun.',
    description: 'Pick a world. Find your next favorite game.',
    viewAllLabel: 'View All Categories',
    viewAllHref: '/games',
    sectionSpacing: 'editorial',
    layoutPreset: 'swiss-editorial',
    backgroundStyle: 'obsidian',
    cardSize: 'lg',
    cardSpacing: 'editorial',
    columnsDesktop: 3,
    animationIntensity: 'cinematic',
    enableHoverAnimation: true,
    enableFallingReveal: true,
    copperAccentIntensity: 'balanced',
    wheelRadiusDesktop: 598,
    cardWidthDesktop: 316,
    cardHeightDesktop: 392,
    rotationSpeed: 9,
    autoRotate: false,
    shadowIntensity: 'balanced',
    perspectiveDepth: 1180,
    items,
    createdAt: nowIso,
    updatedAt: nowIso,
    publishedAt: nowIso,
  };
}
