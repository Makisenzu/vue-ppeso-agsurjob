/** `name` is a person's name; `text` is anything else (addresses, schools, companies); `upper` stays in capitals. */
export type CapsKind = 'name' | 'text' | 'upper'

/** Short forms that keep their capitals. Ones without a vowel (HR, NC, PWD, BSBA's "BS…") are recognised by rule. */
const ABBREVIATIONS = new Set(
  (
    'II III IV VI VII VIII IX XI XII ' +
    'AB ABM ALS BA BEED BSED BTVTED BTLED CPA HUMSS ICT IT JD LET LPT MA MBA MAED MPA NCI NCII NCIII NCIV OJT STEM TVL ' +
    'ASSCAT ADSSU CARSU SMAW GMAW GTAW FCAW EIM CSE RA ' +
    'CEO CFO COO OIC QA VA UAE USA UK UN KSA EU OFW OWWA ' +
    'PESO DOLE TESDA CHED DOH DSWD DILG DTI TUPAD GIP SPES DILEEP LGU NGO PNP AFP BFP PRC CSC SSS GSIS PAGCOR ASEAN'
  ).split(' '),
)
/** Spelled their own way */
const FIXED: Record<string, string> = { DEPED: 'DepEd', BEED: 'BEEd', BSED: 'BSEd', MAED: 'MAEd', '4PS': '4Ps' }
/** No vowel, but ordinary short words */
const SHORT_WORDS = new Set('ST JR SR DR MR MRS MS MT LT SGT PVT BLK BLKS BLVD BLDG PRK RD FLR LTD MGR MKTG HRS YR YRS MTS KM'.split(' '))
const SMALL_WORDS = new Set('AND AT FOR IN NG NI OF ON OR SA THE TO WITH'.split(' '))

const isAbbreviation = (word: string) =>
  ABBREVIATIONS.has(word) || /^BS[A-Z]{1,4}$/.test(word) || (/^[B-DF-HJ-NP-TV-XZ]{2,5}$/.test(word) && !SHORT_WORDS.has(word))

const capitalize = (word: string) =>
  word
    .toLowerCase()
    .replace(/^(['’]*)(\p{L})/u, (_, quote: string, letter: string) => quote + letter.toUpperCase())
    // O'Brien, D'Angelo, but John's
    .replace(/^(\p{L}['’])(\p{L})/u, (_, start: string, letter: string) => start + letter.toUpperCase())

/**
 * The spelling saved for text typed in capital letters: "DENMARK" → "Denmark", "DELA CRUZ" → "Dela Cruz",
 * "O'BRIEN" → "O'Brien". In `text`, abbreviations and small words follow common use:
 * "BS IN INFORMATION TECHNOLOGY" → "BS in Information Technology", "AGUSAN DEL SUR" → "Agusan del Sur".
 */
export function toSavedCase(value: string, kind: CapsKind = 'text'): string {
  const text = value.trim().replace(/\s+/g, ' ')
  if (kind === 'upper') return text.toUpperCase()

  return text.replace(/[\p{L}\p{M}\p{N}'’]+/gu, (match, offset: number) => {
    const word = match.toUpperCase()
    if (kind === 'name') return capitalize(word)
    if (FIXED[word]) return FIXED[word]
    // A house number's letter: "12b" → "12B" ("1st" stays)
    if (/^\d+\p{L}$/u.test(word)) return word
    if (offset > 0) {
      if (SMALL_WORDS.has(word)) return word.toLowerCase()
      const rest = text.slice(offset + match.length)
      if ((word === 'DEL' && /^ (sur|norte)\b/i.test(rest)) || (word === 'DE' && /^ oro\b/i.test(rest))) return word.toLowerCase()
    }
    // "Ma. Teresa" is a name, "MA in Education" a degree
    if (word === 'MA' && text[offset + match.length] === '.') return capitalize(word)
    return isAbbreviation(word) ? word : capitalize(word)
  })
}
