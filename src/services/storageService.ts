import type {
  AppSettings,
  PropertyOffer,
  SavedComparisonGroup,
} from '@/types/property';
import {
  DEFAULT_APP_SETTINGS,
  createSampleOffers,
  createSampleSavedComparison,
} from '@/data/defaults';

const STORAGE_KEYS = {
  properties: 'propvalue.properties.v1',
  comparisons: 'propvalue.comparisons.v1',
  settings: 'propvalue.settings.v1',
  activeComparisonIds: 'propvalue.activeComparisonIds.v1',
  initialized: 'propvalue.initialized.v1',
  sampleVersion: 'propvalue.sampleVersion',
} as const;

const CURRENT_SAMPLE_VERSION = '5';

/**
 * Backend-ready repository interface.
 * Initial implementation persists to LocalStorage; future versions can swap
 * in an API-backed repository without changing UI or calculation components.
 */
export interface DataRepository {
  loadInitialState(): {
    properties: PropertyOffer[];
    comparisons: SavedComparisonGroup[];
    settings: AppSettings;
    activePropertyIds: string[];
  };
  saveProperties(properties: PropertyOffer[]): void;
  saveComparisons(comparisons: SavedComparisonGroup[]): void;
  saveSettings(settings: AppSettings): void;
  saveActivePropertyIds(ids: string[]): void;
  clearAllData(): void;
}

function safeReadJson<T>(key: string): T | null {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return null;
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

function safeWriteJson(key: string, value: unknown): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota or private-mode errors gracefully
  }
}

export class LocalStorageRepository implements DataRepository {
  loadInitialState() {
    let initialized = false;
    try {
      initialized = window.localStorage.getItem(STORAGE_KEYS.initialized) === 'true';
    } catch {
      initialized = false;
    }

    if (!initialized) {
      const sampleOffers = createSampleOffers();
      const sampleComparison = createSampleSavedComparison();
      const activeIds = sampleOffers.map((o) => o.id);
      safeWriteJson(STORAGE_KEYS.properties, sampleOffers);
      safeWriteJson(STORAGE_KEYS.comparisons, [sampleComparison]);
      safeWriteJson(STORAGE_KEYS.settings, DEFAULT_APP_SETTINGS);
      safeWriteJson(STORAGE_KEYS.activeComparisonIds, activeIds);
      try {
        window.localStorage.setItem(STORAGE_KEYS.initialized, 'true');
        window.localStorage.setItem(STORAGE_KEYS.sampleVersion, CURRENT_SAMPLE_VERSION);
      } catch {
        // ignore
      }
      return {
        properties: sampleOffers,
        comparisons: [sampleComparison],
        settings: DEFAULT_APP_SETTINGS,
        activePropertyIds: activeIds,
      };
    }

    const rawProperties = safeReadJson<PropertyOffer[]>(STORAGE_KEYS.properties) ?? [];
    let sampleVer: string | null = null;
    try {
      sampleVer = window.localStorage.getItem(STORAGE_KEYS.sampleVersion);
    } catch {
      sampleVer = null;
    }

    // Upgrade unmodified sample-only state to latest sample offers (never touching user offers)
    if (
      sampleVer !== CURRENT_SAMPLE_VERSION &&
      rawProperties.length > 0 &&
      rawProperties.every((p) => p.isSample)
    ) {
      const refreshedSamples = createSampleOffers();
      const refreshedComp = createSampleSavedComparison();
      const activeIds = refreshedSamples.map((o) => o.id);
      safeWriteJson(STORAGE_KEYS.properties, refreshedSamples);
      safeWriteJson(STORAGE_KEYS.comparisons, [refreshedComp]);
      safeWriteJson(STORAGE_KEYS.activeComparisonIds, activeIds);
      try {
        window.localStorage.setItem(STORAGE_KEYS.sampleVersion, CURRENT_SAMPLE_VERSION);
      } catch {
        // ignore
      }
      const settings = {
        ...DEFAULT_APP_SETTINGS,
        ...(safeReadJson<Partial<AppSettings>>(STORAGE_KEYS.settings) ?? {}),
      };
      return {
        properties: refreshedSamples,
        comparisons: [refreshedComp],
        settings,
        activePropertyIds: activeIds,
      };
    }
    const properties = rawProperties.map((p) => ({
      ...p,
      taxMode: p.taxMode ?? 'detailed',
      simplifiedTax: p.simplifiedTax ?? {
        includedInQuotedPrice: p.pricingMode === 'all_inclusive',
        manualOverrideEnabled: false,
        manualOverrideAmount: 0,
        isConfirmed: false,
      },
      customTaxes: p.customTaxes ?? [],
      additionalExpenses: (p.additionalExpenses ?? []).map((e) => ({
        ...e,
        applicable: e.applicable ?? true,
      })),
      allInclusivePackage: {
        ...p.allInclusivePackage,
        includedComponents: {
          ...p.allInclusivePackage?.includedComponents,
          facingCharges: p.allInclusivePackage?.includedComponents?.facingCharges ?? true,
        },
      },
      facingCharges: p.facingCharges ?? {
        applicable: false,
        includedInQuotedPrice: false,
        calculationType: 'per_sft',
        rate: 0,
        manualOverrideEnabled: false,
        manualOverrideAmount: 0,
      },
      uds: p.uds ?? {
        udsArea: 0,
        udsUnit: 'sq_yds',
        landRatePerUnit: 0,
      },
    }));
    const comparisons = safeReadJson<SavedComparisonGroup[]>(STORAGE_KEYS.comparisons) ?? [];
    const settings = {
      ...DEFAULT_APP_SETTINGS,
      ...(safeReadJson<Partial<AppSettings>>(STORAGE_KEYS.settings) ?? {}),
    };
    const storedActiveIds =
      safeReadJson<string[]>(STORAGE_KEYS.activeComparisonIds) ??
      properties.slice(0, 10).map((p) => p.id);

    const validIds = storedActiveIds.filter((id) => properties.some((p) => p.id === id));

    return {
      properties,
      comparisons,
      settings,
      activePropertyIds: validIds.length > 0 ? validIds : properties.slice(0, 10).map((p) => p.id),
    };
  }

  saveProperties(properties: PropertyOffer[]): void {
    safeWriteJson(STORAGE_KEYS.properties, properties);
  }

  saveComparisons(comparisons: SavedComparisonGroup[]): void {
    safeWriteJson(STORAGE_KEYS.comparisons, comparisons);
  }

  saveSettings(settings: AppSettings): void {
    safeWriteJson(STORAGE_KEYS.settings, settings);
  }

  saveActivePropertyIds(ids: string[]): void {
    safeWriteJson(STORAGE_KEYS.activeComparisonIds, ids);
  }

  clearAllData(): void {
    safeWriteJson(STORAGE_KEYS.properties, []);
    safeWriteJson(STORAGE_KEYS.comparisons, []);
    safeWriteJson(STORAGE_KEYS.activeComparisonIds, []);
  }
}

export const dataRepository: DataRepository = new LocalStorageRepository();
