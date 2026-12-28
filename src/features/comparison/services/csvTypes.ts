import type {
  AppSettings,
  PropertyOffer,
  SavedComparisonGroup,
} from '@/types/property';

export interface CsvImportWarning {
  rowNumber: number;
  offerName: string;
  message: string;
}

export interface CsvImportResult {
  offers: PropertyOffer[];
  warnings: CsvImportWarning[];
  errors: string[];
  headersFound: string[];
  sourceFormat?: 'csv' | 'json';
  comparisons?: SavedComparisonGroup[];
  settings?: Partial<AppSettings>;
  activePropertyIds?: string[];
}

export interface FullAppBackup {
  app: 'propvalue';
  version: number;
  exportedAt: string;
  properties: PropertyOffer[];
  comparisons: SavedComparisonGroup[];
  settings: AppSettings;
  activePropertyIds: string[];
}
