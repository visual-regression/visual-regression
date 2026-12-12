// Shadows the Docus composable of the same name. The assistant is switched
// off on this site, and the original still creates two local-storage keys
// (`assistant-open`, `assistant-messages`) on every visit.
export const useAssistant = () => ({
  isEnabled: computed(() => false),
  isOpen: ref(false),
  isStudioExpanded: ref(false),
  messages: ref([]),
  faqQuestions: computed(() => []),
  open: () => {},
  close: () => {},
  toggle: () => {},
});
