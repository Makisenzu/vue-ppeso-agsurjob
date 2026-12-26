import type { RouteRecordRaw } from 'vue-router'
const AdminLayout = () => import('@/layouts/AdminLayout.vue')

export const adminRoutes: RouteRecordRaw[] = [
  {
    path: '/admin',
    component: AdminLayout,
    meta: { breadcrumb: false, requiresAuth: true, role: 'admin' },
    children: [
      {
        path: 'notifications',
        name: 'admin-notifications',
        component: () => import('@/components/NotificationCenter.vue'),
        meta: { breadcrumb: 'Notifications' },
      },
      {
        path: 'dashboard',
        name: 'admin-dashboard',
        component: () => import('@/components/admin/AdminDashboard.vue'),
        meta: { breadcrumb: 'Dashboard' },
      },
      {
        path: 'account',
        name: 'admin-account',
        component: () => import('@/components/peso/Account/PesoAccount.vue'),
        meta: { breadcrumb: 'Account' },
      },
      {
        path: 'accounts',
        meta: { breadcrumb: 'Accounts', breadcrumbTo: { name: 'accounts' } },
        children: [
          {
            path: '',
            name: 'accounts',
            component: () => import('@/components/admin/management/accounts/AuthorizedAccounts.vue'),
            meta: { breadcrumb: false },
          },
          {
            path: 'new',
            name: 'account-new',
            component: () => import('@/components/admin/management/accounts/AccountCreate.vue'),
            meta: { breadcrumb: 'New Account' },
          },
          {
            path: ':id',
            name: 'account-details',
            component: () => import('@/components/admin/management/accounts/AccountDetails.vue'),
            meta: { breadcrumb: 'Details' },
          },
        ],
      },
      {
        path: 'directory',
        meta: { breadcrumb: 'Directory', breadcrumbTo: { name: 'directory' } },
        children: [
          {
            path: '',
            name: 'directory',
            component: () => import('@/components/admin/management/directory/SystemDirectory.vue'),
            meta: { breadcrumb: false },
          },
          {
            path: ':id',
            name: 'directory-details',
            component: () => import('@/components/admin/management/directory/InformationSection.vue'),
            meta: { breadcrumb: 'Details' },
          },
        ],
      },
      {
        path: 'privacy-requests',
        name: 'privacy-requests',
        component: () => import('@/components/admin/management/privacy/PrivacyRequests.vue'),
        meta: { breadcrumb: 'Privacy Requests' },
      },
      {
        path: 'document-templates',
        name: 'document-templates',
        component: () => import('@/components/admin/management/document/DocumentTemplates.vue'),
        meta: { breadcrumb: 'Document Templates' },
      },
      {
        path: 'company',
        meta: { breadcrumb: 'Registered Companies', breadcrumbTo: { name: 'company' } },
        children: [
          {
            path: '',
            name: 'company',
            component: () => import('@/components/peso/ProvincialPeso/ESMDD/RegisteredCompanies/RegisteredCompanies.vue'),
            meta: { breadcrumb: false },
          },
          {
            path: 'new',
            name: 'admin-company-new',
            component: () => import('@/components/peso/ProvincialPeso/ESMDD/RegisteredCompanies/CompanyForm.vue'),
            meta: { breadcrumb: 'Add Company' },
          },
          {
            path: 'edit/:establishmentId',
            name: 'admin-company-edit',
            component: () => import('@/components/peso/ProvincialPeso/ESMDD/RegisteredCompanies/CompanyForm.vue'),
            meta: { breadcrumb: 'Edit' },
          },
          {
            path: ':companyId',
            name: 'admin-company-review',
            component: () => import('@/components/peso/ProvincialPeso/ESMDD/RegisteredCompanies/RegisteredCompanyReview.vue'),
            meta: { breadcrumb: 'Review' },
          },
        ],
      },
      {
        path: 'skill-list',
        name: 'admin-skill-list',
        component: () => import('@/components/peso/ProvincialPeso/Common/SkillList/SkillList.vue'),
        meta: { breadcrumb: 'Skill List' },
      },
      {
        path: 'api',
        meta: { breadcrumb: 'API', breadcrumbTo: { name: 'admin-api-docs' } },
        children: [
          { path: '', redirect: { name: 'admin-api-docs' } },
          {
            path: 'docs',
            component: () => import('@/components/admin/management/api/docs/ApiDocsLayout.vue'),
            meta: { breadcrumb: 'Documentation', breadcrumbTo: { name: 'admin-api-docs' } },
            children: [
              {
                path: '',
                name: 'admin-api-docs',
                component: () => import('@/components/admin/management/api/docs/ApiDocsOverview.vue'),
                meta: { breadcrumb: false },
              },
              {
                path: ':schema/:table',
                name: 'admin-api-docs-resource',
                component: () => import('@/components/admin/management/api/docs/ApiResourceDocs.vue'),
                meta: { breadcrumb: 'Resource' },
              },
            ],
          },
          {
            path: 'keys',
            meta: { breadcrumb: 'API Keys', breadcrumbTo: { name: 'admin-api-keys' } },
            children: [
              {
                path: '',
                name: 'admin-api-keys',
                component: () => import('@/components/admin/management/api/ApiKeys.vue'),
                meta: { breadcrumb: false },
              },
              {
                path: 'new',
                name: 'admin-api-new',
                component: () => import('@/components/admin/management/api/ApiKeyCreate.vue'),
                meta: { breadcrumb: 'New key' },
              },
              {
                path: ':id',
                name: 'admin-api-key',
                component: () => import('@/components/admin/management/api/ApiKeyDetails.vue'),
                meta: { breadcrumb: 'Key' },
              },
            ],
          },
        ],
      },
      {
        path: 'posting',
        name: 'posting',
        component: () => import('@/components/admin/management/posting/PostingModeration.vue'),
      },
      {
        path: 'geographic-data',
        meta: { breadcrumb: 'Geographic Data', breadcrumbTo: { name: 'geographic-data' } },
        children: [
          {
            path: '',
            name: 'geographic-data',
            component: () => import('@/components/admin/management/geographic/GeographicData.vue'),
            meta: { breadcrumb: false },
          },
          {
            path: ':id',
            name: 'geographic-data-details',
            component: () => import('@/components/admin/management/geographic/MunicipalityData.vue'),
            meta: { breadcrumb: 'Municipality Data' },
          },
        ],
      },
      // {
      //   path: 'geographic-data',
      //   name: 'geographic-data',
      //   component: () => import('@/components/admin/management/geographic/GeographicData.vue'),
      // },
    ],
  },
]