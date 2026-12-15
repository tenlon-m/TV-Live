# 本地语音识别服务（给电视直播播放器的 AI 字幕用）
# 提供 OpenAI 兼容的两个接口，播放器直接当 /audio/transcriptions 用：
#   GET  /v1/models              → 已加载/可用的识别模型
#   POST /v1/audio/transcriptions→ multipart 上传 wav，返回 {text, language}
# 另外有 GET /health 方便脚本探活。
#
# 为什么不用 faster-whisper 自带的 decode_audio：它依赖 PyAV，新版 PyAV 与
# faster-whisper 之间对 open(metadata_errors=...) 的兼容性会打架（全部请求 500）。
# 播放器发过来的就是 16k 单声道 16bit PCM WAV，用标准库 wave 自己解足够。
import io
import os
import re
import threading
import wave

import numpy as np
from flask import Flask, jsonify, request

CJK_RE = re.compile(r"[\u4e00-\u9fff]")
LATIN_RE = re.compile(r"[A-Za-z]")


def looks_degenerate(text):
    """识别退化判定：宁可这段不显示，也别把“四, n, +, n, j, u, u, u…”糊到画面上。

    whisper 遇到歌声、片头音乐、强混响、外语口音的短片段时，会退化成
    「拼音字母串 + 单字 + 逗号」这种输出；它往往还带着不低的 avg_logprob，
    所以单靠 no_speech/avg_logprob 阈值拦不住，必须按文本形态再判一次。
    """
    t = (text or "").strip()
    if not t:
        return True
    core = [c for c in t if not c.isspace() and c not in ",，.。、;；:：!！?？-—…"]
    if not core:
        return True
    cjk = len(CJK_RE.findall(t))
    latin = len(LATIN_RE.findall(t))
    # 1) 拉丁字母碎片为主、汉字几乎没有（"n, j, u, u, u …"）
    if latin >= 6 and cjk <= 1:
        return True
    # 2) 逗号/空格分隔出来的几乎都是单字符（"四, n, +, n, j, u …"）
    tokens = [x for x in re.split(r"[\s,，。、;；:：]+", t) if x]
    if len(tokens) >= 6:
        single = sum(1 for x in tokens if len(x) <= 1)
        if single / float(len(tokens)) > 0.7:
            return True
    # 3) 同一个字刷屏（"哈哈哈哈"/"好 好 好 好 好"）
    if re.search(r"([^\s])\1{4,}", t):
        return True
    # 4) 同一个 2~4 字片段反复出现且占了多半篇幅
    if len(t) >= 8:
        for m in re.finditer(r"[\u4e00-\u9fff]{2,4}", t):
            w = m.group(0)
            c = t.count(w)
            if c >= 3 and c * len(w) / float(len(t)) > 0.5:
                return True
    return False

MODEL_NAME = os.environ.get("ASR_MODEL", "").strip()
# 有显卡时首选 large-v3（更准），但只有本地已经下好才用它：
# 3GB 的模型在服务启动时现下会把第一次使用卡十几分钟，所以没缓存就先跑 small。
GPU_MODEL_BIG = os.environ.get("ASR_MODEL_GPU", "Systran/faster-whisper-large-v3")
GPU_MODEL_SMALL = os.environ.get("ASR_MODEL_GPU_SMALL", "Systran/faster-whisper-small")
CPU_MODEL = os.environ.get("ASR_MODEL_CPU", "Systran/faster-whisper-small")


def _cached(repo):
    try:
        base = os.environ.get("HF_HOME") or os.path.join(os.path.expanduser("~"), ".cache", "huggingface")
        tag = "models--" + repo.replace("/", "--")
        snaps = os.path.join(base, "hub", tag, "snapshots")
        if not os.path.isdir(snaps):
            return False
        for d in os.listdir(snaps):
            p = os.path.join(snaps, d)
            if os.path.isdir(p) and any(f.endswith(".bin") or f.endswith(".safetensors") for f in os.listdir(p)):
                return True
    except Exception:
        pass
    return False


GPU_MODEL = GPU_MODEL_BIG if _cached(GPU_MODEL_BIG) else GPU_MODEL_SMALL

PORT = int(os.environ.get("ASR_PORT", "8000"))
# auto：有 NVIDIA 显卡就用 GPU（float16），没有就退回 CPU（int8）。
# 实测 4080S 上 10 秒音频 GPU 0.2 秒、CPU 5.6 秒，延迟差距基本全在这里。
DEVICE = os.environ.get("ASR_DEVICE", "auto").lower()
COMPUTE = os.environ.get("ASR_COMPUTE", "")
SHORT_NAME = (MODEL_NAME or GPU_MODEL).split("/")[-1]
DEV_USED = ""
MODEL_USED = ""

app = Flask(__name__)


@app.after_request
def _cors(resp):
    # 手机/平板用浏览器直接打开单文件版时要从别的源发请求，没有这几个头会被 CORS 拦
    resp.headers["Access-Control-Allow-Origin"] = "*"
    resp.headers["Access-Control-Allow-Headers"] = "Authorization, Content-Type"
    resp.headers["Access-Control-Allow-Methods"] = "GET, POST, OPTIONS"
    return resp


@app.route("/v1/audio/transcriptions", methods=["OPTIONS"])
@app.route("/v1/models", methods=["OPTIONS"])
def _preflight():
    return ("", 204)

_model = None
_model_err = ""
_load_lock = threading.Lock()
_infer_lock = threading.Lock()   # 串行推理：CPU 上并行只会互相拖慢
_ready = threading.Event()


def load_model():
    global _model, _model_err, DEV_USED, MODEL_USED
    try:
        from faster_whisper import WhisperModel
        with _load_lock:
            if _model is None:
                tried = []
                plan = []
                if MODEL_NAME:
                    plan = [("cuda" if DEVICE != "cpu" else "cpu", COMPUTE or ("float16" if DEVICE != "cpu" else "int8"), MODEL_NAME)]
                else:
                    if DEVICE in ("auto", "cuda"):
                        plan.append(("cuda", COMPUTE or "float16", GPU_MODEL))
                    if DEVICE in ("auto", "cpu"):
                        plan.append(("cpu", COMPUTE or "int8", CPU_MODEL))
                for dev, ct, name in plan:
                    try:
                        print("尝试 %s / %s / %s" % (dev, ct, name), flush=True)
                        _model = WhisperModel(name, device=dev, compute_type=ct)
                        DEV_USED = "%s/%s" % (dev, ct)
                        MODEL_USED = name.split("/")[-1]
                        break
                    except Exception as exc:
                        tried.append("%s:%s" % (name, str(exc)[:180]))
                        _model = None
                if _model is None:
                    raise RuntimeError(" | ".join(tried) or "没有可用设备")
        # 预热：GPU 首次调用要初始化 cublas/cuDNN，先用 1 秒静音跑一遍，
        # 否则用户点“AI字幕”的第一句会卡十几秒。
        try:
            silence = np.zeros(16000, dtype=np.float32)
            list(_model.transcribe(silence, vad_filter=False, beam_size=1)[0])
            print("预热完成", flush=True)
        except Exception:
            pass
        _ready.set()
    except Exception as exc:  # 模型下载失败/内存不足都在这里暴露
        _model_err = "%s: %s" % (type(exc).__name__, exc)
        _ready.set()


def wav_to_float(data):
    """16bit PCM WAV → 16k 单声道 float32（绕开 PyAV）"""
    with wave.open(io.BytesIO(data), "rb") as wf:
        ch = wf.getnchannels()
        width = wf.getsampwidth()
        rate = wf.getframerate()
        frames = wf.readframes(wf.getnframes())
    if width != 2:
        raise ValueError("只支持 16bit PCM，收到 %d 字节采样" % width)
    pcm = np.frombuffer(frames, dtype=np.int16).astype(np.float32) / 32768.0
    if ch > 1:
        pcm = pcm.reshape(-1, ch).mean(axis=1)
    if rate != 16000:
        # 线性重采样到 16k（播放器已经转过一次，这里只是兜底）
        n = int(round(len(pcm) * 16000 / rate))
        if n > 0:
            idx = np.linspace(0, len(pcm) - 1, n)
            pcm = np.interp(idx, np.arange(len(pcm)), pcm).astype(np.float32)
    return pcm


@app.get("/health")
def health():
    return jsonify({"ok": _ready.is_set(), "model": MODEL_USED or SHORT_NAME, "device": DEV_USED, "error": _model_err})


@app.get("/v1/models")
def models():
    return jsonify({
        "object": "list",
        "data": [{"id": MODEL_USED or SHORT_NAME, "object": "model", "owned_by": "local"}],
    })


@app.post("/v1/audio/transcriptions")
def transcriptions():
    if not _ready.is_set():
        return jsonify({"error": {"message": "模型正在加载，请稍后再试"}}), 503
    if _model is None:
        return jsonify({"error": {"message": "模型加载失败：" + _model_err}}), 500

    f = request.files.get("file")
    if f is None:
        return jsonify({"error": {"message": "缺少 file 字段"}}), 400
    raw = f.read()
    if not raw:
        return jsonify({"error": {"message": "音频为空"}}), 400

    try:
        audio = wav_to_float(raw)
    except Exception as exc:
        return jsonify({"error": {"message": "音频解析失败：%s" % exc}}), 400

    if audio.size < 8800:  # 不足 0.55 秒：这么短的碎片只会吐出“四, n, +, n…”这类残片
        return jsonify({"text": "", "language": ""})

    # 整段几乎没声音（纯静音/极轻背景）就别送去识别了
    rms = float(np.sqrt(np.mean(np.square(audio)))) if audio.size else 0.0
    if rms < 0.0015:
        return jsonify({"text": "", "language": ""})

    lang = (request.form.get("language") or "").strip() or None
    # 上一句原文当上下文提示：段切短以后靠它保持术语和人名连贯，明显少编词
    prompt = (request.form.get("prompt") or "").strip() or None
    if prompt:
        if looks_degenerate(prompt):   # 别让上一段的乱码把后面越带越歪
            prompt = None
        elif len(prompt) > 400:
            prompt = prompt[-400:]

    base_kwargs = dict(
        language=lang,            # None = 自动判语种
        vad_filter=True,
        vad_parameters=dict(min_silence_duration_ms=300),
        beam_size=(3 if DEV_USED.startswith("cuda") else 1),
        condition_on_previous_text=False,
        initial_prompt=prompt,
        # 短音频最容易“听出”不存在的话，这几档阈值专门压幻觉
        no_speech_threshold=0.55,
        log_prob_threshold=-1.0,
        compression_ratio_threshold=1.8,
        # 退化时自动升温重解，不再用一条死温度硬扛
        temperature=[0.0, 0.2, 0.4, 0.6, 0.8, 1.0],
    )

    try:
        with _infer_lock:
            try:
                segments, info = _model.transcribe(
                    audio,
                    hallucination_silence_threshold=2.0,
                    **base_kwargs
                )
            except TypeError:  # 老版本 faster-whisper 没有这个参数
                segments, info = _model.transcribe(audio, **base_kwargs)
            pieces = []
            for seg in segments:
                txt = (seg.text or "").strip()
                if not txt:
                    continue
                if getattr(seg, "no_speech_prob", 0.0) > 0.6:      # 这段其实是静音/噪声
                    continue
                if getattr(seg, "avg_logprob", 0.0) < -1.1:        # 置信度太低，多半是编的
                    continue
                if looks_degenerate(txt):                          # 拼音碎片/单字刷屏
                    continue
                pieces.append(txt)
        text = " ".join(pieces).strip()
        return jsonify({
            "text": "" if looks_degenerate(text) else text,
            "language": getattr(info, "language", "") or "",
        })
    except Exception as exc:
        return jsonify({"error": {"message": "识别失败：%s" % exc}}), 500


if __name__ == "__main__":
    print("加载模型 %s …" % MODEL_NAME, flush=True)
    threading.Thread(target=load_model, daemon=True).start()
    print("监听 0.0.0.0:%d" % PORT, flush=True)
    app.run(host="0.0.0.0", port=PORT, threaded=True)