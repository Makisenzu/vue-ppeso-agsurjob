<script setup lang="ts">
// ApplicantNewEntry.vue — step 6: job preferences and evaluation assessment
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import CapsInput from '@/components/CapsInput.vue'
import ReferenceMultiPicker from '@/components/ReferenceMultiPicker.vue'
import { Input } from '@/components/ui/input'
import { FileText } from '@lucide/vue'
import { NSRP_LIMITS } from '@/helpers/common/nsrpLimits'
import { useJobPreferenceLists } from '@/composables/common/useJobPreferenceLists'
import { useApplicantNewEntryPageContext } from '@/composables/peso/provincialPeso/applicantNewEntryPageContext'

const {
  isPublicForm,
  currentStep,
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
  <Card v-show="currentStep === 6" class="border shadow-xs">
    <CardHeader class="pb-4 border-b bg-muted/20">
      <CardTitle class="text-base font-semibold flex items-center gap-2">
        <span>{{ isPublicForm ? 'Step 6: Job Preferences' : 'Step 6: Job Preferences & PESO Assessment Evaluation' }}</span>
      </CardTitle>
    </CardHeader>
    <CardContent class="p-5 space-y-6 text-xs">
      <!-- Preferred Occupations -->
      <div class="space-y-2">
        <span class="font-semibold text-foreground text-xs block">Preferred Occupations (max 3)</span>
        <ReferenceMultiPicker
          v-model="preferredOccupations"
          :options="occupationOptions"
          :max="NSRP_LIMITS.occupations"
          :loading="isLoadingOccupations"
          placeholder="Select occupation"
          search-placeholder="Search occupation (e.g. cashier)..."
          specify-placeholder="Specify occupation"
          size="sm"
          class="max-w-sm"
        />
      </div>

      <!-- Locations: Local and Overseas -->
      <div class="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4 border-t">
        <!-- Local Locations -->
        <div class="space-y-2">
          <span class="font-semibold text-foreground text-xs block">Preferred Local Locations (max 3)</span>
          <ReferenceMultiPicker
            v-model="preferredLocalLocations"
            :options="placeOptions"
            :max="NSRP_LIMITS.localLocations"
            :loading="isLoadingPlaces"
            placeholder="Select city / municipality"
            search-placeholder="Search city or municipality..."
            specify-placeholder="Specify city / municipality"
            size="sm"
          />
        </div>

        <!-- Overseas Locations -->
        <div class="space-y-2">
          <span class="font-semibold text-foreground text-xs block">Preferred Overseas Locations (max 3)</span>
          <ReferenceMultiPicker
            v-model="preferredOverseasLocations"
            :options="countryOptions"
            :max="NSRP_LIMITS.overseasLocations"
            :loading="isLoadingCountries"
            placeholder="Select country"
            search-placeholder="Search country..."
            specify-placeholder="Specify country"
            size="sm"
          />
        </div>
      </div>

      <!-- Job Type Preferences -->
      <div class="space-y-2 pt-4 border-t">
        <span class="font-semibold text-foreground text-xs block">Employment Type Preferences</span>
        <div class="flex flex-wrap gap-2">
          <label
            v-for="jt in jobTypeOptions"
            :key="jt"
            class="flex items-center gap-2 p-2 rounded-lg border cursor-pointer transition-colors hover:bg-muted/40"
            :class="jobTypePreference.includes(jt) ? 'bg-primary/10 border-primary/40 font-medium' : ''"
          >
            <input
              type="checkbox"
              :checked="jobTypePreference.includes(jt)"
              class="h-3.5 w-3.5 rounded accent-primary text-primary cursor-pointer"
              @change="toggleJobType(jt)"
            />
            <span class="text-xs">{{ jt }}</span>
          </label>
        </div>
      </div>

      <!-- Staff only: the registration link form leaves these to the office (migration 170) -->
      <template v-if="!isPublicForm">
      <!-- DOLE Programs Referral Selection -->
      <div class="space-y-2 pt-4 border-t">
        <span class="font-semibold text-foreground text-xs block">Referred DOLE Programs & Assistance</span>
        <div class="flex flex-wrap gap-2">
          <label
            v-for="prog in programOptions"
            :key="prog"
            class="flex items-center gap-2 p-2.5 rounded-lg border cursor-pointer transition-colors hover:bg-muted/40"
            :class="referredPrograms.includes(prog) ? 'bg-primary/15 border-primary/40 font-bold text-primary' : ''"
          >
            <input
              type="checkbox"
              :checked="referredPrograms.includes(prog)"
              class="h-3.5 w-3.5 rounded accent-primary text-primary cursor-pointer"
              @change="toggleProgram(prog)"
            />
            <span class="text-xs">{{ prog }}</span>
          </label>
        </div>
      </div>

      <!-- Documents Submitted -->
      <div class="space-y-2 pt-4 border-t">
        <span class="font-semibold text-foreground text-xs flex items-center gap-1.5">
          <FileText class="h-3.5 w-3.5 text-primary" />
          Documents Submitted
        </span>
        <p class="text-[11px] text-muted-foreground">
          Documents the applicant submitted. NSRP is always checked.
        </p>
        <div class="flex flex-wrap gap-2">
          <label
            v-for="doc in documentOptions"
            :key="doc"
            class="flex items-center gap-2 p-2.5 rounded-lg border transition-colors"
            :class="[
              documentsSubmitted.includes(doc)
                ? 'bg-primary/15 border-primary/40 font-bold text-primary'
                : 'hover:bg-muted/40',
              doc === 'NSRP' ? 'cursor-default opacity-90' : 'cursor-pointer',
            ]"
          >
            <input
              type="checkbox"
              :checked="documentsSubmitted.includes(doc)"
              :disabled="doc === 'NSRP'"
              class="h-3.5 w-3.5 rounded accent-primary text-primary"
              :class="doc === 'NSRP' ? 'cursor-default' : 'cursor-pointer'"
              @change="toggleDocument(doc)"
            />
            <span class="text-xs">{{ doc }}</span>
            <Badge
              v-if="doc === 'NSRP'"
              variant="secondary"
              class="text-[9px] px-1.5 py-0 font-semibold"
            >
              Auto
            </Badge>
          </label>
        </div>
      </div>

      <!-- Evaluator Assessment Metadata -->
      <div class="p-4 rounded-xl border bg-muted/15 space-y-3 pt-4 border-t">
        <span class="font-semibold text-foreground text-xs block">PESO Staff Assessment Certification</span>
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div class="space-y-1">
            <span class="text-[11px] text-muted-foreground">Assessed By (Evaluator Name)</span>
            <CapsInput kind="name" v-model="assessedByName" placeholder="PESO Officer Name" class="h-9 text-xs" />
          </div>
          <div class="space-y-1">
            <span class="text-[11px] text-muted-foreground">Assessment Date</span>
            <Input v-model="assessmentDate" type="date" :max="todayMax" class="h-9 text-xs" />
          </div>
        </div>
      </div>
      </template>
    </CardContent>
  </Card>
</template>
