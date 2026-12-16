#!/usr/bin/env python3
"""Captura 4 screenshots e gera 1 GIF de interação do CodiCash (modo padrão ou demo)."""

from __future__ import annotations

import argparse
import shutil
import subprocess
import tempfile
from pathlib import Path
from PIL import Image
from playwright.sync_api import sync_playwright

REPO_ROOT = Path(__file__).resolve().parents[3]
MEDIA_DIR = REPO_ROOT / "docs" / "media"
DEFAULT_URL = "https://codicash-production.up.railway.app/"


def save_jpg(png_path: Path, jpg_path: Path, quality: int = 86) -> None:
    img = Image.open(png_path).convert("RGB")
    img.save(jpg_path, format="JPEG", quality=quality, optimize=True)
    q = quality
    while jpg_path.stat().st_size > 240 * 1024 and q > 65:
        q -= 4
        img.save(jpg_path, format="JPEG", quality=q, optimize=True)


def wait_settled(page, ms: int = 1200) -> None:
    page.wait_for_load_state("networkidle", timeout=20000)
    page.wait_for_timeout(ms)


def dismiss_toasts(page) -> None:
    page.evaluate(
        """() => {
          document.querySelectorAll('.Toastify__toast').forEach(el => el.remove());
        }"""
    )


def sign_in(page, url: str, email: str | None = None, password: str | None = None) -> None:
    page.goto(url, wait_until="domcontentloaded", timeout=30000)
    if email and password:
        page.locator('input[name="email"]').fill(email)
        page.locator('input[name="password"]').fill(password)
        page.get_by_role("button", name="Entrar", exact=True).click()
    else:
        page.get_by_role("button", name="Entrar como Admin Demo (1 clique)").click()
    page.wait_for_url(lambda u: "/signin" not in u, timeout=25000)
    page.wait_for_function(
        "() => document.body.innerText.includes('R$') && !document.body.innerText.includes('R$\\u00a00,00')",
        timeout=20000,
    )


def capture(url: str, email: str | None = None, password: str | None = None) -> None:
    MEDIA_DIR.mkdir(parents=True, exist_ok=True)
    tmp_dir = Path(tempfile.mkdtemp(prefix="codicash-media-"))
    video_dir = tmp_dir / "video"
    video_dir.mkdir()

    try:
        with sync_playwright() as p:
            browser = p.chromium.launch()

            # 1) Captura das 4 telas em 1280x800 (mesma proporção 16:10, sem cortar legendas)
            ctx = browser.new_context(viewport={"width": 1280, "height": 800}, locale="pt-BR")
            page = ctx.new_page()
            sign_in(page, url, email=email, password=password)
            wait_settled(page, 1800)
            dismiss_toasts(page)
            page.wait_for_timeout(300)

            # 01 - Dashboard Principal (KPIs + Cursos mais vendidos)
            p1 = tmp_dir / "01.png"
            page.screenshot(path=str(p1))
            save_jpg(p1, MEDIA_DIR / "01-dashboard.jpg")

            # 02 - Gráficos comparativos (posiciona o card no topo sem cortar legendas)
            heading = page.get_by_text("Comparativo de Despesas e Receitas").first
            heading.evaluate(
                """(el) => {
                  const card = el.closest('div[class*="rounded"]') || el.parentElement;
                  card.scrollIntoView({ block: 'start' });
                  let node = card.parentElement;
                  while (node) {
                    if (node.scrollHeight > node.clientHeight + 20) {
                      node.scrollTop = Math.max(0, node.scrollTop - 24);
                      return;
                    }
                    node = node.parentElement;
                  }
                }"""
            )
            page.wait_for_timeout(1000)
            dismiss_toasts(page)
            p2 = tmp_dir / "02.png"
            page.screenshot(path=str(p2))
            save_jpg(p2, MEDIA_DIR / "02-graficos.jpg")

            # 03 - Módulo de Vendas
            page.locator('a[href="/sales"]').first.click()
            page.wait_for_url("**/sales", timeout=15000)
            wait_settled(page, 1600)
            dismiss_toasts(page)
            p3 = tmp_dir / "03.png"
            page.screenshot(path=str(p3))
            save_jpg(p3, MEDIA_DIR / "03-vendas.jpg")

            # 04 - Módulo de Despesas
            page.locator('a[href="/expenses"]').first.click()
            page.wait_for_url("**/expenses", timeout=15000)
            wait_settled(page, 1600)
            dismiss_toasts(page)
            p4 = tmp_dir / "04.png"
            page.screenshot(path=str(p4))
            save_jpg(p4, MEDIA_DIR / "04-despesas.jpg")

            ctx.close()

            # 2) Gravação do fluxo de interação para o GIF (Dashboard -> Vendas + modal -> Despesas)
            gctx = browser.new_context(
                viewport={"width": 1280, "height": 800},
                locale="pt-BR",
                record_video_dir=str(video_dir),
                record_video_size={"width": 1280, "height": 800},
            )
            gpage = gctx.new_page()
            sign_in(gpage, url, email=email, password=password)
            wait_settled(gpage, 1300)
            dismiss_toasts(gpage)

            # Marca o ponto de início do trecho útil (já no dashboard carregado)
            # Navega para gráficos, depois Vendas + modal, depois Despesas
            gpage.get_by_text("Comparativo de Despesas e Receitas").first.scroll_into_view_if_needed()
            gpage.wait_for_timeout(1200)

            gpage.locator('a[href="/sales"]').first.click()
            gpage.wait_for_url("**/sales", timeout=15000)
            wait_settled(gpage, 900)
            dismiss_toasts(gpage)

            add_btn = gpage.get_by_text("Adicionar Venda").first
            if add_btn.is_visible():
                add_btn.click()
                gpage.wait_for_timeout(1200)
                gpage.keyboard.press("Escape")
                gpage.wait_for_timeout(600)
                close_btn = gpage.locator('button:has-text("Cancelar"), button[aria-label="Close"], button:has-text("×")').first
                if close_btn.is_visible():
                    try:
                        close_btn.click(timeout=2000)
                        gpage.wait_for_timeout(300)
                    except Exception:
                        pass

            gpage.locator('a[href="/expenses"]').first.click()
            gpage.wait_for_url("**/expenses", timeout=15000)
            wait_settled(gpage, 1000)

            video_path = Path(gpage.video.path())
            gctx.close()
            browser.close()

        # Mede duração total para recortar os últimos ~6.2s (trecho mais rico pós-login)
        probe = subprocess.run(
            ["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "default=noprint_wrappers=1:nokey=1", str(video_path)],
            capture_output=True,
            text=True,
            check=True,
        )
        total_dur = float(probe.stdout.strip())
        start_at = max(0.0, total_dur - 6.2)

        gif_out = MEDIA_DIR / "demo-interacao.gif"
        palette_png = tmp_dir / "palette.png"
        vf_base = "fps=10,scale=640:-1:flags=lanczos"

        subprocess.run(
            [
                "ffmpeg", "-y", "-ss", f"{start_at:.2f}", "-t", "6.2", "-i", str(video_path),
                "-vf", f"{vf_base},palettegen=max_colors=128:stats_mode=diff",
                str(palette_png),
            ],
            check=True,
            capture_output=True,
        )
        subprocess.run(
            [
                "ffmpeg", "-y", "-ss", f"{start_at:.2f}", "-t", "6.2", "-i", str(video_path),
                "-i", str(palette_png),
                "-lavfi", f"{vf_base} [x]; [x][1:v] paletteuse=dither=bayer:bayer_scale=3",
                str(gif_out),
            ],
            check=True,
            capture_output=True,
        )

        for name in ["01-dashboard.jpg", "02-graficos.jpg", "03-vendas.jpg", "04-despesas.jpg", "demo-interacao.gif"]:
            fp = MEDIA_DIR / name
            print(f"{name}: {fp.stat().st_size / 1024:.1f} KB")
    finally:
        shutil.rmtree(tmp_dir, ignore_errors=True)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--url", default=DEFAULT_URL)
    parser.add_argument("--email", default=None)
    parser.add_argument("--password", default=None)
    args = parser.parse_args()
    capture(args.url, email=args.email, password=args.password)
