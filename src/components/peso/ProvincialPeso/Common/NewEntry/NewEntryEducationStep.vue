<script setup lang="ts">
// ApplicantNewEntry.vue — step 3: educational background
import NsrpFieldGroup from '@/components/applicant/Profile/Nsrp/NsrpFieldGroup.vue'
import NewEntryField from '@/components/peso/ProvincialPeso/Common/NewEntry/NewEntryField.vue'
import NewEntryRecord from '@/components/peso/ProvincialPeso/Common/NewEntry/NewEntryRecord.vue'
import ReferencePicker from '@/components/ReferencePicker.vue'
import SearchSelect from '@/components/SearchSelect.vue'
import { Button } from '@/components/ui/button'
import { Switch } from '@/components/ui/switch'
import CapsInput from '@/components/CapsInput.vue'
import YearPickerField from '@/components/YearPickerField.vue'
import { useApplicantNewEntryPageContext } from '@/composables/peso/provincialPeso/applicantNewEntryPageContext'

const {
  currentStep,
  educationLevelOptions,
  getCourseOptions,
  isLoadingReferenceLists,
  formResetCount,
  currentlyInSchool,
  educationalBackground,
  addEducationRow,
  removeEducationRow,
} = useApplicantNewEntryPageContext()
</script>

<template>
  <div v-show="currentStep === 3" class="*:border-t *:pt-8 *:pb-10">
    <NsrpFieldGroup title="Schools" content-class="space-y-4">
      <template #action>
        <Button type="button" variant="outline" size="sm" class="max-sm:h-10" @click="addEducationRow">Add school</Button>
      </template>
      <label class="flex min-h-11 cursor-pointer items-center justify-between gap-3 text-sm font-medium sm:min-h-9">
        Currently in school
        <Switch v-model="currentlyInSchool" />
      </label>
      <NewEntryRecord
        v-for="(edu, idx) in educationalBackground"
        :key="idx"
        :title="`School ${idx + 1}`"
        :removable="educationalBackground.length > 1"
        @remove="removeEducationRow(idx)"
      >
        <NewEntryField v-slot="{ id }" label="Level">
          <SearchSelect
            :id="id"
            v-model="edu.level"
            :options="educationLevelOptions"
            placeholder="Select level"
            search-placeholder="Search level..."
            class="w-full"
          />
        </NewEntryField>
        <NewEntryField v-slot="{ id }" label="School">
          <CapsInput :id="id" v-model="edu.school" placeholder="ASSCAT" />
        </NewEntryField>
        <NewEntryField v-slot="{ id }" label="Course / Strand" class="@md:col-span-2">
          <ReferencePicker
            v-if="getCourseOptions(edu.level)"
            :id="id"
            caps
            :key="`course-${formResetCount}-${idx}-${edu.level}`"
            v-model="edu.course"
            :options="getCourseOptions(edu.level) ?? []"
            :loading="isLoadingReferenceLists"
            placeholder="Select course / strand"
            search-placeholder="Search name or abbreviation (e.g. BSIT)..."
            specify-placeholder="Specify course / degree / track"
          />
          <CapsInput v-else :id="id" v-model="edu.course" placeholder="Not applicable for this level" />
        </NewEntryField>
        <NewEntryField v-slot="{ id }" label="Year graduated">
          <YearPickerField :id="id" v-model="edu.year_graduated" class="max-sm:h-11 max-sm:text-base" />
        </NewEntryField>
        <NewEntryField v-slot="{ id }" label="Awards / Honors">
          <CapsInput :id="id" v-model="edu.awards" placeholder="Cum Laude" />
        </NewEntryField>
        <NewEntryField v-slot="{ id }" label="Level reached, if not graduated" class="@md:col-span-2">
          <CapsInput :id="id" v-model="edu.undergraduate_level_reached" placeholder="3rd Year" />
        </NewEntryField>
      </NewEntryRecord>
    </NsrpFieldGroup>
  </div>
</template>
