import asyncio
import json
import os
import subprocess
import edge_tts

VOICE = "pt-BR-AntonioNeural"
FPS = 30
PADDING_FRAMES = 18

SEGMENTS = [
    {
        "id": "intro",
        "phaseLabel": "ETAPA 0 • CONFERÊNCIA & COMPRAS",
        "title": "Conferência & Compras",
        "detail": "Validar medidas, chapas, madeira maciça e ferragens antes dos cortes",
        "tools": ["Trena", "Plano de Corte", "Lista de Compras"],
        "text": (
            "Etapa zero: Conferência e Compras. "
            "Antes de iniciar qualquer corte, vamos validar as medidas finais, "
            "separar as chapas, a madeira maciça e todas as ferragens."
        ),
    },
    {
        "id": "f0-1",
        "phaseLabel": "PASSO 1 DE 3 • MEDIDAS",
        "title": "Conferir dimensões finais e lista de corte",
        "detail": "Tampo 2200 × 1100 mm • Altura 900 mm • Quadro 2150 × 1070 × 160 mm",
        "tools": ["Trena", "Plano de Corte"],
        "text": (
            "Passo um: conferir dimensões finais e lista de corte. "
            "Verifique com a trena o tampo de dois mil e duzentos por mil e cem milímetros, "
            "altura de trabalho de novecentos milímetros e as medidas do quadro estrutural."
        ),
    },
    {
        "id": "f0-2",
        "phaseLabel": "PASSO 2 DE 3 • CHAPAS",
        "title": "Separar chapas de compensado e madeira",
        "detail": "Tampo naval, longarinas do quadro, painel traseiro e prateleiras inferiores",
        "tools": ["Lista de Corte", "Paquímetro / Trena"],
        "text": (
            "Passo dois: separar as chapas de compensado naval e madeira. "
            "Confirme a espessura do tampo, das longarinas do quadro, "
            "do painel traseiro e das prateleiras inferiores."
        ),
    },
    {
        "id": "f0-3",
        "phaseLabel": "PASSO 3 DE 3 • FERRAGENS",
        "title": "Separar ferragens e insumos",
        "detail": "4 rodízios • dobradiças • trincos ferrolho • fechos GH-4001 • parafusos, cola e seladora",
        "tools": ["Lista de Compras", "Organizador"],
        "text": (
            "Passo três: separar ferragens e insumos. "
            "Confira os quatro rodízios, dobradiças, trincos ferrolho, fechos de pressão e puxadores, "
            "além de parafusos, buchas, cola e seladora."
        ),
    },
]


def get_audio_duration(path: str) -> float:
    out = subprocess.check_output(
        [
            "ffprobe",
            "-v",
            "error",
            "-show_entries",
            "format=duration",
            "-of",
            "default=noprint_wrappers=1:nokey=1",
            path,
        ],
        text=True,
    ).strip()
    return float(out)


async def main():
    base_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    audio_dir = os.path.join(base_dir, "public", "audio")
    os.makedirs(audio_dir, exist_ok=True)

    manifest = {"fps": FPS, "segments": [], "totalFrames": 0}
    cursor = 0

    for seg in SEGMENTS:
        out_mp3 = os.path.join(audio_dir, f"{seg['id']}.mp3")
        communicate = edge_tts.Communicate(seg["text"], VOICE, rate="+6%")
        await communicate.save(out_mp3)
        dur_sec = get_audio_duration(out_mp3)
        dur_frames = int(round(dur_sec * FPS)) + PADDING_FRAMES
        manifest["segments"].append(
            {
                "id": seg["id"],
                "phaseLabel": seg["phaseLabel"],
                "title": seg["title"],
                "detail": seg["detail"],
                "tools": seg["tools"],
                "audioFile": f"audio/{seg['id']}.mp3",
                "durationSec": round(dur_sec, 3),
                "startFrame": cursor,
                "durationFrames": dur_frames,
            }
        )
        cursor += dur_frames

    manifest["totalFrames"] = cursor
    manifest_path = os.path.join(base_dir, "src", "audioManifest.json")
    os.makedirs(os.path.dirname(manifest_path), exist_ok=True)
    with open(manifest_path, "w", encoding="utf-8") as f:
        json.dump(manifest, f, ensure_ascii=False, indent=2)

    print(f"Generated {len(SEGMENTS)} TTS segments, total {cursor} frames ({cursor / FPS:.2f}s)")


if __name__ == "__main__":
    asyncio.run(main())
