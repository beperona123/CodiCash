#!/usr/bin/env python3
"""Gera o banner 1200x340 do CodiCash (JPG otimizado) e salva palette.json em docs/media/_build/."""

from __future__ import annotations

import json
import re
from pathlib import Path
from PIL import Image
from playwright.sync_api import sync_playwright

REPO_ROOT = Path(__file__).resolve().parents[3]
LOGO_SVG_PATH = REPO_ROOT / "frontend" / "src" / "assets" / "Logo Codi Cash.svg"
MEDIA_DIR = REPO_ROOT / "docs" / "media"
BUILD_DIR = MEDIA_DIR / "_build"
BANNER_OUT = MEDIA_DIR / "banner.jpg"
PALETTE_OUT = BUILD_DIR / "palette.json"

PALETTE = {
    "background": "0b1220",
    "surface": "131d31",
    "accent_1": "429f8d",
    "accent_2": "da974e",
    "ink": "f1f5f9",
    "muted": "94a3b8",
}


def load_inline_logo() -> str:
    raw = LOGO_SVG_PATH.read_text(encoding="utf-8")
    raw = re.sub(r"<\?xml[^>]*\?>", "", raw).strip()
    return raw


def build_html(logo_svg: str) -> str:
    return f"""<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="utf-8" />
<style>
  * {{
    box-sizing: border-box;
    margin: 0;
    padding: 0;
  }}
  html, body {{
    width: 1200px;
    height: 340px;
    overflow: hidden;
    background: #0b1220;
    font-family: "Segoe UI", -apple-system, BlinkMacSystemFont, "Inter", sans-serif;
    -webkit-font-smoothing: antialiased;
  }}
  .canvas {{
    position: relative;
    width: 1200px;
    height: 340px;
    background:
      radial-gradient(560px 340px at 78% 50%, rgba(66, 159, 141, 0.22), rgba(11, 18, 32, 0) 70%),
      radial-gradient(520px 320px at 22% 76%, rgba(218, 151, 78, 0.16), rgba(11, 18, 32, 0) 72%),
      linear-gradient(120deg, #080d18 0%, #0d1728 48%, #102530 100%);
    overflow: hidden;
  }}
  .grid-bg {{
    position: absolute;
    inset: 0;
    background-image:
      linear-gradient(to right, rgba(148, 163, 184, 0.055) 1px, transparent 1px),
      linear-gradient(to bottom, rgba(148, 163, 184, 0.055) 1px, transparent 1px);
    background-size: 40px 40px;
    mask-image: linear-gradient(90deg, rgba(0,0,0,0.9) 0%, rgba(0,0,0,0.5) 55%, rgba(0,0,0,0.12) 100%);
  }}
  .chart-art {{
    position: absolute;
    inset: 0;
    width: 1200px;
    height: 340px;
    pointer-events: none;
  }}
  .logo-wrap {{
    position: absolute;
    right: 88px;
    top: 50%;
    transform: translateY(-50%);
    z-index: 3;
    display: flex;
    align-items: center;
    justify-content: center;
  }}
  .logo-wrap svg {{
    width: 286px;
    height: auto;
    filter: drop-shadow(0 18px 34px rgba(0, 0, 0, 0.48));
  }}
  .horizon-line {{
    position: absolute;
    left: 0;
    right: 0;
    bottom: 0;
    height: 3px;
    z-index: 4;
    background: linear-gradient(90deg, #da974e 0%, #429f8d 62%, rgba(66, 159, 141, 0.18) 100%);
  }}
</style>
</head>
<body>
  <div class="canvas">
    <div class="grid-bg"></div>

    <svg class="chart-art" viewBox="0 0 1200 340" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <defs>
        <linearGradient id="areaTeal" x1="0" y1="60" x2="0" y2="340" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stop-color="#429f8d" stop-opacity="0.28" />
          <stop offset="100%" stop-color="#429f8d" stop-opacity="0.0" />
        </linearGradient>
        <linearGradient id="areaGold" x1="0" y1="120" x2="0" y2="340" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stop-color="#da974e" stop-opacity="0.20" />
          <stop offset="100%" stop-color="#da974e" stop-opacity="0.0" />
        </linearGradient>
        <linearGradient id="fadeRight" x1="0" y1="0" x2="1200" y2="0" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stop-color="white" stop-opacity="1" />
          <stop offset="62%" stop-color="white" stop-opacity="0.88" />
          <stop offset="82%" stop-color="white" stop-opacity="0.18" />
          <stop offset="100%" stop-color="white" stop-opacity="0.04" />
        </linearGradient>
        <mask id="chartMask">
          <rect width="1200" height="340" fill="url(#fadeRight)" />
        </mask>
      </defs>

      <g mask="url(#chartMask)">
        <!-- Linhas horizontais de referência financeira -->
        <line x1="0" y1="88"  x2="1200" y2="88"  stroke="#94a3b8" stroke-opacity="0.10" stroke-dasharray="4 8" />
        <line x1="0" y1="168" x2="1200" y2="168" stroke="#94a3b8" stroke-opacity="0.10" stroke-dasharray="4 8" />
        <line x1="0" y1="248" x2="1200" y2="248" stroke="#94a3b8" stroke-opacity="0.10" stroke-dasharray="4 8" />

        <!-- Barras verticais de receitas e despesas em ritmo regular -->
        <rect x="64"  y="240" width="22" height="100" rx="4" fill="#1c8d70" fill-opacity="0.30" />
        <rect x="92"  y="264" width="22" height="76"  rx="4" fill="#da974e" fill-opacity="0.24" />

        <rect x="152" y="206" width="22" height="134" rx="4" fill="#1c8d70" fill-opacity="0.34" />
        <rect x="180" y="236" width="22" height="104" rx="4" fill="#da974e" fill-opacity="0.24" />

        <rect x="240" y="220" width="22" height="120" rx="4" fill="#1c8d70" fill-opacity="0.32" />
        <rect x="268" y="252" width="22" height="88"  rx="4" fill="#da974e" fill-opacity="0.24" />

        <rect x="328" y="168" width="22" height="172" rx="4" fill="#429f8d" fill-opacity="0.36" />
        <rect x="356" y="218" width="22" height="122" rx="4" fill="#da974e" fill-opacity="0.25" />

        <rect x="416" y="184" width="22" height="156" rx="4" fill="#429f8d" fill-opacity="0.34" />
        <rect x="444" y="226" width="22" height="114" rx="4" fill="#da974e" fill-opacity="0.24" />

        <rect x="504" y="132" width="22" height="208" rx="4" fill="#429f8d" fill-opacity="0.40" />
        <rect x="532" y="196" width="22" height="144" rx="4" fill="#da974e" fill-opacity="0.26" />

        <rect x="592" y="148" width="22" height="192" rx="4" fill="#429f8d" fill-opacity="0.34" />
        <rect x="620" y="208" width="22" height="132" rx="4" fill="#da974e" fill-opacity="0.22" />

        <rect x="680" y="106" width="22" height="234" rx="4" fill="#429f8d" fill-opacity="0.34" />
        <rect x="708" y="182" width="22" height="158" rx="4" fill="#da974e" fill-opacity="0.20" />

        <!-- Curva principal de receitas em toda a largura -->
        <path d="M -20 278 C 85 256, 145 190, 240 202 C 335 214, 390 140, 495 130 C 600 120, 670 72, 790 66 C 910 60, 1040 94, 1220 72 L 1220 340 L -20 340 Z"
              fill="url(#areaTeal)" />
        <path d="M -20 278 C 85 256, 145 190, 240 202 C 335 214, 390 140, 495 130 C 600 120, 670 72, 790 66 C 910 60, 1040 94, 1220 72"
              stroke="#429f8d" stroke-width="3" stroke-linecap="round" />

        <!-- Curva secundária de despesas em toda a largura -->
        <path d="M -20 304 C 100 288, 175 248, 285 258 C 395 268, 470 212, 580 206 C 690 200, 775 168, 900 162 C 1020 156, 1110 176, 1220 154 L 1220 340 L -20 340 Z"
              fill="url(#areaGold)" />
        <path d="M -20 304 C 100 288, 175 248, 285 258 C 395 268, 470 212, 580 206 C 690 200, 775 168, 900 162 C 1020 156, 1110 176, 1220 154"
              stroke="#da974e" stroke-opacity="0.82" stroke-width="2.4" stroke-dasharray="7 7" stroke-linecap="round" />

        <!-- Pontos-chave nas interseções -->
        <circle cx="163" cy="206" r="5"   fill="#0b1220" stroke="#429f8d" stroke-width="2.5" />
        <circle cx="339" cy="174" r="5.5" fill="#0b1220" stroke="#429f8d" stroke-width="2.5" />
        <circle cx="515" cy="127" r="6"   fill="#429f8d" stroke="#0b1220" stroke-width="2" />
        <circle cx="691" cy="84"  r="5.5" fill="#0b1220" stroke="#429f8d" stroke-width="2.5" />

        <circle cx="285" cy="258" r="4.5" fill="#0b1220" stroke="#da974e" stroke-width="2.2" />
        <circle cx="580" cy="206" r="5"   fill="#da974e" stroke="#0b1220" stroke-width="2" />

        <!-- Anel de composição analítica no canto superior esquerdo (eco do gráfico de cursos) -->
        <g transform="translate(116, 86)" opacity="0.92">
          <circle cx="0" cy="0" r="36" stroke="#1e293b" stroke-width="10" />
          <circle cx="0" cy="0" r="36" stroke="#429f8d" stroke-width="10" stroke-dasharray="102 226" stroke-dashoffset="0" stroke-linecap="butt" />
          <circle cx="0" cy="0" r="36" stroke="#da974e" stroke-width="10" stroke-dasharray="64 226" stroke-dashoffset="-108" stroke-linecap="butt" />
          <circle cx="0" cy="0" r="36" stroke="#136850" stroke-width="10" stroke-dasharray="44 226" stroke-dashoffset="-178" stroke-linecap="butt" />
          <circle cx="0" cy="0" r="18" fill="#0b1220" />
        </g>
      </g>
    </svg>

    <div class="logo-wrap">
      {logo_svg}
    </div>

    <div class="horizon-line"></div>
  </div>
</body>
</html>
"""


def main() -> None:
    MEDIA_DIR.mkdir(parents=True, exist_ok=True)
    BUILD_DIR.mkdir(parents=True, exist_ok=True)

    # Remove banner.png antigo se existir
    old_png = MEDIA_DIR / "banner.png"
    if old_png.exists():
        old_png.unlink()

    html = build_html(load_inline_logo())
    tmp_html = BUILD_DIR / "_banner_tmp.html"
    tmp_png = BUILD_DIR / "_banner_tmp.png"
    tmp_html.write_text(html, encoding="utf-8")

    try:
        with sync_playwright() as p:
            browser = p.chromium.launch()
            page = browser.new_page(viewport={"width": 1200, "height": 340}, device_scale_factor=2)
            page.goto(tmp_html.as_uri(), wait_until="load")
            page.screenshot(path=str(tmp_png), type="png")
            browser.close()

        img = Image.open(tmp_png).convert("RGB").resize((1200, 340), Image.Resampling.LANCZOS)
        img.save(BANNER_OUT, format="JPEG", quality=90, optimize=True)
    finally:
        for f in (tmp_html, tmp_png):
            if f.exists():
                f.unlink()

    PALETTE_OUT.write_text(json.dumps(PALETTE, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    size_kb = BANNER_OUT.stat().st_size / 1024
    print(f"Banner gerado: {BANNER_OUT} ({img.size[0]}x{img.size[1]}, {size_kb:.1f} KB)")
    print(f"Paleta salva:  {PALETTE_OUT}")


if __name__ == "__main__":
    main()
