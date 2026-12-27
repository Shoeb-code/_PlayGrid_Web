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

export type PlayFriendsLayoutStyle = 'split-lobby' | 'reversed-lobby';
export type PlayFriendsAnimationIntensity = 'minimal' | 'subtle' | 'dynamic';
export type PlayFriendsSpacingPreset = 'compact' | 'editorial' | 'spacious';
export type PlayFriendsPanelSpacing = 'tight' | 'balanced' | 'airy';
export type PlayFriendsBackgroundStyle = 'obsidian' | 'slate-dark' | 'gradient-subtle';
export type PlayFriendsCardSurfaceStyle = 'metallic-dark' | 'obsidian-matte';
export type PlayFriendsCopperIntensity = 'subtle' | 'balanced' | 'bold';
export type PlayFriendsGameSource = 'multiplayer-catalog' | 'all-published';

export interface PlayFriendsCreatePanelConfig {
  visible: boolean;
  heading: string;
  description: string;
  illustration: string;
  buttonLabel: string;
  gameSource: PlayFriendsGameSource;
}

export interface PlayFriendsJoinPanelConfig {
  visible: boolean;
  heading: string;
  description: string;
  illustration: string;
  placeholder: string;
  buttonLabel: string;
}

export interface HomepagePlayFriendsConfig {
  id: string;
  isEnabled: boolean;
  eyebrowText: string;
  heading: string;
  description: string;
  showTrophyIcon: boolean;
  layoutStyle: PlayFriendsLayoutStyle;
  characterAsset: string;
  controllerAsset: string;
  desktopIllustration: string;
  mobileIllustration: string;
  illustrationPositionX: number;
  illustrationPositionY: number;
  enableAnimations: boolean;
  animationIntensity: PlayFriendsAnimationIntensity;
  createPanel: PlayFriendsCreatePanelConfig;
  joinPanel: PlayFriendsJoinPanelConfig;
  sectionSpacing: PlayFriendsSpacingPreset;
  panelSpacing: PlayFriendsPanelSpacing;
  backgroundStyle: PlayFriendsBackgroundStyle;
  cardSurfaceStyle: PlayFriendsCardSurfaceStyle;
  copperAccentIntensity: PlayFriendsCopperIntensity;
  showGamesShowcase: boolean;
  createdAt: string;
  updatedAt: string;
  publishedAt: string | null;
}

export interface HomepagePlayFriendsRevision {
  id: string;
  config: HomepagePlayFriendsConfig;
  savedAt: string;
  savedBy: string;
  note?: string;
}

export interface HomepagePlayFriendsAdminState {
  draft: HomepagePlayFriendsConfig;
  published: HomepagePlayFriendsConfig | null;
  revisions: HomepagePlayFriendsRevision[];
  mediaLibrary: UploadedMediaAsset[];
}

export function createDefaultHomepagePlayFriendsConfig(
  nowIso = new Date().toISOString()
): HomepagePlayFriendsConfig {
  return {
    id: 'play-friends-homepage-default',
    isEnabled: true,
    eyebrowText: 'BETTER TOGETHER',
    heading: 'Play With Friends.',
    description:
      'Great games are even better together. Create a room, invite your friends, and let the fun begin.',
    showTrophyIcon: true,
    layoutStyle: 'split-lobby',
    characterAsset: '/multiplayer/friends-characters-desktop.webp',
    controllerAsset: '/multiplayer/friends-controller.webp',
    desktopIllustration: '/multiplayer/friends-characters-desktop.webp',
    mobileIllustration: '/multiplayer/friends-characters-mobile.webp',
    illustrationPositionX: 50,
    illustrationPositionY: 50,
    enableAnimations: true,
    animationIntensity: 'subtle',
    createPanel: {
      visible: true,
      heading: 'Create a Room',
      description: 'Start your own game room and invite your friends.',
      illustration: '/multiplayer/create-room-3d.webp',
      buttonLabel: 'Create Room',
      gameSource: 'multiplayer-catalog',
    },
    joinPanel: {
      visible: true,
      heading: 'Join a Room',
      description: 'Have a room code? Enter it and join your friends.',
      illustration: '/multiplayer/join-room-3d.webp',
      placeholder: 'E.G. K7M4P2',
      buttonLabel: 'Join Room',
    },
    sectionSpacing: 'editorial',
    panelSpacing: 'balanced',
    backgroundStyle: 'obsidian',
    cardSurfaceStyle: 'metallic-dark',
    copperAccentIntensity: 'balanced',
    showGamesShowcase: true,
    createdAt: nowIso,
    updatedAt: nowIso,
    publishedAt: nowIso,
  };
}

export type RelaxLayoutStyle = 'editorial-left' | 'editorial-right';
export type RelaxAnimationIntensity = 'minimal' | 'calm' | 'lively';
export type RelaxSpacingPreset = 'compact' | 'editorial' | 'spacious';
export type RelaxCardSpacing = 'tight' | 'balanced' | 'airy';
export type RelaxCardSize = 'compact' | 'standard' | 'relaxed';
export type RelaxIllustrationSize = 'compact' | 'standard' | 'large';
export type RelaxBackgroundStyle = 'obsidian' | 'slate-dark' | 'gradient-subtle';
export type RelaxCopperIntensity = 'subtle' | 'balanced' | 'bold';

export interface RelaxShortcutItem {
  id: string;
  enabled: boolean;
  kind: 'category' | 'game';
  targetSlug: string;
  customTitle: string;
  customDescription: string;
  destination: string;
  illustration: string;
}

export interface HomepageRelaxConfig {
  id: string;
  isEnabled: boolean;
  eyebrowText: string;
  heading: string;
  headingHighlight: string;
  description: string;
  ctaLabel: string;
  ctaHref: string;
  showCoffeeBadge: boolean;
  layoutStyle: RelaxLayoutStyle;
  backgroundStyle: RelaxBackgroundStyle;
  sectionSpacing: RelaxSpacingPreset;
  desktopIllustration: string;
  mobileIllustration: string;
  controllerIllustration: string;
  imagePositionX: number;
  imagePositionY: number;
  illustrationSize: RelaxIllustrationSize;
  altText: string;
  enableAnimations: boolean;
  animationIntensity: RelaxAnimationIntensity;
  cardSize: RelaxCardSize;
  cardSpacing: RelaxCardSpacing;
  copperAccentIntensity: RelaxCopperIntensity;
  showEasygoingShowcase: boolean;
  shortcuts: RelaxShortcutItem[];
  createdAt: string;
  updatedAt: string;
  publishedAt: string | null;
}

export interface HomepageRelaxRevision {
  id: string;
  config: HomepageRelaxConfig;
  savedAt: string;
  savedBy: string;
  note?: string;
}

export interface HomepageRelaxAdminState {
  draft: HomepageRelaxConfig;
  published: HomepageRelaxConfig | null;
  revisions: HomepageRelaxRevision[];
  mediaLibrary: UploadedMediaAsset[];
}

export function createDefaultHomepageRelaxConfig(
  nowIso = new Date().toISOString()
): HomepageRelaxConfig {
  return {
    id: 'relax-homepage-default',
    isEnabled: true,
    eyebrowText: 'YOUR MOMENT TO UNWIND',
    heading: 'Need a Little Break?',
    headingHighlight: 'Little Break?',
    description:
      'Slow down, play something simple, and enjoy a little moment just for yourself.',
    ctaLabel: 'Explore Relaxing Games',
    ctaHref: '/games?category=casual-games',
    showCoffeeBadge: true,
    layoutStyle: 'editorial-left',
    backgroundStyle: 'obsidian',
    sectionSpacing: 'editorial',
    desktopIllustration: '/relax/relax-lounge-desktop.webp',
    mobileIllustration: '/relax/relax-lounge-mobile.webp',
    controllerIllustration: '/relax/relax-controller.webp',
    imagePositionX: 50,
    imagePositionY: 50,
    illustrationSize: 'large',
    altText: 'Cozy 3D miniature gaming lounge with relaxing mascot, beanbag, and warm studio light',
    enableAnimations: true,
    animationIntensity: 'calm',
    cardSize: 'standard',
    cardSpacing: 'balanced',
    copperAccentIntensity: 'balanced',
    showEasygoingShowcase: true,
    shortcuts: [
      {
        id: 'relax-sc-puzzle',
        enabled: true,
        kind: 'category',
        targetSlug: 'puzzle',
        customTitle: '',
        customDescription: '',
        destination: '/category/puzzle',
        illustration: '/relax/cat-puzzle.webp',
      },
      {
        id: 'relax-sc-casual',
        enabled: true,
        kind: 'category',
        targetSlug: 'casual-games',
        customTitle: '',
        customDescription: '',
        destination: '/category/casual-games',
        illustration: '/relax/cat-casual-games.webp',
      },
      {
        id: 'relax-sc-arcade',
        enabled: true,
        kind: 'category',
        targetSlug: 'arcade',
        customTitle: '',
        customDescription: '',
        destination: '/category/arcade',
        illustration: '/relax/cat-arcade.webp',
      },
      {
        id: 'relax-sc-simulation',
        enabled: true,
        kind: 'category',
        targetSlug: 'simulation',
        customTitle: '',
        customDescription: '',
        destination: '/category/simulation',
        illustration: '/relax/cat-simulation.webp',
      },
    ],
    createdAt: nowIso,
    updatedAt: nowIso,
    publishedAt: nowIso,
  };
}

export type RecommendedFeaturedMode = 'dynamic' | 'pinned';
export type RecommendedSelectionMode = 'dynamic' | 'curated';
export type RecommendedCopperIntensity = 'subtle' | 'balanced' | 'bold';

export interface RecommendedGameItemConfig {
  gameSlug: string;
  enabled: boolean;
  customLabel: string;
  desktopArtwork: string;
  mobileArtwork: string;
  imagePositionX: number;
  imagePositionY: number;
}

export interface HomepageRecommendedConfig {
  id: string;
  isEnabled: boolean;
  eyebrowText: string;
  heading: string;
  description: string;
  seeAllLabel: string;
  seeAllHref: string;
  featuredMode: RecommendedFeaturedMode;
  pinnedFeaturedSlug: string;
  selectionMode: RecommendedSelectionMode;
  enableHoverZoom: boolean;
  enableAnimations: boolean;
  copperAccentIntensity: RecommendedCopperIntensity;
  items: RecommendedGameItemConfig[];
  createdAt: string;
  updatedAt: string;
  publishedAt: string | null;
}

export interface HomepageRecommendedRevision {
  id: string;
  config: HomepageRecommendedConfig;
  savedAt: string;
  savedBy: string;
  note?: string;
}

export interface HomepageRecommendedAdminState {
  draft: HomepageRecommendedConfig;
  published: HomepageRecommendedConfig | null;
  revisions: HomepageRecommendedRevision[];
  mediaLibrary: UploadedMediaAsset[];
}

export function getDefaultRecommendedArtwork(slug: string): {
  desktopArtwork: string;
  mobileArtwork: string;
} {
  return {
    desktopArtwork: `/recommended/${slug}.webp`,
    mobileArtwork: `/recommended/${slug}-mobile.webp`,
  };
}

export function createDefaultHomepageRecommendedConfig(
  games: GameRegistryEntry[] = [],
  nowIso = new Date().toISOString()
): HomepageRecommendedConfig {
  const defaultPriorityOrder = [
    'apex-circuit-3d',
    'robot-balance-3d',
    'mathbot-rush-3d',
    'snake-evolution-3d',
    'marble-rush-3d',
    'water-sort-3d',
    'tower-master-3d',
    'stratos-runner-3d',
    'strike-sector-arena',
    'hexgrid-vault',
    'orbit-pulse',
  ];

  const published = games.filter((g) => g.status === 'published');
  const ordered = [
    ...defaultPriorityOrder
      .map((slug) => published.find((g) => g.slug === slug))
      .filter((g): g is GameRegistryEntry => Boolean(g)),
    ...published.filter((g) => !defaultPriorityOrder.includes(g.slug)),
  ];

  const items: RecommendedGameItemConfig[] = (
    ordered.length > 0
      ? ordered.map((g, idx) => {
          const art = getDefaultRecommendedArtwork(g.slug);
          return {
            gameSlug: g.slug,
            enabled: idx < 4,
            customLabel: '',
            desktopArtwork: art.desktopArtwork,
            mobileArtwork: art.mobileArtwork,
            imagePositionX: 50,
            imagePositionY: 50,
          };
        })
      : defaultPriorityOrder.map((slug, idx) => {
          const art = getDefaultRecommendedArtwork(slug);
          return {
            gameSlug: slug,
            enabled: idx < 4,
            customLabel: '',
            desktopArtwork: art.desktopArtwork,
            mobileArtwork: art.mobileArtwork,
            imagePositionX: 50,
            imagePositionY: 50,
          };
        })
  );

  return {
    id: 'recommended-homepage-default',
    isEnabled: true,
    eyebrowText: 'PICKED FOR YOUR NEXT PLAY',
    heading: 'Recommended Games',
    description: "A few games we think you'll love. Find your next favorite adventure.",
    seeAllLabel: 'See All',
    seeAllHref: '/games',
    featuredMode: 'dynamic',
    pinnedFeaturedSlug: items[0]?.gameSlug ?? 'apex-circuit-3d',
    selectionMode: 'dynamic',
    enableHoverZoom: true,
    enableAnimations: true,
    copperAccentIntensity: 'balanced',
    items,
    createdAt: nowIso,
    updatedAt: nowIso,
    publishedAt: nowIso,
  };
}

export type DiscoveryBackgroundStyle = 'obsidian' | 'charcoal-glow' | 'deep-bronze';
export type DiscoveryPlatformSize = 'compact' | 'standard' | 'expansive';
export type DiscoveryPortalSize = 'sm' | 'md' | 'lg';
export type DiscoveryPortalSpacing = 'compact' | 'balanced' | 'airy';
export type DiscoveryIntensityPreset = 'subtle' | 'balanced' | 'dramatic';
export type DiscoveryShadowPreset = 'subtle' | 'balanced' | 'deep';
export type DiscoveryAnimationIntensity = 'minimal' | 'calm' | 'lively';

export interface DiscoveryPortalItemConfig {
  gameSlug: string;
  enabled: boolean;
  surpriseEligible: boolean;
  isRecentlyAdded: boolean;
  customBadge: string;
  customTitle: string;
  customDescription: string;
  customCategory: string;
  ctaLabel: string;
  detailsHref: string;
  portalArtwork: string;
  mobilePortalArtwork: string;
}

export interface HomepageDiscoveryConfig {
  id: string;
  isEnabled: boolean;
  eyebrowText: string;
  heading: string;
  description: string;
  surpriseMeLabel: string;
  allGamesLabel: string;
  allGamesHref: string;
  defaultFeaturedSlug: string;
  desktopPlatformAsset: string;
  mobilePlatformAsset: string;
  desktopBackground: DiscoveryBackgroundStyle;
  mobileBackground: DiscoveryBackgroundStyle;
  platformSize: DiscoveryPlatformSize;
  platformPositionY: number;
  portalSize: DiscoveryPortalSize;
  portalSpacing: DiscoveryPortalSpacing;
  lightingIntensity: DiscoveryIntensityPreset;
  shadowIntensity: DiscoveryShadowPreset;
  enableAnimations: boolean;
  animationIntensity: DiscoveryAnimationIntensity;
  portals: DiscoveryPortalItemConfig[];
  createdAt: string;
  updatedAt: string;
  publishedAt: string | null;
}

export interface HomepageDiscoveryRevision {
  id: string;
  config: HomepageDiscoveryConfig;
  savedAt: string;
  savedBy: string;
  note?: string;
}

export interface HomepageDiscoveryAdminState {
  draft: HomepageDiscoveryConfig;
  published: HomepageDiscoveryConfig | null;
  revisions: HomepageDiscoveryRevision[];
  mediaLibrary: UploadedMediaAsset[];
}

export function createDefaultHomepageDiscoveryConfig(
  games: GameRegistryEntry[] = [],
  nowIso = new Date().toISOString()
): HomepageDiscoveryConfig {
  const defaultSlugs = [
    'snake-evolution-3d',
    'water-sort-3d',
    'tower-master-3d',
    'marble-rush-3d',
    'mathbot-rush-3d',
    'apex-circuit-3d',
    'robot-balance-3d',
  ];

  const published = games.filter((g) => g.status === 'published');
  const ordered = [
    ...defaultSlugs
      .map((slug) => published.find((g) => g.slug === slug))
      .filter((g): g is GameRegistryEntry => Boolean(g)),
    ...published.filter((g) => !defaultSlugs.includes(g.slug)),
  ];

  const portals: DiscoveryPortalItemConfig[] = (
    ordered.length > 0
      ? ordered.map((g, idx) => ({
          gameSlug: g.slug,
          enabled: idx < 5,
          surpriseEligible: true,
          isRecentlyAdded: idx < 2,
          customBadge: idx === 0 ? 'Recently Added' : '',
          customTitle: '',
          customDescription: '',
          customCategory: '',
          ctaLabel: 'Play Now',
          detailsHref: `/games/${g.slug}`,
          portalArtwork: `/recommended/${g.slug}.webp`,
          mobilePortalArtwork: `/recommended/${g.slug}-mobile.webp`,
        }))
      : defaultSlugs.map((slug, idx) => ({
          gameSlug: slug,
          enabled: idx < 5,
          surpriseEligible: true,
          isRecentlyAdded: idx < 2,
          customBadge: idx === 0 ? 'Recently Added' : '',
          customTitle: '',
          customDescription: '',
          customCategory: '',
          ctaLabel: 'Play Now',
          detailsHref: `/games/${slug}`,
          portalArtwork: `/recommended/${slug}.webp`,
          mobilePortalArtwork: `/recommended/${slug}-mobile.webp`,
        }))
  );

  return {
    id: 'discovery-homepage-default',
    isEnabled: true,
    eyebrowText: 'FRESH EXPERIENCES AWAIT',
    heading: 'Discover Something New.',
    description:
      'Your next favorite game might be just around the corner. Explore fresh worlds, unexpected adventures, and exciting new experiences.',
    surpriseMeLabel: 'Surprise Me',
    allGamesLabel: 'All Games',
    allGamesHref: '/games',
    defaultFeaturedSlug: portals[0]?.gameSlug ?? 'snake-evolution-3d',
    desktopPlatformAsset: '/discovery/discovery-island-desktop.webp',
    mobilePlatformAsset: '/discovery/discovery-island-mobile.webp',
    desktopBackground: 'charcoal-glow',
    mobileBackground: 'charcoal-glow',
    platformSize: 'standard',
    platformPositionY: 0,
    portalSize: 'md',
    portalSpacing: 'balanced',
    lightingIntensity: 'balanced',
    shadowIntensity: 'balanced',
    enableAnimations: true,
    animationIntensity: 'calm',
    portals,
    createdAt: nowIso,
    updatedAt: nowIso,
    publishedAt: nowIso,
  };
}

export type FooterBackgroundStyle = 'obsidian' | 'charcoal' | 'gradient-bronze';
export type FooterSpacingPreset = 'compact' | 'standard' | 'spacious';
export type FooterImageSize = 'compact' | 'standard' | 'large';
export type FooterAnimationIntensity = 'minimal' | 'calm' | 'lively';
export type FooterSceneBackground = 'obsidian-glow' | 'bronze-studio' | 'matte-dark';
export type FooterLinkVisibility = 'always' | 'authenticated' | 'guest' | 'admin';
export type FooterIntensityPreset = 'subtle' | 'balanced' | 'bold';
export type FooterPanelDimension = 'compact' | 'standard' | 'wide';
export type FooterResponsiveMode = 'auto-accordion' | 'always-grid';
export type FooterSocialPlatform = 'discord' | 'x' | 'youtube' | 'twitch' | 'github' | 'globe';

export interface FooterNavLinkItem {
  id: string;
  label: string;
  href: string;
  enabled: boolean;
  visibilityRule: FooterLinkVisibility;
}

export interface FooterNavGroupConfig {
  id: string;
  title: string;
  links: FooterNavLinkItem[];
}

export interface FooterMultiplayerPanelConfig {
  visible: boolean;
  eyebrow: string;
  heading: string;
  description: string;
  trophyArtwork: string;
  primaryButtonLabel: string;
  primaryButtonHref: string;
  secondaryButtonLabel: string;
  secondaryButtonHref: string;
}

export interface FooterLegalLinkConfig {
  id: string;
  label: string;
  href: string;
  enabled: boolean;
}

export interface FooterSocialAccountConfig {
  id: string;
  platform: FooterSocialPlatform;
  label: string;
  url: string;
  enabled: boolean;
}

export interface SiteFooterConfig {
  id: string;
  isEnabled: boolean;
  footerBackground: FooterBackgroundStyle;
  brandName: string;
  brandLogoMode: 'cube-emblem' | 'custom-image';
  customLogoUrl: string;
  tagline: string;
  copyrightText: string;
  copyrightYearMode: 'auto' | 'custom';
  customCopyrightYear: string;
  footerSpacing: FooterSpacingPreset;
  heroEyebrow: string;
  heroHeading: string;
  heroHeadingHighlight: string;
  heroDescription: string;
  primaryCtaLabel: string;
  primaryCtaHref: string;
  primaryCtaVisible: boolean;
  secondaryCtaLabel: string;
  secondaryCtaHref: string;
  secondaryCtaVisible: boolean;
  mascotArtwork: string;
  controllerArtwork: string;
  accessoryArtwork: string;
  desktopArtwork: string;
  mobileArtwork: string;
  imagePositionX: number;
  imagePositionY: number;
  imageSize: FooterImageSize;
  enableAnimations: boolean;
  animationIntensity: FooterAnimationIntensity;
  sceneBackground: FooterSceneBackground;
  navGroups: FooterNavGroupConfig[];
  multiplayerPanel: FooterMultiplayerPanelConfig;
  legalLinks: FooterLegalLinkConfig[];
  socialLinks: FooterSocialAccountConfig[];
  panelDimensions: FooterPanelDimension;
  navSpacing: 'tight' | 'balanced' | 'airy';
  borderIntensity: FooterIntensityPreset;
  shadowIntensity: 'subtle' | 'balanced' | 'deep';
  copperAccentIntensity: FooterIntensityPreset;
  responsiveMode: FooterResponsiveMode;
  createdAt: string;
  updatedAt: string;
  publishedAt: string | null;
}

export interface SiteFooterRevision {
  id: string;
  config: SiteFooterConfig;
  savedAt: string;
  savedBy: string;
  note?: string;
}

export interface SiteFooterAdminState {
  draft: SiteFooterConfig;
  published: SiteFooterConfig | null;
  revisions: SiteFooterRevision[];
  mediaLibrary: UploadedMediaAsset[];
}

export function createDefaultSiteFooterConfig(
  nowIso = new Date().toISOString()
): SiteFooterConfig {
  return {
    id: 'site-footer-default',
    isEnabled: true,
    footerBackground: 'obsidian',
    brandName: 'PlayGrid',
    brandLogoMode: 'cube-emblem',
    customLogoUrl: '',
    tagline: 'Made for the love of play.',
    copyrightText: 'PlayGrid. All rights reserved.',
    copyrightYearMode: 'auto',
    customCopyrightYear: String(new Date().getFullYear()),
    footerSpacing: 'standard',
    heroEyebrow: 'INSTANT PLAY',
    heroHeading: 'Ready for your next game?',
    heroHeadingHighlight: 'next game?',
    heroDescription: 'Discover new worlds. Challenge your friends. Play without limits.',
    primaryCtaLabel: 'Explore Games',
    primaryCtaHref: '/games',
    primaryCtaVisible: true,
    secondaryCtaLabel: 'Play With Friends',
    secondaryCtaHref: '/#play-with-friends',
    secondaryCtaVisible: true,
    mascotArtwork: '/footer/footer-mascot-desktop.webp',
    controllerArtwork: '/footer/footer-controller.webp',
    accessoryArtwork: '/footer/footer-accessories.webp',
    desktopArtwork: '/footer/footer-mascot-desktop.webp',
    mobileArtwork: '/footer/footer-mascot-mobile.webp',
    imagePositionX: 50,
    imagePositionY: 50,
    imageSize: 'large',
    enableAnimations: true,
    animationIntensity: 'calm',
    sceneBackground: 'obsidian-glow',
    navGroups: [
      {
        id: 'explore',
        title: 'Explore',
        links: [
          { id: 'exp-all', label: 'All Games', href: '/games', enabled: true, visibilityRule: 'always' },
          { id: 'exp-pop', label: 'Popular Games', href: '/games?sort=popular', enabled: true, visibilityRule: 'always' },
          { id: 'exp-new', label: 'New Games', href: '/games?sort=recent', enabled: true, visibilityRule: 'always' },
          { id: 'exp-cat', label: 'Categories', href: '/#categories', enabled: true, visibilityRule: 'always' },
          { id: 'exp-rel', label: 'Relax & Play', href: '/#relax-and-play', enabled: true, visibilityRule: 'always' },
        ],
      },
      {
        id: 'multiplayer',
        title: 'Multiplayer',
        links: [
          { id: 'mp-games', label: 'Multiplayer Games', href: '/category/multiplayer', enabled: true, visibilityRule: 'always' },
          { id: 'mp-friends', label: 'Play With Friends', href: '/#play-with-friends', enabled: true, visibilityRule: 'always' },
          { id: 'mp-room', label: 'Create / Join Room', href: '/games/strike-sector-arena', enabled: true, visibilityRule: 'always' },
          { id: 'mp-lead', label: 'Leaderboards', href: '/leaderboards', enabled: true, visibilityRule: 'always' },
        ],
      },
      {
        id: 'categories',
        title: 'Categories',
        links: [
          { id: 'cat-3d', label: '3D Games', href: '/category/3d-games', enabled: true, visibilityRule: 'always' },
          { id: 'cat-race', label: 'Racing', href: '/category/racing', enabled: true, visibilityRule: 'always' },
          { id: 'cat-puz', label: 'Puzzle', href: '/category/puzzle', enabled: true, visibilityRule: 'always' },
          { id: 'cat-arc', label: 'Arcade', href: '/category/arcade', enabled: true, visibilityRule: 'always' },
          { id: 'cat-adv', label: 'Adventure', href: '/category/adventure', enabled: true, visibilityRule: 'always' },
        ],
      },
      {
        id: 'account',
        title: 'Account',
        links: [
          { id: 'acc-prof', label: 'Player Profile', href: '/profile', enabled: true, visibilityRule: 'always' },
          { id: 'acc-login', label: 'Login', href: '/login', enabled: true, visibilityRule: 'always' },
          { id: 'acc-reg', label: 'Register', href: '/register', enabled: true, visibilityRule: 'always' },
          { id: 'acc-admin', label: 'Admin Console', href: '/admin', enabled: true, visibilityRule: 'admin' },
        ],
      },
    ],
    multiplayerPanel: {
      visible: true,
      eyebrow: 'BETTER TOGETHER',
      heading: 'Jump Into a Match',
      description: 'Start a private room with friends or see how your scores stack up on global rankings.',
      trophyArtwork: '/footer/footer-trophy.webp',
      primaryButtonLabel: 'Open Multiplayer Room',
      primaryButtonHref: '/games/strike-sector-arena',
      secondaryButtonLabel: 'View Global Leaderboards',
      secondaryButtonHref: '/leaderboards',
    },
    legalLinks: [
      { id: 'leg-priv', label: 'Privacy Policy', href: '/privacy', enabled: true },
      { id: 'leg-terms', label: 'Terms of Service', href: '/terms', enabled: true },
      { id: 'leg-contact', label: 'Contact Us', href: '/contact', enabled: true },
    ],
    socialLinks: [],
    panelDimensions: 'standard',
    navSpacing: 'balanced',
    borderIntensity: 'balanced',
    shadowIntensity: 'balanced',
    copperAccentIntensity: 'balanced',
    responsiveMode: 'auto-accordion',
    createdAt: nowIso,
    updatedAt: nowIso,
    publishedAt: nowIso,
  };
}

export type EasygoingSpacingPreset = 'compact' | 'editorial' | 'spacious';
export type EasygoingLayoutMode = 'editorial-split' | 'featured-top';
export type EasygoingFeaturedSize = 'standard' | 'large' | 'cinematic';
export type EasygoingSecondarySize = 'compact' | 'standard' | 'tall';
export type EasygoingGridSpacing = 'tight' | 'balanced' | 'airy';
export type EasygoingImageAspectRatio = '16/9' | '16/10' | '4/3';
export type EasygoingIntensityPreset = 'subtle' | 'balanced' | 'bold';
export type EasygoingShadowIntensity = 'subtle' | 'balanced' | 'deep';

export interface EasygoingGameItemConfig {
  gameSlug: string;
  enabled: boolean;
  customTitle: string;
  customDescription: string;
  badgeLabel: string;
  desktopArtwork: string;
  mobileArtwork: string;
  imagePositionX: number;
  imagePositionY: number;
  altText: string;
}

export interface HomepageEasygoingConfig {
  id: string;
  isEnabled: boolean;
  eyebrowText: string;
  heading: string;
  description: string;
  exploreAllLabel: string;
  exploreAllHref: string;
  sectionSpacing: EasygoingSpacingPreset;
  layoutMode: EasygoingLayoutMode;
  featuredGameSlug: string;
  featuredSize: EasygoingFeaturedSize;
  secondarySize: EasygoingSecondarySize;
  gridSpacing: EasygoingGridSpacing;
  imageAspectRatio: EasygoingImageAspectRatio;
  borderIntensity: EasygoingIntensityPreset;
  shadowIntensity: EasygoingShadowIntensity;
  copperAccentIntensity: EasygoingIntensityPreset;
  enableHoverAnimation: boolean;
  items: EasygoingGameItemConfig[];
  createdAt: string;
  updatedAt: string;
  publishedAt: string | null;
}

export interface HomepageEasygoingRevision {
  id: string;
  config: HomepageEasygoingConfig;
  savedAt: string;
  savedBy: string;
  note?: string;
}

export interface HomepageEasygoingAdminState {
  draft: HomepageEasygoingConfig;
  published: HomepageEasygoingConfig | null;
  revisions: HomepageEasygoingRevision[];
  mediaLibrary: UploadedMediaAsset[];
}

const EASYGOING_DEDICATED_SLUGS = new Set([
  'mathbot-rush-3d',
  'snake-evolution-3d',
  'tower-master-3d',
  'water-sort-3d',
  'marble-rush-3d',
]);

export function getDefaultEasygoingArtwork(slug: string): {
  desktopArtwork: string;
  mobileArtwork: string;
} {
  if (EASYGOING_DEDICATED_SLUGS.has(slug)) {
    return {
      desktopArtwork: `/easygoing/${slug}.webp`,
      mobileArtwork: `/easygoing/${slug}-mobile.webp`,
    };
  }
  return {
    desktopArtwork: `/recommended/${slug}.webp`,
    mobileArtwork: `/recommended/${slug}-mobile.webp`,
  };
}

export function createDefaultHomepageEasygoingConfig(
  games: GameRegistryEntry[] = [],
  nowIso = new Date().toISOString()
): HomepageEasygoingConfig {
  const defaultPriorityOrder = [
    'mathbot-rush-3d',
    'snake-evolution-3d',
    'tower-master-3d',
    'water-sort-3d',
    'marble-rush-3d',
    'robot-balance-3d',
    'hexgrid-vault',
    'orbit-pulse',
    'stratos-runner-3d',
    'apex-circuit-3d',
    'strike-sector-arena',
  ];

  const published = games.filter((g) => g.status === 'published');
  const ordered = [
    ...defaultPriorityOrder
      .map((slug) => published.find((g) => g.slug === slug))
      .filter((g): g is GameRegistryEntry => Boolean(g)),
    ...published.filter((g) => !defaultPriorityOrder.includes(g.slug)),
  ];

  const items: EasygoingGameItemConfig[] = (
    ordered.length > 0
      ? ordered.map((g, idx) => {
          const art = getDefaultEasygoingArtwork(g.slug);
          return {
            gameSlug: g.slug,
            enabled: idx < 5,
            customTitle: '',
            customDescription: '',
            badgeLabel: idx === 0 ? 'Quick Pick' : '',
            desktopArtwork: art.desktopArtwork,
            mobileArtwork: art.mobileArtwork,
            imagePositionX: 50,
            imagePositionY: 50,
            altText: `${g.title} — ${g.primaryCategory.replace('-', ' ')} 3D gameplay showcase`,
          };
        })
      : defaultPriorityOrder.map((slug, idx) => {
          const art = getDefaultEasygoingArtwork(slug);
          return {
            gameSlug: slug,
            enabled: idx < 5,
            customTitle: '',
            customDescription: '',
            badgeLabel: idx === 0 ? 'Quick Pick' : '',
            desktopArtwork: art.desktopArtwork,
            mobileArtwork: art.mobileArtwork,
            imagePositionX: 50,
            imagePositionY: 50,
            altText: `${slug.replace(/-/g, ' ')} 3D gameplay showcase`,
          };
        })
  );

  return {
    id: 'easygoing-homepage-default',
    isEnabled: true,
    eyebrowText: 'QUICK PLAY COLLECTION',
    heading: 'Easygoing Picks for a Short Break',
    description: 'Short on time? Discover fun little games that fit perfectly into your day.',
    exploreAllLabel: 'Explore All',
    exploreAllHref: '/games',
    sectionSpacing: 'editorial',
    layoutMode: 'editorial-split',
    featuredGameSlug: items[0]?.gameSlug ?? 'mathbot-rush-3d',
    featuredSize: 'large',
    secondarySize: 'standard',
    gridSpacing: 'balanced',
    imageAspectRatio: '16/9',
    borderIntensity: 'balanced',
    shadowIntensity: 'balanced',
    copperAccentIntensity: 'balanced',
    enableHoverAnimation: true,
    items,
    createdAt: nowIso,
    updatedAt: nowIso,
    publishedAt: nowIso,
  };
}

export type AdventuresSpacingPreset = 'compact' | 'editorial' | 'spacious';
export type AdventuresBackgroundStyle = 'obsidian' | 'slate-dark' | 'gradient-subtle';
export type AdventuresCardWidth = 'compact' | 'standard' | 'wide';
export type AdventuresCardHeight = 'compact' | 'standard' | 'tall';
export type AdventuresAspectRatio = '16/9' | '16/10' | '4/3';
export type AdventuresCardSpacing = 'tight' | 'balanced' | 'airy';
export type AdventuresBorderRadius = 'md' | 'lg' | 'xl';
export type AdventuresShadowIntensity = 'subtle' | 'balanced' | 'deep';
export type AdventuresHoverEffect = 'lift' | 'copper-glow' | 'depth';

export interface AdventuresGameItemConfig {
  gameSlug: string;
  enabled: boolean;
  featured: boolean;
  customCategoryLabel: string;
  customPlayerModeLabel: string;
  desktopArtwork: string;
  mobileArtwork: string;
  imagePositionX: number;
  imagePositionY: number;
  altText: string;
}

export interface HomepageAdventuresConfig {
  id: string;
  isEnabled: boolean;
  heading: string;
  description: string;
  viewAllLabel: string;
  viewAllHref: string;
  sectionSpacing: AdventuresSpacingPreset;
  backgroundStyle: AdventuresBackgroundStyle;
  cardWidth: AdventuresCardWidth;
  cardHeight: AdventuresCardHeight;
  thumbnailAspectRatio: AdventuresAspectRatio;
  cardSpacing: AdventuresCardSpacing;
  borderRadius: AdventuresBorderRadius;
  shadowIntensity: AdventuresShadowIntensity;
  hoverEffect: AdventuresHoverEffect;
  enableAnimations: boolean;
  items: AdventuresGameItemConfig[];
  createdAt: string;
  updatedAt: string;
  publishedAt: string | null;
}

export interface HomepageAdventuresRevision {
  id: string;
  config: HomepageAdventuresConfig;
  savedAt: string;
  savedBy: string;
  note?: string;
}

export interface HomepageAdventuresAdminState {
  draft: HomepageAdventuresConfig;
  published: HomepageAdventuresConfig | null;
  revisions: HomepageAdventuresRevision[];
  mediaLibrary: UploadedMediaAsset[];
}

const ADVENTURES_DEDICATED_SLUGS = new Set([
  'apex-circuit-3d',
  'stratos-runner-3d',
  'robot-balance-3d',
  'mathbot-rush-3d',
  'snake-evolution-3d',
  'marble-rush-3d',
  'tower-master-3d',
  'water-sort-3d',
]);

export function getDefaultAdventuresArtwork(slug: string): {
  desktopArtwork: string;
  mobileArtwork: string;
} {
  if (ADVENTURES_DEDICATED_SLUGS.has(slug)) {
    return {
      desktopArtwork: `/adventures/${slug}.webp`,
      mobileArtwork: `/adventures/${slug}-mobile.webp`,
    };
  }
  return {
    desktopArtwork: `/recommended/${slug}.webp`,
    mobileArtwork: `/recommended/${slug}-mobile.webp`,
  };
}

export function createDefaultHomepageAdventuresConfig(
  games: GameRegistryEntry[] = [],
  nowIso = new Date().toISOString()
): HomepageAdventuresConfig {
  const defaultPriorityOrder = [
    'apex-circuit-3d',
    'stratos-runner-3d',
    'robot-balance-3d',
    'mathbot-rush-3d',
    'snake-evolution-3d',
    'marble-rush-3d',
    'tower-master-3d',
    'water-sort-3d',
  ];

  const published = games.filter((g) => g.status === 'published');
  const ordered = [
    ...defaultPriorityOrder
      .map((slug) => published.find((g) => g.slug === slug))
      .filter((g): g is GameRegistryEntry => Boolean(g)),
    ...published.filter((g) => !defaultPriorityOrder.includes(g.slug)),
  ];

  const items: AdventuresGameItemConfig[] = (
    ordered.length > 0
      ? ordered.map((g, idx) => {
          const art = getDefaultAdventuresArtwork(g.slug);
          return {
            gameSlug: g.slug,
            enabled: g.gameType === '3d' || idx < 8,
            featured: idx === 0,
            customCategoryLabel: '',
            customPlayerModeLabel: '',
            desktopArtwork: art.desktopArtwork,
            mobileArtwork: art.mobileArtwork,
            imagePositionX: 50,
            imagePositionY: 50,
            altText: `${g.title} — stylized 3D gameplay showcase`,
          };
        })
      : defaultPriorityOrder.map((slug, idx) => {
          const art = getDefaultAdventuresArtwork(slug);
          return {
            gameSlug: slug,
            enabled: true,
            featured: idx === 0,
            customCategoryLabel: '',
            customPlayerModeLabel: '',
            desktopArtwork: art.desktopArtwork,
            mobileArtwork: art.mobileArtwork,
            imagePositionX: 50,
            imagePositionY: 50,
            altText: `${slug.replace(/-/g, ' ')} stylized 3D gameplay showcase`,
          };
        })
  );

  return {
    id: 'adventures-homepage-default',
    isEnabled: true,
    heading: '3D Adventures',
    description: 'Colorful Babylon.js worlds with smooth 3D controls.',
    viewAllLabel: 'View All',
    viewAllHref: '/category/3d-games',
    sectionSpacing: 'editorial',
    backgroundStyle: 'obsidian',
    cardWidth: 'standard',
    cardHeight: 'standard',
    thumbnailAspectRatio: '16/9',
    cardSpacing: 'balanced',
    borderRadius: 'lg',
    shadowIntensity: 'balanced',
    hoverEffect: 'copper-glow',
    enableAnimations: true,
    items,
    createdAt: nowIso,
    updatedAt: nowIso,
    publishedAt: nowIso,
  };
}

export type ApexCircuitHeroHeight = 'compact' | 'cinematic' | 'immersive';
export type ApexCircuitTextPosition = 'left' | 'bottom-left';
export type ApexCircuitIntensityPreset = 'subtle' | 'balanced' | 'bold';
export type ApexCircuitOverlayIntensity = 'subtle' | 'balanced' | 'dramatic';

export interface ApexCircuitFeatureItemConfig {
  id: string;
  enabled: boolean;
  eyebrow: string;
  title: string;
  description: string;
  image: string;
}

export interface ApexCircuitGalleryItemConfig {
  id: string;
  enabled: boolean;
  title: string;
  caption: string;
  image: string;
}

export interface ApexCircuitSpecItemConfig {
  id: string;
  label: string;
  value: string;
}

export interface ApexCircuitControlItemConfig {
  action: string;
  keys: string[];
}

export interface GameApexCircuitConfig {
  id: string;
  isEnabled: boolean;
  eyebrowText: string;
  mainTitle: string;
  highlightedTitle: string;
  supportingHeadline: string;
  description: string;
  primaryCtaLabel: string;
  primaryCtaAction: 'inline-player' | 'play-route';
  primaryCtaHref: string;
  secondaryCtaLabel: string;
  secondaryCtaHref: string;
  categoryLabel: string;
  playerModeLabel: string;
  controlsSummary: string;
  desktopBackground: string;
  mobileBackground: string;
  carArtwork: string;
  carPositionX: number;
  carPositionY: number;
  heroPositionX: number;
  heroPositionY: number;
  lightingMood: 'copper-twilight' | 'floodlit-obsidian' | 'sunset-bronze';
  aboutTitle: string;
  aboutDescription: string;
  heroHeight: ApexCircuitHeroHeight;
  textPosition: ApexCircuitTextPosition;
  backgroundOverlay: ApexCircuitOverlayIntensity;
  copperAccentIntensity: ApexCircuitIntensityPreset;
  enableAnimations: boolean;
  enableInteractive3DInspect: boolean;
  features: ApexCircuitFeatureItemConfig[];
  specifications: ApexCircuitSpecItemConfig[];
  controls: ApexCircuitControlItemConfig[];
  gallery: ApexCircuitGalleryItemConfig[];
  createdAt: string;
  updatedAt: string;
  publishedAt: string | null;
}

export interface GameApexCircuitRevision {
  id: string;
  config: GameApexCircuitConfig;
  savedAt: string;
  savedBy: string;
  note?: string;
}

export interface GameApexCircuitAdminState {
  draft: GameApexCircuitConfig;
  published: GameApexCircuitConfig | null;
  revisions: GameApexCircuitRevision[];
  mediaLibrary: UploadedMediaAsset[];
}

export function createDefaultGameApexCircuitConfig(
  nowIso = new Date().toISOString()
): GameApexCircuitConfig {
  return {
    id: 'game-apex-circuit-default',
    isEnabled: true,
    eyebrowText: '3D RACING EXPERIENCE',
    mainTitle: 'APEX CIRCUIT',
    highlightedTitle: 'CIRCUIT',
    supportingHeadline: 'OWN EVERY TURN.',
    description: 'Push your limits. Master every turn. Own the circuit.',
    primaryCtaLabel: 'PLAY NOW',
    primaryCtaAction: 'inline-player',
    primaryCtaHref: '/play/apex-circuit-3d',
    secondaryCtaLabel: 'EXPLORE GAME',
    secondaryCtaHref: '#game-info',
    categoryLabel: '3D Racing',
    playerModeLabel: 'Single Player',
    controlsSummary: 'WASD / Arrow Keys · Space – Drift',
    desktopBackground: '/apex-circuit/hero-bg.webp',
    mobileBackground: '/apex-circuit/hero-bg-mobile.webp',
    carArtwork: '/apex-circuit/hero-car.webp',
    carPositionX: 52,
    carPositionY: 56,
    heroPositionX: 50,
    heroPositionY: 50,
    lightingMood: 'copper-twilight',
    aboutTitle: 'Precision Circuit Racing in Your Browser',
    aboutDescription:
      'Tear through 5 distinct Grand Prix environments in Apex Circuit 3D. Built directly on Babylon.js with physically based automotive paint, clearcoat reflections, dynamic chase optics, sequential checkpoint gates, AI rivals, drift braking, and live lap telemetry.',
    heroHeight: 'cinematic',
    textPosition: 'left',
    backgroundOverlay: 'balanced',
    copperAccentIntensity: 'balanced',
    enableAnimations: true,
    enableInteractive3DInspect: true,
    features: [
      {
        id: 'feat-physics',
        enabled: true,
        eyebrow: 'VEHICLE DYNAMICS',
        title: 'Racing Physics & Drifting',
        description:
          'Progressive throttle curve, speed-dependent steering, handbrake slip angles, and suspension pitch/roll across 3 unlockable car classes.',
        image: '/apex-circuit/precision-driving.webp',
      },
      {
        id: 'feat-checkpoints',
        enabled: true,
        eyebrow: 'CIRCUIT TELEMETRY',
        title: 'Checkpoints & Lap Splits',
        description:
          'Full 10-gate sequential checkpoints, 4-lap Grand Prix timing, best-lap split tracking, and clean spline barrier collision recovery.',
        image: '/apex-circuit/dynamic-camera.webp',
      },
      {
        id: 'feat-modes',
        enabled: true,
        eyebrow: '5 RACE ENVIRONMENTS',
        title: 'Career, Drift & AI Rivals',
        description:
          'Compete across Green Valley, Sunset Coastal, Forest Route, Night Arena, and Mountain Speedway against spline-navigating AI opponents.',
        image: '/apex-circuit/racing-environment.webp',
      },
      {
        id: 'feat-pbr',
        enabled: true,
        eyebrow: 'BABYLON.JS PBR ENGINE',
        title: 'WebGL 2 & WebGPU Graphics',
        description:
          'Physically based car clearcoat, normal-mapped asphalt & tire treads, adaptive scaling, and hardware-accelerated WebGL 2 / WebGPU rendering.',
        image: '/apex-circuit/performance-engine.webp',
      },
    ],
    specifications: [
      { id: 'spec-genre', label: 'Genre', value: '3D Circuit Racing' },
      { id: 'spec-mode', label: 'Player Mode', value: 'Single Player (vs AI Rivals)' },
      { id: 'spec-tech', label: 'Technology', value: 'Babylon.js · WebGL 2 / WebGPU' },
      { id: 'spec-controls', label: 'Controls', value: 'WASD / Arrows · Space Drift · Touch' },
      { id: 'spec-avail', label: 'Availability', value: 'Instant Browser Play (Desktop & Mobile)' },
    ],
    controls: [
      { action: 'Accelerate', keys: ['W', 'ArrowUp'] },
      { action: 'Brake / Reverse', keys: ['S', 'ArrowDown'] },
      { action: 'Steer Left / Right', keys: ['A', 'D', 'ArrowLeft', 'ArrowRight'] },
      { action: 'Drift / Handbrake', keys: ['Space'] },
    ],
    gallery: [
      {
        id: 'gal-green',
        enabled: true,
        title: 'Green Valley Circuit',
        caption: 'Chase camera view entering Turn 1 past painted curbs and AI rivals.',
        image: '/apex-circuit/gallery-1-green-valley.webp',
      },
      {
        id: 'gal-sunset',
        enabled: true,
        title: 'Sunset Coastal Circuit',
        caption: 'Golden-hour asphalt surface reflections with GT Track Racer aero package.',
        image: '/apex-circuit/gallery-2-sunset-coastal.webp',
      },
      {
        id: 'gal-night',
        enabled: true,
        title: 'Night Racing Arena',
        caption: 'Floodlit circuit with active spot headlights and illuminated checkpoints.',
        image: '/apex-circuit/gallery-3-night-arena.webp',
      },
      {
        id: 'gal-closeup',
        enabled: true,
        title: 'PBR Chassis & Wheel Detail',
        caption: 'Clearcoat metallic bodywork, slotted brake rotors, and multi-spoke alloy wheels.',
        image: '/apex-circuit/gallery-4-car-closeup.webp',
      },
    ],
    createdAt: nowIso,
    updatedAt: nowIso,
    publishedAt: nowIso,
  };
}
