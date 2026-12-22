const express = require('express');

/**
 * Router para gerenciamento de Pedidos da Filial Sanai (aba 'Pedidos - Sanai').
 */
const createSanaiRouter = (getInitializedSheetsClient, spreadsheetId) => {
    const router = express.Router();
    const SHEET_NAME = 'Pedidos - Sanai';

    const HEADERS = [
        'ID Pedido',
        'Requisição Vinculada',
        'Data',
        'Situação',
        'Código Cliente',
        'Empresa / Razão Social',
        'CNPJ',
        'IE',
        'NF-e Sanai',
        'Total Itens',
        'Total Pedido',
        'Itens',
        'Observação',
        'Destinatário',
        'Transportadora',
        'Frete por Conta',
        'Valor Frete',
        'Volume',
        'Peso Total',
        'Embalagem / Dimensões',
        'CEP',
        'Endereço',
        'Número',
        'Bairro',
        'Cidade / UF',
        'Itens JSON'
    ];

    async function ensureHeaderRow(sheets) {
        const headerCheck = await sheets.spreadsheets.values.get({
            spreadsheetId,
            range: `'${SHEET_NAME}'!A1:Z1`
        });
        if (!headerCheck.data.values || headerCheck.data.values.length === 0 || !headerCheck.data.values[0][0]) {
            await sheets.spreadsheets.values.update({
                spreadsheetId,
                range: `'${SHEET_NAME}'!A1:Z1`,
                valueInputOption: 'USER_ENTERED',
                resource: { values: [HEADERS] }
            });
        }
    }

    function mapRowToOrder(row, rowIndex) {
        return {
            rowIndex,
            idPedido: row[0] || '',
            requisicao: row[1] || '',
            data: row[2] || '',
            situacao: row[3] || 'Em Aberto',
            codigoCliente: row[4] || '22463',
            empresa: row[5] || 'Sanai Comercio de Ferragens LTDA',
            cnpj: row[6] || '28.035.826/0001-05',
            ie: row[7] || '0726108-08',
            nfeSanai: row[8] || '',
            totalItens: row[9] || '0,00',
            totalPedido: row[10] || '0,00',
            itens: row[11] || '',
            observacao: row[12] || '',
            destinatario: row[13] || 'Everton',
            transportadora: row[14] || '',
            freteConta: row[15] || '0',
            valorFrete: row[16] || '',
            volume: row[17] || '',
            pesoTotal: row[18] || '',
            embalagem: row[19] || '',
            cep: row[20] || '53437-100',
            endereco: row[21] || 'Rua Walfrido de Moraes',
            numeroEndereco: row[22] || '334',
            bairro: row[23] || 'Janga',
            cidadeUf: row[24] || 'Paulista - PE',
            itensJson: row[25] || ''
        };
    }

    // GET /sanai/pedidos
    router.get('/pedidos', async (req, res, next) => {
        try {
            const sheets = await getInitializedSheetsClient();
            await ensureHeaderRow(sheets);

            const response = await sheets.spreadsheets.values.get({
                spreadsheetId,
                range: `'${SHEET_NAME}'!A2:Z`,
                valueRenderOption: 'FORMATTED_VALUE'
            });

            const rows = response.data.values || [];
            const data = rows
                .map((row, idx) => mapRowToOrder(row, idx + 2))
                .filter(p => String(p.idPedido || '').trim() !== '');

            res.json(data);
        } catch (error) {
            console.error('[sanai] Erro ao buscar pedidos:', error);
            next(error);
        }
    });

    // POST /sanai/pedidos
    router.post('/pedidos', async (req, res, next) => {
        try {
            const body = req.body || {};
            const sheets = await getInitializedSheetsClient();
            await ensureHeaderRow(sheets);

            // Gerar código sequencial SAN-0001, SAN-0002, ...
            const colARes = await sheets.spreadsheets.values.get({
                spreadsheetId,
                range: `'${SHEET_NAME}'!A2:A`
            });
            const colARows = colARes.data.values || [];
            let maxSeq = 0;
            for (const r of colARows) {
                const m = String(r[0] || '').match(/SAN-(\d+)/i);
                if (m) {
                    const num = parseInt(m[1], 10);
                    if (num > maxSeq) maxSeq = num;
                }
            }
            const novoId = `SAN-${String(maxSeq + 1).padStart(4, '0')}`;

            const now = new Date();
            const dataHoje = body.data || now.toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' });
            const safeFormula = (val) => {
                if (val === undefined || val === null) return '';
                const s = String(val);
                return (s.startsWith('+') || s.startsWith('=')) ? "'" + s : s;
            };

            const novaLinha = [
                novoId,                                                             // A: ID Pedido
                safeFormula(body.requisicao || ''),                                 // B: Requisição Vinculada
                dataHoje,                                                           // C: Data
                safeFormula(body.situacao || 'Em Aberto'),                          // D: Situação
                safeFormula(body.codigoCliente || '22463'),                         // E: Código Cliente
                safeFormula(body.empresa || 'Sanai Comercio de Ferragens LTDA'),    // F: Empresa
                safeFormula(body.cnpj || '28.035.826/0001-05'),                     // G: CNPJ
                safeFormula(body.ie || '0726108-08'),                               // H: IE
                safeFormula(body.nfeSanai || ''),                                   // I: NF-e Sanai
                safeFormula(body.totalItens || '0,00'),                             // J: Total Itens
                safeFormula(body.totalPedido || '0,00'),                            // K: Total Pedido
                safeFormula(body.itens || ''),                                      // L: Itens
                safeFormula(body.observacao || ''),                                 // M: Observação
                safeFormula(body.destinatario || 'Everton'),                        // N: Destinatário
                safeFormula(body.transportadora || ''),                             // O: Transportadora
                safeFormula(body.freteConta !== undefined ? body.freteConta : '0'), // P: Frete por Conta
                safeFormula(body.valorFrete || ''),                                 // Q: Valor Frete
                safeFormula(body.volume || ''),                                     // R: Volume
                safeFormula(body.pesoTotal || ''),                                  // S: Peso Total
                safeFormula(body.embalagem || ''),                                  // T: Embalagem / Dimensões
                safeFormula(body.cep || '53437-100'),                               // U: CEP
                safeFormula(body.endereco || 'Rua Walfrido de Moraes'),             // V: Endereço
                safeFormula(body.numeroEndereco || '334'),                          // W: Número
                safeFormula(body.bairro || 'Janga'),                                // X: Bairro
                safeFormula(body.cidadeUf || 'Paulista - PE'),                      // Y: Cidade / UF
                safeFormula(body.itensJson || '')                                   // Z: Itens JSON
            ];

            await sheets.spreadsheets.values.append({
                spreadsheetId,
                range: `'${SHEET_NAME}'!A:Z`,
                valueInputOption: 'USER_ENTERED',
                insertDataOption: 'INSERT_ROWS',
                resource: { values: [novaLinha] }
            });

            if (req.notifySync) {
                await req.notifySync('sanaiPedidosUpdated', { idPedido: novoId, tipo: 'novo_pedido_sanai' });
            }

            res.status(201).json({
                error: false,
                message: 'Pedido Sanai criado com sucesso!',
                idPedido: novoId
            });
        } catch (error) {
            console.error('[sanai] Erro ao criar pedido:', error);
            next(error);
        }
    });

    // POST /sanai/pedidos/update
    router.post('/pedidos/update', async (req, res, next) => {
        try {
            const body = req.body || {};
            const { idPedido } = body;
            if (!idPedido) {
                return res.status(400).json({ error: true, message: 'idPedido é obrigatório.' });
            }

            const sheets = await getInitializedSheetsClient();
            const colARes = await sheets.spreadsheets.values.get({
                spreadsheetId,
                range: `'${SHEET_NAME}'!A:A`
            });
            const rows = colARes.data.values || [];
            let rowIndex = -1;
            for (let i = 0; i < rows.length; i++) {
                if (String(rows[i][0] || '').trim() === String(idPedido).trim()) {
                    rowIndex = i + 1;
                    break;
                }
            }

            if (rowIndex === -1) {
                return res.status(404).json({ error: true, message: `Pedido Sanai ${idPedido} não encontrado.` });
            }

            const colMap = [
                ['B', body.requisicao],
                ['D', body.situacao],
                ['E', body.codigoCliente],
                ['F', body.empresa],
                ['G', body.cnpj],
                ['H', body.ie],
                ['I', body.nfeSanai],
                ['J', body.totalItens],
                ['K', body.totalPedido],
                ['L', body.itens],
                ['M', body.observacao],
                ['N', body.destinatario],
                ['O', body.transportadora],
                ['P', body.freteConta],
                ['Q', body.valorFrete],
                ['R', body.volume],
                ['S', body.pesoTotal],
                ['T', body.embalagem],
                ['U', body.cep],
                ['V', body.endereco],
                ['W', body.numeroEndereco],
                ['X', body.bairro],
                ['Y', body.cidadeUf],
                ['Z', body.itensJson]
            ];

            const updates = [];
            for (const [col, val] of colMap) {
                if (val !== undefined) {
                    const str = String(val === null ? '' : val);
                    const safeVal = (str.startsWith('+') || str.startsWith('=')) ? "'" + str : str;
                    updates.push({
                        range: `'${SHEET_NAME}'!${col}${rowIndex}`,
                        values: [[safeVal]]
                    });
                }
            }

            if (updates.length > 0) {
                await sheets.spreadsheets.values.batchUpdate({
                    spreadsheetId,
                    resource: {
                        valueInputOption: 'USER_ENTERED',
                        data: updates
                    }
                });
            }

            if (req.notifySync) {
                await req.notifySync('sanaiPedidosUpdated', { idPedido, rowIndex, tipo: 'update_pedido_sanai' });
            }

            res.json({ error: false, message: 'Pedido Sanai atualizado com sucesso!' });
        } catch (error) {
            console.error('[sanai] Erro ao atualizar pedido:', error);
            next(error);
        }
    });

    return router;
};

module.exports = createSanaiRouter;
