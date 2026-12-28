'use client';
// Contratos que a prefeitura assinou no ano e publicou no PNCP (Portal Nacional de Contratações Públicas).
// Aparece no Resumo; numa cidade ainda sem a lista de gastos, também ocupa a aba Empresas.
import { ExternalLink } from 'lucide-react';
import { useState } from 'react';
import { useDados } from '../Dados';
import { brl, brlCurto, dataCurta, int } from '../format';
import { Cartao, Titulo } from '../ui';

const cnpjFmt = (d: string) => d.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, '$1.$2.$3/$4-$5');

export function SecaoContratos() {
  const { contratosPncp: c } = useDados();
  const [todos, setTodos] = useState(false);
  if (!c?.qtd) return null;
  const lista = todos ? c.maiores : c.maiores.slice(0, 5);
  return (
    <section aria-labelledby="contratos">
      <Titulo id="contratos">Contratos assinados em {c.ano}</Titulo>
      <Cartao as="div">
        <div className="px-4 pb-3 pt-4">
          <p className="num text-[24px] font-extrabold tracking-[-0.02em]">{brl(c.total)}</p>
          <p className="mt-0.5 text-[14px] leading-snug text-suave">
            {int(c.qtd)} {c.qtd === 1 ? 'contrato publicado' : 'contratos publicados'} pela prefeitura no ano. Os maiores:
          </p>
        </div>
        <ul className="divide-y divide-linha border-t border-linha">
          {lista.map((x) => (
            <li key={x.link} className="px-4 py-3">
              <div className="flex items-start justify-between gap-3">
                <p className="min-w-0 text-[14.5px] font-semibold leading-snug">{x.empresa}</p>
                <p className="num shrink-0 text-[14.5px] font-bold">{brlCurto(x.valor)}</p>
              </div>
              {x.objeto && <p className="mt-0.5 line-clamp-2 text-[13.5px] leading-snug text-suave">{x.objeto}</p>}
              <p className="mt-1 text-[12.5px] text-suave">
                {x.assinatura ? `Assinado em ${dataCurta(x.assinatura)}` : 'Data não informada'}{x.fim ? `, vigência até ${dataCurta(x.fim)}` : ''}
              </p>
              <a href={x.link} target="_blank" rel="noopener" className="mt-1 inline-flex min-h-6 items-center gap-1 text-[13px] font-semibold text-marca underline underline-offset-2">
                Ver contrato no PNCP <ExternalLink size={13} aria-hidden />
              </a>
            </li>
          ))}
        </ul>
        {c.maiores.length > 5 && (
          <button type="button" onClick={() => setTodos(!todos)} className="w-full border-t border-linha px-4 py-3 text-[14px] font-semibold text-marca active:bg-slate-50">
            {todos ? 'Mostrar menos' : `Ver os ${c.maiores.length} maiores`}
          </button>
        )}
      </Cartao>
      <p className="mt-2 px-1 text-[12.5px] leading-snug text-suave">
        Valor de cada contrato no momento da assinatura; o que foi pago de fato pode ser diferente. Fonte: Portal Nacional de Contratações Públicas (PNCP).
      </p>
    </section>
  );
}

/** Aba Empresas numa cidade ainda sem a lista de gastos: quem tem contrato com a prefeitura no ano. */
export function EmpresasPorContrato() {
  const { contratosPncp: c } = useDados();
  if (!c?.qtd) return null;
  return (
    <section aria-labelledby="empresas-contrato" className="space-y-3">
      <div>
        <h1 id="empresas-contrato" className="text-[22px] font-extrabold tracking-[-0.01em]">Empresas com contrato</h1>
        <p className="mt-1 text-[15px] leading-snug text-suave">
          {int(c.empresas)} empresas e pessoas assinaram {int(c.qtd)} contratos com a prefeitura em {c.ano}, somando {brl(c.total)}.
          {c.empresas > c.porEmpresa.length ? ` Aqui, as ${c.porEmpresa.length} com mais valor em contrato.` : ''}
          {' '}Quanto cada uma recebeu de fato aparece quando a lista de gastos da prefeitura entrar no site.
        </p>
      </div>
      <Cartao as="div">
        <ol className="divide-y divide-linha">
          {c.porEmpresa.map((e, i) => (
            <li key={e.cnpj ?? `pf-${i}`} className="flex items-center gap-3 px-4 py-3">
              <span className="num w-7 shrink-0 text-[14px] font-bold text-suave">{i + 1}º</span>
              <span className="min-w-0 flex-1">
                <span className="block text-[15px] font-semibold leading-snug">{e.empresa}</span>
                <span className="block text-[13px] text-suave">
                  {e.cnpj ? `CNPJ ${cnpjFmt(e.cnpj)}, ` : ''}{e.qtd} {e.qtd === 1 ? 'contrato' : 'contratos'}
                </span>
                {e.punicoes?.map((z, j) => (
                  <span key={j} className={`mt-1 block text-[12.5px] leading-snug ${z.alcanca ? 'font-semibold text-alerta' : 'text-suave'}`}>
                    No cadastro federal de punidas: {z.categoria.toLowerCase()}{z.orgao ? `, aplicada por ${z.orgao}` : ''}{z.inicio ? `, desde ${dataCurta(z.inicio)}` : ''}.
                    {z.alcanca ? ' Vale também para esta prefeitura.' : ' Vale só para quem puniu.'}
                  </span>
                ))}
              </span>
              <span className="num shrink-0 text-[15px] font-bold">{brlCurto(e.valor)}</span>
            </li>
          ))}
        </ol>
      </Cartao>
      <p className="px-1 text-[12.5px] leading-snug text-suave">
        Valores dos contratos na assinatura. Fontes: Portal Nacional de Contratações Públicas (PNCP); punições: CEIS e CNEP da
        Controladoria-Geral da União. Estar no cadastro não quer dizer que o contrato é irregular.
      </p>
    </section>
  );
}
