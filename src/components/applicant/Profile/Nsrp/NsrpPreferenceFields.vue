<script setup lang="ts">
import ReferenceMultiPicker from '@/components/ReferenceMultiPicker.vue'
import { Checkbox } from '@/components/ui/checkbox'
import { FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form'
import { useNsrpFormContext } from '@/composables/applicant/useNsrpForm'
import { useJobPreferenceLists } from '@/composables/common/useJobPreferenceLists'
import { NSRP_LIMITS } from '@/helpers/common/nsrpLimits'
import NsrpFieldGroup from '@/components/applicant/Profile/Nsrp/NsrpFieldGroup.vue'

defineProps<{
  /** Profile editor: smaller headings and no lines between the groups (the wizard has both). */
  flat?: boolean
}>()

const {
  values,
  toggleJobType,
  jobTypeOptions,
} = useNsrpFormContext()

const {
  occupationOptions,
  placeOptions,
  countryOptions,
  isLoadingOccupations,
  isLoadingPlaces,
  isLoadingCountries,
} = useJobPreferenceLists()

const optional = '(optional, max 3)'
const checkRow =
  'flex min-h-11 cursor-pointer items-center gap-3 rounded-md px-2 text-sm transition-colors hover:bg-muted/60 sm:min-h-9'
</script>

<template>
  <div :class="flat ? 'space-y-8' : 'max-sm:*:border-t max-sm:*:pt-8 max-sm:*:pb-10 sm:divide-y sm:*:py-8 sm:*:first:pt-0 sm:*:last:pb-0'">
    <NsrpFieldGroup
      title="Job preference"
      content-class="space-y-4"
      :flat="flat"
    >
      <FormField v-slot="{ componentField }" name="preferred_occupations">
        <FormItem>
          <FormLabel>Preferred occupations <span class="font-normal text-muted-foreground">(max 3)</span></FormLabel>
          <FormControl>
            <ReferenceMultiPicker
              v-bind="componentField"
              :options="occupationOptions"
              :max="NSRP_LIMITS.occupations"
              :loading="isLoadingOccupations"
              placeholder="Select occupation"
              search-placeholder="Search occupation (e.g. cashier)..."
              specify-placeholder="Specify occupation"
            />
          </FormControl>
          <FormMessage />
        </FormItem>
      </FormField>
      <FormField name="job_type_preference">
        <FormItem>
          <FormLabel>Job type</FormLabel>
          <div class="-mx-2 grid grid-cols-1 gap-1 sm:grid-cols-2">
            <label v-for="opt in jobTypeOptions" :key="opt" :class="checkRow">
              <Checkbox
                :model-value="values.job_type_preference.includes(opt)"
                @update:model-value="(checked) => toggleJobType(opt, checked)"
              />
              {{ opt }}
            </label>
          </div>
          <FormMessage />
        </FormItem>
      </FormField>
    </NsrpFieldGroup>

    <NsrpFieldGroup
      title="Preferred work locations"
      description="Leave blank if you're open to anywhere."
      content-class="space-y-4"
      :flat="flat"
    >
      <FormField v-slot="{ componentField }" name="preferred_local_locations">
        <FormItem>
          <FormLabel>Local <span class="font-normal text-muted-foreground">{{ optional }}</span></FormLabel>
          <FormControl>
            <ReferenceMultiPicker
              v-bind="componentField"
              :options="placeOptions"
              :max="NSRP_LIMITS.localLocations"
              :loading="isLoadingPlaces"
              placeholder="Select city / municipality"
              search-placeholder="Search city or municipality..."
              specify-placeholder="Specify city / municipality"
            />
          </FormControl>
          <FormMessage />
        </FormItem>
      </FormField>
      <FormField v-slot="{ componentField }" name="preferred_overseas_locations">
        <FormItem>
          <FormLabel>Overseas <span class="font-normal text-muted-foreground">{{ optional }}</span></FormLabel>
          <FormControl>
            <ReferenceMultiPicker
              v-bind="componentField"
              :options="countryOptions"
              :max="NSRP_LIMITS.overseasLocations"
              :loading="isLoadingCountries"
              placeholder="Select country"
              search-placeholder="Search country..."
              specify-placeholder="Specify country"
            />
          </FormControl>
          <FormMessage />
        </FormItem>
      </FormField>
    </NsrpFieldGroup>
  </div>
</template>
