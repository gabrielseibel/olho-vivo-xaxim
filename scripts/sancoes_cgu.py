"""Empresas que receberam da prefeitura e estão nos cadastros federais de punidas (CGU).

CEIS: Cadastro de Empresas Inidôneas e Suspensas (proibidas de contratar com o poder público).
CNEP: Cadastro Nacional de Empresas Punidas (Lei Anticorrupção).
Os dois são baixados do Portal da Transparência (arquivo do dia) e cruzados com os CNPJs que aparecem nos
dados do site (public/dados/*/extrato.json). Só empresas: pessoas físicas punidas não entram.

Uso:  python3 scripts/sancoes_cgu.py [--arquivo-ceis X.zip --arquivo-cnep Y.zip]
Grava ingest/cache/sancoes/sancoes.json.
"""
import argparse, csv, io, json, re, sys, tempfile, unicodedata, urllib.request, zipfile
from datetime import date, timedelta
from pathlib import Path

SAIDA = Path('ingest/cache/sancoes/sancoes.json')
URL = 'https://portaldatransparencia.gov.br/download-de-dados/{cad}/{dia}'
FONTE = 'Portal da Transparência do Governo Federal (CGU): CEIS (empresas inidôneas e suspensas) e CNEP (empresas punidas)'
UA = {'User-Agent': 'olho-vivo (projeto civico; github.com/gabrielseibel)'}
CNPJ = re.compile(r'\b(\d{2})\.(\d{3})\.(\d{3})/(\d{4})-(\d{2})\b')


def sem_acento(s):
    return unicodedata.normalize('NFKD', s or '').encode('ascii', 'ignore').decode().upper().strip()


def baixar(cad):
    for atras in range(0, 8):
        dia = (date.today() - timedelta(days=atras)).strftime('%Y%m%d')
        try:
            tmp = tempfile.NamedTemporaryFile(suffix='.zip', delete=False)
            with urllib.request.urlopen(urllib.request.Request(URL.format(cad=cad, dia=dia), headers=UA), timeout=300) as r:
                tmp.write(r.read())
            tmp.close()
            zipfile.ZipFile(tmp.name).namelist()
            print(f'  {cad.upper()}: arquivo de {dia}')
            return tmp.name, dia
        except Exception as e:  # noqa: BLE001
            print(f'  {cad.upper()} {dia}: {type(e).__name__}', file=sys.stderr)
    raise RuntimeError(f'{cad}: nenhum arquivo dos últimos 8 dias')


def linhas(caminho):
    z = zipfile.ZipFile(caminho)
    nome = next(n for n in z.namelist() if n.lower().endswith('.csv'))
    bruto = z.read(nome)
    for cod in ('utf-8-sig', 'latin-1'):
        try:
            texto = bruto.decode(cod)
            break
        except UnicodeDecodeError:
            continue
    for r in csv.DictReader(io.StringIO(texto), delimiter=';'):
        yield {sem_acento(k): (v or '').strip() for k, v in r.items() if k}


def campo(r, *partes):
    for k, v in r.items():
        if all(p in k for p in partes):
            return v
    return ''


def data_iso(s):
    m = re.match(r'(\d{2})/(\d{2})/(\d{4})', s or '')
    return f'{m.group(3)}-{m.group(2)}-{m.group(1)}' if m else None


def cnpjs_do_site():
    achados = set()
    for f in Path('public/dados').glob('*/extrato.json'):
        t = f.read_text()
        for m in CNPJ.finditer(t):
            achados.add(''.join(m.groups()))
        # Betha: o portal mascara o CNPJ e o site guarda só a raiz (8 dígitos)
        for m in re.finditer(r'"R(\d{8})"', t):
            achados.add(m.group(1))
    # empresas com contrato publicado no PNCP (scripts/pncp.py), mesmo sem a lista de gastos
    for f in Path('ingest/cache/pncp').glob('contratos-*.json'):
        for c in json.loads(f.read_text()).get('contratos', []):
            d = re.sub(r'\D', '', c.get('fornecedor') or '')
            if len(d) == 14:
                achados.add(d)
    return achados


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--arquivo-ceis')
    ap.add_argument('--arquivo-cnep')
    a = ap.parse_args()
    nossos = cnpjs_do_site()
    print(f'{len(nossos)} CNPJs nos dados do site')
    empresas, dias = {}, {}
    for cad, arq in (('ceis', a.arquivo_ceis), ('cnep', a.arquivo_cnep)):
        caminho, dia = (arq, 'local') if arq else baixar(cad)
        dias[cad.upper()] = dia
        n = 0
        for r in linhas(caminho):
            doc = re.sub(r'\D', '', campo(r, 'CPF OU CNPJ'))
            if len(doc) != 14 or (doc not in nossos and doc[:8] not in nossos):
                continue
            n += 1
            empresas.setdefault(doc, []).append({
                'cadastro': cad.upper(),
                'nome': campo(r, 'RAZAO SOCIAL') or campo(r, 'NOME DO SANCIONADO'),
                'categoria': campo(r, 'CATEGORIA DA SANCAO'),
                'inicio': data_iso(campo(r, 'DATA INICIO SANCAO')),
                'fim': data_iso(campo(r, 'DATA FINAL SANCAO')),
                'orgao': r.get('ORGAO SANCIONADOR', ''),
                'uf': campo(r, 'UF ORGAO SANCIONADOR'),
                'esfera': campo(r, 'ESFERA ORGAO SANCIONADOR'),
                'processo': campo(r, 'NUMERO DO PROCESSO'),
                'fundamentacao': campo(r, 'FUNDAMENTACAO LEGAL'),
                'abrangencia': campo(r, 'ABRANGENCIA'),
                'valorMulta': campo(r, 'VALOR DA MULTA') or None,
            })
        print(f'  {cad.upper()}: {n} registros de empresas que aparecem no site')
    SAIDA.parent.mkdir(parents=True, exist_ok=True)
    SAIDA.write_text(json.dumps({'fonte': FONTE, 'baixadoEm': date.today().isoformat(), 'arquivos': dias,
                                 'empresas': empresas}, ensure_ascii=False, indent=1))
    print(f'✔ {len(empresas)} empresas do site em cadastro de punidas')


if __name__ == '__main__':
    main()
