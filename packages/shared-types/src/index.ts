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
