from __future__ import annotations

import json
from pathlib import Path


class PronunciationNormalizer:
    """Applies phonetic spelling & symbol normalization for Neural TTS without altering UI text."""

    def __init__(self, exact: dict[str, str] | None = None, words: dict[str, str] | None = None):
        self._exact: dict[str, str] = {
            k.strip().lower(): v for k, v in (exact or {}).items()
        }
        self._words: dict[str, str] = {
            k.strip().lower(): v for k, v in (words or {}).items()
        }

    @classmethod
    def from_json_file(cls, path: Path) -> PronunciationNormalizer:
        if not path.exists():
            return cls()
        data = json.loads(path.read_text(encoding="utf-8"))
        return cls(
            exact=data.get("exact", {}),
            words=data.get("words", {}),
        )

    def normalize(self, raw: str, lang: str = "id") -> str:
        trimmed = raw.strip()
        if lang.strip().lower() == "en":
            return trimmed.replace(" & ", " and ")

        exact = self._exact.get(trimmed.lower())
        if exact is not None:
            return exact

        with_dan = trimmed.replace(" & ", " dan ")
        out: list[str] = []
        token: list[str] = []

        def flush() -> None:
            if not token:
                return
            word = "".join(token)
            out.append(self._words.get(word.lower(), word))
            token.clear()

        for ch in with_dan:
            if ch.isalnum():
                token.append(ch)
            else:
                flush()
                out.append(ch)
        flush()
        return "".join(out)
