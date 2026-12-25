/**
 * A Municipal PESO's report on its own town also counts the jobseekers it served from other towns, one row per
 * home town marked "(other town)" (migration 171). The first column and a note say so when there are any.
 */
const OTHER_TOWN_SUFFIX = ' (other town)'

export function isOtherTownRow(row: { area: string }): boolean {
  return row.area.endsWith(OTHER_TOWN_SUFFIX)
}

export function hasOtherTownRows(rows: { area: string }[]): boolean {
  return rows.some(isOtherTownRow)
}

export function townAreaLabel(municipality: string | null | undefined, rows: { area: string }[]): string {
  if (!municipality) return 'Municipality'
  return hasOtherTownRows(rows) ? 'Barangay / Town' : 'Barangay'
}

export function otherTownNotes(rows: { area: string }[]): string[] {
  return hasOtherTownRows(rows)
    ? ['Rows marked (other town) are jobseekers your office served who live in another town.']
    : []
}
