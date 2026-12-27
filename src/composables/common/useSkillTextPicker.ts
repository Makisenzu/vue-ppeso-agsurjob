import { computed, onMounted } from 'vue'
import { useJobPreferenceListStore } from '@/stores/common/jobPreferenceListStore'
import { toSkillOptions } from '@/helpers/common/jobPreferenceHelper'
import { joinSkillText, splitSkillText } from '@/helpers/common/skillHelper'

/**
 * An NSRP skill field ("Others, specify", skills acquired in a training or job) as picks from the skill list. The
 * value stays the same comma-separated text the field always stored, so the official form, PDF and imports don't
 * change; picking from the list just gets the wording that matches (migration 100 links it).
 */
export function useSkillTextPicker(
  props: { modelValue?: string | null },
  emit: (e: 'update:modelValue', value: string) => void,
) {
  const store = useJobPreferenceListStore()
  onMounted(() => store.loadSkills())

  const names = computed({
    get: () => splitSkillText(props.modelValue),
    set: (list: string[]) => emit('update:modelValue', joinSkillText(list)),
  })

  return {
    names,
    skillOptions: computed(() => toSkillOptions(store.skills.rows)),
    isLoadingSkills: computed(() => store.skills.isLoading),
  }
}
