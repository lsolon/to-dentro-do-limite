#!/usr/bin/env bash
# Prepara a VPS para servir o Tô Dentro do Limite em
# https://approutinetech.com.br/todentrodolimite/
#
# Uso (dentro da VPS):  bash instalar-na-vps.sh
# Pode rodar de novo sem problema: o que já existe é mantido.
#
# O que faz:
#   1. cria /var/www/todentrodolimite (dono: ubuntu, para o deploy do GitHub)
#   2. grava os blocos do Nginx em /etc/nginx/snippets/todentrodolimite.conf
#   3. inclui esse arquivo no server HTTPS de approutinetech.com.br (com backup)
#   4. testa o Nginx; se o teste falhar, desfaz a alteração e não recarrega
set -euo pipefail

DOMINIO="approutinetech.com.br"
PASTA="/var/www/todentrodolimite"
SNIPPET="/etc/nginx/snippets/todentrodolimite.conf"
INCLUDE_LINE="include snippets/todentrodolimite.conf;"

echo "==> 1/4 Pasta do app"
sudo mkdir -p "$PASTA"
sudo chown -R ubuntu:ubuntu "$PASTA"
if [ ! -f "$PASTA/index.html" ]; then
  cat > "$PASTA/index.html" <<'HTML'
<!doctype html><meta charset="utf-8"><title>Tô Dentro do Limite</title>
<p style="font-family:sans-serif">Tô Dentro do Limite — publicação em andamento.</p>
HTML
fi

echo "==> 2/4 Blocos do Nginx em $SNIPPET"
sudo mkdir -p /etc/nginx/snippets
sudo tee "$SNIPPET" >/dev/null <<'NGINX'
# Tô Dentro do Limite — https://approutinetech.com.br/todentrodolimite/
location = /todentrodolimite {
    return 301 /todentrodolimite/;
}
location = /todentrodolimite/sw.js {
    alias /var/www/todentrodolimite/sw.js;
    add_header Cache-Control "no-cache, no-store, must-revalidate";
}
location = /todentrodolimite/manifest.webmanifest {
    alias /var/www/todentrodolimite/manifest.webmanifest;
    default_type application/manifest+json;
    add_header Cache-Control "no-cache";
}
location ^~ /todentrodolimite/assets/ {
    alias /var/www/todentrodolimite/assets/;
    add_header Cache-Control "public, max-age=31536000, immutable";
}
location ^~ /todentrodolimite/ {
    alias /var/www/todentrodolimite/;
    index index.html;
    try_files $uri $uri/ /todentrodolimite/index.html;
    add_header Cache-Control "no-cache";
}
NGINX

echo "==> 3/4 Incluindo no server HTTPS de $DOMINIO"
ARQUIVO=$(sudo python3 - "$DOMINIO" "$INCLUDE_LINE" <<'PY'
import glob, os, re, sys
dominio, include_line = sys.argv[1], sys.argv[2]

def server_blocks(text):
    # devolve (inicio, fim) de cada bloco "server { ... }" de primeiro nível
    out = []
    for m in re.finditer(r'(?m)^\s*server\s*\{', text):
        depth, i = 0, m.end() - 1
        while i < len(text):
            c = text[i]
            if c == '#':
                i = text.find('\n', i)
                if i == -1:
                    break
                continue
            if c == '{':
                depth += 1
            elif c == '}':
                depth -= 1
                if depth == 0:
                    out.append((m.start(), i + 1))
                    break
            i += 1
    return out

achados = []
for link in sorted(glob.glob('/etc/nginx/sites-enabled/*')):
    real = os.path.realpath(link)
    texto = open(real, encoding='utf-8').read()
    for ini, fim in server_blocks(texto):
        bloco = texto[ini:fim]
        nomes = re.search(r'(?m)^\s*server_name\s+([^;]+);', bloco)
        if not nomes or dominio not in nomes.group(1).split():
            continue
        if not re.search(r'(?m)^\s*listen\s+[^;]*443', bloco):
            continue
        achados.append((real, ini, fim, nomes))

if len(achados) != 1:
    sys.stderr.write(f'ERRO: esperava 1 server HTTPS para {dominio}, achei {len(achados)}.\n')
    for a in achados:
        sys.stderr.write(f'  - {a[0]}\n')
    sys.exit(1)

real, ini, fim, nomes = achados[0]
texto = open(real, encoding='utf-8').read()
if include_line in texto[ini:fim]:
    print(real + ' JA_INCLUIDO')
    sys.exit(0)

pos = ini + nomes.end()
novo = texto[:pos] + '\n\n    # Tô Dentro do Limite (/todentrodolimite/)\n    ' + include_line + texto[pos:]
open(real + '.bak-todentrodolimite', 'w', encoding='utf-8').write(texto)
open(real, 'w', encoding='utf-8').write(novo)
print(real)
PY
)
echo "    arquivo: $ARQUIVO"

echo "==> 4/4 Testando o Nginx"
CONF="${ARQUIVO% JA_INCLUIDO}"
if sudo nginx -t; then
  sudo systemctl reload nginx
  echo
  echo "Pronto. Teste: curl -I https://$DOMINIO/todentrodolimite/"
else
  if [ -f "$CONF.bak-todentrodolimite" ] && [[ "$ARQUIVO" != *JA_INCLUIDO ]]; then
    sudo cp "$CONF.bak-todentrodolimite" "$CONF"
    echo "O teste do Nginx falhou. Alteração desfeita; nada foi recarregado." >&2
  fi
  exit 1
fi
