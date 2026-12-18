# Controle de Abastecimento → Google Sheets

Formulário para registrar abastecimentos da frota. Cada envio vira uma linha na
aba **ControleAbastecimento** da planilha
`1PJuA9IDKLsLFeP2El3JvsehD0f5ySIBU8eDEX5Z3P28`, e a foto do comprovante/painel
é salva no Google Drive.

## Arquivos

- `index.html` — tela do formulário (publicada no GitHub Pages ou aberta no navegador).
- `codigo.gs` — back-end do Google Apps Script (não vai para o GitHub, ver `.gitignore`).
- `appsscript.json` — manifesto do Apps Script (fuso, runtime V8, acesso do Web App).
- `imagens/` — logo e ícone da KEM.
- `tests/` — testes automáticos (`npm test`).

## Campos

| # | Campo | Obrigatório | Coluna na planilha |
|---|-------|-------------|--------------------|
| — | (data/hora do envio) | automático | REGISTRADO EM |
| 1 | Data do abastecimento | sim | DATA |
| 2 | Veículo / Placa (salvo em maiúsculas) | sim | VEÍCULO / PLACA |
| 3 | Motorista | sim | MOTORISTA |
| 4 | Hodômetro atual (Km, inteiro) | sim | HODÔMETRO (KM) |
| 5 | Tipo de combustível (Gasolina Comum / Aditivada) | sim | TIPO DE COMBUSTÍVEL |
| 6 | Litros abastecidos | sim | LITROS |
| 7 | Valor total pago (R$) | sim | VALOR TOTAL (R$) |
| 8 | Valor litro pago (R$, calculado total ÷ litros, editável) | sim | VALOR LITRO (R$) |
| 9 | Tanque cheio? (Sim / Não) | sim | TANQUE CHEIO |
| 10 | Nome do posto / Cidade | não | POSTO / CIDADE |
| 11 | Foto do comprovante / painel (imagem ou PDF, até 10 MB) | não | COMPROVANTE (link do Drive) |

A aba e os cabeçalhos são criados automaticamente se ainda não existirem.

## Passo a passo

### 1. Apps Script

1. Abra a planilha → **Extensões → Apps Script** (ou crie um projeto em script.google.com).
2. Cole o conteúdo de `codigo.gs` no arquivo `Código.gs` e salve.
3. Em **Configurações do projeto**, marque "Mostrar arquivo de manifesto" e cole o conteúdo de `appsscript.json`.
4. Selecione a função `autorizar` e clique em **Executar**. Aceite as permissões.
   Isso cria a aba/cabeçalhos e testa a gravação na pasta de comprovantes
   (`ID_PASTA_ANEXOS` = `1DrJA7sG3NNicQVlAq3s-tvgYHMrFK48z`). O link da pasta aparece no log.

> Se `ID_PASTA_ANEXOS` ficar vazio, o script cria a pasta **Controle de Abastecimento - Comprovantes**
> na mesma pasta da planilha.

### 2. Publicar como App da Web

1. **Implantar → Nova implantação → App da Web**.
2. **Executar como:** Eu · **Quem pode acessar:** Qualquer pessoa.
3. Copie a URL que termina em `/exec`.

### 3. Conectar a tela

Em `index.html`, troque o valor de `URL_APPS_SCRIPT`:

```js
const URL_APPS_SCRIPT = 'https://script.google.com/macros/s/XXXXX/exec';
```

## Observações

- Ao alterar `codigo.gs`: **Implantar → Gerenciar implantações → editar → Nova versão** (mantém a mesma URL).
- O envio usa `Content-Type: text/plain` de propósito, para evitar o preflight de CORS do Apps Script.
- Fotos são redimensionadas (máx. 1600 px, JPEG) antes do envio para acelerar o upload pelo celular.
- Textos que começam com `=`, `+`, `-` ou `@` são gravados como texto (proteção contra fórmulas).

## Testes

```bash
npm install
npm test
```
