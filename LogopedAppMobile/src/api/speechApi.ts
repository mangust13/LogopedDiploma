import { http } from "./http";

export type AnalyzeResponse = {
  recognized_text: string;
  expected_text: string;
  accuracy_score: number;
  pronunciation_score: number;
  completeness_score: number;
  fluency_score: number;
  is_correct: boolean;
  target_sound: string;
  words: {
    word: string;
    accuracy_score: number;
    error_type: string;
    phonemes: {
      phoneme: string;
      accuracy_score: number;
    }[];
  }[];
};

export type SoundWordDto = {
  sound: string;
  word: string;
  position: string;
};

export const speechApi = {
  getSoundWords: async (): Promise<SoundWordDto[]> => {
    const res = await http.get<SoundWordDto[]>("/speech/sound-words");
    return res.data;
  },

  analyze: async (
    audioUri: string,
    expectedWord: string,
    targetSound: string,
  ): Promise<AnalyzeResponse> => {
    const formData = new FormData();

    const extension = audioUri.split("?")[0].split(".").pop()?.toLowerCase();
    const filename = extension === "webm" ? "recording.webm" : extension === "wav" ? "recording.wav" : "recording.m4a";
    const mimeType = extension === "webm" ? "audio/webm" : extension === "wav" ? "audio/wav" : "audio/mp4";
    formData.append("audio", {
      uri: audioUri,
      name: filename,
      type: mimeType,
    } as unknown as Blob);

    formData.append("expected_word", expectedWord);
    formData.append("target_sound", targetSound);

    const res = await http.post<AnalyzeResponse>("/speech/analyze", formData, {
      headers: { "Content-Type": "multipart/form-data" },
      timeout: 30000,
    });

    return res.data;
  },
};
