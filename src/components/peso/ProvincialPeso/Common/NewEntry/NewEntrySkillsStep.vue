<script setup lang="ts">
// ApplicantNewEntry.vue — step 5: eligibilities, skills and languages
import ReferenceAddPicker from '@/components/ReferenceAddPicker.vue'
import ReferencePicker from '@/components/ReferencePicker.vue'
import SkillTextPicker from '@/components/SkillTextPicker.vue'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { FileCheck, Languages, Plus, Trash2 } from '@lucide/vue'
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
  <Card v-show="currentStep === 5" class="border shadow-xs">
    <CardHeader class="pb-4 border-b bg-muted/20">
      <CardTitle class="text-base font-semibold flex items-center gap-2">
        <span>Step 5: Eligibilities, Skills & Language Proficiencies</span>
      </CardTitle>
    </CardHeader>
    <CardContent class="p-5 space-y-6 text-xs">
      <!-- Eligibilities Section -->
      <div class="space-y-3">
        <div class="flex items-center justify-between gap-3">
          <span class="font-semibold text-foreground text-xs flex items-center gap-1.5">
            <FileCheck class="h-3.5 w-3.5 text-primary" />
            Civil Service & Professional Board Eligibilities (max 2)
          </span>
          <Button size="sm" variant="outline" class="h-7 text-xs gap-1 cursor-pointer" :disabled="isNsrpListFull('eligibilities', eligibilities.length)" @click="addEligibilityRow">
            <Plus class="h-3 w-3" />
            <span>Add Eligibility</span>
          </Button>
        </div>

        <div v-if="eligibilities.length === 0" class="text-center py-4 text-muted-foreground italic border rounded-lg">
          No formal civil service or board eligibilities recorded.
        </div>

        <div v-else class="space-y-3">
          <div
            v-for="(el, idx) in eligibilities"
            :key="idx"
            class="p-3.5 rounded-xl border bg-card/60 space-y-2.5"
          >
            <div class="flex items-center justify-between border-b pb-1.5">
              <span class="font-semibold text-primary text-xs">Eligibility #{{ idx + 1 }}</span>
              <Button
                variant="ghost"
                size="sm"
                class="h-6 w-6 p-0 text-muted-foreground hover:text-destructive cursor-pointer"
                @click="removeEligibilityRow(idx)"
              >
                <Trash2 class="h-3 w-3" />
              </Button>
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div class="space-y-1">
                <span class="text-[11px] text-muted-foreground">Title / Exam Name</span>
                <ReferencePicker
                  caps
                  :key="`eligibility-${formResetCount}-${idx}`"
                  v-model="el.eligibility_title"
                  :options="eligibilityTitleOptions"
                  :loading="isLoadingReferenceLists"
                  placeholder="Select eligibility / license"
                  search-placeholder="Search name or abbreviation (e.g. CSE-PRO, LPT)..."
                  specify-placeholder="Specify eligibility / license"
                  class="h-8 text-xs"
                />
              </div>
              <div class="space-y-1">
                <span class="text-[11px] text-muted-foreground">Date of Examination</span>
                <Input
                  v-model="el.date_of_examination"
                  type="date"
                  :max="todayMax"
                  class="h-8 text-xs"
                  :aria-invalid="!!fieldErrors[`eligibilityDate-${idx}`] || undefined"
                />
                <p v-if="fieldErrors[`eligibilityDate-${idx}`]" class="text-[11px] text-destructive">
                  {{ fieldErrors[`eligibilityDate-${idx}`] }}
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- Other Skills Acquired Without Certificate (NSRP Section VIII) -->
      <div class="space-y-2.5 pt-4 border-t">
        <span class="font-semibold text-foreground text-xs block">Other Skills Acquired Without Certificate</span>
        <span class="text-[11px] text-muted-foreground block -mt-1">Select all applicable skills from the NSRP standard list below.</span>

        <div class="grid grid-cols-2 sm:grid-cols-3 gap-2">
          <label
            v-for="skill in skillOptions"
            :key="skill"
            class="flex items-center gap-2 p-2 rounded-lg border cursor-pointer transition-colors hover:bg-muted/40"
            :class="otherSkills.includes(skill) ? 'bg-primary/10 border-primary/40 font-medium' : ''"
          >
            <input
              type="checkbox"
              :checked="otherSkills.includes(skill)"
              class="h-3.5 w-3.5 rounded accent-primary text-primary"
              @change="toggleSkillOption(skill)"
            />
            <span class="text-[11px]">{{ skill }}</span>
          </label>
        </div>

        <div class="pt-2 space-y-1">
          <span class="text-[11px] text-muted-foreground">Others (Specify)</span>
          <SkillTextPicker v-model="otherSkillsSpecified" size="sm" />
        </div>
      </div>

      <!-- Language Proficiencies Table -->
      <div class="space-y-3 pt-4 border-t">
        <div class="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <span class="font-semibold text-foreground text-xs flex items-center gap-1.5">
            <Languages class="h-3.5 w-3.5 text-primary" />
            Language & Dialect Proficiencies
          </span>
          <ReferenceAddPicker
            class="w-full sm:w-60"
            size="sm"
            :options="languageOptions"
            :taken="languageProficiencies.map((lang) => lang.language ?? '')"
            :loading="isLoadingLanguages"
            placeholder="Add language / dialect"
            search-placeholder="Search language..."
            specify-placeholder="Specify language / dialect"
            @add="addLanguage"
          />
        </div>

        <div class="overflow-x-auto border rounded-xl">
          <!-- Phones: each language is a block, as in the applicant's own form (NsrpExperienceFields.vue) -->
          <Table class="max-sm:block">
            <TableHeader class="bg-muted/40 max-sm:hidden">
              <TableRow>
                <TableHead class="text-[11px] font-semibold h-8 py-1 text-left">Language / Dialect</TableHead>
                <TableHead class="text-[11px] font-semibold h-8 py-1 text-center w-20">Read</TableHead>
                <TableHead class="text-[11px] font-semibold h-8 py-1 text-center w-20">Write</TableHead>
                <TableHead class="text-[11px] font-semibold h-8 py-1 text-center w-20">Speak</TableHead>
                <TableHead class="text-[11px] font-semibold h-8 py-1 text-center w-20">Understand</TableHead>
                <TableHead class="text-[11px] font-semibold h-8 py-1 text-center w-14">Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody class="max-sm:block">
              <TableRow v-for="(lang, idx) in languageProficiencies" :key="idx" class="max-sm:grid max-sm:grid-cols-4 max-sm:items-center max-sm:py-1">
                <TableCell class="py-2 text-left font-medium max-sm:order-1 max-sm:col-span-3 max-sm:whitespace-normal max-sm:px-3">{{ lang.language }}</TableCell>
                <TableCell v-for="ability in LANGUAGE_ABILITIES" :key="ability" class="py-2 text-center max-sm:order-3 max-sm:p-0">
                  <label class="max-sm:flex max-sm:min-h-14 max-sm:cursor-pointer max-sm:flex-col max-sm:items-center max-sm:justify-center max-sm:gap-1.5 sm:contents">
                    <input
                      type="checkbox"
                      v-model="lang[ability]"
                      :aria-label="`${lang.language}: ${ability}`"
                      class="h-4 w-4 rounded accent-primary text-primary cursor-pointer"
                    />
                    <span class="text-xs capitalize text-muted-foreground sm:hidden">{{ ability }}</span>
                  </label>
                </TableCell>
                <TableCell class="py-2 text-center max-sm:order-2 max-sm:py-0 max-sm:pr-1 max-sm:text-right">
                  <Button
                    variant="ghost"
                    size="sm"
                    class="h-6 w-6 p-0 text-muted-foreground hover:text-destructive cursor-pointer"
                    @click="removeLanguage(idx)"
                  >
                    <Trash2 class="h-3 w-3" />
                  </Button>
                </TableCell>
              </TableRow>
            </TableBody>
          </Table>
        </div>
      </div>
    </CardContent>
  </Card>
</template>
