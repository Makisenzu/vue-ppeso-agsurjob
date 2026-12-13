import type { RouteRecordRaw } from 'vue-router'
const EmployerLayout = () => import('@/layouts/EmployerLayout.vue')

export const employerRoutes: RouteRecordRaw[] = [
  {
    path: '/employer',
    component: EmployerLayout,
    // Owners and the members they invite (migration 081); owner-only pages set their own role below
    meta: { breadcrumb: false, requiresAuth: true, role: ['company_owner', 'company_member'] },
    children: [
      {
        path: 'complete-profile',
        name: 'employer-complete-profile',
        component: () => import('@/components/employer/CompleteProfile/EmployerCompleteProfile.vue'),
        meta: { breadcrumb: 'Complete Profile', role: 'company_owner' },
      },
      {
        path: 'notifications',
        name: 'employer-notifications',
        component: () => import('@/components/NotificationCenter.vue'),
        meta: { breadcrumb: 'Notifications' },
      },
      {
        path: 'privacy',
        name: 'employer-privacy-center',
        component: () => import('@/components/PrivacyCenter.vue'),
        meta: { breadcrumb: 'Privacy & My Data' },
      },
      {
        path: 'dashboard',
        name: 'employer-dashboard',
        component: () => import('@/components/employer/EmployerHome.vue')
      },
      {
        path: 'account',
        name: 'employer-account',
        component: () => import('@/components/employer/Account/EmployerAccount.vue'),
        meta: { breadcrumb: 'Account' },
      },
      {
        path: 'company-profile',
        name: 'company-profile',
        component: () => import('@/components/employer/CompanyManagement/CompanyProfile.vue'),
        meta: { breadcrumb: 'Company Profile', role: 'company_owner' },
      },
      {
        path: 'team',
        name: 'employer-team',
        component: () => import('@/components/employer/Team/CompanyTeamAccess.vue'),
        meta: { breadcrumb: 'Team', role: 'company_owner' },
      },
      {
        // A member whose membership was removed by the owner
        path: 'no-company',
        name: 'employer-no-company',
        component: () => import('@/components/employer/Team/EmployerNoCompany.vue'),
        meta: { breadcrumb: false, role: 'company_member' },
      },
      // ─── Job Fairs (breadcrumb hierarchy: Job Fairs > Job Fair) ───
      {
        path: 'job-fairs',
        meta: { breadcrumb: 'Job Fairs', breadcrumbTo: { name: 'employer-job-fairs' } },
        children: [
          {
            path: '',
            name: 'employer-job-fairs',
            component: () => import('@/components/employer/CompanyManagement/JobFair/EmployerJobFairs.vue'),
            // Joining and offering postings are the owner's (migration 105), like job posting
            meta: { breadcrumb: false, role: 'company_owner', fullWidth: true },
          },
          {
            path: ':jobFairId',
            name: 'employer-job-fair-details',
            component: () => import('@/components/employer/CompanyManagement/JobFair/EmployerJobFairDetails.vue'),
            meta: { breadcrumb: 'Job Fair', role: 'company_owner', fullWidth: true },
          },
        ],
      },
      // ─── Job Posting (breadcrumb hierarchy: Job Posting > Post a Job / Edit / Applicants) ───
      {
        path: 'job-postings',
        meta: { breadcrumb: 'Job Posting', breadcrumbTo: { name: 'job-postings' } },
        children: [
          {
            path: '',
            name: 'job-postings',
            component: () => import('@/components/employer/CompanyManagement/JobPosting/JobPosting.vue'),
            // RLS (migration 039) lets only the owner write their establishment's vacancies
            meta: { breadcrumb: false, role: 'company_owner' },
          },
          {
            // Posting form as its own page with a stepper (details, requirements, hiring steps, review)
            path: 'new',
            name: 'job-posting-new',
            component: () => import('@/components/employer/CompanyManagement/JobPosting/JobPostingForm.vue'),
            meta: { breadcrumb: 'Post a Job', role: 'company_owner' },
          },
          {
            path: ':vacancyId/edit',
            name: 'job-posting-edit',
            component: () => import('@/components/employer/CompanyManagement/JobPosting/JobPostingForm.vue'),
            meta: { breadcrumb: 'Edit Job Posting', role: 'company_owner' },
          },
          {
            // Opened from a posting's "View applicants" action. Owner and members review applicants
            // (esmdd.can_review_job_vacancy, migration 087)
            path: ':vacancyId/applicants',
            meta: { breadcrumb: 'Applicants', breadcrumbTo: { name: 'vacancy-applicants' } },
            children: [
              {
                path: '',
                name: 'vacancy-applicants',
                component: () => import('@/components/employer/CompanyManagement/JobApplicant/VacancyApplicants.vue'),
                meta: { breadcrumb: false },
              },
              {
                path: ':applicationId',
                name: 'vacancy-applicant-review',
                component: () => import('@/components/employer/CompanyManagement/JobApplicant/ApplicantReview.vue'),
                meta: { breadcrumb: 'Applicant' },
              },
            ],
          },
        ],
      },
    ]
  },
]
