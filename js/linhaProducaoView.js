import { API_URLS } from './apiConfig.js';
import { getProducaoPrazoInfo, getProductUnitWeight, formatWeightKg, isEstoqueOrcamento } from './utils.js?v=202612151350';

(function () {
    const STORAGE_KEY_LP_PUBLIC_FILTERS = 'mks_linha_producao_public_filters';

    let _allPedidos = [];
    let _preProducaoItems = [];
    let _garantiaProducaoItems = [];
    let _garantiaItensDetalhe = [];
    let _satgData = [];
    let _usuariosMap = {};
    let _productsMap = {};

    let _selectedResponsaveis = new Set();
    let _prefsLoaded = false;
    let _isFetching = false;
    let _pendingRefresh = false;

    const _dom = {};

    function _cacheDom() {
        _dom.content = document.getElementById('production-line-view-content');
        _dom.respContainer = document.getElementById('filter-responsavel-lp-container');
        _dom.respBtn = document.getElementById('filter-responsavel-lp-btn');
        _dom.respLabel = document.getElementById('filter-responsavel-lp-label');
        _dom.respMenu = document.getElementById('filter-responsavel-lp-menu');
        _dom.respOptions = document.getElementById('filter-responsavel-lp-options');
        _dom.statusSelect = document.getElementById('filter-status-lp');
        _dom.tipoSelect = document.getElementById('filter-tipo-lp');
        _dom.searchInput = document.getElementById('filter-search-lp');
        _dom.searchClear = document.getElementById('filter-search-lp-clear');
        _dom.countBadge = document.getElementById('lp-items-count-badge');
        _dom.pedidosBadge = document.getElementById('lp-pedidos-count-badge');
        _dom.refreshBtn = document.getElementById('lp-refresh-btn');
        _dom.refreshIcon = document.getElementById('lp-refresh-icon');
        _dom.printBtn = document.getElementById('print-production-line-btn');
        _dom.syncBadge = document.getElementById('lp-sync-badge');
        _dom.syncDot = document.getElementById('lp-sync-dot');
        _dom.syncText = document.getElementById('lp-sync-text');
        _dom.lastUpdated = document.getElementById('lp-last-updated');
    }

    function _escapeHtml(str) {
        return String(str || '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    function _parseNumber(val) {
        if (typeof val === 'number') return isNaN(val) ? 0 : val;
        if (!val) return 0;
        let s = String(val).replace(/[^\d.,-]/g, '').trim();
        if (!s) return 0;
        if (s.includes(',') && s.includes('.')) {
            s = s.replace(/\./g, '').replace(',', '.');
        } else if (s.includes(',')) {
            s = s.replace(',', '.');
        }
        const n = parseFloat(s);
        return isNaN(n) ? 0 : n;
    }

    function _parseDate(dateStr) {
        if (!dateStr) return null;
        const s = String(dateStr).trim();
        if (!s) return null;
        if (s.includes('/')) {
            const parts = s.split(' ')[0].split('/');
            if (parts.length === 3) return new Date(parts[2], parts[1] - 1, parts[0]);
        }
        if (s.includes('-')) {
            const parts = s.split(' ')[0].split('-');
            if (parts.length === 3) return new Date(parts[0], parts[1] - 1, parts[2]);
        }
        const d = new Date(s);
        return isNaN(d) ? null : d;
    }

    function _getVendedorName(vendedor) {
        if (!vendedor) return '-';
        if (typeof vendedor === 'object') {
            if (vendedor.nome && typeof vendedor.nome === 'string' && vendedor.nome.trim()) {
                vendedor = vendedor.nome.trim();
            } else if (vendedor.id !== undefined && vendedor.id !== null && vendedor.id !== 0 && vendedor.id !== '0') {
                vendedor = vendedor.id;
            } else {
                return '-';
            }
        }
        const v = String(vendedor).trim();
        if (!v || v === '-' || v === '0' || v === 'ID: 0' || v === '[object Object]' || v === 'null' || v === 'undefined') return '-';
        if (v === '15596443455') return 'Reginaldo Araujo de Souza';
        if (v === '15596443462') return 'Julio Martins dos Santos';
        if (v === '15596442848') return 'Rodrigo Carbone';
        if (v.includes('ID:')) {
            const id = v.replace('ID:', '').trim();
            if (id === '15596443455') return 'Reginaldo Araujo de Souza';
            if (id === '15596443462') return 'Julio Martins dos Santos';
            if (id === '15596442848') return 'Rodrigo Carbone';
            if (!id || id === '0') return '-';
        }
        const vLower = v.toLowerCase();
        if (vLower === 'e-commerce' || vLower === 'ecommerce' || vLower.includes('loja integrada')) {
            return 'E-Commerce';
        }
        return v;
    }

    function _parseItens(raw, producaoData = {}, pedidoId = '', altPedidoId = '') {
        const results = [];
        if (!raw) return results;

        const itemStrings = String(raw).split(/(?=\([^,]+,\s*\d+)/).filter(Boolean);
        itemStrings.forEach((itemStr, index) => {
            let content = itemStr.trim();
            if (!content) return;
            if (content.startsWith('(')) content = content.substring(1).trim();
            if (content.endsWith(')')) {
                const openCount = (content.match(/\(/g) || []).length;
                const closeCount = (content.match(/\)/g) || []).length;
                if (closeCount > openCount) content = content.substring(0, content.length - 1).trim();
            }

            const parts = content.split(',').map(s => s.trim());
            if (parts.length >= 3) {
                const sku = parts[0];
                const qty = parseFloat(parts[1]) || 1;
                let valPart = parts[2];
                let status = 'OK';

                if (valPart.includes('|')) {
                    const sub = valPart.split('|');
                    valPart = sub[0];
                    status = sub[1] || 'OK';
                }

                const key1 = `${pedidoId}-${index}`;
                const key2 = altPedidoId ? `${altPedidoId}-${index}` : null;
                let extra = producaoData[key1] || (key2 ? producaoData[key2] : null);
                if (!extra && producaoData && typeof producaoData === 'object') {
                    const found = Object.entries(producaoData).find(([k]) => k.endsWith(`-${index}`));
                    if (found) extra = found[1];
                }

                results.push({
                    codigo: sku,
                    quantidade: qty,
                    quantidadeProducao: (extra && extra.quantidade !== undefined && extra.quantidade !== '') ? (parseFloat(extra.quantidade) || qty) : qty,
                    valor: _parseNumber(valPart) || 0,
                    status: (extra && extra.status) ? extra.status : status,
                    descricaoPersonalizada: (extra && extra.descricao) ? extra.descricao : '',
                    dataProducao: (extra && extra.data) ? extra.data : '',
                    responsavel: (extra && extra.responsavel) ? extra.responsavel : '',
                    vendedorProducao: (extra && extra.vendedor) ? extra.vendedor : '',
                    orcamentoProducao: (extra && extra.orcamento) ? extra.orcamento : '',
                    origemProducao: (extra && extra.origem) ? extra.origem : '',
                    dataFinalizado: (extra && extra.dataFinalizado) ? extra.dataFinalizado : '',
                    index
                });
            }
        });

        return results;
    }

    function _getSatgResponsavel(idPedido, orcamento) {
        if (!_satgData || _satgData.length === 0) return '';
        const cleanPed = String(idPedido || '').trim().replace(/^GAR-/, '');
        const cleanOrc = String(orcamento || '').trim().replace(/^SAT-G:\s*/i, '');

        const sat = _satgData.find(s => {
            const sPed = String(s.idPedido || '').trim().replace(/^GAR-/, '');
            const sCod = String(s.codigo || '').trim().replace(/^SAT-G:\s*/i, '');
            if (cleanPed && sPed && sPed === cleanPed) return true;
            if (cleanOrc && sCod && sCod === cleanOrc) return true;
            return false;
        });

        if (sat && sat.responsavel) {
            const val = String(sat.responsavel).trim();
            return _usuariosMap[val.toLowerCase()] || val;
        }
        return '';
    }

    function _loadFilterPrefs() {
        try {
            const raw = localStorage.getItem(STORAGE_KEY_LP_PUBLIC_FILTERS);
            return raw ? JSON.parse(raw) : {};
        } catch (_) {
            return {};
        }
    }

    function _saveFilterPrefs() {
        try {
            const prefs = {
                tipo: _dom.tipoSelect ? _dom.tipoSelect.value : 'TODOS',
                status: _dom.statusSelect ? _dom.statusSelect.value : 'EM PRODUÇÃO',
                responsaveis: Array.from(_selectedResponsaveis)
            };
            localStorage.setItem(STORAGE_KEY_LP_PUBLIC_FILTERS, JSON.stringify(prefs));
        } catch (e) {
            console.warn('[LinhaProducaoView] Erro ao salvar filtros:', e);
        }
    }

    function _updateRespLabel() {
        if (!_dom.respLabel) return;
        if (_selectedResponsaveis.size === 0) {
            _dom.respLabel.textContent = 'Todos';
            if (_dom.respBtn) _dom.respBtn.title = 'Todos os responsáveis';
            return;
        }
        const labels = Array.from(_selectedResponsaveis).map(v => v === 'SEM_RESP' ? 'Sem Responsável' : v);
        if (labels.length === 1) {
            _dom.respLabel.textContent = labels[0];
        } else if (labels.length === 2) {
            _dom.respLabel.textContent = labels.join(', ');
        } else {
            _dom.respLabel.textContent = `${labels.length} selecionados`;
        }
        if (_dom.respBtn) _dom.respBtn.title = labels.join(', ');
    }

    function _renderRespOptions(responsaveis, savedPrefs) {
        if (!_dom.respOptions) return;

        if (!_prefsLoaded && (_allPedidos.length > 0 || _preProducaoItems.length > 0 || _garantiaProducaoItems.length > 0)) {
            _prefsLoaded = true;
            if (Array.isArray(savedPrefs.responsaveis)) {
                _selectedResponsaveis = new Set(
                    savedPrefs.responsaveis.map(v => String(v || '').toUpperCase().trim()).filter(v => v && v !== 'TODOS')
                );
            }
        }

        if (_prefsLoaded) {
            const validSet = new Set(['SEM_RESP', ...responsaveis]);
            for (const val of Array.from(_selectedResponsaveis)) {
                if (!validSet.has(val)) {
                    _selectedResponsaveis.delete(val);
                }
            }
        }

        const prevScroll = _dom.respOptions.scrollTop;
        const isAllSelected = _selectedResponsaveis.size === 0;

        const buildCheckboxRow = (value, labelText, checked, isTodos = false) => `
            <label class="flex items-center justify-between px-3 py-2 hover:bg-blue-50/70 cursor-pointer transition-colors select-none text-sm text-gray-700 ${isTodos ? 'bg-gray-50/80 font-bold' : ''}">
                <span class="flex items-center gap-2.5 min-w-0">
                    <input type="checkbox" ${isTodos ? 'data-lp-resp-todos="true"' : `value="${_escapeHtml(value)}" data-lp-resp-item="true"`} ${checked ? 'checked' : ''} class="w-4 h-4 text-blue-600 border-gray-300 rounded focus:ring-blue-500 cursor-pointer shrink-0">
                    <span class="truncate">${_escapeHtml(labelText)}</span>
                </span>
                ${isTodos && !isAllSelected ? '<span class="text-[11px] font-bold text-blue-600 hover:underline shrink-0 ml-2">Limpar</span>' : ''}
            </label>
        `;

        let html = buildCheckboxRow('TODOS', 'Todos', isAllSelected, true);
        responsaveis.forEach(resp => {
            html += buildCheckboxRow(resp, resp, _selectedResponsaveis.has(resp));
        });
        html += buildCheckboxRow('SEM_RESP', 'Sem Responsável', _selectedResponsaveis.has('SEM_RESP'));

        _dom.respOptions.innerHTML = html;
        _dom.respOptions.scrollTop = prevScroll;

        const todosCb = _dom.respOptions.querySelector('input[data-lp-resp-todos="true"]');
        if (todosCb) {
            todosCb.addEventListener('change', () => {
                _selectedResponsaveis.clear();
                _saveFilterPrefs();
                _renderProductionLine();
            });
        }

        _dom.respOptions.querySelectorAll('input[data-lp-resp-item="true"]').forEach(cb => {
            cb.addEventListener('change', () => {
                const val = String(cb.value || '').toUpperCase().trim();
                if (cb.checked) {
                    _selectedResponsaveis.add(val);
                } else {
                    _selectedResponsaveis.delete(val);
                }
                _saveFilterPrefs();
                _renderProductionLine();
            });
        });

        _updateRespLabel();
    }

    function _renderProductionLine() {
        if (!_dom.content) return;

        const savedPrefs = _loadFilterPrefs();
        if (_dom.statusSelect && _dom.statusSelect.dataset.prefsLoaded !== 'true') {
            _dom.statusSelect.dataset.prefsLoaded = 'true';
            if (savedPrefs.status && Array.from(_dom.statusSelect.options).some(o => o.value === savedPrefs.status)) {
                _dom.statusSelect.value = savedPrefs.status;
            }
        }
        if (_dom.tipoSelect && _dom.tipoSelect.dataset.prefsLoaded !== 'true') {
            _dom.tipoSelect.dataset.prefsLoaded = 'true';
            if (savedPrefs.tipo && Array.from(_dom.tipoSelect.options).some(o => o.value === savedPrefs.tipo)) {
                _dom.tipoSelect.value = savedPrefs.tipo;
            }
        }

        const aggregatedItems = {};
        const linkedOrcSkuSet = new Set();

        _allPedidos.forEach(p => {
            const numeroPedido = p.numero || p.número || 'N/A';
            const finalId = p.id_pedido || p.id || '';
            const itensRaw = p.itens || p.Itens || '';
            const parsedItens = _parseItens(itensRaw, p.detalhesProducao || {}, finalId, numeroPedido);
            const empresa = p.contato_nome || p['contato nome'] || p.cliente || 'N/A';
            const orderVendedorFull = _getVendedorName(p.vendedor || '');
            const orderVendedor = (orderVendedorFull && orderVendedorFull !== '-') ? orderVendedorFull.split(' ')[0] : '';
            const orcamento = String(p.orcamento || p.orçamento || '').trim();
            const dataPedido = p.data || p.data_criacao || '';

            parsedItens.forEach(item => {
                const s = String(item.status || 'OK').toUpperCase().trim();
                const isProducao = s === 'EM PRODUÇÃO' || s === 'PRODUCAO' || s === 'EM PRODUCAO' || s === 'AGUARDANDO RETIRADA' || s === 'FINALIZADO';
                if (!isProducao) return;

                const codigo = String(item.codigo).trim();
                if (orcamento && orcamento !== '0') {
                    linkedOrcSkuSet.add(`${orcamento}_${codigo}`);
                }
                const itemVendFull = item.vendedorProducao ? _getVendedorName(item.vendedorProducao) : '';
                const itemVendedor = (itemVendFull && itemVendFull !== '-') ? itemVendFull.split(' ')[0] : orderVendedor;
                const itemOrc = String(item.orcamentoProducao || orcamento || '').trim();
                const itemIsEstoque = isEstoqueOrcamento(itemOrc, item.origemProducao);
                const key = `${codigo}_${numeroPedido}_${item.descricaoPersonalizada || ''}_${itemOrc}`;

                if (!aggregatedItems[key]) {
                    const prod = _productsMap[codigo];
                    aggregatedItems[key] = {
                        codigo,
                        descricao: item.descricaoPersonalizada || (prod && prod.descricao) || codigo,
                        imgUrl: (prod && prod.url_imagens_externas && prod.url_imagens_externas[0]) || '',
                        quantidadeTotal: 0,
                        data: item.dataProducao || dataPedido,
                        dataFinalizado: item.dataFinalizado || '',
                        vendedor: itemVendedor,
                        empresa,
                        orcamento: itemOrc,
                        numeroPedido,
                        status: item.status || 'EM PRODUÇÃO',
                        responsavel: item.responsavel || '',
                        isPreProducao: false,
                        isGarantia: false,
                        isEstoque: itemIsEstoque,
                        tipo: itemIsEstoque ? 'ESTOQUE' : 'VENDAS'
                    };
                } else if (item.vendedorProducao && itemVendedor) {
                    aggregatedItems[key].vendedor = itemVendedor;
                }
                aggregatedItems[key].quantidadeTotal += (parseFloat(item.quantidadeProducao ?? item.quantidade) || 0);
            });
        });

        _preProducaoItems.forEach(pre => {
            const preSku = String(pre.sku || pre.codigo || '').trim();
            const preOrc = String(pre.orcamento || '').trim();
            if (!preSku || !preOrc) return;
            if (linkedOrcSkuSet.has(`${preOrc}_${preSku}`)) return;

            const s = String(pre.status || 'EM PRODUÇÃO').toUpperCase().trim();
            const isProducao = s === 'EM PRODUÇÃO' || s === 'PRODUCAO' || s === 'EM PRODUCAO' || s === 'AGUARDANDO RETIRADA' || s === 'FINALIZADO';
            if (!isProducao) return;

            const preDesc = pre.descricaocomplementar || pre.descricaoPersonalizada || pre.descricao || '';
            const preVendFull = _getVendedorName(pre.vendedor || '');
            const preVendedor = (preVendFull && preVendFull !== '-') ? preVendFull.split(' ')[0] : '';
            const prod = _productsMap[preSku];
            const preIsEstoque = isEstoqueOrcamento(preOrc, pre.origem);

            const key = `PRE_${preSku}_${preOrc}`;
            if (!aggregatedItems[key]) {
                aggregatedItems[key] = {
                    codigo: preSku,
                    descricao: preDesc || (prod && prod.descricao) || preSku,
                    imgUrl: (prod && prod.url_imagens_externas && prod.url_imagens_externas[0]) || '',
                    quantidadeTotal: parseFloat(pre.quantidade) || 1,
                    data: pre.data || '',
                    dataFinalizado: pre.dataFinalizado || '',
                    vendedor: preVendedor,
                    empresa: '',
                    orcamento: preOrc,
                    numeroPedido: '',
                    status: pre.status || 'EM PRODUÇÃO',
                    responsavel: pre.responsavel || '',
                    isPreProducao: true,
                    isGarantia: false,
                    isEstoque: preIsEstoque,
                    tipo: preIsEstoque ? 'ESTOQUE' : 'VENDAS'
                };
            }
        });

        _garantiaProducaoItems.forEach(gar => {
            const garSku = String(gar.sku || '').trim();
            const garPid = String(gar.pedidoId || '').trim();
            const garIdx = gar.itemIndex !== undefined && gar.itemIndex !== null ? String(gar.itemIndex) : '';
            const s = String(gar.status || 'EM PRODUÇÃO').toUpperCase().trim();
            const isProducao = s === 'EM PRODUÇÃO' || s === 'PRODUCAO' || s === 'EM PRODUCAO' || s === 'AGUARDANDO RETIRADA' || s === 'FINALIZADO';
            if (!isProducao) return;

            let respSat = gar.vendedor || gar.responsavelSat || '';
            if (!respSat) {
                respSat = _getSatgResponsavel(garPid, gar.orcamento);
            }

            const cleanGarPed = garPid.replace(/^GAR-/, '');
            const detalheGar = _garantiaItensDetalhe.find(d => {
                const dPed = String(d.idPedido || '').trim().replace(/^GAR-/, '');
                const dProd = String(d.idProduto || '').trim();
                return cleanGarPed && dPed === cleanGarPed && dProd === garSku;
            });

            const prod = _productsMap[garSku];
            const rawGarDesc = gar.descricaocomplementar || gar.descricaoPersonalizada || gar.descricao || '';
            const customGarDesc = (detalheGar && detalheGar.descricao) ? String(detalheGar.descricao).trim() : '';
            const garDesc = (customGarDesc && (!rawGarDesc || (prod && prod.descricao && rawGarDesc.trim() === String(prod.descricao).trim())))
                ? customGarDesc
                : (rawGarDesc || customGarDesc);
            const garObs = String(gar.observacoes || gar.observacao || (detalheGar && detalheGar.observacoes) || '').trim();

            const key = `GAR_${garPid}_${garIdx}_${garSku}`;
            if (!aggregatedItems[key]) {
                aggregatedItems[key] = {
                    codigo: garSku,
                    descricao: garDesc || (prod && prod.descricao) || garSku,
                    observacao: garObs,
                    imgUrl: (prod && prod.url_imagens_externas && prod.url_imagens_externas[0]) || '',
                    quantidadeTotal: parseFloat(gar.quantidade) || 1,
                    data: gar.data || '',
                    dataFinalizado: gar.dataFinalizado || '',
                    vendedor: respSat || '',
                    empresa: gar.cliente || '',
                    orcamento: gar.orcamento || '',
                    numeroPedido: garPid,
                    status: gar.status || 'EM PRODUÇÃO',
                    responsavel: gar.responsavel || '',
                    isPreProducao: false,
                    isGarantia: true,
                    tipo: 'GARANTIA'
                };
            }
        });

        let itemsArray = Object.values(aggregatedItems);

        const responsaveisSet = new Set();
        itemsArray.forEach(item => {
            const r = String(item.responsavel || '').trim().toUpperCase();
            if (r && r !== '-' && r !== 'SEM_RESP' && r !== 'SEM RESPONSÁVEL' && r !== 'SEM RESPONSAVEL') {
                responsaveisSet.add(r);
            }
        });
        const responsaveis = Array.from(responsaveisSet).sort((a, b) => a.localeCompare(b, 'pt-BR'));

        _renderRespOptions(responsaveis, savedPrefs);

        if (_selectedResponsaveis.size > 0) {
            itemsArray = itemsArray.filter(item => {
                const r = String(item.responsavel || '').trim().toUpperCase();
                const isSemResp = !r || r === '-' || r === 'SEM_RESP' || r === 'SEM RESPONSÁVEL' || r === 'SEM RESPONSAVEL';
                if (isSemResp) return _selectedResponsaveis.has('SEM_RESP');
                return _selectedResponsaveis.has(r);
            });
        }

        if (_dom.statusSelect && _dom.statusSelect.value !== 'TODOS') {
            const activeStatus = _dom.statusSelect.value.toUpperCase().trim();
            itemsArray = itemsArray.filter(item => {
                let st = String(item.status || '').toUpperCase().trim();
                if (st === 'PRODUCAO' || st === 'EM PRODUCAO') st = 'EM PRODUÇÃO';
                return st === activeStatus;
            });
        }

        const tipoFilter = _dom.tipoSelect ? _dom.tipoSelect.value : 'TODOS';
        if (tipoFilter === 'VENDAS') {
            itemsArray = itemsArray.filter(item => item.tipo === 'VENDAS');
        } else if (tipoFilter === 'GARANTIA') {
            itemsArray = itemsArray.filter(item => item.tipo === 'GARANTIA');
        } else if (tipoFilter === 'ESTOQUE') {
            itemsArray = itemsArray.filter(item => item.tipo === 'ESTOQUE');
        }

        const rawSearch = _dom.searchInput ? _dom.searchInput.value.trim() : '';
        const searchTerm = rawSearch.toLowerCase();

        if (_dom.searchClear) {
            _dom.searchClear.classList.toggle('hidden', !rawSearch);
        }

        if (searchTerm) {
            itemsArray = itemsArray.filter(i => {
                const orc = String(i.orcamento || '').toLowerCase();
                const cliente = String(i.empresa || '').toLowerCase();
                const pedido = String(i.numeroPedido || '').toLowerCase();
                const cod = String(i.codigo || '').toLowerCase();
                const desc = String(i.descricao || '').toLowerCase();
                const obs = String(i.observacao || '').toLowerCase();
                const vend = String(i.vendedor || '').toLowerCase();
                const resp = String(i.responsavel || '').toLowerCase();
                return orc.includes(searchTerm) ||
                    cliente.includes(searchTerm) ||
                    pedido.includes(searchTerm) ||
                    cod.includes(searchTerm) ||
                    desc.includes(searchTerm) ||
                    obs.includes(searchTerm) ||
                    vend.includes(searchTerm) ||
                    resp.includes(searchTerm);
            });
        }

        const pedidosUnicos = new Set();
        itemsArray.forEach((item, idx) => {
            const ped = String(item.numeroPedido || '').trim();
            const orc = String(item.orcamento || '').trim();
            if (item.isGarantia) {
                pedidosUnicos.add(ped ? `GAR_${ped}` : (orc ? `GAR_ORC_${orc}` : `GAR_IDX_${idx}`));
            } else if (ped && ped !== 'N/A') {
                pedidosUnicos.add(`PED_${ped}`);
            } else if (orc && orc !== '0') {
                pedidosUnicos.add(`ORC_${orc}`);
            } else {
                pedidosUnicos.add(`ITEM_${idx}`);
            }
        });

        const totalPedidos = pedidosUnicos.size;
        const totalItens = itemsArray.length;

        itemsArray.forEach(item => {
            const prod = _productsMap[String(item.codigo || '').trim()];
            const unitW = getProductUnitWeight(prod);
            const qty = parseFloat(item.quantidadeTotal) || 0;
            item.pesoUnitario = unitW;
            item.pesoTotal = unitW > 0 ? unitW * qty : 0;
        });

        if (_dom.pedidosBadge) {
            _dom.pedidosBadge.innerHTML = `Total de Pedidos: <span class="font-black text-blue-900">${totalPedidos}</span>`;
        }
        if (_dom.countBadge) {
            _dom.countBadge.innerHTML = `Total de Itens: <span class="font-black text-gray-900">${totalItens}</span>`;
        }

        itemsArray.sort((a, b) => {
            const dA = _parseDate(a.data) || new Date(8640000000000000);
            const dB = _parseDate(b.data) || new Date(8640000000000000);
            return dA - dB;
        });

        if (itemsArray.length === 0) {
            const emptySub = searchTerm
                ? 'Nenhum item corresponde ao termo pesquisado.'
                : 'Tente ajustar os filtros de responsável, situação ou tipo.';
            _dom.content.innerHTML = `
                <div class="flex flex-col items-center justify-center py-20 text-gray-400">
                    <svg class="w-16 h-16 mb-4 opacity-20" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4"></path></svg>
                    <p class="text-xl font-medium text-gray-600">Nenhum item encontrado</p>
                    <p class="text-sm mt-1">${_escapeHtml(emptySub)}</p>
                </div>`;
            return;
        }

        const today = new Date();
        today.setHours(0, 0, 0, 0);

        _dom.content.innerHTML = `
            <div class="overflow-x-auto custom-scrollbar">
                <table class="min-w-full divide-y divide-gray-200">
                    <thead class="bg-gray-50">
                        <tr>
                            <th class="px-6 py-4 text-left text-xs font-black text-gray-500 uppercase tracking-wider">Produto</th>
                            <th class="px-5 py-4 text-center text-xs font-black text-gray-500 uppercase tracking-wider min-w-[210px]">Datas / Prazo</th>
                            <th class="px-6 py-4 text-center text-xs font-black text-gray-500 uppercase tracking-wider">Qtd / Sit. / Resp.</th>
                        </tr>
                    </thead>
                    <tbody class="bg-white divide-y divide-gray-100">
                        ${itemsArray.map(item => {
                            const pDate = _parseDate(item.data);
                            const finDate = _parseDate(item.dataFinalizado);
                            const statusUpper = String(item.status || 'EM PRODUÇÃO').toUpperCase().trim();
                            const statusSafe = _escapeHtml(item.status || 'EM PRODUÇÃO');
                            const prazoInfo = getProducaoPrazoInfo(pDate, statusUpper, 5, today, finDate);
                            const dateFormatted = prazoInfo ? prazoInfo.solicitacaoFmt : _escapeHtml(item.data || '-');

                            const vendSafe = _escapeHtml(item.vendedor);
                            const empSafe = _escapeHtml(item.empresa);
                            const orcSafe = _escapeHtml(item.orcamento);
                            const pedSafe = _escapeHtml(item.numeroPedido);
                            const codSafe = _escapeHtml(item.codigo);
                            const descSafe = _escapeHtml(item.descricao || item.codigo);
                            const obsSafe = item.observacao ? _escapeHtml(item.observacao) : '';
                            const respSafe = _escapeHtml(item.responsavel);

                            const subtitleHtml = item.isGarantia
                                ? `<span class="inline-flex items-center px-1.5 py-0.5 rounded bg-purple-100 text-purple-700 border border-purple-200 text-[10px] font-black uppercase mr-1.5">Garantia</span>${vendSafe ? `<span class="text-blue-600 font-bold">${vendSafe}</span> <span class="mx-1 text-gray-400">-</span> ` : ''}<span class="text-gray-600 font-semibold">${empSafe || 'Cliente Garantia'}</span>`
                                : item.isEstoque
                                    ? `<span class="inline-flex items-center px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 border border-amber-200 text-[10px] font-black uppercase mr-1.5">Estoque</span>${vendSafe ? `<span class="text-blue-600 font-bold">${vendSafe}</span> <span class="mx-1 text-gray-400">-</span> ` : ''}<span class="text-gray-500 font-semibold">${empSafe || 'Produção para Estoque'}</span>`
                                    : item.isPreProducao
                                        ? `<span class="inline-flex items-center px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-700 border border-emerald-200 text-[10px] font-black uppercase mr-1.5">Venda</span>${vendSafe ? `<span class="text-blue-600 font-bold">${vendSafe}</span> <span class="mx-1 text-gray-400">-</span> ` : ''}<span class="text-gray-400 font-semibold">Aguardando pedido</span>`
                                        : `<span class="inline-flex items-center px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-700 border border-emerald-200 text-[10px] font-black uppercase mr-1.5">Venda</span><span class="text-blue-600 font-bold">${vendSafe || '-'}</span> <span class="mx-1 text-gray-400">-</span> <span class="text-gray-500">${empSafe}</span>`;

                            const topTagHtml = item.isGarantia
                                ? `<span class="inline-flex items-center px-2 py-0.5 rounded bg-purple-50 text-purple-700 border border-purple-200 text-[10px] font-black uppercase tracking-wide">${orcSafe ? (String(item.orcamento).startsWith('SAT-G') ? orcSafe : `SAT-G: ${orcSafe}`) : (pedSafe || 'Garantia')}</span>${pedSafe && orcSafe ? `<span class="inline-flex items-center px-2 py-0.5 rounded bg-gray-100 text-gray-600 border border-gray-200 text-[10px] font-black uppercase tracking-wide">Pedido #${pedSafe}</span>` : ''}`
                                : (orcSafe && item.orcamento !== '0'
                                    ? `<span class="inline-flex items-center px-2 py-0.5 rounded ${item.isEstoque ? 'bg-amber-50 text-amber-800 border-amber-200' : 'bg-blue-50 text-blue-600 border-blue-100'} border text-[10px] font-black uppercase tracking-wide">Orç.: ${orcSafe}</span>`
                                    : (pedSafe && item.numeroPedido !== 'N/A'
                                        ? `<span class="inline-flex items-center px-2 py-0.5 rounded bg-gray-100 text-gray-600 border border-gray-200 text-[10px] font-black uppercase tracking-wide">Pedido #${pedSafe}</span>`
                                        : ''));

                            const pesoTagHtml = item.pesoTotal > 0
                                ? `<span class="inline-flex items-center px-2 py-0.5 rounded bg-slate-100 text-slate-700 border border-slate-200 text-[10px] font-black uppercase tracking-wide">Peso Total: ${_escapeHtml(formatWeightKg(item.pesoTotal))}</span>`
                                : '';

                            const badgeClass = statusUpper === 'FINALIZADO'
                                ? 'bg-green-100 text-green-700 border-green-200'
                                : statusUpper === 'AGUARDANDO RETIRADA'
                                    ? 'bg-yellow-100 text-yellow-700 border-yellow-200'
                                    : 'bg-orange-50 text-orange-600 border-orange-200';

                            const imgSrc = item.imgUrl ? _escapeHtml(item.imgUrl) : 'https://placehold.co/60x60/f8fafc/cbd5e1?text=...';

                            return `
                            <tr class="hover:bg-blue-50/30 transition-colors">
                                <td class="px-6 py-4">
                                    ${(topTagHtml || pesoTagHtml) ? `<div class="flex items-center gap-2 flex-wrap mb-2">${topTagHtml}${pesoTagHtml}</div>` : ''}
                                    <div class="flex items-center gap-4">
                                        <div class="flex flex-col items-center gap-1 flex-shrink-0">
                                            <div class="lp-img-box w-16 h-16 bg-white rounded-xl border border-gray-100 shadow-sm flex items-center justify-center overflow-hidden">
                                                <img src="${imgSrc}"
                                                     class="max-w-full max-h-full object-contain"
                                                     onerror="this.onerror=null; this.src='https://placehold.co/60x60/f8fafc/cbd5e1?text=?'">
                                            </div>
                                            <span class="text-[9px] font-black text-gray-400 uppercase tracking-tighter">SKU-${codSafe}</span>
                                        </div>
                                        <div class="min-w-0">
                                            <p class="font-black text-gray-800 text-base">${descSafe}</p>
                                            <p class="text-xs font-bold text-blue-500 uppercase tracking-widest mt-0.5">
                                                ${subtitleHtml}
                                            </p>
                                            ${obsSafe ? `
                                            <div class="lp-obs-box mt-1.5 inline-flex items-start gap-1.5 px-2.5 py-1 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-950 max-w-full">
                                                <span class="font-black text-amber-800 uppercase shrink-0">Obs.:</span>
                                                <span class="font-semibold whitespace-pre-line break-words">${obsSafe}</span>
                                            </div>` : ''}
                                        </div>
                                    </div>
                                </td>
                                <td class="px-5 py-4 text-center align-middle">
                                    <div class="lp-date-wrap flex flex-col items-center gap-2 min-w-[180px]">
                                        <div class="flex flex-col items-center">
                                            <span class="text-[11px] font-bold text-gray-500 uppercase tracking-wide leading-tight">Solicitação</span>
                                            <span class="text-[15px] font-extrabold text-gray-900 tabular-nums">${dateFormatted}</span>
                                            ${prazoInfo && prazoInfo.diasCorridos !== null ? `<span class="text-[11px] font-semibold text-gray-600 mt-0.5">${prazoInfo.diasCorridos} ${prazoInfo.diasCorridos === 1 ? 'dia corrido' : 'dias corridos'}</span>` : ''}
                                        </div>
                                        ${prazoInfo ? `
                                        <div class="lp-prazo-box flex flex-col items-center w-full rounded-xl border px-3 py-2 ${prazoInfo.boxClass}">
                                            <span class="text-[10px] font-extrabold uppercase tracking-wide leading-tight ${prazoInfo.labelClass}">${prazoInfo.prazoTitle}</span>
                                            <span class="text-[15px] font-black tabular-nums mt-0.5 ${prazoInfo.prazoTextClass}">${prazoInfo.prazoFmt}</span>
                                            <span class="lp-prazo-badge mt-1.5 text-[11px] font-black px-2.5 py-1 rounded-md border whitespace-nowrap uppercase tracking-wide ${prazoInfo.badgeClass}">${prazoInfo.badgeText}</span>
                                        </div>` : `
                                        <div class="lp-prazo-box flex flex-col items-center w-full rounded-xl border border-gray-200 bg-gray-50 px-3 py-2">
                                            <span class="text-[10px] font-extrabold text-gray-500 uppercase tracking-wide leading-tight">${statusUpper === 'FINALIZADO' ? 'Finalizado Em' : 'Prazo (5 d. úteis)'}</span>
                                            <span class="text-sm font-bold text-gray-400 mt-0.5">-</span>
                                        </div>`}
                                    </div>
                                </td>
                                <td class="px-6 py-4 text-center">
                                    <div class="flex flex-col items-center gap-2">
                                        <span class="inline-flex items-center justify-center min-w-[36px] h-9 px-2 bg-blue-100 text-blue-700 rounded-lg font-black text-base border border-blue-200">
                                            ${item.quantidadeTotal}
                                        </span>
                                        <div class="flex flex-col items-center pt-1.5 border-t border-gray-100 w-full">
                                            <span class="text-[10px] font-black px-2 py-1 ${badgeClass} rounded-md whitespace-nowrap uppercase tracking-wider border">
                                                ${statusSafe}
                                            </span>
                                        </div>
                                        <div class="flex flex-col items-center pt-1.5 border-t border-gray-100 w-full">
                                            ${respSafe ? `
                                                <div class="inline-flex items-center gap-1.5 px-2 py-1 bg-gray-50 text-gray-700 border border-gray-200 rounded-md">
                                                    <svg class="w-3 h-3 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z"></path></svg>
                                                    <span class="text-[10px] font-black uppercase tracking-wider whitespace-nowrap leading-none">${respSafe}</span>
                                                </div>`
                                                : `<span class="text-[9px] font-bold px-2 py-0.5 text-gray-400 border border-dashed border-gray-300 rounded whitespace-nowrap">SEM RESP.</span>`
                                            }
                                        </div>
                                    </div>
                                </td>
                            </tr>
                            `;
                        }).join('')}
                    </tbody>
                </table>
            </div>
        `;
    }

    function _setSyncStatus(state, text) {
        if (!_dom.syncBadge || !_dom.syncDot || !_dom.syncText) return;
        _dom.syncText.textContent = text;
        if (state === 'loading') {
            _dom.syncBadge.className = 'inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-blue-50 text-blue-700 border border-blue-200';
            _dom.syncDot.className = 'w-2 h-2 rounded-full bg-blue-500 animate-ping';
            if (_dom.refreshIcon) _dom.refreshIcon.classList.add('animate-spin');
        } else if (state === 'error') {
            _dom.syncBadge.className = 'inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-red-50 text-red-700 border border-red-200';
            _dom.syncDot.className = 'w-2 h-2 rounded-full bg-red-500';
            if (_dom.refreshIcon) _dom.refreshIcon.classList.remove('animate-spin');
        } else {
            _dom.syncBadge.className = 'inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200';
            _dom.syncDot.className = 'w-2 h-2 rounded-full bg-emerald-500 animate-pulse';
            if (_dom.refreshIcon) _dom.refreshIcon.classList.remove('animate-spin');
        }
    }

    async function _loadAllData(silent = false) {
        if (_isFetching) {
            _pendingRefresh = true;
            return;
        }
        _isFetching = true;
        _pendingRefresh = false;
        _setSyncStatus('loading', 'Atualizando...');

        try {
            const ts = Date.now();
            const [pedRes, prodRes, satgRes, respRes, garDetRes] = await Promise.all([
                fetch(`${API_URLS.ORDERS_BLING}?t=${ts}`, { mode: 'cors' }),
                Object.keys(_productsMap).length === 0
                    ? fetch(`${API_URLS.PRODUCTS}?t=${ts}`, { mode: 'cors' }).catch(() => ({ ok: false }))
                    : Promise.resolve(null),
                fetch(API_URLS.GARANTIA_SATG).catch(() => ({ ok: false })),
                Object.keys(_usuariosMap).length === 0
                    ? fetch(API_URLS.GARANTIA_RESPONSAVEIS).catch(() => ({ ok: false }))
                    : Promise.resolve(null),
                API_URLS.GARANTIA_ITENS_DETALHE
                    ? fetch(`${API_URLS.GARANTIA_ITENS_DETALHE}?t=${ts}`, { mode: 'cors' }).catch(() => ({ ok: false }))
                    : Promise.resolve(null)
            ]);

            if (!pedRes.ok) throw new Error(`Falha ao carregar pedidos (${pedRes.status})`);
            const pedJson = await pedRes.json();
            if (pedJson.status === 'success' && Array.isArray(pedJson.data)) {
                _allPedidos = pedJson.data;
                _preProducaoItems = Array.isArray(pedJson.preProducao) ? pedJson.preProducao : [];
                _garantiaProducaoItems = Array.isArray(pedJson.garantia) ? pedJson.garantia : [];
            }

            if (prodRes && prodRes.ok) {
                const prodJson = await prodRes.json();
                const prods = prodJson.data || prodJson || [];
                if (Array.isArray(prods)) {
                    const map = {};
                    prods.forEach(p => {
                        const cod = String(p.codigo || '').trim();
                        if (cod) map[cod] = p;
                    });
                    _productsMap = map;
                }
            }

            if (satgRes && satgRes.ok) {
                const satData = await satgRes.json();
                _satgData = Array.isArray(satData) ? satData : [];
            }

            if (garDetRes && garDetRes.ok) {
                const detJson = await garDetRes.json();
                _garantiaItensDetalhe = Array.isArray(detJson.data) ? detJson.data : (Array.isArray(detJson) ? detJson : []);
            }

            if (respRes && respRes.ok) {
                const respData = await respRes.json();
                const list = Array.isArray(respData) ? respData : (respData.responsaveis || []);
                const uMap = {};
                list.forEach(u => {
                    if (typeof u === 'string') {
                        const v = u.trim();
                        if (v) uMap[v.toLowerCase()] = v;
                    } else if (u && typeof u === 'object') {
                        const cod = String(u.codigo || u.id || '').trim();
                        const nom = String(u.nome || cod).trim();
                        if (cod) uMap[cod.toLowerCase()] = nom;
                        if (nom) uMap[nom.toLowerCase()] = nom;
                    }
                });
                _usuariosMap = uMap;
            }

            _renderProductionLine();

            if (_dom.lastUpdated) {
                _dom.lastUpdated.textContent = `• Atualizado às ${new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}`;
            }
            _setSyncStatus('ok', 'Sincronizado');
        } catch (err) {
            console.error('[LinhaProducaoView] Erro ao carregar dados:', err);
            _setSyncStatus('error', 'Erro de conexão');
            if (!silent && _allPedidos.length === 0 && _dom.content) {
                _dom.content.innerHTML = `
                    <div class="flex flex-col items-center justify-center py-20 text-red-500 px-4 text-center">
                        <p class="text-lg font-bold">Não foi possível carregar a Linha de Produção.</p>
                        <p class="text-sm text-gray-500 mt-1">${_escapeHtml(err.message)}</p>
                    </div>`;
            }
        } finally {
            _isFetching = false;
            if (_pendingRefresh) {
                _pendingRefresh = false;
                _loadAllData(true);
            }
        }
    }

    function _preparePrintTableHtml(sourceHtml) {
        const tempDiv = document.createElement('div');
        tempDiv.innerHTML = sourceHtml;
        tempDiv.querySelectorAll('.no-print').forEach(el => el.remove());

        tempDiv.querySelectorAll('.overflow-x-auto, .overflow-hidden').forEach(el => {
            el.classList.remove('overflow-x-auto', 'overflow-hidden');
            el.style.overflow = 'visible';
        });

        tempDiv.querySelectorAll('[class*="min-w-["]').forEach(el => {
            Array.from(el.classList).forEach(cls => {
                if (cls.startsWith('min-w-[')) el.classList.remove(cls);
            });
            el.style.minWidth = '0';
        });

        const table = tempDiv.querySelector('table');
        if (table) {
            table.style.width = '100%';
            table.style.tableLayout = 'fixed';
            const oldColgroup = table.querySelector('colgroup');
            if (oldColgroup) oldColgroup.remove();
            const colgroup = document.createElement('colgroup');
            colgroup.innerHTML = '<col style="width: 58%;"><col style="width: 24%;"><col style="width: 18%;">';
            table.insertBefore(colgroup, table.firstChild);
        }

        const oldTbody = table ? table.querySelector('tbody') : null;
        if (table && oldTbody) {
            const rows = Array.from(oldTbody.querySelectorAll(':scope > tr'));
            oldTbody.remove();
            rows.forEach(tr => {
                const tb = document.createElement('tbody');
                tb.className = 'print-row-group bg-white';
                tb.appendChild(tr);
                table.appendChild(tb);
            });
        }
        return tempDiv.innerHTML;
    }

    function _printProductionLine() {
        if (!_dom.content) return;
        const content = _preparePrintTableHtml(_dom.content.innerHTML);
        const selectedLabels = _selectedResponsaveis.size > 0
            ? Array.from(_selectedResponsaveis).map(v => v === 'SEM_RESP' ? 'Sem Responsável' : v).join(', ')
            : '';
        const statusText = _dom.statusSelect ? _dom.statusSelect.options[_dom.statusSelect.selectedIndex]?.text : '';
        const tipoText = _dom.tipoSelect ? _dom.tipoSelect.options[_dom.tipoSelect.selectedIndex]?.text : '';
        const pedidosSummary = _dom.pedidosBadge ? _dom.pedidosBadge.textContent.trim() : '';
        const itemsSummary = _dom.countBadge ? _dom.countBadge.textContent.trim() : '';

        const printWindow = window.open('', '_blank');
        if (!printWindow) {
            window.print();
            return;
        }

        printWindow.document.write(`
            <html>
                <head>
                    <title>Linha de Produção - MKS Service</title>
                    <script src="https://cdn.tailwindcss.com"></script>
                    <style>
                        @page { margin: 10mm; }
                        body { padding: 12px; font-family: sans-serif; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
                        .no-print { display: none !important; }
                        .production-line-print-container,
                        .production-line-print-container > div { overflow: visible !important; }
                        table { width: 100%; table-layout: fixed; border-collapse: collapse; overflow: visible !important; }
                        thead { display: table-header-group; }
                        tbody.print-row-group { break-inside: avoid !important; page-break-inside: avoid !important; }
                        tr, td { break-inside: avoid !important; page-break-inside: avoid !important; }
                        th, td { border-bottom: 1px solid #cbd5e1; padding: 8px 6px !important; vertical-align: middle !important; }
                        .production-line-print-container .lp-date-wrap { min-width: 0 !important; gap: 4px !important; }
                        .production-line-print-container .lp-prazo-box {
                            background: transparent !important;
                            border: none !important;
                            border-top: 1px solid #e2e8f0 !important;
                            border-radius: 0 !important;
                            padding: 4px 0 0 0 !important;
                        }
                        .production-line-print-container .lp-prazo-badge {
                            background: #ffffff !important;
                            color: #111827 !important;
                            border: 1.5px solid #374151 !important;
                            font-size: 9.5px !important;
                            padding: 2px 6px !important;
                            margin-top: 3px !important;
                        }
                        .production-line-print-container .lp-img-box { width: 48px !important; height: 48px !important; }
                        img { max-width: 48px; max-height: 48px; object-fit: contain; border-radius: 8px; }
                        @media print {
                            body { padding: 0; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
                        }
                    </style>
                </head>
                <body class="p-4">
                    <div class="mb-4 flex justify-between items-end gap-4 border-b-2 border-blue-600 pb-3">
                        <div class="flex-1 min-w-0">
                            <h1 class="text-3xl font-black text-gray-800">LINHA DE PRODUÇÃO</h1>
                            <p class="text-gray-500 font-bold uppercase tracking-wider text-xs mt-0.5">MKS SERVICE - Relatório de Itens (${_escapeHtml(statusText)} | ${_escapeHtml(tipoText)})</p>
                            <p class="text-amber-700 font-black text-xs uppercase tracking-wider mt-1">Prazo de entrega considerado: 5 dias úteis</p>
                            ${selectedLabels ? `<p class="text-blue-700 font-bold text-xs uppercase tracking-wider mt-1">Responsável: ${_escapeHtml(selectedLabels)}</p>` : ''}
                            ${(pedidosSummary || itemsSummary) ? `<p class="text-gray-700 font-bold text-xs uppercase tracking-wider mt-1">${_escapeHtml([pedidosSummary, itemsSummary].filter(Boolean).join(' • '))}</p>` : ''}
                        </div>
                        <div class="text-right shrink-0" style="white-space: nowrap;">
                            <p class="text-xs font-bold text-gray-400 uppercase">Gerado em</p>
                            <p class="text-base font-black text-gray-800" style="white-space: nowrap;">${new Date().toLocaleString('pt-BR')}</p>
                        </div>
                    </div>
                    <div class="production-line-print-container">
                        ${content}
                    </div>
                    <div class="mt-10 pt-6 border-t border-gray-100 text-center text-gray-400 text-[10px] uppercase font-bold tracking-widest">
                        Sistema de Gestão MKS Service - Documento Interno
                    </div>
                </body>
            </html>
        `);

        printWindow.document.close();
        setTimeout(() => {
            printWindow.focus();
            printWindow.print();
            printWindow.close();
        }, 1000);
    }

    function _bindEvents() {
        if (_dom.respBtn && _dom.respMenu) {
            _dom.respBtn.addEventListener('click', (e) => {
                e.preventDefault();
                e.stopPropagation();
                _dom.respMenu.classList.toggle('hidden');
            });

            document.addEventListener('click', (e) => {
                if (_dom.respContainer && !_dom.respMenu.classList.contains('hidden') && !_dom.respContainer.contains(e.target)) {
                    _dom.respMenu.classList.add('hidden');
                }
            });

            document.addEventListener('keydown', (e) => {
                if (e.key === 'Escape' && !_dom.respMenu.classList.contains('hidden')) {
                    _dom.respMenu.classList.add('hidden');
                }
            });
        }

        if (_dom.statusSelect) {
            _dom.statusSelect.addEventListener('change', () => {
                _saveFilterPrefs();
                _renderProductionLine();
            });
        }

        if (_dom.tipoSelect) {
            _dom.tipoSelect.addEventListener('change', () => {
                _saveFilterPrefs();
                _renderProductionLine();
            });
        }

        if (_dom.searchInput) {
            _dom.searchInput.addEventListener('input', () => _renderProductionLine());
            _dom.searchInput.addEventListener('keydown', (e) => {
                if (e.key === 'Escape') {
                    _dom.searchInput.value = '';
                    _renderProductionLine();
                }
            });
        }

        if (_dom.searchClear) {
            _dom.searchClear.addEventListener('click', () => {
                if (_dom.searchInput) {
                    _dom.searchInput.value = '';
                    _dom.searchInput.focus();
                }
                _renderProductionLine();
            });
        }

        if (_dom.refreshBtn) {
            _dom.refreshBtn.addEventListener('click', () => _loadAllData(false));
        }

        if (_dom.printBtn) {
            _dom.printBtn.addEventListener('click', _printProductionLine);
        }
    }

    async function _initFirestoreSync() {
        try {
            const { initializeApp } = await import('firebase/app');
            const { getFirestore, doc, onSnapshot } = await import('firebase/firestore');

            const app = initializeApp({ projectId: 'mksservice-71367430-58374' });
            const db = getFirestore(app);
            const syncDocRef = doc(db, 'sync', 'updates');

            let isFirstSnapshot = true;
            onSnapshot(syncDocRef, (snapshot) => {
                if (isFirstSnapshot) {
                    isFirstSnapshot = false;
                    return;
                }
                if (snapshot.exists()) {
                    const update = snapshot.data() || {};
                    const relevant = ['orderItemStatusUpdated', 'pedidoBlingReceived', 'garantiaUpdated', 'stockUpdated'];
                    if (!update.type || relevant.includes(update.type)) {
                        _loadAllData(true);
                    }
                }
            }, (err) => {
                console.warn('[LinhaProducaoView] Erro no Firestore Sync:', err);
            });
        } catch (err) {
            console.warn('[LinhaProducaoView] Firestore Sync indisponível, usando apenas polling:', err);
        }
    }

    function _initCrossTabSync() {
        if (typeof BroadcastChannel !== 'undefined') {
            try {
                const channel = new BroadcastChannel('mks_pedidos_sync_channel');
                channel.onmessage = (event) => {
                    if (event.data && event.data.type === 'orderItemStatusUpdated') {
                        _loadAllData(true);
                    }
                };
            } catch (_) {}
        }

        window.addEventListener('storage', (event) => {
            if (event.key === 'mks_pedidos_item_sync' && event.newValue) {
                try {
                    const parsed = JSON.parse(event.newValue);
                    if (parsed && parsed.ts && (Date.now() - parsed.ts < 15000)) {
                        _loadAllData(true);
                    }
                } catch (_) {}
            }
        });
    }

    document.addEventListener('DOMContentLoaded', () => {
        _cacheDom();
        _bindEvents();
        _loadAllData(false);
        _initFirestoreSync();
        _initCrossTabSync();

        // Fallback leve: atualiza silenciosamente a cada 3 minutos se a aba estiver visível
        setInterval(() => {
            if (!document.hidden) {
                _loadAllData(true);
            }
        }, 180000);
    });
})();
