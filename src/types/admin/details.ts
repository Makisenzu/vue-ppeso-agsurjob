/** One labelled value on an admin details card (AdminDetailsCard.vue); empty values show as "—" */
export interface DetailsRow {
  label: string
  value: string | number | null | undefined
  /** Shows the value as a badge with these classes */
  badgeClass?: string
  /** Opens in a new tab */
  href?: string
  mono?: boolean
  /** Takes the whole row */
  wide?: boolean
}
