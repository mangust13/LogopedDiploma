import { useCallback, useState } from "react";
import type { ComponentProps } from "react";
import {
  ActivityIndicator,
  Alert,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { useFocusEffect } from "@react-navigation/native";
import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import type { GamesStackParamList } from "../../../navigation/games/GamesStack";
import { progressApi } from "../../../api/progressApi";
import { soundCardsApi } from "../../../api/soundCardsApi";
import type {
  GameStatusDto,
  PositionStatusDto,
  SoundRoadmapDto,
} from "../../../api/progressApi";
import { BackHeader } from "../../../shared/ui/BackHeader";
import { Card } from "../../../shared/ui/Card";
import { Screen } from "../../../shared/ui/Screen";

type Props = NativeStackScreenProps<GamesStackParamList, "SoundRoadmap">;
type GameRoute = "SwipeGame" | "MatchingGame" | "ClassificationGame";
type GameIconName = ComponentProps<typeof MaterialCommunityIcons>["name"];
type GameMeta = {
  icon: GameIconName;
  color: string;
  route: GameRoute;
  displayName: string;
};

const GAME_ORDER = [
  "SwipeGame",
  "MatchingGame",
  "ClassificationGame",
];

const GAME_META: Record<string, GameMeta> = {
  SwipeGame: {
    icon: "image-multiple",
    color: "#4CAF50",
    route: "SwipeGame",
    displayName: "Гортай картинки",
  },
  MatchingGame: {
    icon: "cards-playing-outline",
    color: "#FF9800",
    route: "MatchingGame",
    displayName: "Знайди однакові",
  },
  ClassificationGame: {
    icon: "view-grid-outline",
    color: "#9C27B0",
    route: "ClassificationGame",
    displayName: "Розклади по групах",
  },

};

const POSITION_NAMES = [
  "Початок слова",
  "Середина слова",
  "Кінець слова",
  "Збіг приголосних",
];

export function SoundRoadmapScreen({ navigation, route }: Props) {
  const { sound, childId, practiceMode = false } = route.params;
  const forceUnlocked = practiceMode;
  const canSkipLevels = __DEV__ && !practiceMode && childId !== undefined;
  const [availablePositions, setAvailablePositions] = useState<Set<number>>(new Set());
  const [roadmap, setRoadmap] = useState<SoundRoadmapDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [skippingGameKey, setSkippingGameKey] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setLoading(true);

      const cards = await soundCardsApi.getBySound(sound);
      setAvailablePositions(new Set(cards.map((card) => card.position.code)));
      if (practiceMode) {
        setRoadmap(createPracticeRoadmap(sound));
        return;
      }

      if (childId === undefined) {
        throw new Error("childId is required outside practice mode");
      }

      setRoadmap(await progressApi.getRoadmap(childId, sound));
    } catch {
      setRoadmap(null);
      setAvailablePositions(new Set());
      Alert.alert("Помилка", "Не вдалося завантажити прогрес");
    } finally {
      setLoading(false);
    }
  }, [childId, practiceMode, sound]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const handleGamePress = (
    position: PositionStatusDto,
    gameType: string,
    isGameUnlocked: boolean,
  ) => {
    if (!isGameUnlocked || !availablePositions.has(position.positionCode)) return;

    const meta = GAME_META[gameType];
    if (!meta) return;

    navigation.navigate(meta.route, {
      sound,
      positionCode: position.positionCode,
      childId,
      practiceMode,
    });
  };

  const handleSkipGame = useCallback(
    async (position: PositionStatusDto, gameType: string) => {
      if (!canSkipLevels || childId === undefined || skippingGameKey || !availablePositions.has(position.positionCode)) return;

      const gameKey = `${position.positionCode}-${gameType}`;
      setSkippingGameKey(gameKey);

      try {
        await progressApi.completeGame({
          childId,
          sound,
          positionCode: position.positionCode,
          gameType,
        });
        await load();
      } catch {
        Alert.alert("Помилка", "Не вдалося пропустити рівень");
      } finally {
        setSkippingGameKey(null);
      }
    },
    [availablePositions, canSkipLevels, childId, load, skippingGameKey, sound],
  );

  if (loading) {
    return (
      <Screen>
        <BackHeader
          subtitle={`Звук ${sound}`}
          title="Дорожня карта"
          onBackPress={() => navigation.goBack()}
        />
        <View className="flex-1 justify-center items-center">
          <ActivityIndicator size="large" color="#6C63FF" />
        </View>
      </Screen>
    );
  }

  return (
    <Screen>
      <BackHeader
        subtitle={`Звук ${sound}`}
        title="Дорожня карта"
        onBackPress={() => navigation.goBack()}
      />

      <ScrollView
        contentContainerStyle={{
          paddingHorizontal: 24,
          paddingBottom: 40,
          paddingTop: 16,
        }}
        showsVerticalScrollIndicator={false}
      >
        {practiceMode ? (
          <Card className="p-4 mb-6 bg-blue-50 border border-blue-100">
            <View className="flex-row items-center gap-3">
              <Ionicons name="school-outline" size={26} color="#2563EB" />
              <Text className="flex-1 text-blue-800 text-sm leading-5">
                Режим логопеда: усі ігри з навчальними картками відкриті, а результати не записуються в прогрес дитини.
              </Text>
            </View>
          </Card>
        ) : (
          <Card className="p-4 mb-6 flex-row items-center gap-4">
            <View className="flex-1">
              <Text className="font-bold text-text-main text-base mb-2">
                Загальний прогрес
              </Text>
              <View className="h-3 bg-gray-100 rounded-full overflow-hidden">
                <View
                  className="h-full rounded-full bg-primary"
                  style={{ width: `${roadmap?.progressPercent ?? 0}%` }}
                />
              </View>
            </View>
            <Text className="text-2xl font-bold text-primary">
              {roadmap?.progressPercent ?? 0}%
            </Text>
          </Card>
        )}

        {availablePositions.size > 0 && !practiceMode && roadmap?.positions
          .filter((position) => availablePositions.has(position.positionCode))
          .every((position) => position.games.every((game) => game.isCompleted)) && (
          <Text className="text-green-700 font-semibold mb-4">
            Усі доступні вправи пройдено.
          </Text>
        )}

        <View className="gap-4">
          {roadmap?.positions.map((position, positionIndex) => (
            <PositionBlock
              key={position.positionCode}
              position={position}
              positionIndex={positionIndex}
              isLast={positionIndex === roadmap.positions.length - 1}
              hasCards={availablePositions.has(position.positionCode)}
              forceUnlocked={forceUnlocked}
              canSkipLevels={canSkipLevels}
              skippingGameKey={skippingGameKey}
              onGamePress={(gameType, isGameUnlocked) =>
                handleGamePress(position, gameType, isGameUnlocked)
              }
              onSkipGame={(gameType) => handleSkipGame(position, gameType)}
            />
          ))}
        </View>
      </ScrollView>
    </Screen>
  );
}

type PositionBlockProps = {
  position: PositionStatusDto;
  positionIndex: number;
  isLast: boolean;
  hasCards: boolean;
  forceUnlocked: boolean;
  canSkipLevels: boolean;
  skippingGameKey: string | null;
  onGamePress: (gameType: string, isGameUnlocked: boolean) => void;
  onSkipGame: (gameType: string) => void;
};

function PositionBlock({
  position,
  positionIndex,
  isLast,
  hasCards,
  forceUnlocked,
  canSkipLevels,
  skippingGameKey,
  onGamePress,
  onSkipGame,
}: PositionBlockProps) {
  const allCompleted = position.games.every((game) => game.isCompleted);
  const positionUnlocked = hasCards && (forceUnlocked || position.isUnlocked);

  const isGameUnlocked = (game: GameStatusDto) => {
    if (!positionUnlocked) return false;
    if (forceUnlocked) return true;

    const gameIndex = GAME_ORDER.indexOf(game.gameType);
    if (gameIndex === 0) return true;

    const previousGame = position.games.find(
      (candidate) => candidate.gameType === GAME_ORDER[gameIndex - 1],
    );
    return previousGame?.isCompleted ?? false;
  };

  return (
    <View className="gap-2">
      <View className="flex-row items-center gap-2 mb-1">
        <View
          className={`w-8 h-8 rounded-full items-center justify-center ${
            allCompleted
              ? "bg-green-500"
              : positionUnlocked
                ? "bg-primary"
                : "bg-gray-200"
          }`}
        >
          {allCompleted ? (
            <Ionicons name="checkmark" size={18} color="#FFFFFF" />
          ) : (
            <Text className="text-white font-bold text-sm">
              {positionIndex + 1}
            </Text>
          )}
        </View>

        <Text
          className={`font-bold text-base ${
            positionUnlocked ? "text-text-main" : "text-gray-400"
          }`}
        >
          {position.displayName}
        </Text>

        {!positionUnlocked && (
          <Ionicons name="lock-closed" size={16} color="#CBD5E1" />
        )}

        {!hasCards && (
          <Text className="ml-auto text-gray-400 text-xs font-medium">Немає карток</Text>
        )}

        {hasCards && allCompleted && (
          <View className="ml-auto bg-green-100 px-2 py-0.5 rounded-full">
            <Text className="text-green-700 text-xs font-bold">Пройдено</Text>
          </View>
        )}
      </View>

      <View className="flex-row flex-wrap gap-3">
        {position.games.map((game) => {
          const meta = GAME_META[game.gameType];
          if (!meta) return null;

          const unlocked = isGameUnlocked(game);
          const gameKey = `${position.positionCode}-${game.gameType}`;

          return (
            <GameTile
              key={game.gameType}
              game={game}
              meta={meta}
              isUnlocked={unlocked}
              canSkip={
                canSkipLevels && unlocked && !game.isCompleted
              }
              isSkipping={skippingGameKey === gameKey}
              onPress={() => onGamePress(game.gameType, unlocked)}
              onSkip={() => onSkipGame(game.gameType)}
            />
          );
        })}
      </View>

      {!isLast && (
        <View className="items-center my-1">
          <View
            className={`w-0.5 h-6 ${
              allCompleted ? "bg-green-400" : "bg-gray-200"
            }`}
          />
        </View>
      )}
    </View>
  );
}

type GameTileProps = {
  game: GameStatusDto;
  meta: GameMeta;
  isUnlocked: boolean;
  canSkip: boolean;
  isSkipping: boolean;
  onPress: () => void;
  onSkip: () => void;
};

function GameTile({
  game,
  meta,
  isUnlocked,
  canSkip,
  isSkipping,
  onPress,
  onSkip,
}: GameTileProps) {
  const isLocked = !isUnlocked;

  return (
    <View style={{ width: "48%" }} className="gap-2">
      <TouchableOpacity
        onPress={onPress}
        disabled={isLocked || isSkipping}
        activeOpacity={0.8}
      >
        <View
          className={`rounded-2xl p-3 items-center gap-2 border ${
            game.isCompleted
              ? "bg-green-50 border-green-200"
              : isLocked
                ? "bg-gray-50 border-gray-100"
                : "bg-white border-gray-100"
          }`}
          style={
            !isLocked && !game.isCompleted
              ? {
                  shadowColor: meta.color,
                  shadowOffset: { width: 0, height: 2 },
                  shadowOpacity: 0.2,
                  shadowRadius: 4,
                  elevation: 3,
                }
              : undefined
          }
        >
          <View
            className="w-12 h-12 rounded-full items-center justify-center"
            style={{
              backgroundColor: isLocked
                ? "#F1F5F9"
                : game.isCompleted
                  ? "#DCFCE7"
                  : `${meta.color}22`,
            }}
          >
            {isLocked ? (
              <Ionicons name="lock-closed" size={22} color="#CBD5E1" />
            ) : (
              <MaterialCommunityIcons
                name={meta.icon}
                size={game.isCompleted ? 22 : 26}
                color={game.isCompleted ? "#22C55E" : meta.color}
              />
            )}
          </View>

          <Text
            className={`text-xs font-semibold text-center leading-4 ${
              isLocked
                ? "text-gray-300"
                : game.isCompleted
                  ? "text-green-700"
                  : "text-text-main"
            }`}
            numberOfLines={2}
          >
            {game.displayName}
          </Text>

          {game.isCompleted && (
            <Text className="text-[10px] text-green-500 font-medium">
              Пройти ще раз
            </Text>
          )}
        </View>
      </TouchableOpacity>

      {canSkip && (
        <TouchableOpacity
          onPress={onSkip}
          disabled={isSkipping}
          activeOpacity={0.8}
          className="bg-amber-100 border border-amber-200 rounded-xl py-2 flex-row items-center justify-center gap-1"
        >
          {isSkipping ? (
            <ActivityIndicator size="small" color="#B45309" />
          ) : (
            <Ionicons name="play-skip-forward" size={15} color="#B45309" />
          )}
          <Text className="text-amber-700 text-xs font-bold">
            {isSkipping ? "Пропускаємо…" : "Пропустити"}
          </Text>
        </TouchableOpacity>
      )}
    </View>
  );
}

function createPracticeRoadmap(sound: string): SoundRoadmapDto {
  return {
    sound,
    completedSteps: 0,
    totalSteps: POSITION_NAMES.length * GAME_ORDER.length,
    progressPercent: 0,
    positions: POSITION_NAMES.map((displayName, index) => ({
      positionCode: index + 1,
      displayName,
      isUnlocked: true,
      games: GAME_ORDER.map((gameType) => ({
        gameType,
        displayName: GAME_META[gameType].displayName,
        isCompleted: false,
      })),
    })),
  };
}
