export type WaterDifficulty = 'easy' | 'medium' | 'hard' | 'expert';

export type LiquidColorId =
  | 'crimson'
  | 'azure'
  | 'emerald'
  | 'amber'
  | 'violet'
  | 'coral'
  | 'teal'
  | 'orange'
  | 'indigo'
  | 'lime'
  | 'magenta'
  | 'slate';

export interface LiquidColorDef {
  id: LiquidColorId;
  name: string;
  hex: string;
  rgb: [number, number, number];
}

export const LIQUID_COLORS: readonly LiquidColorDef[] = [
  { id: 'crimson', name: 'Deep Red', hex: '#690b04', rgb: [0.412, 0.043, 0.016] },
  { id: 'amber', name: 'Amber Brown', hex: '#855103', rgb: [0.522, 0.318, 0.012] },
  { id: 'lime', name: 'Golden Yellow', hex: '#e3e307', rgb: [0.89, 0.89, 0.027] },
  { id: 'indigo', name: 'Royal Blue', hex: '#070987', rgb: [0.027, 0.035, 0.529] },
  { id: 'magenta', name: 'Dark Pink', hex: '#7a054b', rgb: [0.478, 0.02, 0.294] },
  { id: 'teal', name: 'Electric Cyan', hex: '#09bade', rgb: [0.035, 0.729, 0.871] },
  { id: 'emerald', name: 'Forest Green', hex: '#011f17', rgb: [0.004, 0.122, 0.09] },
  { id: 'orange', name: 'Chocolate Brown', hex: '#361c03', rgb: [0.212, 0.11, 0.012] },
  { id: 'azure', name: 'Sapphire Blue', hex: '#397ff7', rgb: [0.224, 0.498, 0.969] },
] as const;

export type TubeState = LiquidColorId[];

export interface PourMove {
  from: number;
  to: number;
  color: LiquidColorId;
  amount: number;
  completedDestTube: boolean;
}

export interface LevelConfig {
  level: number;
  difficulty: WaterDifficulty;
  numColors: number;
  emptyTubes: number;
  initialTubes: TubeState[];
  parMoves: number;
  starThresholds: [number, number, number]; // max moves for [1 star (any), 2 stars, 3 stars]
}

export interface LevelProgressRecord {
  completed: boolean;
  stars: 0 | 1 | 2 | 3;
  bestMoves: number | null;
}

export interface WaterSortProgressState {
  unlockedLevel: number;
  crystals: number;
  levels: Record<number, LevelProgressRecord>;
  tutorialCompleted?: boolean;
}

export interface WaterSortSettings {
  sfxEnabled: boolean;
  sfxVolume: number;
  graphicsQuality: 'low' | 'medium' | 'high';
}

export interface WaterSortHudState {
  level: number;
  difficulty: WaterDifficulty;
  moves: number;
  parMoves: number;
  undoCount: number;
  canAddExtraTube: boolean;
  extraTubeCost: number;
  crystals: number;
  selectedTube: number | null;
  hintMove: { from: number; to: number } | null;
  isAnimating: boolean;
  completedTubes: number;
  totalColorTubes: number;
}

export interface VictorySummary {
  level: number;
  difficulty: WaterDifficulty;
  moves: number;
  parMoves: number;
  starsEarned: 1 | 2 | 3;
  crystalsEarned: number;
  isBestMoves: boolean;
  nextLevelUnlocked: number | null;
}
