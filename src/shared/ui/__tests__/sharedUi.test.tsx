import { describe, expect, it } from 'vitest';
import { renderToString } from 'react-dom/server';
import {
  EmptyState,
  ErrorBoundary,
  KpiTile,
  LoadingFallback,
  RangeField,
  StatusBanner,
  Tabs,
  buildRangeStyle,
} from '@/shared/ui';

describe('shared UI library', () => {
  it('computes range track gradient percentages accurately', () => {
    const mid = buildRangeStyle(50, 0, 100);
    expect(String(mid.background)).toContain('50%');

    const clampedHigh = buildRangeStyle(200, 0, 100);
    expect(String(clampedHigh.background)).toContain('100%');
  });

  it('renders Tabs, RangeField, KpiTile, EmptyState, StatusBanner, LoadingFallback and ErrorBoundary without throwing', () => {
    const html = renderToString(
      <ErrorBoundary>
        <Tabs
          ariaLabel="Demo Steps"
          variant="steps"
          activeTab="a"
          onChange={() => {}}
          tabs={[
            { id: 'a', label: 'Step A', stepNumber: '1' },
            { id: 'b', label: 'Step B', stepNumber: '2' },
          ]}
        />
        <RangeField
          id="demo-range"
          label="Super Built-up Area"
          rightMeta="sq ft"
          value={1350}
          onValueChange={() => {}}
          min={0}
          max={4000}
          sliderAriaLabel="Demo slider"
        />
        <KpiTile label="Basic Cost" value="₹90L" sublabel="Baseline" />
        <KpiTile label="Grand Total" value="₹1.13 Cr" variant="charcoal" />
        <EmptyState title="No items" description="Add an item to begin." />
        <StatusBanner variant="success">Saved successfully</StatusBanner>
        <LoadingFallback label="Loading workspace" />
      </ErrorBoundary>
    );

    expect(html).toContain('role="tablist"');
    expect(html).toContain('aria-selected="true"');
    expect(html).toContain('Super Built-up Area');
    expect(html).toContain('Basic Cost');
    expect(html).toContain('slate-dark-summary');
    expect(html).toContain('Saved successfully');
    expect(html).toContain('Loading workspace');
  });
});
