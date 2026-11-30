#!/usr/bin/env bash
# Descarga las bibliotecas de terceros que el visor usaba desde CDN y las deja
# en vendor/, para que el despliegue de EduTicTac no contacte con jsDelivr ni unpkg.
# Uso: scripts/fetch-vendor.sh  (las versiones están fijadas abajo)
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
DEST="$ROOT/vendor"
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT

PACKAGES=(
  "fflate@0.8.2"
  "pdfjs-dist@3.11.174"
  "jszip@3.10.1"
  "docx-preview@0.3.3"
  "marked@12.0.2"
  "katex@0.16.11"
  "h5p-standalone@3.8.0"
)

fetch_pkg() {
  local spec="$1" name="${1%@*}" version="${1##*@}"
  local base="${name##*/}"
  local url="https://registry.npmjs.org/${name}/-/${base}-${version}.tgz"
  mkdir -p "$TMP/$name"
  curl -fsSL "$url" -o "$TMP/$name.tgz"
  tar xzf "$TMP/$name.tgz" -C "$TMP/$name"
  echo "$TMP/$name/package"
}

rm -rf "$DEST"
mkdir -p "$DEST"

for spec in "${PACKAGES[@]}"; do
  name="${spec%@*}"
  src="$(fetch_pkg "$spec")"
  out="$DEST/$name"
  mkdir -p "$out"
  case "$name" in
    fflate)
      cp "$src/umd/index.js" "$out/index.js" ;;
    pdfjs-dist)
      cp "$src/build/pdf.min.js" "$src/build/pdf.worker.min.js" "$out/" ;;
    jszip)
      cp "$src/dist/jszip.min.js" "$out/" ;;
    docx-preview)
      cp "$src/dist/docx-preview.min.js" "$out/" ;;
    marked)
      cp "$src/marked.min.js" "$out/" ;;
    katex)
      cp "$src/dist/katex.min.css" "$src/dist/katex.min.js" "$out/"
      mkdir -p "$out/contrib" "$out/fonts"
      cp "$src/dist/contrib/auto-render.min.js" "$out/contrib/"
      cp "$src"/dist/fonts/*.woff2 "$out/fonts/" ;;
    h5p-standalone)
      cp -r "$src/dist/." "$out/" ;;
  esac
  cp "$src/LICENSE"* "$out/" 2>/dev/null || true
  echo "$spec" > "$out/VERSION"
done

# Tipografías de la interfaz (OFL), antes cargadas de Google Fonts.
FONTS="$DEST/fonts"
mkdir -p "$FONTS"
CSS_URL='https://fonts.googleapis.com/css2?family=Libre+Franklin:wght@400;600;800&family=Spectral:wght@400;600&display=swap'
UA='Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36'
curl -fsSL -A "$UA" "$CSS_URL" -o "$TMP/fonts.css"
# Solo los subconjuntos latin y latin-ext, que cubren los nueve idiomas del visor.
python3 -I - "$TMP/fonts.css" "$FONTS" <<'PY'
import re, sys, urllib.request, pathlib
css = open(sys.argv[1], encoding="utf-8").read()
dest = pathlib.Path(sys.argv[2])
out = []
for comment, block in re.findall(r"/\* ([a-z-]+) \*/\s*(@font-face \{.*?\})", css, re.S):
    if comment not in ("latin", "latin-ext"):
        continue
    url = re.search(r"url\((https://[^)]+\.woff2)\)", block).group(1)
    family = re.search(r"font-family: '([^']+)'", block).group(1).replace(" ", "")
    weight = re.search(r"font-weight: (\d+)", block).group(1)
    fname = f"{family}-{weight}-{comment}.woff2"
    with urllib.request.urlopen(url) as r:
        (dest / fname).write_bytes(r.read())
    out.append(f"/* {comment} */\n" + block.replace(url, fname))
(dest / "fonts.css").write_text("\n".join(out) + "\n", encoding="utf-8")
print(f"{len(out)} tipografías")
PY

du -sh "$DEST"
