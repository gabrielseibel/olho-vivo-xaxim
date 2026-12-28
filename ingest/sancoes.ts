// Empresas em cadastros federais de punidas (CEIS e CNEP, da CGU), cruzadas com os CNPJs do site por
// scripts/sancoes_cgu.py e gravadas em ingest/cache/sancoes/sancoes.json.
import { existsSync, readFileSync } from 'node:fs';

export const ARQ_SANCOES = 'ingest/cache/sancoes/sancoes.json';

export interface Sancao {
  cadastro: 'CEIS' | 'CNEP';
  nome: string;
  categoria: string;
  inicio: string | null;
  fim: string | null;
  orgao: string;
  uf: string;
  esfera: string;
  processo: string;
  fundamentacao: string;
  abrangencia: string;
}

export function lerSancoes(arquivo = ARQ_SANCOES): Map<string, Sancao[]> {
  if (!existsSync(arquivo)) return new Map();
  try {
    const j = JSON.parse(readFileSync(arquivo, 'utf8')) as { empresas?: Record<string, Sancao[]> };
    return new Map(Object.entries(j.empresas ?? {}));
  } catch {
    return new Map();
  }
}

/**
 * Punições de um credor. Na Betha o portal mascara o CNPJ e o credor fica com a raiz ("R12345678"): aí valem as
 * punições de qualquer CNPJ com a mesma raiz (a punição é da empresa, matriz e filiais).
 */
export function porCredor<T>(m: Map<string, T[]>, doc: string | null | undefined): T[] | undefined {
  if (!doc) return undefined;
  const raiz = /^R(\d{8})$/.exec(doc)?.[1];
  if (!raiz) return m.get(doc);
  const lista = [...m.entries()].filter(([k]) => k.startsWith(raiz)).flatMap(([, v]) => v);
  return lista.length ? lista : undefined;
}
