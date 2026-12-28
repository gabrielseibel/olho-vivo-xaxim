// Configuração central. Tudo que pode variar fica em variáveis de ambiente.

const env = (k: string, d = '') => (process.env[k] ?? d).trim();

export const MUNICIPIO = {
  nome: 'Xaxim',
  uf: 'SC',
  ibge: '4219705',
  // Censo 2022 (IBGE).
  populacao: 31918,
  // CNPJ do Município (a folha é lançada em nome dele, sem nome de servidor).
  cnpj: env('MUNICIPIO_CNPJ', '82854670000130'),
  fontePopulacao: 'IBGE, Censo 2022',
};

// Limites de dispensa por valor (Lei 14.133, art. 75, I e II), atualizados todo ano por decreto.
// 2027: conferir o decreto publicado no fim de dezembro/2026 e acrescentar aqui.
export const LIMITES_DISPENSA: Record<number, { obras: number; compras: number; fonte: string }> = {
  2025: { obras: 125451.15, compras: 62725.59, fonte: 'Decreto 12.343/2024' },
  2026: { obras: 130984.2, compras: 65492.11, fonte: 'Decreto 12.807/2025' },
};
export function limitesDoAno(ano: number) {
  const anos = Object.keys(LIMITES_DISPENSA).map(Number).sort((a, b) => a - b);
  const ref = anos.filter((a) => a <= ano).pop() ?? anos[0];
  return { ano: ref, ...LIMITES_DISPENSA[ref] };
}

export const SYS523 = {
  // Xaxim não usa o sys523: o portal da prefeitura é o da Betha, que recusa acesso de servidores (403). Os gastos
  // entram pelos arquivos de "Dados abertos" baixados num navegador comum; sem eles os arquivos de gastos ficam vazios
  // (ingest/cache/sys523/) e o site mostra receitas, contas, contratos e emendas.
  base: env('SYS523_BASE', ''),
  // Documentação oficial: "No máximo uma chamada a cada 60 segundos".
  intervaloMs: Number(env('SYS523_INTERVALO_MS', '61000')),
  timeoutMs: Number(env('SYS523_TIMEOUT_MS', '120000')),
  tentativas: Number(env('SYS523_TENTATIVAS', '4')),
  // Se o servidor :8181 não envia a cadeia completa do certificado, salve a
  // cadeia (intermediário) num .pem e aponte aqui. Não desligue a verificação TLS.
  caFile: env('SYS523_CA_FILE'),
  // Na conversão do Pronim, a Prefeitura é a entidade 1.
  entidades: env('SYS523_ENTIDADES', '1').split(',').filter(Boolean).map(Number),
};

// Portal da Transparência da Betha (Xaxim)
const BETHA = 'https://transparencia.betha.cloud/#/L1niZlmzy01EaubW0zh5WA==';
export const LINKS = {
  portal: BETHA,
  despesas: BETHA,
  licitacoes: 'https://pncp.gov.br/app/editais?q=&pagina=1&orgaos=82854670000130',
  dadosAbertos: `${BETHA}/dados-abertos`,
  apiEmpenho: '',
  servidores: BETHA,
};

export const TCE = {
  // Xaxim é de SC: o TCE-RS não se aplica. Fica vazio.
  empenhosCsvUrl: env('TCE_EMPENHOS_CSV_URL'),
  contratosJsonUrl: env('TCE_CONTRATOS_URL'),
  // Código do órgão no TCE-RS (texto original indicava PM 48600 — confirmar no portal do TCE).
  codigoOrgao: env('TCE_CODIGO_ORGAO', '48600'),
};

export const CNPJ_API = {
  base: env('CNPJ_API_BASE', 'https://brasilapi.com.br/api/cnpj/v1'),
  // Fica no repositório (dados cadastrais públicos de empresas) para não repetir consultas todo dia.
  cacheArquivo: env('CNPJ_CACHE_FILE', 'ingest/cache/cnpj.json'),
  intervaloMs: Number(env('CNPJ_API_INTERVALO_MS', '400')),
};

export const DB = {
  url: env('DATABASE_URL'), // string de conexão do Supabase (Settings → Database), role postgres/service
};

export const CACHE_DIR = env('INGEST_CACHE_DIR', 'ingest/.cache');

// Regras de alerta — limiares em um lugar só.
export const REGRAS = {
  comprasSeguidas: { janelaDias: 30, minCompras: 3 },
  empresaRecente: { diasMax: 180, minValor: 10000 }, // abaixo disso é ruído (e costuma ser MEI de pessoa comum)
  aditivos: { limitePct: 25, limiteReformaPct: 50 },  // Lei 14.133, art. 125
  precoUnitario: { acimaPct: 20, minCompras: 3 },
  concentracao: { minPct: 60, minValor: 100000 },
  semLicitacaoAltoValor: { usarLimiteCompras: true },
};
