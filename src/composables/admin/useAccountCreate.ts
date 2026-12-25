import { computed, onMounted, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { storeToRefs } from 'pinia'
import { useCaptcha } from '@/composables/common/useCaptcha'
import { usePsgc } from '@/composables/common/usePsgc'
import { birthdateIssue, minBirthdateIso, todayIso } from '@/helpers/common/dateRuleHelper'
import { useUserAccountsStore } from '@/stores/admin/userAccountsStore'
import type { CreateAccountPayload } from '@/types/admin/userAccounts'

/** Admin › Accounts › New account */
export function useAccountCreate() {
  const router = useRouter()
  const store = useUserAccountsStore()
  const { isSubmitting } = storeToRefs(store)

  const form = ref<CreateAccountPayload>({
    email: '',
    password: '',
    firstname: '',
    lastname: '',
    middlename: '',
    username: '',
    role: 'applicant',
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
  watch(psgc.selectedCity, (place) => (form.value.geographic = place?.name ?? ''))
  watch(psgc.selectedBarangay, (place) => (form.value.barangay = place?.name ?? ''))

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
    if (birthdateError.value || !captcha.isReady.value) return
    try {
      await store.createAccount({ ...form.value, captchaToken: captcha.token.value ?? undefined })
      await router.push({ name: 'accounts' })
    } catch {
      // The store already showed the error; the form keeps what was typed
    } finally {
      captcha.reset() // Turnstile tokens are single-use
    }
  }

  return {
    form,
    addressFields,
    birthdateMin: minBirthdateIso(),
    birthdateMax: todayIso(),
    birthdateError,
    captcha,
    isSubmitting,
    submit,
  }
}
