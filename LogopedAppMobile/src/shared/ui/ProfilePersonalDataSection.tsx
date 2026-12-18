import { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { userApi } from "../../api/userApi";
import { useAuthStore } from "../../store/authStore";

export function ProfilePersonalDataSection() {
  const firstName = useAuthStore((s) => s.firstName);
  const lastName = useAuthStore((s) => s.lastName);
  const setProfile = useAuthStore((s) => s.setProfile);
  const [editing, setEditing] = useState(false);
  const [firstNameInput, setFirstNameInput] = useState("");
  const [lastNameInput, setLastNameInput] = useState("");
  const [saving, setSaving] = useState(false);

  const handleEdit = () => {
    setFirstNameInput(firstName ?? "");
    setLastNameInput(lastName ?? "");
    setEditing(true);
  };

  const handleSave = async () => {
    if (saving) return;

    try {
      setSaving(true);
      const updated = await userApi.updateProfile({
        firstName: firstNameInput.trim() || undefined,
        lastName: lastNameInput.trim() || undefined,
      });
      setProfile(updated.firstName ?? null, updated.lastName ?? null);
      setEditing(false);
    } catch {
      Alert.alert("Помилка", "Не вдалося зберегти");
    } finally {
      setSaving(false);
    }
  };

  return (
    <View className="bg-white rounded-2xl border border-gray-100 p-4">
      <View className="flex-row items-center justify-between mb-3">
        <Text className="text-base font-bold text-text-main">
          Особисті дані
        </Text>

        {!editing ? (
          <TouchableOpacity
            onPress={handleEdit}
            className="flex-row items-center gap-1"
            activeOpacity={0.7}
          >
            <Ionicons name="pencil" size={14} color="#4F46E5" />
            <Text className="text-indigo-600 text-sm font-semibold">
              Редагувати
            </Text>
          </TouchableOpacity>
        ) : (
          <TouchableOpacity
            onPress={() => setEditing(false)}
            disabled={saving}
            activeOpacity={0.7}
          >
            <Text className="text-gray-400 text-sm font-semibold">
              Скасувати
            </Text>
          </TouchableOpacity>
        )}
      </View>

      {editing ? (
        <View className="gap-3">
          <View>
            <Text className="text-xs font-bold text-gray-500 mb-1 uppercase tracking-wide">
              Ім’я
            </Text>
            <TextInput
              value={firstNameInput}
              onChangeText={setFirstNameInput}
              placeholder="Введіть ім’я"
              autoCapitalize="words"
              editable={!saving}
              className="bg-gray-50 border border-gray-200 rounded-xl px-4 py-3 text-base text-gray-800"
            />
          </View>

          <View>
            <Text className="text-xs font-bold text-gray-500 mb-1 uppercase tracking-wide">
              Прізвище
            </Text>
            <TextInput
              value={lastNameInput}
              onChangeText={setLastNameInput}
              placeholder="Введіть прізвище"
              autoCapitalize="words"
              editable={!saving}
              className="bg-gray-50 border border-gray-200 rounded-xl px-4 py-3 text-base text-gray-800"
            />
          </View>

          <TouchableOpacity
            onPress={handleSave}
            disabled={saving}
            className="bg-indigo-600 rounded-xl py-3 items-center mt-1"
            activeOpacity={0.85}
          >
            {saving ? (
              <ActivityIndicator size="small" color="#fff" />
            ) : (
              <Text className="text-white font-bold text-base">Зберегти</Text>
            )}
          </TouchableOpacity>
        </View>
      ) : (
        <View className="gap-2">
          <View className="flex-row items-center justify-between py-2 border-b border-gray-50 gap-3">
            <Text className="text-gray-500 text-sm">Ім’я</Text>
            <Text className="flex-1 text-right text-text-main font-semibold text-sm">
              {firstName || "—"}
            </Text>
          </View>
          <View className="flex-row items-center justify-between py-2 gap-3">
            <Text className="text-gray-500 text-sm">Прізвище</Text>
            <Text className="flex-1 text-right text-text-main font-semibold text-sm">
              {lastName || "—"}
            </Text>
          </View>
        </View>
      )}
    </View>
  );
}
