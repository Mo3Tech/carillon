#!/bin/bash
# Planche-contact : tests/sheet.sh dossier sortie.png vue1 vue2 ... (3 par ligne)
cd "$1" || exit 1; out=$2; shift 2; n=$#; i=0; in=(); f=""; l=""
for v in "$@"; do in+=(-i "$v.png"); f+="[$i]scale=800:450[v$i];"; l+="$([ $i -gt 0 ] && echo '|')$((i % 3 * 800))_$((i / 3 * 450))"; i=$((i + 1)); done
for ((k = 0; k < n; k++)); do f+="[v$k]"; done
ffmpeg -v error -y "${in[@]}" -filter_complex "${f}xstack=inputs=$n:layout=$l:fill=black" -frames:v 1 "$out"
