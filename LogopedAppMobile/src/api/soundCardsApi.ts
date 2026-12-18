import { http } from "./http";
import { ENV } from "../config/env";
import { buildMediaUrl } from "../shared/utils/buildMediaUrl";

export type SoundCardDto = {
  id: number;
  sound: string;
  word: string;
  imageFile: string;
  isAlive: boolean;
  position: {
    code: number;
    displayName: string;
  };
  imageUrl: string;
};

export const soundCardsApi = {
  getBySound: async (sound: string, signal?: AbortSignal): Promise<SoundCardDto[]> => {
    const res = await http.get<SoundCardDto[]>("/exercises/sound-cards", {
      params: { sound },
      signal,
    });

    return res.data.map((c) => ({
      ...c,
      imageUrl: buildMediaUrl(`${ENV.API_BASE_URL}/exercises`, c.imageUrl),
    }));
  },

  getBySounds: async (sounds: readonly string[]): Promise<SoundCardDto[]> => {
    const uniqueSounds = [...new Set(sounds.map((sound) => sound.toLowerCase()))];
    const groups = await Promise.all(
      uniqueSounds.map((sound) => soundCardsApi.getBySound(sound)),
    );
    return groups.flat();
  },
};
