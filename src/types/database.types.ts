export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.15"
  }
  applicants: {
    Tables: {
      applicant_experiences: {
        Row: {
          company_name: string | null
          description: string
          end_date: string | null
          id: number
          job_title: string | null
          profile_id: string | null
          start_date: string | null
        }
        ComputedFields: never
        Insert: {
          company_name?: string | null
          description: string
          end_date?: string | null
          id?: never
          job_title?: string | null
          profile_id?: string | null
          start_date?: string | null
        }
        Update: {
          company_name?: string | null
          description?: string
          end_date?: string | null
          id?: never
          job_title?: string | null
          profile_id?: string | null
          start_date?: string | null
        }
        Relationships: []
      }
      applicant_offices: {
        Row: {
          added_at: string
          added_by: string | null
          applicant_id: string
          office_key: string
        }
        ComputedFields: never
        Insert: {
          added_at?: string
          added_by?: string | null
          applicant_id: string
          office_key: string
        }
        Update: {
          added_at?: string
          added_by?: string | null
          applicant_id?: string
          office_key?: string
        }
        Relationships: [
          {
            foreignKeyName: "applicant_offices_applicant_id_fkey"
            columns: ["applicant_id"]
            isOneToOne: false
            referencedRelation: "applicants"
            referencedColumns: ["id"]
          },
        ]
      }
      applicant_requirement_media: {
        Row: {
          alt_text: string | null
          applicant_requirement_id: number | null
          created_at: string
          description: string | null
          filename: string | null
          id: number
          mime_type: string | null
          path: string | null
          profiles_id: string | null
          size: number | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          alt_text?: string | null
          applicant_requirement_id?: number | null
          created_at?: string
          description?: string | null
          filename?: string | null
          id?: never
          mime_type?: string | null
          path?: string | null
          profiles_id?: string | null
          size?: number | null
          updated_at?: string | null
        }
        Update: {
          alt_text?: string | null
          applicant_requirement_id?: number | null
          created_at?: string
          description?: string | null
          filename?: string | null
          id?: never
          mime_type?: string | null
          path?: string | null
          profiles_id?: string | null
          size?: number | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "applicant_requirement_media_applicant_requirement_id_fkey"
            columns: ["applicant_requirement_id"]
            isOneToOne: false
            referencedRelation: "applicant_requirements"
            referencedColumns: ["id"]
          },
        ]
      }
      applicant_requirements: {
        Row: {
          created_at: string
          id: number
          profile_id: string | null
          remarks: string | null
          requirement_id: number | null
          spes_form_id: string | null
          status: Database["core"]["Enums"]["status_type"] | null
          status_remarks: string | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: number
          profile_id?: string | null
          remarks?: string | null
          requirement_id?: number | null
          spes_form_id?: string | null
          status?: Database["core"]["Enums"]["status_type"] | null
          status_remarks?: string | null
          updated_at?: string | null
        }
        Update: {
          created_at?: string
          id?: number
          profile_id?: string | null
          remarks?: string | null
          requirement_id?: number | null
          spes_form_id?: string | null
          status?: Database["core"]["Enums"]["status_type"] | null
          status_remarks?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "applicant_requirements_spes_form_id_fkey"
            columns: ["spes_form_id"]
            isOneToOne: false
            referencedRelation: "spes_form"
            referencedColumns: ["id"]
          },
        ]
      }
      applicant_skill_index: {
        Row: {
          applicant_id: string
          skill_id: number | null
          skill_key: string
          skill_text: string
          source: string
        }
        ComputedFields: never
        Insert: {
          applicant_id: string
          skill_id?: number | null
          skill_key: string
          skill_text: string
          source: string
        }
        Update: {
          applicant_id?: string
          skill_id?: number | null
          skill_key?: string
          skill_text?: string
          source?: string
        }
        Relationships: [
          {
            foreignKeyName: "applicant_skill_index_applicant_id_fkey"
            columns: ["applicant_id"]
            isOneToOne: false
            referencedRelation: "applicants"
            referencedColumns: ["id"]
          },
        ]
      }
      applicant_skill_media: {
        Row: {
          alt_text: string | null
          applicant_skill_id: number | null
          created_at: string
          description: string | null
          filename: string | null
          id: number
          mime_type: string | null
          path: string | null
          size: number | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          alt_text?: string | null
          applicant_skill_id?: number | null
          created_at?: string
          description?: string | null
          filename?: string | null
          id?: never
          mime_type?: string | null
          path?: string | null
          size?: number | null
          updated_at?: string | null
        }
        Update: {
          alt_text?: string | null
          applicant_skill_id?: number | null
          created_at?: string
          description?: string | null
          filename?: string | null
          id?: never
          mime_type?: string | null
          path?: string | null
          size?: number | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "applicant_attachment_media_applicant_skill_id_fkey"
            columns: ["applicant_skill_id"]
            isOneToOne: false
            referencedRelation: "applicant_skills"
            referencedColumns: ["id"]
          },
        ]
      }
      applicant_skills: {
        Row: {
          id: number
          profile_id: string | null
          skill_category: string
          skill_name: string
        }
        ComputedFields: never
        Insert: {
          id?: never
          profile_id?: string | null
          skill_category: string
          skill_name: string
        }
        Update: {
          id?: never
          profile_id?: string | null
          skill_category?: string
          skill_name?: string
        }
        Relationships: []
      }
      applicants: {
        Row: {
          address: NonNullable<Json>
          age: number | null
          assessed_by_name: string | null
          assessment_date: string | null
          barangay_key: string | null
          civil_status: string | null
          contact_numbers: string[] | null
          created_at: string | null
          currently_in_school: boolean | null
          date_of_birth: string
          disabilities: string[] | null
          disability_others: string | null
          documents_submitted: string[] | null
          educational_background: Json | null
          eligibilities: Json | null
          email: string | null
          employment_status: string | null
          employment_type: string | null
          entered_by: string
          entered_by_office: string | null
          first_name: string
          former_ofw_country: string | null
          former_ofw_return_date: string | null
          has_disability: boolean | null
          height_ft: number | null
          highest_course: string | null
          highest_education: string | null
          household_id_4ps: string | null
          id: string
          is_4ps_beneficiary: boolean | null
          is_former_ofw: boolean | null
          is_ofw: boolean | null
          is_underemployed: boolean | null
          job_type_preference: string[] | null
          language_proficiencies: Json | null
          middle_name: string | null
          months_looking_for_work: number | null
          municipality_key: string | null
          ofw_country: string | null
          other_skills: string[] | null
          other_skills_specified: string | null
          preferred_local_locations: string[] | null
          preferred_occupations: string[] | null
          preferred_overseas_locations: string[] | null
          profile_id: string | null
          province_key: string | null
          referred_programs: string[] | null
          religion: string | null
          search_text: string | null
          self_employed_type: string | null
          sex: string | null
          suffix: string | null
          surname: string
          tin: string | null
          underemployment: string | null
          underemployment_reasons: string[] | null
          underemployment_wants: string[] | null
          unemployed_reason: string | null
          updated_at: string | null
          vocational_trainings: Json | null
          weekly_work_hours: string | null
          work_experiences: Json | null
          applicant_skill_sources: {
            skill_key: string
            skill_text: string
            source: string
          } | null
          registered_by_label: string | null
          registry_search_text: string | null
        }
        ComputedFields:
          | "applicant_skill_sources"
          | "registered_by_label"
          | "registry_search_text"
        Insert: {
          address?: NonNullable<Json>
          age?: number | null
          assessed_by_name?: string | null
          assessment_date?: string | null
          barangay_key?: string | null
          civil_status?: string | null
          contact_numbers?: string[] | null
          created_at?: string | null
          currently_in_school?: boolean | null
          date_of_birth: string
          disabilities?: string[] | null
          disability_others?: string | null
          documents_submitted?: string[] | null
          educational_background?: Json | null
          eligibilities?: Json | null
          email?: string | null
          employment_status?: string | null
          employment_type?: string | null
          entered_by?: string
          entered_by_office?: string | null
          first_name: string
          former_ofw_country?: string | null
          former_ofw_return_date?: string | null
          has_disability?: boolean | null
          height_ft?: number | null
          highest_course?: string | null
          highest_education?: string | null
          household_id_4ps?: string | null
          id?: string
          is_4ps_beneficiary?: boolean | null
          is_former_ofw?: boolean | null
          is_ofw?: boolean | null
          is_underemployed?: boolean | null
          job_type_preference?: string[] | null
          language_proficiencies?: Json | null
          middle_name?: string | null
          months_looking_for_work?: number | null
          municipality_key?: string | null
          ofw_country?: string | null
          other_skills?: string[] | null
          other_skills_specified?: string | null
          preferred_local_locations?: string[] | null
          preferred_occupations?: string[] | null
          preferred_overseas_locations?: string[] | null
          profile_id?: string | null
          province_key?: string | null
          referred_programs?: string[] | null
          religion?: string | null
          search_text?: string | null
          self_employed_type?: string | null
          sex?: string | null
          suffix?: string | null
          surname: string
          tin?: string | null
          underemployment?: never
          underemployment_reasons?: string[] | null
          underemployment_wants?: string[] | null
          unemployed_reason?: string | null
          updated_at?: string | null
          vocational_trainings?: Json | null
          weekly_work_hours?: string | null
          work_experiences?: Json | null
        }
        Update: {
          address?: NonNullable<Json>
          age?: number | null
          assessed_by_name?: string | null
          assessment_date?: string | null
          barangay_key?: string | null
          civil_status?: string | null
          contact_numbers?: string[] | null
          created_at?: string | null
          currently_in_school?: boolean | null
          date_of_birth?: string
          disabilities?: string[] | null
          disability_others?: string | null
          documents_submitted?: string[] | null
          educational_background?: Json | null
          eligibilities?: Json | null
          email?: string | null
          employment_status?: string | null
          employment_type?: string | null
          entered_by?: string
          entered_by_office?: string | null
          first_name?: string
          former_ofw_country?: string | null
          former_ofw_return_date?: string | null
          has_disability?: boolean | null
          height_ft?: number | null
          highest_course?: string | null
          highest_education?: string | null
          household_id_4ps?: string | null
          id?: string
          is_4ps_beneficiary?: boolean | null
          is_former_ofw?: boolean | null
          is_ofw?: boolean | null
          is_underemployed?: boolean | null
          job_type_preference?: string[] | null
          language_proficiencies?: Json | null
          middle_name?: string | null
          months_looking_for_work?: number | null
          municipality_key?: string | null
          ofw_country?: string | null
          other_skills?: string[] | null
          other_skills_specified?: string | null
          preferred_local_locations?: string[] | null
          preferred_occupations?: string[] | null
          preferred_overseas_locations?: string[] | null
          profile_id?: string | null
          province_key?: string | null
          referred_programs?: string[] | null
          religion?: string | null
          search_text?: string | null
          self_employed_type?: string | null
          sex?: string | null
          suffix?: string | null
          surname?: string
          tin?: string | null
          underemployment?: never
          underemployment_reasons?: string[] | null
          underemployment_wants?: string[] | null
          unemployed_reason?: string | null
          updated_at?: string | null
          vocational_trainings?: Json | null
          weekly_work_hours?: string | null
          work_experiences?: Json | null
        }
        Relationships: []
      }
      applicants_backup_045: {
        Row: {
          backed_up_at: string
          educational_background: Json | null
          id: string
          religion: string | null
        }
        ComputedFields: never
        Insert: {
          backed_up_at?: string
          educational_background?: Json | null
          id: string
          religion?: string | null
        }
        Update: {
          backed_up_at?: string
          educational_background?: Json | null
          id?: string
          religion?: string | null
        }
        Relationships: []
      }
      registration_link_submissions: {
        Row: {
          applicant_id: string | null
          barangay: string | null
          contact_number: string | null
          date_of_birth: string
          first_name: string
          id: string
          link_id: string
          middle_name: string | null
          municipality: string | null
          office_key: string
          payload: NonNullable<Json>
          privacy_consent_at: string
          reviewed_at: string | null
          reviewed_by: string | null
          search_text: string | null
          sex: string | null
          status: string
          submitted_at: string
          surname: string
        }
        ComputedFields: never
        Insert: {
          applicant_id?: string | null
          barangay?: string | null
          contact_number?: string | null
          date_of_birth: string
          first_name: string
          id?: string
          link_id: string
          middle_name?: string | null
          municipality?: string | null
          office_key: string
          payload: NonNullable<Json>
          privacy_consent_at: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          search_text?: never
          sex?: string | null
          status?: string
          submitted_at?: string
          surname: string
        }
        Update: {
          applicant_id?: string | null
          barangay?: string | null
          contact_number?: string | null
          date_of_birth?: string
          first_name?: string
          id?: string
          link_id?: string
          middle_name?: string | null
          municipality?: string | null
          office_key?: string
          payload?: NonNullable<Json>
          privacy_consent_at?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          search_text?: never
          sex?: string | null
          status?: string
          submitted_at?: string
          surname?: string
        }
        Relationships: [
          {
            foreignKeyName: "registration_link_submissions_applicant_id_fkey"
            columns: ["applicant_id"]
            isOneToOne: false
            referencedRelation: "applicants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "registration_link_submissions_link_id_fkey"
            columns: ["link_id"]
            isOneToOne: false
            referencedRelation: "registration_links"
            referencedColumns: ["id"]
          },
        ]
      }
      registration_links: {
        Row: {
          closes_at: string | null
          created_at: string
          created_by: string | null
          id: string
          is_active: boolean
          label: string
          office_key: string
          office_name: string
          pending_count: number
          submission_count: number
          token: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          closes_at?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          is_active?: boolean
          label: string
          office_key?: string
          office_name?: string
          pending_count?: number
          submission_count?: number
          token?: string
          updated_at?: string
        }
        Update: {
          closes_at?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          is_active?: boolean
          label?: string
          office_key?: string
          office_name?: string
          pending_count?: number
          submission_count?: number
          token?: string
          updated_at?: string
        }
        Relationships: []
      }
      spes_form: {
        Row: {
          age: number | null
          applicant_id: string | null
          applied_at: string | null
          availment_1_establishment: string | null
          availment_1_spes_id: string | null
          availment_1_year: string | null
          availment_2_establishment: string | null
          availment_2_spes_id: string | null
          availment_2_year: string | null
          availment_3_establishment: string | null
          availment_3_spes_id: string | null
          availment_3_year: string | null
          availment_4_establishment: string | null
          availment_4_spes_id: string | null
          availment_4_year: string | null
          citizenship: string | null
          civil_status:
            | Database["applicants"]["Enums"]["spes_civil_status_type"]
            | null
          contact_number: string | null
          created_at: string
          date_of_birth: string
          elementary_date_of_attendance: string | null
          elementary_degree_course: string | null
          elementary_school_name: string | null
          elementary_year_level: string | null
          email_address: string | null
          father_contact_no: string | null
          father_name: string | null
          father_occupation: string | null
          first_name: string
          gsis_beneficiary_relationship: string | null
          has_application_letter: boolean
          has_birth_certificate: boolean
          has_income_proof: boolean
          has_osy_certification: boolean
          has_passing_grade_proof: boolean
          has_passport_photo: boolean
          has_registrar_certification: boolean
          has_resume: boolean
          has_spes_form: boolean
          id: string
          middle_name: string | null
          mother_contact_no: string | null
          mother_maiden_name: string | null
          mother_occupation: string | null
          municipality: string | null
          office_municipality: string | null
          orientation_at: string | null
          orientation_note: string | null
          other_dole_interventions: string | null
          parents_status: Database["applicants"]["Enums"]["spes_parents_status_type"][]
          permanent_address: string | null
          place_of_birth: string | null
          present_address: string | null
          profile_id: string | null
          remarks: string | null
          secondary_date_of_attendance: string | null
          secondary_degree_course: string | null
          secondary_school_name: string | null
          secondary_year_level: string | null
          sex: Database["applicants"]["Enums"]["spes_sex_type"] | null
          social_media_account: string | null
          special_skills: string[]
          status: string
          student_category:
            | Database["applicants"]["Enums"]["spes_student_category_type"]
            | null
          surname: string
          techvoc_date_of_attendance: string | null
          techvoc_degree_course: string | null
          techvoc_school_name: string | null
          techvoc_year_level: string | null
          tertiary_date_of_attendance: string | null
          tertiary_degree_course: string | null
          tertiary_school_name: string | null
          tertiary_year_level: string | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          age?: number | null
          applicant_id?: string | null
          applied_at?: string | null
          availment_1_establishment?: string | null
          availment_1_spes_id?: string | null
          availment_1_year?: string | null
          availment_2_establishment?: string | null
          availment_2_spes_id?: string | null
          availment_2_year?: string | null
          availment_3_establishment?: string | null
          availment_3_spes_id?: string | null
          availment_3_year?: string | null
          availment_4_establishment?: string | null
          availment_4_spes_id?: string | null
          availment_4_year?: string | null
          citizenship?: string | null
          civil_status?:
            | Database["applicants"]["Enums"]["spes_civil_status_type"]
            | null
          contact_number?: string | null
          created_at?: string
          date_of_birth: string
          elementary_date_of_attendance?: string | null
          elementary_degree_course?: string | null
          elementary_school_name?: string | null
          elementary_year_level?: string | null
          email_address?: string | null
          father_contact_no?: string | null
          father_name?: string | null
          father_occupation?: string | null
          first_name: string
          gsis_beneficiary_relationship?: string | null
          has_application_letter?: boolean
          has_birth_certificate?: boolean
          has_income_proof?: boolean
          has_osy_certification?: boolean
          has_passing_grade_proof?: boolean
          has_passport_photo?: boolean
          has_registrar_certification?: boolean
          has_resume?: boolean
          has_spes_form?: boolean
          id?: string
          middle_name?: string | null
          mother_contact_no?: string | null
          mother_maiden_name?: string | null
          mother_occupation?: string | null
          municipality?: string | null
          office_municipality?: string | null
          orientation_at?: string | null
          orientation_note?: string | null
          other_dole_interventions?: string | null
          parents_status?: Database["applicants"]["Enums"]["spes_parents_status_type"][]
          permanent_address?: string | null
          place_of_birth?: string | null
          present_address?: string | null
          profile_id?: string | null
          remarks?: string | null
          secondary_date_of_attendance?: string | null
          secondary_degree_course?: string | null
          secondary_school_name?: string | null
          secondary_year_level?: string | null
          sex?: Database["applicants"]["Enums"]["spes_sex_type"] | null
          social_media_account?: string | null
          special_skills?: string[]
          status?: string
          student_category?:
            | Database["applicants"]["Enums"]["spes_student_category_type"]
            | null
          surname: string
          techvoc_date_of_attendance?: string | null
          techvoc_degree_course?: string | null
          techvoc_school_name?: string | null
          techvoc_year_level?: string | null
          tertiary_date_of_attendance?: string | null
          tertiary_degree_course?: string | null
          tertiary_school_name?: string | null
          tertiary_year_level?: string | null
          updated_at?: string | null
        }
        Update: {
          age?: number | null
          applicant_id?: string | null
          applied_at?: string | null
          availment_1_establishment?: string | null
          availment_1_spes_id?: string | null
          availment_1_year?: string | null
          availment_2_establishment?: string | null
          availment_2_spes_id?: string | null
          availment_2_year?: string | null
          availment_3_establishment?: string | null
          availment_3_spes_id?: string | null
          availment_3_year?: string | null
          availment_4_establishment?: string | null
          availment_4_spes_id?: string | null
          availment_4_year?: string | null
          citizenship?: string | null
          civil_status?:
            | Database["applicants"]["Enums"]["spes_civil_status_type"]
            | null
          contact_number?: string | null
          created_at?: string
          date_of_birth?: string
          elementary_date_of_attendance?: string | null
          elementary_degree_course?: string | null
          elementary_school_name?: string | null
          elementary_year_level?: string | null
          email_address?: string | null
          father_contact_no?: string | null
          father_name?: string | null
          father_occupation?: string | null
          first_name?: string
          gsis_beneficiary_relationship?: string | null
          has_application_letter?: boolean
          has_birth_certificate?: boolean
          has_income_proof?: boolean
          has_osy_certification?: boolean
          has_passing_grade_proof?: boolean
          has_passport_photo?: boolean
          has_registrar_certification?: boolean
          has_resume?: boolean
          has_spes_form?: boolean
          id?: string
          middle_name?: string | null
          mother_contact_no?: string | null
          mother_maiden_name?: string | null
          mother_occupation?: string | null
          municipality?: string | null
          office_municipality?: string | null
          orientation_at?: string | null
          orientation_note?: string | null
          other_dole_interventions?: string | null
          parents_status?: Database["applicants"]["Enums"]["spes_parents_status_type"][]
          permanent_address?: string | null
          place_of_birth?: string | null
          present_address?: string | null
          profile_id?: string | null
          remarks?: string | null
          secondary_date_of_attendance?: string | null
          secondary_degree_course?: string | null
          secondary_school_name?: string | null
          secondary_year_level?: string | null
          sex?: Database["applicants"]["Enums"]["spes_sex_type"] | null
          social_media_account?: string | null
          special_skills?: string[]
          status?: string
          student_category?:
            | Database["applicants"]["Enums"]["spes_student_category_type"]
            | null
          surname?: string
          techvoc_date_of_attendance?: string | null
          techvoc_degree_course?: string | null
          techvoc_school_name?: string | null
          techvoc_year_level?: string | null
          tertiary_date_of_attendance?: string | null
          tertiary_degree_course?: string | null
          tertiary_school_name?: string | null
          tertiary_year_level?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "spes_form_applicant_id_fkey"
            columns: ["applicant_id"]
            isOneToOne: false
            referencedRelation: "applicants"
            referencedColumns: ["id"]
          },
        ]
      }
      sr_profiles: {
        Row: {
          applicant_id: string
          barangay: string
          barangay_key: string
          is_agusan: boolean
          lpii_tag: Database["public"]["Enums"]["lpii_type"] | null
          municipality: string
          municipality_key: string
          province: string
          sort_at: string | null
        }
        ComputedFields: never
        Insert: {
          applicant_id: string
          barangay: string
          barangay_key: string
          is_agusan: boolean
          lpii_tag?: Database["public"]["Enums"]["lpii_type"] | null
          municipality: string
          municipality_key: string
          province: string
          sort_at?: string | null
        }
        Update: {
          applicant_id?: string
          barangay?: string
          barangay_key?: string
          is_agusan?: boolean
          lpii_tag?: Database["public"]["Enums"]["lpii_type"] | null
          municipality?: string
          municipality_key?: string
          province?: string
          sort_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "sr_profiles_applicant_id_fkey"
            columns: ["applicant_id"]
            isOneToOne: true
            referencedRelation: "applicants"
            referencedColumns: ["id"]
          },
        ]
      }
      sr_skills: {
        Row: {
          applicant_id: string
          category: string
          ord: number
          skill_key: string
          skill_name: string
          source: string
        }
        ComputedFields: never
        Insert: {
          applicant_id: string
          category: string
          ord: number
          skill_key: string
          skill_name: string
          source?: string
        }
        Update: {
          applicant_id?: string
          category?: string
          ord?: number
          skill_key?: string
          skill_name?: string
          source?: string
        }
        Relationships: [
          {
            foreignKeyName: "sr_skills_applicant_id_fkey"
            columns: ["applicant_id"]
            isOneToOne: false
            referencedRelation: "applicants"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      account_matches: {
        Args: { p_applicant_id: string }
        Returns: {
          account_verified: boolean
          date_of_birth: string
          online_id: string
          other_name: string
          record_id: string
          registered_by: string
        }[]
      }
      api_applicants_by_location: {
        Args: {
          p_barangay?: string
          p_limit?: number
          p_municipality?: string
          p_offset?: number
          p_province?: string
        }
        Returns: Json
      }
      api_register_applicant: { Args: { p_row: Json }; Returns: Json }
      applicant_barangay: { Args: { p_address: Json }; Returns: string }
      applicant_in_my_municipality: {
        Args: { p_applicant_id: string }
        Returns: boolean
      }
      applicant_municipality: { Args: { p_address: Json }; Returns: string }
      applicant_registry_municipalities: {
        Args: Record<PropertyKey, never>
        Returns: string[]
      }
      applicant_registry_page: {
        Args: {
          p_employment_status?: string
          p_entered_by?: string
          p_gender?: string
          p_limit?: number
          p_municipality?: string
          p_offset?: number
          p_program?: string
          p_search?: string
        }
        Returns: {
          applicant: Database["applicants"]["Tables"]["applicants"]["Row"]
          total_count: number
        }[]
      }
      applicant_registry_stats: {
        Args: Record<PropertyKey, never>
        Returns: {
          by_applicant: number
          by_municipal_peso: number
          by_provincial_peso: number
          gip: number
          spes: number
          total: number
          tupad: number
        }[]
      }
      applicant_skill_sources: {
        Args: {
          p_applicant: Omit<
            Database["applicants"]["Tables"]["applicants"]["Row"],
            Database["applicants"]["Tables"]["applicants"]["ComputedFields"]
          >
        }
        Returns: {
          skill_key: string
          skill_text: string
          source: string
        }[]
      }
      assert_entries_have_documents: {
        Args: {
          p_entries: Json
          p_kind: string
          p_owner_id: string
          p_title_key: string
        }
        Returns: undefined
      }
      can_edit_spes_form: { Args: { p_form_id: string }; Returns: boolean }
      connect_account: {
        Args: { p_online_id: string; p_record_id: string }
        Returns: undefined
      }
      find_registered_elsewhere: {
        Args: {
          p_date_of_birth?: string
          p_first_name: string
          p_surname: string
        }
        Returns: {
          municipality: string
        }[]
      }
      has_all_verification_documents_approved: {
        Args: { p_profile_id: string }
        Returns: boolean
      }
      highest_education_course: {
        Args: { p_background: Json }
        Returns: string
      }
      highest_education_level: { Args: { p_background: Json }; Returns: string }
      in_my_municipality: { Args: { p_address: Json }; Returns: boolean }
      is_same_person: {
        Args: {
          a: Omit<
            Database["applicants"]["Tables"]["applicants"]["Row"],
            Database["applicants"]["Tables"]["applicants"]["ComputedFields"]
          >
          b: Omit<
            Database["applicants"]["Tables"]["applicants"]["Row"],
            Database["applicants"]["Tables"]["applicants"]["ComputedFields"]
          >
        }
        Returns: boolean
      }
      is_verified_account: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      my_applicant_ids: { Args: Record<PropertyKey, never>; Returns: string[] }
      my_office_applicant_ids: {
        Args: Record<PropertyKey, never>
        Returns: string[]
      }
      my_spes_form_ids: { Args: Record<PropertyKey, never>; Returns: string[] }
      owns_applicant: { Args: { p_applicant_id: string }; Returns: boolean }
      owns_spes_form: { Args: { p_form_id: string }; Returns: boolean }
      profile_in_my_municipality: {
        Args: { p_profile_id: string }
        Returns: boolean
      }
      reapply_spes_form: {
        Args: Record<PropertyKey, never>
        Returns: {
          age: number | null
          applicant_id: string | null
          applied_at: string | null
          availment_1_establishment: string | null
          availment_1_spes_id: string | null
          availment_1_year: string | null
          availment_2_establishment: string | null
          availment_2_spes_id: string | null
          availment_2_year: string | null
          availment_3_establishment: string | null
          availment_3_spes_id: string | null
          availment_3_year: string | null
          availment_4_establishment: string | null
          availment_4_spes_id: string | null
          availment_4_year: string | null
          citizenship: string | null
          civil_status:
            | Database["applicants"]["Enums"]["spes_civil_status_type"]
            | null
          contact_number: string | null
          created_at: string
          date_of_birth: string
          elementary_date_of_attendance: string | null
          elementary_degree_course: string | null
          elementary_school_name: string | null
          elementary_year_level: string | null
          email_address: string | null
          father_contact_no: string | null
          father_name: string | null
          father_occupation: string | null
          first_name: string
          gsis_beneficiary_relationship: string | null
          has_application_letter: boolean
          has_birth_certificate: boolean
          has_income_proof: boolean
          has_osy_certification: boolean
          has_passing_grade_proof: boolean
          has_passport_photo: boolean
          has_registrar_certification: boolean
          has_resume: boolean
          has_spes_form: boolean
          id: string
          middle_name: string | null
          mother_contact_no: string | null
          mother_maiden_name: string | null
          mother_occupation: string | null
          municipality: string | null
          office_municipality: string | null
          orientation_at: string | null
          orientation_note: string | null
          other_dole_interventions: string | null
          parents_status: Database["applicants"]["Enums"]["spes_parents_status_type"][]
          permanent_address: string | null
          place_of_birth: string | null
          present_address: string | null
          profile_id: string | null
          remarks: string | null
          secondary_date_of_attendance: string | null
          secondary_degree_course: string | null
          secondary_school_name: string | null
          secondary_year_level: string | null
          sex: Database["applicants"]["Enums"]["spes_sex_type"] | null
          social_media_account: string | null
          special_skills: string[]
          status: string
          student_category:
            | Database["applicants"]["Enums"]["spes_student_category_type"]
            | null
          surname: string
          techvoc_date_of_attendance: string | null
          techvoc_degree_course: string | null
          techvoc_school_name: string | null
          techvoc_year_level: string | null
          tertiary_date_of_attendance: string | null
          tertiary_degree_course: string | null
          tertiary_school_name: string | null
          tertiary_year_level: string | null
          updated_at: string | null
        }
        SetofOptions: {
          from: "*"
          to: "spes_form"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      rebuild_applicant_skill_index: {
        Args: { p_applicant_id: string }
        Returns: undefined
      }
      registered_by_label: {
        Args: {
          a: Omit<
            Database["applicants"]["Tables"]["applicants"]["Row"],
            Database["applicants"]["Tables"]["applicants"]["ComputedFields"]
          >
        }
        Returns: string
      }
      registration_link_public: {
        Args: { p_token: string }
        Returns: {
          is_open: boolean
          is_provincial: boolean
          label: string
          office_name: string
        }[]
      }
      registry_name_key: { Args: { p_value: string }; Returns: string }
      registry_search_text: {
        Args: {
          a: Omit<
            Database["applicants"]["Tables"]["applicants"]["Row"],
            Database["applicants"]["Tables"]["applicants"]["ComputedFields"]
          >
        }
        Returns: string
      }
      report_answer_base: {
        Args: { p_from: string; p_municipality: string; p_to: string }
        Returns: {
          applicant_id: string
          area_key: string
          area_label: string
          area_order: number
          is_employed: boolean
          is_underemployed: boolean
          job_types: string[]
          local_locations: string[]
          overseas_locations: string[]
          underemployment_reasons: string[]
          underemployment_wants: string[]
        }[]
      }
      report_applicant_base: {
        Args: { p_from: string; p_municipality: string; p_to: string }
        Returns: {
          age_years: number
          area_key: string
          area_label: string
          area_order: number
          has_disability: boolean
          highest_education: string
          is_4ps: boolean
          is_employed: boolean
          is_former_ofw: boolean
          is_ofw: boolean
          months_looking: number
          preferred_occupations: string[]
          registered_month: string
          unemployed_reason: string
        }[]
      }
      report_applicants_by_age: {
        Args: { p_from: string; p_municipality?: string; p_to: string }
        Returns: {
          age_15_24: number
          age_25_34: number
          age_35_44: number
          age_45_54: number
          age_55_64: number
          age_65_up: number
          area: string
          total: number
          unspecified: number
        }[]
      }
      report_applicants_by_course: {
        Args: { p_from: string; p_municipality?: string; p_to: string }
        Returns: {
          course: string
          employed: number
          total: number
          unemployed: number
        }[]
      }
      report_applicants_by_education: {
        Args: { p_from: string; p_municipality?: string; p_to: string }
        Returns: {
          area: string
          college: number
          elementary: number
          post_graduate: number
          secondary: number
          senior_high: number
          tech_voc: number
          total: number
          unspecified: number
        }[]
      }
      report_applicants_by_employment: {
        Args: { p_from: string; p_municipality?: string; p_to: string }
        Returns: {
          area: string
          employed: number
          total: number
          underemployed: number
          unemployed: number
        }[]
      }
      report_applicants_by_job_preference: {
        Args: { p_from: string; p_municipality?: string; p_to: string }
        Returns: {
          area: string
          either: number
          full_time: number
          part_time: number
          total: number
          unspecified: number
        }[]
      }
      report_applicants_by_sector: {
        Args: { p_from: string; p_municipality?: string; p_to: string }
        Returns: {
          area: string
          former_ofw: number
          four_ps: number
          ofw: number
          pwd: number
          total: number
        }[]
      }
      report_applicants_by_sex: {
        Args: { p_from: string; p_municipality?: string; p_to: string }
        Returns: {
          area: string
          female: number
          male: number
          total: number
          unspecified: number
        }[]
      }
      report_area_key: {
        Args: { p_barangay: string; p_home: string; p_town: string }
        Returns: string
      }
      report_area_label: {
        Args: { p_barangay: string; p_home: string; p_town: string }
        Returns: string
      }
      report_area_order: {
        Args: { p_barangay: string; p_home: string; p_town: string }
        Returns: number
      }
      report_barangay: { Args: { p_address: Json }; Returns: string }
      report_check_period: {
        Args: { p_from: string; p_to: string }
        Returns: undefined
      }
      report_preferred_occupations: {
        Args: { p_from: string; p_municipality?: string; p_to: string }
        Returns: {
          jobseekers: number
          occupation: string
          unemployed: number
        }[]
      }
      report_preferred_work_locations: {
        Args: { p_from: string; p_municipality?: string; p_to: string }
        Returns: {
          jobseekers: number
          location: string
          scope: string
          unemployed: number
        }[]
      }
      report_registration_trend: {
        Args: { p_from: string; p_municipality?: string; p_to: string }
        Returns: {
          employed: number
          month: string
          total: number
          unemployed: number
        }[]
      }
      report_town: { Args: { p_municipality: string }; Returns: string }
      report_underemployment_answers: {
        Args: { p_from: string; p_municipality?: string; p_to: string }
        Returns: {
          answer: string
          applicants: number
          question: string
        }[]
      }
      report_unemployed_by_duration: {
        Args: { p_from: string; p_municipality?: string; p_to: string }
        Returns: {
          area: string
          months_1_3: number
          months_4_6: number
          months_7_11: number
          total: number
          under_1: number
          unspecified: number
          year_up: number
        }[]
      }
      report_unemployed_by_reason: {
        Args: { p_from: string; p_municipality?: string; p_to: string }
        Returns: {
          area: string
          family: number
          finished_contract: number
          fresh_graduate: number
          laid_off: number
          other: number
          resigned: number
          retired: number
          total: number
          unspecified: number
        }[]
      }
      search_applicant_registry: {
        Args: {
          p_employment_status?: string
          p_entered_by?: string
          p_gender?: string
          p_municipality?: string
          p_program?: string
          p_search?: string
        }
        Returns: {
          address: NonNullable<Json>
          age: number | null
          assessed_by_name: string | null
          assessment_date: string | null
          barangay_key: string | null
          civil_status: string | null
          contact_numbers: string[] | null
          created_at: string | null
          currently_in_school: boolean | null
          date_of_birth: string
          disabilities: string[] | null
          disability_others: string | null
          documents_submitted: string[] | null
          educational_background: Json | null
          eligibilities: Json | null
          email: string | null
          employment_status: string | null
          employment_type: string | null
          entered_by: string
          entered_by_office: string | null
          first_name: string
          former_ofw_country: string | null
          former_ofw_return_date: string | null
          has_disability: boolean | null
          height_ft: number | null
          highest_course: string | null
          highest_education: string | null
          household_id_4ps: string | null
          id: string
          is_4ps_beneficiary: boolean | null
          is_former_ofw: boolean | null
          is_ofw: boolean | null
          is_underemployed: boolean | null
          job_type_preference: string[] | null
          language_proficiencies: Json | null
          middle_name: string | null
          months_looking_for_work: number | null
          municipality_key: string | null
          ofw_country: string | null
          other_skills: string[] | null
          other_skills_specified: string | null
          preferred_local_locations: string[] | null
          preferred_occupations: string[] | null
          preferred_overseas_locations: string[] | null
          profile_id: string | null
          province_key: string | null
          referred_programs: string[] | null
          religion: string | null
          search_text: string | null
          self_employed_type: string | null
          sex: string | null
          suffix: string | null
          surname: string
          tin: string | null
          underemployment: string | null
          underemployment_reasons: string[] | null
          underemployment_wants: string[] | null
          unemployed_reason: string | null
          updated_at: string | null
          vocational_trainings: Json | null
          weekly_work_hours: string | null
          work_experiences: Json | null
        }[]
        SetofOptions: {
          from: "*"
          to: "applicants"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      serve_registered_applicant: {
        Args: {
          p_date_of_birth: string
          p_first_name: string
          p_surname: string
        }
        Returns: string
      }
      skill_repository_applicants: {
        Args: {
          p_limit?: number
          p_lpii?: string
          p_municipality: string
          p_offset?: number
          p_search?: string
          p_skill?: string
        }
        Returns: {
          barangay: string
          contact_number: string
          email: string
          employment_status: string
          first_name: string
          highest_education: string
          id: string
          lpii_tag: string
          middle_name: string
          municipality: string
          profile_id: string
          province: string
          skills: Json
          suffix: string
          surname: string
          total_count: number
        }[]
      }
      skill_repository_municipality: { Args: { p_name: string }; Returns: Json }
      skill_repository_summary: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      spes_form_municipalities: {
        Args: Record<PropertyKey, never>
        Returns: string[]
      }
      spes_forms_page: {
        Args: {
          p_desc?: boolean
          p_document_keys?: string[]
          p_limit?: number
          p_municipality?: string
          p_offset?: number
          p_search?: string
          p_sort?: string
          p_status?: string
        }
        Returns: {
          form: Json
          total_count: number
        }[]
      }
      sr_agusan_municipalities: {
        Args: Record<PropertyKey, never>
        Returns: string[]
      }
      sr_agusan_municipality_keys: {
        Args: Record<PropertyKey, never>
        Returns: string[]
      }
      sr_assert_place: { Args: { p_name: string }; Returns: undefined }
      sr_assert_staff: { Args: Record<PropertyKey, never>; Returns: undefined }
      sr_barangay_tag: {
        Args: { p_barangay: string; p_municipality_id: string }
        Returns: Database["public"]["Enums"]["lpii_type"]
      }
      sr_categorize_skill: { Args: { p_name: string }; Returns: string }
      sr_clean_skill: { Args: { p_raw: string }; Returns: string }
      sr_normalize_barangay: { Args: { p_value: string }; Returns: string }
      sr_normalize_geo: { Args: { p_value: string }; Returns: string }
      sr_refresh: { Args: { p_ids?: string[] }; Returns: undefined }
      sr_skill_counts: {
        Args: { p_applicant_ids: string[]; p_limit?: number }
        Returns: Json
      }
      submit_registration_link: {
        Args: { p_payload: Json; p_token: string }
        Returns: string
      }
    }
    Enums: {
      spes_civil_status_type: "Single" | "Married" | "Widow/er" | "Separated"
      spes_parents_status_type:
        | "Living together"
        | "Solo Parent"
        | "Separated"
        | "Person With Disability"
        | "Senior Citizen"
        | "Sugar Plantation Worker"
        | "Indigenous People"
        | "Displaced Worker (1) Local"
        | "Displaced Worker (2) OFW"
      spes_sex_type: "Male" | "Female"
      spes_student_category_type:
        | "Student"
        | "ALS student"
        | "out-of-school (OSY)"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
  core: {
    Tables: {
      biometrics: {
        Row: {
          biometric_type: string | null
          face_embedding: string | null
          id: number
          registered_at: string
          updated_at: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          biometric_type?: string | null
          face_embedding?: string | null
          id?: never
          registered_at?: string
          updated_at?: string | null
          user_id?: string | null
        }
        Update: {
          biometric_type?: string | null
          face_embedding?: string | null
          id?: never
          registered_at?: string
          updated_at?: string | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "biometrics_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      countries: {
        Row: {
          aliases: string | null
          created_at: string
          id: number
          is_active: boolean
          name: string
          requires_specify: boolean
          sort_order: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          aliases?: string | null
          created_at?: string
          id?: never
          is_active?: boolean
          name: string
          requires_specify?: boolean
          sort_order?: number
          updated_at?: string
        }
        Update: {
          aliases?: string | null
          created_at?: string
          id?: never
          is_active?: boolean
          name?: string
          requires_specify?: boolean
          sort_order?: number
          updated_at?: string
        }
        Relationships: []
      }
      courses: {
        Row: {
          abbreviation: string | null
          created_at: string
          field: string | null
          id: number
          is_active: boolean
          level: string
          name: string
          requires_specify: boolean
          sort_order: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          abbreviation?: string | null
          created_at?: string
          field?: string | null
          id?: never
          is_active?: boolean
          level: string
          name: string
          requires_specify?: boolean
          sort_order?: number
          updated_at?: string
        }
        Update: {
          abbreviation?: string | null
          created_at?: string
          field?: string | null
          id?: never
          is_active?: boolean
          level?: string
          name?: string
          requires_specify?: boolean
          sort_order?: number
          updated_at?: string
        }
        Relationships: []
      }
      data_subject_requests: {
        Row: {
          created_at: string
          details: string | null
          id: string
          profile_id: string | null
          request_type: string
          resolution_note: string | null
          resolved_at: string | null
          resolved_by: string | null
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          details?: string | null
          id?: string
          profile_id?: string | null
          request_type: string
          resolution_note?: string | null
          resolved_at?: string | null
          resolved_by?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          details?: string | null
          id?: string
          profile_id?: string | null
          request_type?: string
          resolution_note?: string | null
          resolved_at?: string | null
          resolved_by?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "data_subject_requests_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "data_subject_requests_resolved_by_fkey"
            columns: ["resolved_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      eligibilities: {
        Row: {
          abbreviation: string | null
          created_at: string
          id: number
          is_active: boolean
          issuer: string | null
          kind: string
          name: string
          requires_specify: boolean
          sort_order: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          abbreviation?: string | null
          created_at?: string
          id?: never
          is_active?: boolean
          issuer?: string | null
          kind: string
          name: string
          requires_specify?: boolean
          sort_order?: number
          updated_at?: string
        }
        Update: {
          abbreviation?: string | null
          created_at?: string
          id?: never
          is_active?: boolean
          issuer?: string | null
          kind?: string
          name?: string
          requires_specify?: boolean
          sort_order?: number
          updated_at?: string
        }
        Relationships: []
      }
      languages: {
        Row: {
          aliases: string | null
          created_at: string
          id: number
          is_active: boolean
          kind: string | null
          name: string
          requires_specify: boolean
          sort_order: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          aliases?: string | null
          created_at?: string
          id?: never
          is_active?: boolean
          kind?: string | null
          name: string
          requires_specify?: boolean
          sort_order?: number
          updated_at?: string
        }
        Update: {
          aliases?: string | null
          created_at?: string
          id?: never
          is_active?: boolean
          kind?: string | null
          name?: string
          requires_specify?: boolean
          sort_order?: number
          updated_at?: string
        }
        Relationships: []
      }
      occupations: {
        Row: {
          aliases: string | null
          created_at: string
          field: string | null
          id: number
          is_active: boolean
          name: string
          requires_specify: boolean
          sort_order: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          aliases?: string | null
          created_at?: string
          field?: string | null
          id?: never
          is_active?: boolean
          name: string
          requires_specify?: boolean
          sort_order?: number
          updated_at?: string
        }
        Update: {
          aliases?: string | null
          created_at?: string
          field?: string | null
          id?: never
          is_active?: boolean
          name?: string
          requires_specify?: boolean
          sort_order?: number
          updated_at?: string
        }
        Relationships: []
      }
      privacy_consents: {
        Row: {
          granted_at: string
          id: number
          notice_version: string
          profile_id: string
          purpose: string
          source: string
          withdrawn_at: string | null
        }
        ComputedFields: never
        Insert: {
          granted_at?: string
          id?: never
          notice_version: string
          profile_id: string
          purpose: string
          source?: string
          withdrawn_at?: string | null
        }
        Update: {
          granted_at?: string
          id?: never
          notice_version?: string
          profile_id?: string
          purpose?: string
          source?: string
          withdrawn_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "privacy_consents_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      profile_media: {
        Row: {
          alt_text: string | null
          created_at: string
          description: string | null
          filename: string | null
          id: number
          mime_type: string | null
          path: string | null
          profile_id: string | null
          size: number | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          alt_text?: string | null
          created_at?: string
          description?: string | null
          filename?: string | null
          id?: never
          mime_type?: string | null
          path?: string | null
          profile_id?: string | null
          size?: number | null
          updated_at?: string | null
        }
        Update: {
          alt_text?: string | null
          created_at?: string
          description?: string | null
          filename?: string | null
          id?: never
          mime_type?: string | null
          path?: string | null
          profile_id?: string | null
          size?: number | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "profile_media_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      profile_socials: {
        Row: {
          created_at: string
          id: number
          profile_id: string | null
          social_link: string | null
          social_name: string | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: never
          profile_id?: string | null
          social_link?: string | null
          social_name?: string | null
          updated_at?: string | null
        }
        Update: {
          created_at?: string
          id?: never
          profile_id?: string | null
          social_link?: string | null
          social_name?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "profile_socials_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          barangay: string | null
          birthdate: string | null
          civil_status: string | null
          contact_number: string | null
          created_at: string
          firstname: string | null
          gender: Database["core"]["Enums"]["gender_type"] | null
          geographic: string | null
          height: string | null
          id: string
          is_4ps: boolean | null
          is_pwd: boolean | null
          last_login: string | null
          lastname: string | null
          middlename: string | null
          province: string | null
          region: string | null
          religion: string | null
          role: Database["core"]["Enums"]["user_role"] | null
          status: Database["core"]["Enums"]["status_type"] | null
          status_remarks: string | null
          updated_at: string | null
          username: string | null
        }
        ComputedFields: never
        Insert: {
          barangay?: string | null
          birthdate?: string | null
          civil_status?: string | null
          contact_number?: string | null
          created_at?: string
          firstname?: string | null
          gender?: Database["core"]["Enums"]["gender_type"] | null
          geographic?: string | null
          height?: string | null
          id?: string
          is_4ps?: boolean | null
          is_pwd?: boolean | null
          last_login?: string | null
          lastname?: string | null
          middlename?: string | null
          province?: string | null
          region?: string | null
          religion?: string | null
          role?: Database["core"]["Enums"]["user_role"] | null
          status?: Database["core"]["Enums"]["status_type"] | null
          status_remarks?: string | null
          updated_at?: string | null
          username?: string | null
        }
        Update: {
          barangay?: string | null
          birthdate?: string | null
          civil_status?: string | null
          contact_number?: string | null
          created_at?: string
          firstname?: string | null
          gender?: Database["core"]["Enums"]["gender_type"] | null
          geographic?: string | null
          height?: string | null
          id?: string
          is_4ps?: boolean | null
          is_pwd?: boolean | null
          last_login?: string | null
          lastname?: string | null
          middlename?: string | null
          province?: string | null
          region?: string | null
          religion?: string | null
          role?: Database["core"]["Enums"]["user_role"] | null
          status?: Database["core"]["Enums"]["status_type"] | null
          status_remarks?: string | null
          updated_at?: string | null
          username?: string | null
        }
        Relationships: []
      }
      religions: {
        Row: {
          created_at: string
          id: number
          is_active: boolean
          name: string
          requires_specify: boolean
          sort_order: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: never
          is_active?: boolean
          name: string
          requires_specify?: boolean
          sort_order?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: never
          is_active?: boolean
          name?: string
          requires_specify?: boolean
          sort_order?: number
          updated_at?: string
        }
        Relationships: []
      }
      salary_grade_steps: {
        Row: {
          monthly_salary: number
          salary_grade: number
          schedule_id: number
          step: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          monthly_salary: number
          salary_grade: number
          schedule_id: number
          step: number
          updated_at?: string
        }
        Update: {
          monthly_salary?: number
          salary_grade?: number
          schedule_id?: number
          step?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "salary_grade_steps_schedule_id_fkey"
            columns: ["schedule_id"]
            isOneToOne: false
            referencedRelation: "current_salary_grade_steps"
            referencedColumns: ["schedule_id"]
          },
          {
            foreignKeyName: "salary_grade_steps_schedule_id_fkey"
            columns: ["schedule_id"]
            isOneToOne: false
            referencedRelation: "salary_schedules"
            referencedColumns: ["id"]
          },
        ]
      }
      salary_schedules: {
        Row: {
          created_at: string
          effective_date: string
          id: number
          is_active: boolean
          issuance: string | null
          name: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          effective_date: string
          id?: never
          is_active?: boolean
          issuance?: string | null
          name: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          effective_date?: string
          id?: never
          is_active?: boolean
          issuance?: string | null
          name?: string
          updated_at?: string
        }
        Relationships: []
      }
      skill_aliases: {
        Row: {
          alias: string
          alias_key: string | null
          created_at: string
          created_by: string | null
          id: number
          skill_id: number
        }
        ComputedFields: never
        Insert: {
          alias: string
          alias_key?: never
          created_at?: string
          created_by?: string | null
          id?: never
          skill_id: number
        }
        Update: {
          alias?: string
          alias_key?: never
          created_at?: string
          created_by?: string | null
          id?: never
          skill_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "skill_aliases_skill_id_fkey"
            columns: ["skill_id"]
            isOneToOne: false
            referencedRelation: "skills"
            referencedColumns: ["id"]
          },
        ]
      }
      skill_ignored_keys: {
        Row: {
          created_at: string
          created_by: string | null
          key: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          key: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          key?: string
        }
        Relationships: []
      }
      skills: {
        Row: {
          category: string | null
          created_at: string
          created_by: string | null
          id: number
          is_active: boolean
          name: string
          skill_key: string | null
          sort_order: number
          source: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          category?: string | null
          created_at?: string
          created_by?: string | null
          id?: never
          is_active?: boolean
          name: string
          skill_key?: never
          sort_order?: number
          source?: string
          updated_at?: string
        }
        Update: {
          category?: string | null
          created_at?: string
          created_by?: string | null
          id?: never
          is_active?: boolean
          name?: string
          skill_key?: never
          sort_order?: number
          source?: string
          updated_at?: string
        }
        Relationships: []
      }
    }
    Views: {
      current_salary_grade_steps: {
        Row: {
          effective_date: string | null
          issuance: string | null
          monthly_salary: number | null
          salary_grade: number | null
          schedule_id: number | null
          schedule_name: string | null
          step: number | null
        }
        ComputedFields: never
        Relationships: []
      }
    }
    Functions: {
      accept_privacy_notice: { Args: { p_purposes: string[] }; Returns: Json }
      account_in_my_office: { Args: { p_profile_id: string }; Returns: boolean }
      add_skill_from_wording: {
        Args: { p_category: string; p_name: string; p_wording: string }
        Returns: number
      }
      admin_delete_account: {
        Args: { p_profile_id: string }
        Returns: undefined
      }
      admin_directory_locations: {
        Args: Record<PropertyKey, never>
        Returns: {
          barangay: string
          geographic: string
          province: string
          region: string
        }[]
      }
      admin_directory_page: {
        Args: {
          p_barangay?: string
          p_desc?: boolean
          p_geographic?: string
          p_has_documents?: boolean
          p_limit?: number
          p_offset?: number
          p_profile_id?: string
          p_province?: string
          p_region?: string
          p_search?: string
          p_sort?: string
          p_status?: string
        }
        Returns: {
          email: string
          profile: Json
          total_count: number
        }[]
      }
      admin_find_peso_account: {
        Args: {
          p_email: string
          p_municipality?: string
          p_province?: string
          p_role: string
        }
        Returns: {
          account_name: string
          conflict: string
          profile_id: string
        }[]
      }
      admin_list_accounts: {
        Args: {
          p_desc?: boolean
          p_limit?: number
          p_offset?: number
          p_role?: string
          p_search?: string
          p_sort?: string
          p_status?: string
        }
        Returns: {
          avatar_path: string
          email: string
          profile: Json
          total_count: number
        }[]
      }
      admin_list_data_subject_requests: {
        Args: { p_limit?: number; p_offset?: number; p_status?: string }
        Returns: {
          created_at: string
          details: string
          id: string
          profile_id: string
          request_type: string
          requester_email: string
          requester_name: string
          requester_role: string
          resolution_note: string
          resolved_at: string
          status: string
          total_count: number
        }[]
      }
      admin_profile_locations: {
        Args: Record<PropertyKey, never>
        Returns: {
          barangay: string
          geographic: string
          province: string
          region: string
          samples: Json
          total: number
        }[]
      }
      admin_update_data_subject_request: {
        Args: { p_id: string; p_note?: string; p_status: string }
        Returns: undefined
      }
      collect_personal_data: {
        Args: {
          p_depth: number
          p_result: Json
          p_table: unknown
          p_where: string
        }
        Returns: Json
      }
      current_municipality: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      current_municipality_name: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      current_office_key: { Args: Record<PropertyKey, never>; Returns: string }
      data_subject_request_label: { Args: { p_type: string }; Returns: string }
      directory_has_documents: {
        Args: { p_profile_id: string; p_role: string }
        Returns: boolean
      }
      document_in_my_office: { Args: { p_path: string }; Returns: boolean }
      export_my_data: { Args: Record<PropertyKey, never>; Returns: Json }
      get_user_emails: {
        Args: Record<PropertyKey, never>
        Returns: {
          email: string
          id: string
        }[]
      }
      has_role: { Args: { p_roles: string[] }; Returns: boolean }
      is_authorship_column: { Args: { p_column: string }; Returns: boolean }
      is_document_locked: { Args: { p_path: string }; Returns: boolean }
      is_inactive_account: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      is_my_town: { Args: { p_place: string }; Returns: boolean }
      merge_skills: {
        Args: { p_from: number; p_into: number }
        Returns: undefined
      }
      my_privacy_status: { Args: Record<PropertyKey, never>; Returns: Json }
      normalize_place: { Args: { p_value: string }; Returns: string }
      normalize_skill_key: { Args: { p_value: string }; Returns: string }
      privacy_notice_version: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      purge_rows: {
        Args: { p_depth?: number; p_table: unknown; p_where: string }
        Returns: undefined
      }
      refresh_skill_links: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      relink_skill_keys: { Args: { p_keys: string[] }; Returns: undefined }
      required_privacy_purposes: { Args: { p_role: string }; Returns: string[] }
      resolve_skill_id: { Args: { p_value: string }; Returns: number }
      resolve_skill_names: {
        Args: { p_names: string[] }
        Returns: {
          name: string
          skill_id: number
          skill_name: string
        }[]
      }
      search_skills: {
        Args: { p_limit?: number; p_query: string }
        Returns: {
          category: string
          id: number
          matched_alias: string
          name: string
        }[]
      }
      skill_link_coverage: {
        Args: Record<PropertyKey, never>
        Returns: {
          applicant_linked: number
          applicant_total: number
          vacancy_linked: number
          vacancy_total: number
        }[]
      }
      submit_data_subject_request: {
        Args: { p_details?: string; p_type: string }
        Returns: string
      }
      unmapped_skill_keys: {
        Args: { p_limit?: number; p_offset?: number; p_search?: string }
        Returns: {
          applicant_count: number
          example_text: string
          total_count: number
          vacancy_count: number
          wording_key: string
        }[]
      }
      withdraw_privacy_consent: { Args: { p_purpose: string }; Returns: Json }
    }
    Enums: {
      gender_type:
        | "woman"
        | "man"
        | "cisgender_woman"
        | "cisgender_man"
        | "transgender_woman"
        | "transgender_man"
        | "non_binary"
        | "genderqueer"
        | "genderfluid"
        | "agender"
        | "two_spirit"
        | "intersex"
        | "different_identity"
        | "prefer_not_to_say"
      status_type: "pending" | "approved" | "rejected" | "active" | "inactive"
      user_role:
        | "admin"
        | "applicant"
        | "company_owner"
        | "company_member"
        | "provincial_peso"
        | "municipal_peso"
        | "dole"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
  employers: {
    Tables: {
      companies: {
        Row: {
          business_type: string | null
          company_address: string | null
          company_contact: string | null
          company_description: string | null
          company_email: string | null
          company_name: string
          cover_photo_path: string | null
          created_at: string
          employee_count: number | null
          id: string
          industry: string | null
          latitude: number | null
          logo_path: string | null
          longitude: number | null
          profile_id: string | null
          registration_number: string | null
          updated_at: string
          verification_remarks: string | null
          verification_status: Database["public"]["Enums"]["status_type"] | null
          website: string | null
        }
        ComputedFields: never
        Insert: {
          business_type?: string | null
          company_address?: string | null
          company_contact?: string | null
          company_description?: string | null
          company_email?: string | null
          company_name: string
          cover_photo_path?: string | null
          created_at?: string
          employee_count?: number | null
          id?: string
          industry?: string | null
          latitude?: number | null
          logo_path?: string | null
          longitude?: number | null
          profile_id?: string | null
          registration_number?: string | null
          updated_at?: string
          verification_remarks?: string | null
          verification_status?:
            | Database["public"]["Enums"]["status_type"]
            | null
          website?: string | null
        }
        Update: {
          business_type?: string | null
          company_address?: string | null
          company_contact?: string | null
          company_description?: string | null
          company_email?: string | null
          company_name?: string
          cover_photo_path?: string | null
          created_at?: string
          employee_count?: number | null
          id?: string
          industry?: string | null
          latitude?: number | null
          logo_path?: string | null
          longitude?: number | null
          profile_id?: string | null
          registration_number?: string | null
          updated_at?: string
          verification_remarks?: string | null
          verification_status?:
            | Database["public"]["Enums"]["status_type"]
            | null
          website?: string | null
        }
        Relationships: []
      }
      company_invitations: {
        Row: {
          accepted_at: string | null
          accepted_by: string | null
          company_id: string
          created_at: string
          email: string
          expires_at: string
          id: string
          invited_by: string | null
          member_role: string
          status: string
          token_hash: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          accepted_at?: string | null
          accepted_by?: string | null
          company_id: string
          created_at?: string
          email: string
          expires_at?: string
          id?: string
          invited_by?: string | null
          member_role: string
          status?: string
          token_hash: string
          updated_at?: string
        }
        Update: {
          accepted_at?: string | null
          accepted_by?: string | null
          company_id?: string
          created_at?: string
          email?: string
          expires_at?: string
          id?: string
          invited_by?: string | null
          member_role?: string
          status?: string
          token_hash?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "company_invitations_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      company_link_submissions: {
        Row: {
          business_name: string
          city_municipality: string
          contact_number: string | null
          contact_person_name: string | null
          establishment_id: string | null
          id: string
          link_id: string
          office_key: string
          payload: NonNullable<Json>
          privacy_consent_at: string
          reviewed_at: string | null
          reviewed_by: string | null
          search_text: string | null
          status: string
          submitted_at: string
          tin: string | null
          trade_name: string | null
        }
        ComputedFields: never
        Insert: {
          business_name: string
          city_municipality: string
          contact_number?: string | null
          contact_person_name?: string | null
          establishment_id?: string | null
          id?: string
          link_id: string
          office_key: string
          payload: NonNullable<Json>
          privacy_consent_at: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          search_text?: never
          status?: string
          submitted_at?: string
          tin?: string | null
          trade_name?: string | null
        }
        Update: {
          business_name?: string
          city_municipality?: string
          contact_number?: string | null
          contact_person_name?: string | null
          establishment_id?: string | null
          id?: string
          link_id?: string
          office_key?: string
          payload?: NonNullable<Json>
          privacy_consent_at?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          search_text?: never
          status?: string
          submitted_at?: string
          tin?: string | null
          trade_name?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "company_link_submissions_establishment_id_fkey"
            columns: ["establishment_id"]
            isOneToOne: false
            referencedRelation: "establishments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "company_link_submissions_link_id_fkey"
            columns: ["link_id"]
            isOneToOne: false
            referencedRelation: "company_links"
            referencedColumns: ["id"]
          },
        ]
      }
      company_links: {
        Row: {
          account_count: number
          closes_at: string | null
          created_at: string
          created_by: string | null
          id: string
          is_active: boolean
          label: string
          office_key: string
          office_name: string
          pending_count: number
          submission_count: number
          token: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          account_count?: number
          closes_at?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          is_active?: boolean
          label: string
          office_key?: string
          office_name?: string
          pending_count?: number
          submission_count?: number
          token?: string
          updated_at?: string
        }
        Update: {
          account_count?: number
          closes_at?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          is_active?: boolean
          label?: string
          office_key?: string
          office_name?: string
          pending_count?: number
          submission_count?: number
          token?: string
          updated_at?: string
        }
        Relationships: []
      }
      company_members: {
        Row: {
          company_id: string | null
          created_at: string
          id: number
          member_role: string | null
          profile_id: string | null
          status: Database["public"]["Enums"]["status_type"] | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          company_id?: string | null
          created_at?: string
          id?: number
          member_role?: string | null
          profile_id?: string | null
          status?: Database["public"]["Enums"]["status_type"] | null
          updated_at?: string
        }
        Update: {
          company_id?: string | null
          created_at?: string
          id?: number
          member_role?: string | null
          profile_id?: string | null
          status?: Database["public"]["Enums"]["status_type"] | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "company_members_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      company_team_members: {
        Row: {
          company_id: string
          created_at: string
          full_name: string
          id: string
          photo_path: string | null
          position: string | null
          sort_order: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          company_id: string
          created_at?: string
          full_name: string
          id?: string
          photo_path?: string | null
          position?: string | null
          sort_order?: number
          updated_at?: string
        }
        Update: {
          company_id?: string
          created_at?: string
          full_name?: string
          id?: string
          photo_path?: string | null
          position?: string | null
          sort_order?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "company_team_members_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      employer_requirement_files: {
        Row: {
          alt_text: string | null
          created_at: string
          description: string | null
          employer_requirement_id: number | null
          filename: string
          id: number
          mime_type: string | null
          path: string
          profile_id: string | null
          size: number | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          alt_text?: string | null
          created_at?: string
          description?: string | null
          employer_requirement_id?: number | null
          filename: string
          id?: number
          mime_type?: string | null
          path: string
          profile_id?: string | null
          size?: number | null
          updated_at?: string
        }
        Update: {
          alt_text?: string | null
          created_at?: string
          description?: string | null
          employer_requirement_id?: number | null
          filename?: string
          id?: number
          mime_type?: string | null
          path?: string
          profile_id?: string | null
          size?: number | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "employer_requirement_files_employer_requirement_id_fkey"
            columns: ["employer_requirement_id"]
            isOneToOne: false
            referencedRelation: "employer_requirements"
            referencedColumns: ["id"]
          },
        ]
      }
      employer_requirements: {
        Row: {
          employer_id: string | null
          id: number
          remarks: string | null
          requirement_id: number | null
          status: Database["public"]["Enums"]["status_type"] | null
          status_remarks: string | null
          submitted_at: string | null
        }
        ComputedFields: never
        Insert: {
          employer_id?: string | null
          id?: number
          remarks?: string | null
          requirement_id?: number | null
          status?: Database["public"]["Enums"]["status_type"] | null
          status_remarks?: string | null
          submitted_at?: string | null
        }
        Update: {
          employer_id?: string | null
          id?: number
          remarks?: string | null
          requirement_id?: number | null
          status?: Database["public"]["Enums"]["status_type"] | null
          status_remarks?: string | null
          submitted_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "employer_requirements_employer_id_fkey"
            columns: ["employer_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      establishment_offices: {
        Row: {
          added_at: string
          added_by: string | null
          added_via: string
          establishment_id: string
          office_key: string
        }
        ComputedFields: never
        Insert: {
          added_at?: string
          added_by?: string | null
          added_via: string
          establishment_id: string
          office_key: string
        }
        Update: {
          added_at?: string
          added_by?: string | null
          added_via?: string
          establishment_id?: string
          office_key?: string
        }
        Relationships: [
          {
            foreignKeyName: "establishment_offices_establishment_id_fkey"
            columns: ["establishment_id"]
            isOneToOne: false
            referencedRelation: "establishments"
            referencedColumns: ["id"]
          },
        ]
      }
      establishments: {
        Row: {
          acronym: string | null
          barangay: string | null
          business_name: string
          city_municipality: string | null
          company_id: string | null
          contact_person_name: string | null
          contact_person_position: string | null
          created_at: string
          created_by: string | null
          email_address: string | null
          employer_category: Database["esmdd"]["Enums"]["employer_category_enum"]
          fax_number: string | null
          id: string
          industry_line: string | null
          is_main_office: boolean
          mobile_number: string | null
          owner_president_name: string | null
          private_employer_type:
            | Database["esmdd"]["Enums"]["private_employer_type_enum"]
            | null
          province: string | null
          public_employer_type:
            | Database["esmdd"]["Enums"]["public_employer_type_enum"]
            | null
          remarks: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          source: string
          status: string
          street: string | null
          telephone_number: string | null
          tin: string | null
          total_workforce:
            | Database["esmdd"]["Enums"]["total_workforce_enum"]
            | null
          town_key: string | null
          trade_name: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          acronym?: string | null
          barangay?: string | null
          business_name: string
          city_municipality?: string | null
          company_id?: string | null
          contact_person_name?: string | null
          contact_person_position?: string | null
          created_at?: string
          created_by?: string | null
          email_address?: string | null
          employer_category: Database["esmdd"]["Enums"]["employer_category_enum"]
          fax_number?: string | null
          id?: string
          industry_line?: string | null
          is_main_office?: boolean
          mobile_number?: string | null
          owner_president_name?: string | null
          private_employer_type?:
            | Database["esmdd"]["Enums"]["private_employer_type_enum"]
            | null
          province?: string | null
          public_employer_type?:
            | Database["esmdd"]["Enums"]["public_employer_type_enum"]
            | null
          remarks?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          source?: string
          status?: string
          street?: string | null
          telephone_number?: string | null
          tin?: string | null
          total_workforce?:
            | Database["esmdd"]["Enums"]["total_workforce_enum"]
            | null
          town_key?: never
          trade_name?: string | null
          updated_at?: string
        }
        Update: {
          acronym?: string | null
          barangay?: string | null
          business_name?: string
          city_municipality?: string | null
          company_id?: string | null
          contact_person_name?: string | null
          contact_person_position?: string | null
          created_at?: string
          created_by?: string | null
          email_address?: string | null
          employer_category?: Database["esmdd"]["Enums"]["employer_category_enum"]
          fax_number?: string | null
          id?: string
          industry_line?: string | null
          is_main_office?: boolean
          mobile_number?: string | null
          owner_president_name?: string | null
          private_employer_type?:
            | Database["esmdd"]["Enums"]["private_employer_type_enum"]
            | null
          province?: string | null
          public_employer_type?:
            | Database["esmdd"]["Enums"]["public_employer_type_enum"]
            | null
          remarks?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          source?: string
          status?: string
          street?: string | null
          telephone_number?: string | null
          tin?: string | null
          total_workforce?:
            | Database["esmdd"]["Enums"]["total_workforce_enum"]
            | null
          town_key?: never
          trade_name?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "establishments_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      accept_company_invitation: {
        Args: {
          p_contact_number?: string
          p_firstname: string
          p_lastname: string
          p_token: string
        }
        Returns: undefined
      }
      accept_company_submission: {
        Args: { p_establishment_id?: string; p_submission_id: string }
        Returns: string
      }
      company_directory_page: {
        Args: {
          p_limit?: number
          p_municipality?: string
          p_offset?: number
          p_search?: string
          p_sort?: string
          p_status?: string
          p_with_form2?: boolean
        }
        Returns: {
          business_name: string
          city_municipality: string
          company_id: string
          contact_email: string
          contact_number: string
          contact_person_name: string
          establishment_id: string
          industry_line: string
          province: string
          registered_at: string
          status: string
          tin: string
          total_count: number
          trade_name: string
        }[]
      }
      company_directory_towns: {
        Args: Record<PropertyKey, never>
        Returns: {
          companies: number
          town: string
          town_key: string
        }[]
      }
      company_in_my_office: { Args: { p_company_id: string }; Returns: boolean }
      company_link_public: {
        Args: { p_token: string }
        Returns: {
          is_open: boolean
          is_provincial: boolean
          label: string
          office_name: string
        }[]
      }
      establishment_in_my_office: {
        Args: { p_establishment_id: string }
        Returns: boolean
      }
      find_matching_establishments: {
        Args: { p_business_name: string; p_city: string; p_tin: string }
        Returns: {
          business_name: string
          city_municipality: string
          id: string
          is_mine: boolean
          province: string
          same_town: boolean
          trade_name: string
        }[]
      }
      find_unclaimed_establishments: {
        Args: { p_business_name: string; p_tin: string }
        Returns: {
          business_name: string
          city_municipality: string
          id: string
          province: string
          trade_name: string
        }[]
      }
      get_company_invitation: {
        Args: { p_token: string }
        Returns: {
          company_name: string
          email: string
          has_account: boolean
          is_expired: boolean
          member_role: string
        }[]
      }
      hash_invitation_token: { Args: { p_token: string }; Returns: string }
      home_office_key: {
        Args: { p_province: string; p_town_key: string }
        Returns: string
      }
      invite_company_member: {
        Args: { p_email: string; p_member_role: string }
        Returns: {
          invitation_id: string
          token: string
        }[]
      }
      is_company_member: { Args: { p_company_id: string }; Returns: boolean }
      is_company_owner: { Args: { p_company_id: string }; Returns: boolean }
      is_same_establishment: {
        Args: {
          p_given_name: string
          p_given_tin: string
          p_name: string
          p_tin: string
        }
        Returns: boolean
      }
      list_company_members: {
        Args: Record<PropertyKey, never>
        Returns: {
          email: string
          full_name: string
          joined_at: string
          member_id: number
          member_role: string
          profile_id: string
          status: string
        }[]
      }
      my_company_ids: { Args: Record<PropertyKey, never>; Returns: string[] }
      my_office_company_ids: {
        Args: Record<PropertyKey, never>
        Returns: string[]
      }
      my_office_establishment_ids: {
        Args: Record<PropertyKey, never>
        Returns: string[]
      }
      my_owned_company_ids: {
        Args: Record<PropertyKey, never>
        Returns: string[]
      }
      my_readable_establishment_ids: {
        Args: Record<PropertyKey, never>
        Returns: string[]
      }
      new_invitation_token: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      register_company_establishment: {
        Args: {
          p_company_id: string
          p_establishment_id?: string
          p_form: Json
        }
        Returns: string
      }
      remove_company_member: {
        Args: { p_member_id: number }
        Returns: undefined
      }
      remove_company_members: {
        Args: { p_member_ids: number[] }
        Returns: number
      }
      report_employer_activity: {
        Args: { p_from?: string; p_municipality?: string; p_to?: string }
        Returns: {
          active: number
          area: string
          inactive: number
          total: number
        }[]
      }
      report_employers_by_industry: {
        Args: { p_from: string; p_municipality?: string; p_to: string }
        Returns: {
          industry: string
          private: number
          public: number
          total: number
        }[]
      }
      report_employers_by_size: {
        Args: { p_from: string; p_municipality?: string; p_to: string }
        Returns: {
          area: string
          large: number
          medium: number
          micro: number
          small: number
          total: number
          unspecified: number
        }[]
      }
      report_establishment_base: {
        Args: { p_from: string; p_municipality: string; p_to: string }
        Returns: {
          area_key: string
          area_label: string
          area_order: number
          establishment_id: string
          industry: string
          is_private: boolean
          workforce: string
        }[]
      }
      review_company_verification: {
        Args: {
          p_company_id: string
          p_remarks?: string
          p_status: Database["public"]["Enums"]["status_type"]
        }
        Returns: undefined
      }
      review_employer_requirement: {
        Args: {
          p_remarks?: string
          p_requirement_id: number
          p_status: Database["public"]["Enums"]["status_type"]
        }
        Returns: undefined
      }
      revoke_company_invitation: {
        Args: { p_invitation_id: string }
        Returns: undefined
      }
      set_member_account_access: {
        Args: { p_enabled: boolean; p_profile_id: string }
        Returns: undefined
      }
      share_matching_establishment: {
        Args: {
          p_business_name: string
          p_city: string
          p_establishment_id: string
          p_tin: string
        }
        Returns: string
      }
      submit_company_link: {
        Args: { p_payload: Json; p_token: string }
        Returns: string
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
  esmdd: {
    Tables: {
      gip_accomplishments: {
        Row: {
          activities: NonNullable<Json>
          amount: number | null
          amount_in_words: string | null
          applicant_id: string
          appointment_id: string
          approver_name: string | null
          approver_position: string | null
          created_at: string
          daily_entries: NonNullable<Json>
          designation: string | null
          file_name: string | null
          file_path: string | null
          file_size: number | null
          id: string
          period_end: string
          period_start: string
          program: string
          review_remarks: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          status: string
          submitted_at: string | null
          supervisor_name: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          activities?: NonNullable<Json>
          amount?: number | null
          amount_in_words?: string | null
          applicant_id: string
          appointment_id: string
          approver_name?: string | null
          approver_position?: string | null
          created_at?: string
          daily_entries?: NonNullable<Json>
          designation?: string | null
          file_name?: string | null
          file_path?: string | null
          file_size?: number | null
          id?: string
          period_end: string
          period_start: string
          program: string
          review_remarks?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          submitted_at?: string | null
          supervisor_name?: string | null
          updated_at?: string
        }
        Update: {
          activities?: NonNullable<Json>
          amount?: number | null
          amount_in_words?: string | null
          applicant_id?: string
          appointment_id?: string
          approver_name?: string | null
          approver_position?: string | null
          created_at?: string
          daily_entries?: NonNullable<Json>
          designation?: string | null
          file_name?: string | null
          file_path?: string | null
          file_size?: number | null
          id?: string
          period_end?: string
          period_start?: string
          program?: string
          review_remarks?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          submitted_at?: string | null
          supervisor_name?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "gip_accomplishments_applicant_id_fkey"
            columns: ["applicant_id"]
            isOneToOne: false
            referencedRelation: "gip_applicant_priority_scores"
            referencedColumns: ["applicant_id"]
          },
          {
            foreignKeyName: "gip_accomplishments_appointment_id_fkey"
            columns: ["appointment_id"]
            isOneToOne: false
            referencedRelation: "gip_appointments"
            referencedColumns: ["id"]
          },
        ]
      }
      gip_applicant_documents: {
        Row: {
          created_at: string
          document_name: string
          file_name: string
          gip_applicant_id: string
          id: string
          mime_type: string | null
          path: string
          size: number | null
          updated_at: string
          uploaded_by: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          document_name: string
          file_name: string
          gip_applicant_id: string
          id?: string
          mime_type?: string | null
          path: string
          size?: number | null
          updated_at?: string
          uploaded_by?: string | null
        }
        Update: {
          created_at?: string
          document_name?: string
          file_name?: string
          gip_applicant_id?: string
          id?: string
          mime_type?: string | null
          path?: string
          size?: number | null
          updated_at?: string
          uploaded_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "gip_applicant_documents_gip_applicant_id_fkey"
            columns: ["gip_applicant_id"]
            isOneToOne: false
            referencedRelation: "gip_applicant_list"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "gip_applicant_documents_gip_applicant_id_fkey"
            columns: ["gip_applicant_id"]
            isOneToOne: false
            referencedRelation: "gip_applicant_priority_scores"
            referencedColumns: ["gip_applicant_id"]
          },
          {
            foreignKeyName: "gip_applicant_documents_gip_applicant_id_fkey"
            columns: ["gip_applicant_id"]
            isOneToOne: false
            referencedRelation: "gip_applicants"
            referencedColumns: ["id"]
          },
        ]
      }
      gip_applicants: {
        Row: {
          applicant_id: string | null
          created_at: string | null
          document_submitted: string[] | null
          id: string
          office_municipality: string | null
          orientation_at: string | null
          orientation_note: string | null
          remarks: string[] | null
          status: string | null
          status_remarks: string | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          applicant_id?: string | null
          created_at?: string | null
          document_submitted?: string[] | null
          id?: string
          office_municipality?: string | null
          orientation_at?: string | null
          orientation_note?: string | null
          remarks?: string[] | null
          status?: string | null
          status_remarks?: string | null
          updated_at?: string | null
        }
        Update: {
          applicant_id?: string | null
          created_at?: string | null
          document_submitted?: string[] | null
          id?: string
          office_municipality?: string | null
          orientation_at?: string | null
          orientation_note?: string | null
          remarks?: string[] | null
          status?: string | null
          status_remarks?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "gip_applicants_applicant_id_fkey"
            columns: ["applicant_id"]
            isOneToOne: false
            referencedRelation: "gip_applicant_priority_scores"
            referencedColumns: ["applicant_id"]
          },
        ]
      }
      gip_appointment_records: {
        Row: {
          created_at: string
          created_by: string | null
          designation: string
          entries: NonNullable<Json>
          gip_ids: string[]
          id: string
          intern_count: number | null
          office_municipality: string | null
          program: string
          signatories: NonNullable<Json>
          source_of_funds: string
          statement: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          designation: string
          entries: NonNullable<Json>
          gip_ids?: string[]
          id?: string
          intern_count?: never
          office_municipality?: string | null
          program: string
          signatories?: NonNullable<Json>
          source_of_funds: string
          statement: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          designation?: string
          entries?: NonNullable<Json>
          gip_ids?: string[]
          id?: string
          intern_count?: never
          office_municipality?: string | null
          program?: string
          signatories?: NonNullable<Json>
          source_of_funds?: string
          statement?: string
          updated_at?: string
        }
        Relationships: []
      }
      gip_appointments: {
        Row: {
          appointment_code: string
          assigned_office: string
          created_at: string
          daily_stipend: string
          decided_at: string | null
          decided_by: string | null
          decision_notes: string | null
          end_date: string
          gip_id: string
          id: string
          program: string
          start_date: string
          status: string
          supervisor: string | null
          term_number: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          appointment_code: string
          assigned_office: string
          created_at?: string
          daily_stipend?: string
          decided_at?: string | null
          decided_by?: string | null
          decision_notes?: string | null
          end_date: string
          gip_id: string
          id?: string
          program: string
          start_date: string
          status?: string
          supervisor?: string | null
          term_number?: number
          updated_at?: string
        }
        Update: {
          appointment_code?: string
          assigned_office?: string
          created_at?: string
          daily_stipend?: string
          decided_at?: string | null
          decided_by?: string | null
          decision_notes?: string | null
          end_date?: string
          gip_id?: string
          id?: string
          program?: string
          start_date?: string
          status?: string
          supervisor?: string | null
          term_number?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "gip_appointments_gip_id_fkey"
            columns: ["gip_id"]
            isOneToOne: false
            referencedRelation: "gip_intern_list"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "gip_appointments_gip_id_fkey"
            columns: ["gip_id"]
            isOneToOne: false
            referencedRelation: "gips"
            referencedColumns: ["id"]
          },
        ]
      }
      gips: {
        Row: {
          application_id: string | null
          created_at: string | null
          id: string
          remarks: string | null
          status: string | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          application_id?: string | null
          created_at?: string | null
          id?: string
          remarks?: string | null
          status?: string | null
          updated_at?: string | null
        }
        Update: {
          application_id?: string | null
          created_at?: string | null
          id?: string
          remarks?: string | null
          status?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "gips_application_id_fkey"
            columns: ["application_id"]
            isOneToOne: false
            referencedRelation: "gip_applicant_list"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "gips_application_id_fkey"
            columns: ["application_id"]
            isOneToOne: false
            referencedRelation: "gip_applicant_priority_scores"
            referencedColumns: ["gip_applicant_id"]
          },
          {
            foreignKeyName: "gips_application_id_fkey"
            columns: ["application_id"]
            isOneToOne: false
            referencedRelation: "gip_applicants"
            referencedColumns: ["id"]
          },
        ]
      }
      hots: {
        Row: {
          applicant_contact_phone: string
          applicant_email: string | null
          applicant_first_name: string
          applicant_id: string | null
          applicant_last_name: string
          applicant_middle_name: string | null
          applicant_profile_id: string | null
          created_at: string
          hired_date: string
          id: string
          job_fair_id: string
          job_fair_vacancy_id: string
          participant_id: string
          remarks: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          applicant_contact_phone: string
          applicant_email?: string | null
          applicant_first_name: string
          applicant_id?: string | null
          applicant_last_name: string
          applicant_middle_name?: string | null
          applicant_profile_id?: string | null
          created_at?: string
          hired_date?: string
          id?: string
          job_fair_id: string
          job_fair_vacancy_id: string
          participant_id: string
          remarks?: string | null
          updated_at?: string
        }
        Update: {
          applicant_contact_phone?: string
          applicant_email?: string | null
          applicant_first_name?: string
          applicant_id?: string | null
          applicant_last_name?: string
          applicant_middle_name?: string | null
          applicant_profile_id?: string | null
          created_at?: string
          hired_date?: string
          id?: string
          job_fair_id?: string
          job_fair_vacancy_id?: string
          participant_id?: string
          remarks?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "hots_applicant_id_fkey"
            columns: ["applicant_id"]
            isOneToOne: false
            referencedRelation: "gip_applicant_priority_scores"
            referencedColumns: ["applicant_id"]
          },
          {
            foreignKeyName: "hots_job_fair_id_fkey"
            columns: ["job_fair_id"]
            isOneToOne: false
            referencedRelation: "job_fairs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hots_job_fair_vacancy_id_fkey"
            columns: ["job_fair_vacancy_id"]
            isOneToOne: false
            referencedRelation: "job_fair_vacancies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hots_participant_id_fkey"
            columns: ["participant_id"]
            isOneToOne: false
            referencedRelation: "job_fair_participants"
            referencedColumns: ["id"]
          },
        ]
      }
      job_application_file_cleanups: {
        Row: {
          created_at: string
          path: string
          requested_by: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          path: string
          requested_by: string
        }
        Update: {
          created_at?: string
          path?: string
          requested_by?: string
        }
        Relationships: []
      }
      job_fair_applicants: {
        Row: {
          applicant_id: string
          attended_at: string | null
          created_at: string
          id: string
          job_fair_id: string
          recorded_by: string | null
          remarks: string | null
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          applicant_id: string
          attended_at?: string | null
          created_at?: string
          id?: string
          job_fair_id: string
          recorded_by?: string | null
          remarks?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          applicant_id?: string
          attended_at?: string | null
          created_at?: string
          id?: string
          job_fair_id?: string
          recorded_by?: string | null
          remarks?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "job_fair_applicants_applicant_id_fkey"
            columns: ["applicant_id"]
            isOneToOne: false
            referencedRelation: "gip_applicant_priority_scores"
            referencedColumns: ["applicant_id"]
          },
          {
            foreignKeyName: "job_fair_applicants_job_fair_id_fkey"
            columns: ["job_fair_id"]
            isOneToOne: false
            referencedRelation: "job_fairs"
            referencedColumns: ["id"]
          },
        ]
      }
      job_fair_attachments: {
        Row: {
          created_at: string
          filename: string
          id: string
          job_fair_id: string
          mime_type: string | null
          path: string
          size: number | null
          updated_at: string
          uploaded_by: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          filename: string
          id?: string
          job_fair_id: string
          mime_type?: string | null
          path: string
          size?: number | null
          updated_at?: string
          uploaded_by?: string | null
        }
        Update: {
          created_at?: string
          filename?: string
          id?: string
          job_fair_id?: string
          mime_type?: string | null
          path?: string
          size?: number | null
          updated_at?: string
          uploaded_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "job_fair_attachments_job_fair_id_fkey"
            columns: ["job_fair_id"]
            isOneToOne: false
            referencedRelation: "job_fairs"
            referencedColumns: ["id"]
          },
        ]
      }
      job_fair_participants: {
        Row: {
          created_at: string | null
          establishment_id: string
          id: string
          job_fair_id: string
          registered_at: string | null
          status: string | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          establishment_id: string
          id?: string
          job_fair_id: string
          registered_at?: string | null
          status?: string | null
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          establishment_id?: string
          id?: string
          job_fair_id?: string
          registered_at?: string | null
          status?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "job_fair_participants_job_fair_id_fkey"
            columns: ["job_fair_id"]
            isOneToOne: false
            referencedRelation: "job_fairs"
            referencedColumns: ["id"]
          },
        ]
      }
      job_fair_vacancies: {
        Row: {
          created_at: string
          created_by: string | null
          id: string
          job_fair_id: string
          job_vacancy_id: string
          participant_id: string
          status: Database["esmdd"]["Enums"]["job_vacancy_status"]
          updated_at: string
          vacancy_count: number | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          id?: string
          job_fair_id: string
          job_vacancy_id: string
          participant_id: string
          status?: Database["esmdd"]["Enums"]["job_vacancy_status"]
          updated_at?: string
          vacancy_count?: number | null
        }
        Update: {
          created_at?: string
          created_by?: string | null
          id?: string
          job_fair_id?: string
          job_vacancy_id?: string
          participant_id?: string
          status?: Database["esmdd"]["Enums"]["job_vacancy_status"]
          updated_at?: string
          vacancy_count?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "job_fair_vacancies_job_fair_id_fkey"
            columns: ["job_fair_id"]
            isOneToOne: false
            referencedRelation: "job_fairs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "job_fair_vacancies_job_vacancy_id_fkey"
            columns: ["job_vacancy_id"]
            isOneToOne: false
            referencedRelation: "job_vacancies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "job_fair_vacancies_participant_id_fkey"
            columns: ["participant_id"]
            isOneToOne: false
            referencedRelation: "job_fair_participants"
            referencedColumns: ["id"]
          },
        ]
      }
      job_fairs: {
        Row: {
          created_at: string
          description: string | null
          end_date: string
          id: string
          latitude: number | null
          location: string
          longitude: number | null
          municipality: string | null
          registration_link: string | null
          start_date: string
          status: string
          status_remarks: string | null
          title: string
          updated_at: string
          job_fair_live_status: string | null
        }
        ComputedFields: "job_fair_live_status"
        Insert: {
          created_at?: string
          description?: string | null
          end_date: string
          id?: string
          latitude?: number | null
          location: string
          longitude?: number | null
          municipality?: string | null
          registration_link?: string | null
          start_date: string
          status?: string
          status_remarks?: string | null
          title: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          description?: string | null
          end_date?: string
          id?: string
          latitude?: number | null
          location?: string
          longitude?: number | null
          municipality?: string | null
          registration_link?: string | null
          start_date?: string
          status?: string
          status_remarks?: string | null
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      job_vacancies: {
        Row: {
          accepts_pwd: boolean | null
          accepts_returning_ofw: boolean | null
          certification: string | null
          course_shs_strand: string | null
          created_at: string | null
          created_by: string | null
          educational_level: string | null
          eligibility: string | null
          establishment_id: string
          id: string
          job_description: string | null
          language_dialect_spoken: string[] | null
          license: string | null
          nature_of_work: Database["esmdd"]["Enums"]["nature_of_work_enum"]
          other_qualifications: string[] | null
          place_of_work: string | null
          position_title: string
          posting_date: string | null
          pwd_disabilities:
            | Database["esmdd"]["Enums"]["disability_type_enum"][]
            | null
          pwd_other_disability: string | null
          related_courses: string[]
          salary: string | null
          salary_amount: number | null
          salary_grade: number | null
          salary_rate: string | null
          salary_step: number | null
          status: string | null
          training_hours: number | null
          updated_at: string | null
          vacancy_count: number | null
          valid_until: string | null
          work_experience_months: number | null
        }
        ComputedFields: never
        Insert: {
          accepts_pwd?: boolean | null
          accepts_returning_ofw?: boolean | null
          certification?: string | null
          course_shs_strand?: string | null
          created_at?: string | null
          created_by?: string | null
          educational_level?: string | null
          eligibility?: string | null
          establishment_id: string
          id?: string
          job_description?: string | null
          language_dialect_spoken?: string[] | null
          license?: string | null
          nature_of_work?: Database["esmdd"]["Enums"]["nature_of_work_enum"]
          other_qualifications?: string[] | null
          place_of_work?: string | null
          position_title: string
          posting_date?: string | null
          pwd_disabilities?:
            | Database["esmdd"]["Enums"]["disability_type_enum"][]
            | null
          pwd_other_disability?: string | null
          related_courses?: string[]
          salary?: string | null
          salary_amount?: number | null
          salary_grade?: number | null
          salary_rate?: string | null
          salary_step?: number | null
          status?: string | null
          training_hours?: number | null
          updated_at?: string | null
          vacancy_count?: number | null
          valid_until?: string | null
          work_experience_months?: number | null
        }
        Update: {
          accepts_pwd?: boolean | null
          accepts_returning_ofw?: boolean | null
          certification?: string | null
          course_shs_strand?: string | null
          created_at?: string | null
          created_by?: string | null
          educational_level?: string | null
          eligibility?: string | null
          establishment_id?: string
          id?: string
          job_description?: string | null
          language_dialect_spoken?: string[] | null
          license?: string | null
          nature_of_work?: Database["esmdd"]["Enums"]["nature_of_work_enum"]
          other_qualifications?: string[] | null
          place_of_work?: string | null
          position_title?: string
          posting_date?: string | null
          pwd_disabilities?:
            | Database["esmdd"]["Enums"]["disability_type_enum"][]
            | null
          pwd_other_disability?: string | null
          related_courses?: string[]
          salary?: string | null
          salary_amount?: number | null
          salary_grade?: number | null
          salary_rate?: string | null
          salary_step?: number | null
          status?: string | null
          training_hours?: number | null
          updated_at?: string | null
          vacancy_count?: number | null
          valid_until?: string | null
          work_experience_months?: number | null
        }
        Relationships: []
      }
      job_vacancy_application_documents: {
        Row: {
          application_id: string
          created_at: string
          document_name: string
          file_name: string
          id: string
          mime_type: string | null
          path: string
          size: number | null
          updated_at: string
          uploaded_by: string | null
        }
        ComputedFields: never
        Insert: {
          application_id: string
          created_at?: string
          document_name: string
          file_name: string
          id?: string
          mime_type?: string | null
          path: string
          size?: number | null
          updated_at?: string
          uploaded_by?: string | null
        }
        Update: {
          application_id?: string
          created_at?: string
          document_name?: string
          file_name?: string
          id?: string
          mime_type?: string | null
          path?: string
          size?: number | null
          updated_at?: string
          uploaded_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "job_vacancy_application_documents_application_id_fkey"
            columns: ["application_id"]
            isOneToOne: false
            referencedRelation: "job_vacancy_applications"
            referencedColumns: ["id"]
          },
        ]
      }
      job_vacancy_application_shortlists: {
        Row: {
          applicant_id: string
          application_id: string
          created_at: string
          job_vacancy_id: string
          shortlisted_by: string | null
        }
        ComputedFields: never
        Insert: {
          applicant_id: string
          application_id: string
          created_at?: string
          job_vacancy_id: string
          shortlisted_by?: string | null
        }
        Update: {
          applicant_id?: string
          application_id?: string
          created_at?: string
          job_vacancy_id?: string
          shortlisted_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "job_vacancy_application_shortlists_applicant_id_fkey"
            columns: ["applicant_id"]
            isOneToOne: false
            referencedRelation: "gip_applicant_priority_scores"
            referencedColumns: ["applicant_id"]
          },
          {
            foreignKeyName: "job_vacancy_application_shortlists_application_id_fkey"
            columns: ["application_id"]
            isOneToOne: true
            referencedRelation: "job_vacancy_applications"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "job_vacancy_application_shortlists_job_vacancy_id_fkey"
            columns: ["job_vacancy_id"]
            isOneToOne: false
            referencedRelation: "job_vacancies"
            referencedColumns: ["id"]
          },
        ]
      }
      job_vacancy_applications: {
        Row: {
          applicant_id: string
          created_at: string
          id: string
          job_vacancy_id: string
          stage: string
          stage_id: string | null
          status_remarks: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          applicant_id: string
          created_at?: string
          id?: string
          job_vacancy_id: string
          stage?: string
          stage_id?: string | null
          status_remarks?: string | null
          updated_at?: string
        }
        Update: {
          applicant_id?: string
          created_at?: string
          id?: string
          job_vacancy_id?: string
          stage?: string
          stage_id?: string | null
          status_remarks?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "job_vacancy_applications_applicant_id_fkey"
            columns: ["applicant_id"]
            isOneToOne: false
            referencedRelation: "gip_applicant_priority_scores"
            referencedColumns: ["applicant_id"]
          },
          {
            foreignKeyName: "job_vacancy_applications_job_vacancy_id_fkey"
            columns: ["job_vacancy_id"]
            isOneToOne: false
            referencedRelation: "job_vacancies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "job_vacancy_applications_stage_id_fkey"
            columns: ["stage_id"]
            isOneToOne: false
            referencedRelation: "job_vacancy_stages"
            referencedColumns: ["id"]
          },
        ]
      }
      job_vacancy_attachments: {
        Row: {
          created_at: string
          filename: string
          id: string
          job_vacancy_id: string
          mime_type: string | null
          path: string
          size: number | null
          uploaded_by: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          filename: string
          id?: string
          job_vacancy_id: string
          mime_type?: string | null
          path: string
          size?: number | null
          uploaded_by?: string | null
        }
        Update: {
          created_at?: string
          filename?: string
          id?: string
          job_vacancy_id?: string
          mime_type?: string | null
          path?: string
          size?: number | null
          uploaded_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "job_vacancy_attachments_job_vacancy_id_fkey"
            columns: ["job_vacancy_id"]
            isOneToOne: false
            referencedRelation: "job_vacancies"
            referencedColumns: ["id"]
          },
        ]
      }
      job_vacancy_requirements: {
        Row: {
          created_at: string
          id: string
          is_required: boolean
          job_vacancy_id: string
          requirement_key: string | null
          requirement_name: string
          sort_order: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          is_required?: boolean
          job_vacancy_id: string
          requirement_key?: never
          requirement_name: string
          sort_order?: number
        }
        Update: {
          created_at?: string
          id?: string
          is_required?: boolean
          job_vacancy_id?: string
          requirement_key?: never
          requirement_name?: string
          sort_order?: number
        }
        Relationships: [
          {
            foreignKeyName: "job_vacancy_requirements_job_vacancy_id_fkey"
            columns: ["job_vacancy_id"]
            isOneToOne: false
            referencedRelation: "job_vacancies"
            referencedColumns: ["id"]
          },
        ]
      }
      job_vacancy_skills: {
        Row: {
          created_at: string
          id: string
          is_required: boolean
          job_vacancy_id: string
          skill_id: number | null
          skill_key: string | null
          skill_name: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          is_required?: boolean
          job_vacancy_id: string
          skill_id?: number | null
          skill_key?: never
          skill_name: string
        }
        Update: {
          created_at?: string
          id?: string
          is_required?: boolean
          job_vacancy_id?: string
          skill_id?: number | null
          skill_key?: never
          skill_name?: string
        }
        Relationships: [
          {
            foreignKeyName: "job_vacancy_skills_job_vacancy_id_fkey"
            columns: ["job_vacancy_id"]
            isOneToOne: false
            referencedRelation: "job_vacancies"
            referencedColumns: ["id"]
          },
        ]
      }
      job_vacancy_stages: {
        Row: {
          created_at: string
          id: string
          job_vacancy_id: string
          sort_order: number
          stage_key: string | null
          stage_name: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          job_vacancy_id: string
          sort_order?: number
          stage_key?: never
          stage_name: string
        }
        Update: {
          created_at?: string
          id?: string
          job_vacancy_id?: string
          sort_order?: number
          stage_key?: never
          stage_name?: string
        }
        Relationships: [
          {
            foreignKeyName: "job_vacancy_stages_job_vacancy_id_fkey"
            columns: ["job_vacancy_id"]
            isOneToOne: false
            referencedRelation: "job_vacancies"
            referencedColumns: ["id"]
          },
        ]
      }
      peso_endorsements: {
        Row: {
          applicant_id: string | null
          created_at: string
          endorsed_by: string | null
          establishment_id: string | null
          id: string
          kind: string
          municipality: string | null
          notes: string | null
          program: string
          remarks: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          status: string
          to_municipality: string | null
          updated_at: string
          peso_endorsement_subject: string | null
        }
        ComputedFields: "peso_endorsement_subject"
        Insert: {
          applicant_id?: string | null
          created_at?: string
          endorsed_by?: string | null
          establishment_id?: string | null
          id?: string
          kind: string
          municipality?: string | null
          notes?: string | null
          program: string
          remarks?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          to_municipality?: string | null
          updated_at?: string
        }
        Update: {
          applicant_id?: string | null
          created_at?: string
          endorsed_by?: string | null
          establishment_id?: string | null
          id?: string
          kind?: string
          municipality?: string | null
          notes?: string | null
          program?: string
          remarks?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          to_municipality?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "peso_endorsements_applicant_id_fkey"
            columns: ["applicant_id"]
            isOneToOne: false
            referencedRelation: "gip_applicant_priority_scores"
            referencedColumns: ["applicant_id"]
          },
        ]
      }
      recruitment_activities: {
        Row: {
          assessed_at: string | null
          assessed_by: string | null
          city_municipality: string | null
          cono_issued_at: string | null
          cono_issued_by: string | null
          cono_number: string | null
          created_at: string
          created_by: string | null
          end_date: string
          establishment_id: string
          fee_or_number: string | null
          id: string
          office_municipality: string | null
          recruitment_fee: number | null
          remarks: string | null
          representatives: string[]
          start_date: string
          status: string
          status_remarks: string | null
          terminal_report_due_date: string | null
          type: string
          updated_at: string
          venue: string | null
        }
        ComputedFields: never
        Insert: {
          assessed_at?: string | null
          assessed_by?: string | null
          city_municipality?: string | null
          cono_issued_at?: string | null
          cono_issued_by?: string | null
          cono_number?: string | null
          created_at?: string
          created_by?: string | null
          end_date: string
          establishment_id: string
          fee_or_number?: string | null
          id?: string
          office_municipality?: string | null
          recruitment_fee?: number | null
          remarks?: string | null
          representatives?: string[]
          start_date: string
          status?: string
          status_remarks?: string | null
          terminal_report_due_date?: never
          type: string
          updated_at?: string
          venue?: string | null
        }
        Update: {
          assessed_at?: string | null
          assessed_by?: string | null
          city_municipality?: string | null
          cono_issued_at?: string | null
          cono_issued_by?: string | null
          cono_number?: string | null
          created_at?: string
          created_by?: string | null
          end_date?: string
          establishment_id?: string
          fee_or_number?: string | null
          id?: string
          office_municipality?: string | null
          recruitment_fee?: number | null
          remarks?: string | null
          representatives?: string[]
          start_date?: string
          status?: string
          status_remarks?: string | null
          terminal_report_due_date?: never
          type?: string
          updated_at?: string
          venue?: string | null
        }
        Relationships: []
      }
      recruitment_activity_attachments: {
        Row: {
          activity_id: string
          created_at: string
          filename: string
          id: string
          mime_type: string | null
          path: string
          requirement_id: string
          size: number | null
          updated_at: string
          uploaded_by: string | null
        }
        ComputedFields: never
        Insert: {
          activity_id: string
          created_at?: string
          filename: string
          id?: string
          mime_type?: string | null
          path: string
          requirement_id: string
          size?: number | null
          updated_at?: string
          uploaded_by?: string | null
        }
        Update: {
          activity_id?: string
          created_at?: string
          filename?: string
          id?: string
          mime_type?: string | null
          path?: string
          requirement_id?: string
          size?: number | null
          updated_at?: string
          uploaded_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "recruitment_activity_attachments_activity_id_fkey"
            columns: ["activity_id"]
            isOneToOne: false
            referencedRelation: "recruitment_activities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "recruitment_activity_attachments_requirement_id_fkey"
            columns: ["requirement_id"]
            isOneToOne: false
            referencedRelation: "recruitment_activity_requirements"
            referencedColumns: ["id"]
          },
        ]
      }
      recruitment_activity_requirements: {
        Row: {
          activity_id: string
          checked_at: string | null
          checked_by: string | null
          created_at: string
          id: string
          is_submitted: boolean
          remarks: string | null
          requirement_name: string
          sort_order: number
          stage: string
          template_id: number | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          activity_id: string
          checked_at?: string | null
          checked_by?: string | null
          created_at?: string
          id?: string
          is_submitted?: boolean
          remarks?: string | null
          requirement_name: string
          sort_order?: number
          stage: string
          template_id?: number | null
          updated_at?: string
        }
        Update: {
          activity_id?: string
          checked_at?: string | null
          checked_by?: string | null
          created_at?: string
          id?: string
          is_submitted?: boolean
          remarks?: string | null
          requirement_name?: string
          sort_order?: number
          stage?: string
          template_id?: number | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "recruitment_activity_requirements_activity_id_fkey"
            columns: ["activity_id"]
            isOneToOne: false
            referencedRelation: "recruitment_activities"
            referencedColumns: ["id"]
          },
        ]
      }
      recruitment_activity_vacancies: {
        Row: {
          activity_id: string
          created_at: string
          created_by: string | null
          destination_country: string | null
          id: string
          job_order_number: string | null
          job_vacancy_id: string
          status: Database["esmdd"]["Enums"]["job_vacancy_status"]
          updated_at: string
          vacancy_count: number | null
        }
        ComputedFields: never
        Insert: {
          activity_id: string
          created_at?: string
          created_by?: string | null
          destination_country?: string | null
          id?: string
          job_order_number?: string | null
          job_vacancy_id: string
          status?: Database["esmdd"]["Enums"]["job_vacancy_status"]
          updated_at?: string
          vacancy_count?: number | null
        }
        Update: {
          activity_id?: string
          created_at?: string
          created_by?: string | null
          destination_country?: string | null
          id?: string
          job_order_number?: string | null
          job_vacancy_id?: string
          status?: Database["esmdd"]["Enums"]["job_vacancy_status"]
          updated_at?: string
          vacancy_count?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "recruitment_activity_vacancies_activity_id_fkey"
            columns: ["activity_id"]
            isOneToOne: false
            referencedRelation: "recruitment_activities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "recruitment_activity_vacancies_job_vacancy_id_fkey"
            columns: ["job_vacancy_id"]
            isOneToOne: false
            referencedRelation: "job_vacancies"
            referencedColumns: ["id"]
          },
        ]
      }
      skills_training_attachments: {
        Row: {
          created_at: string
          filename: string
          id: string
          mime_type: string | null
          path: string
          size: number | null
          training_id: string
          updated_at: string
          uploaded_by: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          filename: string
          id?: string
          mime_type?: string | null
          path: string
          size?: number | null
          training_id: string
          updated_at?: string
          uploaded_by?: string | null
        }
        Update: {
          created_at?: string
          filename?: string
          id?: string
          mime_type?: string | null
          path?: string
          size?: number | null
          training_id?: string
          updated_at?: string
          uploaded_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "skills_training_attachments_training_id_fkey"
            columns: ["training_id"]
            isOneToOne: false
            referencedRelation: "skills_trainings"
            referencedColumns: ["id"]
          },
        ]
      }
      skills_training_participants: {
        Row: {
          added_by: string | null
          applicant_id: string
          completion_status: string
          created_at: string
          date_hired: string | null
          employer_name: string | null
          employment_status: string
          id: string
          status_remarks: string | null
          status_updated_at: string | null
          training_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          added_by?: string | null
          applicant_id: string
          completion_status?: string
          created_at?: string
          date_hired?: string | null
          employer_name?: string | null
          employment_status?: string
          id?: string
          status_remarks?: string | null
          status_updated_at?: string | null
          training_id: string
          updated_at?: string
        }
        Update: {
          added_by?: string | null
          applicant_id?: string
          completion_status?: string
          created_at?: string
          date_hired?: string | null
          employer_name?: string | null
          employment_status?: string
          id?: string
          status_remarks?: string | null
          status_updated_at?: string | null
          training_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "skills_training_participants_applicant_id_fkey"
            columns: ["applicant_id"]
            isOneToOne: false
            referencedRelation: "gip_applicant_priority_scores"
            referencedColumns: ["applicant_id"]
          },
          {
            foreignKeyName: "skills_training_participants_training_id_fkey"
            columns: ["training_id"]
            isOneToOne: false
            referencedRelation: "skills_trainings"
            referencedColumns: ["id"]
          },
        ]
      }
      skills_training_skills: {
        Row: {
          skill_id: number
          training_id: string
        }
        ComputedFields: never
        Insert: {
          skill_id: number
          training_id: string
        }
        Update: {
          skill_id?: number
          training_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "skills_training_skills_training_id_fkey"
            columns: ["training_id"]
            isOneToOne: false
            referencedRelation: "skills_trainings"
            referencedColumns: ["id"]
          },
        ]
      }
      skills_trainings: {
        Row: {
          agency: string
          created_at: string
          created_by: string | null
          end_date: string
          id: string
          municipality: string | null
          office_municipality: string | null
          remarks: string | null
          start_date: string
          title: string
          updated_at: string
          venue: string | null
        }
        ComputedFields: never
        Insert: {
          agency: string
          created_at?: string
          created_by?: string | null
          end_date: string
          id?: string
          municipality?: string | null
          office_municipality?: string | null
          remarks?: string | null
          start_date: string
          title: string
          updated_at?: string
          venue?: string | null
        }
        Update: {
          agency?: string
          created_at?: string
          created_by?: string | null
          end_date?: string
          id?: string
          municipality?: string | null
          office_municipality?: string | null
          remarks?: string | null
          start_date?: string
          title?: string
          updated_at?: string
          venue?: string | null
        }
        Relationships: []
      }
      spes: {
        Row: {
          application_id: string | null
          beneficiary: string | null
          created_at: string | null
          days_duration: string | null
          id: string
          status: string | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          application_id?: string | null
          beneficiary?: string | null
          created_at?: string | null
          days_duration?: string | null
          id?: string
          status?: string | null
          updated_at?: string | null
        }
        Update: {
          application_id?: string | null
          beneficiary?: string | null
          created_at?: string | null
          days_duration?: string | null
          id?: string
          status?: string | null
          updated_at?: string | null
        }
        Relationships: []
      }
      spes_appointments: {
        Row: {
          appointment_code: string
          assigned_barangay: string | null
          assigned_municipality: string
          assigned_province: string | null
          created_at: string
          days_duration: number
          decided_at: string | null
          decided_by: string | null
          decision_notes: string | null
          end_date: string
          id: string
          spes_id: string
          spes_year: number
          start_date: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          appointment_code: string
          assigned_barangay?: string | null
          assigned_municipality: string
          assigned_province?: string | null
          created_at?: string
          days_duration: number
          decided_at?: string | null
          decided_by?: string | null
          decision_notes?: string | null
          end_date: string
          id?: string
          spes_id: string
          spes_year: number
          start_date: string
          status?: string
          updated_at?: string
        }
        Update: {
          appointment_code?: string
          assigned_barangay?: string | null
          assigned_municipality?: string
          assigned_province?: string | null
          created_at?: string
          days_duration?: number
          decided_at?: string | null
          decided_by?: string | null
          decision_notes?: string | null
          end_date?: string
          id?: string
          spes_id?: string
          spes_year?: number
          start_date?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "spes_appointments_spes_id_fkey"
            columns: ["spes_id"]
            isOneToOne: false
            referencedRelation: "spes"
            referencedColumns: ["id"]
          },
        ]
      }
      spes_completion_reports: {
        Row: {
          appointment_id: string
          created_at: string
          filename: string
          id: string
          mime_type: string
          path: string
          report_type: string
          size: number | null
          updated_at: string
          uploaded_by: string | null
        }
        ComputedFields: never
        Insert: {
          appointment_id: string
          created_at?: string
          filename: string
          id?: string
          mime_type: string
          path: string
          report_type: string
          size?: number | null
          updated_at?: string
          uploaded_by?: string | null
        }
        Update: {
          appointment_id?: string
          created_at?: string
          filename?: string
          id?: string
          mime_type?: string
          path?: string
          report_type?: string
          size?: number | null
          updated_at?: string
          uploaded_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "spes_completion_reports_appointment_id_fkey"
            columns: ["appointment_id"]
            isOneToOne: false
            referencedRelation: "spes_appointments"
            referencedColumns: ["id"]
          },
        ]
      }
      spes_town_slots: {
        Row: {
          created_at: string
          grant_remarks: string | null
          granted_at: string | null
          granted_by: string | null
          granted_slots: number
          id: string
          municipality: string
          own_slots: number
          spes_year: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          grant_remarks?: string | null
          granted_at?: string | null
          granted_by?: string | null
          granted_slots?: number
          id?: string
          municipality: string
          own_slots?: number
          spes_year: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          grant_remarks?: string | null
          granted_at?: string | null
          granted_by?: string | null
          granted_slots?: number
          id?: string
          municipality?: string
          own_slots?: number
          spes_year?: number
          updated_at?: string
        }
        Relationships: []
      }
      tupad: {
        Row: {
          batch_id: string
          created_at: string
          days_duration: number
          id: string
          remarks: string | null
          status: string
          tupad_applicant_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          batch_id: string
          created_at?: string
          days_duration: number
          id?: string
          remarks?: string | null
          status?: string
          tupad_applicant_id: string
          updated_at?: string
        }
        Update: {
          batch_id?: string
          created_at?: string
          days_duration?: number
          id?: string
          remarks?: string | null
          status?: string
          tupad_applicant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "tupad_batch_id_fkey"
            columns: ["batch_id"]
            isOneToOne: false
            referencedRelation: "tupad_batch"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tupad_tupad_applicant_id_fkey"
            columns: ["tupad_applicant_id"]
            isOneToOne: false
            referencedRelation: "tupad_applicants"
            referencedColumns: ["id"]
          },
        ]
      }
      tupad_applicant_documents: {
        Row: {
          created_at: string
          document_name: string
          file_name: string
          id: string
          mime_type: string | null
          path: string
          size: number | null
          tupad_applicant_id: string
          updated_at: string
          uploaded_by: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          document_name: string
          file_name: string
          id?: string
          mime_type?: string | null
          path: string
          size?: number | null
          tupad_applicant_id: string
          updated_at?: string
          uploaded_by?: string | null
        }
        Update: {
          created_at?: string
          document_name?: string
          file_name?: string
          id?: string
          mime_type?: string | null
          path?: string
          size?: number | null
          tupad_applicant_id?: string
          updated_at?: string
          uploaded_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "tupad_applicant_documents_tupad_applicant_id_fkey"
            columns: ["tupad_applicant_id"]
            isOneToOne: false
            referencedRelation: "tupad_applicants"
            referencedColumns: ["id"]
          },
        ]
      }
      tupad_applicants: {
        Row: {
          applicant_id: string
          applied_online: boolean
          created_at: string
          dependent_name: string | null
          doc_submitted: string[]
          id: string
          monthly_income: number | null
          office_municipality: string | null
          orientation_at: string | null
          orientation_note: string | null
          status: string
          status_remarks: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          applicant_id: string
          applied_online?: boolean
          created_at?: string
          dependent_name?: string | null
          doc_submitted?: string[]
          id?: string
          monthly_income?: number | null
          office_municipality?: string | null
          orientation_at?: string | null
          orientation_note?: string | null
          status?: string
          status_remarks?: string | null
          updated_at?: string
        }
        Update: {
          applicant_id?: string
          applied_online?: boolean
          created_at?: string
          dependent_name?: string | null
          doc_submitted?: string[]
          id?: string
          monthly_income?: number | null
          office_municipality?: string | null
          orientation_at?: string | null
          orientation_note?: string | null
          status?: string
          status_remarks?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "tupad_applicants_applicant_id_fkey"
            columns: ["applicant_id"]
            isOneToOne: true
            referencedRelation: "gip_applicant_priority_scores"
            referencedColumns: ["applicant_id"]
          },
        ]
      }
      tupad_attachments: {
        Row: {
          created_at: string
          file_name: string
          id: string
          mime_type: string | null
          path: string
          size: number | null
          tupad_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          file_name: string
          id?: string
          mime_type?: string | null
          path: string
          size?: number | null
          tupad_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          file_name?: string
          id?: string
          mime_type?: string | null
          path?: string
          size?: number | null
          tupad_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "tupad_attachments_tupad_id_fkey"
            columns: ["tupad_id"]
            isOneToOne: false
            referencedRelation: "tupad"
            referencedColumns: ["id"]
          },
        ]
      }
      tupad_batch: {
        Row: {
          created_at: string
          edl_number: string
          end_date: string | null
          id: string
          municipality: string | null
          start_date: string | null
          status: string
          status_remarks: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          edl_number: string
          end_date?: string | null
          id?: string
          municipality?: string | null
          start_date?: string | null
          status?: string
          status_remarks?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          edl_number?: string
          end_date?: string | null
          id?: string
          municipality?: string | null
          start_date?: string | null
          status?: string
          status_remarks?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      wellness_demonstrators: {
        Row: {
          applicant_id: string | null
          category: string
          contact_number: string | null
          created_at: string
          created_by: string | null
          full_name: string
          id: string
          is_active: boolean
          office_municipality: string | null
          remarks: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          applicant_id?: string | null
          category: string
          contact_number?: string | null
          created_at?: string
          created_by?: string | null
          full_name: string
          id?: string
          is_active?: boolean
          office_municipality?: string | null
          remarks?: string | null
          updated_at?: string
        }
        Update: {
          applicant_id?: string | null
          category?: string
          contact_number?: string | null
          created_at?: string
          created_by?: string | null
          full_name?: string
          id?: string
          is_active?: boolean
          office_municipality?: string | null
          remarks?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "wellness_demonstrators_applicant_id_fkey"
            columns: ["applicant_id"]
            isOneToOne: false
            referencedRelation: "gip_applicant_priority_scores"
            referencedColumns: ["applicant_id"]
          },
        ]
      }
      wellness_service_beneficiaries: {
        Row: {
          barangay: string
          barangay_code: string | null
          birth_date: string
          categories: string[]
          city_municipality: string
          civil_status: string
          contact_number: string | null
          created_at: string
          created_by: string | null
          disability: string | null
          ethnicity: string | null
          first_name: string
          id: string
          last_name: string
          middle_name: string | null
          position: string | null
          province: string | null
          region: string
          religion: string | null
          service_id: string
          sex: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          barangay: string
          barangay_code?: string | null
          birth_date: string
          categories: string[]
          city_municipality: string
          civil_status: string
          contact_number?: string | null
          created_at?: string
          created_by?: string | null
          disability?: string | null
          ethnicity?: string | null
          first_name: string
          id?: string
          last_name: string
          middle_name?: string | null
          position?: string | null
          province?: string | null
          region: string
          religion?: string | null
          service_id: string
          sex: string
          updated_at?: string
        }
        Update: {
          barangay?: string
          barangay_code?: string | null
          birth_date?: string
          categories?: string[]
          city_municipality?: string
          civil_status?: string
          contact_number?: string | null
          created_at?: string
          created_by?: string | null
          disability?: string | null
          ethnicity?: string | null
          first_name?: string
          id?: string
          last_name?: string
          middle_name?: string | null
          position?: string | null
          province?: string | null
          region?: string
          religion?: string | null
          service_id?: string
          sex?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "wellness_service_beneficiaries_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "wellness_services"
            referencedColumns: ["id"]
          },
        ]
      }
      wellness_service_demonstrators: {
        Row: {
          demonstrator_id: string
          service_id: string
        }
        ComputedFields: never
        Insert: {
          demonstrator_id: string
          service_id: string
        }
        Update: {
          demonstrator_id?: string
          service_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "wellness_service_demonstrators_demonstrator_id_fkey"
            columns: ["demonstrator_id"]
            isOneToOne: false
            referencedRelation: "wellness_demonstrators"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "wellness_service_demonstrators_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "wellness_services"
            referencedColumns: ["id"]
          },
        ]
      }
      wellness_services: {
        Row: {
          barangay: string | null
          barangay_code: string | null
          categories: string[]
          created_at: string
          created_by: string | null
          ends_at: string
          id: string
          latitude: number | null
          longitude: number | null
          municipality: string | null
          office_municipality: string | null
          purok: string | null
          remarks: string | null
          starts_at: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          barangay?: string | null
          barangay_code?: string | null
          categories: string[]
          created_at?: string
          created_by?: string | null
          ends_at: string
          id?: string
          latitude?: number | null
          longitude?: number | null
          municipality?: string | null
          office_municipality?: string | null
          purok?: string | null
          remarks?: string | null
          starts_at: string
          title: string
          updated_at?: string
        }
        Update: {
          barangay?: string | null
          barangay_code?: string | null
          categories?: string[]
          created_at?: string
          created_by?: string | null
          ends_at?: string
          id?: string
          latitude?: number | null
          longitude?: number | null
          municipality?: string | null
          office_municipality?: string | null
          purok?: string | null
          remarks?: string | null
          starts_at?: string
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
    }
    Views: {
      gip_applicant_list: {
        Row: {
          academic_score: number | null
          applicant_id: string | null
          application_created_at: string | null
          barangay: string | null
          batch_year: number | null
          cert_score: number | null
          code: string | null
          contact: string | null
          course: string | null
          created_date: string | null
          eligibility_score: number | null
          full_name: string | null
          gender: string | null
          id: string | null
          is_appointed: boolean | null
          is_deployed: boolean | null
          lpii_tag: string | null
          month_no: number | null
          municipality: string | null
          poverty_score: number | null
          status: string | null
          status_score: number | null
          total_priority_score: number | null
          unemployment_score: number | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "gip_applicants_applicant_id_fkey"
            columns: ["applicant_id"]
            isOneToOne: false
            referencedRelation: "gip_applicant_priority_scores"
            referencedColumns: ["applicant_id"]
          },
        ]
      }
      gip_applicant_priority_scores: {
        Row: {
          academic_score: number | null
          address: Json | null
          age: number | null
          applicant_id: string | null
          assessed_by_name: string | null
          assessment_date: string | null
          cert_score: number | null
          civil_status: string | null
          contact_numbers: string[] | null
          currently_in_school: boolean | null
          date_of_birth: string | null
          disabilities: string[] | null
          disability_others: string | null
          document_submitted: string[] | null
          educational_background: Json | null
          eligibilities: Json | null
          eligibility_score: number | null
          email: string | null
          employment_status: string | null
          employment_type: string | null
          first_name: string | null
          former_ofw_country: string | null
          former_ofw_return_date: string | null
          gip_applicant_id: string | null
          gip_created_at: string | null
          gip_status: string | null
          gip_updated_at: string | null
          has_disability: boolean | null
          height_ft: number | null
          household_id_4ps: string | null
          is_4ps_beneficiary: boolean | null
          is_former_ofw: boolean | null
          is_ofw: boolean | null
          job_type_preference: string[] | null
          language_proficiencies: Json | null
          middle_name: string | null
          months_looking_for_work: number | null
          ofw_country: string | null
          other_skills: string[] | null
          other_skills_specified: string | null
          poverty_score: number | null
          preferred_local_locations: string[] | null
          preferred_occupations: string[] | null
          preferred_overseas_locations: string[] | null
          profile_id: string | null
          referred_programs: string[] | null
          religion: string | null
          remarks: string[] | null
          self_employed_type: string | null
          sex: string | null
          status_score: number | null
          suffix: string | null
          surname: string | null
          tin: string | null
          total_priority_score: number | null
          unemployed_reason: string | null
          unemployment_score: number | null
          vocational_trainings: Json | null
          work_experiences: Json | null
        }
        ComputedFields: never
        Relationships: []
      }
      gip_intern_list: {
        Row: {
          application_id: string | null
          assigned_office: string | null
          barangay: string | null
          batch_year: number | null
          code: string | null
          course: string | null
          created_at: string | null
          full_name: string | null
          gender: string | null
          id: string | null
          is_expired: boolean | null
          is_expiring_soon: boolean | null
          lpii_tag: string | null
          municipality: string | null
          program: string | null
          status: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "gips_application_id_fkey"
            columns: ["application_id"]
            isOneToOne: false
            referencedRelation: "gip_applicant_list"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "gips_application_id_fkey"
            columns: ["application_id"]
            isOneToOne: false
            referencedRelation: "gip_applicant_priority_scores"
            referencedColumns: ["gip_applicant_id"]
          },
          {
            foreignKeyName: "gips_application_id_fkey"
            columns: ["application_id"]
            isOneToOne: false
            referencedRelation: "gip_applicants"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Functions: {
      add_default_job_vacancy_stages: {
        Args: { p_job_vacancy_id: string }
        Returns: undefined
      }
      add_job_fair_participant: {
        Args: {
          p_establishment?: Json
          p_establishment_id?: string
          p_job_fair_id: string
          p_status?: string
        }
        Returns: {
          created_at: string | null
          establishment_id: string
          id: string
          job_fair_id: string
          registered_at: string | null
          status: string | null
          updated_at: string | null
        }
        SetofOptions: {
          from: "*"
          to: "job_fair_participants"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      add_job_fair_vacancy: {
        Args: {
          p_job_vacancy?: Json
          p_job_vacancy_id?: string
          p_participant_id: string
          p_status?: Database["esmdd"]["Enums"]["job_vacancy_status"]
          p_vacancy_count?: number
        }
        Returns: {
          created_at: string
          created_by: string | null
          id: string
          job_fair_id: string
          job_vacancy_id: string
          participant_id: string
          status: Database["esmdd"]["Enums"]["job_vacancy_status"]
          updated_at: string
          vacancy_count: number | null
        }
        SetofOptions: {
          from: "*"
          to: "job_fair_vacancies"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      applicant_education_rank: {
        Args: { p_level: string; p_year_graduated: string }
        Returns: number
      }
      applicant_program_offices: {
        Args: { p_applicant_id: string }
        Returns: {
          office: string
          program: string
        }[]
      }
      apply_to_gip: {
        Args: Record<PropertyKey, never>
        Returns: {
          applicant_id: string | null
          created_at: string | null
          document_submitted: string[] | null
          id: string
          office_municipality: string | null
          orientation_at: string | null
          orientation_note: string | null
          remarks: string[] | null
          status: string | null
          status_remarks: string | null
          updated_at: string | null
        }
        SetofOptions: {
          from: "*"
          to: "gip_applicants"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      apply_to_job_vacancy: {
        Args: { p_job_vacancy_id: string }
        Returns: {
          applicant_id: string
          created_at: string
          id: string
          job_vacancy_id: string
          stage: string
          stage_id: string | null
          status_remarks: string | null
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "job_vacancy_applications"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      apply_to_tupad: {
        Args: Record<PropertyKey, never>
        Returns: {
          applicant_id: string
          applied_online: boolean
          created_at: string
          dependent_name: string | null
          doc_submitted: string[]
          id: string
          monthly_income: number | null
          office_municipality: string | null
          orientation_at: string | null
          orientation_note: string | null
          status: string
          status_remarks: string | null
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "tupad_applicants"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      assert_application_can_move: {
        Args: { p_applicant_id: string; p_program: string }
        Returns: undefined
      }
      assert_job_vacancy_requirements: {
        Args: { p_requirements: Json }
        Returns: undefined
      }
      assert_job_vacancy_skills: {
        Args: { p_skills: Json }
        Returns: undefined
      }
      assert_job_vacancy_stages: {
        Args: { p_stages: Json }
        Returns: undefined
      }
      can_cleanup_job_application_file: {
        Args: { p_path: string }
        Returns: boolean
      }
      can_edit_own_gip_application: {
        Args: { p_gip_applicant_id: string }
        Returns: boolean
      }
      can_edit_own_job_vacancy_application: {
        Args: { p_application_id: string }
        Returns: boolean
      }
      can_edit_own_tupad_application: {
        Args: { p_tupad_applicant_id: string }
        Returns: boolean
      }
      can_manage_job_vacancy: {
        Args: { p_job_vacancy_id: string }
        Returns: boolean
      }
      can_manage_job_vacancy_folder: {
        Args: { p_object_name: string }
        Returns: boolean
      }
      can_read_job_vacancy_application: {
        Args: { p_application_id: string }
        Returns: boolean
      }
      can_review_job_vacancy: {
        Args: { p_job_vacancy_id: string }
        Returns: boolean
      }
      cancel_job_fair_registration: {
        Args: { p_job_fair_id: string }
        Returns: undefined
      }
      clean_related_courses: {
        Args: { p_courses: string[] }
        Returns: string[]
      }
      compute_job_vacancy_fit: {
        Args: { p_applicant_id: string; p_job_vacancy_id: string }
        Returns: Json
      }
      eligibility_accept_keys: { Args: { p_keys: string[] }; Returns: Json }
      eligibility_match_keys: { Args: { p_value: string }; Returns: string[] }
      finish_job_application_file_cleanup: {
        Args: { p_paths: string[] }
        Returns: undefined
      }
      first_job_vacancy_stage: {
        Args: { p_job_vacancy_id: string }
        Returns: string
      }
      fit_ratio_status: { Args: { p_ratio: number }; Returns: string }
      fit_requirement_text: { Args: { p_value: string }; Returns: string }
      fit_skill_matches: {
        Args: { p_ids: number[]; p_keys: string[]; p_skill: Json }
        Returns: boolean
      }
      get_job_vacancy_application: {
        Args: { p_application_id: string }
        Returns: Json
      }
      get_job_vacancy_application_fit: {
        Args: { p_application_id: string }
        Returns: Json
      }
      gip_applicants_page: {
        Args: {
          p_available_only?: boolean
          p_gender?: string
          p_ids?: string[]
          p_limit?: number
          p_lpii?: string
          p_min_score?: number
          p_month?: number
          p_offset?: number
          p_search?: string
          p_sort?: string
          p_status?: string
          p_year?: number
        }
        Returns: {
          applicant: Json
          application: Json
          is_deployed: boolean
          priority: Json
          total_count: number
        }[]
      }
      gip_applicants_summary: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      gip_deployed_applications: {
        Args: { p_application_ids: string[] }
        Returns: string[]
      }
      gip_interns_page: {
        Args: {
          p_appointment?: string
          p_gender?: string
          p_ids?: string[]
          p_limit?: number
          p_lpii?: string
          p_offset?: number
          p_program?: string
          p_search?: string
          p_status?: string
          p_year?: number
        }
        Returns: {
          applicant: Json
          application: Json
          appointments: Json
          gip: Json
          total_count: number
        }[]
      }
      gip_interns_summary: { Args: Record<PropertyKey, never>; Returns: Json }
      gip_period_end: {
        Args: { p_fallback_year: number; p_period: string }
        Returns: string
      }
      gip_priority_page: {
        Args: {
          p_limit?: number
          p_municipality?: string
          p_offset?: number
          p_search?: string
          p_tier?: string
        }
        Returns: {
          rank: number
          score_row: Json
          total_count: number
        }[]
      }
      gip_priority_summary: { Args: Record<PropertyKey, never>; Returns: Json }
      gip_yearly_demographics: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      is_job_vacancy_application_requirement: {
        Args: { p_application_id: string; p_document_name: string }
        Returns: boolean
      }
      job_fair_file_in_my_town: { Args: { p_name: string }; Returns: boolean }
      job_fair_file_is_town_run: { Args: { p_name: string }; Returns: boolean }
      job_fair_in_my_town: { Args: { p_job_fair_id: string }; Returns: boolean }
      job_fair_is_town_run: {
        Args: { p_job_fair_id: string }
        Returns: boolean
      }
      job_fair_live_status: {
        Args: {
          p_job_fair: Omit<
            Database["esmdd"]["Tables"]["job_fairs"]["Row"],
            Database["esmdd"]["Tables"]["job_fairs"]["ComputedFields"]
          >
        }
        Returns: string
      }
      job_fair_status_for: {
        Args: { p_end_date: string; p_start_date: string; p_status: string }
        Returns: string
      }
      job_vacancy_application_stage_counts: {
        Args: { p_job_vacancy_id: string }
        Returns: {
          stage: string
          stage_id: string
          total: number
        }[]
      }
      job_vacancy_application_stats: {
        Args: { p_job_vacancy_ids: string[] }
        Returns: {
          job_vacancy_id: string
          stage: string
          total: number
        }[]
      }
      job_vacancy_fit_for: {
        Args: {
          p_applicant: Omit<
            Database["applicants"]["Tables"]["applicants"]["Row"],
            Database["applicants"]["Tables"]["applicants"]["ComputedFields"]
          >
          p_req: Json
        }
        Returns: Json
      }
      job_vacancy_fit_requirements: {
        Args: { p_job_vacancy_id: string }
        Returns: Json
      }
      join_job_fair: {
        Args: { p_job_fair_id: string }
        Returns: {
          created_at: string | null
          establishment_id: string
          id: string
          job_fair_id: string
          registered_at: string | null
          status: string | null
          updated_at: string | null
        }
        SetofOptions: {
          from: "*"
          to: "job_fair_participants"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      language_accept_keys: { Args: { p_key: string }; Returns: Json }
      language_match_keys: { Args: { p_language: string }; Returns: string[] }
      list_job_fair_companies: {
        Args: { p_job_fair_id: string }
        Returns: {
          business_name: string
          city_municipality: string
          industry_line: string
          opening_count: number
          participant_id: string
          province: string
          trade_name: string
          vacancy_count: number
        }[]
      }
      list_job_fair_events: {
        Args: { p_include_past?: boolean; p_job_fair_id?: string }
        Returns: {
          company_count: number
          created_at: string
          description: string
          end_date: string
          id: string
          image_paths: string[]
          latitude: number
          location: string
          longitude: number
          my_participant_id: string
          my_participant_status: string
          my_registration_status: string
          opening_count: number
          start_date: string
          status: string
          status_remarks: string
          title: string
        }[]
      }
      list_job_fair_vacancies: {
        Args: { p_job_fair_id: string }
        Returns: {
          accepts_pwd: boolean
          certification: string
          course_shs_strand: string
          educational_level: string
          eligibility: string
          id: string
          job_description: string
          job_vacancy_id: string
          license: string
          nature_of_work: string
          opening_count: number
          other_qualifications: string[]
          participant_id: string
          place_of_work: string
          position_title: string
          salary: string
          training_hours: number
          work_experience_months: number
        }[]
      }
      listed_program: { Args: { p_program: string }; Returns: string }
      manila_today: { Args: Record<PropertyKey, never>; Returns: string }
      match_jsonb_array: { Args: { p_value: Json }; Returns: Json }
      move_program_application: {
        Args: { p_applicant_id: string; p_program: string; p_to: string }
        Returns: undefined
      }
      municipal_peso_dashboard: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      municipal_vacancy_candidates: {
        Args: { p_limit?: number; p_supply?: string; p_vacancy_id: string }
        Returns: {
          applicant_id: string
          band: string
          barangay: string
          contact_number: string
          date_of_birth: string
          employment_status: string
          fit: Json
          full_name: string
          met_count: number
          required_count: number
          score: number
          sex: string
          unknown_count: number
        }[]
      }
      municipal_vacancy_skill_supply: {
        Args: { p_supply?: string; p_vacancy_id: string }
        Returns: {
          holders: number
          skill_name: string
        }[]
      }
      municipal_vacancy_supply: {
        Args: { p_supply?: string }
        Returns: {
          activity_date: string
          activity_id: string
          activity_town: string
          activity_type: string
          employer_name: string
          is_my_town: boolean
          is_open: boolean
          job_fair_date: string
          job_fair_id: string
          job_fair_title: string
          job_fair_town: string
          linked_skills: number
          partial: number
          place: string
          position_title: string
          ready: number
          required_skills: string[]
          row_id: string
          slots: number
          source: string
          vacancy_id: string
          valid_until: string
        }[]
      }
      my_company_vacancy_ids: {
        Args: Record<PropertyKey, never>
        Returns: string[]
      }
      my_job_vacancy_application_ids: {
        Args: Record<PropertyKey, never>
        Returns: string[]
      }
      my_job_vacancy_fit: { Args: { p_job_vacancy_id: string }; Returns: Json }
      my_office_gip_applicant_ids: {
        Args: Record<PropertyKey, never>
        Returns: string[]
      }
      my_office_gip_appointment_ids: {
        Args: Record<PropertyKey, never>
        Returns: string[]
      }
      my_office_gip_ids: { Args: Record<PropertyKey, never>; Returns: string[] }
      my_office_owns: { Args: { p_office: string }; Returns: boolean }
      my_office_owns_gip: { Args: { p_gip_id: string }; Returns: boolean }
      my_office_owns_gip_applicant: {
        Args: { p_gip_applicant_id: string }
        Returns: boolean
      }
      my_office_owns_gip_appointment: {
        Args: { p_appointment_id: string }
        Returns: boolean
      }
      my_office_owns_recruitment_activity: {
        Args: { p_activity_id: string }
        Returns: boolean
      }
      my_office_owns_skills_training: {
        Args: { p_training_id: string }
        Returns: boolean
      }
      my_office_owns_spes: { Args: { p_spes_id: string }; Returns: boolean }
      my_office_owns_spes_appointment: {
        Args: { p_appointment_id: string }
        Returns: boolean
      }
      my_office_owns_spes_form: {
        Args: { p_form_id: string }
        Returns: boolean
      }
      my_office_owns_wellness_demonstrator: {
        Args: { p_demonstrator_id: string }
        Returns: boolean
      }
      my_office_owns_wellness_service: {
        Args: { p_service_id: string }
        Returns: boolean
      }
      my_office_recruitment_activity_ids: {
        Args: Record<PropertyKey, never>
        Returns: string[]
      }
      my_office_skills_training_ids: {
        Args: Record<PropertyKey, never>
        Returns: string[]
      }
      my_office_spes_appointment_ids: {
        Args: Record<PropertyKey, never>
        Returns: string[]
      }
      my_office_spes_form_ids: {
        Args: Record<PropertyKey, never>
        Returns: string[]
      }
      my_office_spes_ids: {
        Args: Record<PropertyKey, never>
        Returns: string[]
      }
      my_office_wellness_demonstrator_ids: {
        Args: Record<PropertyKey, never>
        Returns: string[]
      }
      my_office_wellness_service_ids: {
        Args: Record<PropertyKey, never>
        Returns: string[]
      }
      my_owned_establishment_id: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      my_town_job_fair_ids: {
        Args: Record<PropertyKey, never>
        Returns: string[]
      }
      my_town_tupad_applicant_ids: {
        Args: Record<PropertyKey, never>
        Returns: string[]
      }
      my_town_tupad_batch_ids: {
        Args: Record<PropertyKey, never>
        Returns: string[]
      }
      my_town_tupad_ids: { Args: Record<PropertyKey, never>; Returns: string[] }
      normalize_match_key: { Args: { p_value: string }; Returns: string }
      office_label: { Args: { p_office: string }; Returns: string }
      office_staff: { Args: { p_office: string }; Returns: string[] }
      office_town_name: { Args: { p_town: string }; Returns: string }
      owns_active_job_fair_participant: {
        Args: { p_participant_id: string }
        Returns: boolean
      }
      peso_endorsement_subject: {
        Args: {
          p_row: Omit<
            Database["esmdd"]["Tables"]["peso_endorsements"]["Row"],
            Database["esmdd"]["Tables"]["peso_endorsements"]["ComputedFields"]
          >
        }
        Returns: string
      }
      peso_referrals_page: {
        Args: {
          p_limit?: number
          p_offset?: number
          p_search?: string
          p_status?: string
          p_view?: string
        }
        Returns: {
          applicant_id: string
          created_at: string
          endorsed_by_name: string
          from_office: string
          home_town: string
          id: string
          notes: string
          program: string
          remarks: string
          reviewed_at: string
          reviewed_by_name: string
          status: string
          subject_name: string
          to_office: string
          total_count: number
        }[]
      }
      program_applications_page: {
        Args: {
          p_limit?: number
          p_office?: string
          p_offset?: number
          p_program?: string
          p_search?: string
        }
        Returns: {
          applicant_id: string
          applied_at: string
          home_town: string
          id: string
          office: string
          program: string
          status: string
          subject_name: string
          total_count: number
        }[]
      }
      program_office_label: {
        Args: { p_applicant_id: string; p_program: string }
        Returns: string
      }
      provincial_tupad_ids: {
        Args: Record<PropertyKey, never>
        Returns: string[]
      }
      refer_applicant: {
        Args: {
          p_applicant_id: string
          p_notes?: string
          p_program: string
          p_to_provincial?: boolean
        }
        Returns: string
      }
      referral_is_mine_to_review: { Args: { p_to: string }; Returns: boolean }
      referral_towns: { Args: Record<PropertyKey, never>; Returns: string[] }
      refresh_date_statuses: { Args: Record<PropertyKey, never>; Returns: Json }
      refresh_job_fair_statuses: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      register_for_job_fair: {
        Args: { p_job_fair_id: string }
        Returns: {
          applicant_id: string
          attended_at: string | null
          created_at: string
          id: string
          job_fair_id: string
          recorded_by: string | null
          remarks: string | null
          status: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "job_fair_applicants"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      replace_job_vacancy_requirements: {
        Args: { p_job_vacancy_id: string; p_requirements: Json }
        Returns: undefined
      }
      replace_job_vacancy_skills: {
        Args: { p_job_vacancy_id: string; p_skills: Json }
        Returns: undefined
      }
      report_hard_to_fill_vacancies: {
        Args: { p_from?: string; p_municipality?: string; p_to?: string }
        Returns: {
          area: string
          days_30_59: number
          days_60_89: number
          days_90_up: number
          no_applicants: number
          postings: number
          slots: number
          under_30: number
        }[]
      }
      report_in_demand_positions: {
        Args: { p_from: string; p_municipality?: string; p_to: string }
        Returns: {
          employers: number
          pay: string
          position_title: string
          postings: number
          slots: number
        }[]
      }
      report_job_fair_results: {
        Args: { p_from: string; p_municipality?: string; p_to: string }
        Returns: {
          attended: number
          employers: number
          held_on: string
          hired_on_the_spot: number
          job_fair: string
          registered: number
          slots: number
          town: string
        }[]
      }
      report_peso_performance: {
        Args: { p_from: string; p_municipality?: string; p_to: string }
        Returns: {
          applied: number
          area: string
          placed: number
          registered: number
          slots: number
        }[]
      }
      report_supply_demand: {
        Args: { p_from: string; p_municipality?: string; p_to: string }
        Returns: {
          jobseekers: number
          occupation: string
          slots: number
        }[]
      }
      report_vacancies_solicited: {
        Args: { p_from: string; p_municipality?: string; p_to: string }
        Returns: {
          area: string
          employers: number
          open_slots: number
          postings: number
          pwd_slots: number
          slots: number
        }[]
      }
      report_vacancy_base: {
        Args: { p_from: string; p_municipality: string; p_to: string }
        Returns: {
          accepts_pwd: boolean
          area_key: string
          area_label: string
          area_order: number
          establishment_id: string
          is_open: boolean
          salary_amount: number
          salary_rate: string
          slots: number
          title: string
          title_key: string
          vacancy_id: string
        }[]
      }
      save_gip_accomplishment: {
        Args: {
          p_activities: Json
          p_appointment_id: string
          p_daily_entries: Json
          p_details: Json
          p_file_name?: string
          p_file_path?: string
          p_file_size?: number
          p_id: string
          p_period_end: string
          p_period_start: string
          p_submit?: boolean
        }
        Returns: {
          activities: NonNullable<Json>
          amount: number | null
          amount_in_words: string | null
          applicant_id: string
          appointment_id: string
          approver_name: string | null
          approver_position: string | null
          created_at: string
          daily_entries: NonNullable<Json>
          designation: string | null
          file_name: string | null
          file_path: string | null
          file_size: number | null
          id: string
          period_end: string
          period_start: string
          program: string
          review_remarks: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          status: string
          submitted_at: string | null
          supervisor_name: string | null
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "gip_accomplishments"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      save_job_vacancy:
        | {
            Args: {
              p_establishment_id: string
              p_job_vacancy_id: string
              p_skills: Json
              p_vacancy: Json
            }
            Returns: string
          }
        | {
            Args: {
              p_establishment_id: string
              p_job_vacancy_id: string
              p_requirements: Json
              p_skills: Json
              p_vacancy: Json
            }
            Returns: string
          }
        | {
            Args: {
              p_establishment_id: string
              p_job_vacancy_id: string
              p_requirements: Json
              p_skills: Json
              p_stages: Json
              p_vacancy: Json
            }
            Returns: string
          }
      save_skills_training: {
        Args: { p_skill_ids: number[]; p_training: Json; p_training_id: string }
        Returns: string
      }
      save_wellness_service: {
        Args: {
          p_demonstrator_ids: string[]
          p_service: Json
          p_service_id: string
        }
        Returns: string
      }
      search_job_vacancy_applications: {
        Args: {
          p_fit_band?: string
          p_job_vacancy_id: string
          p_limit?: number
          p_offset?: number
          p_search?: string
          p_shortlisted?: boolean
          p_sort?: string
          p_stage?: string
          p_stage_id?: string
        }
        Returns: {
          avatar_path: string
          course: string
          created_at: string
          fit_band: string
          fit_met_count: number
          fit_required_count: number
          fit_score: number
          fit_unknown_count: number
          full_name: string
          id: string
          is_shortlisted: boolean
          municipality: string
          stage: string
          stage_id: string
          stage_name: string
          total_count: number
          updated_at: string
        }[]
      }
      search_open_job_vacancies: {
        Args: {
          p_job_vacancy_id?: string
          p_limit?: number
          p_offset?: number
          p_search?: string
        }
        Returns: {
          company_name: string
          id: string
          my_application_id: string
          my_stage: string
          my_stage_name: string
          nature_of_work: string
          place_of_work: string
          position_title: string
          posting_date: string
          salary: string
          status: string
          total_count: number
          vacancy_count: number
          valid_until: string
        }[]
      }
      set_job_vacancy_matching: {
        Args: {
          p_job_vacancy_id: string
          p_related_courses?: string[]
          p_skills: Json
        }
        Returns: undefined
      }
      set_job_vacancy_stages: {
        Args: { p_job_vacancy_id: string; p_stages: Json }
        Returns: undefined
      }
      skills_demand_course_grid: {
        Args: { p_course_key?: string; p_supply?: string }
        Returns: {
          course_key: string
          demand: number
          level: string
          place: string
          place_key: string
          raw_course: string
          supply: number
          vacancies: number
        }[]
      }
      skills_demand_course_map: {
        Args: { p_level?: string; p_supply?: string }
        Returns: {
          can_supply: number
          demand: number
          gap: number
          held_count: number
          items_in_demand: number
          items_with_gap: number
          place: string
          place_key: string
          supply: number
          surplus: number
          top_gaps: Json
          top_held: Json
          top_supply: Json
          vacancies: number
        }[]
      }
      skills_demand_course_places: {
        Args: { p_course_key: string; p_supply?: string }
        Returns: {
          demand: number
          gap: number
          place: string
          place_key: string
          supply: number
          surplus: number
          vacancies: number
        }[]
      }
      skills_demand_course_rows: {
        Args: { p_course_key?: string; p_supply?: string }
        Returns: {
          applicants: number
          course: string
          course_key: string
          demand_slots: number
          gap: number
          level: string
          places: number[]
          vacancies: number
        }[]
      }
      skills_demand_course_supply: {
        Args: {
          p_course_key: string
          p_limit?: number
          p_municipality?: string
          p_offset?: number
          p_supply?: string
        }
        Returns: {
          applicant_id: string
          contact_number: string
          email: string
          first_name: string
          middle_name: string
          municipality: string
          suffix: string
          surname: string
          total_count: number
        }[]
      }
      skills_demand_courses_search: {
        Args: {
          p_course_key?: string
          p_level?: string
          p_limit?: number
          p_municipality?: string
          p_offset?: number
          p_search?: string
          p_supply?: string
        }
        Returns: {
          applicants: number
          course: string
          course_key: string
          demand_slots: number
          gap: number
          level: string
          places: number[]
          total_count: number
          vacancies: number
        }[]
      }
      skills_demand_courses_summary: {
        Args: { p_supply?: string }
        Returns: Json
      }
      skills_demand_grid: {
        Args: { p_skill_id?: number; p_supply?: string }
        Returns: {
          closed_demand: number
          closed_vacancies: number
          demand: number
          place: string
          place_key: string
          skill_id: number
          supply: number
          trained: number
          vacancies: number
        }[]
      }
      skills_demand_in_province: {
        Args: { p_place_key: string }
        Returns: boolean
      }
      skills_demand_map: {
        Args: { p_category?: string; p_supply?: string }
        Returns: {
          can_supply: number
          demand: number
          gap: number
          place: string
          place_key: string
          skills_in_demand: number
          skills_with_gap: number
          supply: number
          surplus: number
          top_gaps: Json
          top_supply: Json
          vacancies: number
        }[]
      }
      skills_demand_place_name: {
        Args: { p_fallback: string; p_key: string }
        Returns: string
      }
      skills_demand_places: {
        Args: { p_skill_id: number; p_supply?: string }
        Returns: {
          demand: number
          gap: number
          place: string
          place_key: string
          supply: number
          surplus: number
          trained: number
          vacancies: number
        }[]
      }
      skills_demand_rows: {
        Args: {
          p_municipality?: string
          p_skill_id?: number
          p_supply?: string
        }
        Returns: {
          category: string
          closed_slots: number
          closed_vacancies: number
          demand_slots: number
          gap: number
          places: string[]
          skill_id: number
          skill_name: string
          supply: number
          trained: number
          vacancies: number
        }[]
      }
      skills_demand_search: {
        Args: {
          p_category?: string
          p_limit?: number
          p_municipality?: string
          p_offset?: number
          p_only_gaps?: boolean
          p_search?: string
          p_skill_id?: number
          p_supply?: string
        }
        Returns: {
          category: string
          closed_slots: number
          closed_vacancies: number
          demand_slots: number
          gap: number
          places: string[]
          skill_id: number
          skill_name: string
          supply: number
          total_count: number
          trained: number
          vacancies: number
        }[]
      }
      skills_demand_summary: {
        Args: { p_municipality?: string; p_supply?: string }
        Returns: Json
      }
      skills_demand_supply: {
        Args: {
          p_limit?: number
          p_municipality?: string
          p_offset?: number
          p_skill_id: number
          p_supply?: string
        }
        Returns: {
          applicant_id: string
          contact_number: string
          email: string
          first_name: string
          from_training: boolean
          middle_name: string
          municipality: string
          suffix: string
          surname: string
          total_count: number
        }[]
      }
      skills_demand_vacancies: {
        Args: { p_municipality?: string; p_skill_id: number }
        Returns: {
          employer_name: string
          is_open: boolean
          is_upcoming: boolean
          place: string
          position_title: string
          slots: number
          vacancy_id: string
          valid_until: string
        }[]
      }
      skills_demand_vacancy_matches: {
        Args: { p_limit?: number; p_supply?: string; p_vacancy_id: string }
        Returns: {
          applicant_id: string
          barangay: string
          civil_status: string
          contact_number: string
          date_of_birth: string
          email: string
          employment_status: string
          first_name: string
          matched: number
          matched_skills: string[]
          middle_name: string
          missing_skills: string[]
          municipality: string
          required: number
          sex: string
          suffix: string
          surname: string
        }[]
      }
      skills_demand_vacancy_options: {
        Args: { p_municipality?: string }
        Returns: {
          employer_name: string
          is_open: boolean
          is_upcoming: boolean
          place: string
          position_title: string
          skills: number
          slots: number
          vacancy_id: string
          valid_until: string
        }[]
      }
      skills_demand_vacancy_skills: {
        Args: { p_supply?: string; p_vacancy_id: string }
        Returns: {
          category: string
          demand: number
          gap: number
          province_supply: number
          skill_id: number
          skill_name: string
          supply: number
          surplus: number
          trained: number
        }[]
      }
      skills_training_candidates: {
        Args: {
          p_limit?: number
          p_municipality?: string
          p_offset?: number
          p_search?: string
          p_training_id: string
        }
        Returns: {
          applicant_id: string
          employment_status: string
          full_name: string
          has_skill: boolean
          municipality: string
          total_count: number
        }[]
      }
      skills_training_filters: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      skills_training_is_staff: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      skills_training_participants_search: {
        Args: {
          p_completion?: string
          p_employment?: string
          p_limit?: number
          p_offset?: number
          p_search?: string
          p_training_id: string
        }
        Returns: {
          applicant_id: string
          completion_status: string
          created_at: string
          date_hired: string
          employer_name: string
          employment_status: string
          full_name: string
          id: string
          municipality: string
          status_remarks: string
          status_updated_at: string
          total_count: number
        }[]
      }
      skills_training_person_name: {
        Args: {
          p_first: string
          p_middle: string
          p_suffix: string
          p_surname: string
        }
        Returns: string
      }
      skills_training_recommendations: {
        Args: { p_period?: string; p_supply?: string }
        Returns: {
          action: string
          category: string
          coverable: number
          demand: number
          employers: number
          gap: number
          in_training: number
          last_trained: string
          need: number
          places: Json
          planned_trainings: number
          skill_id: number
          skill_name: string
          spare_elsewhere: number
          supply: number
          vacancies: number
        }[]
      }
      skills_training_visible: { Args: { p_office: string }; Returns: boolean }
      skills_trainings_search: {
        Args: {
          p_agency?: string
          p_limit?: number
          p_offset?: number
          p_search?: string
          p_skill_id?: number
          p_training_id?: string
          p_year?: number
        }
        Returns: {
          agency: string
          completed_count: number
          created_at: string
          employed_count: number
          end_date: string
          id: string
          municipality: string
          participant_count: number
          remarks: string
          skill_ids: number[]
          skill_names: string[]
          start_date: string
          title: string
          total_count: number
          venue: string
        }[]
      }
      spes_appointments_page: {
        Args: {
          p_desc?: boolean
          p_limit?: number
          p_offset?: number
          p_search?: string
          p_sort?: string
          p_status?: string
          p_year: number
        }
        Returns: {
          appointment: Json
          availment_number: number
          beneficiary: Json
          total_count: number
        }[]
      }
      spes_appointments_summary: { Args: { p_year: number }; Returns: Json }
      spes_enrollable_forms: {
        Args: Record<PropertyKey, never>
        Returns: Database["applicants"]["Tables"]["spes_form"]["Row"][]
        SetofOptions: {
          from: "*"
          to: "spes_form"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      spes_enrollable_search: {
        Args: { p_ids?: string[]; p_limit?: number; p_search?: string }
        Returns: Database["applicants"]["Tables"]["spes_form"]["Row"][]
        SetofOptions: {
          from: "*"
          to: "spes_form"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      spes_reappointable_search: {
        Args: { p_limit?: number; p_search?: string; p_year: number }
        Returns: Json[]
      }
      spes_town_slot_usage: {
        Args: { p_year: number }
        Returns: {
          grant_remarks: string
          granted_at: string
          granted_slots: number
          municipality: string
          own_slots: number
          slot_id: string
          spes_year: number
          total_slots: number
          used_slots: number
        }[]
      }
      storage_folder_id: { Args: { p_name: string }; Returns: string }
      town_owned_tupad_applicant_ids: {
        Args: Record<PropertyKey, never>
        Returns: string[]
      }
      town_run_job_fair_ids: {
        Args: Record<PropertyKey, never>
        Returns: string[]
      }
      town_run_tupad_batch_ids: {
        Args: Record<PropertyKey, never>
        Returns: string[]
      }
      training_duration_hours: { Args: { p_duration: string }; Returns: number }
      tupad_applicant_in_my_town: {
        Args: { p_tupad_applicant_id: string }
        Returns: boolean
      }
      tupad_applicant_is_town_owned: {
        Args: { p_tupad_applicant_id: string }
        Returns: boolean
      }
      tupad_applicant_place_options: {
        Args: { p_by_barangay?: boolean }
        Returns: string[]
      }
      tupad_applicants_page: {
        Args: {
          p_by_barangay?: boolean
          p_desc?: boolean
          p_document_options?: string[]
          p_for_batch_id?: string
          p_limit?: number
          p_offset?: number
          p_place?: string
          p_search?: string
          p_sort?: string
          p_status?: string
        }
        Returns: {
          applicant: Json
          total_count: number
          tupad_applicant: Json
        }[]
      }
      tupad_batch_in_my_town: { Args: { p_batch_id: string }; Returns: boolean }
      tupad_batch_is_town_run: {
        Args: { p_batch_id: string }
        Returns: boolean
      }
      tupad_batch_status_for: {
        Args: { p_end: string; p_start: string; p_status: string }
        Returns: string
      }
      tupad_batches_page: {
        Args: {
          p_desc?: boolean
          p_limit?: number
          p_offset?: number
          p_search?: string
          p_sort?: string
          p_status?: string
        }
        Returns: {
          batch: Json
          member_count: number
          total_count: number
        }[]
      }
      tupad_batches_summary: { Args: Record<PropertyKey, never>; Returns: Json }
      tupad_in_my_town: { Args: { p_tupad_id: string }; Returns: boolean }
      tupad_is_provincial: { Args: { p_tupad_id: string }; Returns: boolean }
      vacancy_education_rank: { Args: { p_level: string }; Returns: number }
      vacancy_in_my_municipality: {
        Args: { p_establishment_id: string }
        Returns: boolean
      }
      wellness_applicant_name: {
        Args: {
          p_first: string
          p_middle: string
          p_suffix: string
          p_surname: string
        }
        Returns: string
      }
      withdraw_from_job_fair: {
        Args: { p_job_fair_id: string }
        Returns: undefined
      }
    }
    Enums: {
      disability_type_enum:
        | "Visual"
        | "Physical"
        | "Hearing"
        | "Mental"
        | "Speech"
        | "Others"
      employer_category_enum: "Public" | "Private"
      job_type:
        | "full_time"
        | "part_time"
        | "contract"
        | "internship"
        | "temporary"
      job_vacancy_status: "open" | "closed" | "filled" | "cancelled"
      location_type: "onsite" | "remote" | "hybrid"
      nature_of_work_enum:
        | "Permanent"
        | "Contract of Service"
        | "Project-based"
        | "Internship / OJT"
        | "Part-time"
        | "Work from home / online job"
      private_employer_type_enum:
        | "Direct Hire"
        | "Local Recruitment Agency"
        | "Overseas Recruitment Agency"
        | "D.O. 174"
      public_employer_type_enum:
        | "National Government Agency"
        | "Local Government Unit"
        | "Government-owned and Controlled Corporation"
        | "State/Local University or College"
      total_workforce_enum:
        | "Micro (1-9)"
        | "Small (10-99)"
        | "Medium (100-199)"
        | "Large (200 and up)"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
  jobs: {
    Tables: {
      job_application_attachments: {
        Row: {
          alt_text: string | null
          created_at: string
          description: string | null
          filename: string | null
          id: number
          job_application_id: number | null
          mime_type: string | null
          path: string | null
          size: number | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          alt_text?: string | null
          created_at?: string
          description?: string | null
          filename?: string | null
          id?: never
          job_application_id?: number | null
          mime_type?: string | null
          path?: string | null
          size?: number | null
          updated_at?: string | null
        }
        Update: {
          alt_text?: string | null
          created_at?: string
          description?: string | null
          filename?: string | null
          id?: never
          job_application_id?: number | null
          mime_type?: string | null
          path?: string | null
          size?: number | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "job_application_attachments_job_application_id_fkey"
            columns: ["job_application_id"]
            isOneToOne: false
            referencedRelation: "job_applications"
            referencedColumns: ["id"]
          },
        ]
      }
      job_applications: {
        Row: {
          applicant_id: number | null
          created_at: string
          current_stage:
            | Database["jobs"]["Enums"]["application_stage_type"]
            | null
          id: number
          job_posting_id: number | null
          status: Database["core"]["Enums"]["status_type"] | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          applicant_id?: number | null
          created_at?: string
          current_stage?:
            | Database["jobs"]["Enums"]["application_stage_type"]
            | null
          id?: never
          job_posting_id?: number | null
          status?: Database["core"]["Enums"]["status_type"] | null
          updated_at?: string | null
        }
        Update: {
          applicant_id?: number | null
          created_at?: string
          current_stage?:
            | Database["jobs"]["Enums"]["application_stage_type"]
            | null
          id?: never
          job_posting_id?: number | null
          status?: Database["core"]["Enums"]["status_type"] | null
          updated_at?: string | null
        }
        Relationships: []
      }
      job_interview_schedules: {
        Row: {
          created_at: string
          duration_minute: number | null
          employer_notes: string | null
          id: number
          job_application_id: number | null
          meeting_link: string | null
          scheduled_time: string | null
          status: Database["core"]["Enums"]["status_type"] | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          duration_minute?: number | null
          employer_notes?: string | null
          id?: never
          job_application_id?: number | null
          meeting_link?: string | null
          scheduled_time?: string | null
          status?: Database["core"]["Enums"]["status_type"] | null
          updated_at?: string | null
        }
        Update: {
          created_at?: string
          duration_minute?: number | null
          employer_notes?: string | null
          id?: never
          job_application_id?: number | null
          meeting_link?: string | null
          scheduled_time?: string | null
          status?: Database["core"]["Enums"]["status_type"] | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "job_interview_schedules_job_application_id_fkey"
            columns: ["job_application_id"]
            isOneToOne: false
            referencedRelation: "job_applications"
            referencedColumns: ["id"]
          },
        ]
      }
      referrals: {
        Row: {
          applicant_id: number | null
          created_at: string
          feedback_remarks: string | null
          id: number
          job_posting_id: number | null
          outcome: Database["jobs"]["Enums"]["referral_outcome_type"] | null
          referral_letter: string | null
          referred_by: string | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          applicant_id?: number | null
          created_at?: string
          feedback_remarks?: string | null
          id?: never
          job_posting_id?: number | null
          outcome?: Database["jobs"]["Enums"]["referral_outcome_type"] | null
          referral_letter?: string | null
          referred_by?: string | null
          updated_at?: string | null
        }
        Update: {
          applicant_id?: number | null
          created_at?: string
          feedback_remarks?: string | null
          id?: never
          job_posting_id?: number | null
          outcome?: Database["jobs"]["Enums"]["referral_outcome_type"] | null
          referral_letter?: string | null
          referred_by?: string | null
          updated_at?: string | null
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      [_ in never]: never
    }
    Enums: {
      application_stage_type:
        | "applied"
        | "screening"
        | "interview"
        | "offered"
        | "hired"
        | "rejected"
      referral_outcome_type: "pending_feedback" | "accepted" | "rejected"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
  public: {
    Tables: {
      barangays: {
        Row: {
          code: string
          created_at: string | null
          id: string
          lpii_tag: Database["public"]["Enums"]["lpii_type"]
          municipality_id: string
          name: string
        }
        ComputedFields: never
        Insert: {
          code: string
          created_at?: string | null
          id?: string
          lpii_tag?: Database["public"]["Enums"]["lpii_type"]
          municipality_id: string
          name: string
        }
        Update: {
          code?: string
          created_at?: string | null
          id?: string
          lpii_tag?: Database["public"]["Enums"]["lpii_type"]
          municipality_id?: string
          name?: string
        }
        Relationships: [
          {
            foreignKeyName: "barangays_municipality_id_fkey"
            columns: ["municipality_id"]
            isOneToOne: false
            referencedRelation: "municipalities"
            referencedColumns: ["id"]
          },
        ]
      }
      directories: {
        Row: {
          created_at: string
          id: string
          office_code: string
          office_head: string | null
          office_name: string
          status: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          office_code: string
          office_head?: string | null
          office_name: string
          status?: string
        }
        Update: {
          created_at?: string
          id?: string
          office_code?: string
          office_head?: string | null
          office_name?: string
          status?: string
        }
        Relationships: []
      }
      document_templates: {
        Row: {
          category: string | null
          created_at: string | null
          description: string | null
          file_name: string | null
          file_path: string | null
          file_size: number | null
          id: number
          is_active: boolean | null
          mime_type: string | null
          target_role: string | null
          title: string
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          category?: string | null
          created_at?: string | null
          description?: string | null
          file_name?: string | null
          file_path?: string | null
          file_size?: number | null
          id?: number
          is_active?: boolean | null
          mime_type?: string | null
          target_role?: string | null
          title: string
          updated_at?: string | null
        }
        Update: {
          category?: string | null
          created_at?: string | null
          description?: string | null
          file_name?: string | null
          file_path?: string | null
          file_size?: number | null
          id?: number
          is_active?: boolean | null
          mime_type?: string | null
          target_role?: string | null
          title?: string
          updated_at?: string | null
        }
        Relationships: []
      }
      job_posting: {
        Row: {
          application_deadline: string | null
          created_at: string
          education_required: string | null
          employer_id: number | null
          experience_required: string | null
          id: number
          job_description: string | null
          job_title: string | null
          job_type: string | null
          location: string | null
          salary_max: number | null
          salary_min: number | null
          status: Database["public"]["Enums"]["job_status_type"] | null
          updated_at: string | null
          vacancies: number | null
          work_setup: string | null
        }
        ComputedFields: never
        Insert: {
          application_deadline?: string | null
          created_at?: string
          education_required?: string | null
          employer_id?: number | null
          experience_required?: string | null
          id?: never
          job_description?: string | null
          job_title?: string | null
          job_type?: string | null
          location?: string | null
          salary_max?: number | null
          salary_min?: number | null
          status?: Database["public"]["Enums"]["job_status_type"] | null
          updated_at?: string | null
          vacancies?: number | null
          work_setup?: string | null
        }
        Update: {
          application_deadline?: string | null
          created_at?: string
          education_required?: string | null
          employer_id?: number | null
          experience_required?: string | null
          id?: never
          job_description?: string | null
          job_title?: string | null
          job_type?: string | null
          location?: string | null
          salary_max?: number | null
          salary_min?: number | null
          status?: Database["public"]["Enums"]["job_status_type"] | null
          updated_at?: string | null
          vacancies?: number | null
          work_setup?: string | null
        }
        Relationships: []
      }
      job_posting_attachments: {
        Row: {
          alt_text: string | null
          created_at: string
          description: string | null
          filename: string | null
          id: number
          job_posting_id: number
          mime_type: string | null
          path: string
          size: number | null
          updated_at: string | null
          uploaded_by: string
        }
        ComputedFields: never
        Insert: {
          alt_text?: string | null
          created_at?: string
          description?: string | null
          filename?: string | null
          id?: never
          job_posting_id: number
          mime_type?: string | null
          path: string
          size?: number | null
          updated_at?: string | null
          uploaded_by?: string
        }
        Update: {
          alt_text?: string | null
          created_at?: string
          description?: string | null
          filename?: string | null
          id?: never
          job_posting_id?: number
          mime_type?: string | null
          path?: string
          size?: number | null
          updated_at?: string | null
          uploaded_by?: string
        }
        Relationships: [
          {
            foreignKeyName: "job_posting_attachments_job_posting_id_fkey"
            columns: ["job_posting_id"]
            isOneToOne: false
            referencedRelation: "job_posting"
            referencedColumns: ["id"]
          },
        ]
      }
      job_posting_media: {
        Row: {
          alt_text: string | null
          created_at: string
          description: string | null
          filename: string | null
          id: number
          job_posting_id: number | null
          mime_type: string | null
          path: string | null
          size: number | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          alt_text?: string | null
          created_at?: string
          description?: string | null
          filename?: string | null
          id?: never
          job_posting_id?: number | null
          mime_type?: string | null
          path?: string | null
          size?: number | null
          updated_at?: string | null
        }
        Update: {
          alt_text?: string | null
          created_at?: string
          description?: string | null
          filename?: string | null
          id?: never
          job_posting_id?: number | null
          mime_type?: string | null
          path?: string | null
          size?: number | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "job_posting_media_job_posting_id_fkey"
            columns: ["job_posting_id"]
            isOneToOne: false
            referencedRelation: "job_posting"
            referencedColumns: ["id"]
          },
        ]
      }
      job_requirements: {
        Row: {
          additional_requirement: string | null
          id: number
          job_posting_id: number | null
          requirement_id: number | null
        }
        ComputedFields: never
        Insert: {
          additional_requirement?: string | null
          id?: never
          job_posting_id?: number | null
          requirement_id?: number | null
        }
        Update: {
          additional_requirement?: string | null
          id?: never
          job_posting_id?: number | null
          requirement_id?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "job_requirements_job_posting_id_fkey"
            columns: ["job_posting_id"]
            isOneToOne: false
            referencedRelation: "job_posting"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "job_requirements_requirement_id_fkey"
            columns: ["requirement_id"]
            isOneToOne: false
            referencedRelation: "requirement_templates"
            referencedColumns: ["id"]
          },
        ]
      }
      municipalities: {
        Row: {
          code: string
          created_at: string | null
          id: string
          is_city: boolean | null
          name: string
          province_id: string
        }
        ComputedFields: never
        Insert: {
          code: string
          created_at?: string | null
          id?: string
          is_city?: boolean | null
          name: string
          province_id: string
        }
        Update: {
          code?: string
          created_at?: string | null
          id?: string
          is_city?: boolean | null
          name?: string
          province_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "municipalities_province_id_fkey"
            columns: ["province_id"]
            isOneToOne: false
            referencedRelation: "provinces"
            referencedColumns: ["id"]
          },
        ]
      }
      provinces: {
        Row: {
          code: string
          created_at: string | null
          id: string
          name: string
          region_id: string
        }
        ComputedFields: never
        Insert: {
          code: string
          created_at?: string | null
          id?: string
          name: string
          region_id: string
        }
        Update: {
          code?: string
          created_at?: string | null
          id?: string
          name?: string
          region_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "provinces_region_id_fkey"
            columns: ["region_id"]
            isOneToOne: false
            referencedRelation: "regions"
            referencedColumns: ["id"]
          },
        ]
      }
      regions: {
        Row: {
          code: string
          created_at: string | null
          id: string
          name: string
        }
        ComputedFields: never
        Insert: {
          code: string
          created_at?: string | null
          id?: string
          name: string
        }
        Update: {
          code?: string
          created_at?: string | null
          id?: string
          name?: string
        }
        Relationships: []
      }
      requirement_templates: {
        Row: {
          created_at: string
          description: string | null
          id: number
          name: string | null
          requirement_type: string | null
          sort_order: number
          stage: string | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          id?: number
          name?: string | null
          requirement_type?: string | null
          sort_order?: number
          stage?: string | null
          updated_at?: string | null
        }
        Update: {
          created_at?: string
          description?: string | null
          id?: number
          name?: string | null
          requirement_type?: string | null
          sort_order?: number
          stage?: string | null
          updated_at?: string | null
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      check_if_email_exists: {
        Args: { target_email: string }
        Returns: boolean
      }
    }
    Enums: {
      application_stage_type:
        | "applied"
        | "screened"
        | "interviewing"
        | "offered"
        | "hired"
        | "rejected"
      company_role_type: "owner" | "admin" | "hr" | "employee"
      gender_type: "male" | "female" | "non-binary" | "prefer_not_to_say"
      job_status_type: "draft" | "active" | "paused" | "closed"
      lpii_type: "LOWLAND" | "UPLAND" | "WETLAND"
      notification_type:
        | "application_status"
        | "interview_alert"
        | "referral_update"
        | "compliance_alert"
        | "system_announcement"
      referral_outcome_type:
        | "pending_feedback"
        | "hired"
        | "rejected"
        | "no_show"
      status_type: "pending" | "approved" | "rejected" | "active" | "closed"
      user_role: "applicant" | "employer" | "peso_staff" | "admin"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
  system: {
    Tables: {
      announcement_media: {
        Row: {
          alt_text: string | null
          announcement_id: string
          created_at: string
          filename: string
          id: string
          mime_type: string | null
          path: string
          size: number | null
          sort_order: number
          updated_at: string
          uploaded_by: string | null
        }
        ComputedFields: never
        Insert: {
          alt_text?: string | null
          announcement_id: string
          created_at?: string
          filename: string
          id?: string
          mime_type?: string | null
          path: string
          size?: number | null
          sort_order?: number
          updated_at?: string
          uploaded_by?: string | null
        }
        Update: {
          alt_text?: string | null
          announcement_id?: string
          created_at?: string
          filename?: string
          id?: string
          mime_type?: string | null
          path?: string
          size?: number | null
          sort_order?: number
          updated_at?: string
          uploaded_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "announcement_media_announcement_id_fkey"
            columns: ["announcement_id"]
            isOneToOne: false
            referencedRelation: "announcements"
            referencedColumns: ["id"]
          },
        ]
      }
      announcement_reads: {
        Row: {
          announcement_id: string
          read_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          announcement_id: string
          read_at?: string
          user_id?: string
        }
        Update: {
          announcement_id?: string
          read_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "announcement_reads_announcement_id_fkey"
            columns: ["announcement_id"]
            isOneToOne: false
            referencedRelation: "announcements"
            referencedColumns: ["id"]
          },
        ]
      }
      announcements: {
        Row: {
          audience: Database["system"]["Enums"]["announcement_audience"][]
          body: string
          created_at: string
          created_by: string | null
          expires_at: string | null
          id: string
          is_pinned: boolean
          published_at: string | null
          status: Database["system"]["Enums"]["announcement_status"]
          title: string
          type: Database["system"]["Enums"]["announcement_type"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          audience?: Database["system"]["Enums"]["announcement_audience"][]
          body?: string
          created_at?: string
          created_by?: string | null
          expires_at?: string | null
          id?: string
          is_pinned?: boolean
          published_at?: string | null
          status?: Database["system"]["Enums"]["announcement_status"]
          title: string
          type?: Database["system"]["Enums"]["announcement_type"]
          updated_at?: string
        }
        Update: {
          audience?: Database["system"]["Enums"]["announcement_audience"][]
          body?: string
          created_at?: string
          created_by?: string | null
          expires_at?: string | null
          id?: string
          is_pinned?: boolean
          published_at?: string | null
          status?: Database["system"]["Enums"]["announcement_status"]
          title?: string
          type?: Database["system"]["Enums"]["announcement_type"]
          updated_at?: string
        }
        Relationships: []
      }
      api_key_permissions: {
        Row: {
          key_id: string
          method: string
          schema_name: string
          table_name: string
        }
        ComputedFields: never
        Insert: {
          key_id: string
          method: string
          schema_name: string
          table_name: string
        }
        Update: {
          key_id?: string
          method?: string
          schema_name?: string
          table_name?: string
        }
        Relationships: [
          {
            foreignKeyName: "api_key_permissions_key_id_fkey"
            columns: ["key_id"]
            isOneToOne: false
            referencedRelation: "api_keys"
            referencedColumns: ["id"]
          },
        ]
      }
      api_keys: {
        Row: {
          created_at: string
          created_by: string | null
          expires_at: string | null
          id: string
          key_hash: string
          key_prefix: string
          last_used_at: string | null
          name: string
          revoked_at: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          expires_at?: string | null
          id?: string
          key_hash: string
          key_prefix: string
          last_used_at?: string | null
          name: string
          revoked_at?: string | null
        }
        Update: {
          created_at?: string
          created_by?: string | null
          expires_at?: string | null
          id?: string
          key_hash?: string
          key_prefix?: string
          last_used_at?: string | null
          name?: string
          revoked_at?: string | null
        }
        Relationships: []
      }
      api_request_logs: {
        Row: {
          created_at: string
          id: number
          key_id: string | null
          method: string
          record_id: string | null
          row_count: number | null
          schema_name: string | null
          status: number
          table_name: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: never
          key_id?: string | null
          method: string
          record_id?: string | null
          row_count?: number | null
          schema_name?: string | null
          status: number
          table_name?: string | null
        }
        Update: {
          created_at?: string
          id?: never
          key_id?: string | null
          method?: string
          record_id?: string | null
          row_count?: number | null
          schema_name?: string | null
          status?: number
          table_name?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "api_request_logs_key_id_fkey"
            columns: ["key_id"]
            isOneToOne: false
            referencedRelation: "api_keys"
            referencedColumns: ["id"]
          },
        ]
      }
      landing_municipality_logos: {
        Row: {
          image_path: string | null
          municipality: Database["system"]["Enums"]["agsur_municipality"]
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          image_path?: string | null
          municipality: Database["system"]["Enums"]["agsur_municipality"]
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          image_path?: string | null
          municipality?: Database["system"]["Enums"]["agsur_municipality"]
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      landing_program_cards: {
        Row: {
          image_path: string | null
          program: Database["system"]["Enums"]["landing_program"]
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          image_path?: string | null
          program: Database["system"]["Enums"]["landing_program"]
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          image_path?: string | null
          program?: Database["system"]["Enums"]["landing_program"]
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      notifications: {
        Row: {
          created_at: string
          id: number
          is_read: boolean | null
          is_starred: boolean
          message: string | null
          recipient_id: string | null
          remarks: string | null
          title: string | null
          type: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: never
          is_read?: boolean | null
          is_starred?: boolean
          message?: string | null
          recipient_id?: string | null
          remarks?: string | null
          title?: string | null
          type?: string | null
        }
        Update: {
          created_at?: string
          id?: never
          is_read?: boolean | null
          is_starred?: boolean
          message?: string | null
          recipient_id?: string | null
          remarks?: string | null
          title?: string | null
          type?: string | null
        }
        Relationships: []
      }
      org_chart_positions: {
        Row: {
          created_at: string
          employment_status: Database["system"]["Enums"]["org_employment_status"]
          holder_name: string | null
          id: string
          is_head: boolean
          photo_path: string | null
          sort_order: number
          title: string
          unit_id: string | null
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          employment_status?: Database["system"]["Enums"]["org_employment_status"]
          holder_name?: string | null
          id?: string
          is_head?: boolean
          photo_path?: string | null
          sort_order?: number
          title: string
          unit_id?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          created_at?: string
          employment_status?: Database["system"]["Enums"]["org_employment_status"]
          holder_name?: string | null
          id?: string
          is_head?: boolean
          photo_path?: string | null
          sort_order?: number
          title?: string
          unit_id?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "org_chart_positions_unit_id_fkey"
            columns: ["unit_id"]
            isOneToOne: false
            referencedRelation: "org_chart_units"
            referencedColumns: ["id"]
          },
        ]
      }
      org_chart_units: {
        Row: {
          abbreviation: string | null
          created_at: string
          id: string
          name: string
          sort_order: number
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          abbreviation?: string | null
          created_at?: string
          id?: string
          name: string
          sort_order?: number
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          abbreviation?: string | null
          created_at?: string
          id?: string
          name?: string
          sort_order?: number
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      peso_achievements: {
        Row: {
          created_at: string
          created_by: string | null
          height: number | null
          id: string
          image_path: string
          title: string | null
          width: number | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          height?: number | null
          id?: string
          image_path: string
          title?: string | null
          width?: number | null
        }
        Update: {
          created_at?: string
          created_by?: string | null
          height?: number | null
          id?: string
          image_path?: string
          title?: string | null
          width?: number | null
        }
        Relationships: []
      }
      peso_news_photos: {
        Row: {
          created_at: string
          height: number | null
          id: string
          image_path: string
          post_id: string
          sort_order: number
          width: number | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          height?: number | null
          id?: string
          image_path: string
          post_id: string
          sort_order?: number
          width?: number | null
        }
        Update: {
          created_at?: string
          height?: number | null
          id?: string
          image_path?: string
          post_id?: string
          sort_order?: number
          width?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "peso_news_photos_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "peso_news_posts"
            referencedColumns: ["id"]
          },
        ]
      }
      peso_news_posts: {
        Row: {
          body: string
          cover_height: number | null
          cover_path: string | null
          cover_width: number | null
          created_at: string
          created_by: string | null
          id: string
          published_at: string | null
          slug: string
          status: string
          summary: string | null
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          body?: string
          cover_height?: number | null
          cover_path?: string | null
          cover_width?: number | null
          created_at?: string
          created_by?: string | null
          id?: string
          published_at?: string | null
          slug: string
          status?: string
          summary?: string | null
          title: string
          updated_at?: string
        }
        Update: {
          body?: string
          cover_height?: number | null
          cover_path?: string | null
          cover_width?: number | null
          created_at?: string
          created_by?: string | null
          id?: string
          published_at?: string | null
          slug?: string
          status?: string
          summary?: string | null
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      public_page_heroes: {
        Row: {
          description: string | null
          eyebrow: string | null
          image_alt: string | null
          image_path: string | null
          page: Database["system"]["Enums"]["public_page"]
          title: string | null
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          description?: string | null
          eyebrow?: string | null
          image_alt?: string | null
          image_path?: string | null
          page: Database["system"]["Enums"]["public_page"]
          title?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          description?: string | null
          eyebrow?: string | null
          image_alt?: string | null
          image_path?: string | null
          page?: Database["system"]["Enums"]["public_page"]
          title?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      retention_policies: {
        Row: {
          data_category: string
          description: string
          keep_days: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          data_category: string
          description: string
          keep_days: number
          updated_at?: string
        }
        Update: {
          data_category?: string
          description?: string
          keep_days?: number
          updated_at?: string
        }
        Relationships: []
      }
      site_contents: {
        Row: {
          announcement_id: string | null
          created_at: string
          created_by: string | null
          description: string
          expires_at: string | null
          eyebrow: string | null
          id: string
          image_alt: string | null
          image_path: string | null
          media_type: Database["system"]["Enums"]["site_content_media_type"]
          placement: Database["system"]["Enums"]["site_content_placement"]
          primary_label: string | null
          primary_link: string | null
          published_at: string | null
          secondary_label: string | null
          secondary_link: string | null
          sort_order: number
          status: Database["system"]["Enums"]["announcement_status"]
          title: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          announcement_id?: string | null
          created_at?: string
          created_by?: string | null
          description?: string
          expires_at?: string | null
          eyebrow?: string | null
          id?: string
          image_alt?: string | null
          image_path?: string | null
          media_type?: Database["system"]["Enums"]["site_content_media_type"]
          placement?: Database["system"]["Enums"]["site_content_placement"]
          primary_label?: string | null
          primary_link?: string | null
          published_at?: string | null
          secondary_label?: string | null
          secondary_link?: string | null
          sort_order?: number
          status?: Database["system"]["Enums"]["announcement_status"]
          title?: string | null
          updated_at?: string
        }
        Update: {
          announcement_id?: string | null
          created_at?: string
          created_by?: string | null
          description?: string
          expires_at?: string | null
          eyebrow?: string | null
          id?: string
          image_alt?: string | null
          image_path?: string | null
          media_type?: Database["system"]["Enums"]["site_content_media_type"]
          placement?: Database["system"]["Enums"]["site_content_placement"]
          primary_label?: string | null
          primary_link?: string | null
          published_at?: string | null
          secondary_label?: string | null
          secondary_link?: string | null
          sort_order?: number
          status?: Database["system"]["Enums"]["announcement_status"]
          title?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "site_contents_announcement_id_fkey"
            columns: ["announcement_id"]
            isOneToOne: false
            referencedRelation: "announcements"
            referencedColumns: ["id"]
          },
        ]
      }
      system_audit_logs: {
        Row: {
          action: string | null
          actor_role: string | null
          changed_columns: string[] | null
          created_at: string
          id: number
          ip_address: string | null
          new_values: Json | null
          old_values: Json | null
          record_id: string | null
          subject_profile_id: string | null
          table_name: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          action?: string | null
          actor_role?: string | null
          changed_columns?: string[] | null
          created_at?: string
          id?: never
          ip_address?: string | null
          new_values?: Json | null
          old_values?: Json | null
          record_id?: string | null
          subject_profile_id?: string | null
          table_name?: string | null
          user_id?: string | null
        }
        Update: {
          action?: string | null
          actor_role?: string | null
          changed_columns?: string[] | null
          created_at?: string
          id?: never
          ip_address?: string | null
          new_values?: Json | null
          old_values?: Json | null
          record_id?: string | null
          subject_profile_id?: string | null
          table_name?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      api_key_grants: { Args: { p_key_hash: string }; Returns: Json }
      api_resource_catalog: {
        Args: Record<PropertyKey, never>
        Returns: {
          column_details: Json
          columns: string[]
          description: string
          has_personal_data: boolean
          primary_key: string
          read_only: boolean
          schema_name: string
          table_name: string
        }[]
      }
      applicant_profile_id: {
        Args: { p_applicant_id: string }
        Returns: string
      }
      apply_api_key_permissions: {
        Args: { p_key_id: string; p_permissions: Json }
        Returns: undefined
      }
      apply_retention_policies: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      authorize_api_request: {
        Args: {
          p_key_hash: string
          p_method: string
          p_schema: string
          p_table: string
        }
        Returns: Json
      }
      company_profile_id: { Args: { p_company_id: string }; Returns: string }
      create_api_key: {
        Args: { p_expires_at?: string; p_name: string; p_permissions?: Json }
        Returns: {
          api_key: string
          id: string
        }[]
      }
      current_audience: {
        Args: Record<PropertyKey, never>
        Returns: Database["system"]["Enums"]["announcement_audience"]
      }
      deployment_message: {
        Args: {
          p_detail: string
          p_is_new: boolean
          p_program: string
          p_status: string
        }
        Returns: string
      }
      is_gip_staff_only_status: { Args: { p_status: string }; Returns: boolean }
      is_staff_only_program_status: {
        Args: { p_status: string }
        Returns: boolean
      }
      job_fair_label: { Args: { p_job_fair_id: string }; Returns: string }
      log_api_request: {
        Args: {
          p_key_id: string
          p_method: string
          p_record_id: string
          p_row_count: number
          p_schema: string
          p_status: number
          p_table: string
        }
        Returns: undefined
      }
      log_personal_data_access: {
        Args: {
          p_action: string
          p_details?: Json
          p_record_id?: string
          p_table: string
        }
        Returns: undefined
      }
      notify: {
        Args: {
          p_message: string
          p_recipient: string
          p_remarks?: string
          p_title: string
          p_type: string
        }
        Returns: undefined
      }
      notify_job_fair_staff: {
        Args: { p_message: string; p_title: string }
        Returns: undefined
      }
      notify_spes_staff_new_application: {
        Args: {
          p_form: Omit<
            Database["applicants"]["Tables"]["spes_form"]["Row"],
            Database["applicants"]["Tables"]["spes_form"]["ComputedFields"]
          >
        }
        Returns: undefined
      }
      program_status_message: {
        Args: { p_program: string; p_status: string }
        Returns: string
      }
      purge_api_request_logs: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      revoke_api_key: { Args: { p_key_id: string }; Returns: undefined }
      set_api_key_permissions: {
        Args: { p_key_id: string; p_permissions: Json }
        Returns: undefined
      }
      status_remarks: {
        Args: { p_remarks: string; p_status: string }
        Returns: string
      }
      unread_announcement_count: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      write_audit_log: {
        Args: {
          p_action: string
          p_changed_columns?: string[]
          p_details?: Json
          p_record_id: string
          p_subject_profile_id: string
          p_table: string
        }
        Returns: undefined
      }
    }
    Enums: {
      agsur_municipality:
        | "bayugan"
        | "bunawan"
        | "esperanza"
        | "la_paz"
        | "loreto"
        | "prosperidad"
        | "rosario"
        | "san_francisco"
        | "san_luis"
        | "santa_josefa"
        | "sibagat"
        | "talacogon"
        | "trento"
        | "veruela"
      announcement_audience: "public" | "applicant" | "employer" | "peso"
      announcement_status: "draft" | "published" | "archived"
      announcement_type:
        | "general"
        | "gip"
        | "spes"
        | "tupad"
        | "fnplp"
        | "job_fair"
        | "vacancy"
        | "skills_training"
      landing_program:
        | "tupad"
        | "gip"
        | "fly_now_pay_later"
        | "spes"
        | "skills_training"
      org_employment_status: "elected" | "permanent" | "casual" | "job_order"
      public_page: "what_is_peso" | "job_fairs_applicant" | "job_fairs_employer"
      site_content_media_type: "image" | "video"
      site_content_placement: "hero_carousel"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  applicants: {
    Enums: {
      spes_civil_status_type: ["Single", "Married", "Widow/er", "Separated"],
      spes_parents_status_type: [
        "Living together",
        "Solo Parent",
        "Separated",
        "Person With Disability",
        "Senior Citizen",
        "Sugar Plantation Worker",
        "Indigenous People",
        "Displaced Worker (1) Local",
        "Displaced Worker (2) OFW",
      ],
      spes_sex_type: ["Male", "Female"],
      spes_student_category_type: [
        "Student",
        "ALS student",
        "out-of-school (OSY)",
      ],
    },
  },
  core: {
    Enums: {
      gender_type: [
        "woman",
        "man",
        "cisgender_woman",
        "cisgender_man",
        "transgender_woman",
        "transgender_man",
        "non_binary",
        "genderqueer",
        "genderfluid",
        "agender",
        "two_spirit",
        "intersex",
        "different_identity",
        "prefer_not_to_say",
      ],
      status_type: ["pending", "approved", "rejected", "active", "inactive"],
      user_role: [
        "admin",
        "applicant",
        "company_owner",
        "company_member",
        "provincial_peso",
        "municipal_peso",
        "dole",
      ],
    },
  },
  employers: {
    Enums: {},
  },
  esmdd: {
    Enums: {
      disability_type_enum: [
        "Visual",
        "Physical",
        "Hearing",
        "Mental",
        "Speech",
        "Others",
      ],
      employer_category_enum: ["Public", "Private"],
      job_type: [
        "full_time",
        "part_time",
        "contract",
        "internship",
        "temporary",
      ],
      job_vacancy_status: ["open", "closed", "filled", "cancelled"],
      location_type: ["onsite", "remote", "hybrid"],
      nature_of_work_enum: [
        "Permanent",
        "Contract of Service",
        "Project-based",
        "Internship / OJT",
        "Part-time",
        "Work from home / online job",
      ],
      private_employer_type_enum: [
        "Direct Hire",
        "Local Recruitment Agency",
        "Overseas Recruitment Agency",
        "D.O. 174",
      ],
      public_employer_type_enum: [
        "National Government Agency",
        "Local Government Unit",
        "Government-owned and Controlled Corporation",
        "State/Local University or College",
      ],
      total_workforce_enum: [
        "Micro (1-9)",
        "Small (10-99)",
        "Medium (100-199)",
        "Large (200 and up)",
      ],
    },
  },
  jobs: {
    Enums: {
      application_stage_type: [
        "applied",
        "screening",
        "interview",
        "offered",
        "hired",
        "rejected",
      ],
      referral_outcome_type: ["pending_feedback", "accepted", "rejected"],
    },
  },
  public: {
    Enums: {
      application_stage_type: [
        "applied",
        "screened",
        "interviewing",
        "offered",
        "hired",
        "rejected",
      ],
      company_role_type: ["owner", "admin", "hr", "employee"],
      gender_type: ["male", "female", "non-binary", "prefer_not_to_say"],
      job_status_type: ["draft", "active", "paused", "closed"],
      lpii_type: ["LOWLAND", "UPLAND", "WETLAND"],
      notification_type: [
        "application_status",
        "interview_alert",
        "referral_update",
        "compliance_alert",
        "system_announcement",
      ],
      referral_outcome_type: [
        "pending_feedback",
        "hired",
        "rejected",
        "no_show",
      ],
      status_type: ["pending", "approved", "rejected", "active", "closed"],
      user_role: ["applicant", "employer", "peso_staff", "admin"],
    },
  },
  system: {
    Enums: {
      agsur_municipality: [
        "bayugan",
        "bunawan",
        "esperanza",
        "la_paz",
        "loreto",
        "prosperidad",
        "rosario",
        "san_francisco",
        "san_luis",
        "santa_josefa",
        "sibagat",
        "talacogon",
        "trento",
        "veruela",
      ],
      announcement_audience: ["public", "applicant", "employer", "peso"],
      announcement_status: ["draft", "published", "archived"],
      announcement_type: [
        "general",
        "gip",
        "spes",
        "tupad",
        "fnplp",
        "job_fair",
        "vacancy",
        "skills_training",
      ],
      landing_program: [
        "tupad",
        "gip",
        "fly_now_pay_later",
        "spes",
        "skills_training",
      ],
      org_employment_status: ["elected", "permanent", "casual", "job_order"],
      public_page: [
        "what_is_peso",
        "job_fairs_applicant",
        "job_fairs_employer",
      ],
      site_content_media_type: ["image", "video"],
      site_content_placement: ["hero_carousel"],
    },
  },
} as const
