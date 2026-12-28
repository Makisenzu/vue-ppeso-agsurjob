<script setup lang="ts">
import { Trash2 } from '@lucide/vue'
import CapsInput from '@/components/CapsInput.vue'
import { Input } from '@/components/ui/input'
import { InputGroup, InputGroupAddon, InputGroupInput, InputGroupText } from '@/components/ui/input-group'
import { TRAINING_HOURS_MAX } from '@/helpers/common/trainingDurationHelper'
import SkillTextPicker from '@/components/SkillTextPicker.vue'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form'
import { useNsrpFormContext } from '@/composables/applicant/useNsrpForm'
import NsrpFieldGroup from '@/components/applicant/Profile/Nsrp/NsrpFieldGroup.vue'
import NsrpSupportingDocField from '@/components/applicant/Profile/Nsrp/NsrpSupportingDocField.vue'
import SearchSelect from '@/components/SearchSelect.vue'
import ReferencePicker from '@/components/ReferencePicker.vue'
import YearPickerField from '@/components/YearPickerField.vue'

defineProps<{
  /** Profile editor: smaller headings and no lines between the groups (the wizard has both). */
  flat?: boolean
}>()

const {
  values,
  listError,
  maxDate,
  educationFields,
  addEducation,
  removeEducation,
  trainingFields,
  isTrainingsFull,
  addTraining,
  removeTraining,
  eligibilityFields,
  isEligibilitiesFull,
  addEligibility,
  removeEligibility,
  educationLevelOptions,
  getCourseOptions,
  clearCourse,
  trainingOptions,
  eligibilityTitleOptions,
  isLoadingReferenceLists,
} = useNsrpFormContext()

const optional = '(optional)'
</script>

<template>
  <div :class="flat ? 'space-y-8' : 'max-sm:*:border-t max-sm:*:pt-8 max-sm:*:pb-10 sm:divide-y sm:*:py-8 sm:*:first:pt-0 sm:*:last:pb-0'">
    <NsrpFieldGroup
      title="Educational background"
      description="Add every level you attended, starting with the highest."
      content-class="space-y-4"
      :flat="flat"
    >
      <p v-if="listError('educational_background')" data-list-error class="text-sm text-destructive">
        {{ listError('educational_background') }}
      </p>
      <div v-for="(entry, index) in educationFields" :key="entry.key" class="space-y-4 rounded-lg border p-4">
        <div class="flex items-center justify-between">
          <h3 class="text-sm font-semibold text-foreground">School {{ index + 1 }}</h3>
          <Button
            v-if="educationFields.length > 1"
            type="button"
            variant="ghost"
            size="icon"
            class="-mr-2 size-9 text-muted-foreground hover:text-destructive"
            :aria-label="`Remove school ${index + 1}`"
            @click="removeEducation(index)"
          >
            <Trash2 class="size-4 shrink-0" />
          </Button>
        </div>
        <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FormField v-slot="{ componentField }" :name="`educational_background[${index}].level`">
            <FormItem>
              <FormLabel>Level</FormLabel>
              <FormControl>
                <SearchSelect
                  v-bind="componentField"
                  class="w-full"
                  :options="educationLevelOptions"
                  placeholder="Select level"
                  @update:model-value="clearCourse(index)"
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          </FormField>
          <FormField v-slot="{ componentField }" :name="`educational_background[${index}].school`">
            <FormItem>
              <FormLabel>School</FormLabel>
              <FormControl>
                <CapsInput v-bind="componentField" placeholder="Agusan del Sur State College" />
              </FormControl>
              <FormMessage />
            </FormItem>
          </FormField>
          <FormField v-slot="{ componentField }" :name="`educational_background[${index}].course`">
            <FormItem>
              <FormLabel>Course / Strand <span class="font-normal text-muted-foreground">{{ optional }}</span></FormLabel>
              <FormControl>
                <!-- Each level has its own list; Elementary and High School have none -->
                <ReferencePicker
                  v-if="!values.educational_background[index]?.level || getCourseOptions(values.educational_background[index].level)"
                  :key="`course-${entry.key}-${values.educational_background[index]?.level}`"
                  caps
                  v-bind="componentField"
                  :options="getCourseOptions(values.educational_background[index]?.level) ?? []"
                  :loading="isLoadingReferenceLists"
                  :disabled="!values.educational_background[index]?.level"
                  :placeholder="values.educational_background[index]?.level ? 'Select course / strand' : 'Select a level first'"
                  search-placeholder="Search name or abbreviation (e.g. BSIT)..."
                  specify-placeholder="Specify course / strand"
                />
                <CapsInput v-else v-bind="componentField" placeholder="Not applicable for this level" />
              </FormControl>
              <FormMessage />
            </FormItem>
          </FormField>
          <div class="grid grid-cols-2 gap-3">
            <FormField v-slot="{ componentField }" :name="`educational_background[${index}].year_graduated`">
              <FormItem>
                <FormLabel>Year graduated</FormLabel>
                <FormControl>
                  <YearPickerField v-bind="componentField" />
                </FormControl>
                <FormMessage />
              </FormItem>
            </FormField>
            <FormField v-slot="{ componentField }" :name="`educational_background[${index}].undergraduate_level_reached`">
              <FormItem>
                <FormLabel>Level reached</FormLabel>
                <FormControl>
                  <CapsInput v-bind="componentField" placeholder="3rd year" />
                </FormControl>
                <FormMessage />
              </FormItem>
            </FormField>
          </div>
          <FormField v-slot="{ componentField }" :name="`educational_background[${index}].awards`">
            <FormItem class="sm:col-span-2">
              <FormLabel>Awards <span class="font-normal text-muted-foreground">{{ optional }}</span></FormLabel>
              <FormControl>
                <CapsInput v-bind="componentField" placeholder="With Honors" />
              </FormControl>
              <FormMessage />
            </FormItem>
          </FormField>
        </div>
        <p class="text-xs text-muted-foreground">Leave "Year graduated" blank if you didn't finish; fill in "Level reached" instead.</p>
      </div>
      <Button type="button" variant="outline" class="h-11 w-full sm:h-9 sm:w-auto" @click="addEducation">Add school</Button>

      <FormField v-slot="{ value, handleChange }" name="currently_in_school">
        <FormItem class="flex min-h-11 items-center gap-3">
          <FormControl>
            <Checkbox :model-value="value" @update:model-value="handleChange" />
          </FormControl>
          <FormLabel class="font-normal">I am currently in school</FormLabel>
        </FormItem>
      </FormField>
    </NsrpFieldGroup>

    <!-- Optional lists, laid out like the PESO applicant entry form: header + Add, empty state, entries -->
    <NsrpFieldGroup
      title="Technical / vocational training"
      description="Up to 3. Upload the certificate of each one."
      content-class="space-y-3"
      :flat="flat"
    >
      <template #action>
        <Button type="button" variant="outline" size="sm" class="max-sm:h-10" :disabled="isTrainingsFull" @click="addTraining">Add training</Button>
      </template>
      <p v-if="listError('vocational_trainings')" data-list-error class="text-sm text-destructive">{{ listError('vocational_trainings') }}</p>
      <p
        v-if="trainingFields.length === 0"
        class="rounded-lg border border-dashed py-6 text-center text-sm text-muted-foreground"
      >
        No trainings added.
      </p>
      <div v-for="(entry, index) in trainingFields" :key="entry.key" class="space-y-4 rounded-lg border p-4">
        <div class="flex items-center justify-between">
          <h3 class="text-sm font-semibold text-foreground">Training {{ index + 1 }}</h3>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            class="-mr-2 size-9 text-muted-foreground hover:text-destructive"
            :aria-label="`Remove training ${index + 1}`"
            @click="removeTraining(index)"
          >
            <Trash2 class="size-4 shrink-0" />
          </Button>
        </div>
        <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FormField v-slot="{ componentField }" :name="`vocational_trainings[${index}].course_training_title`">
            <FormItem>
              <FormLabel>Course / training title</FormLabel>
              <FormControl>
                <ReferencePicker
                  caps
                  v-bind="componentField"
                  :options="trainingOptions"
                  :loading="isLoadingReferenceLists"
                  placeholder="Select TESDA qualification"
                  search-placeholder="Search qualification (e.g. NC II)..."
                  specify-placeholder="Specify course / training title"
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          </FormField>
          <FormField v-slot="{ componentField }" :name="`vocational_trainings[${index}].training_institution`">
            <FormItem>
              <FormLabel>Training institution</FormLabel>
              <FormControl>
                <CapsInput v-bind="componentField" placeholder="Agusan del Sur School of Arts and Trades" />
              </FormControl>
              <FormMessage />
            </FormItem>
          </FormField>
          <FormField v-slot="{ componentField }" :name="`vocational_trainings[${index}].duration`">
            <FormItem>
              <FormLabel>Duration in hours <span class="font-normal text-muted-foreground">{{ optional }}</span></FormLabel>
              <InputGroup>
                <FormControl>
                  <InputGroupInput
                    v-bind="componentField"
                    type="text"
                    inputmode="numeric"
                    pattern="[0-9]*"
                    maxlength="4"
                    placeholder="268"
                    :aria-description="`Whole hours, up to ${TRAINING_HOURS_MAX}`"
                  />
                </FormControl>
                <InputGroupAddon align="inline-end">
                  <InputGroupText>hours</InputGroupText>
                </InputGroupAddon>
              </InputGroup>
              <FormMessage />
            </FormItem>
          </FormField>
          <FormField v-slot="{ componentField }" :name="`vocational_trainings[${index}].skills_acquired`">
            <FormItem>
              <FormLabel>Skills acquired <span class="font-normal text-muted-foreground">{{ optional }}</span></FormLabel>
              <FormControl>
                <SkillTextPicker v-bind="componentField" />
              </FormControl>
              <FormMessage />
            </FormItem>
          </FormField>
          <FormField v-slot="{ componentField }" :name="`vocational_trainings[${index}].certificates_received`">
            <FormItem>
              <FormLabel>Certificates received <span class="font-normal text-muted-foreground">{{ optional }}</span></FormLabel>
              <FormControl>
                <CapsInput v-bind="componentField" placeholder="National Certificate II (NC II)" />
              </FormControl>
              <FormMessage />
            </FormItem>
          </FormField>
          <div class="sm:col-span-2">
            <NsrpSupportingDocField list="vocational_trainings" :index="index" label="Training certificate" />
          </div>
        </div>
      </div>
    </NsrpFieldGroup>

    <NsrpFieldGroup
      title="Eligibility / professional license"
      description="Civil service or PRC, up to 2. Upload the certificate or license of each one."
      content-class="space-y-3"
      :flat="flat"
    >
      <template #action>
        <Button type="button" variant="outline" size="sm" class="max-sm:h-10" :disabled="isEligibilitiesFull" @click="addEligibility">Add eligibility</Button>
      </template>
      <p v-if="listError('eligibilities')" data-list-error class="text-sm text-destructive">{{ listError('eligibilities') }}</p>
      <p
        v-if="eligibilityFields.length === 0"
        class="rounded-lg border border-dashed py-6 text-center text-sm text-muted-foreground"
      >
        No eligibilities added.
      </p>
      <div v-for="(entry, index) in eligibilityFields" :key="entry.key" class="space-y-4 rounded-lg border p-4">
        <div class="flex items-center justify-between">
          <h3 class="text-sm font-semibold text-foreground">Eligibility {{ index + 1 }}</h3>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            class="-mr-2 size-9 text-muted-foreground hover:text-destructive"
            :aria-label="`Remove eligibility ${index + 1}`"
            @click="removeEligibility(index)"
          >
            <Trash2 class="size-4 shrink-0" />
          </Button>
        </div>
        <div class="grid grid-cols-2 gap-x-3 gap-y-4 sm:gap-x-4">
          <FormField v-slot="{ componentField }" :name="`eligibilities[${index}].eligibility_title`">
            <FormItem class="col-span-2 sm:col-span-1">
              <FormLabel>Title / exam name</FormLabel>
              <FormControl>
                <ReferencePicker
                  caps
                  v-bind="componentField"
                  :options="eligibilityTitleOptions"
                  :loading="isLoadingReferenceLists"
                  placeholder="Select eligibility / license"
                  search-placeholder="Search name or abbreviation (e.g. CSE-PRO, LPT)..."
                  specify-placeholder="Specify eligibility / license"
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          </FormField>
          <FormField v-slot="{ componentField }" :name="`eligibilities[${index}].date_of_examination`">
            <FormItem class="col-span-2 sm:col-span-1">
              <FormLabel>Exam date <span class="font-normal text-muted-foreground">{{ optional }}</span></FormLabel>
              <FormControl>
                <Input v-bind="componentField" type="date" :max="maxDate" class="block" />
              </FormControl>
              <FormMessage />
            </FormItem>
          </FormField>
          <div class="col-span-2">
            <NsrpSupportingDocField list="eligibilities" :index="index" label="License / certificate of eligibility" />
          </div>
        </div>
      </div>
    </NsrpFieldGroup>
  </div>
</template>
