#!/bin/sh
# Optimiert die Blender-Exporte (modelle-quelle/) für das Spiel (public/modelle/): Meshopt-Kompression, WebP-Texturen
set -e
for f in modelle-quelle/*.glb; do
  n=$(basename "$f")
  case "$n" in
    sessel.glb|chip.glb|karte.glb|kugel.glb|dealerbutton.glb) extra="--join true --flatten true" ;;
    *) extra="--join false --flatten false" ;;
  esac
  npx gltf-transform optimize "$f" "public/modelle/$n" --compress meshopt --texture-compress webp --texture-size 1024 --simplify false --instance false --palette false --prune-attributes false --prune-solid-textures false $extra >/dev/null
done
