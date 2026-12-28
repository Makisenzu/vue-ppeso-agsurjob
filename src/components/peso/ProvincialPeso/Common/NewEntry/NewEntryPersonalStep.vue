<script setup lang="ts">
// ApplicantNewEntry.vue — step 1: personal information and residential address
import NsrpFieldGroup from '@/components/applicant/Profile/Nsrp/NsrpFieldGroup.vue'
import NewEntryField from '@/components/peso/ProvincialPeso/Common/NewEntry/NewEntryField.vue'
import ReferencePicker from '@/components/ReferencePicker.vue'
import SearchSelect from '@/components/SearchSelect.vue'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import CapsInput from '@/components/CapsInput.vue'
import { Input } from '@/components/ui/input'
import { X } from '@lucide/vue'
import { NEW_ENTRY_CIVIL_STATUS_OPTIONS, NEW_ENTRY_SEX_OPTIONS } from '@/helpers/peso/provincialPeso/newEntryOptions'
import { useApplicantNewEntryPageContext } from '@/composables/peso/provincialPeso/applicantNewEntryPageContext'

const {
  currentStep,
  fieldErrors,
  provinceOptions,
  cityOptions,
  barangayOptions,
  psgcCities,
  psgcBarangays,
  selectedRegion,
  selectedProvince,
  selectedCity,
  selectedBarangay,
  onProvinceChange,
  onCityChange,
  onBarangayChange,
  firstName,
  middleName,
  surname,
  suffix,
  dateOfBirthFormatted,
  onDobInput,
  age,
  sex,
  civilStatus,
  religion,
  religionOptions,
  isLoadingReferenceLists,
  formResetCount,
  heightFt,
  tin,
  primaryContactNumber,
  additionalContactNumbers,
  newAdditionalContact,
  email,
  street,
  village,
  addContactNumber,
  removeContactNumber,
  duplicateNotice,
  isCheckingDuplicate,
  reviewDuplicate,
} = useApplicantNewEntryPageContext()
</script>

<template>
  <div v-show="currentStep === 1" class="*:border-t *:pt-8 *:pb-10">
    <NsrpFieldGroup title="Full name" content-class="grid gap-x-3 gap-y-6 @2xl:gap-x-4 @2xl:gap-y-4 grid-cols-2">
      <NewEntryField v-slot="{ id, invalid }" label="Surname" required :error="fieldErrors.surname" class="@max-md:col-span-2">
        <CapsInput :id="id" kind="name" v-model="surname" placeholder="Dela Cruz" autocomplete="family-name" :aria-invalid="invalid" />
      </NewEntryField>
      <NewEntryField v-slot="{ id, invalid }" label="First name" required :error="fieldErrors.firstName" class="@max-md:col-span-2">
        <CapsInput :id="id" kind="name" v-model="firstName" placeholder="Juan" autocomplete="given-name" :aria-invalid="invalid" />
      </NewEntryField>
      <NewEntryField v-slot="{ id }" label="Middle name">
        <CapsInput :id="id" kind="name" v-model="middleName" placeholder="Santos" autocomplete="additional-name" />
      </NewEntryField>
      <NewEntryField v-slot="{ id }" label="Suffix">
        <CapsInput :id="id" v-model="suffix" placeholder="Jr., III" />
      </NewEntryField>
      <!-- Staff only: never set on the public registration link -->
      <div
        v-if="duplicateNotice"
        role="status"
        class="col-span-2 flex animate-in flex-col gap-3 rounded-lg border border-yellow-500 py-3 pr-3 pl-4 duration-200 fade-in motion-reduce:animate-none @xl:flex-row @xl:items-center @xl:justify-between"
      >
        <div class="min-w-0 space-y-0.5 text-sm">
          <p class="flex items-center gap-2 font-medium">
            <span class="size-2 shrink-0 rounded-full bg-yellow-500" aria-hidden="true" />
            {{ duplicateNotice.title }}
          </p>
          <p v-if="duplicateNotice.name" class="pl-4 text-muted-foreground">
            {{ duplicateNotice.name }} · {{ duplicateNotice.birthdate }}
          </p>
        </div>
        <div class="flex shrink-0 gap-2 max-sm:*:flex-1">
          <!-- A new tab, so what is typed here stays -->
          <Button v-if="duplicateNotice.recordLink" type="button" variant="ghost" size="sm" class="max-sm:h-10" as-child>
            <RouterLink :to="duplicateNotice.recordLink" target="_blank">View</RouterLink>
          </Button>
          <Button type="button" variant="outline" size="sm" class="max-sm:h-10" :disabled="isCheckingDuplicate" @click="reviewDuplicate">
            Use this record
          </Button>
        </div>
      </div>
    </NsrpFieldGroup>

    <NsrpFieldGroup title="Personal details" content-class="grid gap-x-3 gap-y-6 @2xl:gap-x-4 @2xl:gap-y-4 grid-cols-2 @3xl:grid-cols-3">
      <NewEntryField v-slot="{ id, invalid }" label="Date of birth" required :error="fieldErrors.dateOfBirth">
        <Input
          :id="id"
          :model-value="dateOfBirthFormatted"
          type="text"
          inputmode="numeric"
          maxlength="10"
          placeholder="MM/DD/YYYY"
          :aria-invalid="invalid"
          @input="onDobInput"
        />
      </NewEntryField>
      <NewEntryField v-slot="{ id }" label="Age">
        <Input :id="id" :model-value="age" disabled />
      </NewEntryField>
      <NewEntryField v-slot="{ id }" label="Sex">
        <SearchSelect :id="id" v-model="sex" :options="NEW_ENTRY_SEX_OPTIONS" class="w-full" />
      </NewEntryField>
      <NewEntryField v-slot="{ id }" label="Civil status">
        <SearchSelect :id="id" v-model="civilStatus" :options="NEW_ENTRY_CIVIL_STATUS_OPTIONS" class="w-full" />
      </NewEntryField>
      <NewEntryField v-slot="{ id }" label="Religion">
        <ReferencePicker
          :id="id"
          caps
          :key="`religion-${formResetCount}`"
          v-model="religion"
          :options="religionOptions"
          :loading="isLoadingReferenceLists"
          placeholder="Select religion"
          search-placeholder="Search religion..."
          specify-placeholder="Specify religion"
        />
      </NewEntryField>
      <NewEntryField v-slot="{ id }" label="Height (ft)">
        <Input :id="id" v-model.number="heightFt" type="number" inputmode="decimal" step="0.1" placeholder="5.5" />
      </NewEntryField>
      <NewEntryField v-slot="{ id }" label="TIN" class="@max-md:col-span-2">
        <Input :id="id" v-model="tin" inputmode="numeric" placeholder="123-456-789-000" />
      </NewEntryField>
    </NsrpFieldGroup>

    <NsrpFieldGroup title="Permanent address" content-class="grid gap-x-3 gap-y-6 @2xl:gap-x-4 @2xl:gap-y-4 @md:grid-cols-2">
      <NewEntryField v-slot="{ id }" label="Province" required>
        <SearchSelect
          :id="id"
          :model-value="selectedProvince?.code ?? null"
          :options="provinceOptions"
          :disabled="!selectedRegion"
          :placeholder="provinceOptions.length === 0 ? 'Loading...' : 'Select province'"
          search-placeholder="Search province..."
          class="w-full"
          @update:model-value="onProvinceChange(String($event))"
        />
      </NewEntryField>
      <NewEntryField v-slot="{ id, invalid }" label="Municipality / City" required :error="fieldErrors.city">
        <SearchSelect
          :id="id"
          :model-value="selectedCity?.code ?? null"
          :options="cityOptions"
          :disabled="!selectedProvince"
          :placeholder="!selectedProvince ? 'Select province first' : psgcCities.length === 0 ? 'Loading...' : 'Select municipality / city'"
          search-placeholder="Search municipality / city..."
          class="w-full"
          :aria-invalid="invalid"
          @update:model-value="onCityChange(String($event))"
        />
      </NewEntryField>
      <NewEntryField v-slot="{ id, invalid }" label="Barangay" required :error="fieldErrors.barangay">
        <SearchSelect
          :id="id"
          :model-value="selectedBarangay?.code ?? null"
          :options="barangayOptions"
          :disabled="!selectedCity"
          :placeholder="!selectedCity ? 'Select municipality first' : psgcBarangays.length === 0 ? 'Loading...' : 'Select barangay'"
          search-placeholder="Search barangay..."
          class="w-full"
          :aria-invalid="invalid"
          @update:model-value="onBarangayChange(String($event))"
        />
      </NewEntryField>
      <NewEntryField v-slot="{ id }" label="House no. / Street">
        <CapsInput :id="id" v-model="street" placeholder="Purok 4, Maharlika Hwy" />
      </NewEntryField>
      <NewEntryField v-slot="{ id }" label="Village / Sitio">
        <CapsInput :id="id" v-model="village" />
      </NewEntryField>
      <NewEntryField v-slot="{ id }" label="Region">
        <Input :id="id" :model-value="selectedRegion?.name || 'Region XIII (Caraga)'" disabled />
      </NewEntryField>
    </NsrpFieldGroup>

    <NsrpFieldGroup title="Contact" content-class="grid gap-x-3 gap-y-6 @2xl:gap-x-4 @2xl:gap-y-4 @md:grid-cols-2">
      <NewEntryField v-slot="{ id, invalid }" label="Mobile number" required :error="fieldErrors.primaryContactNumber">
        <Input
          :id="id"
          v-model="primaryContactNumber"
          type="tel"
          inputmode="tel"
          placeholder="09123456789"
          autocomplete="tel"
          :aria-invalid="invalid"
        />
      </NewEntryField>
      <NewEntryField v-slot="{ id }" label="Email">
        <Input :id="id" v-model="email" type="email" placeholder="juan@gmail.com" />
      </NewEntryField>
      <NewEntryField v-slot="{ id }" label="Other contact numbers">
        <div class="flex gap-2">
          <Input :id="id" v-model="newAdditionalContact" type="tel" @keyup.enter="addContactNumber" />
          <Button type="button" variant="outline" class="max-sm:h-11" @click="addContactNumber">Add</Button>
        </div>
        <div v-if="additionalContactNumbers.length > 0" class="flex flex-wrap gap-1.5">
          <Badge v-for="(cn, idx) in additionalContactNumbers" :key="idx" variant="secondary" class="gap-1 py-0.5 text-xs sm:text-sm">
            {{ cn }}
            <button
              type="button"
              class="-mr-1 inline-flex size-6 shrink-0 cursor-pointer items-center justify-center rounded-sm text-muted-foreground hover:text-destructive focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none sm:size-5"
              :aria-label="`Remove ${cn}`"
              @click.stop="removeContactNumber(idx)"
            >
              <X class="size-3.5" />
            </button>
          </Badge>
        </div>
      </NewEntryField>
    </NsrpFieldGroup>
  </div>
</template>
