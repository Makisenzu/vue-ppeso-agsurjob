import { computed, ref, watch } from 'vue'
import { usePesoScope } from '@/composables/peso/usePesoScope'
import { useReferralTargets } from '@/composables/peso/useReferralTargets'
import { isSamePersonMatch, parseApplicantAddress } from '@/helpers/peso/provincialPeso/applicantEntryHelper'
import type { DuplicateResolutionAction } from '@/types/peso/provincialPeso/applicantEntry'
import { OTHER_PROGRAM, useApplicantNewEntry } from '@/composables/peso/provincialPeso/useApplicantNewEntry'

/**
 * Everything the New Applicant Entry page (ApplicantNewEntry.vue) and its steps (NewEntry/*.vue) use:
 * the NSRP form plus the "existing applicant found" resolution, wired together once.
 */
export function useApplicantNewEntryPage(options: Parameters<typeof useApplicantNewEntry>[0]) {
  const {
    fieldErrors,
    provinceOptions,
    cityOptions,
    barangayOptions,
    educationLevelOptions,
    unemployedReasonOptions,
    resetForm,
    isPublicForm,
    isFormSubmitting,
    handleCancel,
    handleSubmit,
    duplicateMatch,
    isDuplicateModalOpen,
    pendingPayload,
    isCheckingDuplicate,
    duplicateNotice,
    reviewDuplicate,
    handleDuplicateResolution,
    steps,
    currentStep,
    currentStepTitle,
    isLastStep,
    nextStep,
    prevStep,
    goToStep,

    // PSGC
    psgcProvinces,
    psgcCities,
    psgcBarangays,
    selectedRegion,
    selectedProvince,
    selectedCity,
    selectedBarangay,
    onProvinceChange,
    onCityChange,
    onBarangayChange,

    // Step 1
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
    getCourseOptions,
    trainingOptions,
    eligibilityTitleOptions,
    isLoadingReferenceLists,
    formResetCount,
    todayMax,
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

    // Step 2
    employmentStatus,
    employmentType,
    unemployedReason,
    monthsLookingForWork,
    selfEmployedType,
    is4psBeneficiary,
    householdId4ps,
    hasDisability,
    selectedDisabilities,
    disabilityOthers,
    isOfw,
    ofwCountry,
    isFormerOfw,
    formerOfwCountry,
    formerOfwReturnDate,
    toggleDisability,
    disabilityOptions,

    // Step 3
    currentlyInSchool,
    educationalBackground,
    addEducationRow,
    removeEducationRow,

    // Step 4
    workExperiences,
    addWorkRow,
    removeWorkRow,
    vocationalTrainings,
    addVocationalRow,
    removeVocationalRow,

    // Step 5
    eligibilities,
    addEligibilityRow,
    removeEligibilityRow,
    otherSkills,
    otherSkillsSpecified,
    toggleSkillOption,
    skillOptions,
    languageProficiencies,
    addLanguage,
    removeLanguage,

    // Step 6
    preferredOccupations,
    preferredLocalLocations,
    preferredOverseasLocations,
    jobTypePreference,
    toggleJobType,
    jobTypeOptions,
    referredPrograms,
    toggleProgram,
    programOptions,
    showReferralTarget,
    referralTarget,
    referralTargetOptions,
    documentsSubmitted,
    toggleDocument,
    documentOptions,
    assessedByName,
    assessmentDate,
  } = useApplicantNewEntry(options)

  const duplicateAction = ref<DuplicateResolutionAction>('link_program')
  const duplicateProgram = ref<string>('')

  watch(
    () => duplicateMatch.value,
    (match) => {
      if (match) {
        duplicateAction.value = 'link_program'
        duplicateProgram.value = referredPrograms.value[0] || ''
      }
    }
  )

  // The match lives in another town or signed up online: staff pick the office that handles the program
  const isDuplicateOnline = computed(() => duplicateMatch.value?.existingApplicant.entered_by === 'applicant')
  const duplicateTargets = useReferralTargets({
    homeTown: () => (duplicateMatch.value ? parseApplicantAddress(duplicateMatch.value.existingApplicant.address).municipality : null),
    signedUpOnline: isDuplicateOnline,
    includeOwn: true,
  })
  const { isMunicipal } = usePesoScope()
  const showDuplicateTarget = computed(() => isMunicipal.value && (duplicateTargets.livesElsewhere.value || isDuplicateOnline.value))
  const isDuplicateReferral = computed(() => showDuplicateTarget.value && duplicateTargets.target.value !== 'own')

  /** One person has one record: a new one is offered only when the match may be someone else */
  const canCreateDuplicate = computed(() => !isSamePersonMatch(duplicateMatch.value, middleName.value))

  const canConfirmDuplicate = computed(() => duplicateAction.value !== 'link_program' || !!duplicateProgram.value)
  const confirmDuplicateLabel = computed(() => {
    if (duplicateAction.value === 'link_program' && duplicateProgram.value === OTHER_PROGRAM) return 'Use Existing Record'
    if (duplicateAction.value === 'link_program' && isDuplicateReferral.value) return 'Refer'
    if (duplicateAction.value === 'link_program') return duplicateProgram.value ? `Link to ${duplicateProgram.value}` : 'Link to Program'
    return pendingPayload.value ? 'Create New Record' : 'Continue Registration'
  })

  const confirmDuplicateResolution = () => {
    if (!duplicateMatch.value || !canConfirmDuplicate.value) return
    handleDuplicateResolution({
      action: duplicateAction.value,
      targetProgram: duplicateProgram.value,
      existingApplicantId: duplicateMatch.value.existingApplicant.id,
      target: showDuplicateTarget.value ? duplicateTargets.target.value : 'own',
    })
  }

  return {
    fieldErrors,
    provinceOptions,
    cityOptions,
    barangayOptions,
    educationLevelOptions,
    unemployedReasonOptions,
    resetForm,
    isPublicForm,
    isFormSubmitting,
    handleCancel,
    handleSubmit,
    duplicateMatch,
    isDuplicateModalOpen,
    isCheckingDuplicate,
    duplicateNotice,
    reviewDuplicate,
    handleDuplicateResolution,
    steps,
    currentStep,
    currentStepTitle,
    isLastStep,
    nextStep,
    prevStep,
    goToStep,
    psgcProvinces,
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
    getCourseOptions,
    trainingOptions,
    eligibilityTitleOptions,
    isLoadingReferenceLists,
    formResetCount,
    todayMax,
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
    employmentStatus,
    employmentType,
    unemployedReason,
    monthsLookingForWork,
    selfEmployedType,
    is4psBeneficiary,
    householdId4ps,
    hasDisability,
    selectedDisabilities,
    disabilityOthers,
    isOfw,
    ofwCountry,
    isFormerOfw,
    formerOfwCountry,
    formerOfwReturnDate,
    toggleDisability,
    disabilityOptions,
    currentlyInSchool,
    educationalBackground,
    addEducationRow,
    removeEducationRow,
    workExperiences,
    addWorkRow,
    removeWorkRow,
    vocationalTrainings,
    addVocationalRow,
    removeVocationalRow,
    eligibilities,
    addEligibilityRow,
    removeEligibilityRow,
    otherSkills,
    otherSkillsSpecified,
    toggleSkillOption,
    skillOptions,
    languageProficiencies,
    addLanguage,
    removeLanguage,
    preferredOccupations,
    preferredLocalLocations,
    preferredOverseasLocations,
    jobTypePreference,
    toggleJobType,
    jobTypeOptions,
    referredPrograms,
    toggleProgram,
    programOptions,
    showReferralTarget,
    referralTarget,
    referralTargetOptions,
    documentsSubmitted,
    toggleDocument,
    documentOptions,
    assessedByName,
    assessmentDate,
    duplicateAction,
    duplicateProgram,
    confirmDuplicateResolution,
    canConfirmDuplicate,
    confirmDuplicateLabel,
    isDuplicateReferral,
    showDuplicateTarget,
    canCreateDuplicate,
    duplicateTarget: duplicateTargets.target,
    duplicateTargetOptions: duplicateTargets.options,
  }
}
