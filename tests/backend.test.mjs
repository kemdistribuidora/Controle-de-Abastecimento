import test from 'node:test';
import assert from 'node:assert/strict';
import { criarContexto, criarAbaFalsa, dadosValidos } from './helpers/mockGas.mjs';

const postar = (ctx, corpo) => JSON.parse(ctx.doPost({ postData: { contents: corpo } })._texto);

test('doGet responde que o back-end está ativo', () => {
  const ctx = criarContexto();
  assert.equal(JSON.parse(ctx.doGet()._texto).sucesso, true);
});

test('doPost grava cabeçalhos e uma linha com os valores convertidos', () => {
  const aba = criarAbaFalsa();
  const ctx = criarContexto({ aba });
  const resposta = postar(ctx, JSON.stringify(dadosValidos()));

  assert.equal(resposta.sucesso, true, resposta.mensagem);
  assert.equal(aba._grid.get(1)[0], 'REGISTRADO EM');
  assert.equal(aba._grid.get(1).length, 12);

  const linha = aba._grid.get(2);
  assert.ok(linha[0] instanceof Date);
  assert.equal(linha[1].getDate(), 11);
  assert.equal(linha[2], 'ABC1D23');
  assert.equal(linha[3], 'João');
  assert.equal(linha[4], 125430);
  assert.equal(linha[5], 'Gasolina Comum');
  assert.equal(linha[6], 45.32);
  assert.equal(linha[7], 280);
  assert.equal(linha[8], 6.178);
  assert.equal(linha[9], 'Sim');
  assert.equal(linha[10], 'Posto Central / Goiânia');
  assert.equal(linha[11], '');
});

test('doPost aceita o formato payload=<json> (form-urlencoded)', () => {
  const aba = criarAbaFalsa();
  const ctx = criarContexto({ aba });
  const corpo = 'payload=' + encodeURIComponent(JSON.stringify(dadosValidos()));
  assert.equal(postar(ctx, corpo).sucesso, true);
  assert.equal(aba._grid.get(2)[2], 'ABC1D23');
});

test('novo registro vai para a linha após o último preenchido', () => {
  const aba = criarAbaFalsa({ existente: [['REGISTRADO EM'], ['x'], ['y']] });
  const ctx = criarContexto({ aba });
  postar(ctx, JSON.stringify(dadosValidos()));
  assert.equal(aba._grid.get(4)[2], 'ABC1D23');
});

test('cria a aba quando ela não existe', () => {
  const ctx = criarContexto({ abas: [criarAbaFalsa({ nome: 'Outra' })] });
  assert.equal(postar(ctx, JSON.stringify(dadosValidos())).sucesso, true);
  assert.equal(ctx._abasInseridas.length, 1);
  assert.equal(ctx._abasInseridas[0].getName(), 'ControleAbastecimento');
});

test('salva o comprovante no Drive e grava o link', () => {
  const aba = criarAbaFalsa();
  const ctx = criarContexto({ aba });
  const dados = dadosValidos({
    anexoNome: 'cupom.jpg',
    anexoTipo: 'image/jpeg',
    anexoBase64: Buffer.from('imagem').toString('base64')
  });

  assert.equal(postar(ctx, JSON.stringify(dados)).sucesso, true);
  assert.equal(ctx._arquivosCriados.length, 1);
  assert.equal(ctx._arquivosCriados[0].nome, '2026-12-11 - ABC1D23 - cupom.jpg');
  assert.match(aba._grid.get(2)[11], /^https:\/\/drive\.google\.com\/file\//);
});

test('rejeita anexo que não é imagem nem PDF', () => {
  const ctx = criarContexto();
  const dados = dadosValidos({ anexoNome: 'x.exe', anexoTipo: 'application/x-msdownload', anexoBase64: 'AAAA' });
  const resposta = postar(ctx, JSON.stringify(dados));
  assert.equal(resposta.sucesso, false);
  assert.match(resposta.mensagem, /imagem ou PDF/);
});

const casosInvalidos = [
  ['sem placa', { placa: '' }, /placa/],
  ['sem motorista', { motorista: ' ' }, /motorista/],
  ['combustível fora da lista', { combustivel: 'Diesel' }, /combustível/],
  ['tanque cheio inválido', { tanqueCheio: 'Talvez' }, /tanque/],
  ['hodômetro decimal', { hodometro: '10,5' }, /inteiro/],
  ['litros zerados', { litros: '0' }, /maiores que zero/],
  ['valor total inválido', { valorTotal: 'abc' }, /inválido/],
  ['data inexistente', { data: '2026-02-31' }, /inválida/],
  ['sem data', { data: '' }, /Informe a data/]
];

for (const [nome, extra, erro] of casosInvalidos) {
  test(`rejeita: ${nome}`, () => {
    const aba = criarAbaFalsa();
    const ctx = criarContexto({ aba });
    const resposta = postar(ctx, JSON.stringify(dadosValidos(extra)));
    assert.equal(resposta.sucesso, false);
    assert.match(resposta.mensagem, erro);
    assert.equal(aba._grid.get(2), undefined);
  });
}

test('rejeita corpo vazio e JSON inválido', () => {
  const ctx = criarContexto();
  assert.match(JSON.parse(ctx.doPost({})._texto).mensagem, /não recebidos/);
  assert.match(postar(ctx, '{quebrado').mensagem, /formato inválido/);
});

test('textoSeguro_ neutraliza fórmulas', () => {
  const ctx = criarContexto();
  assert.equal(ctx.textoSeguro_('=HYPERLINK("x")'), `'=HYPERLINK("x")`);
  assert.equal(ctx.textoSeguro_('  Posto  '), 'Posto');
});

test('converterNumero_ aceita formato brasileiro e ponto decimal', () => {
  const ctx = criarContexto();
  assert.equal(ctx.converterNumero_('1.234,56', 'x'), 1234.56);
  assert.equal(ctx.converterNumero_('5.899', 'x'), 5.899);
  assert.equal(ctx.converterNumero_('45,32', 'x'), 45.32);
});
