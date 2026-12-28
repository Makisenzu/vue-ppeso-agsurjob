import type { RouteRecordRaw } from 'vue-router'
const AuthLayout = () => import('@/layouts/auth/AuthLayout.vue')
const LoginView = () => import('@/views/auth/Login.vue')
const SignupView = () => import('@/views/auth/Signup.vue')
import LandingView from '@/views/landing/Landing.vue'
const WhatIsPesoView = () => import('@/views/landing/WhatIsPeso.vue')
import { useAuthStore } from '@/stores/common/auth'

export const loginRoutes: RouteRecordRaw[] = [
  {
    path: '/',
    name: 'landing',
    component: LandingView
  },
  {
    path: '/what-is-peso',
    name: 'what-is-peso',
    component: WhatIsPesoView
  },
  {
    // The Provincial PESO's org chart (Site Contents → Organizational chart), under About
    path: '/org-structure',
    name: 'org-structure',
    component: () => import('@/views/landing/OrgStructure.vue')
  },
  {
    // News & Updates (migration 136): every published post, then one page per article
    path: '/news',
    name: 'news',
    component: () => import('@/views/landing/News.vue')
  },
  {
    path: '/news/:slug',
    name: 'news-article',
    component: () => import('@/views/landing/NewsArticle.vue')
  },
  {
    path: '/gip',
    name: 'gip',
    component: () => import('@/views/landing/Gip.vue'),
    // Signed-in applicants get the same page inside their layout, where they can apply
    beforeEnter: () => {
      const authStore = useAuthStore()
      if (authStore.isAuthenticated && authStore.userRole === 'applicant') return { name: 'gip-application' }
    }
  },
  {
    path: '/spes',
    name: 'spes',
    component: () => import('@/views/landing/Spes.vue'),
    // Signed-in applicants get the same page inside their layout, where they can apply
    beforeEnter: () => {
      const authStore = useAuthStore()
      if (authStore.isAuthenticated && authStore.userRole === 'applicant') return { name: 'spes-application' }
    }
  },
  {
    path: '/tupad',
    name: 'tupad',
    component: () => import('@/views/landing/Tupad.vue'),
    // Signed-in applicants get the same page inside their layout, where they can apply
    beforeEnter: () => {
      const authStore = useAuthStore()
      if (authStore.isAuthenticated && authStore.userRole === 'applicant') return { name: 'tupad-application' }
    }
  },
  {
    // A PESO office's registration link (migration 170): the NSRP form for jobseekers without an account,
    // in its own plain layout (no landing navigation)
    path: '/register',
    component: () => import('@/layouts/RegistrationLinkLayout.vue'),
    children: [
      {
        path: ':token',
        name: 'link-registration',
        component: () => import('@/views/landing/LinkRegistration.vue')
      },
    ]
  },
  {
    // A PESO office's company link (migration 184): NSRP Form 2 without an account, or on to company sign-up
    path: '/register-company',
    component: () => import('@/layouts/RegistrationLinkLayout.vue'),
    children: [
      {
        path: ':token',
        name: 'company-link-registration',
        component: () => import('@/views/landing/CompanyLinkRegistration.vue')
      },
    ]
  },
  {
    path: '/privacy',
    name: 'privacy-notice',
    component: () => import('@/views/landing/PrivacyNotice.vue')
  },
  {
    // A full page in the same plain layout, which company links also lead to
    path: '/signup',
    component: () => import('@/layouts/RegistrationLinkLayout.vue'),
    children: [
      {
        path: '',
        name: 'signup',
        component: SignupView
      },
    ]
  },
  {
    path: '/',
    component: AuthLayout,
    children: [
      {
        path: 'login',
        name: 'login',
        component: LoginView
      },
      {
        path: 'forgot-password',
        name: 'forgot-password',
        component: () => import('@/components/ForgotPassword.vue')
      },
      {
        // Opened by the emailed link, which signs the person in. Not requiresAuth: an expired link arrives signed out
        path: 'reset-password',
        name: 'reset-password',
        component: () => import('@/components/ResetPassword.vue')
      },
      {
        // Signed-in accounts that haven't accepted the current Privacy Notice are sent here by the router guard
        path: 'privacy/consent',
        name: 'privacy-consent',
        component: () => import('@/components/PrivacyConsent.vue'),
        meta: { requiresAuth: true }
      },
      {
        // The company invitation email signs the person in and opens this page (migration 081). Not
        // requiresAuth: an expired or used link arrives signed out, and the page explains why
        path: 'accept-invite',
        name: 'accept-invite',
        component: () => import('@/components/AcceptInvitation.vue'),
      },
      {
        // Any address no other route has
        path: ':pathMatch(.*)*',
        name: 'not-found',
        component: () => import('@/components/PageNotFound.vue')
      },
    ]
  },
]