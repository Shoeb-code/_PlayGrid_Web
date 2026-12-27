import { z } from 'zod';

export const GameEngineSchema = z.enum(['babylonjs', 'threejs', 'phaser3', 'html5', 'unity-webgl']);
export const GameDimensionSchema = z.enum(['2d', '3d']);
export const PlayerModeSchema = z.enum(['singleplayer', 'multiplayer', 'both']);
export const GameStatusSchema = z.enum(['draft', 'published', 'archived', 'maintenance']);

export const RegisterSchema = z.object({
  email: z.string().email().max(255),
  password: z.string().min(8).max(128),
  username: z
    .string()
    .min(3)
    .max(24)
    .regex(/^[a-zA-Z0-9_-]+$/, 'Username may only contain letters, numbers, underscores, and hyphens'),
  displayName: z.string().min(2).max(40).optional(),
});

export const LoginSchema = z.object({
  email: z.string().email().max(255),
  password: z.string().min(1).max(128),
});

export const ForgotPasswordSchema = z.object({
  email: z.string().email().max(255),
});

export const GameQuerySchema = z.object({
  search: z.string().max(100).optional(),
  category: z.string().max(64).optional(),
  playerMode: z.enum(['singleplayer', 'multiplayer', 'all']).optional(),
  gameType: z.enum(['2d', '3d', 'all']).optional(),
  sort: z.enum(['popular', 'recent', 'most_played', 'rating']).optional().default('popular'),
  page: z.coerce.number().int().min(1).max(1000).optional().default(1),
  limit: z.coerce.number().int().min(1).max(60).optional().default(20),
  includeUnpublished: z.coerce.boolean().optional().default(false),
});

export const ControlBindingSchema = z.object({
  action: z.string().min(1).max(60),
  keys: z.array(z.string().min(1).max(32)).min(1).max(6),
  touchLabel: z.string().max(24).optional(),
});

export const CreateGameSchema = z.object({
  title: z.string().min(2).max(80),
  slug: z
    .string()
    .min(2)
    .max(80)
    .regex(/^[a-z0-9-]+$/, 'Slug must be lowercase alphanumeric with hyphens'),
  shortDescription: z.string().min(10).max(180),
  description: z.string().min(20).max(4000),
  instructions: z.string().min(5).max(2000),
  thumbnail: z.string().min(1).max(500),
  bannerImage: z.string().max(500).optional(),
  engine: GameEngineSchema,
  gameType: GameDimensionSchema,
  playerMode: PlayerModeSchema,
  assetLocation: z.string().min(1).max(500),
  iframeUrl: z.string().max(500).optional(),
  categories: z.array(z.string().min(1).max(64)).min(1).max(6),
  primaryCategory: z.string().min(1).max(64),
  controls: z.array(ControlBindingSchema).min(1).max(16),
  supportedDevices: z.array(z.enum(['desktop', 'mobile', 'tablet'])).min(1),
  version: z.string().min(1).max(32).default('1.0.0'),
  status: GameStatusSchema.default('draft'),
  featured: z.boolean().optional().default(false),
  trending: z.boolean().optional().default(false),
});

export const UpdateGameSchema = CreateGameSchema.partial();

export const CreateCategorySchema = z.object({
  name: z.string().min(2).max(50),
  slug: z
    .string()
    .min(2)
    .max(50)
    .regex(/^[a-z0-9-]+$/),
  description: z.string().min(5).max(300),
  icon: z.string().min(1).max(40).default('Gamepad2'),
});

export const StartSessionSchema = z.object({
  gameSlug: z.string().min(1).max(80),
});

export const EndSessionSchema = z.object({
  sessionId: z.string().min(1).max(120),
  durationSeconds: z.number().int().min(0).max(86400),
  score: z.number().int().min(0).max(10_000_000).optional(),
});

export const SubmitScoreSchema = z.object({
  gameSlug: z.string().min(1).max(80),
  score: z.number().int().min(0).max(10_000_000),
  sessionId: z.string().min(1).max(120).optional(),
  metadata: z.record(z.union([z.string(), z.number(), z.boolean()])).optional(),
});

export const LeaderboardQuerySchema = z.object({
  period: z.enum(['global', 'weekly', 'monthly']).optional().default('global'),
  gameSlug: z.string().max(80).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional().default(25),
});

export const CreateRoomSchema = z.object({
  gameSlug: z.string().min(1).max(80),
  isPrivate: z.boolean().default(false),
  maxPlayers: z.number().int().min(2).max(16).optional(),
});

export const JoinRoomCodeSchema = z.object({
  roomCode: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z0-9]{6}$/, 'Room code must be 6 alphanumeric characters'),
});

export const DeveloperSubmissionSchema = z.object({
  developerName: z.string().min(2).max(80),
  developerEmail: z.string().email().max(255),
  gameTitle: z.string().min(2).max(80),
  gameSlug: z.string().min(2).max(80).regex(/^[a-z0-9-]+$/),
  engine: GameEngineSchema,
  assetUrl: z.string().url().max(500),
  licenseType: z.string().min(2).max(80),
  notes: z.string().max(1000).optional(),
});

export const UpdateSubmissionStatusSchema = z.object({
  status: z.enum(['pending', 'approved', 'rejected']),
  notes: z.string().max(1000).optional(),
});

/**
 * Validates that an external HTML5 game URL belongs to the explicit origin allowlist
 * or is a relative internal path under /external-games/.
 */
export function isAllowedGameUrl(urlString: string, allowedOrigins: string[]): boolean {
  if (urlString.startsWith('/external-games/')) {
    return !urlString.includes('..');
  }
  try {
    const parsed = new URL(urlString);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return false;
    }
    if (parsed.protocol === 'http:' && parsed.hostname !== 'localhost' && parsed.hostname !== '127.0.0.1') {
      return false;
    }
    return allowedOrigins.includes(parsed.origin);
  } catch {
    return false;
  }
}

export function validateUploadMetadata(filename: string, mimeType: string, sizeBytes: number): { valid: boolean; error?: string } {
  const allowedMime = ['image/png', 'image/jpeg', 'image/webp', 'image/avif', 'image/svg+xml'];
  if (!allowedMime.includes(mimeType)) {
    return { valid: false, error: 'Unsupported image format. Allowed: PNG, JPEG, WebP, AVIF, SVG.' };
  }
  if (sizeBytes <= 0 || sizeBytes > 8 * 1024 * 1024) {
    return { valid: false, error: 'File size must be between 1 byte and 8 MB.' };
  }
  if (!/^[a-zA-Z0-9._-]+$/.test(filename)) {
    return { valid: false, error: 'Filename contains disallowed characters.' };
  }
  return { valid: true };
}

export function isValidHeroDestination(destination: string, type: 'internal' | 'external'): boolean {
  const clean = destination.trim();
  if (!clean) return false;
  if (type === 'internal') {
    return (clean.startsWith('/') || clean.startsWith('#')) && !clean.startsWith('//') && !clean.includes('..');
  }
  try {
    const parsed = new URL(clean);
    return parsed.protocol === 'https:' || (parsed.protocol === 'http:' && (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1'));
  } catch {
    return false;
  }
}

export function isValidHeroImagePath(url: string): boolean {
  const clean = url.trim();
  if (!clean) return true;
  if (clean.startsWith('/') && !clean.startsWith('//') && !clean.includes('..')) return true;
  try {
    const parsed = new URL(clean);
    return parsed.protocol === 'https:' || (parsed.protocol === 'http:' && (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1'));
  } catch {
    return false;
  }
}

export const HeroButtonSchema = z.object({
  enabled: z.boolean(),
  label: z.string().trim().min(1).max(36),
  icon: z.enum(['play', 'gamepad', 'compass', 'sparkles', 'zap', 'trophy']).default('play'),
  destinationType: z.enum(['internal', 'external']).default('internal'),
  destination: z.string().trim().min(1).max(400),
  openInNewTab: z.boolean().default(false),
}).superRefine((btn, ctx) => {
  if (btn.enabled && !isValidHeroDestination(btn.destination, btn.destinationType)) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['destination'],
      message:
        btn.destinationType === 'internal'
          ? 'Internal routes must start with / or #.'
          : 'External URLs must use valid https:// addresses.',
    });
  }
});

export const HomepageHeroUpdateSchema = z.object({
  isEnabled: z.boolean(),
  eyebrowText: z.string().trim().max(80),
  headingLine1: z.string().trim().min(1).max(80),
  headingLine2: z.string().trim().max(80),
  highlightedText: z.string().trim().max(80),
  description: z.string().trim().max(320),
  supportingText: z.string().trim().max(180).default(''),
  desktopBackgroundImage: z.string().trim().max(500).refine(isValidHeroImagePath, 'Invalid desktop background image path'),
  mobileBackgroundImage: z.string().trim().max(500).refine(isValidHeroImagePath, 'Invalid mobile background image path'),
  backgroundPositionX: z.number().min(0).max(100),
  backgroundPositionY: z.number().min(0).max(100),
  backgroundZoom: z.number().min(1).max(1.25),
  overlayOpacity: z.number().min(0).max(0.9),
  vignetteIntensity: z.number().min(0).max(1),
  bottomFadeOpacity: z.number().min(0).max(1),
  heroHeight: z.enum(['compact', 'standard', 'cinematic', 'fullscreen']),
  headingSize: z.enum(['md', 'lg', 'xl']),
  contentAlignment: z.enum(['left', 'center', 'right']),
  contentVerticalPosition: z.enum(['top', 'center', 'bottom']),
  headingMaxWidth: z.number().int().min(480).max(1200),
  descriptionMaxWidth: z.number().int().min(360).max(960),
  buttonStyle: z.enum(['3d-extruded', 'metallic', 'outline']),
  buttonSize: z.enum(['md', 'lg', 'xl']),
  buttonSpacing: z.number().int().min(8).max(36),
  primaryColor: z.string().regex(/^#[0-9A-Fa-f]{6}$/, 'Primary color must be a 6-digit hex color'),
  primaryButton: HeroButtonSchema,
  secondaryButton: HeroButtonSchema,
});

export const PopularRightNowGameItemSchema = z.object({
  gameId: z.string().trim().min(1).max(120),
  gameSlug: z.string().trim().min(1).max(120),
  enabled: z.boolean(),
  isFeatured: z.boolean(),
  badgeLabel: z.string().trim().max(32),
  customThumbnailDesktop: z.string().trim().max(500).refine(isValidHeroImagePath, 'Invalid desktop thumbnail path'),
  customThumbnailMobile: z.string().trim().max(500).refine(isValidHeroImagePath, 'Invalid mobile thumbnail path'),
  focalX: z.number().min(0).max(100),
  focalY: z.number().min(0).max(100),
  altText: z.string().trim().max(200),
});

export const HomepagePopularUpdateSchema = z.object({
  isEnabled: z.boolean(),
  eyebrowText: z.string().trim().max(80),
  heading: z.string().trim().min(1).max(80),
  supportingText: z.string().trim().max(240),
  viewAllLabel: z.string().trim().min(1).max(48),
  viewAllHref: z.string().trim().min(1).max(400).refine(
    (val) => isValidHeroDestination(val, 'internal'),
    'View All destination must be an internal route starting with / or #.'
  ),
  layoutPreset: z.enum(['swiss-editorial', 'cinematic-split', 'gallery-asymmetric']),
  spacingPreset: z.enum(['compact', 'editorial', 'spacious']),
  featuredSize: z.enum(['lg', 'xl']),
  secondaryAspect: z.enum(['16/10', '16/9', '4/3']),
  animationIntensity: z.enum(['minimal', 'cinematic', 'dynamic']),
  enableParallax: z.boolean(),
  hoverEffect: z.enum(['subtle-lift', 'copper-glow', 'depth-tilt']),
  items: z.array(PopularRightNowGameItemSchema).max(12),
});

export const CategoryExplorerItemSchema = z.object({
  categorySlug: z.string().trim().min(1).max(80),
  enabled: z.boolean(),
  featuredSlot: z.boolean().default(false),
  customName: z.string().trim().max(48),
  customDescription: z.string().trim().max(180),
  destination: z.string().trim().min(1).max(400).refine(
    (val) => isValidHeroDestination(val, 'internal'),
    'Category destination must be an internal route starting with / or #.'
  ),
  customIllustration: z.string().trim().max(500).refine(isValidHeroImagePath, 'Invalid illustration image path'),
  imagePositionX: z.number().min(0).max(100),
  imagePositionY: z.number().min(0).max(100),
  imageScale: z.number().min(0.75).max(1.35),
  altText: z.string().trim().max(200),
});

export const HomepageCategoriesUpdateSchema = z.object({
  isEnabled: z.boolean(),
  eyebrowText: z.string().trim().max(80),
  heading: z.string().trim().min(1).max(80),
  description: z.string().trim().max(240),
  viewAllLabel: z.string().trim().min(1).max(48),
  viewAllHref: z.string().trim().min(1).max(400).refine(
    (val) => isValidHeroDestination(val, 'internal'),
    'View All Categories destination must be an internal route starting with / or #.'
  ),
  sectionSpacing: z.enum(['compact', 'editorial', 'spacious']),
  layoutPreset: z.enum(['swiss-editorial', 'bento-asymmetric', 'gallery-grid']),
  backgroundStyle: z.enum(['obsidian', 'slate-dark', 'gradient-subtle']),
  cardSize: z.enum(['md', 'lg', 'xl']),
  cardSpacing: z.enum(['tight', 'editorial', 'airy']),
  columnsDesktop: z.union([z.literal(3), z.literal(4)]),
  animationIntensity: z.enum(['minimal', 'cinematic', 'dynamic']),
  enableHoverAnimation: z.boolean(),
  enableFallingReveal: z.boolean(),
  copperAccentIntensity: z.enum(['subtle', 'balanced', 'bold']),
  wheelRadiusDesktop: z.number().int().min(340).max(1100).default(598),
  cardWidthDesktop: z.number().int().min(220).max(400).default(316),
  cardHeightDesktop: z.number().int().min(280).max(480).default(392),
  rotationSpeed: z.number().min(2).max(40).default(9),
  autoRotate: z.boolean().default(true),
  shadowIntensity: z.enum(['subtle', 'balanced', 'dramatic']).default('balanced'),
  perspectiveDepth: z.number().int().min(750).max(2400).default(1180),
  items: z.array(CategoryExplorerItemSchema).max(20),
});

export const HomepagePlayFriendsUpdateSchema = z.object({
  isEnabled: z.boolean(),
  eyebrowText: z.string().trim().max(80),
  heading: z.string().trim().min(1).max(80),
  description: z.string().trim().max(260),
  showTrophyIcon: z.boolean(),
  layoutStyle: z.enum(['split-lobby', 'reversed-lobby']),
  characterAsset: z.string().trim().max(500).refine(isValidHeroImagePath, 'Invalid character illustration path'),
  controllerAsset: z.string().trim().max(500).refine(isValidHeroImagePath, 'Invalid controller illustration path'),
  desktopIllustration: z.string().trim().max(500).refine(isValidHeroImagePath, 'Invalid desktop illustration path'),
  mobileIllustration: z.string().trim().max(500).refine(isValidHeroImagePath, 'Invalid mobile illustration path'),
  illustrationPositionX: z.number().min(0).max(100),
  illustrationPositionY: z.number().min(0).max(100),
  enableAnimations: z.boolean(),
  animationIntensity: z.enum(['minimal', 'subtle', 'dynamic']),
  createPanel: z.object({
    visible: z.boolean(),
    heading: z.string().trim().min(1).max(60),
    description: z.string().trim().max(180),
    illustration: z.string().trim().max(500).refine(isValidHeroImagePath, 'Invalid Create Room illustration path'),
    buttonLabel: z.string().trim().min(1).max(36),
    gameSource: z.enum(['multiplayer-catalog', 'all-published']),
  }),
  joinPanel: z.object({
    visible: z.boolean(),
    heading: z.string().trim().min(1).max(60),
    description: z.string().trim().max(180),
    illustration: z.string().trim().max(500).refine(isValidHeroImagePath, 'Invalid Join Room illustration path'),
    placeholder: z.string().trim().max(28),
    buttonLabel: z.string().trim().min(1).max(36),
  }),
  sectionSpacing: z.enum(['compact', 'editorial', 'spacious']),
  panelSpacing: z.enum(['tight', 'balanced', 'airy']),
  backgroundStyle: z.enum(['obsidian', 'slate-dark', 'gradient-subtle']),
  cardSurfaceStyle: z.enum(['metallic-dark', 'obsidian-matte']),
  copperAccentIntensity: z.enum(['subtle', 'balanced', 'bold']),
  showGamesShowcase: z.boolean(),
});

export const RelaxShortcutItemSchema = z.object({
  id: z.string().trim().min(1).max(60),
  enabled: z.boolean(),
  kind: z.enum(['category', 'game']),
  targetSlug: z.string().trim().min(1).max(80),
  customTitle: z.string().trim().max(48),
  customDescription: z.string().trim().max(160),
  destination: z.string().trim().min(1).max(400).refine(
    (val) => isValidHeroDestination(val, 'internal'),
    'Shortcut destination must be an internal route starting with / or #.'
  ),
  illustration: z.string().trim().max(500).refine(isValidHeroImagePath, 'Invalid shortcut illustration path'),
});

export const HomepageRelaxUpdateSchema = z.object({
  isEnabled: z.boolean(),
  eyebrowText: z.string().trim().max(80),
  heading: z.string().trim().min(1).max(80),
  headingHighlight: z.string().trim().max(60),
  description: z.string().trim().max(260),
  ctaLabel: z.string().trim().min(1).max(48),
  ctaHref: z.string().trim().min(1).max(400).refine(
    (val) => isValidHeroDestination(val, 'internal'),
    'CTA destination must be an internal route starting with / or #.'
  ),
  showCoffeeBadge: z.boolean(),
  layoutStyle: z.enum(['editorial-left', 'editorial-right']),
  backgroundStyle: z.enum(['obsidian', 'slate-dark', 'gradient-subtle']),
  sectionSpacing: z.enum(['compact', 'editorial', 'spacious']),
  desktopIllustration: z.string().trim().max(500).refine(isValidHeroImagePath, 'Invalid desktop illustration path'),
  mobileIllustration: z.string().trim().max(500).refine(isValidHeroImagePath, 'Invalid mobile illustration path'),
  controllerIllustration: z.string().trim().max(500).refine(isValidHeroImagePath, 'Invalid controller illustration path'),
  imagePositionX: z.number().min(0).max(100),
  imagePositionY: z.number().min(0).max(100),
  illustrationSize: z.enum(['compact', 'standard', 'large']),
  altText: z.string().trim().max(200),
  enableAnimations: z.boolean(),
  animationIntensity: z.enum(['minimal', 'calm', 'lively']),
  cardSize: z.enum(['compact', 'standard', 'relaxed']),
  cardSpacing: z.enum(['tight', 'balanced', 'airy']),
  copperAccentIntensity: z.enum(['subtle', 'balanced', 'bold']),
  showEasygoingShowcase: z.boolean(),
  shortcuts: z.array(RelaxShortcutItemSchema).max(12),
});

export const RecommendedGameItemSchema = z.object({
  gameSlug: z.string().trim().min(1).max(80),
  enabled: z.boolean(),
  customLabel: z.string().trim().max(48),
  desktopArtwork: z.string().trim().max(500).refine(isValidHeroImagePath, 'Invalid desktop artwork path'),
  mobileArtwork: z.string().trim().max(500).refine(isValidHeroImagePath, 'Invalid mobile artwork path'),
  imagePositionX: z.number().min(0).max(100),
  imagePositionY: z.number().min(0).max(100),
});

export const HomepageRecommendedUpdateSchema = z.object({
  isEnabled: z.boolean(),
  eyebrowText: z.string().trim().max(80),
  heading: z.string().trim().min(1).max(80),
  description: z.string().trim().max(260),
  seeAllLabel: z.string().trim().min(1).max(36),
  seeAllHref: z.string().trim().min(1).max(400).refine(
    (val) => isValidHeroDestination(val, 'internal'),
    'See All destination must be an internal route starting with / or #.'
  ),
  featuredMode: z.enum(['dynamic', 'pinned']),
  pinnedFeaturedSlug: z.string().trim().min(1).max(80),
  selectionMode: z.enum(['dynamic', 'curated']),
  enableHoverZoom: z.boolean(),
  enableAnimations: z.boolean(),
  copperAccentIntensity: z.enum(['subtle', 'balanced', 'bold']),
  items: z.array(RecommendedGameItemSchema).min(1).max(30),
});

export const DiscoveryPortalItemSchema = z.object({
  gameSlug: z.string().trim().min(1).max(80),
  enabled: z.boolean(),
  surpriseEligible: z.boolean(),
  isRecentlyAdded: z.boolean(),
  customBadge: z.string().trim().max(40),
  customTitle: z.string().trim().max(60),
  customDescription: z.string().trim().max(200),
  customCategory: z.string().trim().max(40),
  ctaLabel: z.string().trim().min(1).max(32),
  detailsHref: z.string().trim().min(1).max(400).refine(
    (val) => isValidHeroDestination(val, 'internal'),
    'Details destination must be an internal route starting with / or #.'
  ),
  portalArtwork: z.string().trim().max(500).refine(isValidHeroImagePath, 'Invalid portal artwork path'),
  mobilePortalArtwork: z.string().trim().max(500).refine(isValidHeroImagePath, 'Invalid mobile portal artwork path'),
});

export const HomepageDiscoveryUpdateSchema = z.object({
  isEnabled: z.boolean(),
  eyebrowText: z.string().trim().max(80),
  heading: z.string().trim().min(1).max(80),
  description: z.string().trim().max(260),
  surpriseMeLabel: z.string().trim().min(1).max(36),
  allGamesLabel: z.string().trim().min(1).max(36),
  allGamesHref: z.string().trim().min(1).max(400).refine(
    (val) => isValidHeroDestination(val, 'internal'),
    'All Games destination must be an internal route starting with / or #.'
  ),
  defaultFeaturedSlug: z.string().trim().min(1).max(80),
  desktopPlatformAsset: z.string().trim().max(500).refine(isValidHeroImagePath, 'Invalid desktop platform path'),
  mobilePlatformAsset: z.string().trim().max(500).refine(isValidHeroImagePath, 'Invalid mobile platform path'),
  desktopBackground: z.enum(['obsidian', 'charcoal-glow', 'deep-bronze']),
  mobileBackground: z.enum(['obsidian', 'charcoal-glow', 'deep-bronze']),
  platformSize: z.enum(['compact', 'standard', 'expansive']),
  platformPositionY: z.number().min(-40).max(40),
  portalSize: z.enum(['sm', 'md', 'lg']),
  portalSpacing: z.enum(['compact', 'balanced', 'airy']),
  lightingIntensity: z.enum(['subtle', 'balanced', 'dramatic']),
  shadowIntensity: z.enum(['subtle', 'balanced', 'deep']),
  enableAnimations: z.boolean(),
  animationIntensity: z.enum(['minimal', 'calm', 'lively']),
  portals: z.array(DiscoveryPortalItemSchema).min(1).max(20),
});

export const FooterNavLinkSchema = z.object({
  id: z.string().trim().min(1).max(48),
  label: z.string().trim().min(1).max(48),
  href: z.string().trim().min(1).max(400).refine(
    (val) => isValidHeroDestination(val, 'internal'),
    'Footer nav link destination must be an internal route starting with / or #.'
  ),
  enabled: z.boolean(),
  visibilityRule: z.enum(['always', 'authenticated', 'guest', 'admin']),
});

export const FooterNavGroupSchema = z.object({
  id: z.string().trim().min(1).max(48),
  title: z.string().trim().min(1).max(48),
  links: z.array(FooterNavLinkSchema).max(12),
});

export const FooterSocialAccountSchema = z.object({
  id: z.string().trim().min(1).max(48),
  platform: z.enum(['discord', 'x', 'youtube', 'twitch', 'github', 'globe']),
  label: z.string().trim().min(1).max(40),
  url: z.string().trim().min(1).max(400).refine(
    (val) => val.startsWith('https://') || val.startsWith('http://'),
    'Social URL must start with https:// or http://'
  ),
  enabled: z.boolean(),
});

export const SiteFooterUpdateSchema = z.object({
  isEnabled: z.boolean(),
  footerBackground: z.enum(['obsidian', 'charcoal', 'gradient-bronze']),
  brandName: z.string().trim().min(1).max(40),
  brandLogoMode: z.enum(['cube-emblem', 'custom-image']),
  customLogoUrl: z.string().trim().max(500).refine(
    (v) => v === '' || isValidHeroImagePath(v),
    'Invalid custom logo path'
  ),
  tagline: z.string().trim().max(120),
  copyrightText: z.string().trim().min(1).max(120),
  copyrightYearMode: z.enum(['auto', 'custom']),
  customCopyrightYear: z.string().trim().max(16),
  footerSpacing: z.enum(['compact', 'standard', 'spacious']),
  heroEyebrow: z.string().trim().max(48),
  heroHeading: z.string().trim().min(1).max(80),
  heroHeadingHighlight: z.string().trim().max(50),
  heroDescription: z.string().trim().max(260),
  primaryCtaLabel: z.string().trim().min(1).max(40),
  primaryCtaHref: z.string().trim().min(1).max(400).refine(
    (val) => isValidHeroDestination(val, 'internal'),
    'Invalid primary CTA route'
  ),
  primaryCtaVisible: z.boolean(),
  secondaryCtaLabel: z.string().trim().min(1).max(40),
  secondaryCtaHref: z.string().trim().min(1).max(400).refine(
    (val) => isValidHeroDestination(val, 'internal'),
    'Invalid secondary CTA route'
  ),
  secondaryCtaVisible: z.boolean(),
  mascotArtwork: z.string().trim().max(500).refine(isValidHeroImagePath, 'Invalid mascot path'),
  controllerArtwork: z.string().trim().max(500).refine(isValidHeroImagePath, 'Invalid controller path'),
  accessoryArtwork: z.string().trim().max(500).refine(isValidHeroImagePath, 'Invalid accessory path'),
  desktopArtwork: z.string().trim().max(500).refine(isValidHeroImagePath, 'Invalid desktop artwork path'),
  mobileArtwork: z.string().trim().max(500).refine(isValidHeroImagePath, 'Invalid mobile artwork path'),
  imagePositionX: z.number().min(0).max(100),
  imagePositionY: z.number().min(0).max(100),
  imageSize: z.enum(['compact', 'standard', 'large']),
  enableAnimations: z.boolean(),
  animationIntensity: z.enum(['minimal', 'calm', 'lively']),
  sceneBackground: z.enum(['obsidian-glow', 'bronze-studio', 'matte-dark']),
  navGroups: z.array(FooterNavGroupSchema).max(6),
  multiplayerPanel: z.object({
    visible: z.boolean(),
    eyebrow: z.string().trim().max(48),
    heading: z.string().trim().min(1).max(60),
    description: z.string().trim().max(200),
    trophyArtwork: z.string().trim().max(500).refine(isValidHeroImagePath, 'Invalid trophy path'),
    primaryButtonLabel: z.string().trim().min(1).max(40),
    primaryButtonHref: z.string().trim().min(1).max(400).refine(
      (val) => isValidHeroDestination(val, 'internal'),
      'Invalid primary button route'
    ),
    secondaryButtonLabel: z.string().trim().min(1).max(40),
    secondaryButtonHref: z.string().trim().min(1).max(400).refine(
      (val) => isValidHeroDestination(val, 'internal'),
      'Invalid secondary button route'
    ),
  }),
  legalLinks: z.array(
    z.object({
      id: z.string().trim().min(1).max(48),
      label: z.string().trim().min(1).max(40),
      href: z.string().trim().min(1).max(400).refine(
        (val) => isValidHeroDestination(val, 'internal'),
        'Invalid legal route'
      ),
      enabled: z.boolean(),
    })
  ).max(6),
  socialLinks: z.array(FooterSocialAccountSchema).max(8),
  panelDimensions: z.enum(['compact', 'standard', 'wide']),
  navSpacing: z.enum(['tight', 'balanced', 'airy']),
  borderIntensity: z.enum(['subtle', 'balanced', 'bold']),
  shadowIntensity: z.enum(['subtle', 'balanced', 'deep']),
  copperAccentIntensity: z.enum(['subtle', 'balanced', 'bold']),
  responsiveMode: z.enum(['auto-accordion', 'always-grid']),
});

export const EasygoingGameItemSchema = z.object({
  gameSlug: z.string().trim().min(1).max(80),
  enabled: z.boolean(),
  customTitle: z.string().trim().max(72),
  customDescription: z.string().trim().max(240),
  badgeLabel: z.string().trim().max(32),
  desktopArtwork: z.string().trim().max(500).refine(isValidHeroImagePath, 'Invalid desktop artwork path'),
  mobileArtwork: z.string().trim().max(500).refine(isValidHeroImagePath, 'Invalid mobile artwork path'),
  imagePositionX: z.number().min(0).max(100),
  imagePositionY: z.number().min(0).max(100),
  altText: z.string().trim().max(200),
});

export const HomepageEasygoingUpdateSchema = z.object({
  isEnabled: z.boolean(),
  eyebrowText: z.string().trim().max(80),
  heading: z.string().trim().min(1).max(96),
  description: z.string().trim().max(260),
  exploreAllLabel: z.string().trim().min(1).max(40),
  exploreAllHref: z.string().trim().min(1).max(400).refine(
    (val) => isValidHeroDestination(val, 'internal'),
    'Explore All destination must be an internal route starting with / or #.'
  ),
  sectionSpacing: z.enum(['compact', 'editorial', 'spacious']),
  layoutMode: z.enum(['editorial-split', 'featured-top']),
  featuredGameSlug: z.string().trim().min(1).max(80),
  featuredSize: z.enum(['standard', 'large', 'cinematic']),
  secondarySize: z.enum(['compact', 'standard', 'tall']),
  gridSpacing: z.enum(['tight', 'balanced', 'airy']),
  imageAspectRatio: z.enum(['16/9', '16/10', '4/3']),
  borderIntensity: z.enum(['subtle', 'balanced', 'bold']),
  shadowIntensity: z.enum(['subtle', 'balanced', 'deep']),
  copperAccentIntensity: z.enum(['subtle', 'balanced', 'bold']),
  enableHoverAnimation: z.boolean(),
  items: z.array(EasygoingGameItemSchema).min(1).max(30),
});

export const AdventuresGameItemSchema = z.object({
  gameSlug: z.string().trim().min(1).max(80),
  enabled: z.boolean(),
  featured: z.boolean(),
  customCategoryLabel: z.string().trim().max(48),
  customPlayerModeLabel: z.string().trim().max(32),
  desktopArtwork: z.string().trim().max(500).refine(isValidHeroImagePath, 'Invalid desktop artwork path'),
  mobileArtwork: z.string().trim().max(500).refine(isValidHeroImagePath, 'Invalid mobile artwork path'),
  imagePositionX: z.number().min(0).max(100),
  imagePositionY: z.number().min(0).max(100),
  altText: z.string().trim().max(200),
});

export const HomepageAdventuresUpdateSchema = z.object({
  isEnabled: z.boolean(),
  heading: z.string().trim().min(1).max(80),
  description: z.string().trim().max(240),
  viewAllLabel: z.string().trim().min(1).max(40),
  viewAllHref: z.string().trim().min(1).max(400).refine(
    (val) => isValidHeroDestination(val, 'internal'),
    'View All destination must be an internal route starting with / or #.'
  ),
  sectionSpacing: z.enum(['compact', 'editorial', 'spacious']),
  backgroundStyle: z.enum(['obsidian', 'slate-dark', 'gradient-subtle']),
  cardWidth: z.enum(['compact', 'standard', 'wide']),
  cardHeight: z.enum(['compact', 'standard', 'tall']),
  thumbnailAspectRatio: z.enum(['16/9', '16/10', '4/3']),
  cardSpacing: z.enum(['tight', 'balanced', 'airy']),
  borderRadius: z.enum(['md', 'lg', 'xl']),
  shadowIntensity: z.enum(['subtle', 'balanced', 'deep']),
  hoverEffect: z.enum(['lift', 'copper-glow', 'depth']),
  enableAnimations: z.boolean(),
  items: z.array(AdventuresGameItemSchema).min(1).max(30),
});

export const ApexCircuitFeatureItemSchema = z.object({
  id: z.string().trim().min(1).max(48),
  enabled: z.boolean(),
  eyebrow: z.string().trim().max(48),
  title: z.string().trim().min(1).max(64),
  description: z.string().trim().max(260),
  image: z.string().trim().max(500).refine(isValidHeroImagePath, 'Invalid feature image path'),
});

export const ApexCircuitGalleryItemSchema = z.object({
  id: z.string().trim().min(1).max(48),
  enabled: z.boolean(),
  title: z.string().trim().min(1).max(64),
  caption: z.string().trim().max(200),
  image: z.string().trim().max(500).refine(isValidHeroImagePath, 'Invalid gallery image path'),
});

export const ApexCircuitSpecItemSchema = z.object({
  id: z.string().trim().min(1).max(48),
  label: z.string().trim().min(1).max(48),
  value: z.string().trim().min(1).max(96),
});

export const ApexCircuitControlItemSchema = z.object({
  action: z.string().trim().min(1).max(48),
  keys: z.array(z.string().trim().min(1).max(24)).min(1).max(6),
});

export const GameApexCircuitUpdateSchema = z.object({
  isEnabled: z.boolean(),
  eyebrowText: z.string().trim().max(80),
  mainTitle: z.string().trim().min(1).max(64),
  highlightedTitle: z.string().trim().max(40),
  supportingHeadline: z.string().trim().max(80),
  description: z.string().trim().max(260),
  primaryCtaLabel: z.string().trim().min(1).max(36),
  primaryCtaAction: z.enum(['inline-player', 'play-route']),
  primaryCtaHref: z.string().trim().min(1).max(400).refine(
    (val) => isValidHeroDestination(val, 'internal'),
    'Primary CTA destination must be an internal route starting with / or #.'
  ),
  secondaryCtaLabel: z.string().trim().min(1).max(36),
  secondaryCtaHref: z.string().trim().min(1).max(400).refine(
    (val) => isValidHeroDestination(val, 'internal'),
    'Secondary CTA destination must be an internal route starting with / or #.'
  ),
  categoryLabel: z.string().trim().min(1).max(40),
  playerModeLabel: z.string().trim().min(1).max(40),
  controlsSummary: z.string().trim().max(96),
  desktopBackground: z.string().trim().max(500).refine(isValidHeroImagePath, 'Invalid desktop background path'),
  mobileBackground: z.string().trim().max(500).refine(isValidHeroImagePath, 'Invalid mobile background path'),
  carArtwork: z.string().trim().max(500).refine(isValidHeroImagePath, 'Invalid car artwork path'),
  carPositionX: z.number().min(0).max(100),
  carPositionY: z.number().min(0).max(100),
  heroPositionX: z.number().min(0).max(100),
  heroPositionY: z.number().min(0).max(100),
  lightingMood: z.enum(['copper-twilight', 'floodlit-obsidian', 'sunset-bronze']),
  aboutTitle: z.string().trim().min(1).max(96),
  aboutDescription: z.string().trim().max(600),
  heroHeight: z.enum(['compact', 'cinematic', 'immersive']),
  textPosition: z.enum(['left', 'bottom-left']),
  backgroundOverlay: z.enum(['subtle', 'balanced', 'dramatic']),
  copperAccentIntensity: z.enum(['subtle', 'balanced', 'bold']),
  enableAnimations: z.boolean(),
  enableInteractive3DInspect: z.boolean(),
  features: z.array(ApexCircuitFeatureItemSchema).max(8),
  specifications: z.array(ApexCircuitSpecItemSchema).max(10),
  controls: z.array(ApexCircuitControlItemSchema).max(8),
  gallery: z.array(ApexCircuitGalleryItemSchema).max(12),
});
