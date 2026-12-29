export type WoodSpecies = 'Pinus Aparelhado' | 'Eucalipto Aparelhado';

export type SheetMaterial =
  | 'Compensado Naval'
  | 'Compensado Virola'
  | 'MDF Cru'
  | 'MDF Branco';

export type CasterSizeId = '2in' | '3in' | '4in' | '5in';

export type RailJointType =
  | 'meia_madeira'
  | 'mortise_tenon'
  | 'dovetail'
  | 'espiga'
  | 'macho_femea';

export type ViewMode = '3d' | 'parts3d' | 'cutting' | 'materials' | 'weights' | 'execution' | 'tools' | 'guide';

export type Parts3DGroupFilter = 'all' | 'sheets' | 'lumber' | 'ttrack' | 'hardware';
export type Parts3DGroupMode = 'module' | 'material';

export type CameraPreset = 'perspective' | 'front' | 'side' | 'top' | 'bottom' | 'wall';

export type PartModule =
  | 'Tampo'
  | 'Quadro Estrutural'
  | 'Pernas Esquerda'
  | 'Pernas Direita'
  | 'Travessas de Travamento'
  | 'Fixação na Parede'
  | 'Prateleira Inferior';

export type SheetStandardId = 'plywood_2440' | 'mdf_2750' | 'sheet_2200' | 'custom';

export type BarLengthStandardId =
  | 'bar_300'
  | 'bar_400'
  | 'bar_500'
  | 'bar_800'
  | 'bar_1000'
  | 'bar_1200'
  | 'bar_2000'
  | 'bar_2500'
  | 'bar_3000'
  | 'bar_4000'
  | 'custom';

export type PurchaseCategory =
  | 'Chapas'
  | 'Madeira Maciça'
  | 'Rodízios & Movimento'
  | 'Dobradiças & Trincos'
  | 'Parafusos & Fixação'
  | 'Acabamento & Cola'
  | 'Extras';

export interface LumberSection {
  id: string;
  label: string;
  widthMm: number;  // menor dimensão (espessura / face)
  heightMm: number; // maior dimensão (altura / largura)
  isSquare?: boolean;
  defaultPricePerMeterBRL: number;
}

export interface CasterSpec {
  id: CasterSizeId;
  label: string;
  wheelDiameterMm: number;
  totalHeightMm: number;
  wheelWidthMm: number;
  plateSizeMm: number;
  loadCapacityKgEach: number;
  weightKgEach: number;
  defaultPriceEachBRL: number;
}

export interface WorkbenchConfig {
  // Dimensões principais (mm)
  tableLengthMm: number;
  tableDepthMm: number;
  workingHeightMm: number;
  overhangMm: number;
  overhangMode?: 'all_sides' | 'back_only';
  /** @deprecated Calculado automaticamente pela altura da bancada */
  wallLedgerHeightMm?: number;
  stretcherHeightFromFloorMm: number;

  // Tampo
  topMaterial: SheetMaterial;
  topThicknessMm: number; // 15, 18, 25, 30
  doubleTop: boolean;
  secondTopThicknessMm?: number; // 6, 10, 15, 18, 25, 30 (padrão = topThicknessMm)
  includeDogHoles?: boolean;
  dogHoleDiameterMm?: 19 | 20;
  dogHoleSpacingMm?: 96 | 100;
  dogHoleEdgeGuideMm?: 64 | 96 | 128 | 160 | 192 | 224 | 256;
  dogHoleMarginMm?: number;
  includeFrontApronDogHoles?: boolean;
  includeTTrack?: boolean;
  includeFrontApronTTrack?: boolean;
  tTrackLayout?: 'double_long' | 'l_shape' | 'zoned';
  tTrackColor?: 'white' | 'blue' | 'red';
  tTrackBarLengthMm?: number;
  tTrackAvailableBarLengthsMm?: number[];
  tTrackUseMixedBars?: boolean;
  includeVise?: boolean;
  visePosition?: 'front_left' | 'front_right' | 'side_right';

  // Madeira Maciça
  woodSpecies: WoodSpecies;
  apronSectionId: string;     // ex: '45x90'
  legSectionId: string;       // ex: '70x70'
  stretcherSectionId: string; // ex: '45x90'
  stretcherCount?: 1 | 2;
  railJointType?: RailJointType;

  // Rodízios e Opcionais
  casterSize: CasterSizeId;
  flipCasters?: boolean;
  flipCastersDeployed?: boolean;
  includeLowerShelf: boolean;
  alignShelfToTableSaw?: boolean;
  shelfThicknessMm: number;
  lowerShelfCleatDirection?: 'longitudinal' | 'transversal' | 'full';
  lowerShelfLatchOffsetMm?: number;
  includeBottomShelf?: boolean;
  bottomShelfThicknessMm?: number;
  bottomShelfHeightFromFloorMm?: number;
  wallBackMode?: 'full' | 'strips';
  wallStripMaterialMode?: 'lumber' | 'plywood';
  wallStripHeightMm?: number;
  wallCenterOrganizer?: 'none' | 'multiboard' | 'pegboard' | 'french_cleat' | 'solid';
  wallBackThicknessMm?: number;
  wallLipWidthMm?: 70 | 100 | 150;
  wallLatchOffsetMm?: number;
  topRailThicknessMm?: number;
  topRailPosition?: 'top' | 'bottom';
  apronThicknessMm?: number;
  apronHeightMm?: number;
  autoApronHeight?: boolean;
  includeTableSaw?: boolean;
  closeTableSawCutout?: boolean;
  tableSawSide?: 'left' | 'right';
  tableSawOffsetMm?: number;
  tableSawExtensionMm?: number;
  includeRouterTable?: boolean;
  routerKitId?: 'plate_205x164' | 'fnicel_c8_240x200' | 'lift_240x200_60';
  routerRotationDeg?: 0 | 90 | 180 | 270;
  routerOffsetXMm?: number;
  routerOffsetZMm?: number;
  includeMiterSaw?: boolean;
  closeMiterCutout?: boolean;
  miterSawOffsetXMm?: number;
  miterSawOffsetZMm?: number;
  miterSawRotationDeg?: 0 | 90 | 180 | 270;
  miterSawAngleDeg?: number;
  miterSawBevelDeg?: number;
}

export interface BenchPart {
  id: string;
  key: string;
  label: string;
  module: PartModule;
  kind: 'sheet' | 'lumber';
  material: string;
  sectionLabel?: string; // ex: '45×90 mm'
  lengthMm: number;
  widthMm: number;
  thicknessMm: number;
  qty: number;
  areaM2Each: number;
  totalAreaM2: number;
  linearMEach: number;
  totalLinearM: number;
  weightKgEach: number;
  totalWeightKg: number;
  notes?: string;
}

export interface HardwareItemSpec {
  id: string;
  name: string;
  category: PurchaseCategory;
  spec: string;
  qty: number;
  unit: string;
  unitWeightKg: number;
  defaultUnitPriceBRL: number;
}

export interface BenchValidationIssue {
  severity: 'error' | 'warning' | 'ok';
  code: string;
  title: string;
  detail: string;
}

export interface WeightSummary {
  topKg: number;
  lumberKg: number;
  shelfKg: number;
  hardwareKg: number;
  totalBenchKg: number;
  wallMountedKg: number; // peso que fica pendurado na parede (sem prateleira solta)
  castersTotalCapacityKg: number;
}

export interface DerivedDimensions {
  effectiveTopT: number;
  frameL: number;
  frameD: number;
  apronT: number;
  apronH: number;
  innerFrameL: number;
  innerFrameD: number;
  bayClearL: number;
  legW: number;
  legD: number;
  railT: number;
  railH: number;
  strT: number;
  strH: number;
  casterHeightMm: number;
  casterWheelDiaMm: number;
  casterPlateMm: number;
  legTotalWithCaster: number;
  woodLegLength: number;
  legFrameDepth: number;
  legCrossRailLength: number;
  stretcherLength: number;
  legClearanceMm: number;
  cavityDepthClearanceMm: number;
  wallLedgerHeightMm: number;
  wallTopHeightMm: number;
  lowerShelfLength: number;
  lowerShelfDepth: number;
  wallLedgerLength: number;
  wallLedgerT: number;
  wallLedgerH: number;
  backPanelLengthMm: number;
  backPanelHeightMm: number;
  backPanelThicknessMm: number;
  maxTopLengthMm: number;
  maxTopDepthMm: number;
}

export interface BenchGeometryModel {
  config: WorkbenchConfig;
  dims: DerivedDimensions;
  parts: BenchPart[];
  hardware: HardwareItemSpec[];
  validations: BenchValidationIssue[];
  weight: WeightSummary;
  hasErrors: boolean;
  hasWarnings: boolean;
}

export interface SheetGroupOverride {
  sheetStandard?: SheetStandardId;
  customSheetW?: number;
  customSheetH?: number;
  sheetKerfMm?: number;
  sheetMarginMm?: number;
  allowRotation?: boolean;
  groupMachiningTogether?: boolean;
}

export interface BarGroupOverride {
  barStandard?: BarLengthStandardId;
  customBarLengthMm?: number;
  barKerfMm?: number;
}

export interface CuttingSettings {
  sheetStandard: SheetStandardId;
  customSheetW: number;
  customSheetH: number;
  sheetKerfMm: number;
  sheetMarginMm: number;
  sheetGroupOverrides?: Record<string, SheetGroupOverride>;
  barStandard: BarLengthStandardId;
  customBarLengthMm: number;
  barKerfMm: number;
  barGroupOverrides?: Record<string, BarGroupOverride>;
}

export interface PurchaseItem {
  id: string;
  sourceKey: string; // chave determinística para sincronizar com o projeto
  name: string;
  category: PurchaseCategory;
  spec: string;
  qty: number;
  unit: string;
  unitPriceBRL: number;
  purchased: boolean;
  isCustom?: boolean;
  notes?: string;
}

export interface WorkbenchProject {
  id: string;
  name: string;
  createdAt: string;
  updatedAt: string;
  config: WorkbenchConfig;
  cuttingSettings: CuttingSettings;
  purchases: PurchaseItem[];
}

export interface WorkbenchPreset {
  id: string;
  name: string;
  subtitle: string;
  config: WorkbenchConfig;
}

export type WorkbenchGroupKey =
  | 'top'
  | 'apron'
  | 'leftLeg'
  | 'rightLeg'
  | 'stretchers'
  | 'lowerShelf'
  | 'wallMount'
  | 'tableSaw'
  | 'router'
  | 'miterSaw'
  | 'tTrack'
  | 'vise'
  | 'multiboard'
  | 'chains'
  | 'wallTop';

export type WorkbenchGroupVisibility = Record<WorkbenchGroupKey, boolean>;
