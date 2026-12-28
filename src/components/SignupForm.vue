<script setup lang="ts">
import CaptchaWidget from '@/components/CaptchaWidget.vue'
import { useSignup } from '@/composables/common/useSignup'
import { Check, Loader2 } from '@lucide/vue'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import CapsInput from '@/components/CapsInput.vue'
import { Input } from '@/components/ui/input'
import DateInputField from '@/components/DateInputField.vue'
import ReferencePicker from '@/components/ReferencePicker.vue'
import { Progress } from '@/components/ui/progress'
import {
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form'
import SearchSelect from '@/components/SearchSelect.vue'
import PasswordInput from '@/components/PasswordInput.vue'

const {
  isGoogle,
  googleEmail,
  isNameShown,
  editGoogleName,
  roles,
  selectedRole,
  isSelected,
  selectRole,
  currentStep,
  currentStepKey,
  currentStepMeta,
  steps,
  isApplicant,
  personalStepKey,
  contactStepKey,
  isLastStep,
  submitStep,
  nextStep,
  prevStep,
  goToStep,
  handleBack,
  values,
  age,
  fullName,
  fullAddress,
  passwordStrength,
  personalSummary,
  contactSummary,
  minPasswordLength,
  isSubmitting,
  isCheckingEmail,
  submitError,
  confirmationSentTo,
  captchaToken,
  captchaResetKey,
  isCaptchaReady,
  consentPurposes,
  consentTicked,
  hasGivenConsent,
  setConsentTicked,
  psgcRegions,
  psgcProvinces,
  psgcCities,
  psgcBarangays,
  regionOptions,
  provinceOptions,
  cityOptions,
  barangayOptions,
  selectedRegion,
  selectedProvince,
  selectedCity,
  selectedBarangay,
  onRegionChange,
  onProvinceChange,
  onCityChange,
  onBarangayChange,
  SEX_OPTIONS,
  CIVIL_STATUS_OPTIONS,
  SUFFIX_OPTIONS,
  religionOptions,
  isLoadingReferenceLists,
} = useSignup()

/** A part of the form: its heading on the left, its fields on the right (stacked on phones) */
const SECTION = 'grid gap-5 border-t pt-8 pb-10 md:grid-cols-[11rem_1fr] md:gap-10'
</script>

<template>
  <!--
    A plain page (RegistrationLinkLayout gives the header and footer), one step at a time.
    An error sits in the gap under its field (form-message rules), so showing one never moves the form.
    Phones: 44px touch targets, 16px text (no iOS zoom) and a sticky action bar.
  -->
  <main v-if="confirmationSentTo" id="main" class="mx-auto w-full max-w-4xl space-y-6 px-4 py-12 sm:px-6">
    <h1 class="text-2xl font-bold tracking-tight sm:text-3xl">Confirm your email</h1>
    <p class="text-sm break-words" role="status">
      Open the link we sent to <span class="font-semibold">{{ confirmationSentTo }}</span> to finish signing up. Check your spam folder too.
    </p>
    <Button variant="outline" class="max-sm:h-11 max-sm:w-full" @click="handleBack">Back to login</Button>
  </main>
  <main
    v-else
    id="main"
    :class="[
      'mx-auto flex w-full max-w-4xl flex-col px-4 pt-6 sm:px-6 sm:py-12',
      '**:data-[slot=form-item]:relative **:data-[slot=form-item]:self-start',
      '**:data-[slot=form-description]:absolute **:data-[slot=form-description]:top-full **:data-[slot=form-description]:mt-1 **:data-[slot=form-description]:text-xs',
      '[&_[data-slot=form-item]:has([data-slot=form-message])_[data-slot=form-description]]:invisible',
      '**:data-[slot=form-message]:absolute **:data-[slot=form-message]:top-full **:data-[slot=form-message]:mt-1',
      '**:data-[slot=form-message]:max-w-full **:data-[slot=form-message]:truncate **:data-[slot=form-message]:text-xs',
      'max-sm:[&_input]:h-11 max-sm:[&_[data-slot=select-trigger]]:h-11! max-sm:[&_button[data-slot=form-control]]:h-11!',
      'max-sm:[&_button[data-slot=form-control]]:text-base max-sm:[&_[data-slot=select-trigger]]:text-base',
    ]"
  >
    <!-- ─── Steps: a bar each, named from sm up ─── -->
    <ol class="grid auto-cols-fr grid-flow-col gap-2 sm:gap-3" aria-label="Steps">
      <li
        v-for="(step, index) in steps"
        :key="step.key"
        :aria-current="index === currentStep ? 'step' : undefined"
        class="space-y-2 border-t-3 pt-2 text-xs transition-colors"
        :class="[
          index <= currentStep ? 'border-primary' : 'border-border',
          index === currentStep ? 'font-semibold text-foreground' : 'text-muted-foreground',
        ]"
      >
        <span class="hidden sm:block">{{ step.label }}</span>
      </li>
    </ol>

    <header class="mt-4 mb-8 space-y-1 sm:mt-10">
      <h1 class="text-2xl font-bold tracking-tight sm:text-3xl">{{ currentStepMeta.title }}</h1>
      <p v-if="currentStepMeta.description" class="text-sm text-muted-foreground">{{ currentStepMeta.description }}</p>
      <p v-if="currentStepKey === 'role' && isGoogle" class="text-sm break-words text-muted-foreground">
        Signed in as {{ googleEmail }}.
        <Button variant="link" class="h-auto p-0" @click="handleBack">Use another account</Button>
      </p>
      <p v-else-if="currentStepKey === 'role'" class="text-sm text-muted-foreground">
        Already have an account?
        <Button variant="link" class="h-auto p-0" @click="handleBack">Log in</Button>
      </p>
    </header>

    <!-- Re-keyed per step so each step fades in; motion is dropped for reduced-motion users -->
    <div :key="currentStepKey" class="animate-in fade-in duration-300 motion-reduce:animate-none">
          <!-- ─── Role selection ─── -->
          <div v-if="currentStepKey === 'role'" role="radiogroup" aria-label="Account type" class="grid gap-3 pb-8 sm:grid-cols-2 sm:gap-4">
            <button
              v-for="role in roles"
              :key="role.id"
              type="button"
              role="radio"
              :aria-checked="isSelected(role.id)"
              :class="[
                'relative flex min-h-16 w-full items-center gap-3 rounded-xl border px-4 py-3.5 text-left sm:min-h-44 sm:flex-col sm:items-start sm:justify-between sm:p-5 transition-all duration-200 active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                isSelected(role.id) ? 'border-primary bg-primary/5 ring-1 ring-primary' : 'border-border hover:border-primary/40',
              ]"
              @click="selectRole(role.id)"
            >
              <span
                :class="[
                  'flex size-10 shrink-0 items-center justify-center rounded-lg transition-colors',
                  isSelected(role.id) ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground',
                ]"
              >
                <component :is="role.icon" class="size-5 shrink-0" />
              </span>
              <span class="min-w-0 flex-1 sm:flex-none">
                <span class="block text-base font-semibold text-foreground sm:text-sm">{{ role.label }}</span>
                <span class="block text-sm text-muted-foreground">{{ role.description }}</span>
              </span>
              <span
                :class="[
                  'flex size-5 shrink-0 items-center justify-center rounded-full border transition-colors sm:absolute sm:top-5 sm:right-5',
                  isSelected(role.id) ? 'border-primary bg-primary text-primary-foreground' : 'border-border',
                ]"
              >
                <Check v-if="isSelected(role.id)" class="size-3 shrink-0" />
              </span>
            </button>
          </div>

          <form v-else id="signup-form" novalidate @submit.prevent="submitStep">
            <!-- ─── Personal information (NSRP for applicants; the representative's own details for company owners) ─── -->
            <template v-if="currentStepKey === 'personal' || currentStepKey === 'representative'">
            <section :class="SECTION">
              <h2 class="text-sm font-semibold">Full name</h2>
              <div class="grid grid-cols-2 gap-x-3 gap-y-8 sm:gap-x-4 ">
                  <!-- From the Google account -->
                  <div v-if="!isNameShown" class="col-span-2 flex items-center justify-between gap-3">
                    <p class="min-w-0 text-sm font-medium break-words">{{ values.first_name }} {{ values.surname }}</p>
                    <Button type="button" variant="ghost" size="sm" class="-mr-2 h-8 shrink-0 text-primary" @click="editGoogleName">Edit</Button>
                  </div>
                  <template v-else>
                  <FormField v-slot="{ componentField }" name="surname">
                    <FormItem class="col-span-2 sm:col-span-1">
                      <FormLabel>Surname <span class="-ml-1 text-destructive">*</span></FormLabel>
                      <FormControl>
                        <CapsInput kind="name" v-bind="componentField" placeholder="Dela Cruz" autocomplete="family-name" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  </FormField>
                  <FormField v-slot="{ componentField }" name="first_name">
                    <FormItem class="col-span-2 sm:col-span-1">
                      <FormLabel>First name <span class="-ml-1 text-destructive">*</span></FormLabel>
                      <FormControl>
                        <CapsInput kind="name" v-bind="componentField" placeholder="Juan" autocomplete="given-name" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  </FormField>
                  </template>
                  <FormField v-slot="{ componentField }" name="middle_name">
                    <FormItem>
                      <FormLabel>Middle name</FormLabel>
                      <FormControl>
                        <CapsInput kind="name" v-bind="componentField" placeholder="Santos" autocomplete="additional-name" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  </FormField>
                  <FormField v-slot="{ componentField }" name="suffix">
                    <FormItem>
                      <FormLabel>Suffix</FormLabel>
                      <FormControl>
                        <SearchSelect
                          v-bind="componentField"
                          class="w-full"
                          placeholder="-"
                          :options="[{ value: '', label: 'None' }, ...SUFFIX_OPTIONS]"
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  </FormField>
              </div>
            </section>
            <section :class="SECTION">
              <h2 class="text-sm font-semibold">Birth and sex</h2>
              <div class="grid grid-cols-2 gap-x-3 gap-y-8 sm:gap-x-4 sm:grid-cols-[2fr_1fr_2fr]">
                  <FormField v-slot="{ value, handleChange }" name="date_of_birth">
                    <FormItem>
                      <FormLabel>Date of birth <span class="-ml-1 text-destructive">*</span></FormLabel>
                      <FormControl>
                        <!-- Not componentField: its input listener would store the half-typed text -->
                        <DateInputField
                          :model-value="value"
                          @update:model-value="handleChange($event, !!$event)"
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  </FormField>
                  <div class="grid content-start gap-2">
                    <label for="signup-age" class="text-sm font-medium leading-none">Age</label>
                    <Input id="signup-age" :model-value="age ?? ''" readonly tabindex="-1" class="bg-muted" />
                  </div>
                  <FormField v-slot="{ componentField }" name="sex">
                    <FormItem class="col-span-2 sm:col-span-1">
                      <FormLabel>Sex <span class="-ml-1 text-destructive">*</span></FormLabel>
                      <FormControl>
                        <SearchSelect
                          v-bind="componentField"
                          class="w-full"
                          :options="SEX_OPTIONS"
                          placeholder="Select"
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  </FormField>
              </div>
            </section>
            <section v-if="isApplicant" :class="SECTION">
              <h2 class="text-sm font-semibold">Background</h2>
              <div class="grid grid-cols-2 gap-x-3 gap-y-8 sm:gap-x-4 ">
                  <FormField v-slot="{ componentField }" name="civil_status">
                    <FormItem class="col-span-2 sm:col-span-1">
                      <FormLabel>Civil status <span class="-ml-1 text-destructive">*</span></FormLabel>
                      <FormControl>
                        <SearchSelect
                          v-bind="componentField"
                          class="w-full"
                          :options="CIVIL_STATUS_OPTIONS"
                          placeholder="Select"
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  </FormField>
                  <FormField v-slot="{ componentField }" name="religion">
                    <FormItem class="col-span-2 sm:col-span-1">
                      <FormLabel>Religion</FormLabel>
                      <FormControl>
                        <ReferencePicker
                          v-bind="componentField"
                          caps
                          class="h-11 text-base sm:h-9 sm:text-sm"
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
                    <FormItem>
                      <FormLabel>TIN</FormLabel>
                      <FormControl>
                        <Input v-bind="componentField" inputmode="numeric" placeholder="123-456-789-000" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  </FormField>
              </div>
            </section>
            </template>

            <!-- ─── Address ─── -->
            <template v-if="currentStepKey === 'address'">
            <section :class="SECTION">
              <h2 class="text-sm font-semibold">Home address</h2>
              <div class="grid grid-cols-1 gap-x-3 gap-y-8 sm:gap-x-4 sm:grid-cols-2">
                  <FormField name="region">
                    <FormItem>
                      <FormLabel>Region <span class="-ml-1 text-destructive">*</span></FormLabel>
                      <FormControl>
                        <SearchSelect
                          :model-value="selectedRegion?.code ?? ''"
                          class="w-full"
                          @update:model-value="onRegionChange"
                          :options="regionOptions"
                          :placeholder="psgcRegions.length === 0 ? 'Loading...' : 'Select region'"
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  </FormField>
                  <FormField name="province">
                    <FormItem>
                      <FormLabel>Province <span class="-ml-1 text-destructive">*</span></FormLabel>
                      <FormControl>
                        <SearchSelect
                          :model-value="selectedProvince?.code ?? ''"
                          :disabled="!selectedRegion"
                          class="w-full"
                          @update:model-value="onProvinceChange"
                          :options="provinceOptions"
                          :placeholder="!selectedRegion ? 'Select a region first' : psgcProvinces.length === 0 ? 'Loading...' : 'Select province'"
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  </FormField>
                  <FormField name="municipality">
                    <FormItem>
                      <FormLabel>City / Municipality <span class="-ml-1 text-destructive">*</span></FormLabel>
                      <FormControl>
                        <SearchSelect
                          :model-value="selectedCity?.code ?? ''"
                          :disabled="!selectedProvince"
                          class="w-full"
                          @update:model-value="onCityChange"
                          :options="cityOptions"
                          :placeholder="!selectedProvince ? 'Select a province first' : psgcCities.length === 0 ? 'Loading...' : 'Select city / municipality'"
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  </FormField>
                  <FormField name="barangay">
                    <FormItem>
                      <FormLabel>Barangay <span class="-ml-1 text-destructive">*</span></FormLabel>
                      <FormControl>
                        <SearchSelect
                          :model-value="selectedBarangay?.code ?? ''"
                          :disabled="!selectedCity"
                          class="w-full"
                          @update:model-value="onBarangayChange"
                          :options="barangayOptions"
                          :placeholder="!selectedCity ? 'Select a city first' : psgcBarangays.length === 0 ? 'Loading...' : 'Select barangay'"
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  </FormField>
                  <FormField v-slot="{ componentField }" name="street">
                    <FormItem>
                      <FormLabel>House no. / Street</FormLabel>
                      <FormControl>
                        <CapsInput v-bind="componentField" placeholder="Purok 4, Maharlika Hwy" autocomplete="address-line1" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  </FormField>
                  <FormField v-slot="{ componentField }" name="village">
                    <FormItem>
                      <FormLabel>Village / Sitio</FormLabel>
                      <FormControl>
                        <CapsInput v-bind="componentField" autocomplete="address-line2" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  </FormField>
              </div>
            </section>
            </template>

            <!-- ─── Contact (applicants: after the address; company owners: after their name) ─── -->
            <template v-if="currentStepKey === contactStepKey">
            <section :class="SECTION">
              <h2 class="text-sm font-semibold">Contact</h2>
              <div class="grid grid-cols-1 gap-x-3 gap-y-8 sm:gap-x-4 sm:grid-cols-2">
                  <FormField v-slot="{ componentField }" name="contact_number">
                    <FormItem>
                      <FormLabel>Mobile number <span class="-ml-1 text-destructive">*</span></FormLabel>
                      <FormControl>
                        <Input v-bind="componentField" type="tel" inputmode="tel" placeholder="09123456789" autocomplete="tel" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  </FormField>
                  <FormField v-if="!isGoogle" v-slot="{ componentField }" name="email">
                    <FormItem>
                      <FormLabel>Email <span class="-ml-1 text-destructive">*</span></FormLabel>
                      <FormControl>
                        <Input
                          v-bind="componentField"
                          type="email"
                          inputmode="email"
                          placeholder="juan@example.com"
                          autocomplete="email"
                          autocapitalize="off"
                        />
                      </FormControl>
                      <FormDescription>You'll use this email to sign in.</FormDescription>
                      <FormMessage />
                    </FormItem>
                  </FormField>
              </div>
            </section>
            </template>

            <!-- ─── Account credentials ─── -->
            <template v-if="currentStepKey === 'account'">
            <section :class="SECTION">
              <h2 class="text-sm font-semibold">Sign-in details</h2>
              <div class="grid grid-cols-1 gap-x-3 gap-y-8 sm:gap-x-4 sm:grid-cols-2">
                <FormField v-slot="{ componentField }" name="username">
                  <FormItem class="sm:col-span-2 sm:w-1/2 sm:pr-2">
                    <FormLabel>Username <span class="-ml-1 text-destructive">*</span></FormLabel>
                    <FormControl>
                      <Input
                        v-bind="componentField"
                        placeholder="juandelacruz"
                        autocomplete="username"
                        autocapitalize="off"
                        spellcheck="false"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                </FormField>
                  <template v-if="!isGoogle">
                  <FormField v-slot="{ componentField }" name="password">
                    <FormItem>
                      <FormLabel>Password <span class="-ml-1 text-destructive">*</span></FormLabel>
                      <FormControl>
                        <PasswordInput v-bind="componentField" autocomplete="new-password" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  </FormField>
                  <FormField v-slot="{ componentField }" name="confirm_password">
                    <FormItem>
                      <FormLabel>Confirm password <span class="-ml-1 text-destructive">*</span></FormLabel>
                      <FormControl>
                        <PasswordInput v-bind="componentField" autocomplete="new-password" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  </FormField>
                <div class="space-y-1.5">
                  <Progress :model-value="passwordStrength.score" class="h-1.5" />
                  <p class="text-xs text-muted-foreground">
                    {{ values.password ? `Strength: ${passwordStrength.label}` : `At least ${minPasswordLength} characters, with numbers and symbols.` }}
                  </p>
                </div>
                  </template>
              </div>
            </section>
            </template>

            <!-- ─── Review ─── -->
            <div v-if="currentStepKey === 'review'" class="space-y-8 pb-8">
              <!-- One row per step, each with its Edit link -->
              <dl class="divide-y border-y">
                <div class="flex items-start justify-between gap-3 py-4">
                  <div class="min-w-0">
                    <dt class="text-xs text-muted-foreground">Personal information</dt>
                    <dd class="text-sm font-medium">{{ fullName }}</dd>
                    <dd class="text-sm text-muted-foreground">{{ personalSummary }}</dd>
                  </div>
                  <Button type="button" variant="ghost" size="sm" class="-mr-2 h-8 shrink-0 text-primary" @click="goToStep(personalStepKey)">Edit</Button>
                </div>
                <div class="flex items-start justify-between gap-3 py-4">
                  <div class="min-w-0">
                    <dt class="text-xs text-muted-foreground">{{ isApplicant ? 'Address and contact' : 'Contact' }}</dt>
                    <dd v-if="isApplicant" class="text-sm font-medium">{{ fullAddress }}</dd>
                    <dd class="text-sm break-all" :class="isApplicant ? 'text-muted-foreground' : 'font-medium'">{{ contactSummary }}</dd>
                  </div>
                  <Button type="button" variant="ghost" size="sm" class="-mr-2 h-8 shrink-0 text-primary" @click="goToStep(contactStepKey)">Edit</Button>
                </div>
                <div class="flex items-start justify-between gap-3 py-4">
                  <div class="min-w-0">
                    <dt class="text-xs text-muted-foreground">Account</dt>
                    <dd class="truncate text-sm font-medium">@{{ values.username }}</dd>
                  </div>
                  <Button type="button" variant="ghost" size="sm" class="-mr-2 h-8 shrink-0 text-primary" @click="goToStep('account')">Edit</Button>
                </div>
              </dl>

              <p v-if="isApplicant" class="text-xs text-muted-foreground">
                After signing in, you'll be asked to complete the rest of your NSRP profile (employment status,
                education, and job preferences) before using the portal.
              </p>
              <p v-else class="text-xs text-muted-foreground">Next, you'll register your establishment for PESO review.</p>

              <!-- Privacy consent (RA 10173): a separate, unticked box per purpose -->
              <section class="space-y-3 border-t pt-8" aria-labelledby="signup-privacy">
                <div class="flex flex-wrap items-baseline justify-between gap-2">
                  <h2 id="signup-privacy" class="text-sm font-semibold text-foreground">Data privacy</h2>
                  <AppLink :to="{ name: 'privacy-notice' }" class="text-sm font-medium text-primary hover:underline">
                    Read the Privacy Notice
                  </AppLink>
                </div>
                <label
                  v-for="item in consentPurposes"
                  :key="item.purpose"
                  class="flex cursor-pointer items-start gap-3 rounded-xl border p-3 text-sm leading-snug has-[[data-state=checked]]:border-primary"
                >
                  <Checkbox
                    :model-value="!!consentTicked[item.purpose]"
                    class="mt-0.5"
                    @update:model-value="setConsentTicked(item.purpose, $event)"
                  />
                  <span>{{ item.statement }}</span>
                </label>
              </section>

              <!-- Bot protection; renders nothing until Turnstile is configured -->
              <CaptchaWidget v-if="!isGoogle" :key="captchaResetKey" v-model="captchaToken" />

              <p v-if="submitError" class="text-sm text-destructive" role="alert">{{ submitError }}</p>
            </div>
          </form>
    </div>

    <!-- Sticky on phones so the main action is always within thumb reach -->
    <div
      class="sticky bottom-0 z-20 flex items-center gap-3 border-t bg-background py-3 max-sm:-mx-4 max-sm:px-4 max-sm:pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:static sm:py-6"
    >
        <Button v-if="currentStepKey !== 'role'" variant="outline" class="h-11 px-5 sm:h-9 sm:px-4" :disabled="isSubmitting" @click="prevStep">Back</Button>

        <Button v-if="currentStepKey === 'role'" class="ml-auto h-11 px-6 text-base sm:h-9 sm:text-sm" :disabled="!selectedRole" @click="nextStep">
          Continue
        </Button>
        <!-- Linked to the form, so Enter in a field also continues -->
        <Button
          v-else
          type="submit"
          form="signup-form"
          class="ml-auto h-11 px-6 text-base max-sm:flex-1 sm:h-9 sm:text-sm"
          :disabled="isLastStep ? isSubmitting || !hasGivenConsent || !isCaptchaReady : isCheckingEmail"
        >
          <Loader2 v-if="isSubmitting || isCheckingEmail" class="size-4 shrink-0 animate-spin" />
          <template v-if="isLastStep">{{ isSubmitting ? 'Creating account...' : 'Create account' }}</template>
          <template v-else>{{ isCheckingEmail ? 'Checking...' : 'Continue' }}</template>
        </Button>
    </div>
  </main>
</template>
