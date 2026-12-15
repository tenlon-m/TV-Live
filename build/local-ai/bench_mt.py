# 对比本机 Ollama 各模型翻译一句字幕的耗时（含 keep_alive 常驻的效果）
import json, time, urllib.request

TEXT = "Officials said spending on public transport will increase by twelve percent next year."
SYS = "你是实时字幕翻译。只输出译文，不要解释、不要引号。"

def call(model, native=True):
    if native:
        body = {"model": model, "stream": False, "think": False,
                "keep_alive": "30m",
                "messages": [{"role": "system", "content": SYS}, {"role": "user", "content": TEXT}],
                "options": {"temperature": 0, "num_predict": 120}}
        url = "http://127.0.0.1:11434/api/chat"
    else:
        body = {"model": model, "stream": False, "max_tokens": 120, "temperature": 0,
                "messages": [{"role": "system", "content": SYS}, {"role": "user", "content": TEXT}]}
        url = "http://127.0.0.1:11434/v1/chat/completions"
    req = urllib.request.Request(url, json.dumps(body).encode(), {"Content-Type": "application/json"})
    t = time.time()
    with urllib.request.urlopen(req, timeout=300) as r:
        d = json.loads(r.read())
    dt = time.time() - t
    out = (d.get("message") or {}).get("content") or (d.get("choices") or [{}])[0].get("message", {}).get("content") or ""
    return dt, out.strip().replace("\n", " ")[:70]

for m in ["qwen3.8:27b", "gemma4:26b", "qwen3-coder:30b"]:
    try:
        d1, o1 = call(m)
        d2, o2 = call(m)
        d3, o3 = call(m)
        print(f"{m:28s} 冷 {d1:5.2f}s  热 {d2:5.2f}s / {d3:5.2f}s  :: {o3}", flush=True)
    except Exception as e:
        print(f"{m:28s} ERR {type(e).__name__} {str(e)[:120]}", flush=True)