export function formatDurationYearsMonths(totalMonths: number): string {
  const m = Math.max(0, Math.round(totalMonths));
  const yrs = Math.floor(m / 12);
  const rem = m % 12;
  if (yrs > 0 && rem > 0) return `${yrs} yr${yrs > 1 ? 's' : ''} ${rem} mo${rem > 1 ? 's' : ''}`;
  if (yrs > 0) return `${yrs} yr${yrs > 1 ? 's' : ''}`;
  return `${rem} mo${rem !== 1 ? 's' : ''}`;
}
