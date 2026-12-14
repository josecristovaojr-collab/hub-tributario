const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');

const K = new Function(readFileSync(join(__dirname, '../kanban-modelo.js'), 'utf8') + '\nreturn Kanban;')();
const agora = '2026-12-14T02:30:00Z';
const etiquetas = [];
const antiga = { id: 'original', texto: 'Parecer', categoria: 'Projetos', descricao: 'https://example.com/fonte',
  vencimento: '2026-12-16', etapa: 'fazendo', urgente: true };
const [migrada] = K.migrar([antiga], etiquetas, agora);
assert.equal(migrada.id, antiga.id);
assert.equal(migrada.descricao, antiga.descricao);
assert.equal(migrada.links[0], antiga.descricao);
assert.equal(etiquetas.find(e => e.id === migrada.etiquetas[0]).nome, 'Projetos');
assert.deepEqual(K.migrar([migrada], etiquetas, agora), [migrada]);
assert.throws(() => K.migrar([antiga, antiga], etiquetas));
assert.equal(K.colunas.length, 5);
assert.equal(K.dia(new Date(agora)), '2026-12-13');
assert.equal(K.somar('2026-12-30', 7), '2027-01-06');

const focada = K.alterar(migrada, { foco: true }, undefined, agora);
const concluida = K.alterar(focada, { etapa: 'concluido' }, undefined, agora);
assert.equal(concluida.concluidaEm, agora);
assert.equal(concluida.foco, true);
assert.equal(K.corresponde(concluida, 'foco', '2026-12-13'), false);
assert.equal(K.corresponde(concluida, 'urgente', '2026-12-13'), false);
const reaberta = K.alterar(concluida, { etapa: 'a-fazer' }, undefined, agora);
assert.equal(reaberta.concluidaEm, null);
assert.equal(reaberta.vencimento, antiga.vencimento);
assert.deepEqual(reaberta.etiquetas, migrada.etiquetas);
assert.match(reaberta.historico.at(-1).evento, /reaberta/i);
assert.equal(K.corresponde(focada, 'semana', '2026-12-13'), true);
assert.equal(K.corresponde({ ...focada, vencimento: '2026-12-13' }, 'semana', '2026-12-13'), false);
assert.ok(K.comparar(focada, { ...focada, vencimento: '', urgente: true }) < 0);
assert.ok(K.comparar(focada, { ...focada, urgente: false }) < 0);

const texto = `FAMATO
- Revisar projeto de lei sobre diferimento do IBS e da CBS — urgente, amanhã.
- Conferir alterações da LC 214/2025.
  Consultar o texto consolidado e identificar os dispositivos modificados.

ADVOCACIA
- Elaborar parecer sobre contrato de parceria rural — dia 20.
- Retornar mensagem do cliente — foco de hoje.

VIDA
- Agendar revisão do veículo.`;
const previa = K.interpretar(texto, etiquetas, 'a-fazer', '2026-12-13');
assert.equal(previa.length, 5);
assert.equal(previa[0].urgente, true);
assert.equal(previa[0].vencimento, '2026-12-14');
assert.match(previa[1].descricao, /Consultar/);
assert.equal(previa[1].vencimento, '');
assert.equal(previa[2].vencimento, '2026-12-20');
assert.match(previa[2].aviso, /Confirme o mês/);
assert.equal(previa[3].foco, true);
assert.equal(previa[3].vencimento, '');
assert.equal(previa[4].etiquetas.length, 1);
const [extra] = K.interpretar('FAMATO — Revisar #VIDA #ProjetoNovo\n  - [x] Conferir https://example.com/link_(x)',
  etiquetas, 'a-fazer', '2026-12-13');
assert.equal(extra.etiquetas.length, 2);
assert.deepEqual(extra.sugeridas, ['ProjetoNovo']);
assert.equal(extra.checklist[0].feita, true);
assert.equal(extra.links[0], 'https://example.com/link_(x)');
assert.match(K.prazo('agendar 31/02', '2026-12-13').aviso, /inválida/i);
assert.equal(K.prazo('depois de amanhã', '2026-12-13').data, '2026-12-15');
assert.equal(K.prazo('próxima sexta-feira', '2026-12-13').data, '2026-12-18');
console.log('Testes automatizados do Kanban passaram.');
