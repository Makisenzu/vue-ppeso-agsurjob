/**
 * Skills Training (migration 118): the trainings Provincial PESO conducted with a training agency, their
 * participants (registry applicants) with the status PESO tracks, and the skills demand / gap that tells
 * PESO which training to conduct next.
 */

export type TrainingCompletionStatus = 'Enrolled' | 'Completed' | 'Did Not Finish'
export type TrainingEmploymentStatus = 'Not Yet Employed' | 'Hired' | 'Self-Employed' | 'Unreachable'

/** One row of Trainings Conducted (esmdd.skills_trainings_search) */
export interface SkillsTraining {
  id: string
  title: string
  /** The skills it teaches (one or more), A to Z */
  skill_ids: number[]
  skill_names: string[]
  agency: string
  /** ISO dates */
  start_date: string
  end_date: string
  venue: string | null
  municipality: string | null
  remarks: string | null
  participant_count: number
  completed_count: number
  /** Hired or self-employed */
  employed_count: number
  created_at: string
}

export interface SkillsTrainingFilters {
  search: string
  agency: string
  /** A skill id, or 'ALL' */
  skill: string
  /** A year, or 'ALL' */
  year: string
}

/** Agencies and years on file (esmdd.skills_training_filters) */
export interface SkillsTrainingFilterOptions {
  agencies: string[]
  years: number[]
}

/** The Add / Edit Training form */
export interface SkillsTrainingFormValues {
  title: string
  /** One or more skills from the Skill List */
  skillIds: number[]
  agency: string
  startDate: string
  endDate: string
  venue: string
  municipality: string
  remarks: string
}

/** One participant of a training (esmdd.skills_training_participants_search) */
export interface SkillsTrainingParticipant {
  id: string
  applicant_id: string
  full_name: string
  municipality: string | null
  completion_status: TrainingCompletionStatus
  employment_status: TrainingEmploymentStatus
  employer_name: string | null
  date_hired: string | null
  status_remarks: string | null
  status_updated_at: string | null
  created_at: string
}

export interface SkillsTrainingParticipantFilters {
  search: string
  completion: string
  employment: string
}

/** The Update Status form of a participant */
export interface ParticipantStatusFormValues {
  completionStatus: TrainingCompletionStatus
  employmentStatus: TrainingEmploymentStatus
  employerName: string
  dateHired: string
  remarks: string
}

/** Bulk Update Status: leave a field as each participant has it */
export type NoChange = 'NO_CHANGE'

/** Bulk Update Status → Hired: each selected participant's own employer and date hired */
export interface BulkHireRow {
  id: string
  name: string
  employerName: string
  /** yyyy-MM-dd */
  dateHired: string
}

/** The Update Status form for several participants at once */
export interface BulkStatusFormValues {
  completionStatus: TrainingCompletionStatus | NoChange
  employmentStatus: TrainingEmploymentStatus | NoChange
  /** Blank keeps each one's own remarks */
  remarks: string
  hires: BulkHireRow[]
}

/** The columns an Update Status save writes (only those given) */
export interface ParticipantStatusPatch {
  completion_status?: TrainingCompletionStatus
  employment_status?: TrainingEmploymentStatus
  employer_name?: string | null
  date_hired?: string | null
  status_remarks?: string | null
}

/** One request: the same patch for these participants */
export interface ParticipantStatusUpdate {
  ids: string[]
  patch: ParticipantStatusPatch
}

/** A registry applicant who can be added to a training (esmdd.skills_training_candidates) */
export interface SkillsTrainingCandidate {
  applicant_id: string
  full_name: string
  municipality: string | null
  employment_status: string
  /** Already has every skill of the training on their record */
  has_skill: boolean
}

export interface Paged<T> {
  rows: T[]
  total: number
}

// ─── Skills Demand ───

/** Who counts as supply: unemployed jobseekers (default) or every registered jobseeker */
export type SkillsDemandSupply = 'UNEMPLOYED' | 'ALL'

/** One skill of the demand / gap table (esmdd.skills_demand_search) */
export interface SkillsDemandRow {
  skill_id: number
  skill_name: string
  category: string
  /** Vacancies that require the skill, open or closed, and their slots (in the municipality filtered, else everywhere) */
  vacancies: number
  demand_slots: number
  /** Agusan del Sur jobseekers with the skill on their record, province-wide */
  supply: number
  /** Training completers who don't have it on their record yet (counted as supply too), province-wide */
  trained: number
  /** The municipalities' own shortages added up: each one's demand minus the jobseekers living there */
  gap: number
  /** The municipalities that need it, biggest gap first */
  places: string[]
  /** The closed share (closed, filled, cancelled, expired) of vacancies / demand_slots (migrations 122, 123) */
  closed_vacancies: number
  closed_slots: number
}

/** One municipality of a skill (esmdd.skills_demand_places) */
export interface SkillsDemandPlace {
  place_key: string
  place: string
  vacancies: number
  demand: number
  /** Jobseekers living there with the skill, and training completers */
  supply: number
  trained: number
  /** Demand not covered by its own jobseekers */
  gap: number
  /** Its jobseekers beyond its own demand: people other municipalities could draw on */
  surplus: number
}

// ─── Skills Training → Recommended Trainings (migration 128) ───

/** How far back employers' vacancies are counted: last 6 months, this calendar year, last 2 years */
export type TrainingRecommendationPeriod = '6M' | 'YEAR' | '2Y'

/** TRAIN: trainees still missing · REFER: other towns' spare jobseekers cover the gap · IN_TRAINING: current trainees cover it · COVERED: no gap */
export type TrainingRecommendationAction = 'TRAIN' | 'REFER' | 'IN_TRAINING' | 'COVERED'

/** One skill employers required in the period (esmdd.skills_training_recommendations) */
export interface TrainingRecommendation {
  skill_id: number
  skill_name: string
  category: string
  vacancies: number
  /** Companies that asked for it */
  employers: number
  demand: number
  supply: number
  /** Each municipality's demand its own jobseekers can't cover, added up */
  gap: number
  /** Jobseekers beyond their own town's demand, in towns without a gap (a Municipal PESO: the other towns) */
  spare_elsewhere: number
  /** The part of the gap a referral from another town could fill */
  coverable: number
  /** The part of the gap current trainees (training not ended yet) will fill */
  in_training: number
  /** Trainees still missing: the size of the training to conduct */
  need: number
  action: TrainingRecommendationAction
  /** The municipalities with the biggest gap (up to 3) */
  places: { place: string; gap: number }[]
  /** Trainings of the skill that haven't ended */
  planned_trainings: number
  /** The end date (ISO) of the last training of the skill that has ended */
  last_trained: string | null
}

export interface TrainingRecommendationFilters {
  period: TrainingRecommendationPeriod
  supply: SkillsDemandSupply
  search: string
  category: string
  /** 'TRAIN' (default) or 'ALL' */
  action: 'TRAIN' | 'ALL'
}

// ─── Skills Demand → Map (migrations 126 skills, 127 courses) ───

/** What the map counts: skills (126) or courses (127) */
export type SkillsDemandMapView = 'skills' | 'courses'

/** Another municipality linked to an item: its surplus (for a gap) or its gap (for a surplus) */
export interface SkillsDemandMapPlaceCount {
  place: string
  count: number
}

/** One of a municipality's biggest gaps (a skill or course), with the municipalities that have jobseekers to spare */
export interface SkillsDemandMapGap {
  /** Skill id or course key, as their detail pages take it */
  key: string
  name: string
  demand: number
  supply: number
  gap: number
  places: SkillsDemandMapPlaceCount[]
}

/** One item a municipality has jobseekers to spare for, with the municipalities short of it */
export interface SkillsDemandMapSupply {
  key: string
  name: string
  demand: number
  supply: number
  surplus: number
  places: SkillsDemandMapPlaceCount[]
}

/** One course a municipality's jobseekers have, and how many (courses view only) */
export interface SkillsDemandMapHeld {
  key: string
  name: string
  count: number
}

/** One municipality on the Skills Demand map (esmdd.skills_demand_map / skills_demand_course_map) */
export interface SkillsDemandMapRow {
  place_key: string
  place: string
  vacancies: number
  demand: number
  /** Its jobseekers with the demanded skills / courses (skills: and training completers) */
  supply: number
  /** Its own shortages, item by item, added up */
  gap: number
  /** Its jobseekers beyond its own demand, item by item */
  surplus: number
  /** The part of the surplus another municipality's gap could use */
  can_supply: number
  items_in_demand: number
  items_with_gap: number
  /** Courses view: how many different courses its jobseekers have (0 for skills) */
  held_count: number
  top_gaps: SkillsDemandMapGap[]
  top_supply: SkillsDemandMapSupply[]
  /** Courses view: the courses most of its jobseekers have (empty for skills) */
  top_held: SkillsDemandMapHeld[]
}

export interface SkillsDemandMapFilters {
  view: SkillsDemandMapView
  /** Skills view: a skill category or 'ALL' */
  category: string
  /** Courses view: a course level, 'OTHER' or 'ALL' */
  level: string
  supply: SkillsDemandSupply
}

export interface SkillsDemandFilters {
  search: string
  municipality: string
  category: string
  supply: SkillsDemandSupply
  onlyGaps: boolean
  /** 'ALL', or one open vacancy's id: the table lists that vacancy's skills instead */
  vacancy: string
}

/** Totals above the table (esmdd.skills_demand_summary) */
export interface SkillsDemandSummary {
  skills_in_demand: number
  skills_with_gap: number
  total_demand: number
  total_gap: number
  categories: string[]
  /** Required vacancy skills not on the Skill List yet, which the gap can't count */
  unlinked_wordings: number
}

/** An open vacancy behind a skill's demand (esmdd.skills_demand_vacancies) */
export interface SkillsDemandVacancy {
  vacancy_id: string
  position_title: string
  employer_name: string
  place: string
  slots: number
  valid_until: string | null
  /** Open (status open, not expired); closed, filled, cancelled or expired postings are listed too (migration 121) */
  is_open: boolean
  /** Open, with a posting date after today: counts as demand already (migration 130) */
  is_upcoming: boolean
}

/** An open vacancy to pick on the By Skill tab (esmdd.skills_demand_vacancy_options, migration 120) */
export interface SkillsDemandVacancyOption extends SkillsDemandVacancy {
  /** Its required skills that are on the Skill List */
  skills: number
}

/** One required skill of a picked vacancy, counted in the vacancy's municipality (esmdd.skills_demand_vacancy_skills) */
/** A jobseeker who meets the most of a vacancy's required skills (esmdd.skills_demand_vacancy_matches, migration 138) */
export interface SkillsDemandVacancyMatch {
  applicant_id: string
  /** Upper case, as on the NSRP */
  surname: string
  first_name: string
  middle_name: string | null
  suffix: string | null
  /** Contact numbers, comma-separated */
  contact_number: string | null
  email: string | null
  sex: string | null
  civil_status: string | null
  /** ISO date */
  date_of_birth: string | null
  employment_status: string | null
  barangay: string | null
  municipality: string | null
  /** Required skills met, of `required` */
  matched: number
  required: number
  matched_skills: string[]
  missing_skills: string[]
}

export interface SkillsDemandVacancySkill {
  skill_id: number
  skill_name: string
  category: string
  /** The vacancy's slots */
  demand: number
  /** Jobseekers living in the vacancy's municipality with the skill, and training completers there */
  supply: number
  trained: number
  /** Jobseekers there beyond the vacancy's slots */
  surplus: number
  /** Slots its municipality's jobseekers can't cover */
  gap: number
  /** Jobseekers with it across the province (record + training) */
  province_supply: number
}

/** A jobseeker counted in a skill's supply (esmdd.skills_demand_supply) */
export interface SkillsDemandSupplier {
  applicant_id: string
  /** Upper case, as on the NSRP */
  surname: string
  first_name: string
  middle_name: string | null
  suffix: string | null
  /** Contact numbers, comma-separated */
  contact_number: string | null
  email: string | null
  municipality: string | null
  /** Counted because they completed a training that teaches the skill */
  from_training: boolean
}

// ─── Skills Demand → By Course (migration 119) ───

/** core.courses level, or null for a course only vacancies name */
export type SkillsDemandCourseLevel = 'shs_strand' | 'techvoc' | 'tertiary' | 'graduate'

/** One course of the By Course table (esmdd.skills_demand_courses_search) */
export interface SkillsDemandCourseRow {
  course_key: string
  course: string
  level: SkillsDemandCourseLevel | null
  /** Agusan del Sur jobseekers with the course on their education record, province-wide */
  applicants: number
  /** The same count per municipality, in LANDING_MUNICIPALITIES order (Bayugan … Veruela) */
  places: number[]
  /** Open vacancies that ask for the course, and their slots */
  vacancies: number
  demand_slots: number
  /** The municipalities' own shortages added up: each one's demand minus the jobseekers living there */
  gap: number
}

export interface SkillsDemandCourseFilters {
  search: string
  /** 'ALL', a course level, or 'OTHER' (no level) */
  level: string
  municipality: string
  supply: SkillsDemandSupply
}

/** Totals above the course table (esmdd.skills_demand_courses_summary) */
export interface SkillsDemandCourseSummary {
  courses_on_record: number
  courses_in_demand: number
  /** Asked for by open vacancies, and no jobseeker in the province has it */
  courses_without_supply: number
  total_demand: number
}

/** One municipality of a course (esmdd.skills_demand_course_places) */
export type SkillsDemandCoursePlace = Omit<SkillsDemandPlace, 'trained'>

/** A jobseeker who has a course (esmdd.skills_demand_course_supply) */
export type SkillsDemandCourseSupplier = Omit<SkillsDemandSupplier, 'from_training'>

// ─── Training attachments (migration 124) ───

/** A picture / PDF attached to a training (esmdd.skills_training_attachments) */
export interface SkillsTrainingAttachmentRow {
  id: string
  training_id: string
  uploaded_by: string | null
  filename: string
  /** <training_id>/<random>-<filename> in the private bucket */
  path: string
  mime_type: string | null
  size: number | null
  created_at: string
  updated_at: string
}

/** Private bucket: files are opened with short-lived signed URLs */
export const SKILLS_TRAINING_ATTACHMENT_BUCKET = 'skills-training-attachments'
export const SKILLS_TRAINING_ATTACHMENT_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf']
export const SKILLS_TRAINING_ATTACHMENT_ACCEPT = '.jpg,.jpeg,.png,.webp,.pdf'
export const SKILLS_TRAINING_ATTACHMENT_MAX_SIZE_MB = 20
export const SKILLS_TRAINING_ATTACHMENT_MAX_FILES = 10
