/**
 * Classes of a standard form page (DESIGN.md 12.1), on the element around the form. Sections react to the form's own
 * width (`@container`), not the screen's: staff pages have a sidebar beside them.
 * Phones: 44px inputs and 16px select text (no iOS zoom).
 */
export const FORM_PAGE_CLASS = [
  '@container mx-auto w-full max-w-4xl',
  'max-sm:[&_input:not([type=checkbox])]:h-11',
  'max-sm:[&_[data-slot=select-trigger]]:h-11! max-sm:[&_[data-slot=select-trigger]]:text-base',
  'max-sm:[&_button[aria-haspopup=listbox]]:h-11! max-sm:[&_button[aria-haspopup=listbox]]:text-base',
  'max-sm:[&_button[data-slot=form-control]:not([role=checkbox],[role=switch])]:h-11!',
  'max-sm:[&_button[data-slot=form-control]:not([role=checkbox],[role=switch])]:text-base',
]
