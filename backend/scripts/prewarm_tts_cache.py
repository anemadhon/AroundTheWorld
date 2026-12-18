#!/usr/bin/env python3
"""
Fast concurrent pre-warmer for AroundTheWorld Neural Kindergarten Teacher TTS disk cache.
Uses the exact same SHA-256 key formula as backend/src/api/tts.rs so Rust serves
every country name, quiz prompt, subregion title, and praise in <2ms offline.
"""
import asyncio
import hashlib
import json
import os
import sys
from pathlib import Path

import edge_tts

ROOT = Path(__file__).resolve().parents[2]
SEED_PATH = ROOT / "backend" / "seed" / "world_flags_195.json"
PRONUNCIATION_ID_PATH = ROOT / "backend" / "seed" / "tts_pronunciation_id.json"
STATE_PATHS = [
    ROOT / "data" / "runtime_state.json",
    ROOT / "backend" / "data" / "runtime_state.json",
]
CACHE_DIR = Path(os.environ.get("AUDIO_CACHE_DIR", str(ROOT / "data" / "audio_cache")))


def load_id_pronunciation_rules() -> tuple[dict[str, str], dict[str, str]]:
    if not PRONUNCIATION_ID_PATH.exists():
        return {}, {}
    data = json.loads(PRONUNCIATION_ID_PATH.read_text(encoding="utf-8"))
    exact = {k.strip().lower(): v for k, v in data.get("exact", {}).items()}
    words = {k.strip().lower(): v for k, v in data.get("words", {}).items()}
    return exact, words


ID_EXACT_OVERRIDES, ID_WORD_OVERRIDES = load_id_pronunciation_rules()


def normalize_tts_text(raw: str, lang: str) -> str:
    trimmed = raw.strip()
    if lang.lower() == "en":
        return trimmed.replace(" & ", " and ")

    exact = ID_EXACT_OVERRIDES.get(trimmed.lower())
    if exact is not None:
        return exact

    with_dan = trimmed.replace(" & ", " dan ")
    out: list[str] = []
    token: list[str] = []

    def flush() -> None:
        if not token:
            return
        word = "".join(token)
        out.append(ID_WORD_OVERRIDES.get(word.lower(), word))
        token.clear()

    for ch in with_dan:
        if ch.isalnum():
            token.append(ch)
        else:
            flush()
            out.append(ch)
    flush()
    return "".join(out)


def resolve_teacher_voice(lang: str, gender: str, speed: str) -> tuple[str, str, str]:
    is_en = lang.lower() == "en"
    is_boy = gender.lower() == "boy"
    rate = "-7%" if speed.lower() == "slow" else "-2%"
    if not is_en and not is_boy:
        return ("id-ID-GadisNeural", rate, "+5Hz")
    if not is_en and is_boy:
        return ("id-ID-ArdiNeural", rate, "+7Hz")
    if is_en and not is_boy:
        return ("en-US-JennyNeural", rate, "+4Hz")
    return ("en-US-AndrewNeural", rate, "+5Hz")


def cache_key(voice: str, rate: str, pitch: str, text: str) -> str:
    raw = f"{voice}|{rate}|{pitch}|{text}".encode("utf-8")
    return hashlib.sha256(raw).hexdigest()


def collect_jobs(profiles: list[tuple[str, str]], child_names: list[str]) -> list[tuple[str, str, str, str, Path]]:
    ds = json.loads(SEED_PATH.read_text(encoding="utf-8"))
    id_core: set[str] = set()
    en_core: set[str] = set()
    id_stories: set[str] = set()
    en_stories: set[str] = set()

    # 1. All 195 country names, quiz prompts & full flag stories
    for f in ds["flags"]:
        nid = f["name_id"].strip()
        nen = f["name_en"].strip()
        cid = f["capital_id"].strip()
        cen = f["capital_en"].strip()
        mid = f["mnemonic_id"].strip()
        men = f["mnemonic_en"].strip()
        id_core.add(nid)
        en_core.add(nen)
        id_core.add(f"Yang mana bendera {nid}?")
        en_core.add(f"Which flag is {nen}?")
        id_stories.add(f"Ini adalah bendera {nid}. Ibu kotanya adalah {cid}. {mid}")
        en_stories.add(f"This is the flag of {nen}. Its capital is {cen}. {men}")

    # 2. All 22 subregion titles
    for lv in ds["levels"]:
        id_core.add(lv["title_id"].strip())
        en_core.add(lv["title_en"].strip())

    # 3. Universal game praises, match cheers & greetings
    for p in [
        "Yeay, benar! Hebat sekali!",
        "Pintar banget!",
        "Hore, betul! Keren!",
        "Yeay, cocok!",
        "Hebat, pasangannya sama!",
        "Pintar, cocok sekali!",
        "Hore! Hebat sekali!",
        "Ayo keliling dunia!",
    ]:
        id_core.add(p)

    for p in [
        "Yay, correct! Awesome job!",
        "You're so smart!",
        "Hooray! Great job!",
        "Yay, it's a match!",
        "Awesome match!",
        "Great job, they match!",
        "Hooray! Awesome job!",
        "Let's explore the world!",
    ]:
        en_core.add(p)

    for name in child_names:
        clean = name.strip()
        if not clean:
            continue
        id_core.add(f"Ayo keliling dunia, {clean}!")
        en_core.add(f"Let's explore the world, {clean}!")
        id_core.add(f"Hore! Hebat sekali, {clean}!")
        en_core.add(f"Hooray! Awesome job, {clean}!")

    jobs: list[tuple[str, str, str, str, Path]] = []
    seen_keys: set[str] = set()

    # Prioritize short interactive prompts/names first, then full flag stories
    for phase_pools in [[("id", id_core), ("en", en_core)], [("id", id_stories), ("en", en_stories)]]:
        for gender, speed in profiles:
            for lang, pool in phase_pools:
                voice, rate, pitch = resolve_teacher_voice(lang, gender, speed)
                for text in sorted(pool):
                    spoken = normalize_tts_text(text, lang)
                    key = cache_key(voice, rate, pitch, spoken)
                    if key in seen_keys:
                        continue
                    seen_keys.add(key)
                    out_path = CACHE_DIR / f"{key}.mp3"
                    if out_path.exists() and out_path.stat().st_size > 256:
                        continue
                    jobs.append((voice, rate, pitch, spoken, out_path))
    return jobs


async def synth_one(sem: asyncio.Semaphore, job: tuple[str, str, str, str, Path], stats: dict) -> None:
    voice, rate, pitch, text, out_path = job
    tmp_path = out_path.with_suffix(".prewarm.tmp.mp3")
    async with sem:
        for attempt in range(3):
            try:
                comm = edge_tts.Communicate(text=text, voice=voice, rate=rate, pitch=pitch)
                await asyncio.wait_for(comm.save(str(tmp_path)), timeout=15.0)
                if tmp_path.exists() and tmp_path.stat().st_size > 256:
                    tmp_path.replace(out_path)
                    stats["done"] += 1
                    return
            except Exception:
                if tmp_path.exists():
                    tmp_path.unlink(missing_ok=True)
                await asyncio.sleep(0.5 * (attempt + 1))
        stats["failed"] += 1


async def main() -> None:
    CACHE_DIR.mkdir(parents=True, exist_ok=True)

    # Discover active child voice profiles from runtime_state.json + always warm boy/normal & girl/slow
    profiles_set: set[tuple[str, str]] = {("boy", "normal"), ("girl", "slow")}
    child_names: list[str] = []
    for state_path in STATE_PATHS:
        if not state_path.exists():
            continue
        try:
            st = json.loads(state_path.read_text(encoding="utf-8"))
            for c in st.get("children", {}).values():
                if c.get("profile_completed") and c.get("nickname"):
                    child_names.append(c["nickname"])
                    g = "boy" if c.get("gender") == "boy" else "girl"
                    sp = "slow" if int(c.get("age_years", 4)) <= 4 else "normal"
                    profiles_set.add((g, sp))
        except Exception:
            pass

    profiles = sorted(profiles_set)
    jobs = collect_jobs(profiles, child_names)
    print(f"Pre-warming {len(jobs)} missing audio clips for profiles={profiles} into {CACHE_DIR}", flush=True)
    if not jobs:
        print("All clips already cached!", flush=True)
        return

    sem = asyncio.Semaphore(10)
    stats = {"done": 0, "failed": 0}
    total = len(jobs)

    async def tracked(job):
        await synth_one(sem, job, stats)
        completed = stats["done"] + stats["failed"]
        if completed % 100 == 0 or completed == total:
            print(f"Progress: {completed}/{total} (ok={stats['done']}, failed={stats['failed']})", flush=True)

    await asyncio.gather(*(tracked(j) for j in jobs))
    print(f"Finished pre-warm: ok={stats['done']}, failed={stats['failed']}", flush=True)


if __name__ == "__main__":
    asyncio.run(main())
