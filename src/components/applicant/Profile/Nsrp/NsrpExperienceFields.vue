<script setup lang="ts">
import { Trash2 } from '@lucide/vue'
import CapsInput from '@/components/CapsInput.vue'
import { Input } from '@/components/ui/input'
import ReferenceAddPicker from '@/components/ReferenceAddPicker.vue'
import SkillTextPicker from '@/components/SkillTextPicker.vue'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { useJobPreferenceLists } from '@/composables/common/useJobPreferenceLists'
import { useNsrpFormContext } from '@/composables/applicant/useNsrpForm'
import NsrpFieldGroup from '@/components/applicant/Profile/Nsrp/NsrpFieldGroup.vue'
import SearchSelect from '@/components/SearchSelect.vue'

defineProps<{
  /** Profile editor: smaller headings and no lines between the groups (the wizard has both). */
  flat?: boolean
}>()

const {
  values,
  listError,
  workFields,
  isWorkFull,
  addWork,
  removeWork,
  languageFields,
  addLanguage,
  removeLanguage,
  toggleSkill,
  appointmentStatusOptions,
  skillOptions,
  languageAbilities,
} = useNsrpFormContext()

const { languageOptions, isLoadingLanguages } = useJobPreferenceLists()

const optional = '(optional)'
const checkRow =
  'flex min-h-11 cursor-pointer items-center gap-3 rounded-md px-2 text-sm transition-colors hover:bg-muted/60 sm:min-h-9'
</script>

<template>
  <div :class="flat ? 'space-y-8' : 'max-sm:*:border-t max-sm:*:pt-8 max-sm:*:pb-10 sm:divide-y sm:*:py-8 sm:*:first:pt-0 sm:*:last:pb-0'">
    <NsrpFieldGroup
      title="Work experience"
      description="Your 3 most recent jobs, latest first."
      content-class="space-y-3"
      :flat="flat"
    >
      <template #action>
        <Button type="button" variant="outline" size="sm" class="max-sm:h-10" :disabled="isWorkFull" @click="addWork">Add job</Button>
      </template>
      <p v-if="listError('work_experiences')" data-list-error class="text-sm text-destructive">{{ listError('work_experiences') }}</p>
      <p
        v-if="workFields.length === 0"
        class="rounded-lg border border-dashed py-6 text-center text-sm text-muted-foreground"
      >
        No work experience added.
      </p>
      <div v-for="(entry, index) in workFields" :key="entry.key" class="space-y-4 rounded-lg border p-4">
        <div class="flex items-center justify-between">
          <h3 class="text-sm font-semibold text-foreground">Job {{ index + 1 }}</h3>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            class="-mr-2 size-9 text-muted-foreground hover:text-destructive"
            :aria-label="`Remove job ${index + 1}`"
            @click="removeWork(index)"
          >
            <Trash2 class="size-4 shrink-0" />
          </Button>
        </div>
        <div class="grid grid-cols-2 gap-x-3 gap-y-4 sm:gap-x-4">
          <FormField v-slot="{ componentField }" :name="`work_experiences[${index}].company_name`">
            <FormItem class="col-span-2 sm:col-span-1">
              <FormLabel>Company</FormLabel>
              <FormControl>
                <CapsInput v-bind="componentField" placeholder="San Francisco Agro-Industrial Corp." />
              </FormControl>
              <FormMessage />
            </FormItem>
          </FormField>
          <FormField v-slot="{ componentField }" :name="`work_experiences[${index}].position`">
            <FormItem class="col-span-2 sm:col-span-1">
              <FormLabel>Position</FormLabel>
              <FormControl>
                <CapsInput v-bind="componentField" placeholder="Administrative Aide" />
              </FormControl>
              <FormMessage />
            </FormItem>
          </FormField>
          <FormField v-slot="{ componentField }" :name="`work_experiences[${index}].address`">
            <FormItem class="col-span-2 sm:col-span-1">
              <FormLabel>Company address <span class="font-normal text-muted-foreground">{{ optional }}</span></FormLabel>
              <FormControl>
                <CapsInput v-bind="componentField" placeholder="Prosperidad, Agusan del Sur" />
              </FormControl>
              <FormMessage />
            </FormItem>
          </FormField>
          <FormField v-slot="{ componentField }" :name="`work_experiences[${index}].number_of_months`">
            <FormItem class="col-span-2 sm:col-span-1">
              <FormLabel>Number of months <span class="font-normal text-muted-foreground">{{ optional }}</span></FormLabel>
              <FormControl>
                <Input v-bind="componentField" inputmode="numeric" placeholder="24" />
              </FormControl>
              <FormMessage />
            </FormItem>
          </FormField>
          <FormField v-slot="{ componentField }" :name="`work_experiences[${index}].status_of_appointment`">
            <FormItem class="col-span-2 sm:col-span-1">
              <FormLabel>Status <span class="font-normal text-muted-foreground">{{ optional }}</span></FormLabel>
              <FormControl>
                <SearchSelect
                  v-bind="componentField"
                  class="w-full"
                  :options="appointmentStatusOptions"
                  placeholder="Select status"
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          </FormField>
          <FormField v-slot="{ componentField }" :name="`work_experiences[${index}].skills_acquired`">
            <FormItem class="col-span-2">
              <FormLabel>Skills acquired <span class="font-normal text-muted-foreground">{{ optional }}</span></FormLabel>
              <FormControl>
                <SkillTextPicker v-bind="componentField" />
              </FormControl>
              <FormMessage />
            </FormItem>
          </FormField>
        </div>
      </div>
    </NsrpFieldGroup>

    <!-- Laid out like the PESO applicant entry form: pick a language, then tick abilities in the table -->
    <NsrpFieldGroup
      title="Language / dialect proficiency"
      content-class="space-y-3"
      :flat="flat"
    >
      <ReferenceAddPicker
        class="sm:max-w-xs"
        :options="languageOptions"
        :taken="languageFields.map((entry) => entry.value.language)"
        :loading="isLoadingLanguages"
        placeholder="Add language / dialect"
        search-placeholder="Search language..."
        specify-placeholder="Specify language / dialect"
        @add="addLanguage"
      />
      <p v-if="listError('language_proficiencies')" data-list-error class="text-sm text-destructive">
        {{ listError('language_proficiencies') }}
      </p>
      <div class="overflow-x-auto rounded-lg border">
        <!-- Phones: each language is a block (name and remove, then its labelled abilities), so nothing scrolls sideways -->
        <Table class="max-sm:block">
          <TableHeader class="bg-muted/40 max-sm:hidden">
            <TableRow>
              <TableHead class="min-w-36 text-left text-xs font-semibold">Language / dialect</TableHead>
              <TableHead v-for="ability in languageAbilities" :key="ability" class="w-20 text-center text-xs font-semibold capitalize">
                {{ ability }}
              </TableHead>
              <TableHead class="w-12"><span class="sr-only">Remove</span></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody class="max-sm:block">
            <TableRow v-for="(entry, index) in languageFields" :key="entry.key" class="max-sm:grid max-sm:grid-cols-4 max-sm:items-center max-sm:py-1">
              <TableCell class="text-left font-medium text-foreground max-sm:order-1 max-sm:col-span-3 max-sm:whitespace-normal max-sm:px-3">{{ entry.value.language }}</TableCell>
              <TableCell v-for="ability in languageAbilities" :key="ability" class="p-0 max-sm:order-3">
                <FormField v-slot="{ value, handleChange }" :name="`language_proficiencies[${index}].${ability}`">
                  <label class="mx-auto flex cursor-pointer items-center justify-center max-sm:min-h-14 max-sm:w-full max-sm:flex-col max-sm:gap-1.5 sm:size-9">
                    <Checkbox
                      :model-value="value"
                      :aria-label="`${entry.value.language}: ${ability}`"
                      @update:model-value="handleChange"
                    />
                    <span class="text-xs capitalize text-muted-foreground sm:hidden">{{ ability }}</span>
                  </label>
                </FormField>
              </TableCell>
              <TableCell class="p-0 text-center max-sm:order-2 max-sm:pr-1 max-sm:text-right">
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  class="size-9 text-muted-foreground hover:text-destructive max-sm:size-11"
                  :aria-label="`Remove ${entry.value.language}`"
                  @click="removeLanguage(index)"
                >
                  <Trash2 class="size-4 shrink-0" />
                </Button>
              </TableCell>
            </TableRow>
            <TableRow v-if="languageFields.length === 0" class="max-sm:block">
              <TableCell :colspan="languageAbilities.length + 2" class="py-6 max-sm:block text-center text-sm text-muted-foreground">
                No languages added.
              </TableCell>
            </TableRow>
          </TableBody>
        </Table>
      </div>
    </NsrpFieldGroup>

    <NsrpFieldGroup
      title="Skills"
      description="Select at least one."
      content-class="space-y-4"
      :flat="flat"
    >
      <FormField name="other_skills">
        <FormItem>
          <FormLabel class="sr-only">Skills</FormLabel>
          <div class="-mx-2 grid grid-cols-1 gap-1 sm:grid-cols-3">
            <label v-for="opt in skillOptions" :key="opt" :class="checkRow">
              <Checkbox
                :model-value="values.other_skills.includes(opt)"
                @update:model-value="(checked) => toggleSkill(opt, checked)"
              />
              {{ opt }}
            </label>
          </div>
          <FormMessage />
        </FormItem>
      </FormField>
      <FormField v-slot="{ componentField }" name="other_skills_specified">
        <FormItem>
          <FormLabel>Other skills <span class="font-normal text-muted-foreground">{{ optional }}</span></FormLabel>
          <FormControl>
            <SkillTextPicker v-bind="componentField" />
          </FormControl>
          <FormMessage />
        </FormItem>
      </FormField>
    </NsrpFieldGroup>
  </div>
</template>
