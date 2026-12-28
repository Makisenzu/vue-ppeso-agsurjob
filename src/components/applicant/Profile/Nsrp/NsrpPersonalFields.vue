<script setup lang="ts">
import CapsInput from '@/components/CapsInput.vue'
import { Input } from '@/components/ui/input'
import { Checkbox } from '@/components/ui/checkbox'
import { Switch } from '@/components/ui/switch'
import { FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form'
import { useNsrpFormContext } from '@/composables/applicant/useNsrpForm'
import NsrpFieldGroup from '@/components/applicant/Profile/Nsrp/NsrpFieldGroup.vue'
import ReferencePicker from '@/components/ReferencePicker.vue'
import SearchSelect from '@/components/SearchSelect.vue'

defineProps<{
  /** Profile editor: smaller headings and no lines between the groups (the wizard has both). */
  flat?: boolean
  aboutDescription?: string
}>()

const {
  values,
  age,
  isEmployed,
  isUnemployed,
  isSelfEmployed,
  isUnderemployed,
  underemploymentQuestions,
  needsPersonal,
  maxDate,
  birthdateMin,
  birthdateMax,
  toggleDisability,
  sexOptions,
  civilStatusOptions,
  religionOptions,
  isLoadingReferenceLists,
  employmentStatusOptions,
  employmentTypeOptions,
  unemployedReasonOptions,
  yesNoOptions,
  weeklyHoursOptions,
  disabilityOptions,
} = useNsrpFormContext()

const optional = '(optional)'
const checkRow =
  'flex min-h-11 cursor-pointer items-center gap-3 rounded-md px-2 text-sm transition-colors hover:bg-muted/60 sm:min-h-9'
</script>

<template>
  <div :class="flat ? 'space-y-8' : 'max-sm:*:border-t max-sm:*:pt-8 max-sm:*:pb-10 sm:divide-y sm:*:py-8 sm:*:first:pt-0 sm:*:last:pb-0'">
    <NsrpFieldGroup
      title="About you"
      :description="aboutDescription"
      content-class="grid grid-cols-2 gap-x-3 gap-y-6 sm:grid-cols-3 sm:gap-x-4 sm:gap-y-4"
      :flat="flat"
    >
      <FormField v-if="needsPersonal('date_of_birth')" v-slot="{ componentField }" name="date_of_birth">
        <FormItem class="col-span-2 sm:col-span-1">
          <FormLabel>Date of birth</FormLabel>
          <FormControl>
            <Input v-bind="componentField" type="date" :min="birthdateMin" :max="birthdateMax" class="block" />
          </FormControl>
          <FormDescription v-if="age !== null">Age: {{ age }}</FormDescription>
          <FormMessage />
        </FormItem>
      </FormField>
      <FormField v-if="needsPersonal('sex')" v-slot="{ componentField }" name="sex">
        <FormItem>
          <FormLabel>Sex</FormLabel>
          <FormControl>
            <SearchSelect v-bind="componentField" class="w-full" :options="sexOptions" placeholder="Select" />
          </FormControl>
          <FormMessage />
        </FormItem>
      </FormField>
      <FormField v-if="needsPersonal('civil_status')" v-slot="{ componentField }" name="civil_status">
        <FormItem>
          <FormLabel>Civil status</FormLabel>
          <FormControl>
            <SearchSelect v-bind="componentField" class="w-full" :options="civilStatusOptions" placeholder="Select" />
          </FormControl>
          <FormMessage />
        </FormItem>
      </FormField>
      <FormField v-slot="{ componentField }" name="religion">
        <FormItem>
          <FormLabel>Religion</FormLabel>
          <FormControl>
            <ReferencePicker
              caps
              v-bind="componentField"
              :options="religionOptions"
              :loading="isLoadingReferenceLists"
              placeholder="Select religion"
              search-placeholder="Search religion..."
              specify-placeholder="Specify religion"
            />
          </FormControl>
          <FormMessage />
        </FormItem>
      </FormField>
      <FormField v-slot="{ componentField }" name="height_ft">
        <FormItem>
          <FormLabel>Height (ft)</FormLabel>
          <FormControl>
            <Input v-bind="componentField" type="number" inputmode="decimal" step="0.1" min="3" max="8" placeholder="5.4" />
          </FormControl>
          <FormMessage />
        </FormItem>
      </FormField>
      <FormField v-slot="{ componentField }" name="tin">
        <FormItem class="col-span-2 sm:col-span-1">
          <FormLabel>TIN <span class="font-normal text-muted-foreground">{{ optional }}</span></FormLabel>
          <FormControl>
            <Input v-bind="componentField" inputmode="numeric" placeholder="123-456-789-000" />
          </FormControl>
          <FormMessage />
        </FormItem>
      </FormField>
    </NsrpFieldGroup>

    <NsrpFieldGroup
      title="Employment status"
      content-class="grid grid-cols-1 gap-x-4 gap-y-6 sm:grid-cols-2 sm:gap-y-4"
      :flat="flat"
    >
      <FormField v-slot="{ componentField }" name="employment_status">
        <FormItem>
          <FormLabel>Employment status</FormLabel>
          <FormControl>
            <SearchSelect
              v-bind="componentField"
              class="w-full"
              :options="employmentStatusOptions"
              placeholder="Select status"
            />
          </FormControl>
          <FormMessage />
        </FormItem>
      </FormField>

      <template v-if="isEmployed">
        <FormField v-slot="{ componentField }" name="employment_type">
          <FormItem>
            <FormLabel>Employment type</FormLabel>
            <FormControl>
              <SearchSelect
                v-bind="componentField"
                class="w-full"
                :options="employmentTypeOptions"
                placeholder="Select type"
              />
            </FormControl>
            <FormMessage />
          </FormItem>
        </FormField>
        <FormField v-if="isSelfEmployed" v-slot="{ componentField }" name="self_employed_type">
          <FormItem class="sm:col-span-2">
            <FormLabel>Type of self-employment</FormLabel>
            <FormControl>
              <CapsInput v-bind="componentField" placeholder="Sari-sari store, farmer, freelancer" />
            </FormControl>
            <FormMessage />
          </FormItem>
        </FormField>

        <!-- Not on NSRP Form 1: tells PESO who is underemployed, as the PSA counts it (migration 190) -->
        <FormField v-slot="{ componentField }" name="is_underemployed">
          <FormItem class="content-start">
            <FormLabel>Do you consider yourself underemployed?</FormLabel>
            <FormControl>
              <SearchSelect v-bind="componentField" class="w-full" :options="yesNoOptions" placeholder="Select" />
            </FormControl>
            <FormDescription>You have a job but want more hours, another job or better pay.</FormDescription>
            <FormMessage />
          </FormItem>
        </FormField>
        <template v-if="isUnderemployed">
          <FormField v-slot="{ componentField }" name="weekly_work_hours">
            <FormItem class="content-start">
              <FormLabel>Hours a week, in all your jobs</FormLabel>
              <FormControl>
                <SearchSelect v-bind="componentField" class="w-full" :options="weeklyHoursOptions" placeholder="Select" />
              </FormControl>
              <FormMessage />
            </FormItem>
          </FormField>
          <FormField v-for="question in underemploymentQuestions" :key="question.name" :name="question.name">
            <FormItem class="content-start">
              <FormLabel>{{ question.label }}</FormLabel>
              <div class="-mx-2 grid gap-1">
                <label v-for="opt in question.options" :key="opt" :class="checkRow">
                  <Checkbox
                    :model-value="values[question.name].includes(opt)"
                    @update:model-value="(checked) => question.toggle(opt, checked)"
                  />
                  {{ opt }}
                </label>
              </div>
              <FormMessage />
            </FormItem>
          </FormField>
        </template>
      </template>

      <template v-if="isUnemployed">
        <FormField v-slot="{ componentField }" name="unemployed_reason">
          <FormItem>
            <FormLabel>Reason</FormLabel>
            <FormControl>
              <SearchSelect
                v-bind="componentField"
                class="w-full"
                :options="unemployedReasonOptions"
                placeholder="Select reason"
              />
            </FormControl>
            <FormMessage />
          </FormItem>
        </FormField>
        <FormField v-slot="{ componentField }" name="months_looking_for_work">
          <FormItem>
            <FormLabel>Months looking for work <span class="font-normal text-muted-foreground">{{ optional }}</span></FormLabel>
            <FormControl>
              <Input v-bind="componentField" type="number" inputmode="numeric" min="0" step="1" placeholder="0" />
            </FormControl>
            <FormMessage />
          </FormItem>
        </FormField>
      </template>
    </NsrpFieldGroup>

    <NsrpFieldGroup
      title="Special categories"
      content-class="divide-y"
      :flat="flat"
    >
      <div class="space-y-4 pb-5">
        <FormField v-slot="{ value, handleChange }" name="is_4ps_beneficiary">
          <FormItem class="flex min-h-11 items-center justify-between gap-4">
            <FormLabel class="font-normal">4Ps beneficiary</FormLabel>
            <FormControl>
              <Switch :model-value="value" @update:model-value="handleChange" />
            </FormControl>
          </FormItem>
        </FormField>
        <FormField v-if="values.is_4ps_beneficiary" v-slot="{ componentField }" name="household_id_4ps">
          <FormItem class="sm:max-w-xs">
            <FormLabel>Household ID</FormLabel>
            <FormControl>
              <Input v-bind="componentField" />
            </FormControl>
            <FormMessage />
          </FormItem>
        </FormField>
      </div>

      <div class="space-y-4 py-5">
        <FormField v-slot="{ value, handleChange }" name="has_disability">
          <FormItem class="flex min-h-11 items-center justify-between gap-4">
            <FormLabel class="font-normal">Person with disability (PWD)</FormLabel>
            <FormControl>
              <Switch :model-value="value" @update:model-value="handleChange" />
            </FormControl>
          </FormItem>
        </FormField>
        <template v-if="values.has_disability">
          <FormField name="disabilities">
            <FormItem>
              <FormLabel>Type of disability</FormLabel>
              <div class="-mx-2 grid grid-cols-1 gap-1 sm:grid-cols-2">
                <label v-for="opt in disabilityOptions" :key="opt" :class="checkRow">
                  <Checkbox
                    :model-value="values.disabilities.includes(opt)"
                    @update:model-value="(checked) => toggleDisability(opt, checked)"
                  />
                  {{ opt }}
                </label>
              </div>
              <FormMessage />
            </FormItem>
          </FormField>
          <FormField v-slot="{ componentField }" name="disability_others">
            <FormItem>
              <FormLabel>Others <span class="font-normal text-muted-foreground">{{ optional }}</span></FormLabel>
              <FormControl>
                <CapsInput v-bind="componentField" placeholder="Describe if not listed above" />
              </FormControl>
              <FormMessage />
            </FormItem>
          </FormField>
        </template>
      </div>

      <div class="space-y-4 py-5">
        <FormField v-slot="{ value, handleChange }" name="is_ofw">
          <FormItem class="flex min-h-11 items-center justify-between gap-4">
            <FormLabel class="font-normal">Currently an OFW</FormLabel>
            <FormControl>
              <Switch :model-value="value" @update:model-value="handleChange" />
            </FormControl>
          </FormItem>
        </FormField>
        <FormField v-if="values.is_ofw" v-slot="{ componentField }" name="ofw_country">
          <FormItem class="sm:max-w-xs">
            <FormLabel>Country</FormLabel>
            <FormControl>
              <CapsInput v-bind="componentField" />
            </FormControl>
            <FormMessage />
          </FormItem>
        </FormField>
      </div>

      <div class="space-y-4 pt-5">
        <FormField v-slot="{ value, handleChange }" name="is_former_ofw">
          <FormItem class="flex min-h-11 items-center justify-between gap-4">
            <FormLabel class="font-normal">Former OFW</FormLabel>
            <FormControl>
              <Switch :model-value="value" @update:model-value="handleChange" />
            </FormControl>
          </FormItem>
        </FormField>
        <div v-if="values.is_former_ofw" class="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FormField v-slot="{ componentField }" name="former_ofw_country">
            <FormItem>
              <FormLabel>Country</FormLabel>
              <FormControl>
                <CapsInput v-bind="componentField" />
              </FormControl>
              <FormMessage />
            </FormItem>
          </FormField>
          <FormField v-slot="{ componentField }" name="former_ofw_return_date">
            <FormItem>
              <FormLabel>Date returned</FormLabel>
              <FormControl>
                <Input v-bind="componentField" type="date" :max="maxDate" class="block" />
              </FormControl>
              <FormMessage />
            </FormItem>
          </FormField>
        </div>
      </div>
    </NsrpFieldGroup>
  </div>
</template>
