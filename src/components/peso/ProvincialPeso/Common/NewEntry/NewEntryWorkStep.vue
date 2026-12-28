<script setup lang="ts">
// ApplicantNewEntry.vue — step 4: work experience and vocational trainings
import NsrpFieldGroup from '@/components/applicant/Profile/Nsrp/NsrpFieldGroup.vue'
import NewEntryField from '@/components/peso/ProvincialPeso/Common/NewEntry/NewEntryField.vue'
import NewEntryRecord from '@/components/peso/ProvincialPeso/Common/NewEntry/NewEntryRecord.vue'
import ReferencePicker from '@/components/ReferencePicker.vue'
import SearchSelect from '@/components/SearchSelect.vue'
import SkillTextPicker from '@/components/SkillTextPicker.vue'
import { Button } from '@/components/ui/button'
import CapsInput from '@/components/CapsInput.vue'
import { Input } from '@/components/ui/input'
import { isNsrpListFull } from '@/helpers/common/nsrpLimits'
import { NEW_ENTRY_APPOINTMENT_STATUS_OPTIONS } from '@/helpers/peso/provincialPeso/newEntryOptions'
import { useApplicantNewEntryPageContext } from '@/composables/peso/provincialPeso/applicantNewEntryPageContext'

const {
  currentStep,
  trainingOptions,
  isLoadingReferenceLists,
  formResetCount,
  workExperiences,
  addWorkRow,
  removeWorkRow,
  vocationalTrainings,
  addVocationalRow,
  removeVocationalRow,
} = useApplicantNewEntryPageContext()
</script>

<template>
  <div v-show="currentStep === 4" class="*:border-t *:pt-8 *:pb-10">
    <NsrpFieldGroup title="Work experience (max 3)" content-class="space-y-3">
      <template #action>
        <Button
          type="button"
          variant="outline"
          size="sm"
          class="max-sm:h-10"
          :disabled="isNsrpListFull('workExperiences', workExperiences.length)"
          @click="addWorkRow"
        >
          Add job
        </Button>
      </template>
      <p v-if="workExperiences.length === 0" class="rounded-lg border border-dashed py-6 text-center text-sm text-muted-foreground">
        No work experience added.
      </p>
      <NewEntryRecord v-for="(work, idx) in workExperiences" :key="idx" :title="`Job ${idx + 1}`" @remove="removeWorkRow(idx)">
        <NewEntryField v-slot="{ id }" label="Company">
          <CapsInput :id="id" v-model="work.company_name" placeholder="San Francisco Agro-Industrial Corp." />
        </NewEntryField>
        <NewEntryField v-slot="{ id }" label="Company address">
          <CapsInput :id="id" v-model="work.address" placeholder="Prosperidad, Agusan del Sur" />
        </NewEntryField>
        <NewEntryField v-slot="{ id }" label="Position">
          <CapsInput :id="id" v-model="work.position" placeholder="Administrative Aide" />
        </NewEntryField>
        <NewEntryField v-slot="{ id }" label="Number of months">
          <Input :id="id" v-model="work.number_of_months" type="number" min="0" placeholder="24" />
        </NewEntryField>
        <NewEntryField v-slot="{ id }" label="Status of appointment">
          <SearchSelect
            :id="id"
            v-model="work.status_of_appointment"
            :options="NEW_ENTRY_APPOINTMENT_STATUS_OPTIONS"
            placeholder="Select status"
            class="w-full"
          />
        </NewEntryField>
        <NewEntryField v-slot="{ id }" label="Skills acquired" class="@md:col-span-2">
          <SkillTextPicker :id="id" v-model="work.skills_acquired" />
        </NewEntryField>
      </NewEntryRecord>
    </NsrpFieldGroup>

    <NsrpFieldGroup title="Trainings (max 3)" content-class="space-y-3">
      <template #action>
        <Button
          type="button"
          variant="outline"
          size="sm"
          class="max-sm:h-10"
          :disabled="isNsrpListFull('trainings', vocationalTrainings.length)"
          @click="addVocationalRow"
        >
          Add training
        </Button>
      </template>
      <p v-if="vocationalTrainings.length === 0" class="rounded-lg border border-dashed py-6 text-center text-sm text-muted-foreground">
        No trainings added.
      </p>
      <NewEntryRecord
        v-for="(voc, idx) in vocationalTrainings"
        :key="idx"
        :title="`Training ${idx + 1}`"
        @remove="removeVocationalRow(idx)"
      >
        <NewEntryField v-slot="{ id }" label="Course / Training">
          <ReferencePicker
            :id="id"
            caps
            :key="`training-${formResetCount}-${idx}`"
            v-model="voc.course_training_title"
            :options="trainingOptions"
            :loading="isLoadingReferenceLists"
            placeholder="Select TESDA qualification"
            search-placeholder="Search qualification (e.g. NC II)..."
            specify-placeholder="Specify course / training title"
          />
        </NewEntryField>
        <NewEntryField v-slot="{ id }" label="Training institution">
          <CapsInput :id="id" v-model="voc.training_institution" placeholder="Agusan del Sur School of Arts and Trades" />
        </NewEntryField>
        <NewEntryField v-slot="{ id }" label="Duration">
          <CapsInput :id="id" v-model="voc.duration" placeholder="268 Hours" />
        </NewEntryField>
        <NewEntryField v-slot="{ id }" label="Certificates received">
          <CapsInput :id="id" v-model="voc.certificates_received" placeholder="NC II" />
        </NewEntryField>
        <NewEntryField v-slot="{ id }" label="Skills acquired" class="@md:col-span-2">
          <SkillTextPicker :id="id" v-model="voc.skills_acquired" />
        </NewEntryField>
      </NewEntryRecord>
    </NsrpFieldGroup>
  </div>
</template>
