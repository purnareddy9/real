import * as React from 'react';
import {
  Copy,
  Download,
  Edit3,
  Eye,
  FileSpreadsheet,
  FileText,
  FolderKanban,
  Plus,
  Trash2,
} from 'lucide-react';
import type {
  CurrencyCode,
  NumberingSystem,
  PropertyOffer,
  SavedComparisonGroup,
} from '@/types/property';
import { compareProperties, getOfferDisplayName } from '@/engine/comparisonEngine';
import {
  exportComparisonToCsv,
  exportComparisonToExcel,
  exportComparisonToPdf,
} from '@/services/exportService';
import { formatCurrency } from '@/utils/formatters';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Input,
  Label,
  Textarea,
} from '@/components/ui/primitives';

interface SavedComparisonsViewProps {
  comparisons: SavedComparisonGroup[];
  allOffers: PropertyOffer[];
  currency: CurrencyCode;
  numberingSystem: NumberingSystem;
  includeOptionalExpensesInTotal: boolean;
  onCreateComparison: (group: Omit<SavedComparisonGroup, 'id' | 'createdAt' | 'updatedAt'>) => void;
  onUpdateComparison: (group: SavedComparisonGroup) => void;
  onDuplicateComparison: (id: string) => void;
  onDeleteComparison: (id: string) => void;
  onLoadComparison: (group: SavedComparisonGroup) => void;
}

export function SavedComparisonsView({
  comparisons,
  allOffers,
  currency,
  numberingSystem,
  includeOptionalExpensesInTotal,
  onCreateComparison,
  onUpdateComparison,
  onDuplicateComparison,
  onDeleteComparison,
  onLoadComparison,
}: SavedComparisonsViewProps) {
  const [editingGroup, setEditingGroup] = React.useState<SavedComparisonGroup | null>(null);
  const [showForm, setShowForm] = React.useState(false);
  const [name, setName] = React.useState('');
  const [description, setDescription] = React.useState('');
  const [selectedIds, setSelectedIds] = React.useState<string[]>([]);

  const fmt = (val: number) => formatCurrency(val, currency, numberingSystem);

  const openCreateForm = () => {
    setEditingGroup(null);
    setName('');
    setDescription('');
    setSelectedIds(allOffers.slice(0, 3).map((o) => o.id));
    setShowForm(true);
  };

  const openEditForm = (group: SavedComparisonGroup) => {
    setEditingGroup(group);
    setName(group.name);
    setDescription(group.description);
    setSelectedIds(group.propertyIds.filter((id) => allOffers.some((o) => o.id === id)));
    setShowForm(true);
  };

  const toggleSelected = (id: string) => {
    setSelectedIds((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= 10) return prev;
      return [...prev, id];
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    if (editingGroup) {
      onUpdateComparison({
        ...editingGroup,
        name: name.trim(),
        description: description.trim(),
        propertyIds: selectedIds,
        updatedAt: new Date().toISOString(),
      });
    } else {
      onCreateComparison({
        name: name.trim(),
        description: description.trim(),
        propertyIds: selectedIds,
      });
    }
    setShowForm(false);
    setEditingGroup(null);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[var(--brand-navy)]">
            Saved Comparisons
          </h1>
          <p className="text-sm text-[var(--text-secondary)]">
            Organize property shortlists into named comparison groups and export reports anytime.
          </p>
        </div>
        <Button onClick={openCreateForm}>
          <Plus className="h-4 w-4" aria-hidden="true" />
          New Comparison Group
        </Button>
      </div>

      {showForm && (
        <Card className="border-[var(--brand-primary)]/40">
          <CardHeader>
            <CardTitle>
              {editingGroup ? 'Edit Comparison Group' : 'Create Comparison Group'}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="group-name">Group Name</Label>
                  <Input
                    id="group-name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. East Corridor 3 BHK Shortlist"
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="group-desc">Description (Optional)</Label>
                  <Textarea
                    id="group-desc"
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Notes about this comparison..."
                    className="min-h-11"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label>Select Properties ({selectedIds.length}/10)</Label>
                <div className="flex flex-wrap gap-2">
                  {allOffers.map((offer) => {
                    const checked = selectedIds.includes(offer.id);
                    return (
                      <button
                        key={offer.id}
                        type="button"
                        onClick={() => toggleSelected(offer.id)}
                        aria-pressed={checked}
                        className={`rounded-lg border px-3 py-1.5 text-xs font-medium cursor-pointer ${
                          checked
                            ? 'border-[var(--brand-primary)] bg-blue-50 text-blue-900 dark:bg-blue-950/50 dark:text-blue-200'
                            : 'border-[var(--border-subtle)] bg-[var(--surface-elevated)] text-[var(--text-secondary)]'
                        }`}
                      >
                        {getOfferDisplayName(offer)}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex items-center gap-2">
                <Button type="submit" disabled={!name.trim() || selectedIds.length === 0}>
                  {editingGroup ? 'Save Changes' : 'Create Comparison Group'}
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => {
                    setShowForm(false);
                    setEditingGroup(null);
                  }}
                >
                  Cancel
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {comparisons.length === 0 ? (
        <Card className="p-10 text-center">
          <FolderKanban className="mx-auto h-12 w-12 text-[var(--text-muted)]" aria-hidden="true" />
          <h2 className="mt-4 text-lg font-semibold text-[var(--text-primary)]">
            No Saved Comparisons Yet
          </h2>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            Create a comparison group to save property combinations and export PDF, Excel, or CSV reports.
          </p>
        </Card>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {comparisons.map((group) => {
            const groupOffers = allOffers.filter((o) => group.propertyIds.includes(o.id));
            const groupAnalysis = compareProperties(groupOffers, {
              currency,
              numberingSystem,
              includeOptionalExpensesInTotal,
            });

            return (
              <Card key={group.id}>
                <CardHeader>
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <CardTitle>{group.name}</CardTitle>
                      {group.description && (
                        <CardDescription className="mt-1">{group.description}</CardDescription>
                      )}
                    </div>
                    <Badge variant="primary" className="shrink-0 whitespace-nowrap">
                      {groupOffers.length} Offers
                    </Badge>
                  </div>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="flex flex-wrap gap-1.5">
                    {groupOffers.map((o) => (
                      <Badge key={o.id} variant="neutral">
                        {getOfferDisplayName(o)}
                      </Badge>
                    ))}
                  </div>

                  {groupAnalysis.canRecommendBestValue && groupAnalysis.cheapestOption ? (
                    <div className="rounded-lg border border-emerald-500/30 bg-[var(--status-success-bg)]/50 px-3.5 py-2.5 text-xs">
                      <span className="font-semibold text-[var(--status-success)]">
                        Lowest Cost: {getOfferDisplayName(groupAnalysis.cheapestOption.offer)}
                      </span>
                      <span className="mx-2">•</span>
                      <span className="font-bold tabular-nums">
                        {fmt(groupAnalysis.cheapestOption.breakdown.totalEstimatedPurchaseCost)}
                      </span>
                      {groupAnalysis.potentialSavings > 0 && (
                        <span className="block mt-0.5 text-[var(--text-secondary)]">
                          Potential savings: {fmt(groupAnalysis.potentialSavings)}
                        </span>
                      )}
                    </div>
                  ) : (
                    <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-elevated)] px-3.5 py-2 text-xs text-[var(--text-secondary)]">
                      {groupOffers.length < 2
                        ? 'Add at least 2 complete offers to compute savings.'
                        : 'Incomplete data in one or more offers.'}
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-subtle)] pt-3">
                    <div className="flex flex-wrap gap-1.5">
                      <Button
                        size="sm"
                        onClick={() => onLoadComparison(group)}
                        disabled={groupOffers.length === 0}
                      >
                        <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                        Open
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={groupOffers.length === 0}
                        onClick={() =>
                          exportComparisonToPdf(groupAnalysis, {
                            title: group.name,
                            currency,
                            numberingSystem,
                          })
                        }
                      >
                        <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                        PDF
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={groupOffers.length === 0}
                        onClick={() =>
                          exportComparisonToExcel(groupAnalysis, {
                            title: group.name,
                            currency,
                            numberingSystem,
                          })
                        }
                      >
                        <FileSpreadsheet className="h-3.5 w-3.5" aria-hidden="true" />
                        Excel
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={groupOffers.length === 0}
                        onClick={() =>
                          exportComparisonToCsv(groupAnalysis, {
                            title: group.name,
                            currency,
                            numberingSystem,
                          })
                        }
                      >
                        <Download className="h-3.5 w-3.5" aria-hidden="true" />
                        CSV
                      </Button>
                    </div>

                    <div className="flex items-center gap-1">
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8"
                        onClick={() => openEditForm(group)}
                        aria-label={`Edit ${group.name}`}
                      >
                        <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8"
                        onClick={() => onDuplicateComparison(group.id)}
                        aria-label={`Duplicate ${group.name}`}
                      >
                        <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 text-[var(--status-danger)] hover:bg-[var(--status-danger-bg)]"
                        onClick={() => onDeleteComparison(group.id)}
                        aria-label={`Delete ${group.name}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
