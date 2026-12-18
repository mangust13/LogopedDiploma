import { View, Text, ScrollView } from "react-native";
import { useNavigation, useRoute, type RouteProp } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { Screen } from "../../shared/ui/Screen";
import { Button } from "../../shared/ui/Button";
import { BackHeader } from "../../shared/ui/BackHeader";
import type { RootStackParamList } from "../../navigation/RootNavigator";

type RouteProps = RouteProp<RootStackParamList, "AnalysisResult">;

export function AnalysisResultScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { problemSounds, groupLabel } = useRoute<RouteProps>().params;

  return (
    <Screen className="px-0 pb-0">
      <BackHeader title="Результати аналізу" />
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ padding: 24, paddingBottom: 48, gap: 20 }}
      >
        <View>
          <Text className="text-3xl font-bold text-primary mb-1">
            Аналіз завершено 🎉
          </Text>
          <Text className="text-text-muted text-base">Група: {groupLabel}</Text>
        </View>

        {problemSounds.length === 0 ? (
          <View className="bg-green-50 border border-green-100 rounded-2xl p-5">
            <Text className="text-green-700 font-bold text-lg mb-1">
              Чудово! 🌟
            </Text>
            <Text className="text-green-600">
              Проблемних звуків не виявлено. Вимова відмінна!
            </Text>
          </View>
        ) : (
          <View className="bg-orange-50 border border-orange-100 rounded-2xl p-5">
            <Text className="text-orange-700 font-bold text-base mb-3">
              Звуки, що потребують уваги:
            </Text>
            <View className="flex-row flex-wrap gap-2">
              {problemSounds.map((sound) => (
                <View key={sound} className="bg-orange-100 px-4 py-2 rounded-full">
                  <Text className="text-orange-700 font-bold text-base">
                    {sound.toUpperCase()}
                  </Text>
                </View>
              ))}
            </View>
          </View>
        )}

        <View className="gap-3 mt-2">
          <Button
            title="Перевірити іншу групу"
            variant="outline"
            onPress={() => navigation.navigate("SoundAnalysis")}
          />
          <Button
            title="На головну"
            onPress={() => navigation.navigate("App", { screen: "Home" })}
          />
        </View>
      </ScrollView>
    </Screen>
  );
}
