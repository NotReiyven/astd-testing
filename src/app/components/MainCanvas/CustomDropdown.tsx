/* eslint-disable react-refresh/only-export-components */
import {
  SelectMenu,
  useClickOutside,
  type SelectMenuProps,
} from "../ui/SelectMenu";

export { useClickOutside };

export interface CustomDropdownProps extends SelectMenuProps {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  icon: React.ComponentType<any>;
}

export function CustomDropdown(props: CustomDropdownProps) {
  return <SelectMenu {...props} />;
}
