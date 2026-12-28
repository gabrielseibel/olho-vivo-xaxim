// Contratos da prefeitura publicados no PNCP (scripts/pncp.py → ingest/cache/pncp/contratos-AAAA.json).
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { limparDescricao, nomeEmpresa } from './normalize';
import { alcanca, orgaoLegivel } from './rules';
import { lerSancoes } from './sancoes';

export const DIR_PNCP = 'ingest/cache/pncp';

export interface ContratoPncpRaw {
  controle: string | null;
  ano: number;
  sequencial: number;
  numero: string | null;
  processo: string | null;
  tipo: string | null;
  objeto: string | null;
  fornecedor: string;          // CNPJ só com dígitos (CPF já mascarado)
  pf: boolean;
  nomeFornecedor: string | null;
  valorGlobal: number | null;
  valorInicial: number | null;
  assinatura: string | null;
  vigenciaInicio: string | null;
  vigenciaFim: string | null;
  receita?: boolean | null;
}

export interface ContratoPncp {
  numero: string;
  objeto: string;
  assinatura: string | null;
  fim: string | null;
  valor: number;
  link: string;
}

let cache: { orgao: string; lista: ContratoPncpRaw[] } | null = null;

export function lerContratosPncp(dir = DIR_PNCP): { orgao: string; lista: ContratoPncpRaw[] } {
  if (cache) return cache;
  const lista: ContratoPncpRaw[] = [];
  let orgao = '';
  if (existsSync(dir)) {
    for (const f of readdirSync(dir).filter((x) => /^contratos-\d{4}\.json$/.test(x)).sort()) {
      try {
        const j = JSON.parse(readFileSync(`${dir}/${f}`, 'utf8')) as { orgao: string; contratos: ContratoPncpRaw[] };
        orgao = j.orgao || orgao;
        lista.push(...(j.contratos ?? []));
      } catch { /* arquivo com problema: segue sem ele */ }
    }
  }
  cache = { orgao, lista };
  return cache;
}

/** Nome da empresa segundo o PNCP (para quando o cadastro de CNPJ não respondeu). */
export function nomesPncp(): Map<string, string> {
  const m = new Map<string, string>();
  for (const c of lerContratosPncp().lista) if (!c.pf && c.nomeFornecedor && /^\d{14}$/.test(c.fornecedor)) m.set(c.fornecedor, c.nomeFornecedor);
  return m;
}

/** Contratos de uma empresa que valiam no ano (assinados até o fim do ano e ainda vigentes no começo dele). */
export function contratosDoAno(ano: number): Map<string, ContratoPncp[]> {
  const { orgao, lista } = lerContratosPncp();
  const ini = `${ano}-01-01`, fim = `${ano}-12-31`;
  const m = new Map<string, ContratoPncp[]>();
  for (const c of lista) {
    if (c.pf || c.receita || !/^\d{14}$/.test(c.fornecedor)) continue;
    const assinado = c.assinatura ?? c.vigenciaInicio;
    if (assinado && assinado > fim) continue;
    if (!(assinado?.startsWith(String(ano)) || (c.vigenciaFim && c.vigenciaFim >= ini))) continue;
    const objeto = limparDescricao(c.objeto ?? '').slice(0, 220);
    const x: ContratoPncp = {
      numero: c.numero || `${c.sequencial}/${c.ano}`,
      objeto,
      assinatura: assinado,
      fim: c.vigenciaFim,
      valor: Math.round((c.valorGlobal ?? c.valorInicial ?? 0) * 100) / 100,
      link: `https://pncp.gov.br/app/contratos/${orgao}/${c.ano}/${c.sequencial}`,
    };
    m.set(c.fornecedor, [...(m.get(c.fornecedor) ?? []), x]);
  }
  for (const l of m.values()) l.sort((a, b) => (b.assinatura ?? '').localeCompare(a.assinatura ?? ''));
  return m;
}

/** Contratos assinados no ano (para a seção "Contratos assinados" e, sem lista de gastos, para a aba Empresas). */
export function resumoContratosPncp(ano: number): ContratosPncp | null {
  const { orgao, lista } = lerContratosPncp();
  const doAno = lista.filter((c) => !c.receita && (c.assinatura ?? c.vigenciaInicio ?? '').startsWith(String(ano)));
  if (!doAno.length) return null;
  const valor = (c: ContratoPncpRaw) => Math.round((c.valorGlobal ?? c.valorInicial ?? 0) * 100) / 100;
  const empresa = (c: ContratoPncpRaw) => (c.pf ? 'Pessoa física' : nomeEmpresa(c.nomeFornecedor ?? '') || 'Empresa não informada');
  const link = (c: ContratoPncpRaw) => `https://pncp.gov.br/app/contratos/${(c.controle ?? '').split('-')[0] || orgao}/${c.ano}/${c.sequencial}`;
  const porEmpresa = new Map<string, ContratosPncp['porEmpresa'][number]>();
  const sancoes = lerSancoes();
  for (const c of doAno) {
    const k = c.pf ? 'pf' : c.fornecedor;
    const pun = c.pf ? undefined : sancoes.get(c.fornecedor)?.filter((z) => !z.fim || z.fim >= `${ano}-01-01`)
      .map((z) => ({ categoria: z.categoria, orgao: orgaoLegivel(z.orgao), inicio: z.inicio, fim: z.fim, alcanca: alcanca(z) }));
    const x = porEmpresa.get(k) ?? { empresa: empresa(c), cnpj: c.pf ? null : c.fornecedor, valor: 0, qtd: 0, ...(pun?.length ? { punicoes: pun } : {}) };
    x.valor = Math.round((x.valor + valor(c)) * 100) / 100;
    x.qtd++;
    porEmpresa.set(k, x);
  }
  return {
    ano,
    qtd: doAno.length,
    empresas: porEmpresa.size,
    total: Math.round(doAno.reduce((t, c) => t + valor(c), 0) * 100) / 100,
    maiores: [...doAno].sort((a, b) => valor(b) - valor(a)).slice(0, 30).map((c) => ({
      empresa: empresa(c), cnpj: c.pf ? null : c.fornecedor, objeto: limparDescricao(c.objeto ?? '').slice(0, 220),
      valor: valor(c), assinatura: c.assinatura ?? c.vigenciaInicio, fim: c.vigenciaFim, link: link(c),
    })),
    porEmpresa: [...porEmpresa.values()].sort((a, b) => b.valor - a.valor).slice(0, 100),
  };
}

export interface ContratosPncp {
  ano: number;
  qtd: number;
  empresas: number;
  total: number;
  maiores: { empresa: string; cnpj: string | null; objeto: string; valor: number; assinatura: string | null; fim: string | null; link: string }[];
  porEmpresa: { empresa: string; cnpj: string | null; valor: number; qtd: number; punicoes?: { categoria: string; orgao: string; inicio: string | null; fim: string | null; alcanca: boolean }[] }[];
}
