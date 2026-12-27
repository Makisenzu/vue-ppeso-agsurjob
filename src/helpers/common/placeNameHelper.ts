/**
 * PSGC (psgc.cloud) sends accented letters garbled: UTF-8 bytes read as Latin-1, so "Osmeña" arrives as
 * "Osme\u00c3\u00b1a". Puts them back; a correct name is left alone.
 */
export function repairPlaceName(value: string): string {
  return value.replace(/[\u00c2\u00c3][\u0080-\u00bf]/g, (pair) =>
    String.fromCharCode(((pair.charCodeAt(0) & 0x1f) << 6) | (pair.charCodeAt(1) & 0x3f)),
  )
}
