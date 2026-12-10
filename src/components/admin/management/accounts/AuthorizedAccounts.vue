<script setup lang="ts">
import { computed, ref } from 'vue'
import CaptchaWidget from '@/components/CaptchaWidget.vue'
import { useCaptcha } from '@/composables/common/useCaptcha'
import {
  FlexRender,
} from '@tanstack/vue-table'
import { createReusableTemplate } from '@vueuse/core'
import { ChevronDown, ImageUp, MoreHorizontal,RefreshCw,Plus, Loader2, Trash2 } from '@lucide/vue'
import HoldButton from '@/components/HoldButton.vue'

import { useUserAccounts } from '@/composables/admin/useUserAccounts'
import { useAccountPhoto } from '@/composables/admin/useAccountPhoto'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { birthdateIssue, minBirthdateIso, todayIso } from '@/helpers/common/dateRuleHelper'
import type { CreateAccountPayload } from '@/types/admin/userAccounts'
import {
  formatDate,
  formatDateTime,
  getRoleBadgeVariant,
  getRoleBadgeClass,
  getStatusBadgeVariant,
  getStatusBadgeClass,
  formatRoleLabel,
} from '@/helpers/admin/userAccountsHelper'

import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Checkbox } from '@/components/ui/checkbox'
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog'
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from '@/components/ui/sheet'
import SearchSelect from '@/components/SearchSelect.vue'
import { onMounted, watch } from 'vue'
import { usePsgc } from '@/composables/common/usePsgc'
import { useStatusRemarks } from '@/composables/common/useStatusRemarks'

// Reusable action dropdown template
const [DefineTemplate, ReuseTemplate] = createReusableTemplate<{
  profile: any
  onExpand: () => void
}>()

const {
  table,
  columns,
  profiles,
  isLoading,
  isSubmitting,
  errorMessage,
  selectedProfile,
  isDetailsOpen,
  isAddAccountOpen,
  isEditStatusOpen,
  refreshProfiles,
  openProfileDetails,
  openAddAccountSheet,
  closeAddAccountSheet,
  openEditStatusModal,
  closeEditStatusModal,
  updateAccountStatus,
  createAccount,
  accountToDelete,
  accountToDeleteName,
  isDeleting,
  canDeleteAccount,
  requestDeleteAccount,
  onDeleteDialogOpenChange,
  deleteAccount,
  remindHoldToDelete,
  copyId,
} = useUserAccounts(ReuseTemplate)

const {
  shownPhotoUrl,
  uploadedPhotoUrl,
  photoCaption,
  removeLabel,
  isSavingPhoto,
  choosePhoto,
  onPhotoChosen,
  removePhoto,
} = useAccountPhoto()

const showLoadingRow = computed(() => isLoading.value && profiles.value.length === 0)

// Form state for creating a new user account
const formData = ref<CreateAccountPayload>({
  email: '',
  password: '',
  firstname: '',
  lastname: '',
  middlename: '',
  username: '',
  role: 'applicant',
  contact_number: '',
  gender: undefined,
  birthdate: '',
  region: '',
  province: '',
  geographic: '',
  barangay: '',
  is_pwd: false,
  is_4ps: false,
})

// Edit status state
const selectedStatus = ref<string>('active')
const { remarks: statusRemarks, remarksError: statusRemarksError, isRemarksRequired, remarksToSave, validateRemarks, resetRemarks } =
  useStatusRemarks(selectedStatus)

watch(selectedProfile, (newVal) => {
  if (newVal) {
    selectedStatus.value = newVal.status || 'pending'
    resetRemarks()
  }
})

const handleUpdateStatus = async () => {
  if (!selectedProfile.value || !validateRemarks()) return
  try {
    await updateAccountStatus(selectedProfile.value.id, selectedStatus.value, remarksToSave.value)
  } catch {
    // Error handled in store
  }
}

// PSGC cascading location service
const {
  regions: psgcRegions,
  provinces: psgcProvinces,
  cities: psgcCities,
  barangays: psgcBarangays,
  regionOptions,
  provinceOptions,
  cityOptions,
  barangayOptions,
  selectedRegion,
  selectedProvince,
  selectedCity,
  selectedBarangay,
  reset: resetPsgc,
  initialize: initPsgc,
} = usePsgc()

onMounted(() => {
  initPsgc()
})

// Sync PSGC selections with form state
watch(selectedRegion, (val) => {
  formData.value.region = val?.name ?? ''
})
watch(selectedProvince, (val) => {
  formData.value.province = val?.name ?? ''
})
watch(selectedCity, (val) => {
  formData.value.geographic = val?.name ?? ''
})
watch(selectedBarangay, (val) => {
  formData.value.barangay = val?.name ?? ''
})

const onRegionChange = (code: string) => {
  const region = psgcRegions.value.find((r: any) => r.code === code)
  if (region) selectedRegion.value = region
}

const onProvinceChange = (code: string) => {
  const province = psgcProvinces.value.find((p: any) => p.code === code)
  if (province) selectedProvince.value = province
}

const onCityChange = (code: string) => {
  const city = psgcCities.value.find((c: any) => c.code === code)
  if (city) selectedCity.value = city
}

const onBarangayChange = (code: string) => {
  const barangay = psgcBarangays.value.find((b: any) => b.code === code)
  if (barangay) selectedBarangay.value = barangay
}

const resetForm = () => {
  formData.value = {
    email: '',
    password: '',
    firstname: '',
    lastname: '',
    middlename: '',
    username: '',
    role: 'applicant',
    contact_number: '',
    gender: undefined,
    birthdate: '',
    region: '',
    province: '',
    geographic: '',
    barangay: '',
    is_pwd: false,
    is_4ps: false,
  }
  resetPsgc()
}

const handleOpenAddSheet = () => {
  resetForm()
  openAddAccountSheet()
}

// Birthdate: optional, but not in the future nor more than 100 years ago
const birthdateMin = minBirthdateIso()
const birthdateMax = todayIso()
const birthdateError = computed(() => birthdateIssue(formData.value.birthdate))

// Bot protection: once Supabase CAPTCHA is on, admin-created sign-ups need a token too
const captcha = useCaptcha()

const handleCreateAccount = async () => {
  if (!formData.value.email || !formData.value.password || !formData.value.firstname || !formData.value.lastname || !formData.value.username || !formData.value.role) {
    return
  }
  if (birthdateError.value || !captcha.isReady.value) return
  try {
    await createAccount({ ...formData.value, captchaToken: captcha.token.value ?? undefined })
    resetForm()
  } catch {
    // Error is already set in store/composable
  } finally {
    // Turnstile tokens are single-use
    captcha.reset()
  }
}
</script>

<template>
  <DefineTemplate v-slot="{ profile }">
    <DropdownMenu>
      <DropdownMenuTrigger as-child>
        <Button variant="ghost" class="h-8 w-8 p-0">
          <span class="sr-only">Open menu</span>
          <MoreHorizontal class="h-4 w-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuLabel>Actions</DropdownMenuLabel>
        <DropdownMenuItem @select="(e: Event) => { e.preventDefault(); openEditStatusModal(profile) }">
          Edit Status
        </DropdownMenuItem>
        <DropdownMenuItem @select="copyId(profile.id)">
          Copy Profile ID
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem @select="(e: Event) => { e.preventDefault(); openProfileDetails(profile) }">
          View details
        </DropdownMenuItem>
        <template v-if="canDeleteAccount(profile)">
          <DropdownMenuSeparator />
          <DropdownMenuItem variant="destructive" @select="requestDeleteAccount(profile)">
            Delete account
          </DropdownMenuItem>
        </template>
      </DropdownMenuContent>
    </DropdownMenu>
  </DefineTemplate>

  <div class="w-full min-w-0 space-y-4">
    <div class="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <h1 class="text-2xl sm:text-3xl font-bold tracking-tight">Account Management</h1>
        <p class="text-sm text-muted-foreground">
          View all user account details.
        </p>
      </div>
    </div>

    <!-- Filter & Column Visibility controls -->
    <div class="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between py-4">
      <div class="flex flex-col sm:flex-row items-center gap-2 w-full sm:w-auto flex-1 max-w-2xl">
        <Input
          class="w-full sm:max-w-xs"
          placeholder="Filter names..."
          :model-value="(table.getColumn('firstname')?.getFilterValue() as string) ?? ''"
          @update:model-value="table.getColumn('firstname')?.setFilterValue($event)"
        />

        <!-- Role Filter -->
        <SearchSelect
          :model-value="(table.getColumn('role')?.getFilterValue() as string) ?? 'all'"
          @update:model-value="(val) => table.getColumn('role')?.setFilterValue(val === 'all' ? undefined : val)"
          :options="[{ value: 'all', label: 'All Roles' }, { value: 'admin', label: 'Admin' }, { value: 'applicant', label: 'Applicant' }, { value: 'company_owner', label: 'Company Owner' }, { value: 'company_member', label: 'Company Member' }, { value: 'provincial_peso', label: 'Provincial PESO' }, { value: 'municipal_peso', label: 'Municipal PESO' }, { value: 'dole', label: 'DOLE' }]"
          placeholder="Filter by Role"
          class="w-full sm:w-40"
        />

        <!-- Status Filter -->
        <SearchSelect
          :model-value="(table.getColumn('status')?.getFilterValue() as string) ?? 'all'"
          @update:model-value="(val) => table.getColumn('status')?.setFilterValue(val === 'all' ? undefined : val)"
          :options="[{ value: 'all', label: 'All Statuses' }, { value: 'pending', label: 'Pending' }, { value: 'approved', label: 'Approved' }, { value: 'rejected', label: 'Rejected' }, { value: 'active', label: 'Active' }, { value: 'inactive', label: 'Inactive' }]"
          placeholder="Filter by Status"
          class="w-full sm:w-40"
        />
      </div>

      <div class="flex items-center gap-2">
        <DropdownMenu>
          <DropdownMenuTrigger as-child>
            <Button variant="outline">
              <span class="hidden sm:inline">Columns</span> <ChevronDown class="sm:ml-2 h-4 w-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuCheckboxItem
              v-for="column in table.getAllColumns().filter((col) => col.getCanHide())"
              :key="column.id"
              class="capitalize"
              :model-value="column.getIsVisible()"
              @update:model-value="(value) => column.toggleVisibility(!!value)"
            >
              {{ column.id }}
            </DropdownMenuCheckboxItem>
          </DropdownMenuContent>
        </DropdownMenu>
        <Button variant="outline" @click="refreshProfiles" :disabled="isLoading">
          <RefreshCw class="h-4 w-4" :class="{ 'animate-spin': isLoading }" />
          <span class="hidden sm:inline ml-2">Refresh</span>
        </Button>
        <Button
          class="bg-emerald-600 text-white hover:bg-emerald-700 dark:bg-emerald-600 dark:hover:bg-emerald-700"
          @click="handleOpenAddSheet"
        >
          <Plus class="h-4 w-4" />
          <span class="hidden sm:inline ml-2">Add new account</span>
        </Button>
      </div>
    </div>

    <div v-if="errorMessage" class="p-4 text-center text-destructive rounded border border-destructive/20 bg-destructive/10">
      {{ errorMessage }}
    </div>

    <!-- Data Table -->
    <div class="rounded-md border overflow-x-auto">
      <Table>
        <TableHeader>
          <TableRow v-for="headerGroup in table.getHeaderGroups()" :key="headerGroup.id">
            <TableHead v-for="header in headerGroup.headers" :key="header.id">
              <FlexRender
                v-if="!header.isPlaceholder"
                :render="header.column.columnDef.header"
                :props="header.getContext()"
              />
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          <template v-if="showLoadingRow">
            <TableRow>
              <TableCell :colspan="columns.length" class="h-24 text-center">
                <div class="flex items-center justify-center gap-2">
                  <RefreshCw class="h-4 w-4 animate-spin" />
                  <span>Loading profiles data...</span>
                </div>
              </TableCell>
            </TableRow>
          </template>

          <template v-else-if="table.getRowModel().rows?.length">
            <template v-for="row in table.getRowModel().rows" :key="row.id">
              <TableRow :data-state="row.getIsSelected() && 'selected'">
                <TableCell v-for="cell in row.getVisibleCells()" :key="cell.id">
                  <FlexRender :render="cell.column.columnDef.cell" :props="cell.getContext()" />
                </TableCell>
              </TableRow>
              <TableRow v-if="row.getIsExpanded()">
                <TableCell :colspan="row.getAllCells().length">
                  <pre class="text-xs p-2 bg-muted rounded overflow-x-auto">{{ JSON.stringify(row.original, null, 2) }}</pre>
                </TableCell>
              </TableRow>
            </template>
          </template>

          <TableRow v-else>
            <TableCell :colspan="columns.length" class="h-24 text-center">
              No results.
            </TableCell>
          </TableRow>
        </TableBody>
      </Table>
    </div>

    <!-- Pagination & Selection Footer -->
    <div class="flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-end sm:space-x-2 py-4">
      <div class="flex-1 text-xs sm:text-sm text-muted-foreground text-center sm:text-left">
        {{ table.getFilteredSelectedRowModel().rows.length }} of
        {{ table.getFilteredRowModel().rows.length }} row(s) selected.
      </div>
      <div class="flex justify-center sm:justify-end space-x-2">
        <Button
          variant="outline"
          size="sm"
          :disabled="!table.getCanPreviousPage()"
          @click="table.previousPage()"
        >
          Previous
        </Button>
        <Button
          variant="outline"
          size="sm"
          :disabled="!table.getCanNextPage()"
          @click="table.nextPage()"
        >
          Next
        </Button>
      </div>
    </div>

    <!-- Details Modal -->
    <Dialog :open="isDetailsOpen" @update:open="isDetailsOpen = $event">
      <DialogContent class="max-w-[95vw] sm:max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle class="flex items-center gap-2">
            Profile Account Details
          </DialogTitle>
          <DialogDescription>
            Detailed view of account record in core.profiles
          </DialogDescription>
        </DialogHeader>

        <div v-if="selectedProfile" class="space-y-6 py-2">
          <!-- Profile Picture: a Municipal PESO shows its town logo until admin uploads one -->
          <div class="space-y-3">
            <h3 class="text-sm font-semibold border-b pb-1">Profile Picture</h3>
            <div class="flex flex-col gap-4 sm:flex-row sm:items-center">
              <Avatar class="size-20 rounded-xl shrink-0 border">
                <AvatarImage v-if="shownPhotoUrl" :src="shownPhotoUrl" alt="" class="object-contain" />
                <AvatarFallback class="rounded-xl text-lg">
                  {{ (selectedProfile.firstname?.[0] ?? '') + (selectedProfile.lastname?.[0] ?? '') || '?' }}
                </AvatarFallback>
              </Avatar>
              <div class="space-y-2 min-w-0">
                <p class="text-sm text-muted-foreground">{{ photoCaption }}</p>
                <div class="flex flex-wrap gap-2">
                  <input
                    ref="accountPhotoInput"
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    class="hidden"
                    @change="onPhotoChosen"
                  >
                  <Button size="sm" variant="outline" class="cursor-pointer" :disabled="isSavingPhoto" @click="choosePhoto">
                    <Loader2 v-if="isSavingPhoto" class="size-4 animate-spin" />
                    <ImageUp v-else class="size-4" />
                    {{ uploadedPhotoUrl ? 'Change picture' : 'Upload picture' }}
                  </Button>
                  <Button
                    v-if="uploadedPhotoUrl"
                    size="sm"
                    variant="ghost"
                    class="cursor-pointer"
                    :disabled="isSavingPhoto"
                    @click="removePhoto"
                  >
                    {{ removeLabel }}
                  </Button>
                </div>
                <p class="text-xs text-muted-foreground">JPEG, PNG or WebP, up to 2 MB.</p>
              </div>
            </div>
          </div>

          <!-- Overview Section -->
          <div class="space-y-3">
            <h3 class="text-sm font-semibold border-b pb-1">Overview / Account Summary</h3>
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
              <div>
                <span class="text-muted-foreground">Full Name:</span>
                <span class="ml-2 font-medium">
                  {{ selectedProfile.firstname || '-' }} {{ selectedProfile.middlename || '' }} {{ selectedProfile.lastname || '-' }}
                </span>
              </div>
              <div>
                <span class="text-muted-foreground">Email Address:</span>
                <span class="ml-2 font-medium font-mono">{{ selectedProfile.email || 'N/A' }}</span>
              </div>
              <div>
                <span class="text-muted-foreground">Username:</span>
                <span class="ml-2 font-medium">@{{ selectedProfile.username || 'N/A' }}</span>
              </div>
              <div>
                <span class="text-muted-foreground">System Role:</span>
                <span class="ml-2 inline-flex items-center">
                  <Badge
                    :variant="getRoleBadgeVariant(selectedProfile.role)"
                    :class="['capitalize', getRoleBadgeClass(selectedProfile.role)]"
                  >
                    {{ formatRoleLabel(selectedProfile.role) }}
                  </Badge>
                </span>
              </div>
              <div>
                <span class="text-muted-foreground">Account Status:</span>
                <span class="ml-2 inline-flex items-center">
                  <Badge
                    :variant="getStatusBadgeVariant(selectedProfile.status)"
                    :class="['capitalize', getStatusBadgeClass(selectedProfile.status)]"
                  >
                    {{ selectedProfile.status || 'N/A' }}
                  </Badge>
                </span>
              </div>
            </div>
          </div>

          <!-- Personal Information -->
          <div class="space-y-3">
            <h3 class="text-sm font-semibold border-b pb-1">Personal Details</h3>
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
              <div>
                <span class="text-muted-foreground">Birthdate:</span>
                <span class="ml-2 font-medium">{{ formatDate(selectedProfile.birthdate) }}</span>
              </div>
              <div>
                <span class="text-muted-foreground">Gender:</span>
                <span class="ml-2 font-medium capitalize">{{ selectedProfile.gender || 'N/A' }}</span>
              </div>
              <div>
                <span class="text-muted-foreground">Contact Number:</span>
                <span class="ml-2 font-medium">{{ selectedProfile.contact_number || 'N/A' }}</span>
              </div>
              <div>
                <span class="text-muted-foreground">Special Status:</span>
                <div class="inline-flex gap-2 ml-2">
                  <span v-if="selectedProfile.is_pwd" class="text-xs px-2 py-0.5 rounded bg-blue-100 dark:bg-blue-900 text-blue-800 dark:text-blue-200">PWD</span>
                  <span v-if="selectedProfile.is_4ps" class="text-xs px-2 py-0.5 rounded bg-emerald-100 dark:bg-emerald-900 text-emerald-800 dark:text-emerald-200">4Ps</span>
                  <span v-if="!selectedProfile.is_pwd && !selectedProfile.is_4ps" class="text-muted-foreground">None</span>
                </div>
              </div>
            </div>
          </div>

          <!-- Location Information -->
          <div class="space-y-3">
            <h3 class="text-sm font-semibold border-b pb-1">Location / Address</h3>
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
              <div>
                <span class="text-muted-foreground">Region:</span>
                <span class="ml-2 font-medium">{{ selectedProfile.region || 'N/A' }}</span>
              </div>
              <div>
                <span class="text-muted-foreground">Province:</span>
                <span class="ml-2 font-medium">{{ selectedProfile.province || 'N/A' }}</span>
              </div>
              <div>
                <span class="text-muted-foreground">City/Municipality (Geographic):</span>
                <span class="ml-2 font-medium">{{ selectedProfile.geographic || 'N/A' }}</span>
              </div>
              <div>
                <span class="text-muted-foreground">Barangay:</span>
                <span class="ml-2 font-medium">{{ selectedProfile.barangay || 'N/A' }}</span>
              </div>
            </div>
          </div>

          <!-- System Metadata -->
          <div class="space-y-3">
            <h3 class="text-sm font-semibold border-b pb-1">System Audit Information</h3>
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
              <div>
                <span class="text-muted-foreground">Profile ID:</span>
                <p class="font-mono text-xs break-all bg-muted p-1 rounded mt-1">{{ selectedProfile.id }}</p>
              </div>
              <div>
                <span class="text-muted-foreground">Last Login:</span>
                <p class="font-medium mt-1">{{ formatDateTime(selectedProfile.last_login) }}</p>
              </div>
              <div>
                <span class="text-muted-foreground">Created At:</span>
                <p class="font-medium mt-1">{{ formatDateTime(selectedProfile.created_at) }}</p>
              </div>
              <div>
                <span class="text-muted-foreground">Updated At:</span>
                <p class="font-medium mt-1">{{ formatDateTime(selectedProfile.updated_at) }}</p>
              </div>
            </div>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" @click="isDetailsOpen = false">Close</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>

    <!-- Edit Status Modal -->
    <Dialog :open="isEditStatusOpen" @update:open="isEditStatusOpen = $event">
      <DialogContent class="max-w-[95vw] sm:max-w-md">
        <DialogHeader>
          <DialogTitle class="flex items-center gap-2">
            Edit Account Status
          </DialogTitle>
          <DialogDescription>
            Update the system account status for this user.
          </DialogDescription>
        </DialogHeader>

        <form @submit.prevent="handleUpdateStatus" class="space-y-4 py-2">
          <div v-if="selectedProfile" class="space-y-4">
            <div>
              <Label class="text-xs font-semibold text-muted-foreground uppercase">Full Name</Label>
              <p class="font-medium text-base mt-0.5">
                {{ selectedProfile.firstname || '-' }} {{ selectedProfile.middlename || '' }} {{ selectedProfile.lastname || '-' }}
              </p>
            </div>

            <div>
              <Label class="text-xs font-semibold text-muted-foreground uppercase">Current Status</Label>
              <div class="mt-1">
                <Badge
                  :variant="getStatusBadgeVariant(selectedProfile.status)"
                  :class="['capitalize', getStatusBadgeClass(selectedProfile.status)]"
                >
                  {{ selectedProfile.status || 'N/A' }}
                </Badge>
              </div>
            </div>

            <div class="space-y-2 pt-2">
              <Label for="edit-status-select">New Account Status <span class="text-destructive">*</span></Label>
              <SearchSelect
                v-model="selectedStatus"
                :options="[{ value: 'pending', label: 'Pending' }, { value: 'approved', label: 'Approved' }, { value: 'rejected', label: 'Rejected' }, { value: 'active', label: 'Active' }, { value: 'inactive', label: 'Inactive' }]"
                placeholder="Select new status"
                id="edit-status-select"
                class="w-full"
              />
            </div>

            <!-- Required for Rejected; sent to the user in their notification -->
            <div v-if="isRemarksRequired" class="space-y-2">
              <Label for="edit-status-remarks">Remarks <span class="text-destructive">*</span></Label>
              <Textarea
                id="edit-status-remarks"
                v-model="statusRemarks"
                rows="3"
                placeholder="Explain why, so the user knows what to fix"
                :aria-invalid="!!statusRemarksError"
              />
              <p v-if="statusRemarksError" class="text-sm text-destructive">{{ statusRemarksError }}</p>
            </div>
          </div>

          <DialogFooter class="pt-4">
            <Button type="button" variant="outline" @click="closeEditStatusModal" :disabled="isSubmitting">
              Cancel
            </Button>
            <Button
              type="submit"
              class="bg-emerald-600 text-white hover:bg-emerald-700 dark:bg-emerald-600 dark:hover:bg-emerald-700"
              :disabled="isSubmitting"
            >
              <Loader2 v-if="isSubmitting" class="mr-2 h-4 w-4 animate-spin" />
              {{ isSubmitting ? 'Saving...' : 'Save Changes' }}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>

    <!-- Add New Account Side Sheet -->
    <Sheet :open="isAddAccountOpen" @update:open="isAddAccountOpen = $event">
      <SheetContent class="sm:max-w-lg flex flex-col h-full p-0">
        <SheetHeader class="px-6 pt-6 pb-2 shrink-0">
          <SheetTitle class="flex items-center gap-2">
            Add New Account
          </SheetTitle>
          <SheetDescription>
            Fill out the information below to create a new profile account record.
          </SheetDescription>
        </SheetHeader>

        <form @submit.prevent="handleCreateAccount" class="contents">
          <div class="flex-1 overflow-y-auto px-6 py-4 space-y-4">
            <!-- Account Credentials -->
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div class="space-y-2">
                <Label for="add-email">Email Address <span class="text-destructive">*</span></Label>
                <Input id="add-email" type="email" v-model="formData.email" placeholder="user@example.com" required />
              </div>
              <div class="space-y-2">
                <Label for="add-password">Password <span class="text-destructive">*</span></Label>
                <Input id="add-password" type="password" v-model="formData.password" placeholder="••••••••" required />
              </div>
            </div>

            <!-- Names Grid -->
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div class="space-y-2">
                <Label for="add-firstname">First Name <span class="text-destructive">*</span></Label>
                <Input id="add-firstname" v-model="formData.firstname" placeholder="First name" required />
              </div>
              <div class="space-y-2">
                <Label for="add-lastname">Last Name <span class="text-destructive">*</span></Label>
                <Input id="add-lastname" v-model="formData.lastname" placeholder="Last name" required />
              </div>
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div class="space-y-2">
                <Label for="add-middlename">Middle Name</Label>
                <Input id="add-middlename" v-model="formData.middlename" placeholder="Middle name" />
              </div>
              <div class="space-y-2">
                <Label for="add-username">Username <span class="text-destructive">*</span></Label>
                <Input id="add-username" v-model="formData.username" placeholder="Username" required />
              </div>
            </div>

            <!-- Role & Contact -->
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div class="space-y-2">
                <Label for="add-role">System Role <span class="text-destructive">*</span></Label>
                <SearchSelect
                  v-model="formData.role"
                  :options="[{ value: 'applicant', label: 'Applicant' }, { value: 'company_owner', label: 'Company Owner' }, { value: 'company_member', label: 'Company Member' }, { value: 'municipal_peso', label: 'Municipal PESO' }, { value: 'provincial_peso', label: 'Provincial PESO' }, { value: 'dole', label: 'DOLE' }, { value: 'admin', label: 'Admin' }]"
                  placeholder="Select role"
                  id="add-role"
                  class="w-full"
                />
              </div>
              <div class="space-y-2">
                <Label for="add-contact">Contact Number</Label>
                <Input id="add-contact" v-model="formData.contact_number" placeholder="09xxxxxxxxx" />
              </div>
            </div>

            <!-- Gender & Birthdate -->
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div class="space-y-2">
                <Label for="add-gender">Gender</Label>
                <SearchSelect
                  v-model="formData.gender"
                  :options="[{ value: 'woman', label: 'Woman' }, { value: 'man', label: 'Man' }, { value: 'non_binary', label: 'Non-binary' }, { value: 'prefer_not_to_say', label: 'Prefer not to say' }, { value: 'different_identity', label: 'Different identity' }]"
                  placeholder="Select gender"
                  id="add-gender"
                  class="w-full"
                />
              </div>
              <div class="space-y-2">
                <Label for="add-birthdate">Birthdate</Label>
                <Input id="add-birthdate" type="date" v-model="formData.birthdate" :min="birthdateMin" :max="birthdateMax" :aria-invalid="!!birthdateError" />
                <p v-if="birthdateError" class="text-sm text-destructive">{{ birthdateError }}</p>
              </div>
            </div>

            <!-- Location Section -->
            <div class="space-y-3 pt-1">
              <p class="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Location / Address</p>
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div class="space-y-2">
                  <Label for="add-region">Region</Label>
                  <SearchSelect
                    :model-value="selectedRegion?.code ? String(selectedRegion.code) : undefined"
                    @update:model-value="(val) => onRegionChange(String(val))"
                    :options="regionOptions"
                    placeholder="Select region"
                    id="add-region"
                    class="w-full"
                  />
                </div>

                <div class="space-y-2">
                  <Label for="add-province">Province</Label>
                  <SearchSelect
                    :model-value="selectedProvince?.code ? String(selectedProvince.code) : undefined"
                    @update:model-value="(val) => onProvinceChange(String(val))"
                    :disabled="!selectedRegion"
                    :options="provinceOptions"
                    placeholder="Select province"
                    id="add-province"
                    class="w-full"
                  />
                </div>

                <div class="space-y-2">
                  <Label for="add-geographic">City / Municipality</Label>
                  <SearchSelect
                    :model-value="selectedCity?.code ? String(selectedCity.code) : undefined"
                    @update:model-value="(val) => onCityChange(String(val))"
                    :disabled="!selectedProvince"
                    :options="cityOptions"
                    placeholder="Select city/municipality"
                    id="add-geographic"
                    class="w-full"
                  />
                </div>

                <div class="space-y-2">
                  <Label for="add-barangay">Barangay</Label>
                  <SearchSelect
                    :model-value="selectedBarangay?.code ? String(selectedBarangay.code) : undefined"
                    @update:model-value="(val) => onBarangayChange(String(val))"
                    :disabled="!selectedCity"
                    :options="barangayOptions"
                    placeholder="Select barangay"
                    id="add-barangay"
                    class="w-full"
                  />
                </div>
              </div>
            </div>

            <!-- Special Category -->
            <div class="space-y-3 pt-1">
              <p class="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Special Category</p>
              <div class="flex flex-wrap items-center gap-4 sm:gap-6">
                <div class="flex items-center space-x-2">
                  <Checkbox id="add-is_pwd" :checked="formData.is_pwd" @update:checked="formData.is_pwd = !!$event" />
                  <Label for="add-is_pwd" class="text-sm font-normal cursor-pointer">Person with Disability (PWD)</Label>
                </div>
                <div class="flex items-center space-x-2">
                  <Checkbox id="add-is_4ps" :checked="formData.is_4ps" @update:checked="formData.is_4ps = !!$event" />
                  <Label for="add-is_4ps" class="text-sm font-normal cursor-pointer">4Ps Beneficiary</Label>
                </div>
              </div>
            </div>
          </div>

          <!-- Bot protection; renders nothing until Turnstile is configured -->
          <div v-if="captcha.isEnabled" class="px-6 pb-2">
            <CaptchaWidget :key="captcha.resetKey.value" v-model="captcha.token.value" />
          </div>

          <!-- Sticky Footer -->
          <div class="flex justify-end gap-3 border-t border-border px-6 py-4 bg-transparent shrink-0">
            <Button type="button" variant="outline" @click="closeAddAccountSheet" :disabled="isSubmitting">
              Cancel
            </Button>
            <Button
              type="submit"
              class="bg-emerald-600 text-white hover:bg-emerald-700 dark:bg-emerald-600 dark:hover:bg-emerald-700"
              :disabled="isSubmitting || !captcha.isReady.value"
            >
              <Loader2 v-if="isSubmitting" class="mr-2 h-4 w-4 animate-spin" />
              {{ isSubmitting ? 'Creating...' : 'Create Account' }}
            </Button>
          </div>
        </form>
      </SheetContent>
    </Sheet>

    <!-- Delete Account Confirmation (core.admin_delete_account, migration 069) -->
    <AlertDialog :open="accountToDelete !== null" @update:open="onDeleteDialogOpenChange">
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Delete this account?</AlertDialogTitle>
          <AlertDialogDescription>
            <strong class="font-medium text-foreground">{{ accountToDeleteName }}</strong>'s login, profile, applications
            and uploaded files will be permanently deleted.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel class="cursor-pointer" :disabled="isDeleting">Cancel</AlertDialogCancel>
          <!-- Holding is the confirmation (same as ProfileDocsUpload.vue); resetAfter lets it recover if the delete fails -->
          <HoldButton
            size="sm"
            :radius="8"
            :hold-time="2000"
            :reset-after="2000"
            :disabled="isDeleting"
            done-label="Deleting..."
            background-color="var(--muted)"
            text-color="var(--foreground)"
            fill-color="var(--destructive)"
            fill-text-color="var(--background)"
            @hold="deleteAccount"
            @tap="remindHoldToDelete"
          >
            <template #icon>
              <Trash2 class="size-4 shrink-0" />
            </template>
            <template #doneIcon>
              <Loader2 class="size-4 shrink-0 animate-spin" />
            </template>
            Hold to delete
          </HoldButton>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  </div>
</template>