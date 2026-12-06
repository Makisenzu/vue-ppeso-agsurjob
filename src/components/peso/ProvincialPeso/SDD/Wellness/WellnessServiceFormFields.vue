<script setup lang="ts">
import { X } from "@lucide/vue";
import SearchSelect from "@/components/SearchSelect.vue";
import MapLocationPicker from "@/components/MapLocationPicker.vue";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { Textarea } from "@/components/ui/textarea";
import { useWellnessServiceForm } from "@/composables/peso/provincialPeso/useWellnessServiceForm";

// The fields of the Add / Edit Wellness Service sheet; the page owns the Sheet, Cancel and Save
const {
  form,
  isSaving,
  categoryOptions,
  isCategoryPicked,
  toggleCategory,
  selectedDemonstrators,
  demonstratorOptions,
  demonstratorPlaceholder,
  demonstratorPickerModel,
  removeDemonstrator,
  municipalityOptions,
  municipalityModel,
  barangayOptions,
  barangayModel,
  barangayPlaceholder,
  isLoadingBarangays,
  barangayError,
  locationQuery,
  setLocation,
} = useWellnessServiceForm();
</script>

<template>
  <div class="space-y-6">
    <!-- Service -->
    <section class="grid gap-4">
      <h2 class="text-base font-semibold">Service</h2>

      <div class="grid gap-2">
        <Label for="wellness-title">Title</Label>
        <Input
          id="wellness-title"
          v-model="form.values.title"
          maxlength="150"
          placeholder="e.g. Free Massage for Jobseekers"
          :aria-invalid="!!form.errors.title"
        />
        <p v-if="form.errors.title" class="text-sm text-destructive">
          {{ form.errors.title }}
        </p>
      </div>

      <fieldset class="grid gap-2">
        <legend class="mb-2 text-sm leading-none font-medium">
          Categories
        </legend>
        <div
          class="grid grid-cols-2 gap-2"
          :aria-invalid="!!form.errors.categories"
        >
          <Label
            v-for="category in categoryOptions"
            :key="category"
            :for="`wellness-category-${category}`"
            class="flex cursor-pointer items-center gap-2 rounded-md border px-3 py-2 font-normal has-[[data-state=checked]]:border-primary has-[[data-state=checked]]:bg-primary/5"
          >
            <Checkbox
              :id="`wellness-category-${category}`"
              :model-value="isCategoryPicked(category)"
              @update:model-value="toggleCategory(category, $event === true)"
            />
            {{ category }}
          </Label>
        </div>
        <p v-if="form.errors.categories" class="text-sm text-destructive">
          {{ form.errors.categories }}
        </p>
      </fieldset>

      <div class="grid gap-2">
        <Label for="wellness-remarks"
          >Remarks
          <span class="font-normal text-muted-foreground"
            >(optional)</span
          ></Label
        >
        <Textarea
          id="wellness-remarks"
          v-model="form.values.remarks"
          rows="3"
          maxlength="1000"
          :aria-invalid="!!form.errors.remarks"
        />
        <p v-if="form.errors.remarks" class="text-sm text-destructive">
          {{ form.errors.remarks }}
        </p>
      </div>
    </section>

    <Separator />

    <!-- Schedule -->
    <section class="grid gap-4">
      <h2 class="text-base font-semibold">Schedule</h2>

      <div class="grid gap-4 sm:grid-cols-2">
        <div class="grid gap-2">
          <Label for="wellness-start">Starts</Label>
          <Input
            id="wellness-start"
            v-model="form.values.startsAt"
            type="datetime-local"
            :aria-invalid="!!form.errors.startsAt"
          />
          <p v-if="form.errors.startsAt" class="text-sm text-destructive">
            {{ form.errors.startsAt }}
          </p>
        </div>
        <div class="grid gap-2">
          <Label for="wellness-end">Ends</Label>
          <Input
            id="wellness-end"
            v-model="form.values.endsAt"
            type="datetime-local"
            :min="form.values.startsAt || undefined"
            :aria-invalid="!!form.errors.endsAt"
          />
          <p v-if="form.errors.endsAt" class="text-sm text-destructive">
            {{ form.errors.endsAt }}
          </p>
        </div>
      </div>
    </section>

    <Separator />

    <!-- Location: municipality → barangay → purok, and the pin -->
    <section class="grid gap-4">
      <div class="space-y-1">
        <h2 class="text-base font-semibold">Location</h2>
        <p class="text-sm text-muted-foreground">
          Where it is held, and its pin on the map.
        </p>
      </div>

      <div class="grid gap-4 sm:grid-cols-3">
        <div class="grid gap-2">
          <Label for="wellness-municipality">Municipality</Label>
          <SearchSelect
            id="wellness-municipality"
            v-model="municipalityModel"
            :options="municipalityOptions"
            placeholder="Select municipality"
            search-placeholder="Search municipality"
            class="w-full"
            :aria-invalid="!!form.errors.municipality"
          />
          <p v-if="form.errors.municipality" class="text-sm text-destructive">
            {{ form.errors.municipality }}
          </p>
        </div>
        <div class="grid gap-2">
          <Label for="wellness-barangay">Barangay</Label>
          <SearchSelect
            id="wellness-barangay"
            v-model="barangayModel"
            :options="barangayOptions"
            :disabled="!form.values.municipality || isLoadingBarangays"
            :placeholder="barangayPlaceholder"
            search-placeholder="Search barangay"
            class="w-full"
            :aria-invalid="!!form.errors.barangay"
          />
          <p v-if="form.errors.barangay" class="text-sm text-destructive">
            {{ form.errors.barangay }}
          </p>
          <p v-else-if="barangayError" class="text-sm text-destructive">
            {{ barangayError }}
          </p>
        </div>
        <div class="grid gap-2">
          <Label for="wellness-purok">Purok</Label>
          <Input
            id="wellness-purok"
            v-model="form.values.purok"
            maxlength="120"
            placeholder="e.g. Purok 3"
            :aria-invalid="!!form.errors.purok"
          />
          <p v-if="form.errors.purok" class="text-sm text-destructive">
            {{ form.errors.purok }}
          </p>
        </div>
      </div>

      <MapLocationPicker
        :latitude="form.values.latitude"
        :longitude="form.values.longitude"
        :location-query="locationQuery"
        empty-hint="Click on the map to pin where it is held, or use Find on map."
        :disabled="isSaving"
        @update:location="setLocation"
      />
    </section>

    <Separator />

    <!-- Demonstrators of the picked categories: the picker adds to the list below it -->
    <section class="grid gap-4">
      <div class="space-y-1">
        <h2 class="text-base font-semibold">Demonstrators</h2>
        <p class="text-sm text-muted-foreground">
          Only demonstrators of the categories picked above are offered.
        </p>
      </div>

      <div class="grid gap-2">
        <Label for="wellness-demonstrator" class="sr-only"
          >Add a demonstrator</Label
        >
        <SearchSelect
          id="wellness-demonstrator"
          v-model="demonstratorPickerModel"
          :options="demonstratorOptions"
          :disabled="form.values.categories.length === 0"
          :placeholder="demonstratorPlaceholder"
          search-placeholder="Search demonstrators"
          empty-text="No more demonstrators of these categories."
          class="w-full"
          :aria-invalid="!!form.errors.demonstratorIds"
        />
        <ul
          v-if="selectedDemonstrators.length"
          class="flex flex-wrap gap-1.5"
          aria-label="Demonstrators"
        >
          <li
            v-for="demonstrator in selectedDemonstrators"
            :key="demonstrator.id"
          >
            <Badge variant="outline" class="gap-1 font-normal">
              {{ demonstrator.name }}
              <span v-if="demonstrator.category" class="text-muted-foreground"
                >· {{ demonstrator.category }}</span
              >
              <span v-if="!demonstrator.isActive" class="text-muted-foreground"
                >(inactive)</span
              >
              <button
                type="button"
                class="cursor-pointer rounded-sm text-muted-foreground hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                :aria-label="`Remove ${demonstrator.name}`"
                @click="removeDemonstrator(demonstrator.id)"
              >
                <X class="size-3" />
              </button>
            </Badge>
          </li>
        </ul>
        <p v-if="form.errors.demonstratorIds" class="text-sm text-destructive">
          {{ form.errors.demonstratorIds }}
        </p>
      </div>
    </section>
  </div>
</template>
