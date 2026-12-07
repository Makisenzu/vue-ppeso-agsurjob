<script setup lang="ts">
import { toRef } from 'vue'
import { AlertCircle, Loader2, Pencil, Plus, Search, Trash2, X } from '@lucide/vue'
import SwipeCardList from '@/components/SwipeCardList.vue'
import SearchSelect from '@/components/SearchSelect.vue'
import ReferencePicker from '@/components/ReferencePicker.vue'
import DateInputField from '@/components/DateInputField.vue'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Checkbox } from '@/components/ui/checkbox'
import { Separator } from '@/components/ui/separator'
import { Skeleton } from '@/components/ui/skeleton'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { useWellnessBeneficiaries } from '@/composables/peso/provincialPeso/useWellnessBeneficiaries'
import type { WellnessCategory } from '@/types/peso/provincialPeso/wellness'

// The Availed By section of a wellness service's page
const props = defineProps<{ serviceId: string; categories: WellnessCategory[] }>()

const {
  beneficiaries,
  rows,
  search,
  isLoading,
  loadError,
  name,
  address,
  age,
  availed,
  availedOptions,
  isAvailed,
  toggleAvailed,
  form,
  formTitle,
  formAge,
  maxBirthDate,
  isSaving,
  sexOptions,
  sexModel,
  civilStatusOptions,
  civilStatusModel,
  disabilityOptions,
  disabilityModel,
  religionOptions,
  isLoadingReferenceLists,
  regionOptions,
  provinceOptions,
  cityOptions,
  barangayOptions,
  regionModel,
  provinceModel,
  cityModel,
  barangayModel,
  regionHasProvinces,
  isLoadingPlaces,
  addressError,
  codes,
  openCreate,
  openEdit,
  submit,
  pendingDelete,
  isDeleteOpen,
  isDeleting,
  requestDelete,
  confirmDelete,
  getCard,
  getSwipeActions,
} = useWellnessBeneficiaries(toRef(props, 'serviceId'), toRef(props, 'categories'))
</script>

<template>
  <Card class="gap-0 py-0">
    <CardHeader class="flex flex-col gap-3 border-b py-4 sm:flex-row sm:items-center sm:justify-between [.border-b]:pb-4">
      <CardTitle class="text-base">
        Availed By
        <span class="ml-1 font-normal text-muted-foreground tabular-nums">({{ beneficiaries.length.toLocaleString() }})</span>
      </CardTitle>
      <div class="flex flex-col gap-2 sm:flex-row sm:items-center">
        <div class="relative sm:w-64">
          <Search class="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input v-model="search" placeholder="Search name or address..." class="h-9 pr-9 pl-8" aria-label="Search who availed" />
          <Button
            v-if="search"
            variant="ghost"
            size="icon"
            class="absolute top-1/2 right-1 size-7 -translate-y-1/2 cursor-pointer"
            aria-label="Clear search"
            @click="search = ''"
          >
            <X class="size-4 shrink-0" />
          </Button>
        </div>
        <Button size="sm" class="cursor-pointer" @click="openCreate">
          <Plus class="size-4 shrink-0" />
          Add
        </Button>
      </div>
    </CardHeader>

    <CardContent class="grid gap-0 p-0">
      <Alert v-if="loadError" variant="destructive" class="m-4 w-auto">
        <AlertCircle />
        <AlertTitle>Couldn't load who availed the service</AlertTitle>
        <AlertDescription>{{ loadError }}</AlertDescription>
      </Alert>

      <!-- Mobile: swipeable cards (DESIGN.md 13.2) -->
      <SwipeCardList
        class="m-4 md:hidden"
        :items="rows"
        :item-key="(person) => person.id"
        :card="getCard"
        :actions="getSwipeActions"
        :loading="isLoading && beneficiaries.length === 0"
      >
        <template #empty>
          <p class="rounded-md border py-8 text-center text-sm text-muted-foreground">
            {{ search ? 'No one matches your search.' : 'No one has availed this service yet.' }}
          </p>
        </template>
      </SwipeCardList>

      <!-- Desktop: table -->
      <div class="hidden overflow-x-auto md:block">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead class="text-center">Position</TableHead>
              <TableHead class="text-center">Availed</TableHead>
              <TableHead class="text-center">Age</TableHead>
              <TableHead class="text-center">Sex</TableHead>
              <TableHead class="text-center">Disability</TableHead>
              <TableHead class="text-center">Ethnicity / Tribe</TableHead>
              <TableHead class="text-center">Contact Number</TableHead>
              <TableHead>Address</TableHead>
              <TableHead class="text-center">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            <template v-if="isLoading && beneficiaries.length === 0">
              <TableRow v-for="i in 3" :key="i">
                <TableCell v-for="col in 10" :key="col"><Skeleton class="h-4 w-full" /></TableCell>
              </TableRow>
            </template>
            <template v-else-if="rows.length">
              <TableRow v-for="person in rows" :key="person.id">
                <TableCell class="font-medium whitespace-nowrap">{{ name(person) }}</TableCell>
                <TableCell class="text-center">
                  <span class="mx-auto block max-w-[180px] truncate" :title="person.position ?? undefined">{{ person.position || '—' }}</span>
                </TableCell>
                <TableCell class="text-center">{{ availed(person) }}</TableCell>
                <TableCell class="text-center tabular-nums">{{ age(person) }}</TableCell>
                <TableCell class="text-center">{{ person.sex }}</TableCell>
                <TableCell class="text-center">{{ person.disability || '—' }}</TableCell>
                <TableCell class="text-center">{{ person.ethnicity || '—' }}</TableCell>
                <TableCell class="text-center whitespace-nowrap tabular-nums">{{ person.contact_number || '—' }}</TableCell>
                <TableCell>
                  <span class="block max-w-[280px] truncate" :title="address(person)">{{ address(person) }}</span>
                </TableCell>
                <TableCell class="text-center">
                  <div class="flex items-center justify-center gap-1">
                    <Button variant="ghost" size="icon" class="size-8 cursor-pointer" title="Edit" aria-label="Edit" @click="openEdit(person)">
                      <Pencil class="size-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      class="size-8 cursor-pointer text-destructive hover:text-destructive"
                      title="Delete"
                      aria-label="Delete"
                      @click="requestDelete(person)"
                    >
                      <Trash2 class="size-4" />
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            </template>
            <TableRow v-else>
              <TableCell :colspan="10" class="h-24 text-center text-muted-foreground">
                <template v-if="search">No one matches your search.</template>
                <template v-else>
                  No one has availed this service yet.
                  <Button variant="link" size="sm" class="cursor-pointer" @click="openCreate">Add the first one</Button>
                </template>
              </TableCell>
            </TableRow>
          </TableBody>
        </Table>
      </div>
    </CardContent>
  </Card>

  <!-- ─── Add / edit who availed (a long form, so a Sheet: DESIGN.md 5.1) ─── -->
  <Sheet v-model:open="form.open">
    <SheetContent class="flex h-full w-full flex-col p-0 sm:max-w-xl">
      <SheetHeader class="shrink-0 border-b px-6 pt-6 pb-4">
        <SheetTitle>{{ formTitle }}</SheetTitle>
        <SheetDescription class="sr-only">What they availed, name, position, address, birth date, sex, civil status, religion, disability, ethnicity / tribe and contact number.</SheetDescription>
      </SheetHeader>
      <form class="contents" novalidate @submit.prevent="submit">
        <div class="flex-1 space-y-6 overflow-y-auto px-6 py-4">
          <!-- What they availed: the service's categories -->
          <section class="grid gap-4">
            <h3 class="text-sm font-semibold">Availed</h3>
            <div class="grid grid-cols-2 gap-2" role="group" aria-label="What they availed" :aria-invalid="!!form.errors.categories">
              <Label
                v-for="category in availedOptions"
                :key="category"
                :for="`availed-category-${category}`"
                class="flex cursor-pointer items-center gap-2 rounded-md border px-3 py-2 font-normal has-[[data-state=checked]]:border-primary has-[[data-state=checked]]:bg-primary/5"
              >
                <Checkbox
                  :id="`availed-category-${category}`"
                  :model-value="isAvailed(category)"
                  @update:model-value="toggleAvailed(category, $event === true)"
                />
                {{ category }}
              </Label>
            </div>
            <p v-if="form.errors.categories" class="text-sm text-destructive">{{ form.errors.categories }}</p>
          </section>

          <Separator />

          <!-- Personal information -->
          <section class="grid gap-4">
            <h3 class="text-sm font-semibold">Personal Information</h3>

            <div class="grid gap-4 sm:grid-cols-2">
              <div class="grid min-w-0 content-start gap-2">
                <Label for="availed-first">First name</Label>
                <Input id="availed-first" v-model="form.values.firstName" maxlength="80" :aria-invalid="!!form.errors.firstName" />
                <p v-if="form.errors.firstName" class="text-sm text-destructive">{{ form.errors.firstName }}</p>
              </div>
              <div class="grid min-w-0 content-start gap-2">
                <Label for="availed-middle">Middle name <span class="font-normal text-muted-foreground">(optional)</span></Label>
                <Input id="availed-middle" v-model="form.values.middleName" maxlength="80" :aria-invalid="!!form.errors.middleName" />
                <p v-if="form.errors.middleName" class="text-sm text-destructive">{{ form.errors.middleName }}</p>
              </div>
            </div>

            <div class="grid min-w-0 content-start gap-2">
              <Label for="availed-last">Last name</Label>
              <Input id="availed-last" v-model="form.values.lastName" maxlength="80" :aria-invalid="!!form.errors.lastName" />
              <p v-if="form.errors.lastName" class="text-sm text-destructive">{{ form.errors.lastName }}</p>
            </div>

            <div class="grid min-w-0 content-start gap-2">
              <Label for="availed-position">Position <span class="font-normal text-muted-foreground">(optional)</span></Label>
              <Input
                id="availed-position"
                v-model="form.values.position"
                maxlength="120"
                placeholder="e.g. Barangay Captain"
                :aria-invalid="!!form.errors.position"
              />
              <p v-if="form.errors.position" class="text-sm text-destructive">{{ form.errors.position }}</p>
            </div>

            <div class="grid gap-4 sm:grid-cols-2">
              <div class="grid min-w-0 content-start gap-2">
                <Label for="availed-birth">Birth date</Label>
                <DateInputField
                  id="availed-birth"
                  v-model="form.values.birthDate"
                  :max="maxBirthDate"
                  placeholder="MM/DD/YYYY"
                  class="w-full min-w-0"
                  :aria-invalid="!!form.errors.birthDate"
                />
                <p v-if="form.errors.birthDate" class="text-sm text-destructive">{{ form.errors.birthDate }}</p>
              </div>
              <div class="grid min-w-0 content-start gap-2">
                <Label for="availed-age">Age</Label>
                <Input id="availed-age" :model-value="formAge" readonly tabindex="-1" placeholder="From the birth date" class="bg-muted/40" />
              </div>
            </div>

            <div class="grid gap-4 sm:grid-cols-2">
              <div class="grid min-w-0 content-start gap-2">
                <Label for="availed-sex">Sex</Label>
                <SearchSelect id="availed-sex" v-model="sexModel" :options="sexOptions" placeholder="Select sex" class="w-full min-w-0" :aria-invalid="!!form.errors.sex" />
                <p v-if="form.errors.sex" class="text-sm text-destructive">{{ form.errors.sex }}</p>
              </div>
              <div class="grid min-w-0 content-start gap-2">
                <Label for="availed-civil">Civil status</Label>
                <SearchSelect
                  id="availed-civil"
                  v-model="civilStatusModel"
                  :options="civilStatusOptions"
                  placeholder="Select civil status"
                  class="w-full min-w-0"
                  :aria-invalid="!!form.errors.civilStatus"
                />
                <p v-if="form.errors.civilStatus" class="text-sm text-destructive">{{ form.errors.civilStatus }}</p>
              </div>
            </div>

            <div class="grid min-w-0 content-start gap-2">
              <Label for="availed-religion">Religion <span class="font-normal text-muted-foreground">(optional)</span></Label>
              <ReferencePicker
                id="availed-religion"
                :key="`religion-${form.id ?? 'new'}-${form.open}`"
                v-model="form.values.religion"
                :options="religionOptions"
                :loading="isLoadingReferenceLists"
                placeholder="Select religion"
                search-placeholder="Search religion..."
              />
              <p v-if="form.errors.religion" class="text-sm text-destructive">{{ form.errors.religion }}</p>
            </div>

            <!-- Subgrid rows: a label that wraps to two lines keeps both inputs level -->
            <div class="grid gap-4 sm:grid-cols-2 sm:gap-y-2">
              <div class="grid min-w-0 content-start gap-2 sm:row-span-3 sm:grid-rows-subgrid">
                <Label for="availed-disability" class="block self-end leading-snug">
                  Disability <span class="font-normal text-muted-foreground">(optional)</span>
                </Label>
                <SearchSelect id="availed-disability" v-model="disabilityModel" :options="disabilityOptions" class="w-full min-w-0" />
              </div>
              <div class="grid min-w-0 content-start gap-2 sm:row-span-3 sm:grid-rows-subgrid">
                <Label for="availed-ethnicity" class="block self-end leading-snug">
                  Ethnicity / Tribe <span class="font-normal text-muted-foreground">(optional)</span>
                </Label>
                <Input
                  id="availed-ethnicity"
                  v-model="form.values.ethnicity"
                  maxlength="100"
                  placeholder="e.g. Manobo"
                  :aria-invalid="!!form.errors.ethnicity"
                />
                <p v-if="form.errors.ethnicity" class="text-sm text-destructive">{{ form.errors.ethnicity }}</p>
              </div>
            </div>
          </section>

          <Separator />

          <!-- Contact -->
          <section class="grid gap-4">
            <h3 class="text-sm font-semibold">Contact</h3>
            <div class="grid min-w-0 content-start gap-2">
              <Label for="availed-contact">Contact number <span class="font-normal text-muted-foreground">(optional)</span></Label>
              <Input
                id="availed-contact"
                v-model="form.values.contactNumber"
                maxlength="30"
                inputmode="tel"
                placeholder="e.g. 09123456789"
                :aria-invalid="!!form.errors.contactNumber"
              />
              <p v-if="form.errors.contactNumber" class="text-sm text-destructive">{{ form.errors.contactNumber }}</p>
            </div>
          </section>

          <Separator />

          <!-- Address (PSGC) -->
          <section class="grid gap-4">
            <h3 class="flex items-center gap-2 text-sm font-semibold">
              Address
              <Loader2 v-if="isLoadingPlaces" class="size-3.5 animate-spin text-muted-foreground" aria-label="Loading places" />
            </h3>
            <p v-if="addressError" class="text-sm text-destructive">{{ addressError }}</p>

            <div class="grid gap-4 sm:grid-cols-2">
              <div class="grid min-w-0 content-start gap-2">
                <Label for="availed-region">Region</Label>
                <SearchSelect
                  id="availed-region"
                  v-model="regionModel"
                  :options="regionOptions"
                  placeholder="Select region"
                  search-placeholder="Search region"
                  class="w-full min-w-0"
                  :aria-invalid="!!form.errors.region"
                />
                <p v-if="form.errors.region" class="text-sm text-destructive">{{ form.errors.region }}</p>
              </div>
              <div v-if="regionHasProvinces || !codes.region" class="grid min-w-0 content-start gap-2">
                <Label for="availed-province">Province</Label>
                <SearchSelect
                  id="availed-province"
                  v-model="provinceModel"
                  :options="provinceOptions"
                  :disabled="!codes.region"
                  placeholder="Select province"
                  search-placeholder="Search province"
                  class="w-full min-w-0"
                />
              </div>
              <div class="grid min-w-0 content-start gap-2">
                <Label for="availed-city">City / Municipality</Label>
                <SearchSelect
                  id="availed-city"
                  v-model="cityModel"
                  :options="cityOptions"
                  :disabled="cityOptions.length === 0"
                  placeholder="Select city / municipality"
                  search-placeholder="Search city / municipality"
                  class="w-full min-w-0"
                  :aria-invalid="!!form.errors.cityMunicipality"
                />
                <p v-if="form.errors.cityMunicipality" class="text-sm text-destructive">{{ form.errors.cityMunicipality }}</p>
              </div>
              <div class="grid min-w-0 content-start gap-2">
                <Label for="availed-barangay">Barangay</Label>
                <SearchSelect
                  id="availed-barangay"
                  v-model="barangayModel"
                  :options="barangayOptions"
                  :disabled="!codes.city"
                  placeholder="Select barangay"
                  search-placeholder="Search barangay"
                  class="w-full min-w-0"
                  :aria-invalid="!!form.errors.barangay"
                />
                <p v-if="form.errors.barangay" class="text-sm text-destructive">{{ form.errors.barangay }}</p>
              </div>
            </div>
          </section>
        </div>

        <div class="flex shrink-0 justify-end gap-3 border-t border-border px-6 py-4">
          <Button type="button" variant="outline" class="cursor-pointer" :disabled="isSaving" @click="form.open = false">Cancel</Button>
          <Button type="submit" class="cursor-pointer" :disabled="isSaving">
            <Loader2 v-if="isSaving" class="size-4 shrink-0 animate-spin" />
            {{ isSaving ? 'Saving...' : 'Save' }}
          </Button>
        </div>
      </form>
    </SheetContent>
  </Sheet>

  <!-- ─── Delete confirmation ─── -->
  <AlertDialog v-model:open="isDeleteOpen">
    <AlertDialogContent>
      <AlertDialogHeader>
        <AlertDialogTitle>Remove {{ pendingDelete ? name(pendingDelete) : '' }}?</AlertDialogTitle>
        <AlertDialogDescription>Their record for this wellness service will be permanently deleted.</AlertDialogDescription>
      </AlertDialogHeader>
      <AlertDialogFooter>
        <AlertDialogCancel class="cursor-pointer" :disabled="isDeleting">Cancel</AlertDialogCancel>
        <Button variant="destructive" class="cursor-pointer" :disabled="isDeleting" @click="confirmDelete">
          <Loader2 v-if="isDeleting" class="size-4 shrink-0 animate-spin" />
          {{ isDeleting ? 'Deleting...' : 'Delete' }}
        </Button>
      </AlertDialogFooter>
    </AlertDialogContent>
  </AlertDialog>
</template>
