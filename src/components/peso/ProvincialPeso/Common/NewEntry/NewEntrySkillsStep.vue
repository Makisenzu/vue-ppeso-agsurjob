<script setup lang="ts">
// ApplicantNewEntry.vue — step 5: eligibilities, skills and languages
import NsrpFieldGroup from '@/components/applicant/Profile/Nsrp/NsrpFieldGroup.vue'
import NewEntryField from '@/components/peso/ProvincialPeso/Common/NewEntry/NewEntryField.vue'
import NewEntryRecord from '@/components/peso/ProvincialPeso/Common/NewEntry/NewEntryRecord.vue'
import NewEntryChecklist from '@/components/peso/ProvincialPeso/Common/NewEntry/NewEntryChecklist.vue'
import ReferenceAddPicker from '@/components/ReferenceAddPicker.vue'
import ReferencePicker from '@/components/ReferencePicker.vue'
import SkillTextPicker from '@/components/SkillTextPicker.vue'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Trash2 } from '@lucide/vue'
import { isNsrpListFull } from '@/helpers/common/nsrpLimits'
import { useJobPreferenceLists } from '@/composables/common/useJobPreferenceLists'
import { LANGUAGE_ABILITIES } from '@/helpers/applicant/applicantCompletionHelper'
import { useApplicantNewEntryPageContext } from '@/composables/peso/provincialPeso/applicantNewEntryPageContext'

const {
  currentStep,
  fieldErrors,
  eligibilityTitleOptions,
  isLoadingReferenceLists,
  formResetCount,
  todayMax,
  eligibilities,
  addEligibilityRow,
  removeEligibilityRow,
  otherSkills,
  otherSkillsSpecified,
  toggleSkillOption,
  skillOptions,
  languageProficiencies,
  addLanguage,
  removeLanguage,
} = useApplicantNewEntryPageContext()

const { languageOptions, isLoadingLanguages } = useJobPreferenceLists()
</script>

<template>
  <div v-show="currentStep === 5" class="*:border-t *:pt-8 *:pb-10">
    <NsrpFieldGroup title="Eligibility / License (max 2)" content-class="space-y-3">
      <template #action>
        <Button
          type="button"
          variant="outline"
          size="sm"
          class="max-sm:h-10"
          :disabled="isNsrpListFull('eligibilities', eligibilities.length)"
          @click="addEligibilityRow"
        >
          Add eligibility
        </Button>
      </template>
      <p v-if="eligibilities.length === 0" class="rounded-lg border border-dashed py-6 text-center text-sm text-muted-foreground">
        No eligibility added.
      </p>
      <NewEntryRecord
        v-for="(el, idx) in eligibilities"
        :key="idx"
        :title="`Eligibility ${idx + 1}`"
        @remove="removeEligibilityRow(idx)"
      >
        <NewEntryField v-slot="{ id }" label="Eligibility / License">
          <ReferencePicker
            :id="id"
            caps
            :key="`eligibility-${formResetCount}-${idx}`"
            v-model="el.eligibility_title"
            :options="eligibilityTitleOptions"
            :loading="isLoadingReferenceLists"
            placeholder="Select eligibility / license"
            search-placeholder="Search name or abbreviation (e.g. CSE-PRO, LPT)..."
            specify-placeholder="Specify eligibility / license"
          />
        </NewEntryField>
        <NewEntryField v-slot="{ id, invalid }" label="Date of examination" :error="fieldErrors[`eligibilityDate-${idx}`]">
          <Input :id="id" v-model="el.date_of_examination" type="date" :max="todayMax" class="block" :aria-invalid="invalid" />
        </NewEntryField>
      </NewEntryRecord>
    </NsrpFieldGroup>

    <NsrpFieldGroup title="Other skills without certificate" content-class="space-y-4">
      <NewEntryChecklist :options="skillOptions" :selected="otherSkills" @toggle="toggleSkillOption" />
      <NewEntryField v-slot="{ id }" label="Others">
        <SkillTextPicker :id="id" v-model="otherSkillsSpecified" />
      </NewEntryField>
    </NsrpFieldGroup>

    <NsrpFieldGroup title="Languages / Dialects" content-class="@container space-y-3">
      <ReferenceAddPicker
        class="@md:max-w-xs"
        :options="languageOptions"
        :taken="languageProficiencies.map((lang) => lang.language ?? '')"
        :loading="isLoadingLanguages"
        placeholder="Add language / dialect"
        search-placeholder="Search language..."
        specify-placeholder="Specify language / dialect"
        @add="addLanguage"
      />
      <div class="overflow-x-auto rounded-lg border">
        <!-- Narrow: each language is a block, as in the applicant's own form (NsrpExperienceFields.vue) -->
        <Table class="@max-lg:block">
          <TableHeader class="bg-muted/40 @max-lg:hidden">
            <TableRow>
              <TableHead class="text-left text-xs font-semibold">Language / Dialect</TableHead>
              <TableHead v-for="ability in LANGUAGE_ABILITIES" :key="ability" class="w-20 text-xs font-semibold capitalize">
                {{ ability }}
              </TableHead>
              <TableHead class="w-12"><span class="sr-only">Remove</span></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody class="@max-lg:block">
            <TableRow
              v-for="(lang, idx) in languageProficiencies"
              :key="idx"
              class="@max-lg:grid @max-lg:grid-cols-4 @max-lg:items-center @max-lg:py-1"
            >
              <TableCell class="text-left font-medium @max-lg:order-1 @max-lg:col-span-3 @max-lg:px-3">{{ lang.language }}</TableCell>
              <TableCell v-for="ability in LANGUAGE_ABILITIES" :key="ability" class="p-0 @max-lg:order-3">
                <label
                  class="mx-auto flex size-9 cursor-pointer items-center justify-center @max-lg:h-auto @max-lg:min-h-14 @max-lg:w-full @max-lg:flex-col @max-lg:gap-1.5"
                >
                  <Checkbox v-model="lang[ability]" :aria-label="`${lang.language}: ${ability}`" />
                  <span class="text-xs text-muted-foreground capitalize @lg:hidden">{{ ability }}</span>
                </label>
              </TableCell>
              <TableCell class="p-0 text-center @max-lg:order-2 @max-lg:pr-1 @max-lg:text-right">
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  class="size-9 text-muted-foreground hover:text-destructive max-sm:size-11"
                  :aria-label="`Remove ${lang.language}`"
                  @click="removeLanguage(idx)"
                >
                  <Trash2 class="size-4 shrink-0" />
                </Button>
              </TableCell>
            </TableRow>
          </TableBody>
        </Table>
      </div>
    </NsrpFieldGroup>
  </div>
</template>
