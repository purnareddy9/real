import * as React from 'react';
import {
  Check,
  Copy,
  Download,
  FileJson,
  Monitor,
  Moon,
  RotateCcw,
  Sun,
  Trash2,
  Upload,
} from 'lucide-react';
import type {
  AppSettings,
  CurrencyCode,
  NumberingSystem,
  PropertyOffer,
  SavedComparisonGroup,
  ThemePreference,
} from '@/types/property';
import {
  downloadAddedOffersCsv,
  downloadFullBackupJson,
  exportAddedOffersToCsv,
  type CsvImportResult,
} from '@/services/csvImportService';
const LazyImportCsvModal = React.lazy(() =>
  import('@/features/comparison/ImportCsvModal').then((m) => ({
    default: m.ImportCsvModal,
  }))
);
import {
  CURRENCY_CONFIG,
  FX_RATE_LAST_UPDATED,
  resetFxRates,
  updateFxRate,
  useFxRates,
} from '@/utils/formatters';
import { getSystemResolvedScheme } from '@/utils/theme';
import {
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Input,
  Label,
  Select,
} from '@/shared/ui';

interface SettingsViewProps {
  settings: AppSettings;
  themePreference: ThemePreference;
  hasSampleData: boolean;
  allOffers: PropertyOffer[];
  comparisons: SavedComparisonGroup[];
  activePropertyIds: string[];
  onUpdateSettings: (next: AppSettings) => void;
  onChangeThemePreference: (pref: ThemePreference) => void;
  onImportResult: (result: CsvImportResult, replaceExisting: boolean) => void;
  onDeleteSampleData: () => void;
  onRestoreSampleData: () => void;
  onClearAllData: () => void;
}

export function SettingsView({
  settings,
  themePreference,
  hasSampleData,
  allOffers,
  comparisons,
  activePropertyIds,
  onUpdateSettings,
  onChangeThemePreference,
  onImportResult,
  onDeleteSampleData,
  onRestoreSampleData,
  onClearAllData,
}: SettingsViewProps) {
  const [showImportModal, setShowImportModal] = React.useState(false);
  const [copiedCsv, setCopiedCsv] = React.useState(false);
  const fxRates = useFxRates();

  const handleCopyCsv = async () => {
    if (allOffers.length === 0) return;
    try {
      await navigator.clipboard.writeText(exportAddedOffersToCsv(allOffers));
      setCopiedCsv(true);
      setTimeout(() => setCopiedCsv(false), 2500);
    } catch {
      downloadAddedOffersCsv(allOffers);
    }
  };
  const [systemScheme, setSystemScheme] = React.useState<'light' | 'dark'>(() =>
    getSystemResolvedScheme()
  );

  React.useEffect(() => {
    if (!window.matchMedia) return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const handler = (e: MediaQueryListEvent) =>
      setSystemScheme(e.matches ? 'dark' : 'light');
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, []);

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[var(--brand-navy)]">
          Application Settings
        </h1>
        <p className="text-sm text-[var(--text-secondary)]">
          Configure currency, numbering format, calculation preferences, theme, and local storage data.
        </p>
      </div>

      {/* Display & Currency */}
      <Card>
        <CardHeader>
          <CardTitle>Currency &amp; Calculation Preferences</CardTitle>
          <CardDescription>
            All settings persist locally in your browser. Nothing is hardcoded.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label htmlFor="settings-currency">Display Currency</Label>
              <Select
                id="settings-currency"
                value={settings.currency}
                onChange={(e) => {
                  const code = e.target.value as CurrencyCode;
                  onUpdateSettings({
                    ...settings,
                    currency: code,
                    numberingSystem: CURRENCY_CONFIG[code].defaultNumbering,
                  });
                }}
              >
                {Object.values(CURRENCY_CONFIG).map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.label}
                  </option>
                ))}
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="settings-numbering">Numbering Format</Label>
              <Select
                id="settings-numbering"
                value={settings.numberingSystem}
                onChange={(e) =>
                  onUpdateSettings({
                    ...settings,
                    numberingSystem: e.target.value as NumberingSystem,
                  })
                }
              >
                <option value="indian">Indian Numbering (Lakhs / Crores — 1,12,00,000)</option>
                <option value="international">International (Millions — 11,200,000)</option>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="settings-user-name">Profile Display Name</Label>
              <Input
                id="settings-user-name"
                value={settings.userNamePlaceholder}
                onChange={(e) =>
                  onUpdateSettings({
                    ...settings,
                    userNamePlaceholder: e.target.value,
                  })
                }
                placeholder="Homebuyer"
              />
            </div>
          </div>

          {/* Monthly Exchange Rates (INR Base) */}
          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)]/65 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h4 className="text-sm font-semibold text-[var(--text-primary)]">
                  Currency Conversion Rates (Base: INR · {FX_RATE_LAST_UPDATED} Reference)
                </h4>
                <p className="text-xs text-[var(--text-secondary)]">
                  All property &amp; loan figures are stored in INR and converted live when viewing in USD, EUR, GBP, AED, or SGD.
                </p>
              </div>
              <Button type="button" variant="outline" size="sm" onClick={resetFxRates}>
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                Reset {FX_RATE_LAST_UPDATED} Rates
              </Button>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
              {(['USD', 'EUR', 'GBP', 'AED', 'SGD'] as const).map((code) => (
                <div key={code} className="space-y-1">
                  <Label htmlFor={`fx-rate-${code}`} className="text-xs">
                    1 {code} = ₹ INR
                  </Label>
                  <Input
                    id={`fx-rate-${code}`}
                    type="number"
                    min="0.01"
                    step="0.05"
                    value={fxRates[code]}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      if (Number.isFinite(val) && val > 0) {
                        updateFxRate(code, val);
                      }
                    }}
                    className="min-h-9 text-xs font-mono-num"
                  />
                </div>
              ))}
            </div>
          </div>

          <label className="flex items-start gap-3 rounded-xl border border-[var(--border-subtle)] p-4 cursor-pointer">
            <input
              type="checkbox"
              checked={settings.includeOptionalExpensesInTotal}
              onChange={(e) =>
                onUpdateSettings({
                  ...settings,
                  includeOptionalExpensesInTotal: e.target.checked,
                })
              }
              className="mt-1"
            />
            <div>
              <span className="block text-sm font-medium text-[var(--text-primary)]">
                Include Optional Additional Expenses in Total Cost
              </span>
              <span className="block text-xs text-[var(--text-secondary)]">
                When enabled, custom expenses marked &ldquo;Optional&rdquo; are included in each property&apos;s Total Estimated Purchase Cost. Uncheck to compare strictly mandatory costs.
              </span>
            </div>
          </label>
        </CardContent>
      </Card>

      {/* Theme Preference (3-state control per Modern Web Guidance) */}
      <Card>
        <CardHeader>
          <CardTitle>Appearance &amp; Color Scheme</CardTitle>
          <CardDescription>
            Choose between following your operating system theme or pinning light/dark mode.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div role="radiogroup" aria-label="Color scheme preference">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <button
                type="button"
                onClick={() => onChangeThemePreference('system')}
                aria-pressed={themePreference === 'system'}
                className={`flex items-center gap-3 rounded-2xl border p-4 text-left transition-all cursor-pointer ${
                  themePreference === 'system'
                    ? 'border-[#4f5ce3] bg-[#4f5ce3]/8 ring-2 ring-[#4f5ce3]/15 dark:bg-[#4f5ce3]/15'
                    : 'border-[var(--border-subtle)] hover:bg-[var(--surface-elevated)]'
                }`}
              >
                <Monitor className="h-5 w-5 text-[var(--brand-primary)]" aria-hidden="true" />
                <div>
                  <span className="block text-sm font-semibold">System</span>
                  <span className="block text-xs text-[var(--text-secondary)]">
                    Currently {systemScheme}
                  </span>
                </div>
              </button>

              <button
                type="button"
                onClick={() => onChangeThemePreference('light')}
                aria-pressed={themePreference === 'light'}
                className={`flex items-center gap-3 rounded-2xl border p-4 text-left transition-all cursor-pointer ${
                  themePreference === 'light'
                    ? 'border-[#4f5ce3] bg-[#4f5ce3]/8 ring-2 ring-[#4f5ce3]/15 dark:bg-[#4f5ce3]/15'
                    : 'border-[var(--border-subtle)] hover:bg-[var(--surface-elevated)]'
                }`}
              >
                <Sun className="h-5 w-5 text-amber-500" aria-hidden="true" />
                <div>
                  <span className="block text-sm font-semibold">Light</span>
                  <span className="block text-xs text-[var(--text-secondary)]">
                    Always light mode
                  </span>
                </div>
              </button>

              <button
                type="button"
                onClick={() => onChangeThemePreference('dark')}
                aria-pressed={themePreference === 'dark'}
                className={`flex items-center gap-3 rounded-2xl border p-4 text-left transition-all cursor-pointer ${
                  themePreference === 'dark'
                    ? 'border-[#4f5ce3] bg-[#4f5ce3]/8 ring-2 ring-[#4f5ce3]/15 dark:bg-[#4f5ce3]/15'
                    : 'border-[var(--border-subtle)] hover:bg-[var(--surface-elevated)]'
                }`}
              >
                <Moon className="h-5 w-5 text-[#4f5ce3]" aria-hidden="true" />
                <div>
                  <span className="block text-sm font-semibold">Dark</span>
                  <span className="block text-xs text-[var(--text-secondary)]">
                    Always dark mode
                  </span>
                </div>
              </button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Cross-Tab Export & Import */}
      <Card>
        <CardHeader>
          <CardTitle>Export &amp; Import Data (New Tab / Backup)</CardTitle>
          <CardDescription>
            Export all {allOffers.length} added offer(s) and saved comparisons to move them into another browser tab or deployment.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-3">
          <Button
            variant="outline"
            disabled={allOffers.length === 0}
            onClick={() => downloadAddedOffersCsv(allOffers)}
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            Export All Offers (.csv)
          </Button>
          <Button
            variant="outline"
            disabled={allOffers.length === 0}
            onClick={handleCopyCsv}
          >
            {copiedCsv ? (
              <Check className="h-4 w-4 text-[var(--status-success)]" aria-hidden="true" />
            ) : (
              <Copy className="h-4 w-4" aria-hidden="true" />
            )}
            {copiedCsv ? 'Copied CSV!' : 'Copy Offers CSV'}
          </Button>
          <Button
            variant="outline"
            disabled={allOffers.length === 0}
            onClick={() =>
              downloadFullBackupJson({
                properties: allOffers,
                comparisons,
                settings,
                activePropertyIds,
              })
            }
          >
            <FileJson className="h-4 w-4" aria-hidden="true" />
            Export Full Backup (.json)
          </Button>
          <Button onClick={() => setShowImportModal(true)}>
            <Upload className="h-4 w-4" aria-hidden="true" />
            Import CSV / Backup
          </Button>
        </CardContent>
      </Card>

      {/* Data Management */}
      <Card>
        <CardHeader>
          <CardTitle>Sample Data &amp; Local Storage</CardTitle>
          <CardDescription>
            Remove sample offers to start from scratch, or restore demo data anytime.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-3">
          {hasSampleData && (
            <Button variant="outline" onClick={onDeleteSampleData}>
              <Trash2 className="h-4 w-4" aria-hidden="true" />
              Delete All Sample Data
            </Button>
          )}
          <Button variant="secondary" onClick={onRestoreSampleData}>
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            Load Demo Sample Offers
          </Button>
          <Button variant="destructive" onClick={onClearAllData}>
            <Trash2 className="h-4 w-4" aria-hidden="true" />
            Reset All Properties &amp; Comparisons
          </Button>
        </CardContent>
      </Card>

      {showImportModal && (
        <React.Suspense fallback={null}>
          <LazyImportCsvModal
            open={showImportModal}
            currency={settings.currency}
            numberingSystem={settings.numberingSystem}
            onClose={() => setShowImportModal(false)}
            onImportResult={onImportResult}
          />
        </React.Suspense>
      )}
    </div>
  );
}
