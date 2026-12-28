<script setup lang="ts">
// ApplicantNewEntry.vue — step 2: DOLE status and beneficiary classifications
import NsrpFieldGroup from '@/components/applicant/Profile/Nsrp/NsrpFieldGroup.vue'
import NewEntryField from '@/components/peso/ProvincialPeso/Common/NewEntry/NewEntryField.vue'
import NewEntryChecklist from '@/components/peso/ProvincialPeso/Common/NewEntry/NewEntryChecklist.vue'
import CapsInput from '@/components/CapsInput.vue'
import { Input } from '@/components/ui/input'
import { Switch } from '@/components/ui/switch'
import SearchSelect from '@/components/SearchSelect.vue'
import { NEW_ENTRY_EMPLOYMENT_STATUS_OPTIONS, NEW_ENTRY_EMPLOYMENT_TYPE_OPTIONS } from '@/helpers/peso/provincialPeso/newEntryOptions'
import { useApplicantNewEntryPageContext } from '@/composables/peso/provincialPeso/applicantNewEntryPageContext'

const {
  currentStep,
  fieldErrors,
  unemployedReasonOptions,
  todayMax,
  employmentStatus,
  employmentType,
  unemployedReason,
  monthsLookingForWork,
  selfEmployedType,
  is4psBeneficiary,
  householdId4ps,
  hasDisability,
  selectedDisabilities,
  disabilityOthers,
  isOfw,
  ofwCountry,
  isFormerOfw,
  formerOfwCountry,
  formerOfwReturnDate,
  toggleDisability,
  disabilityOptions,
} = useApplicantNewEntryPageContext()
</script>

<template>
  <div v-show="currentStep === 2" class="*:border-t *:pt-8 *:pb-10">
    <NsrpFieldGroup title="Employment" content-class="grid gap-x-3 gap-y-6 @2xl:gap-x-4 @2xl:gap-y-4 @md:grid-cols-2">
      <NewEntryField v-slot="{ id }" label="Employment status" required>
        <SearchSelect :id="id" v-model="employmentStatus" :options="NEW_ENTRY_EMPLOYMENT_STATUS_OPTIONS" class="w-full" />
      </NewEntryField>
      <NewEntryField v-if="employmentStatus === 'Employed'" v-slot="{ id }" label="Employment type" required>
        <SearchSelect
          :id="id"
          :model-value="employmentType"
          :options="NEW_ENTRY_EMPLOYMENT_TYPE_OPTIONS"
          class="w-full"
          @update:model-value="employmentType = $event as typeof employmentType"
        />
      </NewEntryField>
      <template v-if="employmentStatus === 'Unemployed'">
        <NewEntryField v-slot="{ id }" label="Reason for unemployment">
          <SearchSelect
            :id="id"
            :model-value="unemployedReason"
            :options="unemployedReasonOptions"
            placeholder="Select reason"
            search-placeholder="Search reason..."
            class="w-full"
            @update:model-value="unemployedReason = String($event)"
          />
        </NewEntryField>
        <NewEntryField v-slot="{ id }" label="Months looking for work">
          <Input :id="id" v-model.number="monthsLookingForWork" type="number" min="0" placeholder="6" />
        </NewEntryField>
      </template>
      <NewEntryField
        v-if="employmentStatus === 'Self-Employed' || (employmentStatus === 'Employed' && employmentType === 'Self-employed')"
        v-slot="{ id }"
        label="Type of self-employment"
      >
        <CapsInput :id="id" v-model="selfEmployedType" placeholder="Sari-sari store, farmer, freelancer" />
      </NewEntryField>
    </NsrpFieldGroup>

    <NsrpFieldGroup title="4Ps" content-class="space-y-4">
      <label class="flex min-h-11 cursor-pointer items-center justify-between gap-3 text-sm font-medium sm:min-h-9">
        Active 4Ps beneficiary
        <Switch v-model="is4psBeneficiary" />
      </label>
      <NewEntryField v-if="is4psBeneficiary" v-slot="{ id }" label="Household ID no.">
        <Input :id="id" v-model="householdId4ps" />
      </NewEntryField>
    </NsrpFieldGroup>

    <NsrpFieldGroup title="Disability" content-class="space-y-4">
      <label class="flex min-h-11 cursor-pointer items-center justify-between gap-3 text-sm font-medium sm:min-h-9">
        Person with disability (PWD)
        <Switch v-model="hasDisability" />
      </label>
      <template v-if="hasDisability">
        <NewEntryChecklist :options="disabilityOptions" :selected="selectedDisabilities" @toggle="toggleDisability" />
        <NewEntryField v-slot="{ id }" label="Other disability">
          <CapsInput :id="id" v-model="disabilityOthers" />
        </NewEntryField>
      </template>
    </NsrpFieldGroup>

    <NsrpFieldGroup title="Overseas work" content-class="space-y-4">
      <label class="flex min-h-11 cursor-pointer items-center justify-between gap-3 text-sm font-medium sm:min-h-9">
        Currently an OFW
        <Switch v-model="isOfw" />
      </label>
      <NewEntryField v-if="isOfw" v-slot="{ id }" label="Country of deployment">
        <CapsInput :id="id" v-model="ofwCountry" placeholder="Saudi Arabia" />
      </NewEntryField>
      <label class="flex min-h-11 cursor-pointer items-center justify-between gap-3 text-sm font-medium sm:min-h-9">
        Former OFW
        <Switch v-model="isFormerOfw" />
      </label>
      <div v-if="isFormerOfw" class="grid gap-x-3 gap-y-6 @2xl:gap-x-4 @2xl:gap-y-4 @md:grid-cols-2">
        <NewEntryField v-slot="{ id }" label="Previous country">
          <CapsInput :id="id" v-model="formerOfwCountry" placeholder="Taiwan" />
        </NewEntryField>
        <NewEntryField v-slot="{ id, invalid }" label="Date of return" :error="fieldErrors.formerOfwReturnDate">
          <Input :id="id" v-model="formerOfwReturnDate" type="date" :max="todayMax" class="block" :aria-invalid="invalid" />
        </NewEntryField>
      </div>
    </NsrpFieldGroup>
  </div>
</template>
