# Como regenerar a mídia do README

Scripts para recriar o banner, as capturas de tela e o GIF de demonstração em `docs/media/`.

## Pré-requisitos

- Python 3 com `pillow` e `playwright` (`playwright install chromium`)
- `ffmpeg` disponível no `PATH`

## Comandos

A partir da raiz do repositório:

```bash
# Gera docs/media/banner.jpg (1200x340) e atualiza docs/media/_build/palette.json
python docs/media/_build/make_banner.py

# Captura 01-dashboard.jpg .. 04-despesas.jpg e gera demo-interacao.gif
python docs/media/_build/capture_media.py
```

Para capturar do ambiente local completo (`DEMO_MODE=false`) em vez da demo em produção, informe `--url http://localhost:5173 --email john.doe@gmail.com --password 12345678`.
