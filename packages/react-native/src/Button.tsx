import { Pressable, Text } from "react-native";
import { layout, paper } from "./theme.js";

export function Button({ label, accessibilityLabel, onPress, selected, primary, disabled = false }: {
  label: string;
  accessibilityLabel?: string;
  onPress: () => void;
  selected?: boolean;
  primary?: boolean;
  disabled?: boolean;
}) {
  return <Pressable accessibilityLabel={accessibilityLabel} accessibilityRole="button" accessibilityState={{ selected, disabled }} disabled={disabled}
    onPress={onPress} style={({ pressed }) => [layout.button, (selected || primary) && layout.selected, pressed && layout.pressed, disabled && layout.disabled]}>
    <Text style={[layout.buttonLabel, (selected || primary) && { color: paper }]}>{label}</Text>
  </Pressable>;
}
