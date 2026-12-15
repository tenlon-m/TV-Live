import wave, sys, os
import numpy as np

d = r"C:\Users\Administrator\tvdiag\lat"
out = sys.argv[1] if len(sys.argv) > 1 else os.path.join(d, "test-news.wav")

def read(p):
    with wave.open(p, "rb") as w:
        sr, ch, sw = w.getframerate(), w.getnchannels(), w.getsampwidth()
        raw = w.readframes(w.getnframes())
    return sr, ch, sw, raw

sr0 = None
parts = []
marks = []
gap = int(0.6 * 24000)  # SAPI 默认 24k
sil = None
t = 0.0
for i in (1, 2, 3):
    sr, ch, sw, raw = read(os.path.join(d, f"s{i}.wav"))
    if sr0 is None:
        sr0 = sr
        sil = b"\x00" * (2 * ch) * gap
    a = np.frombuffer(raw, dtype=np.int16)
    dur = len(a) / ch / sr
    parts.append(raw)
    t += dur
    marks.append(round(t, 2))
    parts.append(sil)
    t += gap / sr

data = b"".join(parts)
with wave.open(out, "wb") as w:
    w.setnchannels(ch); w.setsampwidth(sw); w.setframerate(sr0)
    w.writeframes(data)

print("输出:", out, "总时长", round(t, 2), "秒，句子结束时间点:", marks)