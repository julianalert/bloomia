#!/usr/bin/env python3
"""Make the wind-down audio pack with ElevenLabs.

Each track is a list of short spoken passages with a silence after each one
(audio/scripts/<track>.json). Every passage is one ElevenLabs take, cached in
audio/takes by a hash of text + voice + model + settings, so a re-run never
pays twice. Takes are levelled to the same loudness, joined with the silences,
faded in and out, and written as a 128 kbps mono MP3.

  python3 audio/make_audio.py --dry-run                 # word counts only, no network
  python3 audio/make_audio.py wind-down --only 1        # one take, to check settings
  python3 audio/make_audio.py                           # both tracks

The key is read from ELEVENLABS_API_KEY, or from .env.local at the repo root.
Only the passage text, the neighbouring passage text and the voice settings
are sent.
"""
import argparse, hashlib, http.client, json, math, os, re, shutil, subprocess, sys, tempfile, wave
from pathlib import Path

HERE = Path(__file__).resolve().parent
REPO = HERE.parent
SCRIPTS = HERE / "scripts"
TAKES = HERE / "takes"
OUT = REPO / "public/audio/c9e7c4e8c7993593d6dcf265"
TRACKS = ["wind-down", "back-to-sleep"]
FFMPEG_FALLBACKS = [
    Path.home() / "meryx/node_modules/ffmpeg-static/ffmpeg",
    Path.home() / "agapestudios/tools/.venv/bin/ffmpeg",
]
RATE = 44100
OPTIONAL = ("speed", "previous_text", "next_text")  # dropped if the API rejects them
dropped = set()
sent = dict(requests=0, characters=0)


def find_ffmpeg():
    for c in [os.environ.get("FFMPEG"), shutil.which("ffmpeg"), *FFMPEG_FALLBACKS]:
        if c and Path(c).exists():
            return str(c)
    sys.exit("No ffmpeg found. Set FFMPEG=/path/to/ffmpeg.")


def load_key():
    key = os.environ.get("ELEVENLABS_API_KEY")
    if key:
        return key.strip()
    for name in (".env.local", ".env"):
        f = REPO / name
        if f.exists():
            for line in f.read_text().splitlines():
                m = re.match(r"\s*(?:export\s+)?ELEVENLABS_API_KEY\s*=\s*(.+)", line)
                if m:
                    return m.group(1).strip().strip("'\"")
    sys.exit("No ELEVENLABS_API_KEY in the environment or in .env.local.")


def voice_settings(a):
    s = dict(stability=a.stability, similarity_boost=a.similarity, style=a.style, speed=a.speed)
    if "speed" in dropped:
        del s["speed"]
    return s


def take_path(text, a):
    ident = json.dumps([a.voice, a.model, text, voice_settings(a)], sort_keys=True).encode()
    return TAKES / ("take-" + hashlib.sha256(ident).hexdigest()[:16] + ".mp3")


def get_take(text, before, after, a):
    """The MP3 for one passage: from the cache, or one paid request."""
    while True:
        cache = take_path(text, a)
        if cache.exists() and cache.stat().st_size > 0:
            return cache, False
        payload = dict(text=text, model_id=a.model, voice_settings=voice_settings(a))
        if before and "previous_text" not in dropped:
            payload["previous_text"] = before
        if after and "next_text" not in dropped:
            payload["next_text"] = after
        conn = http.client.HTTPSConnection("api.elevenlabs.io", timeout=180)
        conn.request(
            "POST", "/v1/text-to-speech/%s?output_format=mp3_44100_128" % a.voice,
            json.dumps(payload).encode(),
            {"xi-api-key": load_key(), "Content-Type": "application/json", "Accept": "audio/mpeg"},
        )
        res = conn.getresponse()
        data = res.read()
        conn.close()
        if res.status == 200:
            sent["requests"] += 1
            sent["characters"] += len(text)
            TAKES.mkdir(exist_ok=True)
            tmp = cache.with_suffix(".part")
            tmp.write_bytes(data)
            tmp.replace(cache)
            return cache, True
        message = data[:600].decode("utf-8", "replace")
        if res.status in (400, 422):
            bad = [f for f in OPTIONAL if f in message and f not in dropped]
            if bad:
                print("ElevenLabs rejected %s; dropping it and trying once more." % bad[0])
                dropped.add(bad[0])
                continue
        # Quota, payment, auth, rate limit or anything else: stop, never loop.
        sys.exit("ElevenLabs HTTP %d: %s\nStopped. Cached takes are kept; a re-run resumes." % (res.status, message))


def run(args):
    return subprocess.run(args, capture_output=True, text=True)


def measure(ff, path):
    """Integrated loudness (LUFS) and true peak (dBTP) of a file."""
    log = run([ff, "-hide_banner", "-nostats", "-i", str(path),
               "-af", "loudnorm=print_format=json", "-f", "null", "-"]).stderr
    m = json.loads(log[log.rindex("{"): log.rindex("}") + 1])
    return float(m["input_i"]), float(m["input_tp"])


def speech_span(ff, take):
    """Where the speech starts and stops, so the silence a take carries at its ends
    does not add to the pause written in the script."""
    log = run([ff, "-hide_banner", "-nostats", "-i", str(take),
               "-af", "silencedetect=noise=-45dB:d=0.15", "-f", "null", "-"]).stderr
    h, m, s = re.findall(r"time=(\d+):(\d+):([\d.]+)", log)[-1]
    length = int(h) * 3600 + int(m) * 60 + float(s)
    starts = [float(x) for x in re.findall(r"silence_start: (-?[\d.]+)", log)]
    ends = [float(x) for x in re.findall(r"silence_end: ([\d.]+)", log)]
    lo, hi = 0.0, length
    if starts and starts[0] <= 0.06 and ends:
        lo = max(0.0, ends[0] - 0.08)
    if starts and (len(ends) < len(starts) or ends[-1] >= length - 0.06) and starts[-1] > lo:
        hi = min(length, starts[-1] + 0.30)
    return lo, hi


def levelled_wav(ff, take, wav, a):
    """Decode a take to mono WAV, trimmed to the speech, with a fixed gain that
    brings it to the target loudness."""
    loud, peak = measure(ff, take)
    gain = a.lufs - loud if math.isfinite(loud) else 0.0
    if math.isfinite(peak):
        gain = min(gain, a.peak - peak)
    lo, hi = speech_span(ff, take)
    r = run([ff, "-loglevel", "error", "-y", "-i", str(take),
             "-af", "atrim=start=%.3f:end=%.3f,asetpts=PTS-STARTPTS,volume=%.2fdB,"
                    "afade=t=in:d=0.02,areverse,afade=t=in:d=0.08,areverse" % (lo, hi, gain),
             "-ar", str(RATE), "-ac", "1", "-c:a", "pcm_s16le", str(wav)])
    if r.returncode:
        sys.exit("ffmpeg failed on %s: %s" % (take.name, r.stderr[-400:]))
    with wave.open(str(wav)) as w:
        return w.readframes(w.getnframes()), w.getnframes() / RATE, loud, gain


def stats(ff, path):
    log = run([ff, "-hide_banner", "-nostats", "-i", str(path), "-af", "volumedetect", "-f", "null", "-"]).stderr
    times = re.findall(r"time=(\d+):(\d+):([\d.]+)", log)
    h, m, s = times[-1] if times else ("0", "0", "0")
    grab = lambda k: float(re.search(k + r": (-?[\d.]+|-inf) dB", log).group(1))
    return int(h) * 3600 + int(m) * 60 + float(s), grab("mean_volume"), grab("max_volume")


def words(text):
    return len(re.findall(r"[A-Za-z']+", text))


def build(name, a):
    script = json.loads((SCRIPTS / (name + ".json")).read_text())
    passages = script["passages"]
    texts = [p["text"].strip() for p in passages]
    n_words, n_chars, quiet = sum(map(words, texts)), sum(map(len, texts)), sum(p["pause"] for p in passages)
    print("\n%s: %d passages, %d words, %d characters, %ds of silence" % (name, len(passages), n_words, n_chars, quiet))
    for i, p in enumerate(passages):
        if not 3 <= p["pause"] <= 15:
            sys.exit("Passage %d of %s has a pause outside 3-15 s." % (i + 1, name))
    if a.dry_run:
        return
    ff = find_ffmpeg()
    todo = range(len(passages)) if a.only is None else [a.only - 1]
    silence = lambda sec: b"\0\0" * int(round(sec * RATE))
    pcm, spoken = [silence(a.lead_in)], 0.0
    with tempfile.TemporaryDirectory() as tmp:
        for i in todo:
            take, paid = get_take(texts[i], texts[i - 1] if i else "", texts[i + 1] if i + 1 < len(texts) else "", a)
            frames, dur, loud, gain = levelled_wav(ff, take, Path(tmp) / ("%03d.wav" % i), a)
            pace = len(texts[i]) / dur if dur else 0
            flag = "" if dur > 0.4 and math.isfinite(loud) and 5 <= pace <= 16 else "   <-- CHECK"
            print("  %2d %s %5.1fs  %4.1f ch/s  %6.1f LUFS %+5.1f dB  pause %2ds  %s%s" % (
                i + 1, "new   " if paid else "cached", dur, pace, loud, gain, passages[i]["pause"], texts[i][:38], flag))
            spoken += dur
            pcm += [frames, silence(passages[i]["pause"])]
        if a.only is not None:
            print("  Take is at %s (%.0f words a minute)" % (take, words(texts[a.only - 1]) / dur * 60))
            return
        joined = Path(tmp) / "joined.wav"
        with wave.open(str(joined), "wb") as w:
            w.setnchannels(1); w.setsampwidth(2); w.setframerate(RATE)
            w.writeframes(b"".join(pcm))
        total = sum(map(len, pcm)) / 2 / RATE
        OUT.mkdir(parents=True, exist_ok=True)
        target = OUT / (name + ".mp3")
        r = run([ff, "-loglevel", "error", "-y", "-i", str(joined),
                 "-af", "afade=t=in:d=%.2f,afade=t=out:st=%.3f:d=%.2f" % (a.fade_in, total - a.fade_out, a.fade_out),
                 "-ar", str(RATE), "-ac", "1", "-c:a", "libmp3lame", "-b:a", "128k",
                 "-metadata", "title=" + script["title"], "-metadata", "artist=Bloomia", str(target)])
        if r.returncode:
            sys.exit("ffmpeg failed writing %s: %s" % (target, r.stderr[-400:]))
    dur, mean, peak = stats(ff, target)
    print("Created %s" % target)
    print("  %d:%02d  %.2f MB  %d passages  %.0fs spoken (%.0f words a minute)  mean %.1f dB  max %.1f dB" % (
        dur // 60, dur % 60, target.stat().st_size / 1e6, len(passages), spoken, n_words / spoken * 60, mean, peak))


if __name__ == "__main__":
    p = argparse.ArgumentParser()
    p.add_argument("tracks", nargs="*", default=TRACKS, help="script names in audio/scripts (default: both)")
    p.add_argument("--dry-run", action="store_true", help="print word and character counts; no network, no audio")
    p.add_argument("--only", type=int, help="make just this passage (1-based) and report on it")
    p.add_argument("--voice", default="KoVIHoyLDrQyd4pGalbs")  # Autumn Veil
    p.add_argument("--model", default="eleven_multilingual_v2")
    p.add_argument("--stability", type=float, default=0.70)
    p.add_argument("--similarity", type=float, default=0.75)
    p.add_argument("--style", type=float, default=0.0)
    p.add_argument("--speed", type=float, default=0.85)
    p.add_argument("--lufs", type=float, default=-19.0, help="loudness every passage is brought to")
    p.add_argument("--peak", type=float, default=-2.0, help="true-peak ceiling in dB")
    p.add_argument("--lead-in", type=float, default=1.0)
    p.add_argument("--fade-in", type=float, default=1.5)
    p.add_argument("--fade-out", type=float, default=6.0)
    a = p.parse_args()
    if not re.fullmatch("[A-Za-z0-9_-]+", a.voice):
        sys.exit("Invalid voice ID.")
    for name in a.tracks:
        build(name, a)
    if not a.dry_run:
        print("\nSent to ElevenLabs in this run: %d requests, %d characters" % (sent["requests"], sent["characters"]))
