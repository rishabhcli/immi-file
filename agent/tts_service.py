"""MiniMax Text-to-Speech service for voice status narration."""

import httpx

from config import MINIMAX_API_KEY

MINIMAX_TTS_URL = "https://api.minimax.io/v1/t2a_v2"


class TTSService:
    def __init__(self):
        self.api_key = MINIMAX_API_KEY

    async def synthesize(self, text: str, language: str = "English") -> bytes | None:
        """Convert text to speech using MiniMax TTS. Returns raw mp3 bytes."""
        if not self.api_key:
            print("MiniMax TTS: API key not configured")
            return None

        payload = {
            "model": "speech-2.6-hd",
            "text": text,
            "stream": False,
            "language_boost": language,
            "output_format": "hex",
            "voice_setting": {
                "voice_id": "English_expressive_narrator",
                "speed": 1.05,
                "vol": 1,
                "pitch": 0,
            },
            "audio_setting": {
                "sample_rate": 32000,
                "bitrate": 128000,
                "format": "mp3",
                "channel": 1,
            },
        }

        try:
            async with httpx.AsyncClient(timeout=30) as client:
                resp = await client.post(
                    MINIMAX_TTS_URL,
                    json=payload,
                    headers={
                        "Authorization": f"Bearer {self.api_key}",
                        "Content-Type": "application/json",
                    },
                )
                resp.raise_for_status()
                data = resp.json()

                # Check for API-level errors
                base_resp = data.get("base_resp", {})
                if base_resp.get("status_code", 0) != 0:
                    print(f"MiniMax TTS error: {base_resp.get('status_msg')}")
                    return None

                audio_hex = data.get("data", {}).get("audio")
                if not audio_hex:
                    print("MiniMax TTS: No audio in response")
                    return None

                return bytes.fromhex(audio_hex)

        except Exception as e:
            print(f"MiniMax TTS error: {e}")
            return None
