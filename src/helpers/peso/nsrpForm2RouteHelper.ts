import { getRegisteredCompanyRoutes } from '@/helpers/peso/provincialPeso/registeredCompanyHelper'

/** Route names of the NSRP Form 2 pages, inside Companies for both PESOs */
export function getNsrpForm2Routes(isMunicipal: boolean): { list: string; generate: string } {
  return getRegisteredCompanyRoutes(isMunicipal ? 'municipal_peso' : 'provincial_peso').form2!
}
