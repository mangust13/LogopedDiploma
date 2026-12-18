import { useState } from "react";
import { useNavigation } from "@react-navigation/native";
import { Alert, Text, ScrollView } from "react-native";
import { Screen } from "../../../shared/ui/Screen";
import { useAuthStore } from "../../../store/authStore";
import { useChildStore } from "../../../store/childStore";
import ScreenHeader from "../../../shared/ui/ScreenHeader";
import {
  ProfileAccountSection,
  ProfileHeaderCard,
  ProfileItem,
  ProfileSection,
} from "../../../shared/ui/ProfileSection";
import { ProfilePersonalDataSection } from "../../../shared/ui/ProfilePersonalDataSection";
import { useProfileAccountActions } from "../../../hooks/useProfileAccountActions";
import { progressApi } from "../../../api/progressApi";

export function ParentProfileScreen() {
  const navigation = useNavigation<any>();
  const email = useAuthStore((s) => s.email);
  const selectedChild = useChildStore((s) => s.selectedChild);
  const selectedChildId = useChildStore((s) => s.selectedChildId);
  const { handleLogout, handleDeleteAccount } = useProfileAccountActions();
  const [resettingProgress, setResettingProgress] = useState(false);

  const handleResetProgress = () => {
    if (!selectedChildId || !selectedChild) {
      Alert.alert(
        "Дитину не обрано",
        "Спочатку оберіть активну дитину, прогрес якої потрібно скинути.",
      );
      return;
    }

    Alert.alert(
      "Скинути прогрес ігор?",
      `Буде видалено проходження всіх ігор Automation для дитини «${selectedChild.name}».`,
      [
        { text: "Скасувати", style: "cancel" },
        {
          text: "Продовжити",
          onPress: () => {
            Alert.alert(
              "Підтвердьте скидання",
              "Цю дію неможливо скасувати. Профіль дитини та історія занять залишаться без змін.",
              [
                { text: "Скасувати", style: "cancel" },
                {
                  text: "Скинути",
                  style: "destructive",
                  onPress: async () => {
                    if (resettingProgress) return;

                    try {
                      setResettingProgress(true);
                      await progressApi.resetChildProgress(selectedChildId);
                      Alert.alert(
                        "Прогрес скинуто",
                        `Проходження ігор для дитини «${selectedChild.name}» очищено.`,
                      );
                    } catch {
                      Alert.alert(
                        "Помилка",
                        "Не вдалося скинути прогрес. Спробуйте пізніше.",
                      );
                    } finally {
                      setResettingProgress(false);
                    }
                  },
                },
              ],
            );
          },
        },
      ],
    );
  };

  return (
    <Screen>
      <ScreenHeader subtitle="Налаштування" title="Профіль ⚙️" center />

      <ScrollView
        contentContainerStyle={{
          paddingHorizontal: 24,
          paddingBottom: 100,
          gap: 20,
        }}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <ProfileHeaderCard
          email={email}
          fallbackName="Користувач"
          fallbackInitial="U"
          badgeText="Батьківський акаунт"
          avatarClassName="bg-primary/10 border-primary/20"
          avatarTextClassName="text-primary"
          badgeClassName="bg-green-100 border-green-200"
          badgeTextClassName="text-green-700"
        />

        <ProfilePersonalDataSection />

        <ProfileSection title="Інформація">
          <ProfileItem
            icon="people"
            label="Активна дитина"
            value={selectedChild?.name ?? "Не обрано"}
          />

          <ProfileItem icon="mail" label="Email" value={email ?? ""} />

          {/* <ProfileItem
            icon="alarm"
            label="Нагадування"
            value="19:00"
            showDivider={false}
          /> */}
        </ProfileSection>

        <ProfileSection title="Керування">
          <ProfileItem
            icon="people-circle"
            label="Керувати дітьми"
            isLink
            onPress={() => navigation.navigate("Children")}
          />

          <ProfileItem
            icon="game-controller"
            label="Каталог ігор"
            isLink
            onPress={() => navigation.navigate("Games")}
          />

          <ProfileItem
            icon="stats-chart"
            label="Загальний прогрес"
            isLink
            showDivider={false}
            onPress={() => navigation.navigate("Progress")}
          />
        </ProfileSection>

        <ProfileAccountSection
          onResetProgress={handleResetProgress}
          resetProgressSubtitle={
            resettingProgress
              ? "Скидання…"
              : selectedChild
                ? `Активна дитина: ${selectedChild.name}`
                : "Спочатку оберіть дитину"
          }
          onLogout={handleLogout}
          onDeleteAccount={handleDeleteAccount}
        />

        <Text className="text-center text-xs text-gray-400 mt-2">
          Logoped App v1.0.0
        </Text>
      </ScrollView>
    </Screen>
  );
}
