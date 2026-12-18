import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { JSDOM } from 'jsdom';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const HTML = fs
  .readFileSync(path.resolve(__dirname, '../index.html'), 'utf8')
  .replace(/const URL_APPS_SCRIPT = '[^']*';/, "const URL_APPS_SCRIPT = 'https://script.google.com/macros/s/TESTE/exec';");

function montarPagina({ respostaFetch = { sucesso: true, mensagem: 'Abastecimento registrado com sucesso.' } } = {}) {
  const chamadas = [];
  const dom = new JSDOM(HTML, {
    url: 'http://localhost/',
    runScripts: 'dangerously',
    pretendToBeVisual: true,
    beforeParse(window) {
      window.fetch = async (url, opcoes) => {
        chamadas.push({ url, opcoes });
        return { json: async () => respostaFetch };
      };
    }
  });
  return { dom, chamadas, window: dom.window, document: dom.window.document };
}

function digitar(window, campo, valor) {
  campo.value = valor;
  campo.dispatchEvent(new window.Event('input', { bubbles: true }));
}

function preencher({ window, document }) {
  digitar(window, document.getElementById('placa'), 'abc1d23');
  document.getElementById('motorista').value = 'João';
  digitar(window, document.getElementById('hodometro'), '125.430 km');
  document.querySelector('input[name="combustivel"][value="Gasolina Aditivada"]').checked = true;
  digitar(window, document.getElementById('litros'), '40,5');
  digitar(window, document.getElementById('valorTotal'), '25000');
  document.querySelector('input[name="tanqueCheio"][value="Não"]').checked = true;
  document.getElementById('posto').value = 'Posto X / Anápolis';
}

const enviar = async ({ window, document }) => {
  document.getElementById('formulario').dispatchEvent(new window.Event('submit', { cancelable: true }));
  await new Promise(r => setTimeout(r, 20));
};

test('data vem preenchida com hoje', () => {
  const { document } = montarPagina();
  const hoje = new Date();
  const esperado = `${hoje.getFullYear()}-${String(hoje.getMonth() + 1).padStart(2, '0')}-${String(hoje.getDate()).padStart(2, '0')}`;
  assert.equal(document.getElementById('data').value, esperado);
});

test('placa em maiúsculas e hodômetro só com dígitos', () => {
  const pagina = montarPagina();
  preencher(pagina);
  assert.equal(pagina.document.getElementById('placa').value, 'ABC1D23');
  assert.equal(pagina.document.getElementById('hodometro').value, '125430');
});

test('máscara de moeda e cálculo automático do valor do litro', () => {
  const pagina = montarPagina();
  preencher(pagina);
  const total = pagina.document.getElementById('valorTotal').value.replace(/\s/g, ' ');
  const litro = pagina.document.getElementById('valorLitro').value.replace(/\s/g, ' ');
  assert.equal(total, 'R$ 250,00');
  assert.equal(litro, 'R$ 6,173'); // 250 / 40,5
});

test('valor do litro editado manualmente não é sobrescrito', () => {
  const pagina = montarPagina();
  preencher(pagina);
  digitar(pagina.window, pagina.document.getElementById('valorLitro'), '5999');
  digitar(pagina.window, pagina.document.getElementById('valorTotal'), '30000');
  assert.equal(pagina.document.getElementById('valorLitro').value.replace(/\s/g, ' '), 'R$ 5,999');
});

test('litros aceita ponto como vírgula e limita casas decimais', () => {
  const { window, document } = montarPagina();
  digitar(window, document.getElementById('litros'), '40.12345');
  assert.equal(document.getElementById('litros').value, '40,123');
});

test('não envia com campos obrigatórios vazios', async () => {
  const pagina = montarPagina();
  await enviar(pagina);
  assert.equal(pagina.chamadas.length, 0);
  assert.equal(pagina.document.getElementById('erro').hidden, false);
  assert.match(pagina.document.getElementById('erroTexto').textContent, /placa/);
  assert.ok(pagina.document.querySelectorAll('.form-group.invalido').length >= 8);
});

test('envia o payload correto e limpa o formulário', async () => {
  const pagina = montarPagina();
  preencher(pagina);
  await enviar(pagina);

  assert.equal(pagina.chamadas.length, 1);
  const { url, opcoes } = pagina.chamadas[0];
  assert.equal(url, 'https://script.google.com/macros/s/TESTE/exec');
  assert.equal(opcoes.method, 'POST');
  assert.match(opcoes.headers['Content-Type'], /text\/plain/);

  const dados = JSON.parse(opcoes.body);
  assert.equal(dados.placa, 'ABC1D23');
  assert.equal(dados.motorista, 'João');
  assert.equal(dados.hodometro, '125430');
  assert.equal(dados.combustivel, 'Gasolina Aditivada');
  assert.equal(dados.litros, '40,5');
  assert.equal(dados.valorTotal, '250.00');
  assert.equal(dados.valorLitro, '6.173');
  assert.equal(dados.tanqueCheio, 'Não');
  assert.equal(dados.posto, 'Posto X / Anápolis');
  assert.equal(dados.anexoBase64, undefined);

  assert.equal(pagina.document.getElementById('sucesso').hidden, false);
  assert.equal(pagina.document.getElementById('formulario').hidden, true);
  assert.match(pagina.document.getElementById('sucessoMensagem').textContent, /sucesso/);
  assert.match(pagina.document.getElementById('resumo').textContent, /ABC1D23/);
  assert.equal(pagina.document.getElementById('placa').value, '');

  pagina.document.getElementById('novo').click();
  assert.equal(pagina.document.getElementById('formulario').hidden, false);
  assert.equal(pagina.document.getElementById('sucesso').hidden, true);
  assert.equal(pagina.document.getElementById('enviar').disabled, false);
});

test('mostra erro retornado pelo Apps Script e mantém os dados', async () => {
  const pagina = montarPagina({ respostaFetch: { sucesso: false, mensagem: 'Sistema ocupado' } });
  preencher(pagina);
  await enviar(pagina);
  assert.match(pagina.document.getElementById('erroTexto').textContent, /Sistema ocupado/);
  assert.equal(pagina.document.getElementById('sucesso').hidden, true);
  assert.equal(pagina.document.getElementById('placa').value, 'ABC1D23');
});

test('limpar formulário zera campos e mantém data de hoje', () => {
  const pagina = montarPagina();
  preencher(pagina);
  pagina.document.getElementById('limpar').click();
  assert.equal(pagina.document.getElementById('litros').value, '');
  assert.equal(pagina.document.querySelector('input[name="combustivel"]:checked'), null);
  assert.notEqual(pagina.document.getElementById('data').value, '');
});

test('lembra o motorista após envio e ao limpar', async () => {
  const pagina = montarPagina();
  preencher(pagina);
  await enviar(pagina);
  assert.equal(pagina.window.localStorage.getItem('abastecimento.motorista'), 'João');
  assert.equal(pagina.document.getElementById('motorista').value, 'João');
  assert.equal(pagina.document.getElementById('placa').value, '');

  pagina.document.getElementById('limpar').click();
  assert.equal(pagina.document.getElementById('motorista').value, 'João');
});
