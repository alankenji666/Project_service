import { API_URLS } from '../apiConfig.js?v=23';
import { getProductUnitWeight } from '../utils.js?v=202612151350';

/**
 * Gerenciamento de Pedidos da Filial Sanai (aba "Pedidos - Sanai").
 * Vincula requisições de saída Sanai a pedidos com dados fiscais fixos da Sanai,
 * endereço de entrega fixo do Everton (Paulista/PE) e preenchimento de embalagem/volume/peso.
 */
export const SanaiPedidosApp = (function () {
    const SANAI_DEFAULTS = {
        codigoCliente: '22463',
        empresa: 'Sanai Comercio de Ferragens LTDA',
        cnpj: '28.035.826/0001-05',
        ie: '0726108-08',
        enderecoFiscal: 'Rua Princesa Isabel, 471 - Loja A - Cajueiro Seco - Jaboatão dos Guararapes/PE - CEP 54330-561',
        contato: 'Ednalda Almeida',
        telefone: '(81) 9986-87047',
        email: 'serralhariasanai@gmail.com',
        emailNfe: 'contato@sanaiportas.com.br',
        destinatario: 'Everton',
        cep: '53437-100',
        endereco: 'Rua Walfrido de Moraes',
        numeroEndereco: '334',
        bairro: 'Janga',
        cidadeUf: 'Paulista - PE',
        freteConta: '0'
    };

    const SITUACOES = [
        'Em Aberto',
        'Em Andamento',
        'Aguardando Material',
        'Pronto Para Envio',
        'Enviado',
        'Finalizado',
        'Cancelado'
    ];

    let _allProducts = [];
    let _allSaidasSanai = [];
    let _pedidosSanai = [];
    let _listaTransportadoras = [];
    let _currentEditId = null;
    let _currentItems = [];
    let _pesoManuallyEdited = false;
    let _eventsBound = false;

    function _escHtml(str) {
        return String(str ?? '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    function _parseNum(val) {
        if (typeof val === 'number') return Number.isFinite(val) ? val : 0;
        if (!val) return 0;
        let s = String(val).replace(/R\$/gi, '').replace(/\s+/g, '').trim();
        if (s.includes(',') && s.includes('.')) {
            s = s.replace(/\./g, '').replace(',', '.');
        } else if (s.includes(',')) {
            s = s.replace(',', '.');
        }
        const n = parseFloat(s.replace(/[^\d.-]/g, ''));
        return Number.isFinite(n) ? n : 0;
    }

    function _fmtMoney(val) {
        return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(_parseNum(val));
    }

    function _normalizeStr(s) {
        return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
    }

    function _findProductByCode(codigo) {
        const clean = String(codigo || '').trim();
        if (!clean || !Array.isArray(_allProducts)) return null;
        return _allProducts.find(p => String(p.codigo || '').trim() === clean) || null;
    }

    async function _ensureTransportadorasLoaded() {
        if (_listaTransportadoras.length > 0) return;
        try {
            const res = await fetch(API_URLS.TRANSPORTADORAS);
            if (!res.ok) return;
            const data = await res.json();
            if (Array.isArray(data)) _listaTransportadoras = data;
            else if (data && Array.isArray(data.transportadoras)) _listaTransportadoras = data.transportadoras;
        } catch (err) {
            console.warn('[SanaiPedidos] Falha ao carregar transportadoras:', err);
        }
    }

    function _getTransportadoraDisplay(t) {
        const nome = t.nome || t.fantasia || t.nomeFantasia || t.razaoSocial || '';
        const cod = t.codigo ? ` (${t.codigo})` : '';
        return `${nome}${cod}`.trim();
    }

    function _resolveTransportadoraNome(rawVal) {
        const raw = String(rawVal || '').trim();
        if (!raw) return '';
        const found = _listaTransportadoras.find(t =>
            String(t.codigo || '').trim() === raw ||
            _normalizeStr(t.nome || '') === _normalizeStr(raw) ||
            _normalizeStr(_getTransportadoraDisplay(t)) === _normalizeStr(raw)
        );
        return found ? (found.nome || found.fantasia || found.razaoSocial || raw) : raw;
    }

    function _resolveTransportadoraEmail(rawVal) {
        const raw = String(rawVal || '').trim();
        if (!raw) return '';
        const found = _listaTransportadoras.find(t =>
            String(t.codigo || '').trim() === raw ||
            _normalizeStr(t.nome || '') === _normalizeStr(raw) ||
            _normalizeStr(_getTransportadoraDisplay(t)) === _normalizeStr(raw)
        );
        return (found && found.email) ? String(found.email).trim() : '';
    }

    function _syncTransportadoraInputUI() {
        const hiddenEl = document.getElementById('sanai-form-transportadora');
        const searchEl = document.getElementById('sanai-form-transportadora-search');
        if (!hiddenEl || !searchEl) return;
        const val = String(hiddenEl.value || '').trim();
        if (!val) {
            searchEl.value = '';
            return;
        }
        const found = _listaTransportadoras.find(t => String(t.codigo || '').trim() === val);
        searchEl.value = found ? _getTransportadoraDisplay(found) : val;
    }

    function _bindTransportadoraSearch() {
        const searchEl = document.getElementById('sanai-form-transportadora-search');
        const hiddenEl = document.getElementById('sanai-form-transportadora');
        const dropdownEl = document.getElementById('sanai-form-transportadora-dropdown');
        if (!searchEl || !hiddenEl || !dropdownEl || searchEl.dataset.bound === '1') return;
        searchEl.dataset.bound = '1';

        const renderOptions = (term) => {
            const q = _normalizeStr(term);
            const matches = _listaTransportadoras.filter(t => {
                const label = _normalizeStr(_getTransportadoraDisplay(t));
                const cod = _normalizeStr(t.codigo || '');
                return !q || label.includes(q) || cod.includes(q);
            }).slice(0, 30);

            if (matches.length === 0) {
                dropdownEl.innerHTML = `<div class="px-3 py-2 text-xs text-gray-500">Nenhuma transportadora encontrada (você pode digitar o nome livremente).</div>`;
            } else {
                dropdownEl.innerHTML = matches.map(t => {
                    const code = String(t.codigo || t.nome || '').trim();
                    const label = _getTransportadoraDisplay(t);
                    return `<button type="button" class="sanai-transp-opt w-full text-left px-3 py-2 text-xs hover:bg-purple-50 hover:text-purple-800 border-b border-gray-50 last:border-0" data-code="${_escHtml(code)}" data-label="${_escHtml(label)}">${_escHtml(label)}</button>`;
                }).join('');
            }
            dropdownEl.classList.remove('hidden');

            dropdownEl.querySelectorAll('.sanai-transp-opt').forEach(btn => {
                btn.onclick = () => {
                    hiddenEl.value = btn.dataset.code;
                    searchEl.value = btn.dataset.label;
                    dropdownEl.classList.add('hidden');
                };
            });
        };

        searchEl.addEventListener('focus', () => renderOptions(searchEl.value));
        searchEl.addEventListener('input', () => {
            hiddenEl.value = searchEl.value.trim();
            renderOptions(searchEl.value);
        });
        document.addEventListener('click', (e) => {
            if (!e.target.closest('#sanai-form-transportadora-wrapper')) {
                dropdownEl.classList.add('hidden');
            }
        });
    }

    async function _fetchPedidosSanai() {
        const tbody = document.getElementById('sanai-pedidos-table-body');
        if (tbody) {
            tbody.innerHTML = `<tr><td colspan="7" class="px-4 py-10 text-center text-sm text-gray-500">Carregando pedidos Sanai...</td></tr>`;
        }
        try {
            const url = API_URLS.SANAI_PEDIDOS || `${API_URLS.WEBHOOK_LAUNCH}/sanai/pedidos`;
            const res = await fetch(`${url}?t=${Date.now()}`, { mode: 'cors' });
            if (!res.ok) {
                throw new Error(`HTTP ${res.status} — Verifique se o deploy do backend no Cloud Run já foi executado.`);
            }
            const json = await res.json();
            const list = Array.isArray(json) ? json : (json.data || []);
            _pedidosSanai = [...list].reverse();
            _renderListTable();
        } catch (err) {
            console.error('[SanaiPedidos] Erro ao buscar pedidos:', err);
            if (tbody) {
                tbody.innerHTML = `<tr><td colspan="7" class="px-4 py-8 text-center text-sm text-red-600 font-medium">${_escHtml(err.message)}</td></tr>`;
            }
        }
    }

    function _getStatusBadgeClass(situacao) {
        const s = _normalizeStr(situacao);
        if (s.includes('finaliz') || s.includes('enviad')) return 'bg-green-100 text-green-800 border-green-200';
        if (s.includes('pronto')) return 'bg-indigo-100 text-indigo-800 border-indigo-200';
        if (s.includes('andamento')) return 'bg-blue-100 text-blue-800 border-blue-200';
        if (s.includes('aguard')) return 'bg-orange-100 text-orange-800 border-orange-200';
        if (s.includes('cancel')) return 'bg-red-100 text-red-800 border-red-200';
        return 'bg-yellow-100 text-yellow-800 border-yellow-200';
    }

    function _renderListTable() {
        const tbody = document.getElementById('sanai-pedidos-table-body');
        if (!tbody) return;
        const searchVal = _normalizeStr(document.getElementById('sanai-pedidos-search')?.value || '');

        const filtered = _pedidosSanai.filter(p => {
            if (!searchVal) return true;
            const hay = _normalizeStr(`${p.idPedido} ${p.requisicao} ${p.nfeSanai} ${p.situacao} ${p.codigoCliente} ${p.destinatario}`);
            return hay.includes(searchVal);
        });

        if (filtered.length === 0) {
            tbody.innerHTML = `<tr><td colspan="7" class="px-4 py-10 text-center text-sm text-gray-500">Nenhum pedido Sanai encontrado. Clique em <b>+ Novo Pedido</b> para criar a partir de uma requisição.</td></tr>`;
            return;
        }

        tbody.innerHTML = filtered.map(p => {
            const volPeso = [
                p.volume ? `${p.volume} vol.` : '',
                p.pesoTotal ? `${p.pesoTotal} kg` : ''
            ].filter(Boolean).join(' • ') || '-';
            const badgeClass = _getStatusBadgeClass(p.situacao);
            return `
            <tr class="hover:bg-purple-50/40 border-b border-gray-100 transition-colors">
                <td class="px-4 py-3 whitespace-nowrap">
                    <div class="text-sm font-bold text-purple-800">${_escHtml(p.idPedido)}</div>
                    <div class="text-[11px] text-gray-500">${_escHtml(p.data || '-')}</div>
                </td>
                <td class="px-4 py-3 whitespace-nowrap">
                    <span class="px-2 py-0.5 rounded bg-gray-100 text-gray-800 text-xs font-mono font-semibold border border-gray-200">${_escHtml(p.requisicao || '-')}</span>
                </td>
                <td class="px-4 py-3 whitespace-nowrap text-xs font-semibold text-gray-700">${_escHtml(p.nfeSanai || '-')}</td>
                <td class="px-4 py-3 whitespace-nowrap">
                    <span class="px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${badgeClass}">${_escHtml(p.situacao || 'Em Aberto')}</span>
                </td>
                <td class="px-4 py-3 whitespace-nowrap text-xs text-gray-600">${_escHtml(volPeso)}</td>
                <td class="px-4 py-3 whitespace-nowrap text-right text-sm font-bold text-gray-800">${_fmtMoney(p.totalPedido || p.totalItens || 0)}</td>
                <td class="px-4 py-3 whitespace-nowrap text-right">
                    <div class="inline-flex items-center gap-1.5">
                        <button type="button" class="sanai-row-edit px-2.5 py-1 bg-blue-50 text-blue-700 hover:bg-blue-100 rounded-lg border border-blue-200 text-xs font-semibold" data-id="${_escHtml(p.idPedido)}" title="Editar pedido">Editar</button>
                        <button type="button" class="sanai-row-ficha px-2.5 py-1 bg-purple-50 text-purple-700 hover:bg-purple-100 rounded-lg border border-purple-200 text-xs font-semibold" data-id="${_escHtml(p.idPedido)}" title="Imprimir ficha para NF-e">Ficha NF</button>
                        <button type="button" class="sanai-row-download px-2.5 py-1 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 rounded-lg border border-emerald-200 text-xs font-semibold inline-flex items-center gap-1" data-id="${_escHtml(p.idPedido)}" title="Baixar Ficha NF em PDF">
                            <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4"></path></svg>
                            Baixar
                        </button>
                        <button type="button" class="sanai-row-marker px-2.5 py-1 bg-gray-100 text-gray-700 hover:bg-gray-200 rounded-lg border border-gray-300 text-xs font-semibold" data-id="${_escHtml(p.idPedido)}" title="Imprimir marcador de envio">Marcador</button>
                        <button type="button" class="sanai-row-coleta px-2.5 py-1 bg-indigo-50 text-indigo-700 hover:bg-indigo-100 rounded-lg border border-indigo-200 text-xs font-semibold" data-id="${_escHtml(p.idPedido)}" title="Solicitar coleta">Coleta</button>
                    </div>
                </td>
            </tr>`;
        }).join('');

        tbody.querySelectorAll('.sanai-row-edit').forEach(btn => {
            btn.onclick = () => {
                const ped = _pedidosSanai.find(x => x.idPedido === btn.dataset.id);
                if (ped) openFormModal(ped);
            };
        });
        tbody.querySelectorAll('.sanai-row-ficha').forEach(btn => {
            btn.onclick = () => {
                const ped = _pedidosSanai.find(x => x.idPedido === btn.dataset.id);
                if (ped) _printSanaiOrderSheet(ped);
            };
        });
        tbody.querySelectorAll('.sanai-row-download').forEach(btn => {
            btn.onclick = () => {
                const ped = _pedidosSanai.find(x => x.idPedido === btn.dataset.id);
                if (ped) _downloadSanaiOrderPdf(ped);
            };
        });
        tbody.querySelectorAll('.sanai-row-marker').forEach(btn => {
            btn.onclick = () => {
                const ped = _pedidosSanai.find(x => x.idPedido === btn.dataset.id);
                if (ped) {
                    const small = !confirm('Imprimir Marcador GRANDE (A4 paisagem)?\n\nClique em OK para Grande (A4) ou Cancelar para Pequeno (A6).');
                    _printSanaiMarker(ped, small);
                }
            };
        });
        tbody.querySelectorAll('.sanai-row-coleta').forEach(btn => {
            btn.onclick = () => {
                const ped = _pedidosSanai.find(x => x.idPedido === btn.dataset.id);
                if (ped) _openSanaiColeta(ped);
            };
        });
    }

    function _populateRequisicaoSelect(selectedReq = '') {
        const sel = document.getElementById('sanai-form-requisicao');
        if (!sel) return;
        const list = Array.isArray(_allSaidasSanai) ? [..._allSaidasSanai].reverse() : [];
        let html = '<option value="">Selecione uma requisição Sanai...</option>';
        list.forEach(s => {
            const firstItem = s.rawItems && s.rawItems[0];
            const resp = firstItem?.responsavel ? ` • Resp: ${firstItem.responsavel}` : '';
            const qtdItens = (s.rawItems || []).length;
            const label = `${s.orderCode} (${s.dataPedido || '-'} • ${qtdItens} iten${qtdItens === 1 ? '' : 's'}${resp})`;
            html += `<option value="${_escHtml(s.orderCode)}">${_escHtml(label)}</option>`;
        });
        if (selectedReq && !list.some(s => String(s.orderCode) === String(selectedReq))) {
            html += `<option value="${_escHtml(selectedReq)}">${_escHtml(selectedReq)} (atual)</option>`;
        }
        sel.innerHTML = html;
        sel.value = selectedReq || '';
    }

    function _loadItemsFromRequisicao(orderCode) {
        const saida = (_allSaidasSanai || []).find(s => String(s.orderCode) === String(orderCode));
        if (!saida || !Array.isArray(saida.rawItems)) {
            _currentItems = [];
            _renderFormItems();
            return;
        }
        _currentItems = saida.rawItems.map(it => {
            const prod = _findProductByCode(it.codigoService);
            const custo = prod ? (_parseNum(prod.preco_de_custo) || _parseNum(prod.preco)) : 0;
            const pesoUnit = prod ? getProductUnitWeight(prod) : 0;
            const qtd = _parseNum(it.quantidadePedido) || 1;
            return {
                cod: String(it.codigoService || '').trim(),
                desc: String(it.descricao || (prod && prod.descricao) || it.codigoService || '').trim(),
                qtd,
                preco: custo,
                pesoUnit
            };
        });
        _pesoManuallyEdited = false;
        _renderFormItems();
    }

    function _parseItemsFromOrder(pedido) {
        if (pedido.itensJson) {
            try {
                const parsed = JSON.parse(pedido.itensJson);
                if (Array.isArray(parsed)) {
                    return parsed.map(it => {
                        const prod = _findProductByCode(it.cod);
                        return {
                            cod: String(it.cod || '').trim(),
                            desc: String(it.desc || (prod && prod.descricao) || it.cod || '').trim(),
                            qtd: _parseNum(it.qtd) || 1,
                            preco: _parseNum(it.preco),
                            pesoUnit: it.pesoUnit !== undefined ? _parseNum(it.pesoUnit) : (prod ? getProductUnitWeight(prod) : 0)
                        };
                    });
                }
            } catch (_) {}
        }
        const items = [];
        const raw = String(pedido.itens || '');
        const regex = /\(([^)]+)\)/g;
        let match;
        while ((match = regex.exec(raw)) !== null) {
            const parts = match[1].split(',');
            const cod = (parts[0] || '').trim();
            const qtd = _parseNum(parts[1]) || 1;
            const preco = _parseNum((parts[2] || '0').split('|')[0]);
            const prod = _findProductByCode(cod);
            items.push({
                cod,
                desc: (prod && prod.descricao) ? prod.descricao : cod,
                qtd,
                preco,
                pesoUnit: prod ? getProductUnitWeight(prod) : 0
            });
        }
        return items;
    }

    function _recalculateTotals() {
        let totalItens = 0;
        let totalPeso = 0;
        _currentItems.forEach(it => {
            const qtd = _parseNum(it.qtd);
            const preco = _parseNum(it.preco);
            const pesoUnit = _parseNum(it.pesoUnit);
            totalItens += qtd * preco;
            totalPeso += qtd * pesoUnit;
        });

        const freteVal = _parseNum(document.getElementById('sanai-form-frete-val')?.value || 0);
        const totalPedido = totalItens + freteVal;

        const elItens = document.getElementById('sanai-form-total-itens');
        const elPedido = document.getElementById('sanai-form-total-pedido');
        const elPesoCalc = document.getElementById('sanai-form-peso-calculado');
        const elPesoInput = document.getElementById('sanai-form-peso');

        if (elItens) elItens.textContent = _fmtMoney(totalItens);
        if (elPedido) elPedido.textContent = _fmtMoney(totalPedido);
        if (elPesoCalc) elPesoCalc.textContent = `${totalPeso.toLocaleString('pt-BR', { minimumFractionDigits: 3, maximumFractionDigits: 3 })} kg`;
        if (elPesoInput && !_pesoManuallyEdited) {
            elPesoInput.value = totalPeso > 0
                ? totalPeso.toLocaleString('pt-BR', { minimumFractionDigits: 3, maximumFractionDigits: 3 })
                : '';
        }

        return { totalItens, totalPedido, totalPeso };
    }

    function _renderFormItems() {
        const tbody = document.getElementById('sanai-form-itens-body');
        if (!tbody) return;

        if (_currentItems.length === 0) {
            tbody.innerHTML = `<tr><td colspan="6" class="px-4 py-6 text-center text-xs text-gray-400 italic">Selecione uma requisição acima ou adicione um item manualmente.</td></tr>`;
            _recalculateTotals();
            return;
        }

        tbody.innerHTML = _currentItems.map((it, idx) => {
            const subtotal = _parseNum(it.qtd) * _parseNum(it.preco);
            const pesoSub = _parseNum(it.qtd) * _parseNum(it.pesoUnit);
            return `
            <tr class="border-b border-gray-100 hover:bg-gray-50">
                <td class="px-3 py-2">
                    <div class="text-xs font-semibold text-gray-800">${_escHtml(it.desc)}</div>
                    <div class="text-[11px] text-gray-400 font-mono">${_escHtml(it.cod)}</div>
                </td>
                <td class="px-3 py-2 text-center">
                    <input type="number" step="1" min="0" class="sanai-item-qtd w-16 px-2 py-1 text-center text-xs border border-gray-300 rounded" data-idx="${idx}" value="${_parseNum(it.qtd)}">
                </td>
                <td class="px-3 py-2 text-center text-xs text-gray-600">
                    ${pesoSub.toLocaleString('pt-BR', { minimumFractionDigits: 3, maximumFractionDigits: 3 })} kg
                </td>
                <td class="px-3 py-2 text-right">
                    <input type="number" step="0.01" min="0" class="sanai-item-preco w-24 px-2 py-1 text-right text-xs border border-gray-300 rounded font-medium" data-idx="${idx}" value="${_parseNum(it.preco).toFixed(2)}">
                </td>
                <td class="px-3 py-2 text-right text-xs font-bold text-gray-800 sanai-item-subtotal" data-idx="${idx}">
                    ${_fmtMoney(subtotal)}
                </td>
                <td class="px-3 py-2 text-center">
                    <button type="button" class="sanai-item-remove text-red-500 hover:text-red-700 p-1" data-idx="${idx}" title="Remover item">
                        <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"></path></svg>
                    </button>
                </td>
            </tr>`;
        }).join('');

        tbody.querySelectorAll('.sanai-item-qtd').forEach(inp => {
            inp.addEventListener('input', () => {
                const idx = parseInt(inp.dataset.idx, 10);
                _currentItems[idx].qtd = _parseNum(inp.value);
                const subEl = tbody.querySelector(`.sanai-item-subtotal[data-idx="${idx}"]`);
                if (subEl) subEl.textContent = _fmtMoney(_currentItems[idx].qtd * _parseNum(_currentItems[idx].preco));
                _recalculateTotals();
            });
        });

        tbody.querySelectorAll('.sanai-item-preco').forEach(inp => {
            inp.addEventListener('input', () => {
                const idx = parseInt(inp.dataset.idx, 10);
                _currentItems[idx].preco = _parseNum(inp.value);
                const subEl = tbody.querySelector(`.sanai-item-subtotal[data-idx="${idx}"]`);
                if (subEl) subEl.textContent = _fmtMoney(_parseNum(_currentItems[idx].qtd) * _currentItems[idx].preco);
                _recalculateTotals();
            });
        });

        tbody.querySelectorAll('.sanai-item-remove').forEach(btn => {
            btn.onclick = () => {
                const idx = parseInt(btn.dataset.idx, 10);
                _currentItems.splice(idx, 1);
                _renderFormItems();
            };
        });

        _recalculateTotals();
    }

    function _collectCurrentFormOrder() {
        const { totalItens, totalPedido } = _recalculateTotals();
        const tEmb = document.getElementById('sanai-form-emb-tipo')?.value?.trim() || '';
        const alt = document.getElementById('sanai-form-emb-alt')?.value?.trim() || '';
        const larg = document.getElementById('sanai-form-emb-larg')?.value?.trim() || '';
        const comp = document.getElementById('sanai-form-emb-comp')?.value?.trim() || '';
        const embalagem = (tEmb && tEmb !== 'Nenhuma' && (alt || larg || comp))
            ? `${tEmb}/${alt}/${larg}/${comp}`
            : tEmb;

        const itensStr = _currentItems.map(it =>
            `(${it.cod || it.desc}, ${_parseNum(it.qtd).toFixed(2)}, ${_parseNum(it.preco).toFixed(2)})`
        ).join(' ');

        return {
            idPedido: _currentEditId || 'SAN-NOVO',
            requisicao: document.getElementById('sanai-form-requisicao')?.value?.trim() || '',
            situacao: document.getElementById('sanai-form-situacao')?.value || 'Em Aberto',
            codigoCliente: document.getElementById('sanai-form-codcliente')?.value?.trim() || SANAI_DEFAULTS.codigoCliente,
            empresa: document.getElementById('sanai-form-empresa')?.value?.trim() || SANAI_DEFAULTS.empresa,
            cnpj: SANAI_DEFAULTS.cnpj,
            ie: SANAI_DEFAULTS.ie,
            nfeSanai: document.getElementById('sanai-form-nfe')?.value?.trim() || '',
            totalItens: totalItens.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
            totalPedido: totalPedido.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
            itens: itensStr,
            itensJson: JSON.stringify(_currentItems),
            observacao: document.getElementById('sanai-form-observacao')?.value?.trim() || '',
            destinatario: document.getElementById('sanai-form-destinatario')?.value?.trim() || SANAI_DEFAULTS.destinatario,
            transportadora: document.getElementById('sanai-form-transportadora')?.value?.trim() || '',
            freteConta: document.getElementById('sanai-form-frete-conta')?.value ?? '0',
            valorFrete: document.getElementById('sanai-form-frete-val')?.value?.trim() || '',
            volume: document.getElementById('sanai-form-volume')?.value?.trim() || '',
            pesoTotal: document.getElementById('sanai-form-peso')?.value?.trim() || '',
            embalagem,
            cep: document.getElementById('sanai-form-cep')?.value?.trim() || SANAI_DEFAULTS.cep,
            endereco: document.getElementById('sanai-form-endereco')?.value?.trim() || SANAI_DEFAULTS.endereco,
            numeroEndereco: document.getElementById('sanai-form-numero-end')?.value?.trim() || SANAI_DEFAULTS.numeroEndereco,
            bairro: document.getElementById('sanai-form-bairro')?.value?.trim() || SANAI_DEFAULTS.bairro,
            cidadeUf: document.getElementById('sanai-form-cidade-uf')?.value?.trim() || SANAI_DEFAULTS.cidadeUf
        };
    }

    async function _saveOrder(e) {
        if (e && e.preventDefault) e.preventDefault();
        const payload = _collectCurrentFormOrder();

        if (!payload.requisicao) {
            alert('Selecione uma Requisição Sanai para vincular ao pedido.');
            return;
        }
        if (_currentItems.length === 0) {
            alert('Adicione ao menos 1 item ao pedido.');
            return;
        }

        const btnSave = document.getElementById('btn-salvar-pedido-sanai');
        const originalText = btnSave ? btnSave.innerText : 'Salvar Pedido';
        if (btnSave) {
            btnSave.disabled = true;
            btnSave.innerText = 'Salvando...';
        }

        try {
            const isEdit = !!_currentEditId;
            const url = isEdit
                ? (API_URLS.SANAI_PEDIDOS_UPDATE || `${API_URLS.WEBHOOK_LAUNCH}/sanai/pedidos/update`)
                : (API_URLS.SANAI_PEDIDOS || `${API_URLS.WEBHOOK_LAUNCH}/sanai/pedidos`);

            const res = await fetch(url, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });
            const data = await res.json();
            if (!res.ok || data.error) {
                throw new Error(data.message || `Erro HTTP ${res.status}`);
            }

            const finalId = isEdit ? _currentEditId : (data.idPedido || 'SAN');
            alert(isEdit ? `Pedido ${finalId} atualizado com sucesso!` : `Pedido ${finalId} criado e salvo em "Pedidos - Sanai"!`);
            closeFormModal();
            await _fetchPedidosSanai();
        } catch (err) {
            console.error('[SanaiPedidos] Erro ao salvar pedido:', err);
            alert('Erro ao salvar Pedido Sanai: ' + err.message);
        } finally {
            if (btnSave) {
                btnSave.disabled = false;
                btnSave.innerText = originalText;
            }
        }
    }

    function _buildSanaiOrderViewData(pedido) {
        const items = pedido._isDraft ? _currentItems : _parseItemsFromOrder(pedido);
        const totalItensNum = items.reduce((acc, it) => acc + (_parseNum(it.qtd) * _parseNum(it.preco)), 0);
        const totalPesoItens = items.reduce((acc, it) => acc + (_parseNum(it.qtd) * _parseNum(it.pesoUnit)), 0);
        const freteNum = _parseNum(pedido.valorFrete);
        const totalGeral = totalItensNum + freteNum;
        const pesoDisplayNum = _parseNum(pedido.pesoTotal) > 0 ? _parseNum(pedido.pesoTotal) : totalPesoItens;
        const transpNome = _resolveTransportadoraNome(pedido.transportadora) || '-';

        const freteContaMap = {
            '0': '0 - CIF',
            '1': '1 - FOB',
            '2': '2 - Terceiros',
            '3': '3 - Próprio Rem.',
            '4': '4 - Próprio Dest.',
            '9': '9 - Sem Transp.'
        };
        const fContaStr = freteContaMap[String(pedido.freteConta ?? '0')] || pedido.freteConta || '-';

        let emb = pedido.embalagem || 'Nenhuma';
        if (emb !== 'Nenhuma' && emb.includes('/')) {
            const p = emb.split('/');
            if (p.length >= 4) {
                emb = `${p[0]} - ${p[1] || '-'}x${p[2] || '-'}x${p[3] || '-'}`;
            }
        }
        const vol = pedido.volume ? ` (${pedido.volume} Vol)` : '';
        const fullEndereco = `${pedido.endereco || SANAI_DEFAULTS.endereco}, ${pedido.numeroEndereco || SANAI_DEFAULTS.numeroEndereco} - ${pedido.bairro || SANAI_DEFAULTS.bairro}, ${pedido.cidadeUf || SANAI_DEFAULTS.cidadeUf} - CEP: ${pedido.cep || SANAI_DEFAULTS.cep}`;

        return {
            items,
            totalItensNum,
            freteNum,
            totalGeral,
            pesoDisplayNum,
            pesoStr: `${pesoDisplayNum.toLocaleString('pt-BR', { minimumFractionDigits: 3, maximumFractionDigits: 3 })} kg`,
            transpNome,
            fContaStr,
            embVol: `${emb}${vol}`,
            fullEndereco
        };
    }

    function _downloadSanaiOrderPdf(pedido) {
        if (typeof window.pdfMake === 'undefined') {
            alert('Biblioteca pdfMake não carregada. Use o botão Ficha NF para imprimir ou salvar como PDF.');
            return;
        }
        const v = _buildSanaiOrderViewData(pedido);

        const fieldCard = (label, value, options = {}) => ({
            table: {
                widths: ['*'],
                body: [[{
                    stack: [
                        { text: String(label || '').toUpperCase(), fontSize: 6.5, bold: true, color: options.labelColor || '#64748b', margin: [0, 0, 0, 2] },
                        { text: String(value || '-'), fontSize: options.fontSize || 9, bold: true, color: options.textColor || '#0f172a' }
                    ],
                    fillColor: options.bgColor || '#f8fafc'
                }]]
            },
            layout: {
                hLineWidth: () => 0.75,
                vLineWidth: () => 0.75,
                hLineColor: () => options.borderColor || '#e2e8f0',
                vLineColor: () => options.borderColor || '#e2e8f0',
                paddingLeft: () => 6,
                paddingRight: () => 6,
                paddingTop: () => 4,
                paddingBottom: () => 4
            }
        });

        const sectionHeader = (title, rightText = '') => ({
            table: {
                widths: ['*', 'auto'],
                body: [[
                    { text: title.toUpperCase(), fontSize: 8.5, bold: true, color: '#475569', border: [false, false, false, true], borderColor: ['#e2e8f0', '#e2e8f0', '#cbd5e1', '#cbd5e1'], margin: [0, 5, 0, 3] },
                    rightText
                        ? { text: rightText, fontSize: 8.5, bold: true, color: '#475569', alignment: 'right', border: [false, false, false, true], borderColor: ['#e2e8f0', '#e2e8f0', '#cbd5e1', '#cbd5e1'], margin: [0, 5, 0, 3] }
                        : { text: '', border: [false, false, false, true], borderColor: ['#e2e8f0', '#e2e8f0', '#cbd5e1', '#cbd5e1'] }
                ]]
            },
            layout: 'noBorders',
            margin: [0, 6, 0, 4]
        });

        const metaParts = [
            { text: 'Código: ', color: '#64748b' }, { text: String(pedido.idPedido || '-'), bold: true, color: '#1e293b' },
            { text: '   |   Requisição: ', color: '#64748b' }, { text: String(pedido.requisicao || '-'), bold: true, color: '#1e293b' },
            { text: '   |   Data: ', color: '#64748b' }, { text: String(pedido.data || '-'), bold: true, color: '#1e293b' }
        ];
        if (pedido.nfeSanai) {
            metaParts.push({ text: '   |   NF-e: ', color: '#64748b' }, { text: String(pedido.nfeSanai), bold: true, color: '#1e293b' });
        }

        const content = [
            { text: 'Remessa para Sanai', fontSize: 18, bold: true, color: '#4f46e5', alignment: 'center', margin: [0, 0, 0, 3] },
            { text: metaParts, fontSize: 9, alignment: 'center', margin: [0, 0, 0, 8] },
            { canvas: [{ type: 'line', x1: 0, y1: 0, x2: 539, y2: 0, lineWidth: 1.5, lineColor: '#cbd5e1' }], margin: [0, 0, 0, 8] },

            sectionHeader('Dados do Cliente', `Cód. Cliente: ${pedido.codigoCliente || SANAI_DEFAULTS.codigoCliente}`),
            { ...fieldCard('Cliente / Empresa', pedido.empresa || SANAI_DEFAULTS.empresa), margin: [0, 0, 0, 4] },
            {
                columns: [
                    { width: '25%', ...fieldCard('CPF / CNPJ', pedido.cnpj || SANAI_DEFAULTS.cnpj) },
                    { width: '20%', ...fieldCard('Inscrição Estadual', pedido.ie || SANAI_DEFAULTS.ie) },
                    { width: '25%', ...fieldCard('Telefone / WhatsApp', SANAI_DEFAULTS.telefone) },
                    { width: '30%', ...fieldCard('E-mail NF-e', SANAI_DEFAULTS.emailNfe) }
                ],
                columnGap: 5,
                margin: [0, 0, 0, 4]
            },

            sectionHeader('Dados de Envio'),
            { ...fieldCard('Destinatário', pedido.destinatario || SANAI_DEFAULTS.destinatario), margin: [0, 0, 0, 4] },
            {
                columns: [
                    { width: '34%', ...fieldCard('Transportadora', v.transpNome) },
                    { width: '28%', ...fieldCard('Embalagem / Vol', v.embVol, { fontSize: 8 }) },
                    { width: '18%', ...fieldCard('Valor Frete', pedido.valorFrete || '-') },
                    { width: '20%', ...fieldCard('Frete por', v.fContaStr, { fontSize: 8 }) }
                ],
                columnGap: 5,
                margin: [0, 0, 0, 4]
            },
            { ...fieldCard('Endereço de Entrega Completo', v.fullEndereco, { fontSize: 8.5 }), margin: [0, 0, 0, 6] }
        ];

        if (pedido.observacao) {
            content.push({ ...fieldCard('Observações', pedido.observacao, { fontSize: 8.5, bold: false, borderColor: '#cbd5e1' }), margin: [0, 0, 0, 6] });
        }

        content.push(sectionHeader(`Itens da Remessa: ${pedido.idPedido || ''} (Req. ${pedido.requisicao || '-'})`));

        const tableBody = [[
            { text: 'PRODUTO', style: 'tableHeader' },
            { text: 'QTD', style: 'tableHeader', alignment: 'center' },
            { text: 'VL. UNITÁRIO', style: 'tableHeader', alignment: 'right' },
            { text: 'VALOR TOTAL', style: 'tableHeader', alignment: 'right' }
        ]];

        if (v.items.length > 0) {
            v.items.forEach(it => {
                const qtdItem = _parseNum(it.qtd);
                const precoItem = _parseNum(it.preco);
                tableBody.push([
                    {
                        stack: [
                            { text: String(it.desc || '-'), fontSize: 8.5, bold: true, color: '#1e293b' },
                            { text: `Cód: ${it.cod || '-'}`, fontSize: 7, color: '#94a3b8' }
                        ]
                    },
                    { text: String(qtdItem), alignment: 'center', fontSize: 8.5, color: '#475569' },
                    { text: _fmtMoney(precoItem), alignment: 'right', fontSize: 8.5, color: '#475569' },
                    { text: _fmtMoney(qtdItem * precoItem), alignment: 'right', fontSize: 8.5, bold: true, color: '#1e293b' }
                ]);
            });
        } else {
            tableBody.push([{ text: 'Nenhum item encontrado', colSpan: 4, alignment: 'center', color: '#94a3b8', fontSize: 8.5 }, {}, {}, {}]);
        }

        tableBody.push([
            { text: [{ text: 'Peso Total: ', color: '#64748b' }, { text: v.pesoStr, bold: true, color: '#1e293b' }, { text: '   |   Total Itens:', color: '#64748b' }], colSpan: 3, fontSize: 8.5, fillColor: '#f8fafc' },
            {}, {},
            { text: _fmtMoney(v.totalItensNum), alignment: 'right', fontSize: 8.5, bold: true, fillColor: '#f8fafc' }
        ]);

        if (v.freteNum > 0) {
            tableBody.push([
                { text: 'Frete:', colSpan: 3, alignment: 'right', fontSize: 8.5, bold: true, color: '#475569', fillColor: '#f8fafc' },
                {}, {},
                { text: _fmtMoney(v.freteNum), alignment: 'right', fontSize: 8.5, bold: true, fillColor: '#f8fafc' }
            ]);
        }

        tableBody.push([
            { text: 'VALOR TOTAL:', colSpan: 3, alignment: 'right', fontSize: 9.5, bold: true, color: '#15803d', fillColor: '#dcfce7' },
            {}, {},
            { text: _fmtMoney(v.totalGeral), alignment: 'right', fontSize: 9.5, bold: true, color: '#15803d', fillColor: '#dcfce7' }
        ]);

        content.push({
            table: {
                headerRows: 1,
                widths: ['*', 35, 75, 75],
                body: tableBody
            },
            layout: {
                hLineWidth: (i, node) => (i === 0 || i === 1 || i === node.table.body.length) ? 1 : 0.5,
                vLineWidth: () => 0.5,
                hLineColor: () => '#cbd5e1',
                vLineColor: () => '#cbd5e1',
                paddingLeft: () => 8,
                paddingRight: () => 8,
                paddingTop: () => 5,
                paddingBottom: () => 5
            },
            margin: [0, 4, 0, 10]
        });

        const docDef = {
            pageSize: 'A4',
            pageOrientation: 'portrait',
            pageMargins: [28, 28, 28, 28],
            content,
            styles: {
                tableHeader: {
                    fillColor: '#1e3a8a',
                    color: '#ffffff',
                    bold: true,
                    fontSize: 8
                }
            },
            defaultStyle: {
                font: 'Roboto'
            }
        };

        const safeId = String(pedido.idPedido || 'Sanai').replace(/[^\w.-]/g, '_');
        window.pdfMake.createPdf(docDef).download(`Remessa_${safeId}.pdf`);
    }

    function _printSanaiOrderSheet(pedido) {
        const win = window.open('', '_blank', 'width=900,height=800');
        if (!win) {
            alert('Por favor, permita pop-ups no seu navegador para imprimir.');
            return;
        }
        const v = _buildSanaiOrderViewData(pedido);
        const { items, totalItensNum, freteNum, totalGeral, pesoStr, transpNome, fContaStr, embVol, fullEndereco } = v;

        const rowsHtml = items.map(it => {
            const qtdItem = _parseNum(it.qtd);
            const precoItem = _parseNum(it.preco);
            const sub = qtdItem * precoItem;
            const prod = _findProductByCode(it.cod);
            let imgSrc = '';
            if (prod) {
                if (prod.url_imagens_externas && prod.url_imagens_externas.length > 0) imgSrc = prod.url_imagens_externas[0];
                else if (prod.imagem) imgSrc = prod.imagem;
            }
            const imgHtml = imgSrc && !imgSrc.includes('placehold.co')
                ? `<img src="${_escHtml(imgSrc)}" style="width:44px;height:44px;object-fit:cover;border-radius:6px;border:1px solid #e2e8f0;flex-shrink:0;">`
                : `<div style="width:44px;height:44px;background:#f1f5f9;border-radius:6px;border:1px solid #e2e8f0;flex-shrink:0;"></div>`;

            return `
                <tr>
                    <td style="padding:10px 14px;border-bottom:1px solid #e2e8f0;">
                        <div style="display:flex;align-items:center;gap:12px;">
                            ${imgHtml}
                            <div>
                                <div style="font-weight:600;font-size:13px;color:#1e293b;">${_escHtml(it.desc || '-')}</div>
                                <div style="font-size:11px;color:#94a3b8;margin-top:2px;">Cód: ${_escHtml(it.cod || '-')}</div>
                            </div>
                        </div>
                    </td>
                    <td style="padding:10px 14px;border-bottom:1px solid #e2e8f0;text-align:center;color:#475569;">${qtdItem}</td>
                    <td style="padding:10px 14px;border-bottom:1px solid #e2e8f0;text-align:right;color:#475569;">${_fmtMoney(precoItem)}</td>
                    <td style="padding:10px 14px;border-bottom:1px solid #e2e8f0;text-align:right;font-weight:600;color:#1e293b;">${_fmtMoney(sub)}</td>
                </tr>`;
        }).join('');

        const totalFooter = items.length > 0 ? `
            <tr style="background:#f8fafc;">
                <td colspan="3" style="padding:12px 14px;font-weight:700;font-size:13px;color:#475569;">
                    <div style="display:flex;justify-content:space-between;align-items:center;">
                        <span style="color:#4b5563;font-size:12px;font-weight:normal;">Peso Total: <b style="color:#1e293b;">${_escHtml(pesoStr)}</b></span>
                        <span>Total Itens:</span>
                    </div>
                </td>
                <td style="padding:12px 14px;font-weight:700;font-size:14px;color:#475569;text-align:right;">${_fmtMoney(totalItensNum)}</td>
            </tr>
            ${freteNum > 0 ? `
            <tr style="background:#f8fafc;border-top:1px solid #e2e8f0;">
                <td colspan="3" style="padding:8px 14px;font-weight:700;font-size:13px;color:#475569;text-align:right;">Frete:</td>
                <td style="padding:8px 14px;font-weight:700;font-size:14px;color:#475569;text-align:right;">${_fmtMoney(freteNum)}</td>
            </tr>` : ''}
            <tr style="background:#ecfdf5;border-top:2px solid #a7f3d0;">
                <td colspan="3" style="padding:12px 14px;font-weight:800;font-size:14px;color:#065f46;text-align:right;text-transform:uppercase;">Valor Total:</td>
                <td style="padding:12px 14px;font-weight:800;font-size:16px;color:#047857;text-align:right;">${_fmtMoney(totalGeral)}</td>
            </tr>
        ` : '';

        const html = `<!DOCTYPE html>
<html>
<head>
<meta charset="UTF-8">
<title>Remessa para Sanai - ${_escHtml(pedido.idPedido)}</title>
<style>
  body { font-family: Arial, sans-serif; margin: 0; padding: 30px; color: #333; }
  .header { text-align: center; margin-bottom: 20px; padding-bottom: 10px; border-bottom: 2px solid #ddd; }
  .header h1 { margin: 0; color: #4F46E5; }
  .header p { margin: 5px 0; color: #666; }
  .section { margin-bottom: 10px; }
  .section-title { font-size: 11px; text-transform: uppercase; color: #666; border-bottom: 1px solid #eee; padding-bottom: 2px; margin-bottom: 6px; }
  .grid { display: flex; flex-wrap: wrap; gap: 6px; margin-bottom: 6px; }
  .field { flex: 1; min-width: auto; background: #f9f9f9; padding: 4px 8px; border-radius: 5px; }
  .field-label { font-size: 9px; text-transform: uppercase; color: #888; margin-bottom: 0px; display: block; font-weight: bold; }
  .field-value { font-size: 12px; font-weight: bold; }
  .obs-box { background: #f8fafc; border: 1px solid #cbd5e1; padding: 8px; border-radius: 5px; margin-top: 6px; }
  .obs-label { font-size: 9px; text-transform: uppercase; color: #475569; margin-bottom: 2px; display: block; font-weight: bold; }
  @media print {
      body { padding: 0; }
      button { display: none; }
      .field { border: 1px solid #eee; }
  }
</style>
</head>
<body>
  <div class="header">
    <h1>Remessa para Sanai</h1>
    <p>Código: <b>${_escHtml(pedido.idPedido || '-')}</b> &nbsp;|&nbsp; Requisição: <b>${_escHtml(pedido.requisicao || '-')}</b> &nbsp;|&nbsp; Data: <b>${_escHtml(pedido.data || '-')}</b>${pedido.nfeSanai ? ` &nbsp;|&nbsp; NF-e: <b>${_escHtml(pedido.nfeSanai)}</b>` : ''}</p>
  </div>

  <div class="section">
    <div class="section-title" style="display:flex;justify-content:space-between;align-items:center;">
      <span>Dados do Cliente</span>
      <span style="font-size:11px;font-weight:normal;color:#4b5563;text-transform:uppercase;">Cód. Cliente: <b style="color:#111827;">${_escHtml(pedido.codigoCliente || SANAI_DEFAULTS.codigoCliente)}</b></span>
    </div>
    <div class="grid" style="margin-bottom:6px;">
      <div class="field" style="flex:1;">
        <span class="field-label">Cliente / Empresa</span>
        <span class="field-value">${_escHtml(pedido.empresa || SANAI_DEFAULTS.empresa)}</span>
      </div>
    </div>
    <div class="grid">
      <div class="field" style="flex:1;min-width:130px;">
        <span class="field-label">CPF / CNPJ</span>
        <span class="field-value">${_escHtml(pedido.cnpj || SANAI_DEFAULTS.cnpj)}</span>
      </div>
      <div class="field" style="flex:1;min-width:110px;">
        <span class="field-label">Inscrição Estadual</span>
        <span class="field-value">${_escHtml(pedido.ie || SANAI_DEFAULTS.ie)}</span>
      </div>
      <div class="field" style="flex:1;min-width:120px;">
        <span class="field-label">Telefone / WhatsApp</span>
        <span class="field-value">${_escHtml(SANAI_DEFAULTS.telefone)}</span>
      </div>
      <div class="field" style="flex:1.4;min-width:150px;">
        <span class="field-label">E-mail NF-e</span>
        <span class="field-value">${_escHtml(SANAI_DEFAULTS.emailNfe)}</span>
      </div>
    </div>
  </div>

  <div class="section">
    <div class="section-title">Dados de Envio</div>
    <div class="grid" style="margin-bottom:8px;">
      <div class="field" style="flex:1;">
        <span class="field-label">Destinatário</span>
        <span class="field-value">${_escHtml(pedido.destinatario || SANAI_DEFAULTS.destinatario)}</span>
      </div>
    </div>
    <div class="grid" style="margin-bottom:8px;">
      <div class="field" style="flex:2;">
        <span class="field-label">Transportadora</span>
        <span class="field-value">${_escHtml(transpNome)}</span>
      </div>
      <div class="field" style="flex:1.5;white-space:nowrap;">
        <span class="field-label">Embalagem / Vol</span>
        <span class="field-value" style="font-size:11px;">${_escHtml(embVol)}</span>
      </div>
      <div class="field" style="flex:1;">
        <span class="field-label">Valor Frete</span>
        <span class="field-value">${_escHtml(pedido.valorFrete || '-')}</span>
      </div>
      <div class="field" style="flex:1;">
        <span class="field-label">Frete por</span>
        <span class="field-value" style="font-size:11px;">${_escHtml(fContaStr)}</span>
      </div>
    </div>
    <div class="grid">
      <div class="field" style="flex:1;">
        <span class="field-label">Endereço de Entrega Completo</span>
        <span class="field-value" style="font-size:11px;">${_escHtml(fullEndereco)}</span>
      </div>
    </div>
  </div>

  ${pedido.observacao ? `
  <div class="section">
    <div class="obs-box">
      <span class="obs-label">Observações</span>
      <div style="font-size:13px;white-space:pre-wrap;">${_escHtml(pedido.observacao)}</div>
    </div>
  </div>` : ''}

  <div class="section" style="margin-top:16px;">
    <div class="section-title" style="color:#1e40af;border-color:#93c5fd;">Itens da Remessa: ${_escHtml(pedido.idPedido || '')} (Req. ${_escHtml(pedido.requisicao || '-')})</div>
    <table style="width:100%;border-collapse:collapse;margin-top:8px;border:1px solid #e2e8f0;border-radius:8px;overflow:hidden;">
      <thead>
        <tr style="background:#1e3a8a;color:#ffffff;">
          <th style="padding:10px 14px;text-align:left;font-size:11px;text-transform:uppercase;letter-spacing:0.5px;">Produto</th>
          <th style="padding:10px 14px;text-align:center;font-size:11px;text-transform:uppercase;letter-spacing:0.5px;">Qtd</th>
          <th style="padding:10px 14px;text-align:right;font-size:11px;text-transform:uppercase;letter-spacing:0.5px;">Valor Unitário</th>
          <th style="padding:10px 14px;text-align:right;font-size:11px;text-transform:uppercase;letter-spacing:0.5px;">Valor Total</th>
        </tr>
      </thead>
      <tbody>
        ${rowsHtml}
        ${totalFooter}
      </tbody>
    </table>
  </div>

  <div style="text-align:center;margin-top:40px;">
    <button onclick="window.print()" style="background:#4F46E5;color:white;border:none;padding:10px 20px;font-size:16px;border-radius:5px;cursor:pointer;">Imprimir</button>
  </div>
  <script>window.onload = function() { window.print(); };</script>
</body>
</html>`;
        win.document.open();
        win.document.write(html);
        win.document.close();
    }

    function _printSanaiMarker(pedido, smallMarker = false) {
        const win = window.open('', '_blank', 'width=850,height=750');
        if (!win) {
            alert('Por favor, permita pop-ups no seu navegador para imprimir.');
            return;
        }
        const transpNome = _resolveTransportadoraNome(pedido.transportadora);
        const showTransp = transpNome && !transpNome.toUpperCase().includes('RETIRADA') && !transpNome.toUpperCase().includes('PROPRIO');
        const pageMedia = smallMarker ? '@page { size: A6 portrait; margin: 0; }' : '@page { size: A4 landscape; margin: 0; }';
        const nameFontSize = smallMarker ? '56px' : '140px';
        const serviceFontSize = smallMarker ? '24px' : '48px';
        const detailsLargeSize = smallMarker ? '18px' : '36px';
        const nfeNum = String(pedido.nfeSanai || '').trim();

        const html = `<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="UTF-8">
<title>Marcador Sanai - ${_escHtml(pedido.idPedido)}</title>
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body { font-family: 'Arial Black', Gadget, sans-serif; background: #fff; padding: 14px; display: flex; flex-direction: column; justify-content: center; align-items: center; width: 100vw; height: 100vh; text-align: center; overflow: hidden; }
  .company-name { font-size: ${nameFontSize}; font-weight: 900; color: #000; line-height: 0.95; margin-bottom: 14px; text-transform: uppercase; width: 100%; }
  .subtitle { font-size: ${serviceFontSize}; font-family: Arial, sans-serif; border-top: 6px solid #000; padding-top: 12px; margin-bottom: 10px; width: 85%; }
  .details { font-size: ${detailsLargeSize}; color: #222; font-family: Arial, sans-serif; }
  @media print { body { padding: 0; margin: 0; } ${pageMedia} }
</style>
</head>
<body>
  <div class="company-name" id="company-name">SANAI</div>
  <div class="subtitle">A/C ${_escHtml((pedido.destinatario || 'EVERTON').toUpperCase())} • ${_escHtml((pedido.cidadeUf || 'PAULISTA - PE').toUpperCase())}</div>
  <div class="details"><strong>${_escHtml(pedido.idPedido)}</strong> | <strong>NF-e: ${_escHtml(nfeNum)}</strong></div>
  ${showTransp ? `<div class="details" style="margin-top:12px;">Transportadora: <strong>${_escHtml(transpNome.toUpperCase())}</strong></div>` : ''}
  <script>window.onload = function(){ window.print(); };</script>
</body>
</html>`;
        win.document.write(html);
        win.document.close();
    }

    function _openSanaiColeta(pedido) {
        if (typeof window.openSolicitarColetaModal !== 'function') {
            alert('Modal de Solicitar Coleta não está disponível.');
            return;
        }
        let dimensoes = '32 cm x 68 cm x 15 cm';
        if (pedido.embalagem && String(pedido.embalagem).includes('/')) {
            const p = String(pedido.embalagem).split('/');
            if (p.length >= 4 && (p[1] || p[2] || p[3])) {
                dimensoes = `${p[2] || '-'} m x ${p[3] || '-'} m x ${p[1] || '-'} m`;
            }
        }
        const enderecoStr = `${pedido.endereco || SANAI_DEFAULTS.endereco}, ${pedido.numeroEndereco || SANAI_DEFAULTS.numeroEndereco} - ${pedido.bairro || SANAI_DEFAULTS.bairro}`;
        window.openSolicitarColetaModal({
            codigoSatg: `${pedido.idPedido} (Req. ${pedido.requisicao || '-'})`,
            cliente: `${pedido.empresa || SANAI_DEFAULTS.empresa} (A/C ${pedido.destinatario || 'Everton'})`,
            cnpj: pedido.cnpj || SANAI_DEFAULTS.cnpj,
            enderecoStr,
            cidadeUf: pedido.cidadeUf || SANAI_DEFAULTS.cidadeUf,
            cep: pedido.cep || SANAI_DEFAULTS.cep,
            freteConta: pedido.freteConta !== undefined ? String(pedido.freteConta) : '0',
            volumes: pedido.volume || '1',
            pesoTotal: String(_parseNum(pedido.pesoTotal) || 0),
            dimensoes,
            notaFiscal: pedido.nfeSanai || '',
            transportadoraEmail: _resolveTransportadoraEmail(pedido.transportadora)
        });
    }

    function _bindModalEvents() {
        if (_eventsBound) return;
        _eventsBound = true;

        const listModal = document.getElementById('sanai-pedidos-list-modal');
        const formModal = document.getElementById('sanai-pedido-form-modal');

        document.getElementById('btn-fechar-sanai-pedidos-list')?.addEventListener('click', closeListModal);
        document.getElementById('btn-novo-pedido-sanai')?.addEventListener('click', () => openFormModal(null));
        document.getElementById('sanai-pedidos-search')?.addEventListener('input', _renderListTable);

        document.getElementById('btn-fechar-sanai-pedido-form')?.addEventListener('click', closeFormModal);
        document.getElementById('btn-cancelar-sanai-pedido-form')?.addEventListener('click', closeFormModal);
        document.getElementById('sanai-pedido-form')?.addEventListener('submit', _saveOrder);

        document.getElementById('sanai-form-requisicao')?.addEventListener('change', (e) => {
            if (!_currentEditId) {
                _loadItemsFromRequisicao(e.target.value);
            }
        });
        document.getElementById('sanai-btn-recarregar-req-itens')?.addEventListener('click', () => {
            const reqCode = document.getElementById('sanai-form-requisicao')?.value;
            if (!reqCode) return;
            if (_currentItems.length === 0 || confirm(`Substituir os itens atuais pelos itens da requisição ${reqCode}?`)) {
                _loadItemsFromRequisicao(reqCode);
            }
        });

        document.getElementById('sanai-form-peso')?.addEventListener('input', () => {
            _pesoManuallyEdited = true;
        });
        document.getElementById('sanai-form-frete-val')?.addEventListener('input', _recalculateTotals);

        document.getElementById('btn-imprimir-ficha-sanai-form')?.addEventListener('click', () => {
            const draft = _collectCurrentFormOrder();
            draft._isDraft = true;
            draft.data = new Date().toLocaleDateString('pt-BR');
            _printSanaiOrderSheet(draft);
        });
        document.getElementById('btn-baixar-ficha-sanai-form')?.addEventListener('click', () => {
            const draft = _collectCurrentFormOrder();
            draft._isDraft = true;
            draft.data = new Date().toLocaleDateString('pt-BR');
            _downloadSanaiOrderPdf(draft);
        });

        // Pesquisa rápida para adicionar item extra ao pedido Sanai
        const addSearch = document.getElementById('sanai-add-item-search');
        const addResults = document.getElementById('sanai-add-item-results');
        if (addSearch && addResults) {
            addSearch.addEventListener('input', () => {
                const q = _normalizeStr(addSearch.value);
                if (!q || q.length < 2) {
                    addResults.classList.add('hidden');
                    return;
                }
                const matches = (_allProducts || []).filter(p =>
                    _normalizeStr(`${p.codigo} ${p.descricao}`).includes(q)
                ).slice(0, 12);

                if (matches.length === 0) {
                    addResults.innerHTML = `<div class="px-3 py-2 text-xs text-gray-500">Nenhum produto encontrado.</div>`;
                } else {
                    addResults.innerHTML = matches.map(p => {
                        const custo = _parseNum(p.preco_de_custo) || _parseNum(p.preco);
                        return `<button type="button" class="sanai-extra-prod w-full text-left px-3 py-2 text-xs hover:bg-purple-50 border-b border-gray-50 flex justify-between gap-2" data-cod="${_escHtml(p.codigo)}">
                            <span><b>${_escHtml(p.codigo)}</b> — ${_escHtml(p.descricao)}</span>
                            <span class="text-purple-700 font-semibold shrink-0">${_fmtMoney(custo)}</span>
                        </button>`;
                    }).join('');
                }
                addResults.classList.remove('hidden');

                addResults.querySelectorAll('.sanai-extra-prod').forEach(btn => {
                    btn.onclick = () => {
                        const prod = _findProductByCode(btn.dataset.cod);
                        if (prod) {
                            _currentItems.push({
                                cod: String(prod.codigo || '').trim(),
                                desc: String(prod.descricao || prod.codigo || '').trim(),
                                qtd: 1,
                                preco: _parseNum(prod.preco_de_custo) || _parseNum(prod.preco),
                                pesoUnit: getProductUnitWeight(prod)
                            });
                            _renderFormItems();
                        }
                        addSearch.value = '';
                        addResults.classList.add('hidden');
                    };
                });
            });
            document.addEventListener('click', (e) => {
                if (!e.target.closest('#sanai-add-item-wrapper')) {
                    addResults.classList.add('hidden');
                }
            });
        }

        if (listModal) {
            listModal.addEventListener('click', (e) => {
                if (e.target === listModal) closeListModal();
            });
        }
        if (formModal) {
            formModal.addEventListener('click', (e) => {
                if (e.target === formModal) closeFormModal();
            });
        }

        _bindTransportadoraSearch();
    }

    async function openListModal() {
        _bindModalEvents();
        const modal = document.getElementById('sanai-pedidos-list-modal');
        if (!modal) return;
        modal.classList.remove('hidden');
        modal.classList.add('flex');
        await Promise.all([_fetchPedidosSanai(), _ensureTransportadorasLoaded()]);
    }

    function closeListModal() {
        const modal = document.getElementById('sanai-pedidos-list-modal');
        if (modal) {
            modal.classList.add('hidden');
            modal.classList.remove('flex');
        }
    }

    async function openFormModal(pedido = null) {
        _bindModalEvents();
        await _ensureTransportadorasLoaded();

        const isEdit = Boolean(pedido && pedido.idPedido);
        _currentEditId = isEdit ? pedido.idPedido : null;
        _pesoManuallyEdited = isEdit && Boolean(String(pedido.pesoTotal || '').trim());

        const titleEl = document.getElementById('sanai-pedido-form-title');
        if (titleEl) {
            titleEl.textContent = isEdit ? `Editar Pedido Sanai: ${pedido.idPedido}` : 'Novo Pedido Sanai (Filial PE)';
        }

        _populateRequisicaoSelect(isEdit ? pedido.requisicao : '');

        document.getElementById('sanai-form-situacao').value = (isEdit && pedido.situacao) ? pedido.situacao : 'Em Aberto';
        document.getElementById('sanai-form-codcliente').value = (isEdit && pedido.codigoCliente) ? pedido.codigoCliente : SANAI_DEFAULTS.codigoCliente;
        document.getElementById('sanai-form-empresa').value = (isEdit && pedido.empresa) ? pedido.empresa : SANAI_DEFAULTS.empresa;
        document.getElementById('sanai-form-nfe').value = isEdit ? (pedido.nfeSanai || '') : '';
        document.getElementById('sanai-form-observacao').value = isEdit ? (pedido.observacao || '') : '';

        document.getElementById('sanai-form-destinatario').value = (isEdit && pedido.destinatario) ? pedido.destinatario : SANAI_DEFAULTS.destinatario;
        document.getElementById('sanai-form-transportadora').value = isEdit ? (pedido.transportadora || '') : '';
        _syncTransportadoraInputUI();
        document.getElementById('sanai-form-frete-conta').value = (isEdit && pedido.freteConta !== undefined && pedido.freteConta !== '') ? String(pedido.freteConta) : SANAI_DEFAULTS.freteConta;
        document.getElementById('sanai-form-frete-val').value = isEdit ? (pedido.valorFrete || '') : '';
        document.getElementById('sanai-form-volume').value = isEdit ? (pedido.volume || '') : '';
        document.getElementById('sanai-form-peso').value = isEdit ? (pedido.pesoTotal || '') : '';

        const embRaw = isEdit ? String(pedido.embalagem || '') : '';
        if (embRaw.includes('/')) {
            const p = embRaw.split('/');
            document.getElementById('sanai-form-emb-tipo').value = p[0] || '';
            document.getElementById('sanai-form-emb-alt').value = p[1] || '';
            document.getElementById('sanai-form-emb-larg').value = p[2] || '';
            document.getElementById('sanai-form-emb-comp').value = p[3] || '';
        } else {
            document.getElementById('sanai-form-emb-tipo').value = embRaw || 'Caixa';
            document.getElementById('sanai-form-emb-alt').value = '';
            document.getElementById('sanai-form-emb-larg').value = '';
            document.getElementById('sanai-form-emb-comp').value = '';
        }

        document.getElementById('sanai-form-cep').value = (isEdit && pedido.cep) ? pedido.cep : SANAI_DEFAULTS.cep;
        document.getElementById('sanai-form-endereco').value = (isEdit && pedido.endereco) ? pedido.endereco : SANAI_DEFAULTS.endereco;
        document.getElementById('sanai-form-numero-end').value = (isEdit && pedido.numeroEndereco) ? pedido.numeroEndereco : SANAI_DEFAULTS.numeroEndereco;
        document.getElementById('sanai-form-bairro').value = (isEdit && pedido.bairro) ? pedido.bairro : SANAI_DEFAULTS.bairro;
        document.getElementById('sanai-form-cidade-uf').value = (isEdit && pedido.cidadeUf) ? pedido.cidadeUf : SANAI_DEFAULTS.cidadeUf;

        if (isEdit) {
            _currentItems = _parseItemsFromOrder(pedido);
            _renderFormItems();
        } else {
            _currentItems = [];
            // Se houver só 1 requisição ou se a busca da tabela tiver filtrado uma requisição, pré-seleciona automaticamente!
            const ordersSearch = document.getElementById('orders-search-input')?.value?.trim() || '';
            const matchingSaida = ordersSearch
                ? (_allSaidasSanai || []).find(s => String(s.orderCode).toLowerCase() === ordersSearch.toLowerCase())
                : null;
            if (matchingSaida) {
                document.getElementById('sanai-form-requisicao').value = matchingSaida.orderCode;
                _loadItemsFromRequisicao(matchingSaida.orderCode);
            } else {
                _renderFormItems();
            }
        }

        const formModal = document.getElementById('sanai-pedido-form-modal');
        if (formModal) {
            formModal.classList.remove('hidden');
            formModal.classList.add('flex');
        }
    }

    function closeFormModal() {
        const formModal = document.getElementById('sanai-pedido-form-modal');
        if (formModal) {
            formModal.classList.add('hidden');
            formModal.classList.remove('flex');
        }
        _currentEditId = null;
        _currentItems = [];
        _pesoManuallyEdited = false;
    }

    function init(config = {}) {
        if (Array.isArray(config.allProducts)) _allProducts = config.allProducts;
        if (Array.isArray(config.allSaidasSanai)) _allSaidasSanai = config.allSaidasSanai;
    }

    return {
        init,
        openListModal,
        closeListModal,
        openFormModal,
        closeFormModal,
        refresh: _fetchPedidosSanai
    };
})();
