import vm from 'node:vm';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CODIGO_PATH = path.resolve(__dirname, '../../codigo.gs');

export function criarAbaFalsa({ nome = 'ControleAbastecimento', existente = null } = {}) {
  const grid = new Map();
  if (existente) existente.forEach((linha, indice) => grid.set(indice + 1, linha.slice()));

  const range = (linha, coluna, numLinhas = 1, numColunas = 1) => ({
    getValues() {
      const out = [];
      for (let i = 0; i < numLinhas; i++) {
        const dados = grid.get(linha + i) || [];
        const l = [];
        for (let j = 0; j < numColunas; j++) l.push(dados[coluna - 1 + j] ?? '');
        out.push(l);
      }
      return out;
    },
    getDisplayValues() {
      return this.getValues().map(l => l.map(v => (v === '' || v == null ? '' : String(v))));
    },
    setValues(valores) {
      valores.forEach((l, i) => {
        const dados = grid.get(linha + i) || [];
        l.forEach((v, j) => { dados[coluna - 1 + j] = v; });
        grid.set(linha + i, dados);
      });
      return this;
    },
    setNumberFormat() { return this; },
    setFontWeight() { return this; },
    setBackground() { return this; },
    setFontColor() { return this; }
  });

  return {
    _grid: grid,
    getName: () => nome,
    getLastRow: () => (grid.size ? Math.max(...grid.keys()) : 0),
    getRange: (l, c, nl, nc) => range(l, c, nl, nc),
    setFrozenRows() {}
  };
}

export function criarContexto({ aba = criarAbaFalsa(), abas = null } = {}) {
  const arquivosCriados = [];
  const propriedades = new Map();
  const pasta = {
    getId: () => 'PASTA_ID',
    getName: () => 'Controle de Abastecimento - Comprovantes',
    getUrl: () => 'https://drive.google.com/pasta',
    createFile(blob) {
      arquivosCriados.push(blob);
      return { getUrl: () => `https://drive.google.com/file/${arquivosCriados.length}` };
    }
  };
  const iteradorVazio = { hasNext: () => false };
  const listaAbas = abas || [aba];

  const sandbox = {
    console, Date, Array, Object, JSON, Number, String, RegExp, Set, Map, Error, Math,
    decodeURIComponent,
    _arquivosCriados: arquivosCriados,
    _abasInseridas: [],
    SpreadsheetApp: {
      openById: () => ({
        getSheetByName: nome => listaAbas.find(a => a.getName() === nome) || null,
        getSheets: () => listaAbas,
        insertSheet(nome) {
          const nova = criarAbaFalsa({ nome });
          sandbox._abasInseridas.push(nova);
          return nova;
        }
      })
    },
    LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) },
    PropertiesService: {
      getScriptProperties: () => ({
        getProperty: k => propriedades.get(k) ?? null,
        setProperty: (k, v) => propriedades.set(k, v)
      })
    },
    DriveApp: {
      getFolderById: () => pasta,
      getRootFolder: () => ({ getFoldersByName: () => iteradorVazio, createFolder: () => pasta }),
      getFileById: () => ({
        getParents: () => ({
          hasNext: () => true,
          next: () => ({ getFoldersByName: () => iteradorVazio, createFolder: () => pasta })
        })
      })
    },
    Utilities: {
      base64Decode: texto => Array.from(Buffer.from(texto, 'base64')),
      newBlob: (bytes, tipo, nome) => ({ bytes, tipo, nome })
    },
    ContentService: {
      MimeType: { JSON: 'JSON' },
      createTextOutput(texto) {
        return { _texto: texto, setMimeType(m) { this._mime = m; return this; } };
      }
    },
    Logger: { log() {} }
  };

  vm.createContext(sandbox);
  new vm.Script(fs.readFileSync(CODIGO_PATH, 'utf8'), { filename: 'codigo.gs' }).runInContext(sandbox);
  return sandbox;
}

export function dadosValidos(extra = {}) {
  return {
    data: '2026-12-11',
    placa: 'abc1d23',
    motorista: 'João',
    hodometro: '125430',
    combustivel: 'Gasolina Comum',
    litros: '45,32',
    valorTotal: '280.00',
    valorLitro: '6.178',
    tanqueCheio: 'Sim',
    posto: 'Posto Central / Goiânia',
    ...extra
  };
}
