import { Alert } from "react-native";

export function showGameExitConfirmation(onExit: () => void, onCancel?: () => void) {
  Alert.alert(
    "Завершити гру?",
    "Поточний результат не буде збережено.",
    [
      { text: "Продовжити", style: "cancel", onPress: onCancel },
      { text: "Вийти", style: "destructive", onPress: onExit },
    ],
  );
}
