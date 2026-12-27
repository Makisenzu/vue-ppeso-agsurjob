import { computed, onMounted, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { storeToRefs } from 'pinia'
import { useCaptcha } from '@/composables/common/useCaptcha'
import { usePsgc } from '@/composables/common/usePsgc'
import { getAllProvinces } from '@/helpers/common/psgcHelpers'
import { birthdateIssue, minBirthdateIso, todayIso } from '@/helpers/common/dateRuleHelper'
import { useToastAlert } from '@/composables/common/useToastAlert'
import { getPesoOfficeAccount, isPesoRole } from '@/helpers/admin/userAccountsHelper'
import { useUserAccountsStore } from '@/stores/admin/userAccountsStore'
import type { CreateAccountPayload } from '@/types/admin/userAccounts'

interface ProvinceOption {
  code: string
  name: string
  region: string
}

/** Admin › Accounts › New account: the role first, then (PESO only) the office's place, then the account */
export function useAccountCreate() {
  const router = useRouter()
  const store = useUserAccountsStore()
  const { isSubmitting } = storeToRefs(store)

  const form = ref<Omit<CreateAccountPayload, 'role'> & { role?: CreateAccountPayload['role'] }>({
    email: '',
    password: '',
    firstname: '',
    lastname: '',
    middlename: '',
    username: '',
    role: undefined,
    contact_number: '',
    gender: undefined,
    birthdate: '',
    region: '',
    province: '',
    geographic: '',
    barangay: '',
    is_pwd: false,
    is_4ps: false,
  })

  // ─── Address: region → province → city → barangay ───
  const psgc = usePsgc()
  onMounted(() => void psgc.initialize())
  watch(psgc.selectedRegion, (place) => (form.value.region = place?.name ?? ''))
  watch(psgc.selectedProvince, (place) => (form.value.province = place?.name ?? ''))
  watch(psgc.selectedCity, (place) => (form.value.geographic = place?.name?.trim() ?? ''))
  watch(psgc.selectedBarangay, (place) => (form.value.barangay = place?.name ?? ''))

  // ─── PESO office: province, plus the municipality for a Municipal PESO ───
  const toastAlert = useToastAlert()
  const isPesoAccount = computed(() => isPesoRole(form.value.role))
  const isMunicipalPeso = computed(() => form.value.role === 'municipal_peso')

  const provinces = ref<ProvinceOption[]>([])
  async function loadProvinces() {
    if (provinces.value.length) return
    try {
      const list: ProvinceOption[] = await getAllProvinces()
      provinces.value = [...list].sort((a, b) => a.name.localeCompare(b.name))
    } catch {
      toastAlert.error('Provinces not loaded', 'Check your connection, then select the role again.')
    }
  }

  const officeFields = computed(() => [
    {
      id: 'office-province',
      label: 'Province',
      value: psgc.selectedProvince.value?.code,
      options: provinces.value.map((place) => ({ value: String(place.code), label: place.name })),
      disabled: !provinces.value.length,
      select: (code: string) => {
        const place = provinces.value.find((item) => String(item.code) === code)
        if (!place) return
        psgc.selectedProvince.value = place
        form.value.region = place.region
      },
    },
    ...(isMunicipalPeso.value
      ? [
          {
            id: 'office-municipality',
            label: 'City / Municipality',
            value: psgc.selectedCity.value?.code,
            options: psgc.cityOptions.value,
            disabled: !psgc.selectedProvince.value,
            select: (code: string) => {
              const place = psgc.cities.value.find((item) => String(item.code) === code)
              if (place) psgc.selectedCity.value = place
            },
          },
        ]
      : []),
  ])

  const officePlace = computed<string | null>(() => {
    if (!isPesoAccount.value) return null
    const place = isMunicipalPeso.value ? psgc.selectedCity.value : psgc.selectedProvince.value
    return place?.name ?? null
  })

  // The office's place fills in the account; another place replaces what was filled in
  watch(officePlace, (place) => {
    Object.assign(form.value, place ? getPesoOfficeAccount(place) : { email: '', username: '', firstname: '', lastname: '' })
  })

  watch(
    () => form.value.role,
    (role, previous) => {
      if (isPesoRole(role)) void loadProvinces()
      if (isPesoRole(role) && isPesoRole(previous)) {
        // Same province; a Provincial PESO has no town
        psgc.selectedCity.value = null
      } else if (isPesoRole(role) || isPesoRole(previous)) {
        // An office's place is not a person's address, and an office has no personal details
        psgc.reset()
        Object.assign(form.value, { region: '', middlename: '', gender: undefined, birthdate: '', is_pwd: false, is_4ps: false })
      }
    },
  )

  /** The rest of the form shows once the role (and a PESO's place) is chosen */
  const isAccountReady = computed(() => !!form.value.role && (!isPesoAccount.value || !!officePlace.value))

  const addressFields = computed(() => [
    {
      id: 'account-region',
      label: 'Region',
      value: psgc.selectedRegion.value?.code,
      options: psgc.regionOptions.value,
      disabled: false,
      select: (code: string) => {
        const place = psgc.regions.value.find((item) => String(item.code) === code)
        if (place) psgc.selectedRegion.value = place
      },
    },
    {
      id: 'account-province',
      label: 'Province',
      value: psgc.selectedProvince.value?.code,
      options: psgc.provinceOptions.value,
      disabled: !psgc.selectedRegion.value,
      select: (code: string) => {
        const place = psgc.provinces.value.find((item) => String(item.code) === code)
        if (place) psgc.selectedProvince.value = place
      },
    },
    {
      id: 'account-city',
      label: 'City / Municipality',
      value: psgc.selectedCity.value?.code,
      options: psgc.cityOptions.value,
      disabled: !psgc.selectedProvince.value,
      select: (code: string) => {
        const place = psgc.cities.value.find((item) => String(item.code) === code)
        if (place) psgc.selectedCity.value = place
      },
    },
    {
      id: 'account-barangay',
      label: 'Barangay',
      value: psgc.selectedBarangay.value?.code,
      options: psgc.barangayOptions.value,
      disabled: !psgc.selectedCity.value,
      select: (code: string) => {
        const place = psgc.barangays.value.find((item) => String(item.code) === code)
        if (place) psgc.selectedBarangay.value = place
      },
    },
  ])

  // Birthdate: optional, but not in the future nor more than 100 years ago
  const birthdateError = computed(() => birthdateIssue(form.value.birthdate))

  // Bot protection: once Supabase CAPTCHA is on, admin-created sign-ups need a token too
  const captcha = useCaptcha()

  async function submit() {
    const { role } = form.value
    if (!role || !isAccountReady.value || birthdateError.value || !captcha.isReady.value) return
    try {
      await store.createAccount({ ...form.value, role, captchaToken: captcha.token.value ?? undefined })
      await router.push({ name: 'accounts' })
    } catch {
      // The store already showed the error; the form keeps what was typed
    } finally {
      captcha.reset() // Turnstile tokens are single-use
    }
  }

  return {
    form,
    isPesoAccount,
    officeFields,
    isAccountReady,
    addressFields,
    birthdateMin: minBirthdateIso(),
    birthdateMax: todayIso(),
    birthdateError,
    captcha,
    isSubmitting,
    submit,
  }
}
