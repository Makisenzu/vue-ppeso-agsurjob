<script setup lang="ts">
// ApplicantNewEntry.vue — step 6: job preferences and evaluation assessment
import NsrpFieldGroup from '@/components/applicant/Profile/Nsrp/NsrpFieldGroup.vue'
import NewEntryField from '@/components/peso/ProvincialPeso/Common/NewEntry/NewEntryField.vue'
import NewEntryChecklist from '@/components/peso/ProvincialPeso/Common/NewEntry/NewEntryChecklist.vue'
import CapsInput from '@/components/CapsInput.vue'
import ReferenceMultiPicker from '@/components/ReferenceMultiPicker.vue'
import SearchSelect from '@/components/SearchSelect.vue'
import { Input } from '@/components/ui/input'
import { NSRP_LIMITS } from '@/helpers/common/nsrpLimits'
import { useJobPreferenceLists } from '@/composables/common/useJobPreferenceLists'
import { useApplicantNewEntryPageContext } from '@/composables/peso/provincialPeso/applicantNewEntryPageContext'

const {
  isPublicForm,
  currentStep,
  fieldErrors,
  todayMax,
  preferredOccupations,
  preferredLocalLocations,
  preferredOverseasLocations,
  jobTypePreference,
  toggleJobType,
  jobTypeOptions,
  referredPrograms,
  toggleProgram,
  programOptions,
  showReferralTarget,
  referralTarget,
  referralTargetOptions,
  documentsSubmitted,
  toggleDocument,
  documentOptions,
  assessedByName,
  assessmentDate,
} = useApplicantNewEntryPageContext()

const {
  occupationOptions,
  placeOptions,
  countryOptions,
  isLoadingOccupations,
  isLoadingPlaces,
  isLoadingCountries,
} = useJobPreferenceLists()
</script>

<template>
  <div v-show="currentStep === 6" class="*:border-t *:pt-8 *:pb-10">
    <NsrpFieldGroup title="Job preference" content-class="space-y-6">
      <NewEntryField v-slot="{ id }" label="Preferred occupations (max 3)">
        <ReferenceMultiPicker
          :id="id"
          v-model="preferredOccupations"
          :options="occupationOptions"
          :max="NSRP_LIMITS.occupations"
          :loading="isLoadingOccupations"
          placeholder="Select occupation"
          search-placeholder="Search occupation (e.g. cashier)..."
          specify-placeholder="Specify occupation"
        />
      </NewEntryField>
      <div class="space-y-2">
        <p class="text-sm leading-none font-medium">Job type</p>
        <NewEntryChecklist :options="jobTypeOptions" :selected="jobTypePreference" @toggle="toggleJobType" />
      </div>
    </NsrpFieldGroup>

    <NsrpFieldGroup title="Preferred work locations" content-class="grid gap-x-3 gap-y-6 @2xl:gap-x-4 @2xl:gap-y-4 @md:grid-cols-2">
      <NewEntryField v-slot="{ id }" label="Local (max 3)">
        <ReferenceMultiPicker
          :id="id"
          v-model="preferredLocalLocations"
          :options="placeOptions"
          :max="NSRP_LIMITS.localLocations"
          :loading="isLoadingPlaces"
          placeholder="Select city / municipality"
          search-placeholder="Search city or municipality..."
          specify-placeholder="Specify city / municipality"
        />
      </NewEntryField>
      <NewEntryField v-slot="{ id }" label="Overseas (max 3)">
        <ReferenceMultiPicker
          :id="id"
          v-model="preferredOverseasLocations"
          :options="countryOptions"
          :max="NSRP_LIMITS.overseasLocations"
          :loading="isLoadingCountries"
          placeholder="Select country"
          search-placeholder="Search country..."
          specify-placeholder="Specify country"
        />
      </NewEntryField>
    </NsrpFieldGroup>

    <!-- Staff only: the registration link form leaves these to the office (migration 170) -->
    <template v-if="!isPublicForm">
      <NsrpFieldGroup title="Referred programs">
        <NewEntryChecklist :options="programOptions" :selected="referredPrograms" @toggle="toggleProgram" />
        <NewEntryField v-if="showReferralTarget" v-slot="{ id }" label="Handled by" class="mt-4">
          <SearchSelect :id="id" v-model="referralTarget" :options="referralTargetOptions" class="w-full" />
        </NewEntryField>
      </NsrpFieldGroup>

      <!-- NSRP is always submitted: this form is it -->
      <NsrpFieldGroup title="Documents submitted">
        <NewEntryChecklist :options="documentOptions" :selected="documentsSubmitted" :locked="['NSRP']" @toggle="toggleDocument" />
      </NsrpFieldGroup>

      <NsrpFieldGroup title="PESO assessment" content-class="grid gap-x-3 gap-y-6 @2xl:gap-x-4 @2xl:gap-y-4 @md:grid-cols-2">
        <NewEntryField v-slot="{ id }" label="Assessed by">
          <CapsInput :id="id" kind="name" v-model="assessedByName" />
        </NewEntryField>
        <NewEntryField v-slot="{ id, invalid }" label="Assessment date" :error="fieldErrors.assessmentDate">
          <Input :id="id" v-model="assessmentDate" type="date" :max="todayMax" class="block" :aria-invalid="invalid" />
        </NewEntryField>
      </NsrpFieldGroup>
    </template>
  </div>
</template>
