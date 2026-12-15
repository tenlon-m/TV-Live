import os, sys, time, wave
import numpy as np
from faster_whisper import WhisperModel

wav = sys.argv[1] if len(sys.argv) > 1 else r"C:\Users\Administrator\tvdiag\gpu-test.wav"
dev = sys.argv[2] if len(sys.argv) > 2 else "cuda"

with wave.open(wav, "rb") as w:
    n, sw, sr = w.getnframes(), w.getsampwidth(), w.getframerate()
    raw = w.readframes(n)
    ch = w.getnchannels()
a = np.frombuffer(raw, dtype=np.int16).astype(np.float32) / 32768.0
if ch > 1:
    a = a.reshape(-1, ch).mean(axis=1)
if sr != 16000:
    t = np.arange(int(len(a) * 16000 / sr)) * (sr / 16000.0)
    a = np.interp(t, np.arange(len(a)), a).astype(np.float32)
dur = len(a) / 16000.0
print(f"audio={dur:.2f}s device={dev}")

t0 = time.time()
try:
    m = WhisperModel("Systran/faster-whisper-small", device=dev, compute_type="float16" if dev == "cuda" else "int8")
    t1 = time.time()
    print(f"load={t1-t0:.2f}s")
    for rnd in range(3):
        s = time.time()
        segs, info = m.transcribe(a, language=None, beam_size=1, vad_filter=True, condition_on_previous_text=False)
        txt = "".join(s.text for s in segs).strip()
        print(f"run{rnd} {time.time()-s:.2f}s lang={info.language} :: {txt}")
except Exception as e:
    print("ERR", type(e).__name__, str(e)[:400])