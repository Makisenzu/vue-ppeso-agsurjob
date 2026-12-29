import type { RouteRecordRaw } from 'vue-router'
const ProvincialPesoLayout = () => import('@/layouts/ProvincialPesoLayout.vue')
const MunicipalPesoLayout = () => import('@/layouts/MunicipalPesoLayout.vue')
const PPESODashboard = () => import('@/components/peso/ProvincialPeso/PpesoHome.vue')
const GipDashboard = () => import('@/components/peso/ProvincialPeso/ESMDD/GIP/GipDashboard.vue')
const SPESDashboard = () => import('@/components/peso/ProvincialPeso/ESMDD/SPES/SPESDashboard.vue')
const TupadDashboard = () => import('@/components/peso/ProvincialPeso/ESMDD/TUPAD/TupadDashboard.vue')
const FnplpDashboard = () => import('@/components/peso/ProvincialPeso/ESMDD/FNPLP/FnplpDashboard.vue')
const RecruitmentActivity = () => import('@/components/peso/ProvincialPeso/ESMDD/RecruitmentActivity/RecruitmentActivity.vue')

type PesoPrefix = 'provincial-peso' | 'municipal-peso'
type PesoRole = 'provincial_peso' | 'municipal_peso'

/**
 * Companies pages (breadcrumb hierarchy: Registered Companies > Add / Edit / Links / NSRP Form 2 / Review).
 * Provincial PESO sees every company, a Municipal PESO those in its town, from its link or entered by it (184).
 */
const companyRoutes = (P: PesoPrefix, R: PesoRole): RouteRecordRaw => {
  const list = `${P}-registered-companies`
  return {
    path: 'registered-companies',
    meta: { breadcrumb: 'Registered Companies', breadcrumbTo: { name: list } },
    children: [
      {
        path: '',
        name: list,
        component: () => import('@/components/peso/ProvincialPeso/ESMDD/RegisteredCompanies/RegisteredCompanies.vue'),
        meta: { breadcrumb: false, requiresAuth: true, role: R },
      },
      {
        path: 'new',
        name: `${list}-new`,
        component: () => import('@/components/peso/ProvincialPeso/ESMDD/RegisteredCompanies/CompanyForm.vue'),
        meta: { breadcrumb: 'Add Company', requiresAuth: true, role: R },
      },
      {
        path: 'edit/:establishmentId',
        name: `${list}-edit`,
        component: () => import('@/components/peso/ProvincialPeso/ESMDD/RegisteredCompanies/CompanyForm.vue'),
        meta: { breadcrumb: 'Edit', requiresAuth: true, role: R },
      },
      // Links companies register through, and the forms sent without an account
      {
        path: 'links',
        meta: { breadcrumb: 'Company Links', breadcrumbTo: { name: `${list}-links` } },
        children: [
          {
            path: '',
            name: `${list}-links`,
            component: () => import('@/components/peso/ProvincialPeso/Common/RegistrationLinks/RegistrationLinks.vue'),
            props: { kind: 'company' },
            meta: { breadcrumb: false, requiresAuth: true, role: R },
          },
          {
            path: 'forms',
            name: `${list}-links-forms`,
            component: () => import('@/components/peso/ProvincialPeso/ESMDD/RegisteredCompanies/CompanyLinkForms.vue'),
            meta: { breadcrumb: 'Submitted Forms', requiresAuth: true, role: R },
          },
          {
            path: 'forms/:submissionId',
            name: `${list}-links-form`,
            component: () => import('@/components/peso/ProvincialPeso/ESMDD/RegisteredCompanies/CompanyLinkFormReview.vue'),
            meta: { breadcrumb: 'Review', requiresAuth: true, role: R },
          },
        ],
      },
      {
        path: 'nsrp-form-2',
        meta: { breadcrumb: 'NSRP Form 2', breadcrumbTo: { name: `${list}-form2` } },
        children: [
          {
            path: '',
            name: `${list}-form2`,
            component: () => import('@/components/peso/ProvincialPeso/Common/NsrpForm2/NsrpForm2Employers.vue'),
            meta: { breadcrumb: false, requiresAuth: true, role: R },
          },
          {
            path: 'generate',
            name: `${list}-form2-generate`,
            component: () => import('@/components/peso/ProvincialPeso/Common/NsrpForm2/NsrpForm2Generate.vue'),
            meta: { requiresAuth: true, role: R, breadcrumb: 'Generate' },
          },
        ],
      },
      // Last: every other path of the group is declared before it
      {
        path: ':companyId',
        name: `${list}-review`,
        component: () => import('@/components/peso/ProvincialPeso/ESMDD/RegisteredCompanies/RegisteredCompanyReview.vue'),
        meta: { breadcrumb: 'Review', requiresAuth: true, role: R },
      },
    ],
  }
}

/**
 * Job Fair pages (breadcrumb hierarchy: Job Fair > Participants > Vacancies). Provincial and Municipal PESO
 * share them under their own prefix (migration 148: a Municipal PESO runs its own town's job fairs).
 */
const jobFairRoutes = (P: PesoPrefix, R: PesoRole): RouteRecordRaw => ({
  path: 'job-fair',
  meta: { breadcrumb: 'Job Fair', breadcrumbTo: { name: `${P}-job-fair` } },
  children: [
    {
      path: '',
      name: `${P}-job-fair`,
      component: () => import('@/components/peso/ProvincialPeso/ESMDD/JobFair/JobFair.vue'),
      meta: { breadcrumb: false, requiresAuth: true, role: R },
    },
    {
      path: ':jobFairId',
      meta: { breadcrumb: 'Employers', breadcrumbTo: { name: `${P}-job-fair-participants` } },
      children: [
        {
          path: '',
          name: `${P}-job-fair-participants`,
          component: () => import('@/components/peso/ProvincialPeso/ESMDD/JobFair/JobFairParticipants.vue'),
          meta: { breadcrumb: false, requiresAuth: true, role: R },
        },
        // Add / edit forms are pages, not modals (DESIGN.md 5.1); one page serves both modes
        {
          path: 'employers/new',
          name: `${P}-job-fair-employer-new`,
          component: () => import('@/components/peso/ProvincialPeso/ESMDD/JobFair/JobFairEmployerForm.vue'),
          meta: { requiresAuth: true, role: R, breadcrumb: 'Add Employer' },
        },
        {
          path: 'attendees/new',
          name: `${P}-job-fair-attendee-new`,
          component: () => import('@/components/peso/ProvincialPeso/ESMDD/JobFair/JobFairAttendeeForm.vue'),
          meta: { requiresAuth: true, role: R, breadcrumb: 'Add Attendee' },
        },
        {
          path: 'attendees/:attendeeId/edit',
          name: `${P}-job-fair-attendee-edit`,
          component: () => import('@/components/peso/ProvincialPeso/ESMDD/JobFair/JobFairAttendeeForm.vue'),
          meta: { requiresAuth: true, role: R, breadcrumb: 'Edit Attendee' },
        },
        {
          path: 'hires/new',
          name: `${P}-job-fair-hire-new`,
          component: () => import('@/components/peso/ProvincialPeso/ESMDD/JobFair/JobFairHireForm.vue'),
          meta: { requiresAuth: true, role: R, breadcrumb: 'Record Hire' },
        },
        {
          path: 'hires/:hireId/edit',
          name: `${P}-job-fair-hire-edit`,
          component: () => import('@/components/peso/ProvincialPeso/ESMDD/JobFair/JobFairHireForm.vue'),
          meta: { requiresAuth: true, role: R, breadcrumb: 'Edit Hire' },
        },
        {
          path: 'participants/:participantId',
          meta: { breadcrumb: 'Vacancies', breadcrumbTo: { name: `${P}-job-fair-participant-vacancies` } },
          children: [
            {
              path: '',
              name: `${P}-job-fair-participant-vacancies`,
              component: () => import('@/components/peso/ProvincialPeso/ESMDD/JobFair/JobFairParticipantVacancies.vue'),
              meta: { breadcrumb: false, requiresAuth: true, role: R },
            },
            {
              path: 'edit',
              name: `${P}-job-fair-employer-edit`,
              component: () => import('@/components/peso/ProvincialPeso/ESMDD/JobFair/JobFairEmployerForm.vue'),
              meta: { requiresAuth: true, role: R, breadcrumb: 'Edit Employer' },
            },
            {
              path: 'vacancies/new',
              name: `${P}-job-fair-vacancy-new`,
              component: () => import('@/components/peso/ProvincialPeso/ESMDD/JobFair/JobFairVacancyForm.vue'),
              meta: { requiresAuth: true, role: R, breadcrumb: 'Add Vacancy' },
            },
            {
              path: 'vacancies/:vacancyId/edit',
              name: `${P}-job-fair-vacancy-edit`,
              component: () => import('@/components/peso/ProvincialPeso/ESMDD/JobFair/JobFairVacancyForm.vue'),
              meta: { requiresAuth: true, role: R, breadcrumb: 'Edit Vacancy' },
            },
            {
              // One vacancy's full details (DESIGN.md 5.1: a page, not a modal)
              path: 'vacancies/:vacancyId',
              name: `${P}-job-fair-vacancy`,
              component: () => import('@/components/peso/ProvincialPeso/ESMDD/JobFair/JobFairVacancyDetails.vue'),
              meta: { requiresAuth: true, role: R, breadcrumb: 'Vacancy' },
            },
          ],
        },
      ],
    },
  ],
})

/** TUPAD pages (breadcrumb hierarchy: TUPAD > Applicants | Batch), shared the same way (migration 148) */
const tupadRoutes = (P: PesoPrefix, R: PesoRole): RouteRecordRaw => ({
  path: 'tupad',
  meta: { breadcrumb: 'TUPAD', breadcrumbTo: { name: `${P}-tupad` } },
  children: [
    {
      path: '',
      name: `${P}-tupad`,
      component: TupadDashboard,
      meta: { breadcrumb: false, requiresAuth: true, role: R },
    },
    {
      path: 'applicants',
      name: `${P}-tupad-applicants`,
      component: () => import('@/components/peso/ProvincialPeso/ESMDD/TUPAD/TupadApplicants.vue'),
      meta: { requiresAuth: true, role: R, breadcrumb: 'Applicants' },
    },
    {
      path: 'batches/:id',
      name: `${P}-tupad-batch-details`,
      component: () => import('@/components/peso/ProvincialPeso/ESMDD/TUPAD/TupadBatchDetails.vue'),
      meta: { requiresAuth: true, role: R, breadcrumb: 'Batch' },
    },
  ],
})

/** Skills Training pages (Trainings Conducted; each office sees only its own trainings, migration 156), shared by both offices like Job Fair.
 * Breadcrumbs: Skills Training > Training Details */
const skillsTrainingRoutes = (P: PesoPrefix, R: PesoRole): RouteRecordRaw => ({
  path: 'skills-training',
  meta: { breadcrumb: 'Skills Training', breadcrumbTo: { name: `${P}-skills-training` } },
  children: [
    // Trainings Conducted: the module's main page
    {
      path: '',
      name: `${P}-skills-training`,
      component: () => import('@/components/peso/ProvincialPeso/SDD/SkillsTraining/SkillsTrainings.vue'),
      meta: { breadcrumb: false, requiresAuth: true, role: R },
    },
    // Declared before ':id' so "recommendations" is not read as a training id
    {
      path: 'recommendations',
      name: `${P}-training-recommendations`,
      component: () => import('@/components/peso/ProvincialPeso/SDD/SkillsTraining/TrainingRecommendations.vue'),
      meta: { breadcrumb: 'Recommended Trainings', requiresAuth: true, role: R },
    },
    // A training's page, with the bulk Update Status page under it: Training Details > Update Status
    {
      path: ':id',
      meta: { breadcrumb: 'Training Details', breadcrumbTo: { name: `${P}-skills-training-details` } },
      children: [
        {
          path: '',
          name: `${P}-skills-training-details`,
          component: () => import('@/components/peso/ProvincialPeso/SDD/SkillsTraining/SkillsTrainingDetails.vue'),
          meta: { breadcrumb: false, requiresAuth: true, role: R },
        },
        // The selected participants at once (?ids=a,b,c); one participant is a Sheet on the training's page
        {
          path: 'update-status',
          name: `${P}-skills-training-bulk-status`,
          component: () => import('@/components/peso/ProvincialPeso/SDD/SkillsTraining/SkillsTrainingBulkStatus.vue'),
          meta: { requiresAuth: true, role: R, breadcrumb: 'Update Status' },
        },
      ],
    },
  ],
})

/** Free Wellness Services pages (each office sees only its own services, migration 156), shared by both offices like Job Fair.
 * Breadcrumbs: Free Wellness Services > Demonstrators | Service Details */
const wellnessRoutes = (P: PesoPrefix, R: PesoRole): RouteRecordRaw => ({
  path: 'wellness-services',
  meta: { breadcrumb: 'Free Wellness Services', breadcrumbTo: { name: `${P}-wellness-services` } },
  children: [
    {
      path: '',
      name: `${P}-wellness-services`,
      component: () => import('@/components/peso/ProvincialPeso/SDD/Wellness/WellnessServices.vue'),
      meta: { breadcrumb: false, requiresAuth: true, role: R },
    },
    // Declared before ':id' so "new" and "demonstrators" are not read as a service id
    {
      path: 'new',
      name: `${P}-wellness-service-new`,
      component: () => import('@/components/peso/ProvincialPeso/SDD/Wellness/WellnessServiceCreate.vue'),
      meta: { breadcrumb: 'Add Wellness Service', requiresAuth: true, role: R },
    },
    {
      path: 'demonstrators',
      name: `${P}-wellness-demonstrators`,
      component: () => import('@/components/peso/ProvincialPeso/SDD/Wellness/WellnessDemonstrators.vue'),
      meta: { breadcrumb: 'Demonstrators', requiresAuth: true, role: R },
    },
    {
      path: ':id',
      name: `${P}-wellness-service-details`,
      component: () => import('@/components/peso/ProvincialPeso/SDD/Wellness/WellnessServiceDetails.vue'),
      meta: { breadcrumb: 'Service Details', requiresAuth: true, role: R },
    },
  ],
})

/** GIP pages (each office sees only its own applicants and interns, migration 156), shared by both offices like Job Fair.
 * Breadcrumbs: GIP > Details > Deploy Intern | Appointments | Intern Details > Renew Appointment / GIP > Applicants > Applicant Details / Priority Ranking */
const gipRoutes = (P: PesoPrefix, R: PesoRole): RouteRecordRaw => ({
  path: 'gip',
  meta: { breadcrumb: 'GIP', breadcrumbTo: { name: `${P}-gip` } },
  children: [
    {
      path: '',
      name: `${P}-gip`,
      component: GipDashboard,
      meta: { breadcrumb: false, requiresAuth: true, role: R },
    },
    {
      path: 'details',
      meta: { breadcrumb: 'Details', breadcrumbTo: { name: `${P}-gip-details` } },
      children: [
        {
          path: '',
          name: `${P}-gip-details`,
          component: () => import('@/components/peso/ProvincialPeso/ESMDD/GIP/GipDetails.vue'),
          meta: { breadcrumb: false, requiresAuth: true, role: R },
        },
        {
          path: 'deploy',
          name: `${P}-gip-add`,
          component: () => import('@/components/peso/ProvincialPeso/ESMDD/GIP/GipAddIntern.vue'),
          meta: { requiresAuth: true, role: R, breadcrumb: 'Deploy Intern' },
        },
        // Saved Appointment Records (View Appointments): Details > Appointments
        {
          path: 'appointments',
          name: `${P}-gip-appointments`,
          component: () => import('@/components/peso/ProvincialPeso/ESMDD/GIP/GipAppointmentRecords.vue'),
          meta: { requiresAuth: true, role: R, breadcrumb: 'Appointments' },
        },
        // An intern's own page (view + edit), with renewal under it: Details > Intern Details > Renew Appointment
        {
          path: ':id',
          meta: { breadcrumb: 'Intern Details', breadcrumbTo: { name: `${P}-gip-intern` } },
          children: [
            {
              path: '',
              name: `${P}-gip-intern`,
              component: () => import('@/components/peso/ProvincialPeso/ESMDD/GIP/GipInternDetails.vue'),
              meta: { breadcrumb: false, requiresAuth: true, role: R },
            },
            {
              path: 'renew',
              name: `${P}-gip-renew`,
              component: () => import('@/components/peso/ProvincialPeso/ESMDD/GIP/GipRenewAppointment.vue'),
              meta: { requiresAuth: true, role: R, breadcrumb: 'Renew Appointment' },
            },
          ],
        },
      ],
    },
    {
      path: 'applicants',
      meta: { breadcrumb: 'Applicants', breadcrumbTo: { name: `${P}-gip-applicants` } },
      children: [
        {
          path: '',
          name: `${P}-gip-applicants`,
          component: () => import('@/components/peso/ProvincialPeso/ESMDD/GIP/GipApplicants.vue'),
          meta: { breadcrumb: false, requiresAuth: true, role: R },
        },
        {
          path: 'priority',
          name: `${P}-gip-priority`,
          component: () => import('@/components/peso/ProvincialPeso/ESMDD/GIP/GipPriorityApplicants.vue'),
          meta: { requiresAuth: true, role: R, breadcrumb: 'Priority Ranking' },
        },
        {
          path: ':id',
          name: `${P}-gip-applicant-details`,
          component: () => import('@/components/peso/ProvincialPeso/ESMDD/GIP/GipApplicants.vue'),
          meta: { requiresAuth: true, role: R, breadcrumb: 'Applicant Details' },
        },
      ],
    },
  ],
})

/** SPES pages (each office sees only its own applicants; a town works within its slots, migration 156), shared by both offices like Job Fair.
 * Breadcrumbs: SPES > Applicants > New Applicant / Details; Provincial PESO also has SPES > Town Slots */
const spesRoutes = (P: PesoPrefix, R: PesoRole): RouteRecordRaw => ({
  path: 'spes',
  meta: { breadcrumb: 'SPES', breadcrumbTo: { name: `${P}-spes` } },
  children: [
    {
      path: '',
      name: `${P}-spes`,
      component: SPESDashboard,
      meta: { breadcrumb: false, requiresAuth: true, role: R },
    },
    {
      path: 'applicants',
      meta: { breadcrumb: 'Applicants', breadcrumbTo: { name: `${P}-spes-applicants` } },
      children: [
        {
          path: '',
          name: `${P}-spes-applicants`,
          component: () => import('@/components/peso/ProvincialPeso/ESMDD/SPES/SpesApplicants.vue'),
          meta: { breadcrumb: false, requiresAuth: true, role: R },
        },
        {
          path: 'new',
          name: `${P}-spes-applicants-new`,
          component: () => import('@/components/peso/ProvincialPeso/ESMDD/SPES/SpesEntryForm.vue'),
          meta: { requiresAuth: true, role: R, breadcrumb: 'New Applicant' },
        },
        {
          path: ':id',
          name: `${P}-spes-applicants-details`,
          component: () => import('@/components/peso/ProvincialPeso/ESMDD/SPES/SpesEntryForm.vue'),
          meta: { requiresAuth: true, role: R, breadcrumb: 'Details' },
        },
      ],
    },
    // Provincial PESO grants towns SPES slots (counts only); a town sets its own on its SPES page
    ...(P === 'provincial-peso'
      ? [
          {
            path: 'town-slots',
            name: `${P}-spes-town-slots`,
            component: () => import('@/components/peso/ProvincialPeso/ESMDD/SPES/SpesTownSlots.vue'),
            meta: { requiresAuth: true, role: R, breadcrumb: 'Town Slots' },
          },
        ]
      : []),
  ],
})

/** Recruitment Activity pages, LRA / SRA (each office sees only its own activities, migration 156), shared by both offices like Job Fair.
 * Breadcrumbs: Recruitment Activity > Details */
const recruitmentActivityRoutes = (P: PesoPrefix, R: PesoRole): RouteRecordRaw => ({
  path: 'recruitment-activity',
  meta: { breadcrumb: 'Recruitment Activity', breadcrumbTo: { name: `${P}-recruitment-activity` } },
  children: [
    {
      path: '',
      name: `${P}-recruitment-activity`,
      component: RecruitmentActivity,
      meta: { breadcrumb: false, requiresAuth: true, role: R },
    },
    {
      path: ':activityId',
      name: `${P}-recruitment-activity-details`,
      component: () => import('@/components/peso/ProvincialPeso/ESMDD/RecruitmentActivity/RecruitmentActivityDetails.vue'),
      meta: { requiresAuth: true, role: R, breadcrumb: 'Details' },
    },
  ],
})

export const pesoRoutes: RouteRecordRaw[] = [
  {
    path: '/provincial-peso',
    component: ProvincialPesoLayout,
    meta: { breadcrumb: false, requiresAuth: true, role: 'provincial_peso' },
    children: [
      {
        path: 'account',
        name: 'provincial-peso-account',
        component: () => import('@/components/peso/Account/PesoAccount.vue'),
        meta: { requiresAuth: true, role: 'provincial_peso', breadcrumb: 'Account' },
      },
      {
        path: 'notifications',
        name: 'provincial-peso-notifications',
        component: () => import('@/components/NotificationCenter.vue'),
        meta: { breadcrumb: 'Notifications' },
      },
      {
        path: 'dashboard',
        name: 'provincial-peso-dashboard',
        component: PPESODashboard,
        meta: { breadcrumb: 'Dashboard' },
      },
      {
        path: 'skill-list',
        name: 'provincial-peso-skill-list',
        component: () => import('@/components/peso/ProvincialPeso/Common/SkillList/SkillList.vue'),
        meta: { breadcrumb: 'Skill List' },
      },
      {
        path: 'skills-repository',
        meta: { breadcrumb: 'Skill Tagging', breadcrumbTo: { name: 'provincial-peso-skills-repository' } },
        children: [
          {
            path: '',
            name: 'provincial-peso-skills-repository',
            component: () => import('@/components/peso/ProvincialPeso/Common/SkillRepository/SkillRepository.vue'),
            meta: { breadcrumb: false, requiresAuth: true, role: 'provincial_peso' },
          },
          // Declared before ':id' so "demand" is not read as a municipality
          {
            path: 'demand',
            meta: { breadcrumb: 'Skills Demand', breadcrumbTo: { name: 'provincial-peso-skills-demand' } },
            children: [
              {
                path: '',
                name: 'provincial-peso-skills-demand',
                component: () => import('@/components/peso/ProvincialPeso/SDD/SkillsTraining/SkillsDemand.vue'),
                meta: { breadcrumb: false, requiresAuth: true, role: 'provincial_peso' },
              },
              // One skill: who has it, the vacancies that need it, the trainings conducted for it
              {
                path: ':skillId(\\d+)',
                name: 'provincial-peso-skills-demand-skill',
                component: () => import('@/components/peso/ProvincialPeso/SDD/SkillsTraining/SkillsDemandSkill.vue'),
                meta: { requiresAuth: true, role: 'provincial_peso', breadcrumb: 'Skill Details' },
              },
              // One course: each municipality's demand and supply, and the jobseekers who have it
              {
                path: 'course/:courseKey',
                name: 'provincial-peso-skills-demand-course',
                component: () => import('@/components/peso/ProvincialPeso/SDD/SkillsTraining/SkillsDemandCourse.vue'),
                meta: { requiresAuth: true, role: 'provincial_peso', breadcrumb: 'Course Details' },
              },
            ],
          },
          {
            path: ':id',
            name: 'provincial-peso-skills-repository-details',
            component: () => import('@/components/peso/ProvincialPeso/Common/SkillRepository/MunicipalitySkillData.vue'),
            meta: { breadcrumb: 'Municipality Skills', requiresAuth: true, role: 'provincial_peso' },
          },
        ],
      },
      jobFairRoutes('provincial-peso', 'provincial_peso'),
      tupadRoutes('provincial-peso', 'provincial_peso'),
      skillsTrainingRoutes('provincial-peso', 'provincial_peso'),
      wellnessRoutes('provincial-peso', 'provincial_peso'),
      gipRoutes('provincial-peso', 'provincial_peso'),
      spesRoutes('provincial-peso', 'provincial_peso'),
      recruitmentActivityRoutes('provincial-peso', 'provincial_peso'),
      {
        path: 'fnplp',
        name: 'provincial-peso-fnplp',
        component: FnplpDashboard,
        meta: { requiresAuth: true, role: 'provincial_peso', breadcrumb: 'FNPLP / OFW' }
      },
      // ─── Site Contents: landing page carousel (system.site_contents, migration 046) ───
      // Overview table, then one reusable manage page per section (breadcrumb: Site Contents > Manage)
      {
        path: 'site-contents',
        meta: { breadcrumb: 'Site Contents', breadcrumbTo: { name: 'provincial-peso-site-contents' } },
        children: [
          {
            path: '',
            name: 'provincial-peso-site-contents',
            component: () => import('@/components/peso/ProvincialPeso/Administrative/SiteContents/SiteContents.vue'),
            meta: { breadcrumb: false, requiresAuth: true, role: 'provincial_peso' },
          },
          {
            path: ':section',
            name: 'provincial-peso-site-content-section',
            component: () => import('@/components/peso/ProvincialPeso/Administrative/SiteContents/SiteContentSectionPage.vue'),
            meta: { requiresAuth: true, role: 'provincial_peso', breadcrumb: 'Manage' },
          },
        ],
      },
      // Publications of the Administrative Support Unit: the News & Updates posts (migration 136), moved out of
      // Site Contents; posts open on their own form pages
      {
        path: 'publications',
        meta: { breadcrumb: 'Publications', breadcrumbTo: { name: 'provincial-peso-publications' } },
        children: [
          {
            path: '',
            name: 'provincial-peso-publications',
            component: () => import('@/components/peso/ProvincialPeso/Administrative/Publications/Publications.vue'),
            meta: { breadcrumb: false, requiresAuth: true, role: 'provincial_peso' },
          },
          {
            path: 'news/new',
            name: 'provincial-peso-news-post-new',
            component: () => import('@/components/peso/ProvincialPeso/Administrative/Publications/NewsPostForm.vue'),
            meta: { requiresAuth: true, role: 'provincial_peso', breadcrumb: 'New Post' },
          },
          {
            path: 'news/:postId/edit',
            name: 'provincial-peso-news-post-edit',
            component: () => import('@/components/peso/ProvincialPeso/Administrative/Publications/NewsPostForm.vue'),
            meta: { requiresAuth: true, role: 'provincial_peso', breadcrumb: 'Edit Post' },
          },
        ],
      },
      // Organizational chart of the public Organizational Structure page (moved out of Site Contents)
      {
        path: 'organizational-chart',
        name: 'provincial-peso-organizational-chart',
        component: () => import('@/components/peso/ProvincialPeso/Administrative/OrganizationalChart/OrganizationalChart.vue'),
        meta: { requiresAuth: true, role: 'provincial_peso', breadcrumb: 'Organizational Chart' },
      },
      companyRoutes('provincial-peso', 'provincial_peso'),
      // ─── Applicant Entry (nested group for breadcrumb hierarchy: Entry of Applicants > Details / New) ───
      {
        path: 'entry',
        meta: { breadcrumb: 'Entry of Applicants', breadcrumbTo: { name: 'provincial-peso-entry' } },
        children: [
          {
            path: '',
            name: 'provincial-peso-entry',
            component: () => import('@/components/peso/ProvincialPeso/Common/ApplicantEntry.vue'),
            meta: { breadcrumb: false, requiresAuth: true, role: 'provincial_peso' },
          },
          {
            path: 'new',
            name: 'provincial-peso-entry-new',
            component: () => import('@/components/peso/ProvincialPeso/Common/ApplicantNewEntry.vue'),
            meta: { requiresAuth: true, role: 'provincial_peso', breadcrumb: 'New Entry' },
          },
          // Registration links (migration 170): jobseekers without an account send the NSRP form; the office reviews it
          {
            path: 'links',
            meta: { breadcrumb: 'Registration Links', breadcrumbTo: { name: 'provincial-peso-entry-links' } },
            children: [
              {
                path: '',
                name: 'provincial-peso-entry-links',
                component: () => import('@/components/peso/ProvincialPeso/Common/RegistrationLinks/RegistrationLinks.vue'),
                meta: { breadcrumb: false, requiresAuth: true, role: 'provincial_peso' },
              },
              {
                path: 'forms',
                name: 'provincial-peso-entry-links-forms',
                component: () => import('@/components/peso/ProvincialPeso/Common/RegistrationLinks/RegistrationSubmissions.vue'),
                meta: { requiresAuth: true, role: 'provincial_peso', breadcrumb: 'Submitted Forms' },
              },
              {
                path: 'forms/:submissionId',
                name: 'provincial-peso-entry-links-form',
                component: () => import('@/components/peso/ProvincialPeso/Common/RegistrationLinks/RegistrationSubmissionReview.vue'),
                meta: { requiresAuth: true, role: 'provincial_peso', breadcrumb: 'Review' },
              },
            ],
          },
          {
            path: ':id',
            name: 'provincial-peso-entry-details',
            component: () => import('@/components/peso/ProvincialPeso/Common/ApplicantNsrpDetails.vue'),
            meta: { requiresAuth: true, role: 'provincial_peso', breadcrumb: 'Details' },
          },
        ],
      },
      // Jobseekers the PESO offices refer to each other (migration 198)
      {
        path: 'referrals',
        name: 'provincial-peso-referrals',
        component: () => import('@/components/peso/ProvincialPeso/Common/Referrals/PesoReferrals.vue'),
        meta: { requiresAuth: true, role: 'provincial_peso', breadcrumb: 'Referrals' },
      },
      // Every office's GIP, SPES and TUPAD applications, view only (migration 200)
      {
        path: 'program-applications',
        name: 'provincial-peso-program-applications',
        component: () => import('@/components/peso/ProvincialPeso/Common/ProgramApplications/ProgramApplications.vue'),
        meta: { requiresAuth: true, role: 'provincial_peso', breadcrumb: 'Program Applications' },
      },
      // Reports catalog (reportCatalog.ts); each report opens its own generate page
      {
        path: 'reports',
        meta: { breadcrumb: 'Reports', breadcrumbTo: { name: 'provincial-peso-reports' } },
        children: [
          {
            path: '',
            name: 'provincial-peso-reports',
            component: () => import('@/components/peso/ProvincialPeso/Common/Reports/PesoReports.vue'),
            meta: { breadcrumb: false, requiresAuth: true, role: 'provincial_peso' },
          },
          {
            path: ':reportId',
            name: 'provincial-peso-reports-generate',
            component: () => import('@/components/peso/ProvincialPeso/Common/Reports/PesoReportGenerate.vue'),
            meta: { requiresAuth: true, role: 'provincial_peso', breadcrumb: 'Generate Report' },
          },
        ],
      },
    ]
  },
  // ─── Municipal PESO: Provincial PESO's pages for one town (migration 125 scopes the rows) ───
  // Shared pages link with usePesoScope().pesoRoute(), so 'provincial-peso-x' needs a 'municipal-peso-x' here.
  {
    path: '/municipal-peso',
    component: MunicipalPesoLayout,
    meta: { breadcrumb: false, requiresAuth: true, role: 'municipal_peso' },
    children: [
      {
        path: 'dashboard',
        name: 'municipal-peso-dashboard',
        component: () => import('@/components/peso/MunicipalPeso/MunicipalDashboard.vue'),
        meta: { breadcrumb: 'Dashboard' },
      },
      {
        path: 'account',
        name: 'municipal-peso-account',
        component: () => import('@/components/peso/Account/PesoAccount.vue'),
        meta: { requiresAuth: true, role: 'municipal_peso', breadcrumb: 'Account' },
      },
      {
        path: 'notifications',
        name: 'municipal-peso-notifications',
        component: () => import('@/components/NotificationCenter.vue'),
        meta: { breadcrumb: 'Notifications' },
      },
      {
        path: 'entry',
        meta: { breadcrumb: 'Jobseekers', breadcrumbTo: { name: 'municipal-peso-entry' } },
        children: [
          {
            path: '',
            name: 'municipal-peso-entry',
            component: () => import('@/components/peso/ProvincialPeso/Common/ApplicantEntry.vue'),
            meta: { breadcrumb: false, requiresAuth: true, role: 'municipal_peso' },
          },
          {
            path: 'new',
            name: 'municipal-peso-entry-new',
            component: () => import('@/components/peso/ProvincialPeso/Common/ApplicantNewEntry.vue'),
            meta: { requiresAuth: true, role: 'municipal_peso', breadcrumb: 'New Entry' },
          },
          // Registration links (migration 170): jobseekers without an account send the NSRP form; the office reviews it
          {
            path: 'links',
            meta: { breadcrumb: 'Registration Links', breadcrumbTo: { name: 'municipal-peso-entry-links' } },
            children: [
              {
                path: '',
                name: 'municipal-peso-entry-links',
                component: () => import('@/components/peso/ProvincialPeso/Common/RegistrationLinks/RegistrationLinks.vue'),
                meta: { breadcrumb: false, requiresAuth: true, role: 'municipal_peso' },
              },
              {
                path: 'forms',
                name: 'municipal-peso-entry-links-forms',
                component: () => import('@/components/peso/ProvincialPeso/Common/RegistrationLinks/RegistrationSubmissions.vue'),
                meta: { requiresAuth: true, role: 'municipal_peso', breadcrumb: 'Submitted Forms' },
              },
              {
                path: 'forms/:submissionId',
                name: 'municipal-peso-entry-links-form',
                component: () => import('@/components/peso/ProvincialPeso/Common/RegistrationLinks/RegistrationSubmissionReview.vue'),
                meta: { requiresAuth: true, role: 'municipal_peso', breadcrumb: 'Review' },
              },
            ],
          },
          {
            path: ':id',
            name: 'municipal-peso-entry-details',
            component: () => import('@/components/peso/ProvincialPeso/Common/ApplicantNsrpDetails.vue'),
            meta: { requiresAuth: true, role: 'municipal_peso', breadcrumb: 'Details' },
          },
        ],
      },
      // The town's own skill page (Provincial PESO's is one municipality of the province list)
      {
        path: 'skills-repository',
        name: 'municipal-peso-skills-repository',
        component: () => import('@/components/peso/ProvincialPeso/Common/SkillRepository/MunicipalitySkillData.vue'),
        meta: { requiresAuth: true, role: 'municipal_peso', breadcrumb: 'Skill Tagging' },
      },
      // The town's barangays on a map: applicants, terrain and top skills per barangay
      {
        path: 'skill-mapping',
        name: 'municipal-peso-skill-mapping',
        component: () => import('@/components/peso/MunicipalPeso/SkillMapping/MunicipalSkillMapping.vue'),
        meta: { requiresAuth: true, role: 'municipal_peso', breadcrumb: 'Skill Mapping' },
      },
      // The town's company openings and job fair vacancies against its jobseekers' skills (view only, 153)
      {
        path: 'vacancies',
        meta: { breadcrumb: 'Vacancies', breadcrumbTo: { name: 'municipal-peso-vacancies' } },
        children: [
          {
            path: '',
            name: 'municipal-peso-vacancies',
            component: () => import('@/components/peso/MunicipalPeso/MunicipalVacancies.vue'),
            meta: { requiresAuth: true, role: 'municipal_peso', breadcrumb: false },
          },
          {
            // One vacancy (DESIGN.md 5.1: a page, not a modal); source is company, job_fair or recruitment_activity
            path: ':source(company|job_fair|recruitment_activity)/:id',
            name: 'municipal-peso-vacancy',
            component: () => import('@/components/peso/MunicipalPeso/MunicipalVacancyDetails.vue'),
            meta: { requiresAuth: true, role: 'municipal_peso', breadcrumb: 'Vacancy' },
          },
          {
            // A matching jobseeker's NSRP record, view only (no section can be edited from a vacancy)
            path: ':source(company|job_fair|recruitment_activity)/:id/jobseeker/:applicantId',
            name: 'municipal-peso-vacancy-jobseeker',
            component: () => import('@/components/peso/ProvincialPeso/Common/ApplicantNsrpDetails.vue'),
            meta: {
              requiresAuth: true,
              role: 'municipal_peso',
              breadcrumb: 'Jobseeker',
              readOnly: true,
              backTo: 'municipal-peso-vacancy',
            },
          },
        ],
      },
      companyRoutes('municipal-peso', 'municipal_peso'),
      // Jobseekers the PESO offices refer to each other (migration 198)
      {
        path: 'referrals',
        name: 'municipal-peso-referrals',
        component: () => import('@/components/peso/ProvincialPeso/Common/Referrals/PesoReferrals.vue'),
        meta: { requiresAuth: true, role: 'municipal_peso', breadcrumb: 'Referrals' },
      },
      // Reports catalog (reportCatalog.ts); each report opens its own generate page
      {
        path: 'reports',
        meta: { breadcrumb: 'Reports', breadcrumbTo: { name: 'municipal-peso-reports' } },
        children: [
          {
            path: '',
            name: 'municipal-peso-reports',
            component: () => import('@/components/peso/ProvincialPeso/Common/Reports/PesoReports.vue'),
            meta: { breadcrumb: false, requiresAuth: true, role: 'municipal_peso' },
          },
          {
            path: ':reportId',
            name: 'municipal-peso-reports-generate',
            component: () => import('@/components/peso/ProvincialPeso/Common/Reports/PesoReportGenerate.vue'),
            meta: { requiresAuth: true, role: 'municipal_peso', breadcrumb: 'Generate Report' },
          },
        ],
      },
      // Its own town's programs (148 scopes Job Fairs / TUPAD, 156 the rest; Recommended Trainings under Skills Training)
      jobFairRoutes('municipal-peso', 'municipal_peso'),
      tupadRoutes('municipal-peso', 'municipal_peso'),
      skillsTrainingRoutes('municipal-peso', 'municipal_peso'),
      wellnessRoutes('municipal-peso', 'municipal_peso'),
      gipRoutes('municipal-peso', 'municipal_peso'),
      spesRoutes('municipal-peso', 'municipal_peso'),
      recruitmentActivityRoutes('municipal-peso', 'municipal_peso'),
    ]
  },
]
