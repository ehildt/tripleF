export interface TabProps {
  /** Whether this tab is the active section. */
  isActive: boolean;
  /** Accessible/text label for the tab (already translated by the caller). */
  label: string;
  /** Disable selection and suppress pointer/hover interaction. */
  disabled?: boolean;
}
