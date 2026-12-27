import {
  CasterSizeId,
  CasterSpec,
  CuttingSettings,
  LumberSection,
  SheetMaterial,
  WorkbenchConfig,
  WorkbenchPreset,
  WoodSpecies
} from '../types/workbench';

export const WOOD_SPECIES_CATALOG: Record<
  WoodSpecies,
  { densityKgM3: number; colorHex: string; grainHex: string; priceMultiplier: number }
> = {
  'Pinus Aparelhado': {
    densityKgM3: 520,
    colorHex: '#dfc195',
    grainHex: '#c69e69',
    priceMultiplier: 1.0
  },
  'Eucalipto Aparelhado': {
    densityKgM3: 720,
    colorHex: '#c89b6e',
    grainHex: '#9d7046',
    priceMultiplier: 1.35
  }
};

export const SHEET_MATERIAL_CATALOG: Record<
  SheetMaterial,
  {
    densityKgM3: number;
    colorHex: string;
    edgeHex: string;
    pricePerSheet18mmBRL: number;
  }
> = {
  'Compensado Naval': {
    densityKgM3: 620,
    colorHex: '#d8b98a',
    edgeHex: '#b38b59',
    pricePerSheet18mmBRL: 265
  },
  'Compensado Virola': {
    densityKgM3: 560,
    colorHex: '#e3c89e',
    edgeHex: '#c49f6c',
    pricePerSheet18mmBRL: 215
  },
  'MDF Cru': {
    densityKgM3: 740,
    colorHex: '#c5a277',
    edgeHex: '#a38056',
    pricePerSheet18mmBRL: 195
  },
  'MDF Branco': {
    densityKgM3: 750,
    colorHex: '#eceef2',
    edgeHex: '#c5a277',
    pricePerSheet18mmBRL: 245
  }
};

export const APRON_SECTIONS: LumberSection[] = [
  { id: '40x80', label: 'Caibro 40×80 mm', widthMm: 40, heightMm: 80, defaultPricePerMeterBRL: 13.5 },
  { id: '45x90', label: 'Caibro 45×90 mm (2×4")', widthMm: 45, heightMm: 90, defaultPricePerMeterBRL: 16.5 },
  { id: '50x100', label: 'Vigote 50×100 mm', widthMm: 50, heightMm: 100, defaultPricePerMeterBRL: 21.0 },
  { id: '45x120', label: 'Vigote 45×120 mm', widthMm: 45, heightMm: 120, defaultPricePerMeterBRL: 23.0 }
];

export const LEG_SECTIONS: LumberSection[] = [
  { id: '50x50', label: 'Caibro 50×50 mm', widthMm: 50, heightMm: 50, isSquare: true, defaultPricePerMeterBRL: 12.0 },
  { id: '60x60', label: 'Caibro 60×60 mm (6×6 cm)', widthMm: 60, heightMm: 60, isSquare: true, defaultPricePerMeterBRL: 17.0 },
  { id: '70x70', label: 'Caibro 70×70 mm', widthMm: 70, heightMm: 70, isSquare: true, defaultPricePerMeterBRL: 22.0 },
  { id: '90x90', label: 'Pilar 90×90 mm (4×4")', widthMm: 90, heightMm: 90, isSquare: true, defaultPricePerMeterBRL: 34.0 }
];

export const STRETCHER_SECTIONS: LumberSection[] = [
  { id: '30x70', label: 'Sarrafo 30×70 mm', widthMm: 30, heightMm: 70, defaultPricePerMeterBRL: 10.5 },
  { id: '50x50', label: 'Caibro 50×50 mm', widthMm: 50, heightMm: 50, isSquare: true, defaultPricePerMeterBRL: 12.0 },
  { id: '60x60', label: 'Caibro 60×60 mm (6×6 cm)', widthMm: 60, heightMm: 60, isSquare: true, defaultPricePerMeterBRL: 17.0 },
  { id: '40x80', label: 'Caibro 40×80 mm', widthMm: 40, heightMm: 80, defaultPricePerMeterBRL: 13.5 },
  { id: '45x90', label: 'Caibro 45×90 mm (2×4")', widthMm: 45, heightMm: 90, defaultPricePerMeterBRL: 16.5 },
  { id: '50x100', label: 'Vigote 50×100 mm', widthMm: 50, heightMm: 100, defaultPricePerMeterBRL: 21.0 }
];

export const ALL_LUMBER_SECTIONS: Record<string, LumberSection> = [
  ...APRON_SECTIONS,
  ...LEG_SECTIONS,
  ...STRETCHER_SECTIONS,
  { id: '20x45', label: 'Sarrafo 20×45 mm', widthMm: 20, heightMm: 45, defaultPricePerMeterBRL: 6.5 },
  { id: '20x90', label: 'Tábua 20×90 mm', widthMm: 20, heightMm: 90, defaultPricePerMeterBRL: 9.5 }
].reduce<Record<string, LumberSection>>((acc, sec) => {
  acc[sec.id] = sec;
  return acc;
}, {});

export const CASTER_CATALOG: Record<CasterSizeId, CasterSpec> = {
  '2in': {
    id: '2in',
    label: 'Rodízio 2" (50 mm) c/ freio — Alt. 74 mm (400 kg/4 un)',
    wheelDiameterMm: 50,
    totalHeightMm: 74,
    wheelWidthMm: 28,
    plateSizeMm: 70,
    loadCapacityKgEach: 100,
    weightKgEach: 0.42,
    defaultPriceEachBRL: 11.99
  },
  '3in': {
    id: '3in',
    label: 'Rodízio 3" (75 mm) c/ trava — Alt. 100 mm',
    wheelDiameterMm: 75,
    totalHeightMm: 100,
    wheelWidthMm: 32,
    plateSizeMm: 68,
    loadCapacityKgEach: 75,
    weightKgEach: 0.65,
    defaultPriceEachBRL: 38
  },
  '4in': {
    id: '4in',
    label: 'Rodízio 4" (100 mm) c/ trava — Alt. 128 mm',
    wheelDiameterMm: 100,
    totalHeightMm: 128,
    wheelWidthMm: 38,
    plateSizeMm: 85,
    loadCapacityKgEach: 110,
    weightKgEach: 1.05,
    defaultPriceEachBRL: 58
  },
  '5in': {
    id: '5in',
    label: 'Rodízio 5" (125 mm) c/ trava — Alt. 155 mm',
    wheelDiameterMm: 125,
    totalHeightMm: 155,
    wheelWidthMm: 42,
    plateSizeMm: 95,
    loadCapacityKgEach: 150,
    weightKgEach: 1.45,
    defaultPriceEachBRL: 82
  }
};

export const SHEET_STANDARDS = [
  { id: 'plywood_2440' as const, label: 'Compensado Naval 2440 × 1220 mm', widthMm: 2440, heightMm: 1220 },
  { id: 'sheet_2200' as const, label: 'Compensado Naval 2200 × 1600 mm', widthMm: 2200, heightMm: 1600 },
  { id: 'mdf_2750' as const, label: 'MDF 2750 × 1830 mm', widthMm: 2750, heightMm: 1830 },
  { id: 'custom' as const, label: 'Personalizada', widthMm: 2440, heightMm: 1220 }
];

export const BAR_STANDARDS = [
  { id: 'bar_300' as const, label: 'Barra 30 cm (300 mm)', lengthMm: 300 },
  { id: 'bar_400' as const, label: 'Barra 40 cm (400 mm)', lengthMm: 400 },
  { id: 'bar_500' as const, label: 'Barra 50 cm (500 mm)', lengthMm: 500 },
  { id: 'bar_800' as const, label: 'Barra 80 cm (800 mm)', lengthMm: 800 },
  { id: 'bar_1000' as const, label: 'Barra 1,0 m (1000 mm)', lengthMm: 1000 },
  { id: 'bar_1200' as const, label: 'Barra 1,2 m (1200 mm)', lengthMm: 1200 },
  { id: 'bar_2000' as const, label: 'Barra 2,0 m (2000 mm)', lengthMm: 2000 },
  { id: 'bar_2500' as const, label: 'Barra 2,5 m (2500 mm)', lengthMm: 2500 },
  { id: 'bar_3000' as const, label: 'Barra 3,0 m (3000 mm)', lengthMm: 3000 },
  { id: 'bar_4000' as const, label: 'Barra 4,0 m (4000 mm)', lengthMm: 4000 },
  { id: 'custom' as const, label: 'Personalizada', lengthMm: 3000 }
];

export const DEFAULT_CUTTING_SETTINGS: CuttingSettings = {
  sheetStandard: 'plywood_2440',
  customSheetW: 2440,
  customSheetH: 1220,
  sheetKerfMm: 3,
  sheetMarginMm: 0,
  barStandard: 'bar_3000',
  customBarLengthMm: 3000,
  barKerfMm: 3
};

export const DEFAULT_WORKBENCH_CONFIG: WorkbenchConfig = {
  tableLengthMm: 2100,
  tableDepthMm: 850,
  workingHeightMm: 880,
  overhangMm: 25,
  stretcherHeightFromFloorMm: 260,
  topMaterial: 'Compensado Naval',
  topThicknessMm: 18,
  doubleTop: false,
  woodSpecies: 'Pinus Aparelhado',
  apronSectionId: '45x90',
  legSectionId: '70x70',
  stretcherSectionId: '45x90',
  casterSize: '2in',
  includeLowerShelf: false,
  shelfThicknessMm: 18,
  lowerShelfCleatDirection: 'transversal',
  wallBackThicknessMm: 10
};

export const WORKBENCH_PRESETS: WorkbenchPreset[] = [
  {
    id: 'compact',
    name: 'Compacta',
    subtitle: '190 × 70 × 81 cm • Rodízio 3"',
    config: {
      ...DEFAULT_WORKBENCH_CONFIG,
      tableLengthMm: 1900,
      tableDepthMm: 700,
      workingHeightMm: 810,
      overhangMm: 20,
      apronSectionId: '40x80',
      legSectionId: '50x50',
      stretcherSectionId: '40x80',
      casterSize: '2in',
      doubleTop: false,
      includeLowerShelf: false
    }
  },
  {
    id: 'standard',
    name: 'Padrão Garagem',
    subtitle: '210 × 85 × 88 cm • Rodízio 3"',
    config: { ...DEFAULT_WORKBENCH_CONFIG }
  },
  {
    id: 'heavy',
    name: 'Oficina Pesada',
    subtitle: '220 × 100 × 90 cm • Naval 25 mm + 4"',
    config: {
      ...DEFAULT_WORKBENCH_CONFIG,
      tableLengthMm: 2200,
      tableDepthMm: 1000,
      workingHeightMm: 900,
      overhangMm: 25,
      topMaterial: 'Compensado Naval',
      topThicknessMm: 25,
      doubleTop: false,
      woodSpecies: 'Eucalipto Aparelhado',
      apronSectionId: '50x100',
      legSectionId: '90x90',
      stretcherSectionId: '50x100',
      casterSize: '4in',
      includeLowerShelf: false,
      shelfThicknessMm: 18
    }
  }
];
