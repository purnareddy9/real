import type { UseFormReturn } from 'react-hook-form';
import type {
  CurrencyCode,
  PropertyCostBreakdown,
  PropertyOffer,
} from '@/types/property';
import type { PropertyOfferFormValues } from '@/validation/propertySchema';

export interface OfferFormSectionBaseProps {
  form: UseFormReturn<PropertyOfferFormValues>;
  watchedValues: PropertyOfferFormValues;
  liveBreakdown: PropertyCostBreakdown;
  currency: CurrencyCode;
  fmt: (val: number) => string;
}

export interface OfferUnitSectionProps extends OfferFormSectionBaseProps {
  pricingMode: 'itemized' | 'all_inclusive';
  referenceCandidates: PropertyOffer[];
  refOfferId: string;
  onChangeRefOfferId: (id: string) => void;
  refOffer: PropertyOffer | null;
  refBreakdown: PropertyCostBreakdown | null;
  onCopyNominalRates: (includeFloorAndFacing: boolean) => void;
  onFlatSizeChange: (rawSize: number) => void;
  onFloorNumberChange: (rawFloor: number) => void;
  onPricePerSftChange: (rawPerSft: number) => void;
  onTotalBasicPriceChange: (rawTotal: number) => void;
}
