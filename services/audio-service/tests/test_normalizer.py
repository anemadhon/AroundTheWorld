from pathlib import Path

from app.normalizer import PronunciationNormalizer

CONFIG_PATH = Path(__file__).resolve().parents[1] / "config" / "tts_pronunciation_id.json"


def test_normalizer_overrides_indonesian_tricky_words_and_ampersands():
    norm = PronunciationNormalizer.from_json_file(CONFIG_PATH)

    assert norm.normalize("Malaysia", "id") == "Malaisya"
    assert norm.normalize("malaysia", "id") == "Malaisya"
    assert norm.normalize("Malaysia", "en") == "Malaysia"
    assert norm.normalize("Yang mana bendera Malaysia?", "id") == "Yang mana bendera Malaisya?"
    assert norm.normalize("Seychelles", "id") == "Seysels"
    assert norm.normalize("Djibouti", "id") == "Jibuti"
    assert norm.normalize("Saint Lucia", "id") == "Saint Lusia"
    assert norm.normalize("Saint Kitts & Nevis", "id") == "Saint Kitts dan Nevis"
    assert norm.normalize("Saint Kitts & Nevis", "en") == "Saint Kitts and Nevis"
