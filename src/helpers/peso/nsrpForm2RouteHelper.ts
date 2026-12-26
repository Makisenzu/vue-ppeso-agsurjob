/** Route names of the NSRP Form 2 pages: inside Companies for Provincial PESO, a menu page of its own for Municipal PESO */
export function getNsrpForm2Routes(isMunicipal: boolean): { list: string; generate: string } {
  const list = isMunicipal ? 'municipal-peso-nsrp-form2' : 'provincial-peso-registered-companies-form2'
  return { list, generate: `${list}-generate` }
}
