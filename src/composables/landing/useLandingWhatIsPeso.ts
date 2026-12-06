import { computed, onMounted } from 'vue'
import { storeToRefs } from 'pinia'
import { useSiteContentStore } from '@/stores/common/siteContentStore'

export interface LandingPesoService {
  name: string
  description: string
}

export interface LandingPesoLaw {
  code: string
  title: string
}

// PESO's legal basis: created by the PESO Act of 1999, made permanent in every LGU by its 2015 amendment
const LAWS: LandingPesoLaw[] = [
  { code: 'RA 8759', title: 'PESO Act of 1999' },
  { code: 'RA 10691', title: 'Amended PESO Act, 2015' },
]

// The core PESO services under RA 8759, in the order an applicant usually meets them
const SERVICES: LandingPesoService[] = [
  {
    name: 'Job matching and referral',
    description: 'Applicants are matched to local and overseas vacancies and referred to employers for interviews.',
  },
  {
    name: 'Career guidance',
    description: 'Employment coaching and career counseling for students, first-time job seekers, and career shifters.',
  },
  {
    name: 'Labor market information',
    description: 'Up-to-date listings of in-demand jobs and skills, so job seekers and schools know what employers need.',
  },
  {
    name: 'Skills training referral',
    description: 'Referrals to TESDA and partner institutions for training that leads to employment or livelihood.',
  },
  {
    name: 'Job fairs',
    description: 'Local and special recruitment activities that bring employers and applicants together in one place.',
  },
  {
    name: 'Employment programs',
    description: 'Implementation of DOLE programs such as SPES, GIP, and TUPAD for students, graduates, and displaced workers.',
  },
]

/** "What is PESO?" page (/what-is-peso), under its banner: a definition and legal basis on the left, the office's services listed on the right,
 * then the Municipal PESOs, achievements and news. The org chart has its own page (useLandingOrgStructure). */
export function useLandingWhatIsPeso() {
  const store = useSiteContentStore()
  const { achievements, isAchievementsLoading } = storeToRefs(store)

  // PESO's achievements, managed in Site Contents → Achievements (migration 059). Tiles keep
  // each photo's aspect ratio from its stored size; photos without one get a square tile. A click opens the
  // full photo; the title shows on hover.
  const achievementItems = computed(() =>
    achievements.value.map(achievement => ({
      id: achievement.id,
      img: achievement.image_url,
      url: achievement.image_url,
      width: achievement.width ?? 1,
      height: achievement.height ?? 1,
      label: achievement.title ?? undefined,
    })),
  )

  onMounted(() => {
    void store.loadAchievements()
  })

  return {
    title: 'Public Employment Service Office',
    definition:
      'The Public Employment Service Office is a non-fee charging, multi-employment service facility run by local government units in coordination with the Department of Labor and Employment.',
    purpose:
      'It is the first stop for anyone looking for work, and for employers looking for workers, in the province.',
    laws: LAWS,
    services: SERVICES,
    achievementsTitle: 'Achievements',
    achievementsDescription: 'Awards, recognitions and milestones of the Provincial Public Employment Service Office.',
    achievementItems,
    isAchievementsLoading,
  }
}
