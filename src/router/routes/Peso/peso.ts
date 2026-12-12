import type { RouteRecordRaw } from 'vue-router'
import ProvincialPesoLayout from '@/layouts/ProvincialPesoLayout.vue'
import MunicipalPesoLayout from '@/layouts/MunicipalPesoLayout.vue'
import PPESODashboard from '@/components/peso/ProvincialPeso/PpesoHome.vue'
import GipDashboard from '@/components/peso/ProvincialPeso/ESMDD/GIP/GipDashboard.vue'
import SPESDashboard from '@/components/peso/ProvincialPeso/ESMDD/SPES/SPESDashboard.vue'
import TupadDashboard from '@/components/peso/ProvincialPeso/ESMDD/TUPAD/TupadDashboard.vue'
import FnplpDashboard from '@/components/peso/ProvincialPeso/ESMDD/FNPLP/FnplpDashboard.vue'
import RecruitmentActivity from '@/components/peso/ProvincialPeso/ESMDD/RecruitmentActivity/RecruitmentActivity.vue'

type PesoPrefix = 'provincial-peso' | 'municipal-peso'
type PesoRole = 'provincial_peso' | 'municipal_peso'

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

export const pesoRoutes: RouteRecordRaw[] = [
  {
    path: '/provincial-peso',
    component: ProvincialPesoLayout,
    meta: { breadcrumb: false, requiresAuth: true, role: 'provincial_peso' },
    children: [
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
      // ─── Skills Training (breadcrumb hierarchy: Skills Training > Training Details) ───
      {
        path: 'skills-training',
        meta: { breadcrumb: 'Skills Training', breadcrumbTo: { name: 'provincial-peso-skills-training' } },
        children: [
          // Trainings Conducted: the module's main page
          {
            path: '',
            name: 'provincial-peso-skills-training',
            component: () => import('@/components/peso/ProvincialPeso/SDD/SkillsTraining/SkillsTrainings.vue'),
            meta: { breadcrumb: false, requiresAuth: true, role: 'provincial_peso' },
          },
          // Declared before ':id' so "recommendations" is not read as a training id
          {
            path: 'recommendations',
            name: 'provincial-peso-training-recommendations',
            component: () => import('@/components/peso/ProvincialPeso/SDD/SkillsTraining/TrainingRecommendations.vue'),
            meta: { breadcrumb: 'Recommended Trainings', requiresAuth: true, role: 'provincial_peso' },
          },
          // A training's page, with the bulk Update Status page under it: Training Details > Update Status
          {
            path: ':id',
            meta: { breadcrumb: 'Training Details', breadcrumbTo: { name: 'provincial-peso-skills-training-details' } },
            children: [
              {
                path: '',
                name: 'provincial-peso-skills-training-details',
                component: () => import('@/components/peso/ProvincialPeso/SDD/SkillsTraining/SkillsTrainingDetails.vue'),
                meta: { breadcrumb: false, requiresAuth: true, role: 'provincial_peso' },
              },
              // The selected participants at once (?ids=a,b,c); one participant is a Sheet on the training's page
              {
                path: 'update-status',
                name: 'provincial-peso-skills-training-bulk-status',
                component: () => import('@/components/peso/ProvincialPeso/SDD/SkillsTraining/SkillsTrainingBulkStatus.vue'),
                meta: { requiresAuth: true, role: 'provincial_peso', breadcrumb: 'Update Status' },
              },
            ],
          },
        ],
      },
      // ─── Free Wellness Services (breadcrumb hierarchy: Free Wellness Services > Demonstrators | Service Details) ───
      {
        path: 'wellness-services',
        meta: { breadcrumb: 'Free Wellness Services', breadcrumbTo: { name: 'provincial-peso-wellness-services' } },
        children: [
          {
            path: '',
            name: 'provincial-peso-wellness-services',
            component: () => import('@/components/peso/ProvincialPeso/SDD/Wellness/WellnessServices.vue'),
            meta: { breadcrumb: false, requiresAuth: true, role: 'provincial_peso' },
          },
          // Declared before ':id' so "new" and "demonstrators" are not read as a service id
          {
            path: 'new',
            name: 'provincial-peso-wellness-service-new',
            component: () => import('@/components/peso/ProvincialPeso/SDD/Wellness/WellnessServiceCreate.vue'),
            meta: { breadcrumb: 'Add Wellness Service', requiresAuth: true, role: 'provincial_peso' },
          },
          {
            path: 'demonstrators',
            name: 'provincial-peso-wellness-demonstrators',
            component: () => import('@/components/peso/ProvincialPeso/SDD/Wellness/WellnessDemonstrators.vue'),
            meta: { breadcrumb: 'Demonstrators', requiresAuth: true, role: 'provincial_peso' },
          },
          {
            path: ':id',
            name: 'provincial-peso-wellness-service-details',
            component: () => import('@/components/peso/ProvincialPeso/SDD/Wellness/WellnessServiceDetails.vue'),
            meta: { breadcrumb: 'Service Details', requiresAuth: true, role: 'provincial_peso' },
          },
        ],
      },
      // ─── GIP (breadcrumb hierarchy: GIP > Details > Deploy Intern | Appointments | Intern Details > Renew Appointment / GIP > Applicants > Applicant Details / Priority Ranking) ───
      {
        path: 'gip',
        meta: { breadcrumb: 'GIP', breadcrumbTo: { name: 'provincial-peso-gip' } },
        children: [
          {
            path: '',
            name: 'provincial-peso-gip',
            component: GipDashboard,
            meta: { breadcrumb: false, requiresAuth: true, role: 'provincial_peso' },
          },
          {
            path: 'details',
            meta: { breadcrumb: 'Details', breadcrumbTo: { name: 'provincial-peso-gip-details' } },
            children: [
              {
                path: '',
                name: 'provincial-peso-gip-details',
                component: () => import('@/components/peso/ProvincialPeso/ESMDD/GIP/GipDetails.vue'),
                meta: { breadcrumb: false, requiresAuth: true, role: 'provincial_peso' },
              },
              {
                path: 'deploy',
                name: 'provincial-peso-gip-add',
                component: () => import('@/components/peso/ProvincialPeso/ESMDD/GIP/GipAddIntern.vue'),
                meta: { requiresAuth: true, role: 'provincial_peso', breadcrumb: 'Deploy Intern' },
              },
              // Saved Appointment Records (View Appointments): Details > Appointments
              {
                path: 'appointments',
                name: 'provincial-peso-gip-appointments',
                component: () => import('@/components/peso/ProvincialPeso/ESMDD/GIP/GipAppointmentRecords.vue'),
                meta: { requiresAuth: true, role: 'provincial_peso', breadcrumb: 'Appointments' },
              },
              // An intern's own page (view + edit), with renewal under it: Details > Intern Details > Renew Appointment
              {
                path: ':id',
                meta: { breadcrumb: 'Intern Details', breadcrumbTo: { name: 'provincial-peso-gip-intern' } },
                children: [
                  {
                    path: '',
                    name: 'provincial-peso-gip-intern',
                    component: () => import('@/components/peso/ProvincialPeso/ESMDD/GIP/GipInternDetails.vue'),
                    meta: { breadcrumb: false, requiresAuth: true, role: 'provincial_peso' },
                  },
                  {
                    path: 'renew',
                    name: 'provincial-peso-gip-renew',
                    component: () => import('@/components/peso/ProvincialPeso/ESMDD/GIP/GipRenewAppointment.vue'),
                    meta: { requiresAuth: true, role: 'provincial_peso', breadcrumb: 'Renew Appointment' },
                  },
                ],
              },
            ],
          },
          {
            path: 'applicants',
            meta: { breadcrumb: 'Applicants', breadcrumbTo: { name: 'provincial-peso-gip-applicants' } },
            children: [
              {
                path: '',
                name: 'provincial-peso-gip-applicants',
                component: () => import('@/components/peso/ProvincialPeso/ESMDD/GIP/GipApplicants.vue'),
                meta: { breadcrumb: false, requiresAuth: true, role: 'provincial_peso' },
              },
              {
                path: 'priority',
                name: 'provincial-peso-gip-priority',
                component: () => import('@/components/peso/ProvincialPeso/ESMDD/GIP/GipPriorityApplicants.vue'),
                meta: { requiresAuth: true, role: 'provincial_peso', breadcrumb: 'Priority Ranking' },
              },
              {
                path: ':id',
                name: 'provincial-peso-gip-applicant-details',
                component: () => import('@/components/peso/ProvincialPeso/ESMDD/GIP/GipApplicants.vue'),
                meta: { requiresAuth: true, role: 'provincial_peso', breadcrumb: 'Applicant Details' },
              },
            ],
          },
        ],
      },
      // ─── SPES (breadcrumb hierarchy: SPES > Applicants > New Applicant / Details) ───
      {
        path: 'spes',
        meta: { breadcrumb: 'SPES', breadcrumbTo: { name: 'provincial-peso-spes' } },
        children: [
          {
            path: '',
            name: 'provincial-peso-spes',
            component: SPESDashboard,
            meta: { breadcrumb: false, requiresAuth: true, role: 'provincial_peso' },
          },
          {
            path: 'applicants',
            meta: { breadcrumb: 'Applicants', breadcrumbTo: { name: 'provincial-peso-spes-applicants' } },
            children: [
              {
                path: '',
                name: 'provincial-peso-spes-applicants',
                component: () => import('@/components/peso/ProvincialPeso/ESMDD/SPES/SpesApplicants.vue'),
                meta: { breadcrumb: false, requiresAuth: true, role: 'provincial_peso' },
              },
              {
                path: 'new',
                name: 'provincial-peso-spes-applicants-new',
                component: () => import('@/components/peso/ProvincialPeso/ESMDD/SPES/SpesEntryForm.vue'),
                meta: { requiresAuth: true, role: 'provincial_peso', breadcrumb: 'New Applicant' },
              },
              {
                path: ':id',
                name: 'provincial-peso-spes-applicants-details',
                component: () => import('@/components/peso/ProvincialPeso/ESMDD/SPES/SpesEntryForm.vue'),
                meta: { requiresAuth: true, role: 'provincial_peso', breadcrumb: 'Details' },
              },
            ],
          },
        ],
      },
      jobFairRoutes('provincial-peso', 'provincial_peso'),
      tupadRoutes('provincial-peso', 'provincial_peso'),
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
      {
        path: 'registered-companies',
        name: 'provincial-peso-registered-companies',
        component: () => import('@/components/peso/ProvincialPeso/ESMDD/RegisteredCompanies/RegisteredCompanies.vue'),
        meta: { requiresAuth: true, role: 'provincial_peso', breadcrumb: 'Registered Companies' },
      },
      // ─── Recruitment Activity: LRA / SRA (breadcrumb hierarchy: Recruitment Activity > Details) ───
      {
        path: 'recruitment-activity',
        meta: { breadcrumb: 'Recruitment Activity', breadcrumbTo: { name: 'provincial-peso-recruitment-activity' } },
        children: [
          {
            path: '',
            name: 'provincial-peso-recruitment-activity',
            component: RecruitmentActivity,
            meta: { breadcrumb: false, requiresAuth: true, role: 'provincial_peso' },
          },
          {
            path: ':activityId',
            name: 'provincial-peso-recruitment-activity-details',
            component: () => import('@/components/peso/ProvincialPeso/ESMDD/RecruitmentActivity/RecruitmentActivityDetails.vue'),
            meta: { requiresAuth: true, role: 'provincial_peso', breadcrumb: 'Details' },
          },
        ],
      },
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
          {
            path: ':id',
            name: 'provincial-peso-entry-details',
            component: () => import('@/components/peso/ProvincialPeso/Common/ApplicantNsrpDetails.vue'),
            meta: { requiresAuth: true, role: 'provincial_peso', breadcrumb: 'Details' },
          },
        ],
      },
      // ─── Endorsements from the Municipal PESOs (migration 125) ───
      {
        path: 'endorsements',
        name: 'provincial-peso-endorsements',
        component: () => import('@/components/peso/ProvincialPeso/Common/Endorsements/PesoEndorsements.vue'),
        meta: { requiresAuth: true, role: 'provincial_peso', breadcrumb: 'Endorsements' },
      },
      {
        path: 'reports',
        name: 'provincial-peso-reports',
        component: () => import('@/components/peso/ProvincialPeso/Common/Reports/PesoReports.vue'),
        meta: { requiresAuth: true, role: 'provincial_peso', breadcrumb: 'Reports' },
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
      // Recommended Trainings for the town (esmdd.skills_training_recommendations scopes it by role)
      {
        path: 'training-recommendations',
        name: 'municipal-peso-training-recommendations',
        component: () => import('@/components/peso/ProvincialPeso/SDD/SkillsTraining/TrainingRecommendations.vue'),
        meta: { requiresAuth: true, role: 'municipal_peso', breadcrumb: 'Recommended Trainings' },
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
            // One vacancy (DESIGN.md 5.1: a page, not a modal); source is company or job_fair
            path: ':source(company|job_fair)/:id',
            name: 'municipal-peso-vacancy',
            component: () => import('@/components/peso/MunicipalPeso/MunicipalVacancyDetails.vue'),
            meta: { requiresAuth: true, role: 'municipal_peso', breadcrumb: 'Vacancy' },
          },
          {
            // A matching jobseeker's NSRP record, view only (no section can be edited from a vacancy)
            path: ':source(company|job_fair)/:id/jobseeker/:applicantId',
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
      {
        path: 'endorsements',
        name: 'municipal-peso-endorsements',
        component: () => import('@/components/peso/ProvincialPeso/Common/Endorsements/PesoEndorsements.vue'),
        meta: { requiresAuth: true, role: 'municipal_peso', breadcrumb: 'Endorsements' },
      },
      {
        path: 'reports',
        name: 'municipal-peso-reports',
        component: () => import('@/components/peso/ProvincialPeso/Common/Reports/PesoReports.vue'),
        meta: { requiresAuth: true, role: 'municipal_peso', breadcrumb: 'Reports' },
      },
      // Its own town's Job Fairs and TUPAD batches (migration 148 scopes the rows)
      jobFairRoutes('municipal-peso', 'municipal_peso'),
      tupadRoutes('municipal-peso', 'municipal_peso'),
    ]
  },
]
