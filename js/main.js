        // Importa as funções utilitárias do novo módulo
        import { debounce, addBusinessDays, getBusinessDaysDifference, formatCnpjCpf, createDetailItem, createStatusPill, positionTooltip } from './utils.js?v=202612151350';
        import { sendNFeByEmail } from './utils/sendNfeEmail.js?v=110';
        window.sendNFeByEmail = sendNFeByEmail;


        // URLs das suas APIs do Google Apps Script
        // ATENÇÃO: Substitua estas URLs pelas URLs de IMPLANTAÇÃO dos seus respectivos scripts
        import { API_URLS } from './apiConfig.js?v=110';
        import { PesquisarProduto } from './modulos/pesquisarProduto.js?v=110';
        window.PesquisarProduto = PesquisarProduto;
        import { Atendimento } from './modulos/atendimento.js?v=110';
        import { DashboardApp } from './modulos/dashboard.js?v=119';
        window.DashboardApp = DashboardApp;
        import { EstoqueApp } from './modulos/estoque.js?v=110';
        import { SaidaItens } from './modulos/saidaItens.js?v=202612171330';
        import { SanaiPedidosApp } from './modulos/sanaiPedidos.js?v=202612171500';
        window.SanaiPedidosApp = SanaiPedidosApp;
        import { LojaIntegradaApp } from './modulos/lojaIntegrada.js?v=110';
        window.LojaIntegradaApp = LojaIntegradaApp;
        import { GerenciarPedidosApp } from './modulos/gerenciarPedidos.js?v=202612181455';
        window.GerenciarPedidosApp = GerenciarPedidosApp;
        import { GerenciarGarantiaApp } from './modulos/gerenciarGarantia.js?v=202612171415';
        window.GerenciarGarantiaApp = GerenciarGarantiaApp;
        import { PecasEquipamentoApp } from './modulos/pecasEquipamento.js?v=110';
        import { TransportadorasApp } from './modulos/transportadoras.js?v=110';
        window.TransportadorasApp = TransportadorasApp;
        import * as AjusteEstoque from './modulos/ajusteEstoque.js?v=110';
        import { UpdateChecker } from './modulos/updateChecker.js?v=110';
        window.UpdateChecker = UpdateChecker;

        // Início do padrão Revealing Module para a aplicação principal
        const App = (function () {
            // --- VARIÁVEIS DE ESTADO PRIVADAS ---
            const API_BASE_URL = "https://bling-proxy-api-255108547424.southamerica-east1.run.app";
            let _allProducts = [];
            let _allOrdersTerceiros = [];
            let _allOrdersFabrica = [];
            let _allSaidasGarantia = [];
            let _allSaidasFabrica = [];
            let _allSaidasSanai = [];
            let _allNFeData = [];
    window._allNFeData = _allNFeData; // Torna global para outros módulos
            let _allLojaIntegradaOrders = [];
            let _selectedSaidaItems = new Set();
            let _selectedStockItems = new Set();
            let _isInitialized = false;
            let _activePageId = null;
            
            let _generateCatalogBtn;
            let _virtualCatalogModal;
            let _closeVirtualCatalogBtn;
            let _printVirtualCatalogBtn;
            let _pagePecasEquipamento;
            let _navPecasEquipamento;

            // Variáveis do Firebase
            let _db;
            const _myClientId = sessionStorage.getItem('mks_desktop_client_id') || (()=>{ const id="desk_"+Math.random().toString(36).substring(7); sessionStorage.setItem('mks_desktop_client_id', id); return id; })();

            /**
             * Inicializa a sincronização em tempo real via Firestore Sync.
             * Substitui o Socket.io para reduzir custos no Cloud Run.
             */
            async function _initFirestoreSync() {
                console.log("[Firestore Sync] Inicializando sincronização em tempo real...");
                
                try {
                    // Importa as funções necessárias do SDK carregado no index.html
                    const { initializeApp } = await import("firebase/app");
                    const { getFirestore, doc, onSnapshot } = await import("firebase/firestore");

                    // Configuração do Firebase (ID do projeto obtido do .firebaserc)
                    const firebaseConfig = {
                        projectId: "mksservice-71367430-58374"
                    };

                    const app = initializeApp(firebaseConfig);
                    _db = getFirestore(app);

                    console.log("[Firestore Sync] Conectado ao Firestore.");

                    // Escuta mudanças no documento de sincronização
                    const syncDocRef = doc(_db, "sync", "updates");
                    
                    onSnapshot(syncDocRef, (snapshot) => {
                        if (snapshot.exists()) {
                            const update = snapshot.data();
                            console.log("[Firestore Sync] Nova atualização detectada:", update.type, update);
                            _handleSyncUpdate(update);
                        }
                    }, (error) => {
                        console.error("[Firestore Sync] Erro no listener:", error);
                    });

                } catch (error) {
                    console.error("[Firestore Sync] Erro ao inicializar Firestore Sync:", error);
                }
            }

            /**
             * Processa as atualizações recebidas do Firestore Sync.
             */
            function _handleSyncUpdate(update) {
                const { type, data } = update;

                switch (type) {
                    case 'stockUpdated':
                        console.log(`[Firestore Sync] Atualizando estoque do item ${data.codigo} para ${data.novoEstoque}`);
                        
                        // Atualiza na memória local
                        const product = _allProducts.find(p => String(p.codigo) === String(data.codigo));
                        if (product) {
                            product.estoque = data.novoEstoque;
                            
                            // Notifica os módulos que precisam atualizar a interface
                            if (typeof PesquisarProduto !== 'undefined' && PesquisarProduto.getSelectedProductCodigo() === data.codigo) {
                                PesquisarProduto.updateStockDisplay(data.novoEstoque);
                            }
                            if (typeof EstoqueApp !== 'undefined' && typeof EstoqueApp.updateProductStockInTable === 'function') {
                                EstoqueApp.updateProductStockInTable(data.codigo, data.novoEstoque);
                            }
                            if (typeof SaidaItens !== 'undefined' && typeof SaidaItens.updateProductStockInTable === 'function') {
                                SaidaItens.updateProductStockInTable(data.codigo, data.novoEstoque);
                            }
                            if (typeof DashboardApp !== 'undefined' && typeof DashboardApp.updateStockRealTime === 'function') {
                                DashboardApp.updateStockRealTime(data.codigo, data.novoEstoque);
                            }
                        }
                        break;

                    case 'productUpdated':
                        console.log(`[Firestore Sync] Produto ${data.id} atualizado.`);
                        
                        // Atualiza na memória local
                        const pIdx = _allProducts.find(p => String(p.id) === String(data.id));
                        if (pIdx) {
                            if (data.novoNome) pIdx.descricao = data.novoNome;
                            if (data.novaLocalizacao !== undefined) pIdx.localizacao = data.novaLocalizacao;
                            if (data.codigo) pIdx.codigo = data.codigo;
                            if (data.novoPrecoCusto !== undefined) pIdx.preco_de_custo = data.novoPrecoCusto;
                            if (data.novoPreco !== undefined) pIdx.preco = data.novoPreco;
                            if (data.novoGrupoTags !== undefined) pIdx.grupo_de_tags_tags = data.novoGrupoTags ? [data.novoGrupoTags] : [];

                            // Atualiza exibições
                            if (typeof PesquisarProduto !== 'undefined') {
                                if (data.novoNome) PesquisarProduto.updateProductNameDisplay(data.id, data.novoNome);
                                if (data.novaLocalizacao !== undefined) PesquisarProduto.updateProductLocationDisplay(data.id, data.novaLocalizacao);
                                if (data.codigo) PesquisarProduto.updateProductCodeDisplay(data.id, data.codigo);
                                if (data.novoPrecoCusto !== undefined) PesquisarProduto.updateProductCostPriceDisplay(data.id, data.novoPrecoCusto);
                                if (data.novoPreco !== undefined) PesquisarProduto.updateProductPriceDisplay(data.id, data.novoPreco);
                                if (data.novoGrupoTags !== undefined) PesquisarProduto.updateProductTagGroupDisplay(data.id, data.novoGrupoTags || 'N/A');
                            }
                            
                            if (typeof DashboardApp !== 'undefined' && typeof DashboardApp.updateProductDataRealTime === 'function') {
                                DashboardApp.updateProductDataRealTime(data.id, data);
                            }
                            
                            if (data.novoNome) {
                                if (typeof EstoqueApp !== 'undefined' && typeof EstoqueApp.updateProductNameInTable === 'function') {
                                    EstoqueApp.updateProductNameInTable(data.codigo, data.novoNome);
                                }
                                if (typeof SaidaItens !== 'undefined' && typeof SaidaItens.updateProductNameInTable === 'function') {
                                    SaidaItens.updateProductNameInTable(data.codigo, data.novoNome);
                                }
                            }

                            // Re-renderiza contadores de categorias e re-aplica os filtros globais se o grupo de tags foi alterado
                            if (data.novoGrupoTags !== undefined) {
                                _renderCategoryFilters();
                                _applyGlobalFilters();
                            }
                        }
                        break;

                    case 'requisitionStatusUpdated':
                        console.log(`[Firestore Sync] Status da requisição ${data.orderCode} mudou.`);
                        // Para simplicificar, recarrega os dados de requisições se a página de diagnóstico estiver aberta
                        if (!_pageOverviewRequisitions.classList.contains('hidden')) {
                            _fetchData(); 
                        }
                        break;

                    case 'pedidoBlingReceived':
                        console.log(`[Firestore Sync] Pedido Bling recebido/atualizado: ${data.numero || data.id}`);
                        if (typeof GerenciarPedidosApp !== 'undefined' && typeof GerenciarPedidosApp.updateOrderSingleRow === 'function') {
                            GerenciarPedidosApp.updateOrderSingleRow(data);
                        }
                        break;

                    case 'orderItemStatusUpdated':
                        console.log(`[Firestore Sync] Status do item de pedido atualizado:`, data);
                        if (typeof GerenciarPedidosApp !== 'undefined' && typeof GerenciarPedidosApp.updateOrderItemStatusRealTime === 'function') {
                            GerenciarPedidosApp.updateOrderItemStatusRealTime(data);
                        }
                        break;

                    case 'orderUpdated':
                        console.log(`[Firestore Sync] Pedido Loja Integrada ${data.numeroPedido} atualizado.`);
                        _showOrderUpdateNotification({ ...data, numero: data.numeroPedido }); // Reaproveita notificação
                        if (typeof LojaIntegradaApp !== 'undefined') {
                            LojaIntegradaApp.fetchOrders().then(() => {
                                // Se o dashboard estiver aberto, atualiza também
                                if (typeof DashboardApp !== 'undefined' && !document.getElementById('page-dashboards').classList.contains('hidden')) {
                                    _allLojaIntegradaOrders = LojaIntegradaApp.getOrders();
                                    DashboardApp.init({
                                        allNFeData: _allNFeData,
                                        allLojaIntegradaOrders: _allLojaIntegradaOrders,
                                        allPedidosBling: GerenciarPedidosApp.getAllPedidos(), 
                                        allProducts: _allProducts,
                                        parsePtBrDate: _parsePtBrDate,
                                        showMessageModal: _showMessageModal,
                                        positionTooltip: typeof positionTooltip !== 'undefined' ? positionTooltip : undefined,
                                        openOrderObservationModal: _openOrderObservationModal,
                                        formatCnpjCpf: typeof formatCnpjCpf !== 'undefined' ? formatCnpjCpf : undefined,
                                        createStatusPill: typeof createStatusPill !== 'undefined' ? createStatusPill : undefined
                                    });
                                    DashboardApp.start(_allNFeData, _allLojaIntegradaOrders, GerenciarPedidosApp.getAllPedidos(), _allProducts);
                                }
                            });
                        }
                        break;

                    case 'pedidoBlingReceived':
                        console.log(`[Firestore Sync] Pedido Bling recebido ou atualizado: ${data.numero}.`);
                        _showOrderUpdateNotification(data);
                        if (typeof GerenciarPedidosApp !== 'undefined') {
                            // Atualização Parcial Silenciosa (sem flicker)
                            GerenciarPedidosApp.updateOrderSingleRow(data);
                            
                            // Opcional: Atualiza o Dashboard apenas se visível, de forma silenciosa
                            if (typeof DashboardApp !== 'undefined') {
                                DashboardApp.init({
                                    allNFeData: _allNFeData,
                                    allLojaIntegradaOrders: _allLojaIntegradaOrders,
                                    allPedidosBling: GerenciarPedidosApp.getAllPedidos(), 
                                    allProducts: _allProducts,
                                    parsePtBrDate: _parsePtBrDate,
                                    showMessageModal: _showMessageModal,
                                    positionTooltip: typeof positionTooltip !== 'undefined' ? positionTooltip : undefined,
                                    openOrderObservationModal: _openOrderObservationModal,
                                    formatCnpjCpf: typeof formatCnpjCpf !== 'undefined' ? formatCnpjCpf : undefined
                                });
                                // Só re-inicia o dashboard se ele for a página visível
                                if (!document.getElementById('page-dashboards').classList.contains('hidden')) {
                                    DashboardApp.start(_allNFeData, _allLojaIntegradaOrders, GerenciarPedidosApp.getAllPedidos(), _allProducts);
                                }
                            }
                        }
                        break;

                    case 'garantiaUpdated':
                        console.log(`[Firestore Sync] Atualização de garantia recebida:`, data);
                        if (typeof GerenciarGarantiaApp !== 'undefined') {
                            // Se a tela de garantia estiver aberta, atualiza
                            if (!document.getElementById('page-gerenciar-garantia').classList.contains('hidden')) {
                                GerenciarGarantiaApp.refreshSatG(true);
                            }
                        }
                        if (typeof DashboardApp !== 'undefined' && typeof DashboardApp.refreshGarantiaRealTime === 'function') {
                            DashboardApp.refreshGarantiaRealTime();
                        }
                        break;

                    case 'sanaiPedidosUpdated':
                        if (typeof SanaiPedidosApp !== 'undefined') {
                            const sanaiListModal = document.getElementById('sanai-pedidos-list-modal');
                            if (sanaiListModal && !sanaiListModal.classList.contains('hidden')) {
                                SanaiPedidosApp.refresh();
                            }
                        }
                        break;

                    case 'nfeReceived':
                        console.log(`[Firestore Sync] Nova NF-e ${data.numero} recebida do cliente ${data.cliente}.`);
                        
                        // 1. Atualizar cache local global
                        let mergedData = data;
                        if (window._allNFeData) {
                            const index = window._allNFeData.findIndex(n => String(n.id) === String(data.id) || String(n.numero) === String(data.numero));
                            if (index !== -1) {
                                // Preserva o id_pedido antigo caso o webhook venha com ele nulo (muito comum no Bling V3)
                                const oldIdPedido = window._allNFeData[index].id_pedido || window._allNFeData[index].idPedido;
                                
                                // Substitui o placeholder "SEFAZ..." com a NFe real
                                window._allNFeData[index] = { ...window._allNFeData[index], ...data };
                                
                                // Restaura o id_pedido se o novo for nulo
                                if (!data.id_pedido && oldIdPedido) {
                                    window._allNFeData[index].id_pedido = oldIdPedido;
                                }
                                
                                mergedData = window._allNFeData[index];
                            } else {
                                window._allNFeData.push(data);
                            }
                        }

                        // 2. Notificar GerenciarPedidosApp para atualizar UI (linha da tabela e modal se aberto)
                        if (typeof GerenciarPedidosApp !== 'undefined' && typeof GerenciarPedidosApp.updateOrderNfeInfoRealTime === 'function') {
                            GerenciarPedidosApp.updateOrderNfeInfoRealTime(mergedData);
                        }

                        // 3. Mostrar notificação visual
                        _showNewNFeNotification(data);
                        break;

                    case 'orderObservationUpdated':
                        console.log(`[Firestore Sync] Observação do Pedido Bling ${data.numeroPedido} atualizada por outro dispositivo.`);
                        
                        // IGNORAR SE FOR EU MESMO PARA EVITAR DUPLICIDADE
                        if (data.senderId === _myClientId) {
                            console.log("[Firestore Sync] Ignorando aviso próprio para evitar duplicidade.");
                            return;
                        }

                        // NOVO: Se o evento já trouxer a observação atualizada, usar diretamente (mais rápido)
                        if (data.novaObservacao) {
                            console.log('[Firestore Sync] Sincronização direta recebida. Atualizando chat local...');
                            
                            // Split super robusto (detecta \n literal, \n escapado, etc)
                            const parsedObs = String(data.novaObservacao)
                                .split(/\n|\\n|\r\n|\\r\\n/)
                                .map(s => s.trim())
                                .filter(s => s !== '');
                            
                            // 1. Atualizar o estado global (cache de memória)
                            if (typeof GerenciarPedidosApp !== 'undefined') {
                                GerenciarPedidosApp.updateOrderObservationStatus(data.numeroPedido, parsedObs);
                            }
                            
                            // 2. Atualizar a UI do Modal se estiver aberto para ESTE pedido
                            if (_orderObservationModal && !_orderObservationModal.classList.contains('hidden')) {
                                const currentOpenOrderId = _orderObservationModal.dataset.orderId;
                                // Verifica se o ID aberto bate com o do evento (compara por número ou ID)
                                const allPedidos = (typeof GerenciarPedidosApp !== 'undefined') ? GerenciarPedidosApp.getAllPedidos() : [];
                                const targetOrder = allPedidos.find(o => 
                                    String(o.id) === String(data.numeroPedido) || 
                                    String(o.id) === String(data.numero) ||
                                    String(o.numero) === String(data.numeroPedido) ||
                                    String(o.número) === String(data.numeroPedido)
                                );
                                
                                const isSameOrder = String(currentOpenOrderId) === String(data.numeroPedido) || 
                                                  (targetOrder && String(currentOpenOrderId) === String(targetOrder.id)) ||
                                                  (targetOrder && String(currentOpenOrderId) === String(targetOrder.numero));

                                if (isSameOrder) {
                                    console.log('[Firestore Sync] Refletindo nova mensagem no chat desktop instantaneamente.');
                                    _renderObservationChat(parsedObs);
                                }
                            }
                        } else {
                            // Fallback: Se não vier a observação, faz a busca tradicional
                            if (_orderObservationModal && !_orderObservationModal.classList.contains('hidden')) {
                                const currentOpenOrderId = _orderObservationModal.dataset.orderId;
                                if (String(currentOpenOrderId) === String(data.numeroPedido)) {
                                    _openOrderObservationModal(currentOpenOrderId);
                                }
                            }
                            if (typeof GerenciarPedidosApp !== 'undefined' && typeof GerenciarPedidosApp.fetchPedidos === 'function') {
                                GerenciarPedidosApp.fetchPedidos();
                            }
                        }
                        break;

                    default:
                        console.log(`[Firestore Sync] Tipo de atualização não mapeado: ${type}`);
                }
            }

            // --- NOVO: LÓGICA DE NOTIFICAÇÕES ---
            let _notificationCount = 0;
            let _notificationHistory = []; // NOVO: Histórico persistente das últimas 8 notificações
            const _MAX_NOTIFICATIONS = 8;
            
            let _notificationsInitialized = false;
            function _initNotifications() {
                if (_notificationsInitialized) return;
                const btn = document.getElementById('notification-button');
                const dropdown = document.getElementById('notification-dropdown');
                const clearBtn = document.getElementById('clear-notifications-btn');
                
                if (btn && dropdown) {
                    btn.addEventListener('click', (e) => {
                        e.stopPropagation();
                        dropdown.classList.toggle('hidden');
                        
                        // Oculta outros menus, se necessário (ex: settings, update)
                        const settingsDropdown = document.getElementById('settings-dropdown');
                        if (settingsDropdown && !settingsDropdown.classList.contains('hidden')) {
                            settingsDropdown.classList.add('hidden');
                        }
                        const updateDropdown = document.getElementById('update-dropdown');
                        if (updateDropdown && !updateDropdown.classList.contains('hidden')) {
                            updateDropdown.classList.add('hidden');
                        }
                    });
                    
                    document.addEventListener('click', (e) => {
                        if (!btn.contains(e.target) && !dropdown.contains(e.target)) {
                            dropdown.classList.add('hidden');
                        }
                    });

                    // NOVO: Carregar histórico na inicialização
                    _loadNotifications();
                    
                    _notificationsInitialized = true;
                }
                
                if (clearBtn) {
                    clearBtn.addEventListener('click', (e) => {
                        e.stopPropagation();
                        
                        // NOVO: Limpa o histórico em vez de apenas o DOM
                        _notificationHistory = [];
                        _saveNotifications();
                        _renderNotificationList();
                    });
                }
            }

            function _updateNotificationBadge() {
                const badge = document.getElementById('notification-badge');
                if (badge) {
                    // O count é baseado em itens não lidos no histórico
                    _notificationCount = _notificationHistory.filter(n => !n.read).length;
                    
                    if (_notificationCount > 0) {
                        badge.textContent = _notificationCount > 99 ? '99+' : _notificationCount;
                        badge.classList.remove('hidden');
                    } else {
                        badge.classList.add('hidden');
                    }
                }
            }

            function _saveNotifications() {
                localStorage.setItem('notification_history_v2', JSON.stringify(_notificationHistory));
            }

            function _loadNotifications() {
                try {
                    const saved = localStorage.getItem('notification_history_v2');
                    if (saved) {
                        _notificationHistory = JSON.parse(saved);
                        // Limpeza de segurança (garantir limite)
                        if (_notificationHistory.length > _MAX_NOTIFICATIONS) {
                            _notificationHistory = _notificationHistory.slice(0, _MAX_NOTIFICATIONS);
                        }
                    }
                } catch (e) {
                    console.error('[Notifications] Erro ao carregar histórico:', e);
                    _notificationHistory = [];
                }
                _renderNotificationList();
            }

            function _renderNotificationList() {
                const list = document.getElementById('notification-list');
                if (!list) return;

                if (_notificationHistory.length === 0) {
                    list.innerHTML = '<li class="px-4 py-3 text-sm text-gray-500 text-center">Nenhuma notificação nova.</li>';
                    _updateNotificationBadge();
                    return;
                }

                // Limpa a lista
                list.innerHTML = '';

                // Renderiza do mais novo para o mais antigo
                [..._notificationHistory].reverse().forEach((notif, index) => {
                    const li = document.createElement('li');
                    const isRead = notif.read;
                    const opacityClass = isRead ? 'opacity-50 notification-read' : '';
                    const hoverClass = notif.type === 'nfe' ? 'hover:bg-blue-50' : 'hover:bg-green-50';
                    const title = notif.type === 'nfe' ? 'Nova NF-e' : 'Pedido Atualizado';
                    const colorClass = notif.type === 'nfe' ? 'text-blue-600' : 'text-green-600';
                    const contentIcon = notif.type === 'nfe' ? 'NFe Nº:' : 'O Pedido Nº:';
                    
                    li.className = `relative px-4 py-3 border-b border-gray-50 transition-colors cursor-pointer select-none ${hoverClass} ${opacityClass}`;
                    
                    li.innerHTML = `
                        <div class="flex justify-between items-start mb-1">
                            <span class="font-bold text-sm text-gray-800">${title}</span>
                            <div class="flex items-center space-x-2">
                                <span class="text-xs text-gray-500">${notif.time || ''}</span>
                                <button class="delete-notification-btn text-gray-400 hover:text-red-500 focus:outline-none" title="Remover">
                                    <svg class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"></path></svg>
                                </button>
                            </div>
                        </div>
                        <p class="text-xs text-gray-600 mb-1">${contentIcon} <span class="font-semibold ${colorClass}">${notif.identifier}</span> ${notif.subText || ''}</p>
                        <p class="text-[10px] text-gray-400 truncate mt-1">${notif.cliente || 'Cliente não informado'}</p>
                    `;

                    // Botão Deletar
                    li.querySelector('.delete-notification-btn').onclick = (e) => {
                        e.stopPropagation();
                        
                        // Grava na blacklist permanente para não voltar no refresh
                        const type = notif.type === 'nfe' ? 'dismissed_nfes_v2' : 'dismissed_orders_v2';
                        const key = notif.type === 'nfe' ? String(notif.identifier) : `${notif.identifier}_${notif.subText}`;
                        const dismissed = JSON.parse(localStorage.getItem(type) || '[]');
                        if (!dismissed.includes(key)) {
                            dismissed.push(key);
                            if (dismissed.length > 50) dismissed.shift();
                            localStorage.setItem(type, JSON.stringify(dismissed));
                        }

                        _notificationHistory = _notificationHistory.filter(n => n.id !== notif.id);
                        _saveNotifications();
                        _renderNotificationList();
                    };

                    // Clique na Notificação
                    li.onclick = (e) => {
                        if (e.target.closest('.delete-notification-btn')) return;

                        // Marcar como lido
                        if (!notif.read) {
                            notif.read = true;
                            _saveNotifications();
                            _renderNotificationList(); // Re-render para atualizar opacidade e badge
                        }

                        // Ações específicas
                        if (notif.type === 'nfe') {
                            if (notif.link && notif.link !== '#') {
                                window.open(notif.link, '_blank');
                            } else {
                                _showToastNotification('Link da Danfe indisponível!', 'error');
                            }
                        } else {
                            // Pedido
                            const navBtn = document.getElementById('nav-gerenciar-pedidos');
                            if (navBtn) navBtn.click();
                            if (typeof GerenciarPedidosApp !== 'undefined') {
                                GerenciarPedidosApp.openOrderDetailsByNumber(notif.identifier);
                            }
                        }
                        
                        document.getElementById('notification-dropdown').classList.add('hidden');
                    };

                    list.appendChild(li);
                });

                _updateNotificationBadge();
            }

            function _translateOrderStatus(val) {
                const s = { 
                    6: "Em aberto", 
                    9: "Atendido", 
                    12: "Cancelado", 
                    15: "Em andamento", 
                    18: "Venda agenciada", 
                    21: "Para entregar", 
                    24: "Em digitação", 
                    27: "Verificado", 
                    447331: "Em produção" 
                };
                // Se for numérico ou string que represente número, tenta traduzir
                const id = Number(val);
                if (!isNaN(id) && s[id]) return s[id];
                return val; // Caso contrário devolve o original
            }

            function _addNotificationToHistory(type, data, identifier, subText, time, link = null) {
                // NOVO: Deduplicação - Se for um pedido, remove a notificação antiga do mesmo pedido
                if (type === 'order') {
                    _notificationHistory = _notificationHistory.filter(n => !(n.type === 'order' && n.identifier === identifier));
                }
                
                const newNotif = {
                    id: Date.now() + Math.random().toString(36).substr(2, 9),
                    type,
                    data,
                    identifier,
                    subText,
                    time,
                    link,
                    cliente: data.cliente || 'Cliente não informado',
                    read: false,
                    timestamp: Date.now()
                };

                // Adiciona ao final (será o primeiro no reverse)
                _notificationHistory.push(newNotif);

                // Mantém apenas as últimas 8
                if (_notificationHistory.length > _MAX_NOTIFICATIONS) {
                    _notificationHistory.shift(); // Remove a mais antiga
                }

                _saveNotifications();
                _renderNotificationList();
            }

            async function _showNewNFeNotification(data) {
                const numeroNota = data.numero || data.numero_da_nota || 'Desconhecido';
                
                // Evita mostrar notificações duplicadas OU que já foram deletadas/descartadas pelo usuário
                const dismissed = JSON.parse(localStorage.getItem('dismissed_nfes_v2') || '[]');
                if (dismissed.includes(String(numeroNota))) return;

                if (_notificationHistory.find(n => n.type === 'nfe' && n.identifier === numeroNota)) return;
                
                const cliente = data.cliente || 'Cliente não informado';
                let linkDanfe = data['Link DANFE'] || data.link_danfe || data.linkDanfe || data.link || '#';
                let notificationTime = new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });

                // Busca o link e data silenciosamente se o webhook não o tiver enviado
                if ((linkDanfe === '#' || !data.data_de_emissao) && numeroNota !== 'Desconhecido') {
                    try {
                        const nfeRes = await fetch(`${API_URLS.NFE}?t=${new Date().getTime()}`, { mode: 'cors' });
                        if (nfeRes.ok) {
                            const nfeJson = await nfeRes.json();
                            if (nfeJson.data && Array.isArray(nfeJson.data)) {
                                _allNFeData = nfeJson.data;
                                const cleanNumWebhook = Number(String(numeroNota).replace(/\D/g, ''));
                                const foundNfe = _allNFeData.find(n => {
                                    const cleanNumAPI = Number(String(n.numero_da_nota || n.numero).replace(/\D/g, ''));
                                    return cleanNumAPI === cleanNumWebhook;
                                });
                                
                                if (foundNfe) {
                                    linkDanfe = foundNfe['Link DANFE'] || foundNfe.link_danfe || foundNfe.linkDanfe || foundNfe.link || '#';
                                    const rawDate = foundNfe.data_de_emissao || foundNfe.data_emissao;
                                    if (rawDate) {
                                        const dateObj = new Date(rawDate);
                                        if (!isNaN(dateObj.getTime())) {
                                            notificationTime = dateObj.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
                                        }
                                    }
                                }
                            }
                        }
                    } catch (e) {
                        console.warn('[Notifications] Erro ao buscar dados extras:', e);
                    }
                }

                // NOVO: Adiciona ao sistema de histórico persistente
                _addNotificationToHistory('nfe', data, numeroNota, '', notificationTime, linkDanfe);
            }

            async function _showOrderUpdateNotification(data) {
                const numeroPedido = data.numero || 'Desconhecido';
                const situacaoRaw = data.situacao || 'Status atualizado';
                const situacao = _translateOrderStatus(situacaoRaw);
                const subTextKey = `mudou para <b>${situacao}</b>`;
                
                // Evita mostrar notificações deletadas (blacklist permanente)
                const dismissed = JSON.parse(localStorage.getItem('dismissed_orders_v2') || '[]');
                if (dismissed.includes(`${numeroPedido}_${subTextKey}`)) return;

                const cliente = data.cliente || 'Cliente não informado';
                const notificationTime = new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });

                // NOVO: Adiciona ao sistema de histórico persistente
                _addNotificationToHistory('order', data, numeroPedido, subTextKey, notificationTime);
                
                // Mostra Toast visual na tela
                if (data.evento === 'created') {
                    _showToastNotification(`Novo pedido recebido: ${numeroPedido} - ${cliente}`, 'info');
                    
                    // Salva na lista de "novos pedidos" para pintar a linha de outra cor
                    const newOrders = JSON.parse(localStorage.getItem('new_orders_highlight') || '[]');
                    if (!newOrders.includes(String(numeroPedido))) {
                        newOrders.push(String(numeroPedido));
                        localStorage.setItem('new_orders_highlight', JSON.stringify(newOrders));
                    }
                } else {
                    _showToastNotification(`Pedido ${numeroPedido} ${subTextKey}`, 'info');
                }
            }

            window.showToastNotification = _showToastNotification;
            function _showToastNotification(message, type = 'info', link = '#') {
                let toastContainer = document.getElementById('toast-container');
                if (!toastContainer) {
                    toastContainer = document.createElement('div');
                    toastContainer.id = 'toast-container';
                    // ADICIONADO LARGURA FIXA PARA NÃO FICAR ESPREMIDO (w-80 sm:w-96)
                    toastContainer.className = 'fixed bottom-4 right-4 z-[100] flex flex-col gap-2 w-80 sm:w-96';
                    document.body.appendChild(toastContainer);
                }
                
                const toast = document.createElement('div');
                toast.className = 'transform transition-all duration-300 translate-y-full opacity-0 max-w-sm w-full bg-white shadow-lg rounded-lg pointer-events-auto ring-1 ring-black ring-opacity-5 overflow-hidden flex' + (link !== '#' ? ' cursor-pointer hover:bg-gray-50' : '');
                
                if (link !== '#') {
                    toast.onclick = (e) => {
                        if (!e.target.closest('button')) window.open(link, '_blank');
                    };
                }
                
                const iconColor = type === 'info' ? 'text-blue-500' : (type === 'error' ? 'text-red-500' : 'text-green-500');
                const iconSvg = `<svg class="h-6 w-6 ${iconColor}" fill="none" viewBox="0 0 24 24" stroke-width="1.5" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" d="M11.25 11.25l.041-.02a.75.75 0 011.063.852l-.708 2.836a.75.75 0 001.063.853l.041-.021M21 12a9 9 0 11-18 0 9 9 0 0118 0zm-9-3.75h.008v.008H12V8.25z" /></svg>`;
                
                toast.innerHTML = `
                    <div class="p-4 w-full">
                        <div class="flex items-start">
                            <div class="flex-shrink-0">${iconSvg}</div>
                            <div class="ml-3 w-0 flex-1 pt-0.5">
                                <p class="text-sm font-medium text-gray-900">Notificação</p>
                                <p class="mt-1 text-sm text-gray-500">${message}</p>
                            </div>
                            <div class="ml-4 flex-shrink-0 flex">
                                <button type="button" class="bg-white rounded-md inline-flex text-gray-400 hover:text-gray-500 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500" onclick="this.closest('.pointer-events-auto').remove()">
                                    <span class="sr-only">Fechar</span>
                                    <svg class="h-5 w-5" viewBox="0 0 20 20" fill="currentColor"><path d="M6.28 5.22a.75.75 0 00-1.06 1.06L8.94 10l-3.72 3.72a.75.75 0 101.06 1.06L10 11.06l3.72 3.72a.75.75 0 101.06-1.06L11.06 10l3.72-3.72a.75.75 0 00-1.06-1.06L10 8.94 6.28 5.22z" /></svg>
                                </button>
                            </div>
                        </div>
                    </div>
                `;
                
                toastContainer.appendChild(toast);
                
                // Animate in
                setTimeout(() => {
                    toast.classList.remove('translate-y-full', 'opacity-0');
                    toast.classList.add('translate-y-0', 'opacity-100');
                }, 10);
                
                // Auto dismiss
                setTimeout(() => {
                    toast.classList.remove('translate-y-0', 'opacity-100');
                    toast.classList.add('translate-y-full', 'opacity-0');
                    setTimeout(() => {
                        if (toastContainer.contains(toast)) toast.remove();
                    }, 300);
                }, 5000);
            }
            // --- FIM DA LÓGICA DE NOTIFICAÇÕES ---

            let _reportState = {
                sortColumn: 'descricao',
                sortDirection: 'asc',
                isIntelligentMode: false
            };




            let _reportQuantities = new Map();
            let _currentModalFabricaOrdersForPrint = [];

            let _saidaReportQuantities = new Map();

            // Estado da tabela de pedidos
            let _ordersTableState = {
                searchTerm: '',
                sortColumn: 'descricao',
                sortDirection: 'asc',
                selectedType: 'terceiros',
                statusFilters: new Set()
            };

            // ATUALIZADO: Estado da tabela de NFe com novos filtros
            let _nfeTableState = {
                sortColumn: 'data_de_emissao',
                sortDirection: 'desc',
                currentStoreFilter: 'todos', // 'todos', 'bling', 'mercado_livre', etc.
                conferenceStatusFilter: 'todos', // 'todos', 'conferidas', 'nao_conferidas'
                isInitialView: true,
                filters: {
                    startDate: null,
                    endDate: null
                },
                currentDateFilterValue: 'all'
            };



            let _itemsToPrint = [];
            let _currentPrintModalType = '';

            // --- REFERÊNCIAS PRIVADAS A ELEMENTOS DO DOM ---
            let _navPesquisar, _navGerenciarProdutos, _navGerenciarPedidos, _navGerenciarGarantia, _navDashboards, _navAtendimento, _navTransportadoras;
            // Mantendo antigas variaveis para retrocompatibilidade se necessario
            let _navEstoque, _navGerenciarSaida;
            let _refreshButton, _loadingOverlay;
            let _globalFilterBar, _pedidosFilterBar, _dashboardFilterBar, _globalSearchInput, _globalFilterButton, _globalFilterDropdown, _globalCategoryCheckboxesContainer, _selectedItemsCountDisplay, _generateReportButton, _stockActionsContainer, _globalFilterButtonLabel, _globalFilterMenuContainer;
            let _pageGerenciarProdutos, _btnCardGerenciarEntrada, _btnCardGerenciarSaida;
            let _product_list_container, _product_details_container, _details_placeholder, _product_details, _requisitionOverviewCardsContainer, _saidaOverviewCards, _ordersTableTitle, _ordersTableContent, _noOrdersMessage, _noOrdersMessageModal, _ordersSearchInput;
            let _saidaActionsContainer, _selectedSaidaItemsCount, _clearSaidaSelectionBtn, _viewSaidasBtn, _createSaidaBtn;
            let _ordersTableActionsMenuContainer, _ordersTableActionsButton, _ordersTableActionsDropdown, _ordersTableActionPrintGeneric, _ordersTableActionPrintList, _ordersTableActionPrintSolicitation, _ordersTableActionPrintGarantia, _ordersTableActionExcel;
            let _ordersFilterMenuContainer, _ordersFilterButton, _ordersFilterButtonLabel, _ordersFilterDropdown, _ordersStatusCheckboxesContainer;
            let _clearGlobalSearchBtn, _clearOrdersSearchBtn; // NOVO: Botões para limpar busca
            let _nfeOverviewCardsContainer, _noNFeMessageOverview, _nfeFilterBar, _nfeStartDateInput, _nfeEndDateInput, _nfeClearFiltersBtn, _nfeDashboardGrid, _nfeDiagnosticTableContainer;
            let _orderDetailsModal, _closeModalBtn, _modalOrderTitle, _modalOrderContent;
            let _messageModal, _messageModalTitle, _messageModalContent, _messageModalOkBtn, _closeMessageModalBtn;
            let _reportActionBar, _reportLaunchTerceirosBtn, _reportLaunchFabricaBtn, _reportBackBtn, _pageReportContent, _reportActionsMenuContainer, _reportActionsButton, _reportActionsDropdown, _reportActionPrintList, _reportActionPrintReq, _reportActionExcel;
            let _printTableModal, _printModalTitle, _printModalContent, _cancelPrintBtn, _confirmPrintBtn;
            let _confirmationModal, _confirmationModalTitle, _confirmationModalContent, _confirmYesBtn, _confirmNoBtn, _printArea;
            let _terceirosRequisitionModal, _closeTerceirosReqModalBtn, _terceirosReqModalMessage, _terceirosRequisitionCodeInput, _confirmTerceirosReqBtn, _cancelTerceirosReqBtn; // NOVO
            let _terceirosOrdersModal, _closeTerceirosOrdersModalBtn;
            let _nfeDetailsModal, _closeNFeModalBtn, _nfeModalTitle, _printNFeModalTableBtn, _nfeModalSearchInput, _nfeModalTableContent, _noNFeMessageModal;
            let _browserPrintFabricaModal, _browserPrintFabricaContent, _closeBrowserPrintFabricaModalBtn;
            let _customProductTooltip;
            let _viewRequisitionsBtn;
            let _requisitionActionBar, _requisitionBackBtn, _saidaActionBar, _saidaBackBtn, _saidaReportActionBar, _saidaReportBackBtn, _launchSaidaGarantiaBtn, _launchSaidaFabricaBtn, _launchSaidaSanaiBtn, _pageSaidaReportContent;
            let _currentFilteredOrderItems = []; // NOVO: Armazena os itens filtrados e ordenados da tabela de pedidos
            let _clearSelectionBtn;
            let _orderObservationModal, _orderObservationModalInfo, _orderObservationHistory, _orderObservationTextarea, _saveOrderObservationBtn, _cancelOrderObservationBtn, _orderObservationCharCount, _sendNfeEmailBtn; // Modal de Observação de Pedido
            let _requisitionObservationModal, _requisitionObservationModalInfo, _requisitionObservationHistory, _requisitionObservationTextarea, _saveRequisitionObservationBtn, _cancelRequisitionObservationBtn, _requisitionObservationCharCount; // Modal de Observação Requisição
            let _stockAdjustmentModal, _closeStockAdjustmentModalBtn, _stockAdjustmentProductInfo, _stockAdjustmentCurrentStock, _stockAdjustmentNewQuantity, _stockAdjustmentReason, _confirmStockAdjustmentBtn, _cancelStockAdjustmentBtn; // NOVO: Modal de Ajuste de Estoque
            let _pagePesquisar, _pageEstoque, _pageOverviewRequisitions, _pageOverviewSaidas, _pageSaidaReport, _pageReport, _pageGerenciarSaida, _pageGerenciarPedidos, _pageGerenciarGarantia, _pageDashboards, _pageAtendimento;
            let _productReportModal, _openProductReportModalBtn, _closeProductReportModalBtn, _cancelProductReportBtn, _generateProductReportBtn;
            let _productNameEditModal, _closeProductNameEditModalBtn, _productNameEditInfo, _productNameEditInput, _productNameEditLoading, _productNameEditSuccess, _cancelProductNameEditBtn, _confirmProductNameEditBtn;
            let _productLocationEditModal, _closeProductLocationEditModalBtn, _productLocationEditInfo, _productLocationEditInput, _productLocationEditLoading, _productLocationEditSuccess, _cancelProductLocationEditBtn, _confirmProductLocationEditBtn;
            let _productWeightEditModal, _closeProductWeightEditModalBtn, _productWeightEditInfo, _productWeightBrutoInput, _productWeightLiquidoInput, _productWeightEditLoading, _productWeightEditSuccess, _cancelProductWeightEditBtn, _confirmProductWeightEditBtn;
            let _productImageEditModal, _closeProductImageEditModalBtn, _productImageEditInfo, _productImageEditInput, _productImageEditLoading, _productImageEditSuccess, _cancelProductImageEditBtn, _confirmProductImageEditBtn;
            let _productCodeEditModal, _closeProductCodeEditModalBtn, _productCodeEditInfo, _productCodeEditInput, _productCodeEditLoading, _productCodeEditSuccess, _cancelProductCodeEditBtn, _confirmProductCodeEditBtn;
            let _productCostPriceEditModal, _closeProductCostPriceEditModalBtn, _productCostPriceEditInfo, _productCostPriceEditInput, _productCostPriceEditLoading, _productCostPriceEditSuccess, _cancelProductCostPriceEditBtn, _confirmProductCostPriceEditBtn;
            let _productPriceEditModal, _closeProductPriceEditModalBtn, _productPriceEditInfo, _productPriceEditInput, _productPriceEditLoading, _productPriceEditSuccess, _cancelProductPriceEditBtn, _confirmProductPriceEditBtn;
            let _productTagGroupEditModal, _closeProductTagGroupEditModalBtn, _productTagGroupEditInfo, _productTagGroupEditSelect, _productTagGroupEditLoading, _productTagGroupEditSuccess, _cancelProductTagGroupEditBtn, _confirmProductTagGroupEditBtn;

            // --- FUNÇÕES DE UTILIDADE PRIVADAS ---
/**
* NOVO: Função genérica para exportar dados para um arquivo CSV.
 * @param {string} filename - O nome do arquivo a ser baixado (ex: "relatorio.csv").
 * @param {string[]} headers - Um array com os nomes das colunas.
 * @param {Array<string[]>} data - Um array de arrays, onde cada array interno representa uma linha.
 */
 function _exportToCsv(filename, headers, data) {
    // Monta o conteúdo do CSV, começando pelos cabeçalhos
    let csvContent = headers.join(";") + "\r\n";

    // Adiciona cada linha de dados
    data.forEach(rowArray => {
        // Função para escapar campos que contêm aspas ou ponto e vírgula
        const escapeCSV = (field) => {
            if (field === null || field === undefined) return '""';
            let str = String(field);
            // Se o campo contém aspas, ponto-e-vírgula ou quebra de linha, envolve com aspas duplas
            if (str.search(/("|;|\\n)/g) >= 0) {
                str = `"${str.replace(/"/g, '""')}"`;
            }
            return str;
        };
        let row = rowArray.map(escapeCSV).join(";");
        csvContent += row + "\r\n";
    });

    // Cria um Blob com o conteúdo CSV (com BOM para garantir a codificação UTF-8 correta no Excel)
    const blob = new Blob(['\uFEFF' + csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement("a");

    if (link.download !== undefined) { // Checa se o navegador suporta o atributo download
        const url = URL.createObjectURL(blob);
        link.setAttribute("href", url);
        link.setAttribute("download", filename);
        link.style.visibility = 'hidden';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    }
}
/**
 * NOVO: Coleta as configurações do modal, filtra os dados e gera o relatório CSV de produtos.
 */
 function _generateProductReport() {
    // 1. Coletar filtros de tipo de item (códigos que iniciam com 4, 5, 6, 7)
    const selectedTypes = Array.from(document.querySelectorAll('.product-report-type-filter:checked'))
                               .map(cb => cb.value);

    if (selectedTypes.length === 0) {
        _showMessageModal("Seleção Necessária", "Por favor, selecione pelo menos um tipo de item para gerar o relatório.");
        return;
    }

    // 2. Coletar colunas selecionadas
    const selectedColumns = Array.from(document.querySelectorAll('.product-report-column-select:checked'))
                                 .map(cb => ({
                                     key: cb.value,
                                     label: cb.parentElement.querySelector('span').textContent
                                 }));
    
    if (selectedColumns.length === 0) {
        _showMessageModal("Seleção Necessária", "Por favor, selecione pelo menos uma coluna para incluir no relatório.");
        return;
    }

    // 3. Filtrar os produtos com base nos tipos selecionados
    const filteredProducts = _allProducts.filter(product => {
        if (!product.codigo) return false;
        // Verifica se o código do produto começa com algum dos tipos selecionados
        return selectedTypes.some(type => product.codigo.startsWith(type));
    });

    if (filteredProducts.length === 0) {
        _showMessageModal("Nenhum Resultado", "Nenhum produto encontrado com os tipos selecionados.");
        return;
    }
    console.log("--- DADOS PARA O RELATÓRIO (DEPURAÇÃO) ---");
    console.log(`Total de produtos filtrados: ${filteredProducts.length}`);
    console.log("Amostra de alguns produtos filtrados (verifique as colunas 'estoque' e 'vendas_mes_atual'):");
    // Usamos console.table para uma visualização clara
    console.table(filteredProducts.slice(0, 10).map(p => ({
        codigo: p.codigo,
        descricao: p.descricao,
        estoque: p.estoque,
        vendas_mes_atual: p.vendas_mes_atual
    })));
    console.log("-------------------------------------------");
  
  // 4. Preparar os dados para o CSV
const headers = selectedColumns.map(col => col.label);
const data = filteredProducts.map(product => {
    return selectedColumns.map(col => {
        const key = col.key;
        // CORREÇÃO: Trata 'null' e 'undefined' como um campo vazio, em vez de 0.
        // Isso evita que estoque de serviços apareça como '0'.
        const value = product[key];
        return (value === null || value === undefined) ? '' : value;
    });
});


    // 5. Chamar a função de exportação
    _exportToCsv("relatorio_de_produtos.csv", headers, data);

    // 6. Fechar o modal e dar feedback
    if (_productReportModal) _productReportModal.classList.add('hidden');
    _showMessageModal("Sucesso", "O relatório foi gerado e o download deve começar em breve.");
}

            /**
             * NOVO: Cria uma pílula de status visual para a tabela de pedidos.
             * @param {string} type - O tipo de status ('ok', 'pending', 'overdue').
             * @param {string} text - O texto a ser exibido na pílula.
             * @returns {string} O HTML da pílula.
             */
            function _createOrderStatusPill(type, text) {
                const styles = {
                    ok: 'bg-green-100 text-green-800',
                    pending: 'bg-yellow-100 text-yellow-800',
                    overdue: 'bg-red-100 text-red-800',
                    indefinido: 'bg-gray-100 text-gray-800'
                };
                const pillClass = styles[type] || styles['indefinido'];
                return `<span class="px-3 py-1 inline-flex text-xs leading-5 font-semibold rounded-full ${pillClass}">${text}</span>`;
            }

            /**
             * Converte uma string de data no formato dd/mm/yyyy para um objeto Date.
             * @param {string} dateString A data no formato "dd/mm/yyyy".
             * @returns {Date|null} O objeto Date ou null se o formato for inválido.
             */
            function _parsePtBrDate(dateString) {
                if (!dateString || typeof dateString !== 'string') return null;

                // Primeiro, tenta analisar o formato dd/mm/yyyy (ou dd/mm/yy)
                if (dateString.includes('/')) {
                    const parts = dateString.split('/');
                    if (parts.length === 3) {
                        const day = parseInt(parts[0], 10);
                        const month = parseInt(parts[1], 10) - 1; // Mês é base 0 em JS
                        const year = parseInt(parts[2], 10);
                        if (!isNaN(day) && !isNaN(month) && !isNaN(year)) {
                            const fullYear = year < 100 ? 2000 + year : year;
                            const date = new Date(fullYear, month, day);
                            if (!isNaN(date.getTime())) return date;
                        }
                    }
                }

                // Se não for o formato acima, tenta analisar o formato yyyy-mm-dd (ISO) manualmente
                // Isso é essencial para evitar que o JS interprete YYYY-MM-DD puro como UTC (que causa erro de fuso-horário)
                // Se contiver 'T', deixamos o construtor padrão tratar (para respeitar o fuso se houver Z ou offset)
                if (dateString.includes('-') && !dateString.includes('T')) {
                    const parts = dateString.split(' ')[0].split('-');
                    if (parts.length === 3) {
                        const year = parseInt(parts[0], 10);
                        const month = parseInt(parts[1], 10) - 1;
                        const day = parseInt(parts[2], 10);
                        if (!isNaN(day) && !isNaN(month) && !isNaN(year)) {
                            const date = new Date(year, month, day);
                            if (!isNaN(date.getTime())) return date;
                        }
                    }
                }

                // Se não for nenhum dos anteriores, tenta o construtor padrão (pode ter erro de fuso em strings ISO)
                const date = new Date(dateString);
                return !isNaN(date.getTime()) ? date : null;
            }

            /**
             * Normaliza uma string, removendo acentos e convertendo para minúsculas.
             * @param {string} str A string a ser normalizada.
             * @returns {string} A string normalizada.
             */
            function _normalizeString(str) {
                if (!str) return '';
                return str
                    .toString()
                    .normalize('NFD') // Separa acentos dos caracteres base
                    .replace(/[\u0300-\u036f]/g, '') // Remove os acentos
                    .toLowerCase(); // Converte para minúsculas
            }

            function _showMessageModal(title, message) {
                _messageModalTitle.textContent = title;
                _messageModalContent.innerHTML = message;
                _messageModal.classList.remove('hidden');
            }

            function _showConfirmationModal(title, message) {
                return new Promise((resolve) => {
                    if (_confirmationModalTitle) _confirmationModalTitle.textContent = title;
                    if (_confirmationModalContent) _confirmationModalContent.innerHTML = message;
                    if (_confirmationModal) _confirmationModal.classList.remove('hidden');

                    const onConfirm = () => {
                        if (_confirmYesBtn) _confirmYesBtn.removeEventListener('click', onConfirm);
                        if (_confirmNoBtn) _confirmNoBtn.removeEventListener('click', onCancel);
                        if (_confirmationModal) _confirmationModal.classList.add('hidden');
                        resolve(true);
                    };

                    const onCancel = () => {
                        if (_confirmYesBtn) _confirmYesBtn.removeEventListener('click', onConfirm);
                        if (_confirmNoBtn) _confirmNoBtn.removeEventListener('click', onCancel);
                        if (_confirmationModal) _confirmationModal.classList.add('hidden');
                        resolve(false);
                    };

                    if (_confirmYesBtn) _confirmYesBtn.addEventListener('click', onConfirm, { once: true });
                    if (_confirmNoBtn) _confirmNoBtn.addEventListener('click', onCancel, { once: true });
                });
            }

            /**
             * Mostra um tooltip com a imagem e/ou descrição completa do produto.
             * @param {MouseEvent} event - O evento do mouse (mouseover).
             */
            function _showProductTooltip(event) {
                const targetElement = event.target;
                let imageUrl = '';
                let fullDescription = '';

                // Determina a origem do hover e obtém os dados
                if (targetElement.classList.contains('product-list-item-img')) {
                    imageUrl = targetElement.dataset.imageUrl;
                } else if (targetElement.closest('.product-description-cell')) {
                    const cell = targetElement.closest('.product-description-cell');
                    imageUrl = cell.dataset.imageUrl;
                    fullDescription = cell.dataset.fullDescription;
                } else {
                    return; // Não é um alvo de hover que nos interessa
                }

                const hasImage = imageUrl && !imageUrl.includes('placehold.co');
                const hasDescription = fullDescription && fullDescription !== 'N/A';

                if (!hasImage && !hasDescription) return;

                if (_customProductTooltip) {
                    let tooltipContent = '<div class="flex flex-col items-center p-2 bg-white rounded-lg shadow-xl border border-gray-200 max-w-sm">';
                    if (hasDescription) {
                        // Movido para cima: A descrição agora aparece primeiro, com uma margem inferior.
                        tooltipContent += `<p class="text-sm font-semibold text-gray-800 text-center break-words mb-2">${fullDescription}</p>`;
                    }
                    if (hasImage) {
                        // A imagem agora aparece abaixo da descrição.
                        tooltipContent += `<img src="${imageUrl}" alt="Pré-visualização" class="max-w-xs max-h-xs rounded-md">`;
                    }
                    tooltipContent += '</div>';

                    _customProductTooltip.innerHTML = tooltipContent;
                    positionTooltip(event, _customProductTooltip); // Use the imported positionTooltip utility
                }
            }


            /**
             * Esconde o tooltip do produto.
             */
            function _hideProductTooltip() {
                if (_customProductTooltip) {
                    _customProductTooltip.style.opacity = '0';
                    // Usa um timeout para permitir que a transição de fade-out termine antes de esconder o elemento
                    setTimeout(() => {
                        if (_customProductTooltip.style.opacity === '0') {
                            _customProductTooltip.classList.add('hidden');
                            _customProductTooltip.innerHTML = ''; // Limpa o conteúdo
                        }
                    }, 200);
                }
            }

            /**
             * NOVO: Mostra um tooltip com os itens de uma Nota Fiscal.
             * @param {MouseEvent} event - O evento do mouse (mouseover).
             */
            function _showNfeItemsTooltip(event) {
                const targetElement = event.target.closest('.nfe-items-tooltip-trigger');
                if (!targetElement || !_customProductTooltip) return;

                const itemsString = targetElement.dataset.itens;
                if (!itemsString || itemsString === "undefined") return;

                try {
                    const items = itemsString
                        .replace(/[()]/g, '') // Remove parênteses
                        .split(';') // Divide em itens: "codigo, qtd, valor"
                        .filter(s => s.trim() !== '')
                        .map(itemStr => {
                            const parts = itemStr.split(',');
                            const codigo = parts[0]?.trim();
                            // Busca a descrição do produto na lista global
                            const product = _allProducts.find(p => p.codigo === codigo);
                            return {
                                codigo: codigo,
                                descricao: product ? product.descricao : 'Produto não encontrado',
                                quantidade: parseFloat(parts[1]?.trim() || 0),
                                valor: parseFloat(parts[2]?.trim() || 0)
                            };
                        });

                    if (items.length === 0) return;

                    const valorFrete = parseFloat(targetElement.dataset.frete || 0);
                    const valorTotalItens = items.reduce((sum, item) => sum + (item.valor * item.quantidade), 0);
                    const valorTotalNota = valorTotalItens + valorFrete;

                    let tooltipContent = `<div class="p-2 bg-white rounded-lg shadow-xl border border-gray-300 max-w-md"><h4 class="font-bold text-center text-sm mb-2 pb-1 border-b">Itens da Nota Fiscal</h4><ul class="space-y-1 text-xs">`;
                    items.forEach(item => {
                        tooltipContent += `<li class="flex justify-between items-center"><span class="text-gray-700">${item.quantidade}x ${item.descricao} (${item.codigo})</span><span class="font-semibold text-gray-800 ml-4">${item.valor.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</span></li>`;
                    });
                    tooltipContent += `</ul>`;

                    // NOVO: Adiciona o rodapé com os totais
                    tooltipContent += `
                    <div class="mt-2 pt-2 border-t border-gray-200 text-xs space-y-1">
                        <div class="flex justify-between"><span class="text-gray-600">Subtotal Itens:</span><span class="font-medium text-gray-800">${valorTotalItens.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</span></div>
                        <div class="flex justify-between"><span class="text-gray-600">Frete:</span><span class="font-medium text-gray-800">${valorFrete.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</span></div>
                        <div class="flex justify-between"><span class="font-bold text-gray-900">Total da Nota:</span><span class="font-bold text-gray-900">${valorTotalNota.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</span></div>
                    </div>
                `;

                    tooltipContent += `</div>`;
                    _customProductTooltip.innerHTML = tooltipContent;
                    positionTooltip(event, _customProductTooltip);
                } catch (e) {
                    console.error("Erro ao processar itens da NFe para tooltip:", e);
                    _hideProductTooltip();
                }
            }



            /**
             * Mostra um tooltip com a observação da NFe, posicionado acima do cursor.
             * @param {MouseEvent} event - O evento do mouse (mouseover).
             */
            function _showObservationTooltip(event) {
                // CORREÇÃO: O alvo agora é o ícone de exclamação, não o botão antigo.
                const targetElement = event.target.closest('.nfe-observation-status-icon');
                if (!targetElement || !_customProductTooltip) return;

                let observationText = "Nenhuma Observação";
                try {
                    const observationData = JSON.parse(targetElement.dataset.observation || '[]');
                    if (Array.isArray(observationData) && observationData.length > 0) {
                        // Mostra a observação mais recente no tooltip
                        observationText = observationData[observationData.length - 1];
                    }
                } catch (e) { /* Ignora erros de parse, mantém o padrão */ }

                // Define o conteúdo do tooltip com o estilo do tooltip de produto
                _customProductTooltip.innerHTML = `<div class="p-2 bg-white rounded-lg shadow-xl border border-gray-400 max-w-sm"><p class="text-sm font-semibold text-gray-800 text-center break-words">${observationText}</p></div>`;

                // Torna o tooltip visível, mas fora da tela, para medir suas dimensões
                _customProductTooltip.style.visibility = 'hidden';
                _customProductTooltip.classList.remove('hidden');

                const tooltipHeight = _customProductTooltip.offsetHeight;
                const tooltipWidth = _customProductTooltip.offsetWidth;

                // Calcula a posição para ficar acima e centralizado no cursor
                let top = event.pageY - tooltipHeight - 15; // 15px de espaço acima do cursor
                let left = event.pageX - (tooltipWidth / 2);

                // Ajusta a posição para não sair da tela
                if (top < window.scrollY) top = event.pageY + 25; // Se for sair pelo topo, mostra abaixo
                if (left < window.scrollX) left = window.scrollX + 5;
                if (left + tooltipWidth > window.innerWidth + window.scrollX) left = window.innerWidth + window.scrollX - tooltipWidth - 5;

                _customProductTooltip.style.top = `${top}px`;
                _customProductTooltip.style.left = `${left}px`;

                _customProductTooltip.style.visibility = 'visible';
                _customProductTooltip.style.opacity = '1';
            }



            /**
     * ATUALIZADO: Encontra um item de requisição específico em uma lista de pedidos específica.
     * @param {string} orderCode - O código da requisição.
     * @param {string} codigoService - O código do produto (service).
     * @param {string} requisitionType - O tipo da lista onde procurar ('terceiros', 'fabrica', 'saidas-garantia', etc.).
     * @returns {object|null} O objeto do item ou null se não for encontrado.
     */
            function _findRequisitionItem(orderCode, codigoService, requisitionType) {
                let orderList;
                // 1. Seleciona a lista correta com base no tipo para otimizar a busca.
                switch (requisitionType) {
                    case 'terceiros': orderList = _allOrdersTerceiros; break;
                    case 'fabrica': orderList = _allOrdersFabrica; break;
                    case 'saidas-fabrica': orderList = _allSaidasFabrica; break;
                    case 'saidas-garantia': orderList = _allSaidasGarantia; break;
                    case 'saidas-sanai': orderList = _allSaidasSanai; break;
                    default:
                        // Como fallback, se o tipo for desconhecido, busca em todas.
                        console.warn(`Tipo de requisição desconhecido: "${requisitionType}". Buscando em todas as listas.`);
                        orderList = [..._allOrdersTerceiros, ..._allOrdersFabrica, ..._allSaidasFabrica, ..._allSaidasGarantia, ..._allSaidasSanai];
                        break;
                }

                const trimmedOrderCode = String(orderCode || '').trim();
                const trimmedCodigoService = String(codigoService || '').trim();

                // 2. Encontra o pedido (a requisição) dentro da lista específica.
                const order = orderList.find(o => String(o.orderCode || '').trim() === trimmedOrderCode);
                if (!order) return null; // Se não encontrar a requisição, retorna nulo.

                // 3. Encontra o item dentro dos 'rawItems' daquela requisição.
                return order.rawItems.find(i => String(i.codigoService || '').trim() === trimmedCodigoService);
            }





            // NOVO: Adicionando de volta a lógica de observação de Pedido
            function _renderObservationChat(observations, orderId) {
                if (!_orderObservationHistory) return;
                if (!observations || !Array.isArray(observations) || observations.length === 0) {
                    _orderObservationHistory.innerHTML = '<p class="text-center text-gray-500 py-4">Nenhuma observação registrada.</p>';
                    return;
                }
                const chatHtml = observations.map((obsString, idx) => {
                    const parts = obsString.split(' - ');
                    const timestamp = parts.length > 1 ? parts[0] : '';
                    const message = parts.length > 1 ? parts.slice(1).join(' - ') : obsString;
                    return `
                    <div class="relative group p-3 rounded-lg bg-blue-100 text-gray-800 max-w-md self-start">
                        <button class="delete-obs-btn absolute top-1 right-1 opacity-0 group-hover:opacity-100 transition-opacity w-5 h-5 flex items-center justify-center rounded-full bg-red-100 hover:bg-red-200 text-red-500 hover:text-red-700" 
                            data-obs-index="${idx}" title="Excluir esta observação">
                            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" class="w-3 h-3">
                                <path d="M6.28 5.22a.75.75 0 00-1.06 1.06L8.94 10l-3.72 3.72a.75.75 0 101.06 1.06L10 11.06l3.72 3.72a.75.75 0 101.06-1.06L11.06 10l3.72-3.72a.75.75 0 00-1.06-1.06L10 8.94 6.28 5.22z"/>
                            </svg>
                        </button>
                        <p class="text-sm whitespace-pre-wrap pr-4">${message}</p>
                        <div class="flex items-center justify-end mt-1">
                            <span class="text-xs text-gray-500 mr-1">${timestamp}</span>
                            <span title="Salvo"><svg class="w-4 h-4 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7"/></svg></span>
                        </div>
                    </div>`;
                }).join('');
                _orderObservationHistory.innerHTML = chatHtml;
                _orderObservationHistory.scrollTop = _orderObservationHistory.scrollHeight;

                // Listener dos botões de excluir
                _orderObservationHistory.querySelectorAll('.delete-obs-btn').forEach(btn => {
                    btn.addEventListener('click', () => {
                        const idx = parseInt(btn.dataset.obsIndex, 10);
                        _deleteOrderObservation(idx);
                    });
                });
            }

            async function _deleteOrderObservation(indexToDelete) {
                const orderId = _orderObservationModal?.dataset.orderId;
                if (!orderId) return;

                // Encontra o pedido
                const allPedidos = (typeof GerenciarPedidosApp !== 'undefined') ? GerenciarPedidosApp.getAllPedidos() : [];
                let order = allPedidos.find(o => String(o.id) === String(orderId) || String(o.numero) === String(orderId) || String(o.numero_loja || o.numeroLoja) === String(orderId));
                if (!order && typeof DashboardApp !== 'undefined' && typeof DashboardApp.getAllPedidosBling === 'function') {
                    order = DashboardApp.getAllPedidosBling().find(o => String(o.id) === String(orderId) || String(o.numero) === String(orderId) || String(o.número) === String(orderId));
                }
                if (!order) return;

                const current = Array.isArray(order.observacao) ? [...order.observacao] : [];
                if (indexToDelete < 0 || indexToDelete >= current.length) return;

                const confirmed = await _showConfirmationModal('Excluir Observação', 'Tem certeza que deseja excluir esta mensagem? Esta ação não pode ser desfeita.');
                if (!confirmed) return;

                const updated = current.filter((_, i) => i !== indexToDelete);

                try {
                    const response = await fetch(API_URLS.ORDER_OBSERVATION, {
                        method: 'PUT',
                        mode: 'cors',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ numero_do_pedido: orderId, observacoes_completas: updated, senderId: _myClientId })
                    });
                    if (!response.ok) { const t = await response.text(); throw new Error(`Erro na API (Status: ${response.status}): ${t}`); }

                    order.observacao = updated;
                    _renderObservationChat(updated, orderId);

                    if (typeof DashboardApp !== 'undefined' && typeof DashboardApp.updateOrderObservationStatus === 'function') {
                        DashboardApp.updateOrderObservationStatus(orderId, updated);
                    }
                    if (typeof GerenciarPedidosApp !== 'undefined' && typeof GerenciarPedidosApp.updateOrderObservationStatus === 'function') {
                        GerenciarPedidosApp.updateOrderObservationStatus(orderId, updated);
                    }
                } catch (error) {
                    _showMessageModal('Erro', `Não foi possível excluir a observação: ${error.message}`);
                }
            }

            function _updateObservationCharCount() {
                if (!_orderObservationTextarea || !_orderObservationCharCount) return;
                const currentLength = _orderObservationTextarea.value.length;
                const maxLength = _orderObservationTextarea.maxLength;
                _orderObservationCharCount.textContent = currentLength;
                const counterContainer = _orderObservationCharCount.parentElement;
                if (currentLength >= maxLength) {
                    counterContainer.classList.add('text-red-600', 'font-bold');
                } else {
                    counterContainer.classList.remove('text-red-600', 'font-bold');
                }
            }

            function _findNFByOrderNumber(orderNumber) {
                // Busca NF-e pela número do pedido em _allNFeData
                if (typeof _allNFeData === 'undefined' || !Array.isArray(_allNFeData)) {
                    return null;
                }
                const nf = _allNFeData.find(n => 
                    String(n.numero_da_nota) === String(orderNumber) || 
                    (n.numero_pedido && String(n.numero_pedido) === String(orderNumber))
                );
                return nf || null;
            }

            async function _sendNFeEmailFromObservation() {
                const orderId = _orderObservationModal?.dataset.orderId;
                if (!orderId) {
                    alert('Erro: Pedido não identificado.');
                    return;
                }

                const allPedidos = (typeof GerenciarPedidosApp !== 'undefined') ? GerenciarPedidosApp.getAllPedidos() : [];
                const order = allPedidos.find(o => String(o.id) === String(orderId) || String(o.numero) === String(orderId) || String(o.numero_loja || o.numeroLoja) === String(orderId));
                
                if (!order) {
                    alert('Erro: Pedido não encontrado.');
                    return;
                }

                // Busca a NF-e do pedido
                const nf = _findNFByOrderNumber(order.numero || order.numeroLoja);
                
                if (!nf) {
                    alert('Não há nota fiscal associada a este pedido.');
                    return;
                }

                // Enviar email via Outlook
                if (typeof sendNFeByEmail === 'function') {
                    sendNFeByEmail(
                        nf.email_do_cliente || '',
                        nf.nome_do_cliente || 'Cliente',
                        nf.numero_da_nota || '',
                        nf.link_danfe || ''
                    );
                } else {
                    alert('Função de envio de email não disponível.');
                }
            }

            async function _openOrderObservationModal(orderId) {
                // Busca em GerenciarPedidosApp primeiro
                let allPedidos = (typeof GerenciarPedidosApp !== 'undefined') ? GerenciarPedidosApp.getAllPedidos() : [];
                let order = allPedidos.find(o => String(o.id) === String(orderId) || String(o.numero) === String(orderId) || String(o.numero_loja || o.numeroLoja) === String(orderId));

                // Fallback: busca nos pedidos do Dashboard (Vendas Detalhadas)
                if (!order && typeof DashboardApp !== 'undefined' && typeof DashboardApp.getAllPedidosBling === 'function') {
                    const dashPedidos = DashboardApp.getAllPedidosBling();
                    order = dashPedidos.find(o => String(o.id) === String(orderId) || String(o.numero) === String(orderId) || String(o.número) === String(orderId) || String(o.numero_loja || o.numeroLoja) === String(orderId));
                    // Se encontrou no dashboard mas não no GerenciarPedidos, injeta no array local para o save funcionar
                    if (order) allPedidos.push(order);
                }

                if (!order) {
                    _showMessageModal("Erro", "Pedido não encontrado.");
                    return;
                }
                if (_orderObservationModal) {
                    _orderObservationModal.dataset.orderId = orderId;
                    _orderObservationModalInfo.innerHTML = `Editando observação para o Pedido Nº: <b>${order.numero || order.numeroLoja || 'N/A'}</b>`;
                    
                    // Verificar se há NF-e para este pedido
                    const nf = _findNFByOrderNumber(order.numero || order.numeroLoja);
                    if (_sendNfeEmailBtn) {
                        _sendNfeEmailBtn.style.display = nf ? 'flex' : 'none';
                    }
                    
                    // Mostrar modal imediatamente com os dados em cache
                    _renderObservationChat(order.observacao);
                    _orderObservationTextarea.value = '';
                    _updateObservationCharCount();
                    _orderObservationModal.classList.remove('hidden');
                    _orderObservationModal.style.display = 'flex';
                    _orderObservationTextarea.focus();

                    // Buscar dados atualizados do servidor em background para pegar obs de outros dispositivos
                    try {
                        const freshUrl = `${API_URLS.ORDERS_BLING}?t=${Date.now()}`;
                        const res = await fetch(freshUrl, { mode: 'cors' });
                        if (res.ok) {
                            const json = await res.json();
                            const freshOrders = json.data || [];
                            const freshOrder = freshOrders.find(o => String(o.id) === String(orderId) || String(o.numero) === String(orderId));
                            if (freshOrder && freshOrder.observacao) {
                                // A API retorna a observação como string bruta com '\n' literal como separador
                                // Precisa converter para array antes de renderizar
                                const rawObs = String(freshOrder.observacao);
                                const parsedObs = rawObs
                                    .split(/\\n|\n/)
                                    .map(s => s.trim())
                                    .filter(s => s !== '');
                                
                                if (parsedObs.length > 0) {
                                    order.observacao = parsedObs;
                                    _renderObservationChat(order.observacao);
                                }
                            }
                        }
                    } catch (e) {
                        // Silencioso — o modal já está aberto com os dados em cache
                        console.warn('[Observação] Falha ao buscar dados frescos:', e.message);
                    }
                }
            }

            async function _saveOrderObservation() {
                const orderId = _orderObservationModal.dataset.orderId;
                const newObservation = _orderObservationTextarea.value;
                if (!orderId || !newObservation.trim()) return;

                const allPedidos = (typeof GerenciarPedidosApp !== 'undefined') ? GerenciarPedidosApp.getAllPedidos() : [];
                let orderToUpdate = allPedidos.find(o => String(o.id) === String(orderId) || String(o.numero) === String(orderId) || String(o.numero_loja || o.numeroLoja) === String(orderId));

                // Fallback: busca nos pedidos carregados no Dashboard
                if (!orderToUpdate && typeof DashboardApp !== 'undefined' && typeof DashboardApp.getAllPedidosBling === 'function') {
                    const dashPedidos = DashboardApp.getAllPedidosBling();
                    orderToUpdate = dashPedidos.find(o => String(o.id) === String(orderId) || String(o.numero) === String(orderId) || String(o.número) === String(orderId) || String(o.numero_loja || o.numeroLoja) === String(orderId));
                }

                if (!orderToUpdate) {
                    _showMessageModal("Erro", "Pedido não encontrado para salvar a observação.");
                    return;
                }

                _saveOrderObservationBtn.disabled = true;
                _orderObservationTextarea.value = '';
                _updateObservationCharCount();

                try {
                    const payload = { 
                        numero_do_pedido: orderId, 
                        observacao: newObservation,
                        senderId: _myClientId
                    };
                    const response = await fetch(API_URLS.ORDER_OBSERVATION, { method: 'POST', mode: 'cors', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
                    if (!response.ok) { const errorText = await response.text(); throw new Error(`Erro na API (Status: ${response.status}): ${errorText}`); }

                    const result = await response.json();
                    if (!result.data || !result.data.newObservation) { throw new Error("A resposta da API não retornou a nova observação formatada."); }

                    const newHistoryAsString = result.data.newObservation;
                    orderToUpdate.observacao = newHistoryAsString.split('\\n').filter(line => line.trim() !== '');
                    _renderObservationChat(orderToUpdate.observacao);

                    // Atualiza as instâncias que controlam a UI com a nova observação
                    if (typeof DashboardApp !== 'undefined' && typeof DashboardApp.updateOrderObservationStatus === 'function') {
                        DashboardApp.updateOrderObservationStatus(orderId, orderToUpdate.observacao);
                    }

                    if (typeof GerenciarPedidosApp !== 'undefined' && typeof GerenciarPedidosApp.updateOrderObservationStatus === 'function') {
                        GerenciarPedidosApp.updateOrderObservationStatus(orderId, orderToUpdate.observacao);
                    }

                    _orderObservationModal.classList.add('hidden');
                    _orderObservationModal.style.display = 'none';
                    _showMessageModal("Sucesso", "Observação salva com sucesso!");

                } catch (error) {
                    _showMessageModal("Erro ao Salvar", `Não foi possível salvar a observação: ${error.message}`);
                    _orderObservationTextarea.value = newObservation;
                    _updateObservationCharCount();
                } finally {
                    _saveOrderObservationBtn.disabled = false;
                }
            }

            // --- Fim das funções de observação ---


            /**
             * Renderiza o histórico de observações de um item de requisição.
             * @param {string[]} observations - Array de strings de observação.
             */
            function _renderRequisitionObservationChat(observations) {
                if (!_requisitionObservationHistory) return;

                if (!observations || !Array.isArray(observations) || observations.length === 0) {
                    _requisitionObservationHistory.innerHTML = '<p class="text-center text-gray-500 py-4">Nenhuma observação registrada.</p>';
                    return;
                }

                const chatHtml = observations.map(obsString => {
                    const parts = obsString.split(' - ');
                    const timestamp = parts.length > 1 ? parts[0] : '';
                    const message = parts.length > 1 ? parts.slice(1).join(' - ') : obsString;

                    return `
                    <div class="p-3 rounded-lg bg-purple-100 text-gray-800 max-w-md self-start">
                        <p class="text-sm whitespace-pre-wrap">${message}</p>
                        <div class="flex items-center justify-end mt-1">
                            <span class="text-xs text-gray-500 mr-1">${timestamp}</span>
                            <span title="Salvo">
                                <svg class="w-4 h-4 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7"></path></svg>
                            </span>
                        </div>
                    </div>
                `;
                }).join('');

                _requisitionObservationHistory.innerHTML = chatHtml;
                _requisitionObservationHistory.scrollTop = _requisitionObservationHistory.scrollHeight;
            }

            /**
             * Abre o modal para visualizar/editar a observação de um item de requisição.
             * @param {string} orderCode - O código da requisição.
             * @param {string} codigoService - O código do produto.
             */
            function _openRequisitionObservationModal(orderCode, codigoService, requisitionType = null) {
                const item = _findRequisitionItem(orderCode, codigoService, requisitionType);
                if (!item) {
                    _showMessageModal("Erro", "Item de requisição não encontrado.");
                    return;
                }

                if (_requisitionObservationModal) {
                    _requisitionObservationModal.dataset.orderCode = orderCode;
                    _requisitionObservationModal.dataset.codigoService = codigoService;
                    if (requisitionType) _requisitionObservationModal.dataset.requisitionType = requisitionType;
                    _requisitionObservationModalInfo.innerHTML = `Observações para o item <b>${item.descricao}</b> (${item.codigoService}) na Requisição <b>${orderCode}</b>`;
                    _renderRequisitionObservationChat(item.observacao);
                    _requisitionObservationTextarea.value = '';
                    _updateRequisitionObservationCharCount();
                    _requisitionObservationModal.classList.remove('hidden');
                    _requisitionObservationModal.style.display = 'flex';
                    _requisitionObservationTextarea.focus();
                }
            }

            /**
             * Salva a observação de um item de requisição.
             */
            async function _saveRequisitionObservation() {
                const orderCode = _requisitionObservationModal.dataset.orderCode;
                const codigoService = _requisitionObservationModal.dataset.codigoService;
                const newObservation = _requisitionObservationTextarea.value;

                if (!orderCode || !codigoService || !newObservation.trim()) return;

                const itemToUpdate = _findRequisitionItem(orderCode, codigoService, _requisitionObservationModal?.dataset?.requisitionType);
                if (!itemToUpdate) {
                    _showMessageModal("Erro", "Item de requisição não encontrado para salvar.");
                    return;
                }

                _saveRequisitionObservationBtn.disabled = true;
                _requisitionObservationTextarea.value = '';
                _updateRequisitionObservationCharCount();

                try {
                    const payload = {
                        id_requisicao: orderCode,
                        codigo_service: codigoService,
                        observacao: newObservation
                    };

                    // ATUALIZADO: Determina a URL correta da API com base no tipo de requisição/saída.
                    const apiUrl = {
                        'terceiros': API_URLS.TERCEIROS_OBSERVATION,
                        'fabrica': API_URLS.FABRICA_OBSERVATION,
                        'saidas-fabrica': API_URLS.SAIDA_FABRICA_OBSERVATION,
                        'saidas-garantia': API_URLS.SAIDA_GARANTIA_OBSERVATION,
                        'saidas-sanai': API_URLS.SAIDA_FABRICA_OBSERVATION
                    }[itemToUpdate.requisitionType];

                    const response = await fetch(apiUrl, {
                        method: 'POST', mode: 'cors', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload)
                    });

                    if (!response.ok) {
                        const errorText = await response.text();
                        throw new Error(`Erro na API (Status: ${response.status}): ${errorText}`);
                    }

                    const result = await response.json();
                    if (!result.data || !result.data.newObservation) {
                        throw new Error("A resposta da API de requisição não retornou a observação formatada.");
                    }

                    const newHistoryAsString = result.data.newObservation;
                    itemToUpdate.observacao = newHistoryAsString.split('\n').filter(line => line.trim() !== '');

                    _renderRequisitionObservationChat(itemToUpdate.observacao);

                    // ATUALIZADO: Atualização direcionada do ícone na tabela, em vez de re-renderizar tudo.
                    const tableRow = document.querySelector(`.order-item-checkbox[data-order-code="${orderCode}"][data-codigo-service="${codigoService}"]`)?.closest('tr');
                    if (tableRow) {
                        const viewBtn = tableRow.querySelector('.view-requisition-observation-btn');
                        const statusIcon = tableRow.querySelector('.requisition-observation-status-icon');
                        const newObservationJson = JSON.stringify(itemToUpdate.observacao);

                        if (viewBtn) viewBtn.dataset.observation = newObservationJson;

                        if (statusIcon) {
                            statusIcon.dataset.observation = newObservationJson;
                            const svgIcon = statusIcon.querySelector('svg');
                            if (svgIcon) {
                                svgIcon.classList.remove('text-gray-400');
                                svgIcon.classList.add('text-red-500');
                                statusIcon.title = 'Este item possui observações';
                            }
                        }
                    }
                } catch (error) {
                    _showMessageModal("Erro ao Salvar", `Não foi possível salvar a observação: ${error.message}`);
                    _requisitionObservationTextarea.value = newObservation;
                    _updateRequisitionObservationCharCount();
                } finally {
                    _saveRequisitionObservationBtn.disabled = false;
                }
            }

            /**
             * Atualiza o contador de caracteres para a nova observação da requisição.
             */
            function _updateRequisitionObservationCharCount() {
                if (!_requisitionObservationTextarea || !_requisitionObservationCharCount) return;
                const currentLength = _requisitionObservationTextarea.value.length;
                const maxLength = _requisitionObservationTextarea.maxLength;
                _requisitionObservationCharCount.textContent = currentLength;
                const counterContainer = _requisitionObservationCharCount.parentElement;
                if (currentLength >= maxLength) {
                    counterContainer.classList.add('text-red-600', 'font-bold');
                } else {
                    counterContainer.classList.remove('text-red-600', 'font-bold');
                }
            }

            /**
             * Abre o modal de edição de descrição de um item de requisição.
             */
            function _openEditDescriptionModal({ orderCode, codigoService, requisitionType, descricao }) {
                const modal = document.getElementById('edit-description-modal');
                const currentText = document.getElementById('edit-description-current-text');
                const newInput = document.getElementById('edit-description-new-input');
                const saveBtn = document.getElementById('save-edit-description-btn');
                if (!modal || !currentText || !newInput) return;

                currentText.textContent = descricao || 'N/A';
                newInput.value = descricao || '';
                modal.dataset.orderCode = orderCode;
                modal.dataset.codigoService = codigoService;
                modal.dataset.requisitionType = requisitionType;
                modal.classList.remove('hidden');
                // Seleciona o texto para facilitar a edição imediata
                newInput.focus();
                newInput.select();
            }

            /**
             * Salva a nova descrição de um item de requisição via API e atualiza a memória.
             */
            async function _saveRequisitionItemDescription() {
                const modal = document.getElementById('edit-description-modal');
                const newInput = document.getElementById('edit-description-new-input');
                const saveBtn = document.getElementById('save-edit-description-btn');
                if (!modal || !newInput) return;

                const { orderCode, codigoService, requisitionType } = modal.dataset;
                const novaDescricao = newInput.value.trim();

                if (!novaDescricao) {
                    _showMessageModal("Campo Vazio", "Por favor, insira a nova descrição para o item.");
                    return;
                }
                if (!orderCode || !codigoService || !requisitionType) {
                    _showMessageModal("Erro", "Dados do item não encontrados. Tente novamente.");
                    return;
                }

                if (saveBtn) { saveBtn.disabled = true; saveBtn.textContent = 'Salvando...'; }

                try {
                    const response = await fetch(API_URLS.UPDATE_ITEM_DESCRIPTION, {
                        method: 'POST',
                        mode: 'cors',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ orderCode, codigoService, requisitionType, novaDescricao })
                    });
                    const contentType = response.headers.get('content-type') || '';
                    if (!contentType.includes('application/json')) {
                        throw new Error(`O servidor retornou uma resposta inesperada (HTTP ${response.status}). Verifique se o deploy do backend foi feito.`);
                    }
                    const result = await response.json();
                    if (!response.ok) throw new Error(result.message || 'Erro ao salvar.');

                    // Atualiza o item na memória local
                    const lists = {
                        'fabrica': _allOrdersFabrica,
                        'terceiros': _allOrdersTerceiros,
                        'saidas-fabrica': _allSaidasFabrica,
                        'saidas-garantia': _allSaidasGarantia,
                        'saidas-sanai': _allSaidasSanai,
                    };
                    const listKey = Object.keys(lists).find(k => requisitionType.includes(k));
                    if (listKey && lists[listKey]) {
                        lists[listKey].forEach(order => {
                            order.rawItems.forEach(item => {
                                if (item.orderCode === orderCode && item.codigoService === codigoService) {
                                    item.descricao = novaDescricao;
                                }
                            });
                        });
                    }

                    modal.classList.add('hidden');
                    _renderConsolidatedOrdersTable(); // Re-renderiza a tabela com a nova descrição
                    _showMessageModal("Sucesso", `Descrição do item <b>${codigoService}</b> atualizada com sucesso!`);

                } catch (error) {
                    _showMessageModal("Erro ao Salvar", `Não foi possível salvar a descrição: ${error.message}`);
                } finally {
                    if (saveBtn) {
                        saveBtn.disabled = false;
                        saveBtn.innerHTML = `<svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7"/></svg> Salvar`;
                    }
                }
            }

            // NOVO: Abre o modal de ajuste de estoque
            function _openStockAdjustmentModal(productId) {
                const product = _allProducts.find(p => String(p.id) === String(productId));
                if (!product) {
                    _showMessageModal("Erro", "Produto não encontrado para realizar o ajuste.");
                    return;
                }

                if (_stockAdjustmentModal) {
                    _stockAdjustmentModal.dataset.productId = product.id;
                    _stockAdjustmentProductInfo.innerHTML = `<strong>Produto:</strong> ${product.descricao} (Cód: ${product.codigo})`;
                    _stockAdjustmentCurrentStock.innerHTML = `<strong>Estoque Atual:</strong> ${product.estoque || 0}`;
                    _stockAdjustmentNewQuantity.value = '';
                    _stockAdjustmentModal.classList.remove('hidden');
                    _stockAdjustmentNewQuantity.focus();
                }
            }

            // NOVO: Salva o ajuste de estoque
            async function _saveStockAdjustment() {
                const productId = _stockAdjustmentModal.dataset.productId;
                const newQuantityStr = _stockAdjustmentNewQuantity.value;

                const newQuantity = parseFloat(String(newQuantityStr || '0').replace(',', '.'));

                if (isNaN(newQuantity) || newQuantity < 0) {
                    _showMessageModal("Valor Inválido", "Por favor, insira uma nova quantidade de estoque válida (número maior ou igual a zero).");
                    return;
                }

                const product = _allProducts.find(p => String(p.id) === String(productId));
                if (!product) {
                    _showMessageModal("Erro", "Produto não encontrado para salvar o ajuste.");
                    return;
                }

                // Pega o nome do usuário do localStorage para adicionar na observação.
                let userName = 'Usuário Desconhecido';
                try {
                    const userInfoString = localStorage.getItem('userInfo');
                    if (userInfoString) {
                        const userInfo = JSON.parse(userInfoString);
                        userName = userInfo.nome || userName;
                    }
                } catch (e) { console.error("Erro ao ler nome do usuário para observação:", e); }

                const payload = {
                    produto: { id: product.id, codigo: product.codigo },
                    operacaoBling: "B", // "B" para Balanço
                    quantidadeMovimento: 0, // Não aplicável para balanço
                    quantidadeFinal: newQuantity,
                    tipoEntrada: "Balanço", // Tipo para identificar a operação
                    observacoes: `Ajuste de balanço via sistema por "${userName}"`,
                    // Dados para a Planilha (não aplicável para balanço, mas mantemos a estrutura)
                    orderCode: 'BALANCO',
                    codigoService: product.codigo,
                    newStatus: 'N/A',
                    requisitionType: 'balanco',
                    dataEntrega: new Date().toLocaleDateString('pt-BR'),
                    diasCorridos: '0'
                };

                // ATENDENDO AO PEDIDO: Imprime o JSON que será enviado para o backend.
                console.log('--- JSON do ajuste de estoque enviado para o backend ---');
                console.log(JSON.stringify(payload, null, 2));
                console.log('----------------------------------------------------');

                const originalBtnText = _confirmStockAdjustmentBtn.innerHTML;
                _confirmStockAdjustmentBtn.innerHTML = '<svg class="animate-spin h-5 w-5 mr-3" viewBox="0 0 24 24"><circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4" fill="none"></circle><path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path></svg> Salvando...';
                _confirmStockAdjustmentBtn.disabled = true;

                try {
                    const response = await fetch(API_URLS.ORDERS_UPDATE, { method: 'POST', mode: 'cors', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
                    if (!response.ok) { const errorText = await response.text(); throw new Error(`Erro na API (Status: ${response.status}): ${errorText}`); }

                    product.estoque = newQuantity;
                    _stockAdjustmentModal.classList.add('hidden');
                    _showMessageModal("Sucesso!", `Estoque do produto <strong>${product.descricao}</strong> ajustado para <strong>${newQuantity}</strong>.`);

                    // ATUALIZADO: Re-renderiza a lista e os detalhes do produto
                    if (typeof PesquisarProduto !== 'undefined' && PesquisarProduto.renderDetails) {
                        PesquisarProduto.renderDetails(product);
                    }
                } catch (error) {
                    _showMessageModal("Erro no Ajuste", `Falha ao ajustar o estoque: ${error.message}`);
                } finally {
                    _confirmStockAdjustmentBtn.innerHTML = originalBtnText;
                    _confirmStockAdjustmentBtn.disabled = false;
                }
            }

            // --- FUNÇÕES DE LÓGICA PRINCIPAL PRIVADAS ---
            function _showPage(pageId) {
                if (_activePageId === pageId) {
                    // Se já estiver na página de Dashboards e clicar novamente, volta para o seletor
                    if (pageId === 'dashboards' && typeof DashboardApp !== 'undefined') {
                        DashboardApp.resetToSelector();
                    } else if (pageId === 'gerenciar-garantia' && typeof GerenciarGarantiaApp !== 'undefined') {
                        GerenciarGarantiaApp.resetToSelector();
                    }
                    return;
                }
                _activePageId = pageId;

                if (_navPesquisar) _navPesquisar.classList.remove('active');
                if (_navEstoque) _navEstoque.classList.remove('active');
                if (_navGerenciarSaida) _navGerenciarSaida.classList.remove('active');
                if (_navGerenciarProdutos) _navGerenciarProdutos.classList.remove('active'); // NOVO
                if (_navGerenciarPedidos) _navGerenciarPedidos.classList.remove('active');
                if (_navGerenciarGarantia) _navGerenciarGarantia.classList.remove('active');
                if (_navDashboards) _navDashboards.classList.remove('active');
                if (_navAtendimento) _navAtendimento.classList.remove('active');
                if (typeof _navPecasEquipamento !== 'undefined' && _navPecasEquipamento) _navPecasEquipamento.classList.remove('active');

                _pagePesquisar.classList.add('hidden');
                _pageEstoque.classList.add('hidden');
                if (_pageGerenciarProdutos) _pageGerenciarProdutos.classList.add('hidden'); // NOVO
                _pageOverviewSaidas.classList.add('hidden');
                _pageOverviewRequisitions.classList.add('hidden');
                _pageSaidaReport.classList.add('hidden');
                _pageReport.classList.add('hidden');
                _pageGerenciarSaida.classList.add('hidden');
                _pageGerenciarPedidos.classList.add('hidden');
                if (_pageGerenciarGarantia) _pageGerenciarGarantia.classList.add('hidden');
                _pageDashboards.classList.add('hidden');
                _pageAtendimento.classList.add('hidden');



                // Esconde todas as barras de filtro por padrão
                if (_globalFilterBar) _globalFilterBar.classList.add('hidden');
                if (_pedidosFilterBar) _pedidosFilterBar.classList.add('hidden');
                if (_nfeFilterBar) _nfeFilterBar.classList.add('hidden'); // Esconde a nova barra
                if (_reportActionBar) _reportActionBar.classList.add('hidden');
                if (_requisitionActionBar) _requisitionActionBar.classList.add('hidden'); // Add this line to hide by default
                if (_saidaReportActionBar) _saidaReportActionBar.classList.add('hidden');
                if (_saidaActionBar) _saidaActionBar.classList.add('hidden');
                if (_dashboardFilterBar) _dashboardFilterBar.classList.add('hidden');

                if (pageId === 'pesquisar') {
                    _pagePesquisar.classList.remove('hidden');
                    _navPesquisar.classList.add('active');
                    if (_globalFilterBar) {
                        _globalFilterBar.classList.remove('hidden');
                        _globalSearchInput.classList.remove('hidden');
                        _globalFilterButton.classList.remove('hidden');
                        _stockActionsContainer.classList.add('hidden'); // Explicitly hide stock actions
                        _saidaActionsContainer.classList.add('hidden');
                        if (_generateCatalogBtn) _generateCatalogBtn.classList.remove('hidden');
                    }
                } else if (pageId === 'gerenciar-produtos') {
                    if (_pageGerenciarProdutos) _pageGerenciarProdutos.classList.remove('hidden');
                    if (_navGerenciarProdutos) _navGerenciarProdutos.classList.add('active');
                } else if (pageId === 'estoque') {
                    _pageEstoque.classList.remove('hidden');
                    if (_navGerenciarProdutos) _navGerenciarProdutos.classList.add('active');
                    if (_globalFilterBar) {
                        _globalFilterBar.classList.remove('hidden');
                        _globalSearchInput.classList.remove('hidden');
                        _globalFilterButton.classList.remove('hidden');
                        _stockActionsContainer.classList.remove('hidden'); // Explicitly show stock actions
                        _saidaActionsContainer.classList.add('hidden');
                        if (_generateCatalogBtn) _generateCatalogBtn.classList.add('hidden');
                    }
                    if (typeof EstoqueApp !== 'undefined') {
                        EstoqueApp.updateSelectedCountDisplay();
                    }
                } else if (pageId === 'overview-requisitions') {
                    _pageOverviewRequisitions.classList.remove('hidden');
                    if (_requisitionActionBar) _requisitionActionBar.classList.remove('hidden'); // Add this to show the bar
                    _renderRequisitionOverviewPage();
                } else if (pageId === 'report') {
                    _pageReport.classList.remove('hidden');
                    if (_reportActionBar) _reportActionBar.classList.remove('hidden');
                } else if (pageId === 'saida-report') {
                    _pageSaidaReport.classList.remove('hidden');
                    if (_saidaReportActionBar) _saidaReportActionBar.classList.remove('hidden');
                } else if (pageId === 'gerenciar-saida') {
                    // Quando o usuário clica na navegação, ele vê a lista de produtos para selecionar.
                    // A tela de diagnóstico é uma sub-página.
                    _pageGerenciarSaida.classList.remove('hidden');
                    _pageOverviewSaidas.classList.add('hidden');
                    _pageGerenciarSaida.classList.remove('hidden');
                    if (_navGerenciarProdutos) _navGerenciarProdutos.classList.add('active');
                    if (_globalFilterBar) {
                        _globalFilterBar.classList.remove('hidden');
                        _globalSearchInput.classList.remove('hidden');
                        _globalFilterButton.classList.remove('hidden');
                        _stockActionsContainer.classList.add('hidden');
                        _saidaActionsContainer.classList.remove('hidden');
                        if (_generateCatalogBtn) _generateCatalogBtn.classList.add('hidden');
                    }
                } else if (pageId === 'gerenciar-pedidos') {
                    _pageGerenciarPedidos.classList.remove('hidden');
                    if (_pedidosFilterBar) _pedidosFilterBar.classList.remove('hidden');
                    _navGerenciarPedidos.classList.add('active');
                    if (typeof GerenciarPedidosApp !== 'undefined') {
                        GerenciarPedidosApp.init({ openOrderObservationModal: _openOrderObservationModal });
                    }
                } else if (pageId === 'gerenciar-garantia') {
                    if (_pageGerenciarGarantia) _pageGerenciarGarantia.classList.remove('hidden');
                    if (_navGerenciarGarantia) _navGerenciarGarantia.classList.add('active');
                    if (typeof GerenciarGarantiaApp !== 'undefined') {
                        GerenciarGarantiaApp.init();
                    }
                } else if (pageId === 'overview-saidas') {
                    // Esta é a página de diagnóstico, acessada pelo botão "Ver Saídas".
                    _pageOverviewSaidas.classList.remove('hidden');
                    if (_saidaActionBar) _saidaActionBar.classList.remove('hidden');
                    _renderSaidaOverviewPage();
                    // SUBSTITUA PELO NOVO BLOCO
                } else if (pageId === 'dashboards') {
                    _pageDashboards.classList.remove('hidden');
                    _navDashboards.classList.add('active');
                    if (_dashboardFilterBar) _dashboardFilterBar.classList.remove('hidden');
                    if (typeof DashboardApp !== 'undefined') {
                        // Pegamos os pedidos que já foram carregados pelo GerenciarPedidosApp
                        const allPedidosBling = (typeof GerenciarPedidosApp !== 'undefined') ? GerenciarPedidosApp.getAllPedidos() : [];

                        // Só inicializa se necessário
                        DashboardApp.init({
                            allNFeData: _allNFeData,
                            allLojaIntegradaOrders: _allLojaIntegradaOrders,
                            allPedidosBling: allPedidosBling, 
                            allProducts: _allProducts,
                            parsePtBrDate: _parsePtBrDate,
                            showMessageModal: _showMessageModal,
                            positionTooltip: positionTooltip,
                            openOrderObservationModal: _openOrderObservationModal,
                            formatCnpjCpf: formatCnpjCpf
                        });
                        
                        DashboardApp.start(); // Agora o start não precisa receber os dados de novo se já foram passados no init
                    }

                } else if (pageId === 'atendimento') {
                    _pageAtendimento.classList.remove('hidden');
                    _navAtendimento.classList.add('active');
                    if (typeof Atendimento !== 'undefined') {
                        Atendimento.start(); // Agora sim, chamamos o start AQUI.
                    }
                }

                // Se a nova página não for 'atendimento', para o timer do módulo de atendimento
                if (pageId !== 'atendimento' && typeof Atendimento !== 'undefined') {
                    Atendimento.stop();
                }
                // Se a nova página não for 'dashboards', para o módulo de dashboard
                if (pageId !== 'dashboards' && typeof DashboardApp !== 'undefined') {
                    DashboardApp.stop();
                }

                _applyGlobalFilters();
            }

            function _processRawOrdersData(rawData, type) {
                // ATUALIZADO: Validação para o novo formato (array de objetos)
                if (!Array.isArray(rawData) || (rawData.length > 0 && typeof rawData[0] !== 'object')) {
                    console.warn(`Estrutura de dados de pedidos inválida (${type}). Esperado um array de objetos. Recebido:`, rawData);
                    return [];
                }
                if (rawData.length === 0) {
                    return [];
                }

                // O rawData já é um array de objetos, não precisa mais de mapeamento de cabeçalho.
                const itemRows = rawData;

                const ordersMap = new Map();
                itemRows.forEach(row => {
                    // Acessa as propriedades diretamente do objeto 'row'
                    const orderCode = row.requisicao;
                    if (!orderCode) return;

                    if (!ordersMap.has(orderCode)) {
                        ordersMap.set(orderCode, {
                            orderCode: orderCode,
                            dataPedido: row.data_pedido,
                            totalItems: 0,
                            totalAtendido: 0,
                            totalPendente: 0,
                            rawItems: [],
                            // itemHeaders não é mais necessário
                        });
                    }
                    const order = ordersMap.get(orderCode);
                    const itemStatus = (String(row.situacao) || '').toUpperCase().trim();

                    // Adiciona o item ao array de itens brutos do pedido
                    order.rawItems.push({
                        orderCode: orderCode,
                        codigoService: row.codigo_service || '',
                        codigoMksEquipamentos: row.codigo_mks_equipamentos || '',
                        descricao: row.descricao || '',
                        localizacao: row.localizacao || 0,
                        quantidadePedido: row.quantidade_pedido || 0,
                        situacao: itemStatus,
                        dataPedido: row.data_pedido,
                        dataConclusao: row.data_entrega || null, // ATUALIZADO: Captura a data de entrega
                        diasCorridosRaw: row.dias_corridos || 0,
                        observacao: row.observacao || [], // Já vem como array
                        prazoEntregaRaw: row.prazo_entrega || '',
                        requisitionType: type
                    });

                    // Atualiza os contadores do pedido
                    order.totalItems++;
                    if (itemStatus === 'OK') {


                        order.totalAtendido++;
                    } else {
                        order.totalPendente++;
                    }
                });

                // Define o status geral de cada pedido
                return Array.from(ordersMap.values()).map(order => {
                    if (order.totalItems === 0) order.situacao = 'Sem Itens';
                    else if (order.totalPendente === 0) order.situacao = 'Atendido';
                    else if (order.totalAtendido > 0) order.situacao = 'Parcialmente Atendido';
                    else order.situacao = 'Pendente';
                    return order;
                });
            }

            // NOVO: Processa os dados brutos de SAÍDAS da fábrica
            function _processRawSaidasData(rawData, type) {
                if (!Array.isArray(rawData) || (rawData.length > 0 && typeof rawData[0] !== 'object')) {
                    console.warn(`Estrutura de dados de saídas inválida (${type}). Esperado um array de objetos. Recebido:`, rawData);
                    return [];
                }
                if (rawData.length === 0) return [];

                const saidasMap = new Map();
                rawData.forEach(row => {
                    const saidaCode = row.requisicao;
                    if (!saidaCode) return;

                    if (!saidasMap.has(saidaCode)) {
                        saidasMap.set(saidaCode, {
                            orderCode: saidaCode,
                            dataPedido: row.data_pedido,
                            totalItems: 0,
                            totalAtendido: 0,
                            totalPendente: 0,
                            rawItems: [],
                        });
                    }
                    const saida = saidasMap.get(saidaCode);
                    const itemStatus = (String(row.situacao) || '').toUpperCase().trim();

                    saida.rawItems.push({
                        orderCode: saidaCode,
                        codigoService: row.codigo_service || '', // CORRIGIDO: Garante que o campo correto seja mapeado.
                        descricao: row.descricao || '',
                        localizacao: row.localizacao || 0,
                        quantidadePedido: row.quantidade || 0, // Mapeia 'quantidade' para 'quantidadePedido'
                        situacao: itemStatus,
                        dataPedido: row.data_pedido,
                        dataConclusao: row.data_envio || null, // Mapeia 'data_envio' para 'dataConclusao'
                        observacao: row.observacao || [],
                        responsavel: row.responsavel || '',
                        requisitionType: type // 'saidas-fabrica'
                    });

                    saida.totalItems++;
                    if (itemStatus === 'OK') saida.totalAtendido++; else saida.totalPendente++;
                });
                return Array.from(saidasMap.values());
            }

            function _logLoading(msg, type = 'info', id = null) {
                const container = document.getElementById('loading-details');
                if (container) {
                    let span = id ? document.getElementById(`log-${id}`) : null;
                    if (!span) {
                        span = document.createElement('div');
                        if (id) span.id = `log-${id}`;
                        span.className = "flex items-center gap-2 mb-1 w-full text-sm";
                        container.appendChild(span);
                    }
                    
                    let icon = `<span class="text-blue-400">⏳</span>`;
                    let textClass = "text-gray-300 animate-pulse";

                    if (type === 'success') {
                        icon = `<span class="text-green-400">✔</span>`;
                        textClass = "text-green-400 font-bold";
                    } else if (type === 'error') {
                        icon = `<span class="text-red-400">✖</span>`;
                        textClass = "text-red-400 font-bold";
                    }

                    span.innerHTML = `${icon} <span class="${textClass} truncate">${msg}</span>`;
                }
            }

            async function _fetchData() {
                console.log('[App] _fetchData: Iniciando busca de dados...');
                
                // Melhoria Visual: Adiciona animação de giro ao botão e o desabilita
                if (_refreshButton) {
                    _refreshButton.disabled = true;
                    _refreshButton.classList.add('animate-spin', 'opacity-50');
                }
                
                const container = document.getElementById('loading-details');
                if (container) container.innerHTML = ''; // Limpa logs anteriores

                const detailsBox = _loadingOverlay.querySelector('.bg-gray-900');
                if (detailsBox) detailsBox.style.display = '';
                _loadingOverlay.querySelector('p').textContent = 'Atualizando dados...';
                _loadingOverlay.classList.remove('hidden');
                _logLoading('Iniciando sincronização...');

                try {
                    const fetchWithRetry = async (url, options = {}, retries = 2, delay = 2000) => {
                        for (let i = 0; i <= retries; i++) {
                            try {
                                const res = await fetch(url, options);
                                if (res.ok) return res;
                                if (i === retries) return res;
                                console.warn(`[API] Erro ${res.status} ao buscar ${url}. Retentando...`);
                            } catch (e) {
                                if (i === retries) throw e;
                                console.warn(`[API] Falha de rede ao buscar ${url}. Retentando...`);
                            }
                            await new Promise(r => setTimeout(r, delay));
                        }
                    };

                    const trackFetch = async (promise, name, idName) => {
                        _logLoading(`Buscando ${name}...`, 'info', idName);
                        try {
                            const res = await promise;
                            if (res && res.ok === false) {
                                _logLoading(`Erro no servidor para ${name}.`, 'error', idName);
                                return res;
                            }
                            _logLoading(`${name} carregado.`, 'success', idName);
                            return res;
                        } catch (e) {
                            _logLoading(`Falha na rede em ${name}.`, 'error', idName);
                            throw e;
                        }
                    };

                    // Executa todas as buscas em paralelo, mas trata cada uma individualmente para evitar que uma falha trave tudo
                    const results = await Promise.allSettled([
                        trackFetch(fetchWithRetry(`${API_URLS.PRODUCTS}?t=${new Date().getTime()}`, { mode: 'cors' }), 'Produtos (Cache)', 'produtos'),
                        trackFetch(fetch(`${API_URLS.ORDERS_TERCEIROS}?t=${new Date().getTime()}`, { mode: 'cors' }), 'Pedidos Terceiros', 'terceiros'),
                        trackFetch(fetch(API_URLS.ORDERS_FABRICA, { mode: 'cors' }), 'Pedidos Fábrica', 'fabrica'),
                        trackFetch((async () => {
                            console.time('[Desempenho] Busca de NFE no Cloud Run');
                            const res = await fetch(`${API_URLS.NFE}?t=${new Date().getTime()}`, { mode: 'cors' });
                            console.timeEnd('[Desempenho] Busca de NFE no Cloud Run');
                            return res;
                        })(), 'Pedidos NFE/Bling', 'nfe'),
                        trackFetch(fetch(`${API_URLS.SAIDAS_GARANTIA}?t=${new Date().getTime()}`, { mode: 'cors' }), 'Saídas (Fábrica e Garantia)', 'saidas'),
                        trackFetch(LojaIntegradaApp.fetchOrders(), 'Loja Integrada', 'loja'),
                        trackFetch((typeof GerenciarPedidosApp !== 'undefined') ? GerenciarPedidosApp.fetchPedidos(true) : Promise.resolve(), 'Gerenciar Pedidos', 'gerenciar')
                    ]);

                    const [productsRes, ordersTerceirosRes, ordersFabricaRes, nfeRes, saidasRes, lojaIntegradaData, gerenciarPedidosRes] = results;

                    console.log('[DEBUG] Respostas das APIs recebidas.');

                    // --- 1. Processa Produtos (Essencial) ---
                    if (productsRes.status === 'fulfilled' && productsRes.value.ok) {
                        const productsData = await productsRes.value.json();
                        const dataArray = productsData.data || productsData; // Aceita data: [] ou o array direto
                        if (Array.isArray(dataArray)) {
                            _allProducts.length = 0;
                            Array.prototype.push.apply(_allProducts, dataArray);
                            window._allProducts = _allProducts; // EXPOR PARA OUTROS MÓDULOS
                            console.log(`[DEBUG] ${_allProducts.length} produtos carregados.`);
                        }
                    } else {
                        console.error("Falha crítica: Não foi possível carregar os produtos.");
                    }

                    // --- 2. Processa Pedidos Terceiros ---
                    if (ordersTerceirosRes.status === 'fulfilled' && ordersTerceirosRes.value.ok) {
                        const ordersTerceirosData = await ordersTerceirosRes.value.json();
                        const dataArray = ordersTerceirosData.data || ordersTerceirosData;
                        if (Array.isArray(dataArray)) {
                            const freshTerceirosOrders = _processRawOrdersData(dataArray, 'terceiros');
                            _allOrdersTerceiros.length = 0;
                            Array.prototype.push.apply(_allOrdersTerceiros, freshTerceirosOrders);
                        }
                    } else {
                        console.warn("Aviso: Falha ao carregar Pedidos Terceiros.");
                    }

                    // --- 3. Processa Pedidos Fábrica ---
                    if (ordersFabricaRes.status === 'fulfilled' && ordersFabricaRes.value.ok) {
                        const ordersFabricaData = await ordersFabricaRes.value.json();
                        const dataArray = ordersFabricaData.data || ordersFabricaData;
                        if (Array.isArray(dataArray)) {
                            const freshFabricaOrders = _processRawOrdersData(dataArray, 'fabrica');
                            _allOrdersFabrica.length = 0;
                            Array.prototype.push.apply(_allOrdersFabrica, freshFabricaOrders);
                        }
                    } else {
                        console.warn("Aviso: API de Pedidos Fábrica está offline ou com erro.");
                    }

                    // --- 4. Processa NF-e ---
                    if (nfeRes.status === 'fulfilled' && nfeRes.value.ok) {
                        const nfeData = await nfeRes.value.json();
                        const dataArray = nfeData.data || nfeData;
                        if (Array.isArray(dataArray)) {
                            _allNFeData.length = 0;
                            Array.prototype.push.apply(_allNFeData, dataArray);
                            window._allNFeData = _allNFeData; // Expose globally for Gerenciar Garantia
                        }
                    } else {
                        console.warn("Aviso: Falha ao carregar dados de NF-e.");
                    }

                    // --- 5. Processa Saídas (Fábrica e Garantia juntas) ---
                    if (saidasRes.status === 'fulfilled' && saidasRes.value.ok) {
                        const saidasData = await saidasRes.value.json();
                        const dataArray = saidasData.data || saidasData;
                        if (Array.isArray(dataArray)) {
                            // Filtra pelo tipo (coluna "Tipo" da planilha)
                            const dataFabrica = dataArray.filter(item => {
                                const t = String(item.Tipo || item.tipo || '').toLowerCase().trim();
                                return t === 'fábrica' || t === 'fabrica';
                            });
                            
                            const dataGarantia = dataArray.filter(item => {
                                return String(item.Tipo || item.tipo || '').toLowerCase().trim() === 'garantia';
                            });

                            const dataSanai = dataArray.filter(item => {
                                return String(item.Tipo || item.tipo || '').toLowerCase().trim() === 'sanai';
                            });

                            // Processa Fábrica
                            const freshSaidasFabrica = _processRawSaidasData(dataFabrica, 'saidas-fabrica');
                            _allSaidasFabrica.length = 0;
                            Array.prototype.push.apply(_allSaidasFabrica, freshSaidasFabrica);
                            console.log('[DEBUG] _allSaidasFabrica atualizado:', _allSaidasFabrica);

                            // Processa Garantia
                            const freshSaidasGarantia = _processRawSaidasData(dataGarantia, 'saidas-garantia');
                            _allSaidasGarantia.length = 0;
                            Array.prototype.push.apply(_allSaidasGarantia, freshSaidasGarantia);

                            // Processa Sanai
                            const freshSaidasSanai = _processRawSaidasData(dataSanai, 'saidas-sanai');
                            _allSaidasSanai.length = 0;
                            Array.prototype.push.apply(_allSaidasSanai, freshSaidasSanai);
                        }
                    } else {
                        console.warn("Aviso: Falha ao carregar Saídas (Fábrica e Garantia).");
                    }

                    // Loja Integrada: Processa e atribui os dados (corrigido para usar .value)
                    if (lojaIntegradaData.status === 'fulfilled') {
                        _allLojaIntegradaOrders.length = 0;
                        const liOrders = lojaIntegradaData.value || [];
                        Array.prototype.push.apply(_allLojaIntegradaOrders, liOrders);
                        console.log(`[DEBUG] ${_allLojaIntegradaOrders.length} pedidos da Loja Integrada carregados.`);
                    } else {
                        console.warn("Aviso: Falha ao carregar pedidos da Loja Integrada.");
                    }

                    console.log('[DEBUG] Todos os dados processados (resiliente e corrigido).');


                    console.log('[DEBUG] Todos os dados foram buscados e processados. Renderizando a UI...');
                    _renderCategoryFilters();
                    _applyGlobalFilters();
                    if (typeof EstoqueApp !== 'undefined') { EstoqueApp.updateSelectedCountDisplay(); }
                    if (!_pageOverviewRequisitions.classList.contains('hidden')) _renderRequisitionOverviewPage();
                    if (!_pageGerenciarSaida.classList.contains('hidden')) _renderNFeOverviewPage();
                    if (!_pageDashboards.classList.contains('hidden')) {
                        if (typeof DashboardApp !== 'undefined') {
                            DashboardApp.init({
                                allNFeData: _allNFeData,
                                allLojaIntegradaOrders: _allLojaIntegradaOrders,
                                allPedidosBling: (typeof GerenciarPedidosApp !== 'undefined') ? GerenciarPedidosApp.getAllPedidos() : [], 
                                allProducts: _allProducts,
                                parsePtBrDate: _parsePtBrDate,
                                showMessageModal: _showMessageModal,
                                positionTooltip: typeof positionTooltip !== 'undefined' ? positionTooltip : undefined,
                                openOrderObservationModal: _openOrderObservationModal,
                                formatCnpjCpf: typeof formatCnpjCpf !== 'undefined' ? formatCnpjCpf : undefined
                            });
                            DashboardApp.start(_allNFeData, _allLojaIntegradaOrders, (typeof GerenciarPedidosApp !== 'undefined') ? GerenciarPedidosApp.getAllPedidos() : [], _allProducts);
                        }
                    }

                } catch (error) {
                    let userFacingErrorMessage = `Falha ao carregar dados: ${error.message}.`;
                    if (error instanceof TypeError && error.message === 'Failed to fetch') {
                        userFacingErrorMessage = `Falha ao conectar com o servidor. Verifique as URLs das APIs, problemas de rede ou CORS.`;
                    }
                    const errorHtml = `<div class="text-red-500 p-4"><b>${userFacingErrorMessage}</b></div>`;
                    _product_list_container.innerHTML = errorHtml;
                    _pageEstoque.innerHTML = errorHtml;
                    _pageReport.innerHTML = errorHtml;
                    _pageOverviewRequisitions.innerHTML = errorHtml;
                    if (_noNFeMessageOverview) _noNFeMessageOverview.classList.remove('hidden');
                } finally {
                    // Restaura o botão de atualizar
                    if (_refreshButton) {
                        _refreshButton.disabled = false;
                        _refreshButton.classList.remove('animate-spin', 'opacity-50');
                    }
                    if (_loadingOverlay) _loadingOverlay.classList.add('hidden');
                }
            }




            function _applyGlobalFilters() {
                if (!_globalSearchInput || !_globalCategoryCheckboxesContainer) return; // Guard clause
                const searchTerm = _normalizeString(_globalSearchInput.value);
                const selectedCategories = [..._globalCategoryCheckboxesContainer.querySelectorAll('.category-checkbox:checked')].map(cb => cb.value);

                if (_globalFilterButtonLabel) _globalFilterButtonLabel.textContent = `Filtro (${selectedCategories.length})`;

                let filteredProducts = _allProducts.filter(product => {
                    const normalizedCodigo = _normalizeString(product.codigo);
                    const normalizedDescricao = _normalizeString(product.descricao);
                    const searchMatch = (normalizedCodigo.includes(searchTerm) || normalizedDescricao.includes(searchTerm));

                    let categoryMatch = selectedCategories.length === 0 ? true : selectedCategories.some(categoryKey => {
                        switch (categoryKey) {
                            case 'consumo': return product.grupo_de_tags_tags?.includes('Estoque - Consumo');
                            case 'fabrica': return product.grupo_de_tags_tags?.includes('Estoque - Fábrica');
                            case 'terceiros': return product.grupo_de_tags_tags?.includes('Estoque - Terceiros');
                            case 'demanda': return product.grupo_de_tags_tags?.includes('Sob Demanda - Fábrica');
                            case 'servicos': return product.codigo?.startsWith('7') || product.grupo_de_tags_tags?.includes('Serviço');
                            case 'em_branco': return !product.grupo_de_tags_tags || product.grupo_de_tags_tags.length === 0 || (product.grupo_de_tags_tags.length === 1 && product.grupo_de_tags_tags[0] === '');
                            default: return false;
                        }
                    });
                    return searchMatch && categoryMatch;
                });

                // ATUALIZADO: Adiciona a ordenação alfabética
                filteredProducts.sort((a, b) => {
                    const descA = a.descricao || '';
                    const descB = b.descricao || '';
                    return descA.localeCompare(descB, 'pt-BR', { sensitivity: 'base' });
                });


                if (!_pagePesquisar.classList.contains('hidden')) {
                    if (typeof PesquisarProduto !== 'undefined') {
                        PesquisarProduto.render(filteredProducts, true);
                    }
                }
                if (!_pageEstoque.classList.contains('hidden')) {
                    const stockPageProducts = filteredProducts.filter(p => !p.codigo?.startsWith('7'));
                    if (typeof EstoqueApp !== 'undefined') {
                        EstoqueApp.render(stockPageProducts);
                    }

                }
                // Bloco para ADICIONAR
                if (!_pageGerenciarSaida.classList.contains('hidden')) {
                    const saidaPageProducts = filteredProducts.filter(p => !p.codigo?.startsWith('7'));
                    if (typeof SaidaItens !== 'undefined') {
                        SaidaItens.render(saidaPageProducts);
                    }
                }

            }

            function _renderCategoryFilters() {
                const container = _globalCategoryCheckboxesContainer;
                if (!container) return;
                
                // Salva os estados atuais dos checkboxes antes de recriar os elementos
                const checkedValues = new Set(
                    [...container.querySelectorAll('.category-checkbox:checked')].map(cb => cb.value)
                );

                const categories = {
                    consumo: { label: 'Estoque - Consumo', check: p => p.grupo_de_tags_tags?.includes('Estoque - Consumo') },
                    fabrica: { label: 'Estoque - Fábrica', check: p => p.grupo_de_tags_tags?.includes('Estoque - Fábrica') },
                    terceiros: { label: 'Estoque - Terceiros', check: p => p.grupo_de_tags_tags?.includes('Estoque - Terceiros') },
                    demanda: { label: 'Sob Demanda - Fábrica', check: p => p.grupo_de_tags_tags?.includes('Sob Demanda - Fábrica') },
                    servicos: { label: 'Serviço', check: p => p.codigo?.startsWith('7') || p.grupo_de_tags_tags?.includes('Serviço') },
                    em_branco: { label: 'Grupo de Tags em Branco', check: p => !p.grupo_de_tags_tags || p.grupo_de_tags_tags.length === 0 || (p.grupo_de_tags_tags.length === 1 && p.grupo_de_tags_tags[0] === '') }
                };
                const counts = Object.keys(categories).reduce((acc, key) => { acc[key] = _allProducts.filter(categories[key].check).length; return acc; }, {});
                container.innerHTML = Object.keys(categories).map(key => {
                    if (counts[key] === 0) return '';
                    const isChecked = checkedValues.has(key) ? 'checked' : '';
                    return `<label class="flex items-center space-x-3 p-2 rounded-md hover:bg-gray-100 cursor-pointer"><input type="checkbox" class="category-checkbox h-4 w-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500" value="${key}" ${isChecked}><span class="flex-grow text-gray-700">${categories[key].label}</span><span class="text-gray-500 text-xs font-mono">(${counts[key]})</span></label>`;
                }).join('');
            }


            function _renderReportSortIcon(column) {
                if (_reportState.sortColumn !== column) return '';
                return _reportState.sortDirection === 'asc' ? '▲' : '▼';
            }












            function _createRequisitionCard(id, title, count, color) {
                const isActive = id === _ordersTableState.selectedType ? 'active' : '';
                return `<div data-id="${id}" class="status-card ${color} text-white p-3 rounded-lg shadow-lg cursor-pointer transform transition-transform duration-300 hover:scale-105 ${isActive}">
                        <h3 class="text-sm font-semibold">${title}</h3>
                        <p class="text-2xl font-bold mt-2">${count}</p>
                    </div>`;
            }

            // ATUALIZADO: Função para renderizar a página de Diagnóstico de Requisição
            // ATUALIZADO: Função para renderizar a página de Diagnóstico de Requisição
            function _renderRequisitionOverviewPage() {
                _ordersTableState.statusFilters.clear();
                if (_ordersFilterButtonLabel) _ordersFilterButtonLabel.textContent = `Filtro (0)`;
                if (_ordersStatusCheckboxesContainer) _ordersStatusCheckboxesContainer.querySelectorAll('.order-status-checkbox').forEach(cb => cb.checked = false);

                // ATUALIZADO: Calcula a contagem de ITENS PENDENTES, ignorando os já entregues.
                const terceirosItemsCount = _allOrdersTerceiros.reduce((acc, order) => acc + order.totalPendente, 0);
                const fabricaItemsCount = _allOrdersFabrica.reduce((acc, order) => acc + order.totalPendente, 0);

                let cardsHtml = `
                ${_createRequisitionCard('terceiros', 'Itens Pendentes (Terceiros)', terceirosItemsCount, 'bg-purple-500')}
                ${_createRequisitionCard('fabrica', 'Itens Pendentes (Fábrica)', fabricaItemsCount, 'bg-indigo-500')}
            `;

                if (_requisitionOverviewCardsContainer) _requisitionOverviewCardsContainer.innerHTML = cardsHtml;

                if (_requisitionOverviewCardsContainer) {
                    _requisitionOverviewCardsContainer.querySelectorAll('.status-card').forEach(card => {
                        card.addEventListener('click', () => {
                            _ordersTableState.selectedType = card.dataset.id;
                            _ordersTableState.searchTerm = '';

                            if (_terceirosOrdersModal) _terceirosOrdersModal.classList.remove('hidden');
                            _renderConsolidatedOrdersTable();
                        });
                    });
                }
            }

            // NOVO: Renderiza a página de diagnóstico de saídas
            function _renderSaidaOverviewPage() {
                // ATUALIZADO: Usa os dados reais para a contagem
                const fabricaItemsCount = _allSaidasFabrica.reduce((acc, saida) => acc + (saida.totalPendente || 0), 0);
                const garantiaItemsCount = _allSaidasGarantia.reduce((acc, saida) => acc + (saida.totalPendente || 0), 0);
                const sanaiItemsCount = _allSaidasSanai.reduce((acc, saida) => acc + (saida.totalPendente || 0), 0);

                // Reutiliza a função de criar card para manter o estilo
                let cardsHtml = `
                ${_createRequisitionCard('saidas-fabrica', 'Itens para Fábrica', fabricaItemsCount, 'bg-green-500')}
                ${_createRequisitionCard('saidas-garantia', 'Itens para Garantia', garantiaItemsCount, 'bg-blue-500')}
                ${_createRequisitionCard('saidas-sanai', 'Itens para Sanai', sanaiItemsCount, 'bg-purple-600')}
            `;
                if (_saidaOverviewCards) _saidaOverviewCards.innerHTML = cardsHtml;

                if (_saidaOverviewCards) {
                    _saidaOverviewCards.querySelectorAll('.status-card').forEach(card => {
                        card.addEventListener('click', () => {
                            _ordersTableState.selectedType = card.dataset.id;
                            _ordersTableState.searchTerm = '';
                            if (_terceirosOrdersModal) _terceirosOrdersModal.classList.remove('hidden');
                            _renderConsolidatedOrdersTable();
                        });
                    });
                }
            }

            function _renderOrderSortIcon(column) {
                if (_ordersTableState.sortColumn !== column) return '';
                return _ordersTableState.sortDirection === 'asc' ? '▲' : '▼';
            }

            function _renderConsolidatedOrdersTable() {
                let ordersToProcess = [];
                let tableTitleSuffix = '';

                // ATUALIZADO: Unifica as opções de impressão para Fábrica e Terceiros
                if (_ordersTableActionPrintGeneric) _ordersTableActionPrintGeneric.classList.add('hidden');
                if (_ordersTableActionPrintList) _ordersTableActionPrintList.classList.remove('hidden');
                if (_ordersTableActionPrintSolicitation) _ordersTableActionPrintSolicitation.classList.remove('hidden');
                if (_ordersTableActionPrintGarantia) _ordersTableActionPrintGarantia.classList.remove('hidden');

                if (_ordersTableState.selectedType === 'terceiros') {
                    ordersToProcess = _allOrdersTerceiros;
                    tableTitleSuffix = ' - Terceiros';
                } else if (_ordersTableState.selectedType === 'fabrica') {
                    ordersToProcess = _allOrdersFabrica;
                    tableTitleSuffix = ' - Fábrica';
                } else if (_ordersTableState.selectedType === 'saidas-fabrica') {
                    ordersToProcess = _allSaidasFabrica;
                    tableTitleSuffix = ' - Saídas Fábrica';
                } else if (_ordersTableState.selectedType === 'saidas-garantia') {
                    ordersToProcess = _allSaidasGarantia;
                    tableTitleSuffix = ' - Saídas Garantia';
                } else if (_ordersTableState.selectedType === 'saidas-sanai') {
                    ordersToProcess = _allSaidasSanai;
                    tableTitleSuffix = ' - Saídas Sanai';
                } else {
                    ordersToProcess = [..._allOrdersTerceiros, ..._allOrdersFabrica];
                    tableTitleSuffix = ' - Todos';
                }

                if (_ordersTableTitle) _ordersTableTitle.textContent = `Lista de Pedidos${tableTitleSuffix}`;
                const sanaiListaPedidosBtn = document.getElementById('sanai-lista-pedidos-btn');
                if (sanaiListaPedidosBtn) {
                    sanaiListaPedidosBtn.classList.toggle('hidden', _ordersTableState.selectedType !== 'saidas-sanai');
                }
                // _currentFilteredOrderItems will be populated by _renderOrdersByItemView
                _renderOrdersByItemView(ordersToProcess);
            }

            function _renderOrdersByItemView(orders) {
                let allIndividualItems = orders.flatMap(order => order.rawItems);

                if (allIndividualItems.length === 0) {
                    if (_noOrdersMessageModal) _noOrdersMessageModal.classList.remove('hidden');
                    if (_ordersTableContent) _ordersTableContent.innerHTML = '';
                    return;
                }

                const searchTerm = _normalizeString(_ordersTableState.searchTerm);
                let filteredItems = allIndividualItems.filter(item => {
                    return _normalizeString(item.codigoService).includes(searchTerm) ||
                        _normalizeString(item.descricao).includes(searchTerm) ||
                        _normalizeString(item.orderCode).includes(searchTerm);
                });

                const selectedStatusFilters = [..._ordersTableState.statusFilters];
                const hasConsumoFilter = selectedStatusFilters.includes('consumo');
                const timeStatusFilters = selectedStatusFilters.filter(f => f !== 'consumo');

                if (hasConsumoFilter) {
                    const productTagsMap = new Map();
                    _allProducts.forEach(p => {
                        const code = String(p.codigo || '').trim();
                        if (code) productTagsMap.set(code, p.grupo_de_tags_tags || []);
                    });

                    filteredItems = filteredItems.filter(item => {
                        const tags = productTagsMap.get(String(item.codigoService || '').trim());
                        return Array.isArray(tags) && tags.some(t => String(t).toLowerCase().includes('consumo'));
                    });
                }

                // ATUALIZADO: Lógica de filtro de status
                if (timeStatusFilters.length > 0) {
                    // Se houver filtros de status ativos, aplica-os
                    filteredItems = filteredItems.filter(item => {
                        const itemStatus = (item.situacao || '').toLowerCase();
                        const isOk = itemStatus === 'ok' || itemStatus === 'finalizado';

                        let daysOverdue = 0;
                        if (!isOk && item.dataPedido) {
                            const orderDate = _parsePtBrDate(item.dataPedido);
                            if (orderDate) {
                                orderDate.setHours(0, 0, 0, 0);
                                const today = new Date();
                                today.setHours(0, 0, 0, 0);
                                const prazoEntregaDias = parseInt(item.prazoEntregaRaw) || 15;
                                const deliveryDueDate = addBusinessDays(orderDate, prazoEntregaDias);
                                if (today > deliveryDueDate) {
                                    daysOverdue = getBusinessDaysDifference(deliveryDueDate, today);
                                }
                            }
                        }

                        return timeStatusFilters.some(filter => {
                            switch (filter) {
                                case 'entregues': return isOk;
                                case 'dentro_prazo': return !isOk && daysOverdue === 0;
                                case 'fora_prazo': return !isOk && daysOverdue > 0;
                                default: return false;
                            }
                        });
                    });
                } else {
                    // Por padrão, se nenhum filtro estiver selecionado, esconde os itens já entregues ('ok')
                    filteredItems = filteredItems.filter(item => (item.situacao || '').toLowerCase() !== 'ok');
                }

                if (_ordersFilterButtonLabel) _ordersFilterButtonLabel.textContent = `Filtro (${selectedStatusFilters.length})`;

                filteredItems.sort((a, b) => {
                    const sortKey = _ordersTableState.sortColumn;
                    let valA, valB;

                    if (sortKey === 'dataPedido') {
                        const parseDate = (dateString) => {
                            if (!dateString || dateString === 'N/A') return new Date(0);
                            const [day, month, year] = dateString.split('/');
                            return new Date(year, month - 1, day);
                        };
                        valA = parseDate(a.dataPedido);
                        valB = parseDate(b.dataPedido);
                        return _ordersTableState.sortDirection === 'asc' ? (valA.getTime() - valB.getTime()) : (valB.getTime() - valA.getTime());
                    } else if (['quantidadePedido'].includes(sortKey)) {
                        valA = parseInt(a[sortKey]) || 0;
                        valB = parseInt(b[sortKey]) || 0;
                        return _ordersTableState.sortDirection === 'asc' ? (valA - valB) : (valB - valA);
                    } else {
                        valA = a[sortKey] || '';
                        valB = b[sortKey] || '';
                    }

                    const comparison = String(valA).localeCompare(String(valB), 'pt-BR', { numeric: true });
                    return _ordersTableState.sortDirection === 'asc' ? comparison : -comparison;
                });

                if (_ordersTableState.selectedType === 'fabrica') {
                    _currentModalFabricaOrdersForPrint = filteredItems;
                } else {
                    _currentModalFabricaOrdersForPrint = [];
                }

                if (filteredItems.length === 0) {
                    _currentFilteredOrderItems = []; // Limpa a lista de impressão se não houver itens
                    if (_noOrdersMessageModal) _noOrdersMessageModal.classList.remove('hidden');
                    if (_ordersTableContent) _ordersTableContent.innerHTML = '';
                } else {
                    if (_noOrdersMessageModal) _noOrdersMessageModal.classList.add('hidden');
                    _currentFilteredOrderItems = filteredItems; // Popula a variável global com os itens filtrados e ordenados

                    const showResponsavelColumn = ['saidas-fabrica', 'saidas-garantia', 'saidas-sanai'].includes(_ordersTableState.selectedType);

                    const itemDisplayHeaders = [
                        { label: '', sortable: false, key: 'checkbox' },
                        { label: 'REQ.', sortable: true, key: 'orderCode' },
                        { label: 'DESCRIÇÃO / CÓDIGO SERVICE', sortable: true, key: 'descricao' },
                        { label: 'LOCALIZAÇÃO', sortable: false, key: 'localizacao' },
                        { label: 'QTD. PEDIDO', sortable: true, key: 'quantidadePedido' },
                        { label: 'DATA PEDIDO', sortable: true, key: 'dataPedido' }, // Mantido
                        { label: 'PREVISÃO', sortable: false, key: 'dataPrevista' }, // Coluna separada
                        { label: 'RECEBIMENTO', sortable: true, key: 'dataConclusao' }, // Coluna separada
                        { label: 'DIAS ATRASADOS', sortable: false, key: 'diasAtrasados' }, // NOVO
                        { label: 'STATUS', sortable: false, key: 'status' } // RE-ADICIONADO
                    ];

                    if (showResponsavelColumn) {
                        itemDisplayHeaders.splice(3, 0, { label: 'RESPONSÁVEL', sortable: true, key: 'responsavel' });
                    }

                    let itemsHtml = `
                    <table class="min-w-full divide-y divide-gray-200">
                        <thead class="bg-gray-50 read-only-disable">
                            <tr>
                                ${itemDisplayHeaders.map(header => `
                                    <th scope="col" class="${header.key === 'checkbox' ? 'px-3' : 'px-6'} py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider ${header.sortable ? 'sortable-header' : ''}" data-sort="${header.key}">
                                        <div class="flex items-center">${header.label} ${header.sortable ? _renderOrderSortIcon(header.key) : ''}</div>
                                    </th>
                                `).join('')}
                            </tr>
                        </thead>
                        <tbody id="orders-table-body-items" class="bg-white divide-y divide-gray-200">`;

                    filteredItems.forEach(item => {
                        const itemStatus = (item.situacao || '').toLowerCase();
                        const isOk = itemStatus === 'ok' || itemStatus === 'finalizado';
                        const orderDate = _parsePtBrDate(item.dataPedido);
                        const prazoEntregaDias = parseInt(item.prazoEntregaRaw) || 15; // Prazo padrão de 15 dias

                        let deliveryDueDate = null;
                        let formattedDueDate = 'N/A';
                        let diasAtrasadosUteis = 0;
                        let diasAtrasadosDisplay = '';
                        let statusHtml = '';
                        let rowClass = 'row-pending';

                        // ATUALIZADO: Lógica condicional para datas
                        if (['saidas-fabrica', 'saidas-garantia', 'saidas-sanai'].includes(item.requisitionType)) {
                            formattedDueDate = 'N/A';
                            diasAtrasadosDisplay = '-';
                        } else {
                            if (orderDate) {
                                deliveryDueDate = addBusinessDays(orderDate, prazoEntregaDias);
                                formattedDueDate = deliveryDueDate.toLocaleDateString('pt-BR');
                                if (!isOk) {
                                    const today = new Date();
                                    today.setHours(0, 0, 0, 0);
                                    if (today > deliveryDueDate) {
                                        diasAtrasadosUteis = getBusinessDaysDifference(deliveryDueDate, today);
                                    }
                                }
                            }
                            diasAtrasadosDisplay = diasAtrasadosUteis > 0 ? diasAtrasadosUteis : (isOk ? '-' : '0');
                            if (!orderDate) diasAtrasadosDisplay = '-';
                        }

                        // --- Lógica de Status e Cor da Linha ---
                        const statusText = (item.situacao && item.situacao.trim() !== '')
                            ? item.situacao.charAt(0).toUpperCase() + item.situacao.slice(1).toLowerCase()
                            : 'Pendente';

                        if (item.requisitionType === 'fabrica') {
                            if (isOk) {
                                statusHtml = _createOrderStatusPill('ok', statusText);
                                rowClass = 'row-ok';
                            } else {
                                
                                const statusOptions = ['Criado', 'Em Produção', 'Finalizado'];
                                let pBadgeClass = 'bg-yellow-100 text-yellow-800 border-yellow-200';
                                let currentStatus = (itemStatus === 'criado' || itemStatus === 'pendente') ? 'CRIADO' : (itemStatus.includes('produ') ? 'EM PRODUÇÃO' : 'FINALIZADO');
                                if (currentStatus === 'EM PRODUÇÃO') pBadgeClass = 'bg-blue-100 text-blue-800 border-blue-200';
                                if (currentStatus === 'FINALIZADO') pBadgeClass = 'bg-green-100 text-green-800 border-green-200';

                                let dropdownOptions = statusOptions.map(s => {
                                    let dotColor = 'bg-yellow-400';
                                    if (s === 'Em Produção') dotColor = 'bg-blue-400';
                                    if (s === 'Finalizado') dotColor = 'bg-green-400';
                                    return `<button type="button" class="w-full text-left px-4 py-2.5 text-xs font-semibold text-gray-700 hover:bg-gray-50 transition-colors flex items-center gap-2 fabrica-dropdown-option" data-value="${s}" data-order-code="${item.orderCode}" data-codigo-service="${item.codigoService}" data-quantidade="${item.quantidadePedido}"><span class="w-2 h-2 rounded-full ${dotColor}"></span>${s.toUpperCase()}</button>`;
                                }).join('');

                                statusHtml = `
                                <div class="relative inline-block text-left fabrica-custom-dropdown" data-dropdown-container>
                                    <button type="button" class="fabrica-custom-dropdown-btn px-3 py-1 inline-flex items-center justify-between text-[11px] font-bold rounded-full border ${pBadgeClass} min-w-[120px] transition-all hover:shadow-sm">
                                        <span class="flex-1 text-center">${currentStatus}</span>
                                        <svg class="w-3 h-3 ml-1 opacity-70" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 9l-7 7-7-7"></path></svg>
                                    </button>
                                    <div class="fabrica-custom-dropdown-menu absolute left-1/2 -translate-x-1/2 mt-1 w-40 bg-white border border-gray-100 rounded-xl shadow-xl z-[60] hidden overflow-hidden py-1">
                                        ${dropdownOptions}
                                    </div>
                                </div>`;

                                rowClass = diasAtrasadosUteis > 0 ? 'row-overdue' : 'row-pending';
                            }
                        } else {
                            if (itemStatus === 'ok') {
                                statusHtml = _createOrderStatusPill('ok', 'OK');
                                rowClass = 'row-ok';
                            } else {
                                if (diasAtrasadosUteis > 0) {
                                    statusHtml = _createOrderStatusPill('overdue', statusText);
                                    rowClass = 'row-overdue';
                                } else {
                                    statusHtml = _createOrderStatusPill('pending', statusText);
                                    rowClass = 'row-pending';
                                }
                            }
                        }


                        const correspondingProduct = _allProducts.find(p => p.codigo === item.codigoService);
                        const imageUrl = correspondingProduct?.url_imagens_externas?.[0] || '';
                        const hasObservation = Array.isArray(item.observacao) && item.observacao.length > 0;
                        const truncatedDescription = item.descricao && item.descricao.length > 50 ? item.descricao.substring(0, 47) + '...' : item.descricao || 'N/A';

                        itemsHtml += `
                        <tr class="${rowClass}">
                            <td class="px-3 py-4 whitespace-nowrap">
                                <div class="flex items-center space-x-1.5">
                                    <input type="checkbox" class="h-4 w-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500 order-item-checkbox" data-order-code="${item.orderCode}" data-codigo-service="${item.codigoService}" data-requisition-type="${item.requisitionType}" ${isOk ? 'checked disabled' : ''}>
                                    <span class="requisition-observation-status-icon cursor-pointer p-0.5 rounded-full hover:bg-gray-100 transition-all flex items-center justify-center" data-order-code="${item.orderCode}" data-codigo-service="${item.codigoService}" data-requisition-type="${item.requisitionType || ''}" data-observation='${JSON.stringify(item.observacao || [])}' title="${hasObservation ? 'Clique para ver/adicionar observações (possui observações)' : 'Clique para ver/adicionar observações'}">
                                        <svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5 pointer-events-none ${hasObservation ? 'text-red-500' : 'text-gray-400'} hover:scale-110 transition-transform" viewBox="0 0 20 20" fill="currentColor">
                                            <path fill-rule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z" clip-rule="evenodd" />
                                        </svg>
                                    </span>
                                </div>
                            </td>
                            <td class="px-6 py-4 whitespace-nowrap text-sm text-gray-900">${item.orderCode}</td>
                            <td class="px-6 py-4 text-sm text-gray-900 max-w-xs product-description-cell" data-full-description="${item.descricao || 'N/A'}" data-image-url="${imageUrl}">
                                <div class="flex items-center gap-1.5">
                                    <div class="overflow-hidden text-ellipsis whitespace-nowrap min-w-0">
                                        <strong>${truncatedDescription}</strong><br><span class="text-xs text-gray-500">${item.codigoService || 'N/A'}</span>
                                    </div>
                                    ${item.requisitionType === 'fabrica' ? `<button class="edit-description-btn flex-shrink-0 text-gray-300 hover:text-blue-500 p-0.5 rounded transition-colors" title="Editar Descrição" data-order-code="${item.orderCode}" data-codigo-service="${item.codigoService}" data-requisition-type="${item.requisitionType}" data-descricao="${(item.descricao || '').replace(/"/g, '&quot;')}">
                                        <svg xmlns="http://www.w3.org/2000/svg" class="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z"/></svg>
                                    </button>` : ''}
                                </div>
                            </td>
                            ${showResponsavelColumn ? `<td class="px-6 py-4 whitespace-nowrap text-sm text-center text-gray-900">${item.responsavel || ''}</td>` : ''}
                            <td class="px-6 py-4 whitespace-nowrap text-sm text-center text-gray-900">${item.localizacao}</td>
                            <td class="px-6 py-4 whitespace-nowrap text-sm text-center text-gray-900">${item.quantidadePedido}</td>
                            <td class="px-6 py-4 whitespace-nowrap text-sm text-center text-gray-900">${item.dataPedido || 'N/A'}</td>
                            <td class="px-6 py-4 whitespace-nowrap text-sm text-center font-medium text-gray-900">${formattedDueDate}</td>
                            <td class="px-6 py-4 whitespace-nowrap text-sm text-center font-medium ${isOk ? 'text-green-700 font-bold' : 'text-gray-500'}">${isOk ? (item.dataConclusao || 'Recebido') : 'Pendente'}</td>
                            <td class="px-6 py-4 whitespace-nowrap text-sm text-center font-bold ${diasAtrasadosUteis > 0 ? 'text-red-600' : 'text-gray-900'}">${diasAtrasadosDisplay}</td><td class="px-6 py-4 whitespace-nowrap text-sm text-center">${statusHtml}</td>
                        </tr>
                    `;
                    });
                    itemsHtml += `</tbody></table>`;
                    if (_ordersTableContent) _ordersTableContent.innerHTML = itemsHtml;

                    _ordersTableContent.querySelectorAll('.sortable-header').forEach(header => {
                        header.addEventListener('click', () => {
                            _ordersTableState.sortColumn = header.dataset.sort;
                            _ordersTableState.sortDirection = _ordersTableState.sortDirection === 'asc' ? 'desc' : 'asc';
                            _renderConsolidatedOrdersTable();
                        });
                    });

                    _ordersTableContent.querySelectorAll('.order-item-checkbox').forEach(checkbox => {
                        checkbox.addEventListener('change', (event) => {
                            const { orderCode, codigoService, requisitionType } = event.target.dataset;
                            _handleItemStatusChange(orderCode, codigoService, requisitionType, event.target);
                        });
                    });

                    
                    // Listener para fechar dropdowns se clicar fora
                    if (!window._fabricaGlobalClickSet) {
                        document.addEventListener('click', () => {
                            document.querySelectorAll('.fabrica-custom-dropdown-menu:not(.hidden)').forEach(m => m.classList.add('hidden'));
                        });
                        window._fabricaGlobalClickSet = true;
                    }

                    _ordersTableContent.querySelectorAll('.fabrica-custom-dropdown-btn').forEach(btn => {
                        btn.addEventListener('click', (e) => {
                            e.stopPropagation();
                            document.querySelectorAll('.fabrica-custom-dropdown-menu:not(.hidden)').forEach(m => {
                                if (m !== btn.nextElementSibling) m.classList.add('hidden');
                            });
                            const menu = btn.nextElementSibling;
                            if (menu) menu.classList.toggle('hidden');
                        });
                    });

                    _ordersTableContent.querySelectorAll('.fabrica-dropdown-option').forEach(optionBtn => {
                        optionBtn.addEventListener('click', async (event) => {
                            event.stopPropagation();
                            const menu = event.target.closest('.fabrica-custom-dropdown-menu');
                            if (menu) menu.classList.add('hidden');

                            const newStatus = event.target.closest('button').dataset.value;
                            const { orderCode, codigoService, quantidade } = event.target.closest('button').dataset;
                            const requisitionType = 'fabrica';

                            // Extrair o current status (texto atual do botão principal) para ver se não é o mesmo
                            const btnMain = menu.previousElementSibling;
                            const currentStatusStr = btnMain.querySelector('span').textContent.trim();
                            if (newStatus.toUpperCase() === currentStatusStr.toUpperCase()) return; // não mudou

                            if (newStatus === 'Finalizado') {
                                // Call the exact same logic as checking the checkbox
                                const tr = event.target.closest('tr');
                                const checkbox = tr.querySelector('.order-item-checkbox');
                                if (checkbox) {
                                    checkbox.checked = true;
                                    _handleItemStatusChange(orderCode, codigoService, requisitionType, checkbox);
                                }
                            } else if (newStatus === 'Em Produção') {
                                // Trigger generic prompt for Responsável
                                _promptGeneric("Responsável", "Insira o nome do responsável:", async (ans) => {
                                    if (!ans) return;
                                    
                                    const detailsBox = _loadingOverlay.querySelector('.bg-gray-900');
                                    if (detailsBox) detailsBox.style.display = 'none';
                                    _loadingOverlay.querySelector('p').textContent = 'Enviando p/ Linha...';
                                    _loadingOverlay.classList.remove('hidden');

                                    try {
                                        const updateOrderRes = await fetch(API_URLS.ORDERS_UPDATE, {
                                            method: 'POST', mode: 'cors', headers: { 'Content-Type': 'application/json' },
                                            body: JSON.stringify({
                                                orderCode, codigoService, newStatus: 'Em Produção', requisitionType
                                            })
                                        });
                                        if (!updateOrderRes.ok) throw new Error("Erro ao atualizar status na requisição");

                                        const targetItemDesc = _allOrdersFabrica.flatMap(o => o.rawItems).find(i => i.orderCode === orderCode && i.codigoService === codigoService);
                                        const dt = new Date();
                                        const dtStr = dt.getFullYear() + '-' + String(dt.getMonth() + 1).padStart(2, '0') + '-' + String(dt.getDate()).padStart(2, '0');
                                        
                                        const linhaPayload = {
                                            pedidoId: orderCode,
                                            itemCodigo: codigoService,
                                            newStatus: 'Em Produção',
                                            itemIndex: 1,
                                            newDescription: targetItemDesc ? targetItemDesc.descricao : '',
                                            responsavel: ans,
                                            numeroPedido: orderCode,
                                            quantidade: quantidade || 1,
                                            dataPedido: dtStr,
                                            origem: 'Reposição'
                                        };
                                        const linhaRes = await fetch(API_URLS.UPDATE_ITEM_STATUS, {
                                            method: 'POST', mode: 'cors', headers: { 'Content-Type': 'application/json' },
                                            body: JSON.stringify(linhaPayload)
                                        });
                                        
                                        const targetItem = _allOrdersFabrica.flatMap(o => o.rawItems).find(i => i.orderCode === orderCode && i.codigoService === codigoService);
                                        if (targetItem) targetItem.situacao = 'Em Produção';
                                        
                                        _showMessageModal("Sucesso", "Status alterado para Em Produção e enviado para a Linha de Produção.");
                                    } catch (e) {
                                        _showMessageModal("Erro", "Erro ao mudar status: " + e.message);
                                    } finally {
                                        _loadingOverlay.classList.add('hidden');
                                        _renderConsolidatedOrdersTable();
                                    }
                                }, "text");
                            } else if (newStatus === 'Criado') {
                                const detailsBox = _loadingOverlay.querySelector('.bg-gray-900');
                                if (detailsBox) detailsBox.style.display = 'none';
                                _loadingOverlay.querySelector('p').textContent = 'Atualizando status...';
                                _loadingOverlay.classList.remove('hidden');

                                try {
                                    const updateOrderRes = await fetch(API_URLS.ORDERS_UPDATE, {
                                        method: 'POST', mode: 'cors', headers: { 'Content-Type': 'application/json' },
                                        body: JSON.stringify({
                                            orderCode, codigoService, newStatus: 'Criado', requisitionType
                                        })
                                    });
                                    if (!updateOrderRes.ok) throw new Error("Erro ao atualizar status");
                                    const targetItem = _allOrdersFabrica.flatMap(o => o.rawItems).find(i => i.orderCode === orderCode && i.codigoService === codigoService);
                                    if (targetItem) targetItem.situacao = 'Criado';
                                } catch (e) {
                                    _showMessageModal("Erro", "Erro ao mudar status: " + e.message);
                                } finally {
                                    _loadingOverlay.classList.add('hidden');
                                    _renderConsolidatedOrdersTable();
                                }
                            }
                        });
                    });


                    // Adiciona listeners para o tooltip de produto na tabela de pedidos
                    const tableBody = _ordersTableContent.querySelector('#orders-table-body-items');
                    if (tableBody) {
                        tableBody.addEventListener('mouseover', (event) => {
                            if (event.target.closest('.product-description-cell')) {
                                _showProductTooltip(event);
                            }
                        });
                        tableBody.addEventListener('mouseout', (event) => {
                            if (event.target.closest('.product-description-cell')) {
                                _hideProductTooltip();
                            }
                        });

                        // NOVO: Listeners para observações de requisição e edição descrição
                        tableBody.addEventListener('click', (event) => {
                            const obsIcon = event.target.closest('.requisition-observation-status-icon');
                            if (obsIcon) {
                                _hideProductTooltip();
                                const { orderCode, codigoService, requisitionType } = obsIcon.dataset;
                                _openRequisitionObservationModal(orderCode, codigoService, requisitionType);
                                return;
                            }
                            const viewBtn = event.target.closest('.view-requisition-observation-btn');
                            if (viewBtn) {
                                const { orderCode, codigoService, requisitionType } = viewBtn.dataset;
                                _openRequisitionObservationModal(orderCode, codigoService, requisitionType);
                                return;
                            }
                            const editDescBtn = event.target.closest('.edit-description-btn');
                            if (editDescBtn) {
                                event.stopPropagation();
                                _openEditDescriptionModal(editDescBtn.dataset);
                            }
                        });

                        tableBody.addEventListener('mouseover', (event) => {
                            const statusIcon = event.target.closest('.requisition-observation-status-icon');
                            if (statusIcon) _showObservationTooltip(event);
                        });

                        tableBody.addEventListener('mouseout', (event) => {
                            const statusIcon = event.target.closest('.requisition-observation-status-icon');
                            if (statusIcon) _hideProductTooltip();
                        });
                    }
                }
            }

            function _printOrdersTableDirectly() {
                if (_currentFilteredOrderItems.length === 0) {
                    _showMessageModal("Nenhum Item", "Não há itens na tabela para imprimir.");
                    return;
                }

                // Reutiliza a mesma área de impressão e CSS do relatório
                const itemsToPrint = _currentFilteredOrderItems;
                const tableTitle = _ordersTableTitle ? _ordersTableTitle.textContent : 'Lista de Pedidos';
                let printHtml = `
                <h1 style="font-size: 16pt; font-weight: bold; text-align: center; margin-bottom: 20px;">${tableTitle}</h1>
                <table class="orders-print-table">
                    <thead>
                        <tr>
                            <th>REQ.</th>
                            <th>PRODUTO</th>
                            <th>LOCAL</th>
                            <th class="text-center-print">QTD</th>
                            <th>SITUAÇÃO</th>
                            <th>DATA</th>
                            <th class="text-center-print">DIAS COR.</th>
                            <th class="text-center-print">PRAZO</th>
                            <th class="text-center-print">ATRASO</th>
                        </tr>
                    </thead>
                    <tbody>
            `;

                itemsToPrint.forEach(item => {
                    const isOk = (item.situacao || '').toLowerCase() === 'ok';
                    let daysOverdue = '0';
                    if (!isOk && item.dataPedido) {
                        const orderDate = _parsePtBrDate(item.dataPedido);
                        if (orderDate) {
                            const today = new Date();
                            const prazoEntregaDias = parseInt(item.prazoEntregaRaw) || 15;
                            const deliveryDueDate = addBusinessDays(orderDate, prazoEntregaDias);
                            if (today > deliveryDueDate) {
                                daysOverdue = getBusinessDaysDifference(deliveryDueDate, today);
                            }
                        }
                    }
                    const correspondingProduct = _allProducts.find(p => p.codigo === item.codigoService);
                    const imageUrl = correspondingProduct?.url_imagens_externas?.[0] || 'https://placehold.co/50x50/e2e8f0/64748b?text=?';

                    const orderDateObj = _parsePtBrDate(item.dataPedido);
                    const formattedDate = orderDateObj
                        ? `${String(orderDateObj.getDate()).padStart(2, '0')}/${String(orderDateObj.getMonth() + 1).padStart(2, '0')}/${String(orderDateObj.getFullYear()).slice(-2)}`
                        : 'N/A';

                    printHtml += `
                    <tr>
                        <td>${item.orderCode}</td>
                        <td>
                            <div style="display: flex; align-items: center;">
                                <img src="${imageUrl}" alt="" class="product-list-item-img" onerror="this.style.display='none'">
                                <div style="margin-left: 8px;">
                                    <div style="font-weight: 500;">${item.descricao || 'N/A'}</div>
                                    <div style="font-size: 0.8em; color: #6b7280;">${item.codigoService || 'N/A'}</div>
                                </div>
                            </div>
                        </td>
                        <td>${item.localizacao}</td>
                        <td class="text-center-print">${item.quantidadePedido}</td>
                        <td>${item.situacao}</td>
                        <td>${formattedDate}</td>
                        <td class="text-center-print">${item.diasCorridosRaw || '0'}</td>
                        <td class="text-center-print">${item.prazoEntregaRaw || '15'}</td>
                        <td class="text-center-print">${daysOverdue}</td>
                    </tr>
                `;
                });
                printHtml += `</tbody></table>`;

                if (_printArea) {
                    _printArea.innerHTML = printHtml;
                    window.print();
                    _printArea.innerHTML = ''; // Clear the area after printing
                }
            }

            function _exportOrdersTableToCSV() {
                if (_currentFilteredOrderItems.length === 0) {
                    _showMessageModal("Nenhum Item", "Não há itens na tabela para exportar.");
                    return;
                }

                const headers = [
                    "REQUISIÇÃO", "DESCRIÇÃO", "CÓDIGO SERVICE", "LOCALIZAÇÃO", "QTD. PEDIDO",
                    "SITUAÇÃO", "DATA PEDIDO", "DIAS CORRIDOS", "PRAZO ENTREGA", "DIAS ATRASADOS",
                    "TIPO REQUISIÇÃO" // Add requisition type for context
                ];
                let csvContent = headers.join(";") + "\n";

                _currentFilteredOrderItems.forEach(item => {
                    const isOk = (item.situacao || '').toLowerCase() === 'ok';
                    let daysOverdue = '0';
                    if (!isOk && item.dataPedido) {
                        const orderDate = _parsePtBrDate(item.dataPedido);
                        if (orderDate) {
                            const today = new Date();
                            const prazoEntregaDias = parseInt(item.prazoEntregaRaw) || 15;
                            const deliveryDueDate = addBusinessDays(orderDate, prazoEntregaDias);
                            if (today > deliveryDueDate) {
                                daysOverdue = getBusinessDaysDifference(deliveryDueDate, today);
                            }
                        }
                    }

                    const escapeCSV = (field) => `"${String(field || '').replace(/"/g, '""')}"`;

                    const row = [
                        escapeCSV(item.orderCode),
                        escapeCSV(item.descricao),
                        escapeCSV(item.codigoService),
                        escapeCSV(item.localizacao),
                        item.quantidadePedido,
                        escapeCSV(item.situacao),
                        escapeCSV(item.dataPedido),
                        item.diasCorridosRaw || '0',
                        item.prazoEntregaRaw || '15',
                        daysOverdue,
                        escapeCSV(item.requisitionType)
                    ].join(";");
                    csvContent += row + "\n";
                });

                const blob = new Blob([`\uFEFF${csvContent}`], { type: 'text/csv;charset=utf-8;' });
                const link = document.createElement("a");
                const url = URL.createObjectURL(blob);
                link.setAttribute("href", url);
                link.setAttribute("download", "lista_pedidos.csv");
                link.style.visibility = 'hidden';
                document.body.appendChild(link);
                link.click();
                document.body.removeChild(link);
            }

            async function _handleItemStatusChange(orderCode, codigoService, requisitionType, checkboxElement) {
                if (!checkboxElement.checked) {
                    if (checkboxElement.disabled) {
                        checkboxElement.checked = true;
                        _showMessageModal("Item Já Entregue", "Este item já foi marcado como 'Entregue' e não pode ser desmarcado.");
                    }
                    return;
                }

                // ATUALIZADO: Mensagem de confirmação dinâmica com campo de quantidade para devoluções
                const isSaida = requisitionType.startsWith('saida');
                const item = _findRequisitionItem(orderCode, codigoService, requisitionType);

                if (!item) {
                    _showMessageModal("Erro", "Item não encontrado para processar a operação.");
                    checkboxElement.checked = false;
                    return;
                }

                const originalQuantity = item.quantidadePedido || 1;
                let confirmationTitle = isSaida ? "Confirmar Devolução / Consumo" : "Confirmar Entrega";
                
                let confirmationMessage = isSaida 
                    ? `<p>Confirme a quantidade que <strong>retornou</strong> ao estoque. Se o item foi totalmente consumido, digite <strong>0</strong>.</p>`
                    : `<p>Confirme a quantidade que está sendo <strong>recebida</strong> no estoque. Se não recebeu nada, digite <strong>0</strong>.</p>`;

                confirmationMessage += `
                    <div class="mt-4 text-left">
                        <label for="modal-quantity-input" class="block text-sm font-bold text-gray-700">Quantidade:</label>
                        <input type="number" id="modal-quantity-input" class="mt-1 block w-full px-3 py-2 bg-white border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm" value="${originalQuantity}" min="0">
                    </div>
                `;


                const confirmed = await _showConfirmationModal(confirmationTitle, confirmationMessage);
                if (!confirmed) {
                    checkboxElement.checked = false;
                    return;
                }

                const parentDiv = checkboxElement.parentElement;
                const spinner = document.createElement('div');
                spinner.className = 'w-4 h-4 border-2 border-gray-400 border-t-blue-500 rounded-full spinning';

                checkboxElement.style.display = 'none';
                if (parentDiv) parentDiv.insertBefore(spinner, checkboxElement);

                try {
                    let product = _allProducts.find(p => p.codigo === codigoService);
                    
                    if (!product) {
                        // Remove o spinner para interação do usuário
                        if (spinner && spinner.parentElement) spinner.parentElement.removeChild(spinner);
                        checkboxElement.style.display = 'inline-block';
                        
                        const msg = `
                            <p>O produto com código <strong>${codigoService}</strong> não foi encontrado localmente.</p>
                            <p>Se o código deste item mudou, insira o novo código abaixo:</p>
                            <div class="mt-4 text-left">
                                <label for="modal-new-code-input" class="block text-sm font-bold text-gray-700">Novo Código:</label>
                                <input type="text" id="modal-new-code-input" class="mt-1 block w-full px-3 py-2 bg-white border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm" value="${codigoService}">
                            </div>
                        `;
                        const codeConfirmed = await _showConfirmationModal("Código não encontrado", msg);
                        if (!codeConfirmed) {
                            checkboxElement.checked = false;
                            return; // Usuário cancelou
                        }
                        
                        const newCodeInput = document.getElementById('modal-new-code-input');
                        if (newCodeInput && newCodeInput.value.trim()) {
                            let newCode = newCodeInput.value.trim();
                            product = _allProducts.find(p => p.codigo === newCode);
                            
                            if (!product) {
                                throw new Error(`Produto com código '${newCode}' não encontrado localmente.`);
                            }
                        } else {
                            throw new Error(`Nenhum código fornecido.`);
                        }
                        
                        // Restaura o spinner
                        checkboxElement.style.display = 'none';
                        if (parentDiv) parentDiv.insertBefore(spinner, checkboxElement);
                    }

                    // DEBUG: Imprime os valores brutos para análise, conforme solicitado.
                    console.log('--- DEBUG: Valores para cálculo de estoque ---');
                    console.log(`Estoque Atual (product.estoque): '${product.estoque}' (tipo: ${typeof product.estoque})`);
                    console.log(`Qtd. Requisição (item.quantidadePedido): '${item.quantidadePedido}' (tipo: ${typeof item.quantidadePedido})`);
                    console.log('-------------------------------------------');

                    // 2. Preparar o payload combinado para a Cloud Function
                    // CORREÇÃO DEFINITIVA: Lógica de parse robusta para tratar números formatados como texto (ex: "1.234,56" ou "2,00").
                    // 1. Converte para string.
                    // 2. Remove pontos de milhar.
                    // 3. Troca a vírgula decimal por ponto.
                    // 4. Converte para número.
                    // ETAPA 1: Determinar a quantidade do movimento
                    // CORREÇÃO DEFINITIVA: Lógica unificada para criar sempre o payload completo lendo do input do modal.
                    const inputQtyElem = document.getElementById('modal-quantity-input');
                    const inputQty = inputQtyElem ? inputQtyElem.value : String(item.quantidadePedido || '0');
                    // Garante que a quantidade seja um número, tratando vírgula decimal
                    const quantidadeMovimento = parseFloat(String(inputQty || '0').replace(',', '.')) || 0;

                    // Calcula o estoque final. Se quantidadeMovimento for 0, o estoque final será igual ao atual.
                    const estoqueAtual = parseFloat(String(product.estoque || '0').replace(',', '.')) || 0;
                    const quantidadeFinal = estoqueAtual + quantidadeMovimento;

                    // Define o tipo de entrada e observações com base na operação
                    let tipoEntrada = '';
                    let observacoes = '';

                    if (isSaida) { // Lógica para Devolução / Consumo
                        if (quantidadeMovimento > 0) {
                            observacoes = `Devolução ao estoque (${quantidadeMovimento} un.) - Resp: ${item.responsavel || 'N/A'}`;
                            tipoEntrada = requisitionType === 'saidas-garantia'
                                ? 'Devolução - Garantia'
                                : (requisitionType === 'saidas-sanai' ? 'Devolução - Sanai' : 'Devolução - Fábrica');
                        } else {
                            // Se a quantidade for 0, é um consumo.
                            observacoes = `Item consumido em campo - Resp: ${item.responsavel || 'N/A'}`;
                            tipoEntrada = 'Consumo em Campo';
                        }
                    } else { // Lógica para Recebimento de Compra
                        tipoEntrada = requisitionType === 'fabrica' ? 'Recebimento da Fábrica' : 'Recebimento de Terceiros';
                        observacoes = `Recebimento referente à requisição ${orderCode}`;
                    }

                    const today = new Date();
                    const formattedDate = `${String(today.getDate()).padStart(2, '0')}/${String(today.getMonth() + 1).padStart(2, '0')}/${today.getFullYear()}`;

                    // Cria o payload COMPLETO em todos os casos, como no arquivo de backup.
                    const payload = {
                        produto: {
                            id: product.id,
                            codigo: product.codigo
                        },
                        operacaoBling: "E", // Sempre "E", o backend deve ignorar se a quantidade for 0
                        quantidadeMovimento: quantidadeMovimento,
                        quantidadeFinal: quantidadeFinal,
                        tipoEntrada: tipoEntrada,
                        observacoes: observacoes,
                        orderCode: orderCode,
                        codigoService: codigoService,
                        newStatus: 'OK',
                        requisitionType: requisitionType === 'saidas-sanai' ? 'saidas-fabrica' : requisitionType,
                        dataEntrega: formattedDate,
                        diasCorridos: item?.diasCorridosRaw || '0',
                        isPartial: quantidadeMovimento < originalQuantity && quantidadeMovimento > 0,
                        quantidadeRestante: Math.max(0, originalQuantity - quantidadeMovimento)
                    };



                    // ETAPA 3: Log e envio (esta parte permanece igual)
                    console.log('--- JSON a ser enviado para o backend ---');
                    console.log(JSON.stringify(payload, null, 2));
                    console.log('---------------------------------------');

                    // 3. Enviar a requisição para a API
                    const response = await fetch(API_URLS.ORDERS_UPDATE, {
                        method: 'POST', mode: 'cors', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload)
                    });
                    if (!response.ok) {
                        const errorText = await response.text();
                        throw new Error(`Erro na API (Status: ${response.status}): ${errorText}`);
                    }

                    // 4. Atualizar os dados locais e a interface
                    if (item) {
                        const isPartial = quantidadeMovimento < originalQuantity && quantidadeMovimento > 0;
                        if (isPartial) {
                            item.quantidadePedido = Math.max(0, originalQuantity - quantidadeMovimento);
                        } else {
                            item.situacao = 'ok';
                            item.dataConclusao = formattedDate;

                            // ATUALIZAÇÃO: Encontra o pedido pai e ajusta os contadores de itens pendentes/atendidos.
                            let ordersArray;
                            if (requisitionType === 'terceiros') ordersArray = _allOrdersTerceiros;
                            else if (requisitionType === 'fabrica') ordersArray = _allOrdersFabrica;
                            else if (requisitionType === 'saidas-fabrica') ordersArray = _allSaidasFabrica;
                            else if (requisitionType === 'saidas-garantia') ordersArray = _allSaidasGarantia;
                            else if (requisitionType === 'saidas-sanai') ordersArray = _allSaidasSanai;
                            else ordersArray = [];

                            const order = ordersArray.find(o => o.orderCode === orderCode);
                            if (order) {
                                order.totalPendente = Math.max(0, order.totalPendente - 1);
                                order.totalAtendido++;
                            }
                        }
                    }
                    if (product) { product.estoque = quantidadeFinal; }

                    // Re-renderiza a tabela do modal para refletir a mudança do item
                    _renderConsolidatedOrdersTable();
                    // ATUALIZAÇÃO: Re-renderiza os cards da página de diagnóstico para atualizar a contagem
                    if (isSaida) _renderSaidaOverviewPage(); else _renderRequisitionOverviewPage();

                    _showMessageModal("Sucesso!", isSaida ? "Item devolvido ao estoque com sucesso." : "Item marcado como 'Entregue' e estoque atualizado.");
                } catch (error) {
                    _showMessageModal("Erro na Atualização", `Falha ao processar a operação: ${error.message}.`);
                    checkboxElement.checked = false;
                } finally {
                    // A re-renderização da tabela já cuida de remover o spinner, mas garantimos aqui por segurança.
                    if (spinner && spinner.parentElement) spinner.remove();
                    if (checkboxElement) checkboxElement.style.display = 'block';
                }
            }

            function _handleIntelligentToggleChange(event) {
                _reportState.isIntelligentMode = event.target.checked;

                // Otimização: Em vez de redesenhar a tabela inteira, apenas recalcula e atualiza os valores dos inputs.
                // Isso evita o "piscar" das imagens.
                const aguardandoMap = _calculateAguardandoChegarMap();

                document.querySelectorAll('.report-quantity-input').forEach(input => {
                    const productId = input.dataset.productId;
                    const p = _allProducts.find(prod => String(prod.id) === String(productId));
                    if (!p) return;

                    let newQty = 0;
                    if (_reportState.isIntelligentMode) {
                        // --- CÁLCULO INTELIGENTE ---
                        const estoqueMin = p.estoque_minimo || 0;
                        const vendas90d = p.vendas_ultimos_90_dias || 0;
                        const estoqueEfetivo = (p.estoque || 0) + (aguardandoMap.get(p.codigo) || 0);
                        const avgDailySales = vendas90d / 90;
                        const daysRemaining = Math.max(0, Math.ceil((new Date(new Date().getFullYear(), 11, 31) - new Date()) / (1000 * 3600 * 24)));
                        const targetStock = (avgDailySales * daysRemaining) + estoqueMin;
                        newQty = Math.round(Math.max(0, targetStock - estoqueEfetivo));
                    } else {
                        // --- CÁLCULO PADRÃO ---
                        const estoqueMin = p.estoque_minimo || 0;
                        const vendas90d = p.vendas_ultimos_90_dias || 0;
                        const estoqueEfetivo = (p.estoque || 0) + (aguardandoMap.get(p.codigo) || 0);
                        const avgMonthlySales = vendas90d / 3;
                        const targetStock = estoqueMin + avgMonthlySales;
                        newQty = Math.round(Math.max(0, targetStock - estoqueEfetivo));
                    }
                    _reportQuantities.set(productId, newQty);
                    input.value = newQty;
                });

                _updateReportActionButtonsState(); // Atualiza o estado dos botões de lançamento

            }





            // CORREÇÃO: Mover a definição da função para fora do escopo anônimo
            // para que ela possa ser exposta corretamente.
            function _updateReportQuantity(productId, newQuantity) {
                const parsedQuantity = parseInt(newQuantity, 10);
                if (!isNaN(parsedQuantity) && parsedQuantity >= 0) {
                    _reportQuantities.set(productId, parsedQuantity);
                } else {
                    _reportQuantities.set(productId, 0);
                }
                _updateReportActionButtonsState();
            }

            // NOVO: Gera o relatório para a tela de "Criar Saída"

            // NOVO: Função para atualizar o estado dos botões de ação do relatório
            function _updateReportActionButtonsState() {
                const hasFabricaItems = Array.from(_reportQuantities.entries()).some(([productId, qty]) => {
                    if (qty <= 0) return false;
                    const product = _allProducts.find(p => p.id === productId);
                    return product?.codigo?.startsWith('6');
                });

                const hasTerceirosItems = Array.from(_reportQuantities.entries()).some(([productId, qty]) => {
                    if (qty <= 0) return false;
                    const product = _allProducts.find(p => p.id === productId);
                    return !product?.codigo?.startsWith('6');
                });

                if (_reportLaunchTerceirosBtn) _reportLaunchTerceirosBtn.disabled = !hasTerceirosItems;
                if (_reportLaunchFabricaBtn) _reportLaunchFabricaBtn.disabled = !hasFabricaItems;
            }
            function _calculateAguardandoChegarMap() {
                const aguardandoMap = new Map();
                const allOrderItems = [
                    ..._allOrdersTerceiros.flatMap(o => o.rawItems),
                    ..._allOrdersFabrica.flatMap(o => o.rawItems)
                ];

                for (const item of allOrderItems) {
                    // A 'situacao' virá padronizada como 'OK' ou 'PENDENTE' do indexold.html
                    if (item.situacao !== 'OK' && item.codigoService) {
                        const currentQty = aguardandoMap.get(item.codigoService) || 0;
                        // Garante que a quantidade seja um número antes de somar
                        const itemQty = parseFloat(String(item.quantidadePedido || '0').replace(',', '.')) || 0;
                        aguardandoMap.set(item.codigoService, currentQty + itemQty);
                    }
                }
                return aguardandoMap;
            }


            function _prepareRequisition() {
                if (_selectedStockItems.size === 0) {
                    // NOVO: Mostra uma mensagem com link para voltar à seleção de estoque.
                    if (_pageReportContent) {
                        _pageReportContent.innerHTML = `
                        <div class="text-center py-20">
                            <svg class="mx-auto h-12 w-12 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 13h6m-3-3v6m-9 1V7a2 2 0 012-2h6l2 2h6a2 2 0 012 2v8a2 2 0 01-2 2H5a2 2 0 01-2-2z"></path></svg>
                            <h2 class="mt-2 text-xl font-medium text-gray-700">Nenhum Item na Requisição</h2>
                            <p class="mt-2 text-gray-500">
                                Para adicionar itens, <a href="#" id="redirect-to-stock-page" class="text-blue-600 hover:underline font-semibold">Clique Aqui</a>.
                            </p>
                        </div>
                    `;
                        const redirectLink = document.getElementById('redirect-to-stock-page');
                        if (redirectLink) {
                            redirectLink.addEventListener('click', (e) => { e.preventDefault(); _showPage('estoque'); });
                        }
                    }
                    return; // Encerra a função aqui.
                }
                const selectedProducts = _allProducts.filter(p => _selectedStockItems.has(p.id));
                const aguardandoMap = _calculateAguardandoChegarMap();

                // Lógica de ordenação
                selectedProducts.sort((a, b) => {
                    const sortKey = _reportState.sortColumn;
                    let valA, valB;

                    if (sortKey === 'aguardandoChegar') {
                        valA = aguardandoMap.get(a.codigo) || 0;
                        valB = aguardandoMap.get(b.codigo) || 0;
                    } else if (['estoque', 'estoque_minimo', 'estoque_maximo', 'vendas_ultimos_90_dias'].includes(sortKey)) {
                        valA = a[sortKey] || 0;
                        valB = b[sortKey] || 0;
                    } else if (sortKey === 'quantidadeRequisitar') {
                        valA = _reportQuantities.get(a.id) || 0;
                        valB = _reportQuantities.get(b.id) || 0;
                    } else { // Default para comparação de string (ex: 'descricao')
                        valA = a[sortKey] || '';
                        valB = b[sortKey] || '';
                    }

                    let comparison = 0;
                    if (typeof valA === 'number' && typeof valB === 'number') {
                        comparison = valA - valB;
                    } else {
                        comparison = String(valA).localeCompare(String(valB), 'pt-BR', { numeric: true });
                    }

                    return _reportState.sortDirection === 'asc' ? comparison : -comparison;
                });

                selectedProducts.forEach(p => {
                    if (!_reportQuantities.has(p.id)) {
                        let initialQty = 0;
                        if (_reportState.isIntelligentMode) {
                            // --- CÁLCULO INTELIGENTE (ATÉ FIM DO ANO + ESTOQUE MÍNIMO) ---
                            const estoqueMin = p.estoque_minimo || 0; // Adicionado: estoque mínimo
                            const vendas90d = p.vendas_ultimos_90_dias || 0;
                            const estoqueAtual = p.estoque || 0;
                            const aguardandoChegar = aguardandoMap.get(p.codigo) || 0;
                            const estoqueEfetivo = estoqueAtual + aguardandoChegar;

                            const avgDailySales = vendas90d / 90;

                            const today = new Date();
                            const endOfYear = new Date(today.getFullYear(), 11, 31); // 31 de Dezembro
                            const timeDiff = endOfYear.getTime() - today.getTime();
                            const daysRemaining = Math.max(0, Math.ceil(timeDiff / (1000 * 3600 * 24)));

                            const demandUntilYearEnd = avgDailySales * daysRemaining;
                            const targetStock = demandUntilYearEnd + estoqueMin; // O alvo é a demanda + o estoque de segurança
                            const calculatedQty = targetStock - estoqueEfetivo;
                            initialQty = Math.round(Math.max(0, calculatedQty));

                        } else {
                            // --- CÁLCULO PADRÃO (REQUISIÇÃO MENSAL BASEADA EM VENDAS) ---
                            const estoqueMin = p.estoque_minimo || 0; // Adicionado: estoque mínimo
                            const vendas90d = p.vendas_ultimos_90_dias || 0;
                            const estoqueAtual = p.estoque || 0;
                            const aguardandoChegar = aguardandoMap.get(p.codigo) || 0;
                            const estoqueEfetivo = estoqueAtual + aguardandoChegar;

                            // Calcula a média de vendas mensais (90 dias = 3 meses)
                            const avgMonthlySales = vendas90d / 3;

                            // A quantidade a requisitar é o que falta para atingir o estoque mínimo
                            // MAIS a demanda mensal, considerando o estoque efetivo.
                            const targetStock = estoqueMin + avgMonthlySales;
                            let calculatedQty = targetStock - estoqueEfetivo;

                            // Garante que a quantidade não seja negativa
                            initialQty = Math.round(Math.max(0, calculatedQty));
                        }
                        _reportQuantities.set(p.id, initialQty);
                    }
                });

                _reportQuantities.forEach((value, key) => {
                    if (!_selectedStockItems.has(key)) _reportQuantities.delete(key);
                });

                _updateReportActionButtonsState();

                let reportContentHtml = `
                <h1 class="text-3xl font-bold text-gray-800 mb-6 text-center">Preparar Requisição para Lançamento</h1>
                <!-- NOVO: Alternador de cálculo de requisição -->
                <div class="flex items-center justify-end mb-4">
                    <label for="intelligent-requisition-toggle" class="flex items-center cursor-pointer">
                        <span class="mr-3 text-sm font-medium text-gray-700">Requisição Padrão</span>
                        <div class="relative">
                            <input type="checkbox" id="intelligent-requisition-toggle" class="sr-only peer" ${_reportState.isIntelligentMode ? 'checked' : ''}>
                            <div class="w-14 h-8 bg-gray-300 rounded-full peer peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-blue-300 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-1 after:left-[4px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-6 after:w-6 after:transition-all peer-checked:bg-blue-600"></div>
                        </div>
                        <span class="ml-3 text-sm font-medium text-gray-700">Requisição Inteligente (Até Fim do Ano)</span>
                    </label>
                </div>
                <div class="bg-white rounded-lg shadow-md overflow-hidden">
                    <table class="min-w-full divide-y divide-gray-200">
                        <thead class="bg-gray-50 read-only-disable">
                            <tr>
                                <th scope="col" class="px-4 py-2 text-center text-xs font-medium text-gray-500 uppercase tracking-wider">Ações</th>
                                <th scope="col" class="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider w-full sortable-header" data-sort="descricao">Produto ${_renderReportSortIcon('descricao')}</th>
                                <th scope="col" class="px-4 py-2 text-center text-xs font-medium text-gray-500 uppercase tracking-wider sortable-header" data-sort="estoque">Estoque ${_renderReportSortIcon('estoque')}</th>
                                <th scope="col" class="px-4 py-2 text-center text-xs font-medium text-gray-500 uppercase tracking-wider sortable-header" data-sort="aguardandoChegar">Aguardando Chegar ${_renderReportSortIcon('aguardandoChegar')}</th>
                                <th scope="col" class="px-4 py-2 text-center text-xs font-medium text-gray-500 uppercase tracking-wider sortable-header" data-sort="estoque_minimo">Mín/Máx ${_renderReportSortIcon('estoque_minimo')}</th>
                                <th scope="col" class="px-4 py-2 text-center text-xs font-medium text-gray-500 uppercase tracking-wider sortable-header" data-sort="vendas_ultimos_90_dias">Vendas 90d ${_renderReportSortIcon('vendas_ultimos_90_dias')}</th>
                                <th scope="col" class="px-4 py-2 text-center text-xs font-medium text-gray-500 uppercase tracking-wider sortable-header" data-sort="quantidadeRequisitar">Qtd. a Requisitar ${_renderReportSortIcon('quantidadeRequisitar')}</th>
                            </tr>
                        </thead>
                        <tbody class="bg-white divide-y divide-gray-200">
            `;
                selectedProducts.forEach(p => {
                    const currentQuantity = _reportQuantities.get(p.id) || 0;
                    const aguardandoChegar = aguardandoMap.get(p.codigo) || 0;
                    const imageUrl = p.url_imagens_externas && p.url_imagens_externas[0]
                        ? p.url_imagens_externas[0]
                        : 'https://placehold.co/50x50/e2e8f0/64748b?text=?';
                    reportContentHtml += `
                    <tr data-product-id="${p.id}">
                        <td class="px-4 py-2 whitespace-nowrap text-center text-xs font-medium">
                            <button class="remove-item-btn text-red-600 hover:text-red-800 p-1 rounded-full" title="Remover item" data-product-id="${p.id}">
                                <svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5" viewBox="0 0 20 20" fill="currentColor"><path fill-rule="evenodd" d="M9 2a1 1 0 00-.894.553L7.382 4H4a1 1 0 000 2v10a2 2 0 002 2h8a2 2 0 002-2V6a1 1 0 100-2h-3.382l-.724-1.447A1 1 0 0011 2H9zM7 8a1 1 0 012 0v6a1 1 0 11-2 0V8zm5-1a1 1 0 00-1 1v6a1 1 0 102 0V8a1 1 0 00-1-1z" clip-rule="evenodd" /></svg>
                            </button>
                        </td>
                        <td class="px-4 py-2 whitespace-nowrap">
                            <div class="flex items-center">
                                <img src="${imageUrl}"
                                     alt="${p.descricao || 'Imagem do produto'}"
                                     class="product-list-item-img"
                                     data-image-url="${imageUrl}"
                                     onerror="this.onerror=null;this.src='https://placehold.co/50x50/e2e8f0/64748b?text=?';">
                                <div class="ml-4">
                                    <div class="text-xs font-medium text-gray-900">${p.descricao}</div>
                                    <div class="text-xs text-gray-500">${p.codigo}</div>
                                </div>
                            </div>
                        </td>
                        <td class="px-4 py-2 whitespace-nowrap text-center text-xs font-bold text-gray-800">${p.estoque ?? 0}</td>
                        <td class="px-4 py-2 whitespace-nowrap text-center text-xs font-bold text-blue-600">${aguardandoChegar}</td>
                        <td class="px-4 py-2 whitespace-nowrap text-center text-xs text-gray-500">${p.estoque_minimo ?? 0} / ${p.estoque_maximo ?? 0}</td>
                        <td class="px-4 py-2 whitespace-nowrap text-center text-xs font-bold text-gray-600">${p.vendas_ultimos_90_dias ?? 0}</td>
                        <td class="px-4 py-2 whitespace-nowrap text-center text-xs font-medium">
                            <input type="number" value="${currentQuantity}" data-product-id="${p.id}" class="report-quantity-input w-20 px-2 py-1 border border-gray-300 rounded-md text-center text-xs" min="0">
                        </td>
                    </tr>
                `;
                });
                reportContentHtml += `</tbody></table></div>`;

                if (_pageReportContent) _pageReportContent.innerHTML = reportContentHtml;
                _showPage('report');

                _pageReportContent.querySelectorAll('.remove-item-btn').forEach(button => {
                    button.addEventListener('click', (event) => {
                        const productIdToRemove = event.currentTarget.dataset.productId;
                        _selectedStockItems.delete(productIdToRemove);
                        _reportQuantities.delete(productIdToRemove);
                        _prepareRequisition(); // CORREÇÃO
                        if (typeof EstoqueApp !== 'undefined') { EstoqueApp.updateSelectedCountDisplay(); }
                    });
                });

                // Adiciona listeners para os cabeçalhos ordenáveis do relatório
                _pageReportContent.querySelectorAll('.sortable-header').forEach(header => {
                    header.addEventListener('click', () => {
                        const sortKey = header.dataset.sort;
                        if (_reportState.sortColumn === sortKey) {
                            _reportState.sortDirection = _reportState.sortDirection === 'asc' ? 'desc' : 'asc';
                        } else {
                            _reportState.sortColumn = sortKey;
                            _reportState.sortDirection = 'asc';
                        }
                        _prepareRequisition(); // CORREÇÃO
                    });
                });

                // NOVO: Adiciona listeners para os inputs de quantidade
                _pageReportContent.querySelectorAll('.report-quantity-input').forEach(input => {
                    input.addEventListener('input', (event) => {
                        // CORREÇÃO: Chama a função interna diretamente, pois 'App' ainda não está definido neste escopo.
                        // A função _updateReportQuantity já está acessível aqui.
                        _updateReportQuantity(event.target.dataset.productId, event.target.value);
                    });
                });

                // Adiciona listener para o novo alternador
                const toggle = _pageReportContent.querySelector('#intelligent-requisition-toggle');
                if (toggle) toggle.addEventListener('change', _handleIntelligentToggleChange);

                if (_pageReportContent) {
                    _pageReportContent.addEventListener('mouseover', (event) => {
                        if (event.target.classList.contains('product-list-item-img')) {
                            _showProductTooltip(event);
                        }
                    });
                    _pageReportContent.addEventListener('mouseout', (event) => {
                        if (event.target.classList.contains('product-list-item-img')) {
                            _hideProductTooltip();
                        }
                    });
                }
            }


            /**
             * ATUALIZADO: Lida com o lançamento da requisição para Fábrica ou Terceiros.
             */
            async function _handleLaunchRequisition(type) {
                // 1. Verifica se há itens da fábrica em uma requisição de terceiros e pede confirmação.
                if (type === 'terceiros') {
                    const anyFabricaItemSelected = Array.from(_reportQuantities.keys()).some(productId => {
                        const product = _allProducts.find(p => p.id === productId);
                        return (_reportQuantities.get(productId) || 0) > 0 && product?.codigo?.startsWith('6');
                    });
                    if (anyFabricaItemSelected) {
                        const confirmed = await _showConfirmationModal("Atenção", "Sua seleção contém itens da Fábrica (código iniciado com '6'). Eles não serão incluídos nesta requisição de Terceiros. Deseja continuar?");
                        if (!confirmed) return;
                    }
                }

                // 2. Filtra os itens a serem lançados com base no tipo (fábrica/terceiros).
                const itemsToLaunch = Array.from(_reportQuantities.entries())
                    .filter(([productId, qty]) => {
                        if (qty <= 0) return false;
                        const product = _allProducts.find(p => p.id === productId);
                        if (!product) return false;
                        const isFabricaItem = product.codigo?.startsWith('6');
                        return (type === 'fabrica' && isFabricaItem) || (type === 'terceiros' && !isFabricaItem);
                    })
                    .map(([productId, qty]) => {
                        const product = _allProducts.find(p => p.id === productId);
                        return {
                            id: product.id, codigo: product.codigo, descricao: product.descricao, quantidade: qty,
                            unidade: product.unidade || 'UN', preco: product.preco || 0,
                            localizacao: product.localizacao || '',
                            situacao: type === 'fabrica' ? 'Criado' : 'PENDENTE'
                        };
                    });

                // 3. Verifica se há itens para lançar.
                if (itemsToLaunch.length === 0) {
                    _showMessageModal("Nenhum Item", `Não há itens do tipo '${type}' para lançar.`);
                    return;
                }

                // 4. Lógica de lançamento específica por tipo
                if (type === 'fabrica') {
                    // Gera o código da requisição para fábrica
                    const today = new Date();
                    const ddmmaa = `${String(today.getDate()).padStart(2, '0')}${String(today.getMonth() + 1).padStart(2, '0')}${String(today.getFullYear()).slice(-2)}`;
                    const todayStr = today.toLocaleDateString('pt-BR');
                    const requisitionsToday = new Set(
                        _allOrdersFabrica
                            .filter(order => {
                                const orderDate = _parsePtBrDate(order.dataPedido);
                                return orderDate && orderDate.toLocaleDateString('pt-BR') === todayStr;
                            })
                            .map(order => order.orderCode)
                    );
                    const nextSequence = requisitionsToday.size + 1;
                    const requisitionCode = `${ddmmaa}-${nextSequence}`;

                    // Mostra o modal de confirmação final.
                    const confirmationMessage = `Confirmar lançamento de <b>${itemsToLaunch.length}</b> itens?<br><br>Requisição <b>${type.toUpperCase()}</b> com o código <b>${requisitionCode}</b>.<br><br>
                    <div class="text-left mt-4 border-t pt-4">
                        <label class="text-sm font-semibold text-gray-700 block mb-1">Prazo de Entrega (dias):</label>
                        <input type="number" id="prazo-entrega-input" class="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500" value="15" min="0">
                    </div>`;
                    const confirmed = await _showConfirmationModal("Confirmar Lançamento", confirmationMessage);
                    if (!confirmed) return;

                    const prazoInput = document.getElementById('prazo-entrega-input');
                    const prazoEntregaVal = prazoInput ? prazoInput.value : '15';
                    itemsToLaunch.forEach(item => item.prazoEntrega = prazoEntregaVal);

                    // Se confirmado, executa o lançamento.
                    _executeLaunch(type, requisitionCode, itemsToLaunch);

                } else {
                    // Abre o modal para inserir o código
                    if (_terceirosReqModalMessage) _terceirosReqModalMessage.textContent = `Você está lançando uma requisição para ${itemsToLaunch.length} itens de Terceiros.`;
                    if (_terceirosRequisitionCodeInput) _terceirosRequisitionCodeInput.value = '';
                    if (_terceirosRequisitionModal) {
                        _terceirosRequisitionModal.classList.remove('hidden');
                        _terceirosRequisitionCodeInput.focus();
                    }
                }
            }

            // NOVO: Função para confirmar e prosseguir com a requisição de terceiros
            async function _confirmTerceirosRequisition() {
                const requisitionCode = _terceirosRequisitionCodeInput.value.trim();
                if (!requisitionCode) {
                    _showMessageModal("Código Necessário", "Por favor, insira o código da requisição do Phoenix.");
                    return;
                }

                // Esconde o primeiro modal
                if (_terceirosRequisitionModal) _terceirosRequisitionModal.classList.add('hidden');

                // Filtra os itens novamente (para garantir)
                const itemsToLaunch = Array.from(_reportQuantities.entries())
                    .filter(([productId, qty]) => {
                        if (qty <= 0) return false;
                        const product = _allProducts.find(p => p.id === productId);
                        if (!product) return false;
                        const isFabricaItem = product.codigo?.startsWith('6');
                        return !isFabricaItem; // Apenas itens de terceiros
                    })
                    .map(([productId, qty]) => {
                        const product = _allProducts.find(p => p.id === productId);
                        return {
                            id: product.id, codigo: product.codigo, descricao: product.descricao, quantidade: qty,
                            unidade: product.unidade || 'UN', preco: product.preco || 0,
                            localizacao: product.localizacao || '',
                            situacao: 'PENDENTE'
                        };
                    });

                if (itemsToLaunch.length === 0) {
                    _showMessageModal("Nenhum Item", `Não há itens do tipo 'terceiros' para lançar.`);
                    return;
                }

                // Mostra o modal de confirmação final.
                const confirmationMessage = `Confirmar lançamento de <b>${itemsToLaunch.length}</b> itens?<br><br>Requisição <b>TERCEIROS</b> com o código <b>${requisitionCode}</b>.<br><br>
                    <div class="text-left mt-4 border-t pt-4">
                        <label class="text-sm font-semibold text-gray-700 block mb-1">Prazo de Entrega (dias):</label>
                        <input type="number" id="prazo-entrega-input" class="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500" value="15" min="0">
                    </div>`;
                const confirmed = await _showConfirmationModal("Confirmar Lançamento", confirmationMessage);
                if (!confirmed) return;

                const prazoInput = document.getElementById('prazo-entrega-input');
                const prazoEntregaVal = prazoInput ? prazoInput.value : '15';
                itemsToLaunch.forEach(item => item.prazoEntrega = prazoEntregaVal);

                // Se confirmado, executa o lançamento.
                _executeLaunch('terceiros', requisitionCode, itemsToLaunch);
            }

            /**
             * NOVO: Função centralizada que envia a requisição para a API de lançamento.
             */
            async function _executeLaunch(type, requisitionCode, itemsToLaunch) {
                  const detailsBox = _loadingOverlay.querySelector('.bg-gray-900');
                  if (detailsBox) detailsBox.style.display = 'none';
                  _loadingOverlay.querySelector('p').textContent = 'Lançando requisição...';
                  _loadingOverlay.classList.remove('hidden');
                const targetLaunchUrl = type === 'fabrica' ? `${API_URLS.WEBHOOK_LAUNCH}/launch-fabrica` : API_URLS.WEBHOOK_LAUNCH;

                try {
                    const response = await fetch(targetLaunchUrl, {
                        method: 'POST', mode: 'cors', headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ phoenixCode: requisitionCode, items: itemsToLaunch })
                    });
                    if (!response.ok) {
                        const errorText = await response.text();
                        throw new Error(`Erro na rede (Status: ${response.status}): ${errorText}`);
                    }
                    const resultJson = await response.json();
                    if (resultJson.requisitionData) {
                        if (type === 'terceiros') _allOrdersTerceiros.push(resultJson.requisitionData);
                        else if (type === 'fabrica') _allOrdersFabrica.push(resultJson.requisitionData);
                    }
                    _showMessageModal("Sucesso!", `Requisição lançada!`);

                    itemsToLaunch.forEach(launchedItem => {
                        _selectedStockItems.delete(launchedItem.id);
                        _reportQuantities.delete(launchedItem.id);
                    });
                    if (typeof EstoqueApp !== 'undefined') { EstoqueApp.updateSelectedCountDisplay(); }
                    _showPage('estoque');
                    _renderRequisitionOverviewPage();
                    if (!_terceirosOrdersModal.classList.contains('hidden')) _renderConsolidatedOrdersTable();
                } catch (error) {
                    _showMessageModal("Erro no Lançamento", `Falha: ${error.message}.`);
                } finally {
                    _loadingOverlay.classList.add('hidden');
                }
            }

            function _removeItemFromPrintPreview(index) {
                _itemsToPrint.splice(index, 1);
                _renderPrintPreviewTable();
            }

            function _openPrintPreviewModal(items, type) {
                _itemsToPrint = JSON.parse(JSON.stringify(items));
                _currentPrintModalType = type;
                const titles = {
                    orders: 'Pré-visualização para Impressão de Pedidos',
                    nfe: 'Pré-visualização para Impressão de Notas Fiscais',
                    fabrica_solicitacao: 'Pré-visualização para Impressão de Solicitação Fábrica'
                };
                if (_printModalTitle) _printModalTitle.textContent = titles[type] || 'Pré-visualização';
                _renderPrintPreviewTable();
                if (_printTableModal) _printTableModal.classList.remove('hidden');
            }

            function _renderPrintPreviewTable() {
                if (_itemsToPrint.length === 0) {
                    if (_printModalContent) _printModalContent.innerHTML = '<p class="text-center text-gray-500 py-8">Nenhum item para imprimir.</p>';
                    return;
                }

                let tableHtml = '';
                if (_currentPrintModalType === 'nfe') {
                    const headers = [
                        { label: 'AÇÕES', key: 'actions' }, { label: 'Nº DA NOTA', key: 'numero_da_nota' },
                        { label: 'DATA DE EMISSÃO', key: 'data_de_emissao' }, { label: 'SITUAÇÃO', key: 'situacao' },
                        { label: 'VALOR DA NOTA', key: 'valor_da_nota' }, { label: 'VALOR DO FRETE', key: 'valor_do_frete' },
                        { label: 'NOME DO CLIENTE', key: 'nome_do_cliente' }, { label: 'CNPJ/CPF CLIENTE', key: 'cnpjcpf_cliente' },
                        { label: 'NOME DO VENDEDOR', key: 'nome_do_vendedor' }, { label: 'Nº PEDIDO LOJA', key: 'numero_pedido_loja' },
                        { label: 'TRANSPORTADORA', key: 'transportadora' }, { label: 'FRETE POR CONTA', key: 'frete_por_conta' },
                        { label: 'ORIGEM LOJA', key: 'origem_loja' }, { label: 'OBSERVÇÃO', key: 'observacao' }
                    ];
                    tableHtml = `<table class="print-preview-table"><thead><tr>${headers.map(h => `<th>${h.label}</th>`).join('')}</tr></thead><tbody>`;
                    _itemsToPrint.forEach((nfe, index) => {
                        const nfeDate = _parsePtBrDate(nfe.data_de_emissao);
                        const dataEmissao = nfeDate ? nfeDate.toLocaleDateString('pt-BR') : 'N/A';
                        const rowClass = nfe.conferido === 'Sim' ? 'row-conferido' : 'row-nao-conferido';
                        tableHtml += `<tr class="${rowClass}">
                        <td><button class="remove-print-item-btn text-red-600" data-index="${index}">Remover</button></td>
                        <td>${nfe.numero_da_nota || 'N/A'}</td>
                        <td>${dataEmissao}</td>
                        <td>${nfe.situacao || 'N/A'}</td>
                        <td>${(nfe.valor_da_nota || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</td>
                        <td>${(nfe.valor_do_frete || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</td>
                        <td>${nfe.nome_do_cliente || 'N/A'}</td>
                        <td>${formatCnpjCpf(nfe.cnpjcpf_cliente)}</td>
                        <td>${nfe.nome_do_vendedor || 'N/A'}</td>
                        <td>${nfe.numero_pedido_loja || 'N/A'}</td>
                        <td>${nfe.transportadora || 'N/A'}</td>
                        <td>${nfe.frete_por_conta || 'N/A'}</td>
                        <td>${nfe.origem_loja || 'N/A'}</td>
                        <td>${nfe.observacao || ''}</td>
                    </tr>`;
                    });
                    tableHtml += '</tbody></table>';
                }
                // Add other _currentPrintModalType conditions if necessary...

                if (_printModalContent) _printModalContent.innerHTML = tableHtml;
                _printModalContent.querySelectorAll('.remove-print-item-btn').forEach(button => {
                    button.addEventListener('click', (event) => _removeItemFromPrintPreview(parseInt(event.target.dataset.index, 10)));
                });
            }

            async function _confirmPrintPreview() {
                // A lógica de gerar PDF com html2pdf foi removida.
                // Agora, simplesmente acionamos a caixa de diálogo de impressão do navegador.
                // As regras de CSS @media print cuidarão de formatar o conteúdo corretamente.
                window.print();
            }

            function _printReportDirectly() {
                // Pega apenas os produtos que estão no relatório e têm quantidade > 0
                const productsToPrint = _allProducts
                    .filter(p => _selectedStockItems.has(p.id) && (_reportQuantities.get(p.id) || 0) > 0);

                if (productsToPrint.length === 0) {
                    _showMessageModal("Nenhum Item", "Não há itens com quantidade a requisitar maior que zero para imprimir.");
                    return;
                }

                const aguardandoMap = _calculateAguardandoChegarMap();

                // Re-usa a lógica de ordenação do relatório
                productsToPrint.sort((a, b) => {
                    const sortKey = _reportState.sortColumn;
                    let valA, valB;
                    if (sortKey === 'aguardandoChegar') { valA = aguardandoMap.get(a.codigo) || 0; valB = aguardandoMap.get(b.codigo) || 0; }
                    else if (['estoque', 'estoque_minimo', 'estoque_maximo', 'vendas_ultimos_90_dias'].includes(sortKey)) { valA = a[sortKey] || 0; valB = b[sortKey] || 0; }
                    else if (sortKey === 'quantidadeRequisitar') { valA = _reportQuantities.get(a.id) || 0; valB = _reportQuantities.get(b.id) || 0; }
                    else { valA = a[sortKey] || ''; valB = b[sortKey] || ''; }
                    let comparison = 0;
                    if (typeof valA === 'number' && typeof valB === 'number') { comparison = valA - valB; }
                    else { comparison = String(valA).localeCompare(String(valB), 'pt-BR', { numeric: true }); }
                    return _reportState.sortDirection === 'asc' ? comparison : -comparison;
                });

                // --- Coleta de informações adicionais para o cabeçalho ---
                const requisitionModeText = _reportState.isIntelligentMode ? 'Requisição Inteligente (Até Fim do Ano)' : 'Requisição Padrão';
                const currentDateText = new Date().toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' });

                const hasFabricaItems = productsToPrint.some(p => p.codigo?.startsWith('6'));
                const hasTerceirosItems = productsToPrint.some(p => !p.codigo?.startsWith('6'));

                let modelTypeText = '';
                if (hasFabricaItems && hasTerceirosItems) {
                    modelTypeText = 'Modelo: Terceiros e Fábrica';
                } else if (hasFabricaItems) {
                    modelTypeText = 'Modelo: Fábrica';
                } else if (hasTerceirosItems) {
                    modelTypeText = 'Modelo: Terceiros';
                }

                // Constrói o HTML para impressão do relatório
                let printHtml = `
                <h1 style="font-size: 16pt; font-weight: bold; text-align: center; margin-bottom: 5px;">Relatório de Requisição</h1>
                <div style="display: flex; justify-content: space-between; align-items: center; font-size: 9pt; margin-bottom: 20px; border-bottom: 1px solid #ccc; padding-bottom: 10px;">
                    <span style="font-weight: bold;">${requisitionModeText}</span>
                    <span style="font-weight: bold;">${modelTypeText}</span>
                    <span>Data: ${currentDateText}</span>
                </div>
                <table class="report-print-table">
                    <thead>
                        <tr>
                            <th>Produto</th> <!-- Coluna 1 -->
                            <th class="text-center-print">Est.</th> <!-- Coluna 2 -->
                            <th class="text-center-print">Aguardando</th> <!-- Coluna 3 -->
                            <th class="text-center-print">Mín/Máx</th> <!-- Coluna 4 -->
                            <th class="text-center-print">Vendas 90d</th> <!-- Coluna 5 -->
                            <th class="text-center-print">Qtd. Req.</th> <!-- Coluna 6 -->
                        </tr>
                    </thead>
                    <tbody>
            `;

                productsToPrint.forEach(p => {
                    const currentQuantity = _reportQuantities.get(p.id) || 0;
                    const aguardandoChegar = aguardandoMap.get(p.codigo) || 0;
                    const imageUrl = p.url_imagens_externas?.[0] || 'https://placehold.co/50x50/e2e8f0/64748b?text=?';
                    printHtml += `
                    <tr>
                        <td><div style="display: flex; align-items: center;"><img src="${imageUrl}" alt="" class="product-list-item-img" onerror="this.style.display='none'"><div style="margin-left: 8px;"><div style="font-weight: 500;">${p.descricao || ''}</div><div style="font-size: 0.875rem; color: #6b7280;">${p.codigo || ''}</div></div></div></td> <!-- Coluna 1 -->
                        <td class="text-center-print">${p.estoque ?? 0}</td> <!-- Coluna 2 -->
                        <td class="text-center-print">${aguardandoChegar}</td> <!-- Coluna 3 -->
                        <td class="text-center-print">${p.estoque_minimo ?? 0} / ${p.estoque_maximo ?? 0}</td> <!-- Coluna 4 -->
                        <td class="text-center-print">${p.vendas_ultimos_90_dias ?? 0}</td> <!-- Coluna 5 -->
                        <td class="text-center-print" style="font-weight: bold;">${currentQuantity}</td> <!-- Coluna 6 -->
                    </tr>
                `;
                });
                printHtml += `</tbody></table>`;

                if (_printArea) {
                    _printArea.innerHTML = printHtml;
                    window.print();
                    _printArea.innerHTML = ''; // Limpa a área após a impressão
                }
            }

            /**
             * ATUALIZADO: Imprime a "Solicitação" a partir da Lista de Pedidos em uma única folha.
             */
            function _printRequisitionSolicitation(titleType) {
                if (_currentFilteredOrderItems.length === 0) {
                    _showMessageModal("Nenhum Item", "Não há itens na tabela para imprimir a solicitação.");
                    return;
                }

                const itemsToPrint = _currentFilteredOrderItems;
                const currentDate = new Date().toLocaleDateString('pt-br');

                // NOVO: Define o título dinamicamente com base no tipo de lista
                let reportTitle = 'Itens de Reposição'; // Título padrão para requisições de compra
                if (titleType === 'estoque') {
                    reportTitle = 'Requisição Estoque';
                } else if (titleType === 'garantia') {
                    reportTitle = 'Requisição Garantia';
                } else if (_ordersTableState.selectedType === 'saidas-fabrica') {
                    reportTitle = 'Saída para Fábrica';
                } else if (_ordersTableState.selectedType === 'saidas-garantia') {
                    reportTitle = 'Itens de Garantia';
                } else if (_ordersTableState.selectedType === 'saidas-sanai') {
                    reportTitle = 'Saída para Sanai';
                }

                let printHtml = '';

                printHtml += `
                <div class="solicitation-page">
                    <div class="solicitation-header">
                        <div class="company-name">MKS Service</div>
                        <div class="report-title">${reportTitle}</div>
                        <div class="solicitation-info">
                            <div><strong>Data da Impressão:</strong> ${currentDate}</div>
                        </div>
                    </div>
                    <table class="solicitation-print-table">
                        <thead>
                            <tr>
                                <th>Requisição / Foto</th>
                                <th>Produto / Código</th>
                                <th>Localização</th>
                                <th>Qtd. Solicitada</th>
                            </tr>
                        </thead>
                        <tbody>
            `;

                itemsToPrint.forEach(item => {
                    const product = _allProducts.find(p => p.codigo === item.codigoService);
                    const imageUrl = product?.url_imagens_externas?.[0];
                    const imageHtml = imageUrl
                        ? `<img src="${imageUrl}" class="solicitation-product-image" onerror="this.style.display='none'">`
                        : `<span style="font-size: 9pt; color: #6b7280;">Sem Imagem</span>`;

                    printHtml += `
                    <tr>
                        <td class="photo-cell">
                            <strong style="display: block; margin-bottom: 5px;">${item.orderCode}</strong>
                            ${imageHtml}
                        </td>
                        <td class="product-cell">
                            <strong>${item.descricao}</strong><br>
                            <small>Código: ${item.codigoService}</small>
                        </td>
                        <td class="location-cell">${item.localizacao || 'N/A'}</td>
                        <td class="quantity-cell">${item.quantidadePedido}</td>
                    </tr>
                `;
                });

                printHtml += `</tbody></table></div>`;

                if (_printArea) {
                    _printArea.innerHTML = printHtml;
                    window.print();
                    _printArea.innerHTML = '';
                }
            }

            /**
             * NOVO: Imprime a "Solicitação" a partir da tela de Relatório/Preparação.
             */
            window._promptGeneric = _promptGeneric;
function _promptGeneric(title, label, callback, type = "text", defaultValue = "", options = []) {
    const modal = document.getElementById('modal-generic-edit');
    if (!modal) {
        const ans = window.prompt(label, defaultValue);
        if (ans !== null && callback) callback(ans);
        return;
    }
    const titleEl = document.getElementById('modal-generic-edit-title');
    const labelEl = document.getElementById('modal-generic-edit-label');
    const inputEl = document.getElementById('modal-generic-edit-input');
    const selectContainer = document.getElementById('modal-generic-edit-select-container');
    const selectGroup = document.getElementById('modal-generic-edit-select-group');
    const selectEl = document.getElementById('modal-generic-edit-select');
    const btnAdd = document.getElementById('btn-add-generic-edit-opt');
    const newGroup = document.getElementById('modal-generic-edit-new-group');
    const newInputAdd = document.getElementById('modal-generic-edit-new-input');
    const btnConfirmNew = document.getElementById('btn-confirm-generic-edit-new');
    const btnCancelNew = document.getElementById('btn-cancel-generic-edit-new');
    const btnCancel = document.getElementById('btn-cancel-generic-edit');
    const btnSave = document.getElementById('btn-save-generic-edit');
    const btnClose = document.getElementById('btn-close-generic-edit');

    if (titleEl) titleEl.innerText = title;
    if (labelEl) labelEl.innerText = label;

    const newBtnSave = btnSave.cloneNode(true);
    btnSave.parentNode.replaceChild(newBtnSave, btnSave);
    const newBtnCancel = btnCancel.cloneNode(true);
    btnCancel.parentNode.replaceChild(newBtnCancel, btnCancel);
    const newBtnClose = btnClose.cloneNode(true);
    btnClose.parentNode.replaceChild(newBtnClose, btnClose);
    const newInput = inputEl.cloneNode(true);
    inputEl.parentNode.replaceChild(newInput, inputEl);

    let newSelect = null;
    if (selectEl) {
        newSelect = selectEl.cloneNode(true);
        selectEl.parentNode.replaceChild(newSelect, selectEl);
    }

    const isSelect = (type === 'select') || (Array.isArray(options) && options.length > 0);
    const isResponsibleField = String(title || '').toLowerCase().includes('respons') ||
                               String(label || '').toLowerCase().includes('respons');

    if (isSelect && newSelect) {
        newInput.classList.add('hidden');
        if (selectContainer) {
            selectContainer.classList.remove('hidden');
            if (selectGroup) selectGroup.classList.remove('hidden');
            if (newGroup) newGroup.classList.add('hidden');
            if (newInputAdd) newInputAdd.value = '';
        }
        newSelect.classList.remove('hidden');
        newSelect.innerHTML = '';

        if (isResponsibleField) {
            const emptyOpt = document.createElement('option');
            emptyOpt.value = '';
            emptyOpt.textContent = '-- Sem responsável --';
            newSelect.appendChild(emptyOpt);
        }

        const normalizedOptions = [];
        options.forEach(opt => {
            let val = '';
            let text = '';
            if (typeof opt === 'string') {
                val = opt.trim();
                text = opt.trim();
            } else if (opt && typeof opt === 'object') {
                val = String(opt.value ?? opt.codigo ?? opt.id ?? opt.nome ?? '').trim();
                text = String(opt.label ?? opt.nome ?? val).trim();
            }
            if (val && val !== '-' && val !== 'SEM_RESP' && val !== 'SEM RESPONSÁVEL' && val !== 'SEM RESPONSAVEL') {
                if (isResponsibleField) {
                    val = val.toUpperCase();
                    text = text.toUpperCase();
                }
                if (!normalizedOptions.includes(val)) {
                    normalizedOptions.push(val);
                    const optEl = document.createElement('option');
                    optEl.value = val;
                    optEl.textContent = text;
                    newSelect.appendChild(optEl);
                }
            }
        });

        const normDefault = String(defaultValue || '').trim();
        const targetMatch = isResponsibleField ? normDefault.toUpperCase() : normDefault;

        if (targetMatch && Array.from(newSelect.options).some(o => (isResponsibleField ? o.value.toUpperCase() : o.value) === targetMatch)) {
            const matched = Array.from(newSelect.options).find(o => (isResponsibleField ? o.value.toUpperCase() : o.value) === targetMatch);
            newSelect.value = matched.value;
        } else if (targetMatch && targetMatch !== '-' && targetMatch !== 'SEM_RESP' && targetMatch !== 'SEM RESPONSÁVEL') {
            const extraOpt = document.createElement('option');
            extraOpt.value = targetMatch;
            extraOpt.textContent = targetMatch;
            newSelect.appendChild(extraOpt);
            newSelect.value = targetMatch;
        } else {
            newSelect.value = '';
        }

        if (btnAdd && newGroup && selectGroup && newInputAdd && btnConfirmNew && btnCancelNew) {
            const newBtnAdd = btnAdd.cloneNode(true);
            btnAdd.parentNode.replaceChild(newBtnAdd, btnAdd);
            const newBtnConfirmNew = btnConfirmNew.cloneNode(true);
            btnConfirmNew.parentNode.replaceChild(newBtnConfirmNew, btnConfirmNew);
            const newBtnCancelNew = btnCancelNew.cloneNode(true);
            btnCancelNew.parentNode.replaceChild(newBtnCancelNew, btnCancelNew);
            const clonedNewInputAdd = newInputAdd.cloneNode(true);
            newInputAdd.parentNode.replaceChild(clonedNewInputAdd, newInputAdd);

            const closeNewAdd = () => {
                clonedNewInputAdd.value = '';
                newGroup.classList.add('hidden');
                selectGroup.classList.remove('hidden');
            };

            const confirmNewAdd = () => {
                let typed = clonedNewInputAdd.value.trim();
                if (!typed) {
                    clonedNewInputAdd.focus();
                    return;
                }
                if (isResponsibleField) {
                    typed = typed.toUpperCase();
                }
                const existing = Array.from(newSelect.options).find(o => o.value.toUpperCase() === typed.toUpperCase());
                if (existing) {
                    newSelect.value = existing.value;
                } else {
                    const optEl = document.createElement('option');
                    optEl.value = typed;
                    optEl.textContent = typed;
                    newSelect.appendChild(optEl);
                    newSelect.value = typed;
                    if (isResponsibleField) {
                        try {
                            const cached = JSON.parse(localStorage.getItem('mks_lp_responsaveis_cache') || '[]');
                            if (!cached.includes(typed)) {
                                cached.push(typed);
                                cached.sort((a, b) => a.localeCompare(b, 'pt-BR'));
                                localStorage.setItem('mks_lp_responsaveis_cache', JSON.stringify(cached));
                            }
                        } catch(e) {}
                    }
                }
                closeNewAdd();
                newSelect.focus();
            };

            newBtnAdd.onclick = () => {
                selectGroup.classList.add('hidden');
                newGroup.classList.remove('hidden');
                clonedNewInputAdd.value = '';
                clonedNewInputAdd.focus();
            };

            newBtnConfirmNew.onclick = confirmNewAdd;
            newBtnCancelNew.onclick = closeNewAdd;
            clonedNewInputAdd.onkeydown = (e) => {
                if (e.key === 'Enter') {
                    e.preventDefault();
                    confirmNewAdd();
                } else if (e.key === 'Escape') {
                    e.preventDefault();
                    closeNewAdd();
                }
            };
        }
    } else {
        if (selectContainer) selectContainer.classList.add('hidden');
        if (newSelect) newSelect.classList.add('hidden');
        newInput.classList.remove('hidden');
        newInput.type = type;
        newInput.value = defaultValue || '';
    }

    const closeModal = () => {
        modal.classList.add('hidden');
        modal.classList.remove('flex');
    };

    const handleSave = () => {
        let val = '';
        if (isSelect && newSelect) {
            val = newSelect.value;
        } else {
            val = newInput.value;
        }
        if (isResponsibleField && val) {
            val = val.trim().toUpperCase();
        }
        closeModal();
        if (callback) callback(val);
    };

    newBtnCancel.addEventListener('click', closeModal);
    newBtnClose.addEventListener('click', closeModal);
    newBtnSave.addEventListener('click', handleSave);

    newInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') handleSave();
        if (e.key === 'Escape') closeModal();
    });
    if (newSelect) {
        newSelect.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') handleSave();
            if (e.key === 'Escape') closeModal();
        });
    }

    modal.classList.add('flex');
    modal.classList.remove('hidden');
    if (isSelect && newSelect) {
        newSelect.focus();
    } else {
        newInput.focus();
    }
}

function _printReportSolicitation() {
                const productsToPrint = Array.from(_reportQuantities.keys())
                    .filter(productId => (_reportQuantities.get(productId) || 0) > 0)
                    .map(productId => _allProducts.find(p => String(p.id) === String(productId)));

                if (productsToPrint.length === 0) {
                    _showMessageModal("Nenhum Item", "Não há itens com quantidade a requisitar maior que zero para imprimir.");
                    return;
                }

                // Usando o modal genérico para pedir o prazo
                const modal = document.getElementById('modal-generic-edit');
                if (!modal) {
                    // Fallback to window.prompt just in case
                    const ans = window.prompt("Prazo para entrega (em dias):", "5");
                    if (ans !== null) {
                        _executePrintReportSolicitation(productsToPrint, parseInt(ans) || 0);
                    }
                    return;
                }

                const titleEl = document.getElementById('modal-generic-edit-title');
                const labelEl = document.getElementById('modal-generic-edit-label');
                const inputEl = document.getElementById('modal-generic-edit-input');
                const selectEl = document.getElementById('modal-generic-edit-select');
                const btnCancel = document.getElementById('btn-cancel-generic-edit');
                const btnSave = document.getElementById('btn-save-generic-edit');
                const btnClose = document.getElementById('btn-close-generic-edit');

                titleEl.innerText = 'Prazo de Entrega';
                labelEl.innerText = 'Insira o prazo para entrega (em dias):';

                // Clone para limpar eventos anteriores
                const newBtnSave = btnSave.cloneNode(true);
                btnSave.parentNode.replaceChild(newBtnSave, btnSave);
                const newBtnCancel = btnCancel.cloneNode(true);
                btnCancel.parentNode.replaceChild(newBtnCancel, btnCancel);
                const newBtnClose = btnClose.cloneNode(true);
                btnClose.parentNode.replaceChild(newBtnClose, btnClose);
                const newInput = inputEl.cloneNode(true);
                inputEl.parentNode.replaceChild(newInput, inputEl);

                if (selectEl) selectEl.classList.add('hidden');
                newInput.classList.remove('hidden');
                
                newInput.type = 'number';
                newInput.min = '0';
                newInput.value = '5';

                const closeModal = () => {
                    modal.classList.add('hidden');
                    modal.classList.remove('flex');
                    newInput.type = 'text'; // reset
                };

                const handleSave = () => {
                    const dias = parseInt(newInput.value) || 0;
                    closeModal();
                    _executePrintReportSolicitation(productsToPrint, dias);
                };

                newBtnCancel.addEventListener('click', closeModal);
                newBtnClose.addEventListener('click', closeModal);
                newBtnSave.addEventListener('click', handleSave);

                newInput.addEventListener('keydown', (e) => {
                    if (e.key === 'Enter') handleSave();
                    if (e.key === 'Escape') closeModal();
                });

                modal.classList.add('flex');
                modal.classList.remove('hidden');
                newInput.focus();
                newInput.select();
            }

            function _executePrintReportSolicitation(productsToPrint, dias) {
                const requisitionModeText = _reportState.isIntelligentMode ? 'Requisição Inteligente' : 'Requisição Padrão';
                const today = new Date();
                const currentDateText = today.toLocaleDateString('pt-BR');
                
                const dataPrevista = new Date(today);
                dataPrevista.setDate(dataPrevista.getDate() + dias);
                const dataPrevistaText = dataPrevista.toLocaleDateString('pt-BR');

                let printHtml = `
                <div class="solicitation-page">
                    <div class="solicitation-header">
                        <div class="company-name">MKS Service</div>
                        <div class="report-title">Itens de Reposição</div>
                        <div class="solicitation-info">
                            <div><strong>Modo:</strong> ${requisitionModeText}</div>
                            <div><strong>Data da Solicitação:</strong> ${currentDateText}</div>
                            <div><strong>Data Prevista:</strong> ${dataPrevistaText}</div>
                        </div>
                    </div>
                    <table class="solicitation-print-table">
                        <thead><tr><th>Foto</th><th>Produto / Código</th><th>Localização</th><th>Qtd. Solicitada</th></tr></thead>
                        <tbody>`;

                productsToPrint.forEach(p => {
                    const requestedQty = _reportQuantities.get(p.id) || 0;
                    const imageUrl = p.url_imagens_externas?.[0];
                    const imageHtml = imageUrl
                        ? `<img src="${imageUrl}" class="solicitation-product-image" onerror="this.style.display='none'">`
                        : `<span style="font-size: 9pt; color: #6b7280;">Sem Imagem</span>`;
                    printHtml += `<tr>
                    <td class="photo-cell">${imageHtml}</td>
                    <td class="product-cell"><strong>${p.descricao}</strong><br><small>Código: ${p.codigo}</small></td>
                    <td class="location-cell">${p.localizacao || 'N/A'}</td>
                    <td class="quantity-cell">${requestedQty}</td>
                </tr>`;
                });
                printHtml += `</tbody></table></div>`;

                if (_printArea) {
                    _printArea.innerHTML = printHtml;
                    window.print();
                    _printArea.innerHTML = '';
                }
            }


            function _exportReportToCSV() {
                if (_selectedStockItems.size === 0) {
                    _showMessageModal("Nenhum Item", "Não há itens no relatório para exportar.");
                    return;
                }

                const selectedProducts = _allProducts.filter(p => _selectedStockItems.has(p.id));
                const aguardandoMap = _calculateAguardandoChegarMap();

                const headers = ["Código", "Descrição", "Estoque", "Aguardando Chegar", "Estoque Mínimo", "Estoque Máximo", "Vendas 90d", "Qtd. a Requisitar"];
                let csvContent = headers.join(";") + "\n";

                selectedProducts.forEach(p => {
                    const aguardandoChegar = aguardandoMap.get(p.codigo) || 0;
                    const quantidadeRequisitar = _reportQuantities.get(p.id) || 0;
                    const escapeCSV = (field) => `"${String(field || '').replace(/"/g, '""')}"`;

                    const row = [
                        escapeCSV(p.codigo), escapeCSV(p.descricao), p.estoque ?? 0, aguardandoChegar,
                        p.estoque_minimo ?? 0, p.estoque_maximo ?? 0, p.vendas_ultimos_90_dias ?? 0, quantidadeRequisitar
                    ].join(";");
                    csvContent += row + "\n";
                });

                const blob = new Blob([`\uFEFF${csvContent}`], { type: 'text/csv;charset=utf-8;' });
                const link = document.createElement("a");
                const url = URL.createObjectURL(blob);
                link.setAttribute("href", url);
                link.setAttribute("download", "relatorio_requisicao.csv");
                link.style.visibility = 'hidden';
                document.body.appendChild(link);
                link.click();
                document.body.removeChild(link);
            }




            function _createNFeDashboardCard(storeName, color) {
                return `<div data-store="${storeName}" class="nfe-diagnostic-card bg-white p-4 rounded-lg shadow-md cursor-pointer hover:shadow-xl hover:-translate-y-1 transition-all duration-300 flex items-center justify-center">
                        <h3 class="text-lg font-semibold text-gray-700 text-center">Analisar ${storeName}</h3>
                    </div>`;
            }

            // ATUALIZADO: Função para renderizar a página de Conferência NFe com os novos cards
            function _renderNFeOverviewPage() {
                let filteredNFeByDate = _allNFeData;
                const { startDate, endDate } = _nfeTableState.filters;

                if (startDate || endDate) {
                    filteredNFeByDate = _allNFeData.filter(nfe => {
                        const nfeDate = _parsePtBrDate(nfe.data_de_emissao);
                        if (!nfeDate) return false;
                        const startMatch = startDate ? nfeDate >= startDate : true;
                        const endMatch = endDate ? nfeDate <= endDate : true;
                        return startMatch && endMatch;
                    });
                }

                if (!filteredNFeByDate || filteredNFeByDate.length === 0) {
                    if (_noNFeMessageOverview) _noNFeMessageOverview.classList.remove('hidden');
                    return;
                }

                if (_noNFeMessageOverview) _noNFeMessageOverview.classList.add('hidden');

                // ATUALIZADO: Renderiza a tabela se não for a visualização inicial
                if (!_nfeTableState.isInitialView) {
                    _renderNFeDiagnosticTable(_nfeTableState.currentStoreFilter);
                } else {
                    if (_nfeDiagnosticTableContainer) _nfeDiagnosticTableContainer.innerHTML = '';
                }
            }

            async function _handleNFeConferenciaChange(event) {
                const selectElement = event.target;
                const nfeId = selectElement.dataset.nfeId;
                const newStatus = selectElement.value;
                const oldStatus = selectElement.dataset.currentStatus;

                if (newStatus === oldStatus) return; const confirmed = await _showConfirmationModal(
                    "Confirmar Alteração",
                    `Deseja alterar o status da Nota Fiscal ID <b>${nfeId}</b> para '<b>${newStatus}</b>'?`
                );

                if (confirmed) {
                    const detailsBox = _loadingOverlay.querySelector('.bg-gray-900');
                    if (detailsBox) detailsBox.style.display = 'none';
                    _loadingOverlay.querySelector('p').textContent = 'Processando...';
                    _loadingOverlay.classList.remove('hidden');
                    try {
                        const payload = {
                            id_nota: nfeId,
                            conferido: newStatus
                        };

                        const response = await fetch(API_URLS.NFE_CONFERENCIA, {
                            method: 'POST',
                            mode: 'cors',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify(payload)
                        });

                        if (!response.ok) {
                            const errorText = await response.text();
                            throw new Error(`Erro na rede (Status: ${response.status}): ${errorText}`);
                        }

                        // Update local data
                        const nfeToUpdate = _allNFeData.find(nfe => String(nfe.id_nota) === String(nfeId));
                        if (nfeToUpdate) {
                            nfeToUpdate.conferido = newStatus;
                            selectElement.dataset.currentStatus = newStatus; // Update the current status
                        }

                        _renderNFeOverviewPage();

                    } catch (error) {
                        _showMessageModal("Erro na Alteração", `Falha ao alterar status: ${error.message}.`);
                        selectElement.value = oldStatus; // Revert on failure
                    } finally {
                        _loadingOverlay.classList.add('hidden');
                    }
                } else {
                    selectElement.value = oldStatus; // Revert if user cancels
                }
            }


            function _renderNFeDiagnosticTable(storeFilter) {
                let filteredNFe = _allNFeData;
                const { startDate, endDate } = _nfeTableState.filters;

                if (startDate || endDate) {
                    filteredNFe = filteredNFe.filter(nfe => {
                        const nfeDate = _parsePtBrDate(nfe.data_de_emissao);
                        if (!nfeDate) return false;
                        const startMatch = startDate ? nfeDate >= startDate : true;
                        const endMatch = endDate ? nfeDate <= endDate : true;
                        return startMatch && endMatch;
                    });
                }

                const storeMap = { 'bling': 'Bling', 'mercado_livre': 'Mercado Livre', 'loja_integrada': 'Loja Integrada' };
                const storeName = storeMap[storeFilter] || 'Todos os Canais';

                if (storeFilter !== 'todos') {
                    filteredNFe = filteredNFe.filter(nfe => nfe.origem_loja === storeName);
                }

                // Filtro de status de conferência
                if (_nfeTableState.conferenceStatusFilter === 'conferidas') {
                    filteredNFe = filteredNFe.filter(nfe => nfe.conferido === 'Sim');
                } else if (_nfeTableState.conferenceStatusFilter === 'nao_conferidas') {
                    filteredNFe = filteredNFe.filter(nfe => nfe.conferido !== 'Sim');
                }


                filteredNFe.sort((a, b) => {
                    const sortKey = _nfeTableState.sortColumn;
                    let valA = a[sortKey];
                    let valB = b[sortKey];
                    if (sortKey === 'data_de_emissao') {
                        valA = _parsePtBrDate(valA) || new Date(0);
                        valB = _parsePtBrDate(valB) || new Date(0);
                    } else if (['valor_da_nota', 'valor_do_frete'].includes(sortKey)) {
                        valA = parseFloat(valA) || 0;
                        valB = parseFloat(valB) || 0;
                    }
                    const comparison = valA > valB ? 1 : (valA < valB ? -1 : 0);
                    return _nfeTableState.sortDirection === 'asc' ? comparison : -comparison;
                });

                const headers = [
                    { label: 'Nº DA NOTA', key: 'numero_da_nota' },
                    { label: 'DATA DE EMISSÃO', key: 'data_de_emissao' },
                    { label: 'CLIENTE', key: 'nome_do_cliente' },
                    { label: 'VENDEDOR', key: 'nome_do_vendedor' },
                    { label: 'VALOR', key: 'valor_da_nota' },
                    { label: 'SITUAÇÃO', key: 'situacao' },
                    { label: 'AÇÕES', key: 'acoes' }
                ];

                let tableHtml = `
                <div class="bg-white rounded-lg shadow-md overflow-hidden">
                    <div class="p-4 bg-gray-50 border-b flex justify-between items-center">
                        <h3 class="text-xl font-bold text-gray-800">Diagnóstico de Vendas: ${storeName}</h3>
                        <button id="close-diagnostic-table-btn" class="text-gray-500 hover:text-gray-800 text-2xl font-bold">&times;</button>
                    </div>
                    <div id="nfe-diagnostic-table-content" class="overflow-auto max-h-[60vh]">
                        <table class="min-w-full divide-y divide-gray-200">
                            <thead class="bg-gray-50">
                                <tr>
                                    ${headers.map(h => `<th class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider sortable-header" data-sort="${h.key}">${h.label} ${_renderNFeSortIcon(h.key)}</th>`).join('')}
                                </tr>
                            </thead>
                            <tbody class="bg-white divide-y divide-gray-200">
                                ${filteredNFe.map(nfe => {
                    const nfeDate = _parsePtBrDate(nfe.data_de_emissao);
                    const isConferido = nfe.conferido === 'Sim';
                    const emailCliente = nfe.email_do_cliente || '';
                    const nomeCliente = nfe.nome_do_cliente || 'Cliente';
                    const numeroNFe = nfe.numero_da_nota || 'N/A';
                    const linkDanfe = nfe.link_danfe || '#';
                    const btnId = `send-nfe-email-${nfe.numero_da_nota}`;
                    return `
                                    <tr class="${isConferido ? 'row-conferido' : 'row-nao-conferido'}">
                                        <td class="px-6 py-4 whitespace-nowrap text-sm font-medium text-blue-600"><a href="${linkDanfe}" target="_blank" rel="noopener noreferrer">${numeroNFe}</a></td>
                                        <td class="px-6 py-4 whitespace-nowrap text-sm text-gray-900">${nfeDate ? nfeDate.toLocaleDateString('pt-BR') : 'N/A'}</td>
                                        <td class="px-6 py-4 whitespace-nowrap text-sm text-gray-900">${nomeCliente}</td>
                                        <td class="px-6 py-4 whitespace-nowrap text-sm text-gray-900">${nfe.nome_do_vendedor || 'N/A'}</td>
                                        <td class="px-6 py-4 whitespace-nowrap text-sm text-gray-900">${(parseFloat(nfe.valor_da_nota) || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</td>
                                        <td class="px-6 py-4 whitespace-nowrap text-sm text-gray-900">${nfe.situacao || 'N/A'}</td>
                                        <td class="px-6 py-4 whitespace-nowrap text-sm">
                                            <button id="${btnId}" class="px-3 py-1.5 text-xs bg-green-100 hover:bg-green-200 text-green-700 rounded border border-green-200 font-semibold transition-colors cursor-pointer" title="Enviar NF-e por email">📧 Email</button>
                                        </td>
                                    </tr>
                                `}).join('')}
                            </tbody>
                        </table>
                    </div>
                </div>
            `;

                if (_nfeDiagnosticTableContainer) {
                    _nfeDiagnosticTableContainer.innerHTML = tableHtml;
                    _nfeDiagnosticTableContainer.querySelector('#close-diagnostic-table-btn').addEventListener('click', () => {
                        _nfeDiagnosticTableContainer.innerHTML = '';
                        _nfeTableState.isInitialView = true; // Reseta para o estado inicial ao fechar
                        _nfeTableState.currentStoreFilter = 'todos';
                        _nfeTableState.conferenceStatusFilter = 'todos';
                        _renderNFeOverviewPage(); // Re-renderiza os cards para remover o estado 'active'
                    });
                    _nfeDiagnosticTableContainer.querySelectorAll('.sortable-header').forEach(header => {
                        header.addEventListener('click', () => {
                            const sortKey = header.dataset.sort;
                            if (_nfeTableState.sortColumn === sortKey) {
                                _nfeTableState.sortDirection = _nfeTableState.sortDirection === 'asc' ? 'desc' : 'asc';
                            } else {
                                _nfeTableState.sortColumn = sortKey;
                                _nfeTableState.sortDirection = 'asc';
                            }
                            _renderNFeDiagnosticTable(storeFilter);
                        });
                    });
                    // Adiciona eventos aos botões "Enviar por Email"
                    filteredNFe.forEach(nfe => {
                        const btnId = `send-nfe-email-${nfe.numero_da_nota}`;
                        const btn = _nfeDiagnosticTableContainer.querySelector(`#${btnId}`);
                        if (btn) {
                            btn.addEventListener('click', () => {
                                sendNFeByEmail({
                                    to: nfe.email_do_cliente || '',
                                    clientName: nfe.nome_do_cliente || 'Cliente',
                                    nfNumber: nfe.numero_da_nota || 'N/A',
                                    nfLink: nfe.link_danfe || '#'
                                });
                            });
                        }
                    });
                }
            }




            /**
             * NOVO: Vincula os eventos dos botões do modal de ajuste de estoque.
             */
            function _bindStockAdjustmentModalEvents() {
                if (_closeStockAdjustmentModalBtn) {
                    _closeStockAdjustmentModalBtn.addEventListener('click', () => _stockAdjustmentModal.classList.add('hidden'));
                }
                if (_cancelStockAdjustmentBtn) {
                    _cancelStockAdjustmentBtn.addEventListener('click', () => _stockAdjustmentModal.classList.add('hidden'));
                }
                if (_confirmStockAdjustmentBtn) {
                    _confirmStockAdjustmentBtn.addEventListener('click', _saveStockAdjustment);
                }
            }

            /**
             * NOVO: Vincula os eventos dos botões do modal de edição de nome do produto.
             */
            function _bindProductNameEditModalEvents() {
                if (_closeProductNameEditModalBtn) {
                    _closeProductNameEditModalBtn.addEventListener('click', () => _productNameEditModal.classList.add('hidden'));
                }
                if (_cancelProductNameEditBtn) {
                    _cancelProductNameEditBtn.addEventListener('click', () => _productNameEditModal.classList.add('hidden'));
                }
                if (_confirmProductNameEditBtn) {
                    _confirmProductNameEditBtn.addEventListener('click', _saveProductNameEdit);
                }
            }

            /**
             * NOVO: Abre o modal para editar o nome (descrição) do produto.
             */
            function _openProductNameEditModal(productId) {
                const product = _allProducts.find(p => String(p.id) === String(productId));
                if (!product) {
                    _showMessageModal("Erro", "Produto não encontrado para editar o nome.");
                    return;
                }

                if (_productNameEditModal) {
                    _productNameEditModal.dataset.productId = product.id;
                    _productNameEditModal.dataset.codigo = product.codigo;
                    if (_productNameEditInfo) _productNameEditInfo.innerHTML = `Editando descrição do produto código: <b>${product.codigo}</b>`;
                    if (_productNameEditInput) _productNameEditInput.value = product.descricao;
                    
                    // Reseta estados de feedback
                    if (_productNameEditLoading) _productNameEditLoading.classList.add('hidden');
                    if (_productNameEditSuccess) _productNameEditSuccess.classList.add('hidden');
                    if (_confirmProductNameEditBtn) _confirmProductNameEditBtn.disabled = false;
                    
                    _productNameEditModal.classList.remove('hidden');
                    if (_productNameEditInput) _productNameEditInput.focus();
                }
            }

            /**
             * NOVO: Salva a alteração do nome do produto no backend.
             */
            async function _saveProductNameEdit() {
                const productId = _productNameEditModal.dataset.productId;
                const codigo = _productNameEditModal.dataset.codigo;
                const novoNome = _productNameEditInput.value.trim();

                if (!novoNome) {
                    _showMessageModal("Campo Vazio", "Por favor, digite um nome para o produto.");
                    return;
                }

                const product = _allProducts.find(p => String(p.id) === String(productId));
                if (novoNome === product.descricao) {
                    _productNameEditModal.classList.add('hidden');
                    return;
                }

                // UI Feedback
                _confirmProductNameEditBtn.disabled = true;
                _productNameEditLoading.classList.remove('hidden');

                try {
                    const response = await fetch(`${API_BASE_URL}/produtos/${productId}`, {
                        method: 'PUT',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ nome: novoNome, codigo: codigo })
                    });

                    if (!response.ok) {
                        const errorData = await response.json();
                        throw new Error(errorData.message || errorData.error || "Erro ao atualizar nome do produto.");
                    }

                    // Atualiza localmente o objeto _allProducts imediatamente
                    if (product) product.descricao = novoNome;

                    // Atualiza a interface se o módulo PesquisarProduto estiver ativo
                    if (typeof PesquisarProduto !== 'undefined') {
                        PesquisarProduto.updateProductNameDisplay(productId, novoNome);
                    }

                    // Feedback de Sucesso
                    _productNameEditLoading.classList.remove('hidden');
                    _productNameEditSuccess.classList.remove('hidden');

                    // Fecha o modal após um pequeno delay para o usuário ver o sucesso
                    setTimeout(() => {
                        _productNameEditModal.classList.add('hidden');
                        // O Firestore Sync chegará em seguida, mas a UI já está atualizada.
                    }, 1500);

                } catch (error) {
                    console.error("[App] Erro ao editar nome:", error);
                    _productNameEditLoading.classList.remove('hidden');
                    _confirmProductNameEditBtn.disabled = false;
                    _showMessageModal("Erro na Atualização", `Falha ao atualizar nome: ${error.message}`);
                }
            }


            /**
             * NOVO: Configura os campos de busca para terem um botão de limpar ("X").
             */
            function _setupClearableInputs() {
                const inputsToSetup = [
                    { input: _globalSearchInput, clearBtn: _clearGlobalSearchBtn },
                    { input: _ordersSearchInput, clearBtn: _clearOrdersSearchBtn }
                ];

                inputsToSetup.forEach(({ input, clearBtn }) => {
                    if (!input || !clearBtn) return;

                    input.addEventListener('input', () => {
                        clearBtn.classList.toggle('hidden', input.value === '');
                    });

                    clearBtn.addEventListener('click', () => {
                        input.value = '';
                        clearBtn.classList.add('hidden');
                        // Dispara o evento 'input' para que a lógica de filtro/busca seja acionada
                        input.dispatchEvent(new Event('input', { bubbles: true }));
                        input.focus();
                    });

                    // Garante que o botão esteja no estado correto ao carregar a página
                    clearBtn.classList.toggle('hidden', input.value === '');
                });
            }


            function _bindEvents() {
                const debouncedApplyGlobalFilters = debounce(_applyGlobalFilters, 300);
                const debouncedRenderConsolidatedOrdersTable = debounce(_renderConsolidatedOrdersTable, 300);

                if (_navPesquisar) _navPesquisar.addEventListener('click', (e) => { e.preventDefault(); _showPage('pesquisar'); });
                if (_navEstoque) _navEstoque.addEventListener('click', (e) => { e.preventDefault(); _showPage('estoque'); });
                if (_navGerenciarSaida) _navGerenciarSaida.addEventListener('click', (e) => { e.preventDefault(); _showPage('gerenciar-saida'); });
                if (_navGerenciarProdutos) _navGerenciarProdutos.addEventListener('click', (e) => { e.preventDefault(); _showPage('gerenciar-produtos'); }); // NOVO
                if (_navGerenciarPedidos) _navGerenciarPedidos.addEventListener('click', (e) => { e.preventDefault(); _showPage('gerenciar-pedidos'); });
                if (_navGerenciarGarantia) _navGerenciarGarantia.addEventListener('click', (e) => { e.preventDefault(); _showPage('gerenciar-garantia'); });
                if (_btnCardGerenciarEntrada) _btnCardGerenciarEntrada.addEventListener('click', (e) => { e.preventDefault(); _showPage('estoque'); }); // NOVO
                if (_btnCardGerenciarSaida) _btnCardGerenciarSaida.addEventListener('click', (e) => { e.preventDefault(); _showPage('gerenciar-saida'); }); // NOVO
                if (_navGerenciarPedidos) _navGerenciarPedidos.addEventListener('click', (e) => { e.preventDefault(); _showPage('gerenciar-pedidos'); });
                if (_navDashboards) _navDashboards.addEventListener('click', (e) => { e.preventDefault(); _showPage('dashboards'); });
                if (_viewRequisitionsBtn) _viewRequisitionsBtn.addEventListener('click', (e) => { e.preventDefault(); _showPage('overview-requisitions'); });
                if (_requisitionBackBtn) _requisitionBackBtn.addEventListener('click', () => _showPage('estoque'));
                
                if (_generateCatalogBtn) {
                    _generateCatalogBtn.addEventListener('click', () => {
                        if (typeof PesquisarProduto !== 'undefined' && PesquisarProduto.generateCatalog) {
                            PesquisarProduto.generateCatalog();
                        }
                    });
                }
                
                if (_closeVirtualCatalogBtn) {
                    _closeVirtualCatalogBtn.addEventListener('click', () => {
                        if (_virtualCatalogModal) _virtualCatalogModal.classList.add('hidden');
                    });
                }

                if (_printVirtualCatalogBtn) {
                    _printVirtualCatalogBtn.addEventListener('click', () => {
                        window.print();
                    });
                }

                if (_refreshButton) _refreshButton.addEventListener('click', _fetchData);
                if (_globalSearchInput) _globalSearchInput.addEventListener('input', debouncedApplyGlobalFilters);
                if (_globalCategoryCheckboxesContainer) _globalCategoryCheckboxesContainer.addEventListener('change', _applyGlobalFilters);
                if (_globalFilterButton) _globalFilterButton.addEventListener('click', (e) => { e.stopPropagation(); _globalFilterDropdown.classList.toggle('hidden'); });
                if (_navAtendimento) {
                    _navAtendimento.addEventListener('click', (e) => {
                        e.preventDefault();
                        _showPage('atendimento'); // <--- Apenas mostre a "página"
                    });
                }
                if (_navTransportadoras) {
                    _navTransportadoras.addEventListener('click', (e) => {
                        e.preventDefault();
                        if (typeof TransportadorasApp !== 'undefined' && TransportadorasApp.openModal) {
                            TransportadorasApp.openModal();
                        }
                    });
                }
                const transportadorasActionBtn = document.getElementById('transportadoras-action-btn');
                if (transportadorasActionBtn) {
                    transportadorasActionBtn.addEventListener('click', () => {
                        if (typeof TransportadorasApp !== 'undefined' && TransportadorasApp.openModal) {
                            TransportadorasApp.openModal();
                        }
                    });
                }
                const _closeOrderObservation = () => {
                    if (_orderObservationModal) {
                        _orderObservationModal.classList.add('hidden');
                        _orderObservationModal.style.display = 'none';
                    }
                };
                if (_cancelOrderObservationBtn) {
                    _cancelOrderObservationBtn.addEventListener('click', _closeOrderObservation);
                }
                const closeOrderObsX = document.getElementById('close-order-observation-modal-x');
                if (closeOrderObsX) {
                    closeOrderObsX.addEventListener('click', _closeOrderObservation);
                }
                if (_orderObservationModal) {
                    _orderObservationModal.addEventListener('click', (e) => {
                        if (e.target === _orderObservationModal) {
                            _closeOrderObservation();
                        }
                    });
                }
                if (_orderObservationTextarea) {
                    _orderObservationTextarea.addEventListener('input', _updateObservationCharCount);
                }
                if (_saveOrderObservationBtn) {
                    _saveOrderObservationBtn.addEventListener('click', _saveOrderObservation);
                }
                if (_sendNfeEmailBtn) {
                    _sendNfeEmailBtn.addEventListener('click', _sendNFeEmailFromObservation);
                }
                
// NOVO: Listeners para o modal de relatório de produtos
if (_openProductReportModalBtn) {
    _openProductReportModalBtn.addEventListener('click', () => {
        if (_productReportModal) _productReportModal.classList.remove('hidden');
    });
}
if (_closeProductReportModalBtn) {
    _closeProductReportModalBtn.addEventListener('click', () => {
        if (_productReportModal) _productReportModal.classList.add('hidden');
    });
}
if (_cancelProductReportBtn) {
    _cancelProductReportBtn.addEventListener('click', () => {
        if (_productReportModal) _productReportModal.classList.add('hidden');
    });
}
if (_generateProductReportBtn) {
    _generateProductReportBtn.addEventListener('click', _generateProductReport);
}






                window.addEventListener('click', (e) => {
                    if (_globalFilterMenuContainer && !_globalFilterMenuContainer.contains(e.target)) _globalFilterDropdown.classList.add('hidden');
                    if (_ordersFilterMenuContainer && !_ordersFilterMenuContainer.contains(e.target)) _ordersFilterDropdown.classList.add('hidden');
                    if (_reportActionsMenuContainer && !_reportActionsMenuContainer.contains(e.target)) _reportActionsDropdown.classList.add('hidden');
                    // CORREÇÃO: Adiciona a lógica para fechar o dropdown de ações da tabela de pedidos ao clicar fora.
                    if (_ordersTableActionsMenuContainer && !_ordersTableActionsMenuContainer.contains(e.target)) _ordersTableActionsDropdown.classList.add('hidden');
                });

                if (_generateReportButton) _generateReportButton.addEventListener('click', _prepareRequisition);
                if (_clearSelectionBtn) _clearSelectionBtn.addEventListener('click', EstoqueApp.clearSelection);
                if (_closeModalBtn) _closeModalBtn.addEventListener('click', () => _orderDetailsModal.classList.add('hidden'));
                if (_viewSaidasBtn) _viewSaidasBtn.addEventListener('click', () => _showPage('overview-saidas'));
                if (_createSaidaBtn) _createSaidaBtn.addEventListener('click', () => SaidaItens.generateReport());
                if (_clearSaidaSelectionBtn) _clearSaidaSelectionBtn.addEventListener('click', () => SaidaItens.clearSelection());
                if (_ordersSearchInput) _ordersSearchInput.addEventListener('input', (e) => {
                    _ordersTableState.searchTerm = e.target.value;
                    debouncedRenderConsolidatedOrdersTable();
                });
                if (_ordersFilterButton) _ordersFilterButton.addEventListener('click', (e) => { e.stopPropagation(); _ordersFilterDropdown.classList.toggle('hidden'); });
                if (_ordersStatusCheckboxesContainer) _ordersStatusCheckboxesContainer.addEventListener('change', (event) => {
                    if (event.target.classList.contains('order-status-checkbox')) {
                        if (event.target.checked) _ordersTableState.statusFilters.add(event.target.value);
                        else _ordersTableState.statusFilters.delete(event.target.value);
                        debouncedRenderConsolidatedOrdersTable();
                    }
                });

                if (_saidaBackBtn) _saidaBackBtn.addEventListener('click', () => _showPage('gerenciar-saida'));
                if (_saidaReportBackBtn) _saidaReportBackBtn.addEventListener('click', () => _showPage('gerenciar-saida'));
                if (_launchSaidaGarantiaBtn) _launchSaidaGarantiaBtn.addEventListener('click', () => SaidaItens.handleLaunchSaida('garantia'));
                if (_launchSaidaFabricaBtn) _launchSaidaFabricaBtn.addEventListener('click', () => SaidaItens.handleLaunchSaida('fabrica'));
                if (_launchSaidaSanaiBtn) _launchSaidaSanaiBtn.addEventListener('click', () => SaidaItens.handleLaunchSaida('sanai'));
                const sanaiListaPedidosBtn = document.getElementById('sanai-lista-pedidos-btn');
                if (sanaiListaPedidosBtn) {
                    sanaiListaPedidosBtn.addEventListener('click', () => {
                        if (typeof SanaiPedidosApp !== 'undefined') {
                            SanaiPedidosApp.openListModal();
                        }
                    });
                }
                if (_ordersTableActionsButton) {
                    _ordersTableActionsButton.addEventListener('click', (e) => {
                        e.stopPropagation();
                        _ordersTableActionsDropdown.classList.toggle('hidden');
                    });
                }
                if (_ordersTableActionPrintGeneric) {
                    _ordersTableActionPrintGeneric.addEventListener('click', (e) => {
                        e.preventDefault();
                        _printOrdersTableDirectly();
                        if (_ordersTableActionsDropdown) _ordersTableActionsDropdown.classList.add('hidden');
                    });
                }
                if (_ordersTableActionPrintList) {
                    _ordersTableActionPrintList.addEventListener('click', (e) => {
                        e.preventDefault();
                        _printOrdersTableDirectly();
                        if (_ordersTableActionsDropdown) _ordersTableActionsDropdown.classList.add('hidden');
                    });
                }
                if (_ordersTableActionPrintSolicitation) {
                    _ordersTableActionPrintSolicitation.addEventListener('click', (e) => {
                        e.preventDefault();
                        _printRequisitionSolicitation('estoque');
                        if (_ordersTableActionsDropdown) _ordersTableActionsDropdown.classList.add('hidden');
                    });
                }
                if (_ordersTableActionPrintGarantia) {
                    _ordersTableActionPrintGarantia.addEventListener('click', (e) => {
                        e.preventDefault();
                        _printRequisitionSolicitation('garantia');
                        if (_ordersTableActionsDropdown) _ordersTableActionsDropdown.classList.add('hidden');
                    });
                }
                if (_ordersTableActionExcel) {
                    _ordersTableActionExcel.addEventListener('click', (e) => { e.preventDefault(); _exportOrdersTableToCSV(); if (_ordersTableActionsDropdown) _ordersTableActionsDropdown.classList.add('hidden'); });
                }

                if (_reportLaunchTerceirosBtn) _reportLaunchTerceirosBtn.addEventListener('click', () => _handleLaunchRequisition('terceiros'));
                if (_reportLaunchFabricaBtn) _reportLaunchFabricaBtn.addEventListener('click', () => _handleLaunchRequisition('fabrica'));
                if (_reportActionsButton) {
                    _reportActionsButton.addEventListener('click', (e) => {
                        e.stopPropagation();
                        _reportActionsDropdown.classList.toggle('hidden');
                    });
                }
                if (_reportActionPrintList) {
                    _reportActionPrintList.addEventListener('click', (e) => {
                        e.preventDefault();
                        _printReportDirectly();
                        if (_reportActionsDropdown) _reportActionsDropdown.classList.add('hidden');
                    });
                }
                if (_reportActionPrintReq) {
                    _reportActionPrintReq.addEventListener('click', (e) => {
                        e.preventDefault();
                        _printReportSolicitation();
                        if (_reportActionsDropdown) _reportActionsDropdown.classList.add('hidden');
                    });
                }
                if (_reportActionExcel) {
                    _reportActionExcel.addEventListener('click', (e) => { e.preventDefault(); _exportReportToCSV(); if (_reportActionsDropdown) _reportActionsDropdown.classList.add('hidden'); });
                }
                if (_reportBackBtn) _reportBackBtn.addEventListener('click', () => _showPage('estoque'));

                if (_messageModalOkBtn) _messageModalOkBtn.addEventListener('click', () => _messageModal.classList.add('hidden'));
                if (_closeMessageModalBtn) _closeMessageModalBtn.addEventListener('click', () => _messageModal.classList.add('hidden'));
                // NOVO: Eventos para o modal de requisição de terceiros
                if (_closeTerceirosReqModalBtn) _closeTerceirosReqModalBtn.addEventListener('click', () => _terceirosRequisitionModal.classList.add('hidden'));
                if (_cancelTerceirosReqBtn) _cancelTerceirosReqBtn.addEventListener('click', () => _terceirosRequisitionModal.classList.add('hidden'));
                if (_confirmTerceirosReqBtn) _confirmTerceirosReqBtn.addEventListener('click', _confirmTerceirosRequisition);
                if (_confirmPrintBtn) _confirmPrintBtn.addEventListener('click', _confirmPrintPreview);
                if (_closeTerceirosOrdersModalBtn) _closeTerceirosOrdersModalBtn.addEventListener('click', () => _terceirosOrdersModal.classList.add('hidden'));
                if (_closeNFeModalBtn) _closeNFeModalBtn.addEventListener('click', () => _nfeDetailsModal.classList.add('hidden'));
                if (_closeBrowserPrintFabricaModalBtn) _closeBrowserPrintFabricaModalBtn.addEventListener('click', () => _browserPrintFabricaModal.classList.add('hidden'));





                // NOVO: Event listeners para o modal de observação de requisição
                if (_cancelRequisitionObservationBtn) {
                    _cancelRequisitionObservationBtn.addEventListener('click', () => {
                        if (_requisitionObservationModal) {
                            _requisitionObservationModal.classList.add('hidden');
                            _requisitionObservationModal.style.display = 'none';
                        }
                    });
                }
                const closeReqObsX = document.getElementById('close-requisition-observation-modal-x');
                if (closeReqObsX) {
                    closeReqObsX.addEventListener('click', () => {
                        if (_requisitionObservationModal) {
                            _requisitionObservationModal.classList.add('hidden');
                            _requisitionObservationModal.style.display = 'none';
                        }
                    });
                }
                if (_requisitionObservationModal) {
                    _requisitionObservationModal.addEventListener('click', (e) => {
                        if (e.target === _requisitionObservationModal) {
                            _requisitionObservationModal.classList.add('hidden');
                            _requisitionObservationModal.style.display = 'none';
                        }
                    });
                }
                if (_requisitionObservationTextarea) {
                    _requisitionObservationTextarea.addEventListener('input', _updateRequisitionObservationCharCount);
                }
                if (_saveRequisitionObservationBtn) {
                    _saveRequisitionObservationBtn.addEventListener('click', _saveRequisitionObservation);
                }

                // Event listeners para o modal de edição de descrição
                const _editDescModal = document.getElementById('edit-description-modal');
                const _closeEditDescBtn = document.getElementById('close-edit-description-modal-btn');
                const _cancelEditDescBtn = document.getElementById('cancel-edit-description-btn');
                const _saveEditDescBtn = document.getElementById('save-edit-description-btn');

                if (_closeEditDescBtn) _closeEditDescBtn.addEventListener('click', () => _editDescModal && _editDescModal.classList.add('hidden'));
                if (_cancelEditDescBtn) _cancelEditDescBtn.addEventListener('click', () => _editDescModal && _editDescModal.classList.add('hidden'));
                if (_saveEditDescBtn) _saveEditDescBtn.addEventListener('click', _saveRequisitionItemDescription);


            }


            function _cacheDomElements() {
                 _pageAtendimento = document.getElementById('page-atendimento');
                _navAtendimento = document.getElementById('nav-atendimento');
                _pagePesquisar = document.getElementById('page-pesquisar-produto');
                _pageEstoque = document.getElementById('page-gerenciar-estoque');
                _pageGerenciarProdutos = document.getElementById('page-gerenciar-produtos'); // NOVO
                _btnCardGerenciarEntrada = document.getElementById('btn-card-gerenciar-entrada'); // NOVO
                _btnCardGerenciarSaida = document.getElementById('btn-card-gerenciar-saida'); // NOVO
                _pageOverviewSaidas = document.getElementById('page-overview-saidas');
                _pageOverviewRequisitions = document.getElementById('page-overview-requisitions');
                _pageSaidaReport = document.getElementById('page-saida-report');
                _pageReport = document.getElementById('page-report');
                _pageGerenciarSaida = document.getElementById('page-gerenciar-saida');
                _pageGerenciarPedidos = document.getElementById('page-gerenciar-pedidos');
                _pageGerenciarGarantia = document.getElementById('page-gerenciar-garantia');
                _pageDashboards = document.getElementById('page-dashboards');
                _navPesquisar = document.getElementById('nav-pesquisar');
                _navEstoque = document.getElementById('nav-estoque'); // Mantido se existir no html original ainda, mas foi substituido
                _navGerenciarSaida = document.getElementById('nav-gerenciar-saida'); // Mantido
                _navGerenciarProdutos = document.getElementById('nav-gerenciar-produtos'); // NOVO
                _navGerenciarPedidos = document.getElementById('nav-gerenciar-pedidos');
                _navGerenciarGarantia = document.getElementById('nav-gerenciar-garantia');
                _navDashboards = document.getElementById('nav-dashboards');
                _navAtendimento = document.getElementById('nav-atendimento');
                _navTransportadoras = document.getElementById('nav-transportadoras');
                _refreshButton = document.getElementById('refresh-button');
                _loadingOverlay = document.getElementById('loading-overlay');
                _globalFilterBar = document.getElementById('global-filter-bar');
                _pedidosFilterBar = document.getElementById('pedidos-filter-bar');
                _dashboardFilterBar = document.getElementById('dashboard-filter-bar');
                _globalSearchInput = document.getElementById('global-search-input');
                _globalFilterButton = document.getElementById('global-filter-button');
                _generateCatalogBtn = document.getElementById('generate-catalog-btn');
                _virtualCatalogModal = document.getElementById('virtual-catalog-modal');
                _closeVirtualCatalogBtn = document.getElementById('close-virtual-catalog-btn');
                _printVirtualCatalogBtn = document.getElementById('print-virtual-catalog-btn');
                _globalFilterDropdown = document.getElementById('global-filter-dropdown');
                _globalCategoryCheckboxesContainer = document.getElementById('global-category-checkboxes');
                _selectedItemsCountDisplay = document.getElementById('selected-items-count');
                _clearSelectionBtn = document.getElementById('clear-selection-btn');
                _generateReportButton = document.getElementById('generate-report-button');
                _saidaActionsContainer = document.getElementById('saida-actions');
                _selectedSaidaItemsCount = document.getElementById('selected-saida-items-count');
                _createSaidaBtn = document.getElementById('create-saida-btn');
                _viewSaidasBtn = document.getElementById('view-saidas-btn');
                _clearSaidaSelectionBtn = document.getElementById('clear-saida-selection-btn');
                _stockActionsContainer = document.getElementById('stock-actions');
                _globalFilterButtonLabel = document.getElementById('global-filter-button-label');
                _globalFilterMenuContainer = document.getElementById('global-filter-menu-container');
                _product_list_container = document.getElementById('product-list-container');
                _product_details_container = document.getElementById('product-details-container');
                _details_placeholder = document.getElementById('details-placeholder');
                _product_details = document.getElementById('product-details');
                _saidaOverviewCards = document.getElementById('saida-overview-cards');
                _requisitionOverviewCardsContainer = document.getElementById('requisition-overview-cards');
                _ordersTableTitle = document.getElementById('orders-table-title');
                _ordersTableContent = document.getElementById('orders-table-content');
                _noOrdersMessage = document.getElementById('no-orders-message');
                _noOrdersMessageModal = document.getElementById('no-orders-message-modal');
                _ordersSearchInput = document.getElementById('orders-search-input');
                // NOVO: Cache dos elementos do menu de ações da tabela de pedidos
                _ordersTableActionsMenuContainer = document.getElementById('orders-table-actions-menu-container');
                _ordersTableActionsButton = document.getElementById('orders-table-actions-button');
                _ordersTableActionsDropdown = document.getElementById('orders-table-actions-dropdown');
                _ordersTableActionPrintGeneric = document.getElementById('orders-table-action-print-generic');
                _ordersTableActionPrintList = document.getElementById('orders-table-action-print-list');
                _ordersTableActionPrintSolicitation = document.getElementById('orders-table-action-print-solicitation');
                _ordersTableActionPrintGarantia = document.getElementById('orders-table-action-print-garantia');
                _ordersTableActionExcel = document.getElementById('orders-table-action-excel');
                _ordersFilterMenuContainer = document.getElementById('orders-filter-menu-container');
                _ordersFilterButton = document.getElementById('orders-filter-button');
                _ordersFilterButtonLabel = document.getElementById('orders-filter-button-label');
                _ordersFilterDropdown = document.getElementById('orders-filter-dropdown');
                _ordersStatusCheckboxesContainer = document.getElementById('orders-status-checkboxes');
                _clearGlobalSearchBtn = document.getElementById('clear-global-search-btn'); // NOVO
                _clearOrdersSearchBtn = document.getElementById('clear-orders-search-btn'); // NOVO
                _noNFeMessageOverview = document.getElementById('no-nfe-message-overview'); // Mantido para a mensagem
                _orderDetailsModal = document.getElementById('order-details-modal');
                _closeModalBtn = document.getElementById('close-order-modal-btn');
                _modalOrderTitle = document.getElementById('modal-order-title');
                _modalOrderContent = document.getElementById('modal-order-content');
                _messageModal = document.getElementById('message-modal');
                _messageModalTitle = document.getElementById('message-modal-title');
                _messageModalContent = document.getElementById('message-modal-content');
                _messageModalOkBtn = document.getElementById('message-modal-ok-btn');
                _closeMessageModalBtn = document.getElementById('close-message-modal-btn');
                _reportActionBar = document.getElementById('report-action-bar');
                _reportLaunchTerceirosBtn = document.getElementById('report-launch-terceiros-btn');
                _reportLaunchFabricaBtn = document.getElementById('report-launch-fabrica-btn');
                _reportBackBtn = document.getElementById('report-back-btn');
                _pageReportContent = document.getElementById('page-report-content');
                _reportActionsMenuContainer = document.getElementById('report-actions-menu-container');
                _reportActionsButton = document.getElementById('report-actions-button');
                _reportActionsDropdown = document.getElementById('report-actions-dropdown');
                _reportActionPrintList = document.getElementById('report-action-print-list');
                _reportActionPrintReq = document.getElementById('report-action-print-req');
                _reportActionExcel = document.getElementById('report-action-excel');
                _printTableModal = document.getElementById('print-table-modal');
                _printModalTitle = document.getElementById('print-modal-title');
                _printModalContent = document.getElementById('print-modal-content');
                _cancelPrintBtn = document.getElementById('cancel-print-btn');
                _printArea = document.getElementById('print-area');
                _confirmPrintBtn = document.getElementById('confirm-print-btn');
                _confirmationModal = document.getElementById('confirmation-modal');
                _confirmationModalTitle = document.getElementById('confirmation-modal-title');
                _confirmationModalContent = document.getElementById('confirmation-modal-content');
                _confirmYesBtn = document.getElementById('confirm-yes-btn');
                _confirmNoBtn = document.getElementById('confirm-no-btn');
                // NOVO: Cache dos elementos do modal de requisição de terceiros
                _terceirosRequisitionModal = document.getElementById('terceiros-requisition-modal');
                _closeTerceirosReqModalBtn = document.getElementById('close-terceiros-req-modal-btn');
                _terceirosReqModalMessage = document.getElementById('terceiros-req-modal-message');
                _terceirosRequisitionCodeInput = document.getElementById('terceiros-requisition-code-input');
                _confirmTerceirosReqBtn = document.getElementById('confirm-terceiros-req-btn');
                _cancelTerceirosReqBtn = document.getElementById('cancel-terceiros-req-btn');
                _terceirosOrdersModal = document.getElementById('terceiros-orders-modal');
                _closeTerceirosOrdersModalBtn = document.getElementById('close-terceiros-orders-modal-btn');
                _nfeDetailsModal = document.getElementById('nfe-details-modal');
                _closeNFeModalBtn = document.getElementById('close-nfe-modal-btn');
                _nfeModalTitle = document.getElementById('nfe-modal-title');
                _printNFeModalTableBtn = document.getElementById('print-nfe-modal-table-btn');
                _nfeModalSearchInput = document.getElementById('nfe-modal-search-input');
                _nfeModalTableContent = document.getElementById('nfe-modal-table-content');
                _noNFeMessageModal = document.getElementById('no-nfe-message-modal');
                _browserPrintFabricaModal = document.getElementById('browser-print-fabrica-modal');
                _browserPrintFabricaContent = document.getElementById('browser-print-fabrica-content');
                _closeBrowserPrintFabricaModalBtn = document.getElementById('close-browser-print-fabrica-modal-btn');
                _customProductTooltip = document.createElement('div');
                // NOVO: Cache dos elementos do modal de observação
                _orderObservationModal = document.getElementById('order-observation-modal');
                _orderObservationModalInfo = document.getElementById('order-observation-modal-info');
                _orderObservationHistory = document.getElementById('order-observation-history');
                _orderObservationTextarea = document.getElementById('order-observation-textarea');
                _saveOrderObservationBtn = document.getElementById('save-order-observation-btn');
                _cancelOrderObservationBtn = document.getElementById('cancel-order-observation-btn');
                _orderObservationCharCount = document.getElementById('order-observation-char-count');
                _sendNfeEmailBtn = document.getElementById('send-nfe-email-btn');
                // NOVO: Cache dos elementos do modal de observação de requisição
                _requisitionObservationModal = document.getElementById('requisition-observation-modal');
                _requisitionObservationModalInfo = document.getElementById('requisition-observation-modal-info');
                _requisitionObservationHistory = document.getElementById('requisition-observation-history');
                _requisitionObservationTextarea = document.getElementById('requisition-observation-textarea');
                _saveRequisitionObservationBtn = document.getElementById('save-requisition-observation-btn');
                _cancelRequisitionObservationBtn = document.getElementById('cancel-requisition-observation-btn');
                _requisitionObservationCharCount = document.getElementById('requisition-observation-char-count');
                _customProductTooltip.id = 'custom-product-tooltip';
                _customProductTooltip.className = 'fixed hidden bg-white p-1 rounded-lg shadow-2xl border border-gray-200 z-[100]';
                _customProductTooltip.style.pointerEvents = 'none'; // Importante para não interferir com outros eventos
                _customProductTooltip.style.transition = 'opacity 0.2s ease-in-out';
                _customProductTooltip.style.opacity = '0';
                _customProductTooltip.style.width = 'max-content'; // Garante que o tooltip se ajuste ao conteúdo
                document.body.appendChild(_customProductTooltip);
                _viewRequisitionsBtn = document.getElementById('view-requisitions-btn');
                _requisitionActionBar = document.getElementById('requisition-action-bar');
                _saidaActionBar = document.getElementById('saida-action-bar');
                _saidaBackBtn = document.getElementById('saida-back-btn');
                _pageSaidaReportContent = document.getElementById('page-saida-report-content');
                _saidaReportActionBar = document.getElementById('saida-report-action-bar');
                _saidaReportBackBtn = document.getElementById('saida-report-back-btn');
                _launchSaidaGarantiaBtn = document.getElementById('launch-saida-garantia-btn');
                _launchSaidaFabricaBtn = document.getElementById('launch-saida-fabrica-btn');
                _launchSaidaSanaiBtn = document.getElementById('launch-saida-sanai-btn');
                _requisitionBackBtn = document.getElementById('requisition-back-btn');
                // NOVO: Cache dos elementos do modal de ajuste de estoque
                _stockAdjustmentModal = document.getElementById('stock-adjustment-modal');
                _closeStockAdjustmentModalBtn = document.getElementById('close-stock-adjustment-modal-btn');
                _stockAdjustmentProductInfo = document.getElementById('stock-adjustment-product-info');
                _stockAdjustmentCurrentStock = document.getElementById('stock-adjustment-current-stock');
                _stockAdjustmentNewQuantity = document.getElementById('stock-adjustment-new-quantity');
                _confirmStockAdjustmentBtn = document.getElementById('confirm-stock-adjustment-btn');
                _cancelStockAdjustmentBtn = document.getElementById('cancel-stock-adjustment-btn');
           // NOVO: Cache dos elementos do modal de relatório de produtos
_openProductReportModalBtn = document.getElementById('open-product-report-modal-btn');
_productReportModal = document.getElementById('product-report-modal');
_closeProductReportModalBtn = document.getElementById('close-product-report-modal-btn');
_cancelProductReportBtn = document.getElementById('cancel-product-report-btn');
_generateProductReportBtn = document.getElementById('generate-product-report-btn');

// NOVO: Cache dos elementos do modal de edição de nome do produto
_productNameEditModal = document.getElementById('product-name-edit-modal');
_closeProductNameEditModalBtn = document.getElementById('close-product-name-edit-modal-btn');
_productNameEditInfo = document.getElementById('product-name-edit-info');
_productNameEditInput = document.getElementById('product-name-edit-input');
_productNameEditLoading = document.getElementById('product-name-edit-loading');
_productNameEditSuccess = document.getElementById('product-name-edit-success');
_cancelProductNameEditBtn = document.getElementById('cancel-product-name-edit-btn');
_confirmProductNameEditBtn = document.getElementById('confirm-product-name-edit-btn');

// NOVO: Cache dos elementos do modal de edição de localização
_productLocationEditModal = document.getElementById('product-location-edit-modal');
_closeProductLocationEditModalBtn = document.getElementById('close-product-location-edit-modal-btn');
_productLocationEditInfo = document.getElementById('product-location-edit-info');
_productLocationEditInput = document.getElementById('product-location-edit-input');
_productLocationEditLoading = document.getElementById('product-location-edit-loading');
_productLocationEditSuccess = document.getElementById('product-location-edit-success');
_cancelProductLocationEditBtn = document.getElementById('cancel-product-location-edit-btn');
_confirmProductLocationEditBtn = document.getElementById('confirm-product-location-edit-btn');

// NOVO: Cache dos elementos do modal de edição de peso
_productWeightEditModal = document.getElementById('product-weight-edit-modal');
_closeProductWeightEditModalBtn = document.getElementById('close-product-weight-edit-modal-btn');
_productWeightEditInfo = document.getElementById('product-weight-edit-info');
_productWeightBrutoInput = document.getElementById('product-weight-bruto-input');
_productWeightLiquidoInput = document.getElementById('product-weight-liquido-input');
_productWeightEditLoading = document.getElementById('product-weight-edit-loading');
_productWeightEditSuccess = document.getElementById('product-weight-edit-success');
_cancelProductWeightEditBtn = document.getElementById('cancel-product-weight-edit-btn');
_confirmProductWeightEditBtn = document.getElementById('confirm-product-weight-edit-btn');

// NOVO: Cache dos elementos do modal de edição de imagem do produto
_productImageEditModal = document.getElementById('product-image-edit-modal');
_closeProductImageEditModalBtn = document.getElementById('close-product-image-edit-modal-btn');
_productImageEditInfo = document.getElementById('product-image-edit-info');
_productImageEditInput = document.getElementById('product-image-edit-input');
_productImageEditLoading = document.getElementById('product-image-edit-loading');
_productImageEditSuccess = document.getElementById('product-image-edit-success');
_cancelProductImageEditBtn = document.getElementById('cancel-product-image-edit-btn');
_confirmProductImageEditBtn = document.getElementById('confirm-product-image-edit-btn');

// NOVO: Cache dos elementos do modal de edição de código do produto
_productCodeEditModal = document.getElementById('product-code-edit-modal');
_closeProductCodeEditModalBtn = document.getElementById('close-product-code-edit-modal-btn');
_productCodeEditInfo = document.getElementById('product-code-edit-info');
_productCodeEditInput = document.getElementById('product-code-edit-input');
_productCodeEditLoading = document.getElementById('product-code-edit-loading');
_productCodeEditSuccess = document.getElementById('product-code-edit-success');
_cancelProductCodeEditBtn = document.getElementById('cancel-product-code-edit-btn');
_confirmProductCodeEditBtn = document.getElementById('confirm-product-code-edit-btn');

// NOVO: Cache dos elementos do modal de edição de preço de custo
_productCostPriceEditModal = document.getElementById('product-cost-price-edit-modal');
_closeProductCostPriceEditModalBtn = document.getElementById('close-product-cost-price-edit-modal-btn');
_productCostPriceEditInfo = document.getElementById('product-cost-price-edit-info');
_productCostPriceEditInput = document.getElementById('product-cost-price-edit-input');
_productCostPriceEditLoading = document.getElementById('product-cost-price-edit-loading');
_productCostPriceEditSuccess = document.getElementById('product-cost-price-edit-success');
_cancelProductCostPriceEditBtn = document.getElementById('cancel-product-cost-price-edit-btn');
_confirmProductCostPriceEditBtn = document.getElementById('confirm-product-cost-price-edit-btn');

// NOVO: Cache dos elementos do modal de edição de preço de venda
_productPriceEditModal = document.getElementById('product-price-edit-modal');
_closeProductPriceEditModalBtn = document.getElementById('close-product-price-edit-modal-btn');
_productPriceEditInfo = document.getElementById('product-price-edit-info');
_productPriceEditInput = document.getElementById('product-price-edit-input');
_productPriceEditLoading = document.getElementById('product-price-edit-loading');
_productPriceEditSuccess = document.getElementById('product-price-edit-success');
_cancelProductPriceEditBtn = document.getElementById('cancel-product-price-edit-btn');
_confirmProductPriceEditBtn = document.getElementById('confirm-product-price-edit-btn');

// NOVO: Cache dos elementos do modal de edição de grupo de tags
_productTagGroupEditModal = document.getElementById('product-tag-group-edit-modal');
_closeProductTagGroupEditModalBtn = document.getElementById('close-product-tag-group-edit-modal-btn');
_productTagGroupEditInfo = document.getElementById('product-tag-group-edit-info');
_productTagGroupEditSelect = document.getElementById('product-tag-group-edit-select');
_productTagGroupEditLoading = document.getElementById('product-tag-group-edit-loading');
_productTagGroupEditSuccess = document.getElementById('product-tag-group-edit-success');
_cancelProductTagGroupEditBtn = document.getElementById('cancel-product-tag-group-edit-btn');
_confirmProductTagGroupEditBtn = document.getElementById('confirm-product-tag-group-edit-btn');
}

/**
* NOVO: Vincula os eventos dos botões do modal de edição de código do produto.
*/
function _bindProductCodeEditModalEvents() {
    if (_closeProductCodeEditModalBtn) {
        _closeProductCodeEditModalBtn.addEventListener('click', () => _productCodeEditModal.classList.add('hidden'));
    }
    if (_cancelProductCodeEditBtn) {
        _cancelProductCodeEditBtn.addEventListener('click', () => _productCodeEditModal.classList.add('hidden'));
    }
    if (_confirmProductCodeEditBtn) {
        _confirmProductCodeEditBtn.addEventListener('click', _saveProductCodeEdit);
    }
}

/**
* NOVO: Vincula os eventos dos botões do modal de edição de peso.
*/
function _bindProductWeightEditModalEvents() {
    if (_closeProductWeightEditModalBtn) {
        _closeProductWeightEditModalBtn.addEventListener('click', () => _productWeightEditModal.classList.add('hidden'));
    }
    if (_cancelProductWeightEditBtn) {
        _cancelProductWeightEditBtn.addEventListener('click', () => _productWeightEditModal.classList.add('hidden'));
    }
    if (_confirmProductWeightEditBtn) {
        _confirmProductWeightEditBtn.addEventListener('click', _saveProductWeightEdit);
    }
}

/**
* NOVO: Abre o modal para editar o código (SKU) do produto.
*/
function _openProductCodeEditModal(productId) {
    const product = _allProducts.find(p => String(p.id) === String(productId));
    if (!product) {
        _showMessageModal("Erro", "Produto não encontrado para editar o código.");
        return;
    }

    if (_productCodeEditModal) {
        _productCodeEditModal.dataset.productId = product.id;
        if (_productCodeEditInfo) _productCodeEditInfo.innerHTML = `Editando código do produto: <b>${product.descricao}</b>`;
        if (_productCodeEditInput) _productCodeEditInput.value = product.codigo || "";

        // Reseta estados de feedback
        if (_productCodeEditLoading) _productCodeEditLoading.classList.add('hidden');
        if (_productCodeEditSuccess) _productCodeEditSuccess.classList.add('hidden');
        if (_confirmProductCodeEditBtn) _confirmProductCodeEditBtn.disabled = false;

        _productCodeEditModal.classList.remove('hidden');
        if (_productCodeEditInput) _productCodeEditInput.focus();
    }
}

/**
* NOVO: Salva a edição da localização (PUT para o backend que atualiza Bling e Planilha)
*/
async function _saveProductLocationEdit() {
    const productId = _productLocationEditModal.dataset.productId;
    const novaLocalizacao = _productLocationEditInput.value.trim();

    if (_productLocationEditLoading) _productLocationEditLoading.classList.remove('hidden');
    if (_productLocationEditSuccess) _productLocationEditSuccess.classList.add('hidden');
    if (_confirmProductLocationEditBtn) _confirmProductLocationEditBtn.disabled = true;

    try {
        const response = await fetch(`${API_URLS.PRODUCTS}/${productId}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ localizacao: novaLocalizacao })
        });

        const data = await response.json();
        if (response.ok) {
            if (_productLocationEditSuccess) _productLocationEditSuccess.classList.remove('hidden');
            if (_productLocationEditLoading) _productLocationEditLoading.classList.add('hidden');
            
            setTimeout(() => {
                _productLocationEditModal.classList.add('hidden');
                if (typeof PesquisarProduto !== 'undefined') {
                    PesquisarProduto.updateProductLocationDisplay(productId, novaLocalizacao);
                }
            }, 1000);
        } else {
            throw new Error(data.error || "Erro desconhecido ao atualizar localização.");
        }
    } catch (error) {
        console.error("[App] Erro ao editar localização:", error);
        if (_productLocationEditLoading) _productLocationEditLoading.classList.add('hidden');
        if (_confirmProductLocationEditBtn) _confirmProductLocationEditBtn.disabled = false;
        _showMessageModal("Erro", "Ocorreu um erro ao atualizar a localização: " + error.message);
    }
}

/**
* NOVO: Salva a edição do peso
*/
async function _saveProductWeightEdit() {
    const productId = _productWeightEditModal.dataset.productId;
    
    const pesoBruto = parseFloat(String(_productWeightBrutoInput.value).replace(',', '.'));
    const pesoLiquido = parseFloat(String(_productWeightLiquidoInput.value).replace(',', '.'));


    if (isNaN(pesoBruto) || isNaN(pesoLiquido) || pesoBruto < 0 || pesoLiquido < 0) {
        _showMessageModal("Aviso", "Por favor, insira valores válidos para o peso.");
        return;
    }

    if (_productWeightEditLoading) _productWeightEditLoading.classList.remove('hidden');
    if (_productWeightEditSuccess) _productWeightEditSuccess.classList.add('hidden');
    if (_confirmProductWeightEditBtn) _confirmProductWeightEditBtn.disabled = true;

    try {
        const response = await fetch(`${API_URLS.PRODUCTS}/${productId}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ peso_bruto: pesoBruto, peso_liquido: pesoLiquido })
        });

        const data = await response.json();
        if (response.ok) {
            if (_productWeightEditSuccess) _productWeightEditSuccess.classList.remove('hidden');
            if (_productWeightEditLoading) _productWeightEditLoading.classList.add('hidden');
            
            setTimeout(() => {
                _productWeightEditModal.classList.add('hidden');
                if (typeof PesquisarProduto !== 'undefined') {
                    PesquisarProduto.updateProductWeightDisplay(productId, pesoBruto, pesoLiquido);
                }
            }, 1000);
        } else {
            throw new Error(data.error || "Erro desconhecido ao atualizar peso.");
        }
    } catch (error) {
        console.error("[App] Erro ao editar peso:", error);
        if (_productWeightEditLoading) _productWeightEditLoading.classList.add('hidden');
        if (_confirmProductWeightEditBtn) _confirmProductWeightEditBtn.disabled = false;
        _showMessageModal("Erro", "Ocorreu um erro ao atualizar o peso: " + error.message);
    }
}

/**
* NOVO: Salva a alteração do código do produto no backend.
*/
async function _saveProductCodeEdit() {
    const productId = _productCodeEditModal.dataset.productId;
    const novoCodigo = _productCodeEditInput.value.trim();

    if (!novoCodigo) {
        _showMessageModal("Campo Vazio", "Por favor, digite um código para o produto.");
        return;
    }

    const product = _allProducts.find(p => String(p.id) === String(productId));
    if (novoCodigo === (product.codigo || "")) {
        _productCodeEditModal.classList.add('hidden');
        return;
    }

    // UI Feedback
    _confirmProductCodeEditBtn.disabled = true;
    _productCodeEditLoading.classList.remove('hidden');

    try {
        const payload = {
            codigo: novoCodigo
        };

        const response = await fetch(`${API_BASE_URL}/produtos/${productId}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });

        if (!response.ok) {
            const errorData = await response.json();
            throw new Error(errorData.message || errorData.error || "Erro ao atualizar código do produto.");
        }

        // Atualiza localmente o objeto _allProducts
        if (product) product.codigo = novoCodigo;

        // Atualiza a interface se o módulo PesquisarProduto estiver ativo
        if (typeof PesquisarProduto !== 'undefined') {
            PesquisarProduto.updateProductCodeDisplay(productId, novoCodigo);
        }

        // Feedback de Sucesso
        _productCodeEditLoading.classList.add('hidden');
        _productCodeEditSuccess.classList.remove('hidden');

        // Fecha o modal após um pequeno delay
        setTimeout(() => {
            _productCodeEditModal.classList.add('hidden');
        }, 1500);

    } catch (error) {
        console.error("[App] Erro ao editar código:", error);
        _productCodeEditLoading.classList.add('hidden');
        _confirmProductCodeEditBtn.disabled = false;
        _showMessageModal("Erro na Atualização", `Falha ao atualizar código: ${error.message}`);
    }
}

/**
* NOVO: Vincula os eventos dos botões do modal de edição de localização do produto.
*/
function _bindProductLocationEditModalEvents() {
if (_closeProductLocationEditModalBtn) {
    _closeProductLocationEditModalBtn.addEventListener('click', () => _productLocationEditModal.classList.add('hidden'));
}
if (_cancelProductLocationEditBtn) {
    _cancelProductLocationEditBtn.addEventListener('click', () => _productLocationEditModal.classList.add('hidden'));
}
if (_confirmProductLocationEditBtn) {
    _confirmProductLocationEditBtn.addEventListener('click', _saveProductLocationEdit);
}
}

/**
* NOVO: Vincula os eventos dos botões do modal de edição de imagem do produto.
*/
function _bindProductImageEditModalEvents() {
    if (_closeProductImageEditModalBtn) {
        _closeProductImageEditModalBtn.addEventListener('click', () => _productImageEditModal.classList.add('hidden'));
    }
    if (_cancelProductImageEditBtn) {
        _cancelProductImageEditBtn.addEventListener('click', () => _productImageEditModal.classList.add('hidden'));
    }
    if (_confirmProductImageEditBtn) {
        _confirmProductImageEditBtn.addEventListener('click', _saveProductImageEdit);
    }
}

/**
* NOVO: Vincula os eventos dos botões do modal de edição de preço de custo do produto.
*/
function _bindProductCostPriceEditModalEvents() {
if (_closeProductCostPriceEditModalBtn) {
    _closeProductCostPriceEditModalBtn.addEventListener('click', () => _productCostPriceEditModal.classList.add('hidden'));
}
if (_cancelProductCostPriceEditBtn) {
    _cancelProductCostPriceEditBtn.addEventListener('click', () => _productCostPriceEditModal.classList.add('hidden'));
}
if (_confirmProductCostPriceEditBtn) {
    _confirmProductCostPriceEditBtn.addEventListener('click', _saveProductCostPriceEdit);
}
}

/**
* NOVO: Vincula os eventos dos botões do modal de edição de preço de venda do produto.
*/
function _bindProductPriceEditModalEvents() {
if (_closeProductPriceEditModalBtn) {
    _closeProductPriceEditModalBtn.addEventListener('click', () => _productPriceEditModal.classList.add('hidden'));
}
if (_cancelProductPriceEditBtn) {
    _cancelProductPriceEditBtn.addEventListener('click', () => _productPriceEditModal.classList.add('hidden'));
}
if (_confirmProductPriceEditBtn) {
    _confirmProductPriceEditBtn.addEventListener('click', _saveProductPriceEdit);
}
}

/**
* NOVO: Abre o modal para editar a localização do produto.
*/
function _openProductLocationEditModal(productId) {
    const product = _allProducts.find(p => String(p.id) === String(productId));
    if (!product) {
        _showMessageModal("Erro", "Produto não encontrado para editar a localização.");
        return;
    }

    if (_productLocationEditModal) {
        _productLocationEditModal.dataset.productId = product.id;
        _productLocationEditModal.dataset.codigo = product.codigo;
        if (_productLocationEditInfo) _productLocationEditInfo.innerHTML = `Editando localização do produto código: <b>${product.codigo}</b>`;
        if (_productLocationEditInput) _productLocationEditInput.value = product.localizacao || "";

        // Reseta estados de feedback
        if (_productLocationEditLoading) _productLocationEditLoading.classList.add('hidden');
        if (_productLocationEditSuccess) _productLocationEditSuccess.classList.add('hidden');
        if (_confirmProductLocationEditBtn) _confirmProductLocationEditBtn.disabled = false;

        _productLocationEditModal.classList.remove('hidden');
        if (_productLocationEditInput) _productLocationEditInput.focus();
    }
}

/**
* NOVO: Abre o modal para editar o peso do produto.
*/

function _formatModalWeightInput(inputEl) {
    if (!inputEl) return;
    
    function formatValue(value) {
        let clean = String(value).replace(/[^0-9]/g, '');
        if (!clean) return '0,000';
        
        let grams = parseInt(clean, 10);
        let valFloat = grams / 1000;
        
        return valFloat.toLocaleString('pt-BR', { minimumFractionDigits: 3, maximumFractionDigits: 3 });
    }
    
    // Removendo os listeners antigos se existirem para não acumular
    const newEl = inputEl.cloneNode(true);
    inputEl.parentNode.replaceChild(newEl, inputEl);
    
    newEl.addEventListener('input', function(e) {
        let val = this.value;
        this.value = formatValue(val);
    });
    
    return newEl; // retorna a nova referência
}

function _openProductWeightEditModal(productId) {
    const product = _allProducts.find(p => String(p.id) === String(productId));
    if (!product) {
        _showMessageModal("Erro", "Produto não encontrado para editar o peso.");
        return;
    }

    if (_productWeightEditModal) {
        _productWeightEditModal.dataset.productId = product.id;
        if (_productWeightEditInfo) _productWeightEditInfo.innerHTML = `Editando peso do produto código: <b>${product.codigo}</b> - ${product.descricao}`;
        
        if (_productWeightBrutoInput) {
            let val = parseFloat(product.pesoBruto || product.metricas?.peso_bruto || 0);
            _productWeightBrutoInput.value = val.toLocaleString('pt-BR', { minimumFractionDigits: 3, maximumFractionDigits: 3 });
            _productWeightBrutoInput = _formatModalWeightInput(_productWeightBrutoInput);
        }
        if (_productWeightLiquidoInput) {
            let val = parseFloat(product.pesoLiq || product.metricas?.peso_liquido || 0);
            _productWeightLiquidoInput.value = val.toLocaleString('pt-BR', { minimumFractionDigits: 3, maximumFractionDigits: 3 });
            _productWeightLiquidoInput = _formatModalWeightInput(_productWeightLiquidoInput);
        }


        if (_productWeightEditLoading) _productWeightEditLoading.classList.add('hidden');
        if (_productWeightEditSuccess) _productWeightEditSuccess.classList.add('hidden');
        if (_confirmProductWeightEditBtn) _confirmProductWeightEditBtn.disabled = false;

        _productWeightEditModal.classList.remove('hidden');
        if (_productWeightBrutoInput) _productWeightBrutoInput.focus();
    }
}

/**
* NOVO: Abre o modal para editar a imagem do produto.
*/
function _openProductImageEditModal(productId) {
    const product = _allProducts.find(p => String(p.id) === String(productId));
    if (!product) {
        _showMessageModal("Erro", "Produto não encontrado para editar a imagem.");
        return;
    }

    if (_productImageEditModal) {
        _productImageEditModal.dataset.productId = product.id;
        _productImageEditModal.dataset.codigo = product.codigo;
        if (_productImageEditInfo) _productImageEditInfo.innerHTML = `Editando imagem do produto código: <b>${product.codigo}</b>`;
        
        let imgUrl = '';
        if (product.url_imagens_externas && product.url_imagens_externas.length > 0) {
            imgUrl = product.url_imagens_externas[0];
        } else if (typeof product.url_imagens_externas === 'string') {
            imgUrl = product.url_imagens_externas;
        } else if (product.imagem) {
            imgUrl = product.imagem;
        }
        if (_productImageEditInput) _productImageEditInput.value = imgUrl;

        // Reseta estados de feedback
        if (_productImageEditLoading) _productImageEditLoading.classList.add('hidden');
        if (_productImageEditSuccess) _productImageEditSuccess.classList.add('hidden');
        if (_confirmProductImageEditBtn) _confirmProductImageEditBtn.disabled = false;

        _productImageEditModal.classList.remove('hidden');
        if (_productImageEditInput) _productImageEditInput.focus();
    }
}

/**
* NOVO: Salva a alteração da localização do produto no backend.
*/
async function _saveProductLocationEdit() {
const productId = _productLocationEditModal.dataset.productId;
const codigo = _productLocationEditModal.dataset.codigo;
const novaLocalizacao = _productLocationEditInput.value.trim();

const product = _allProducts.find(p => String(p.id) === String(productId));
if (novaLocalizacao === (product.localizacao || "")) {
    _productLocationEditModal.classList.add('hidden');
    return;
}

// UI Feedback
_confirmProductLocationEditBtn.disabled = true;
_productLocationEditLoading.classList.remove('hidden');

try {
    // Prepara o payload para atualizar a localização no Bling
    // A API do Bling espera a localização dentro do objeto 'estoque'
    const payload = {
        localizacao: novaLocalizacao,
        codigo: codigo
    };

    const response = await fetch(`${API_BASE_URL}/produtos/${productId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
    });

    if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.message || errorData.error || "Erro ao atualizar localização do produto.");
    }

    // Atualiza localmente o objeto _allProducts
    if (product) product.localizacao = novaLocalizacao;

    // Atualiza a interface se o módulo PesquisarProduto estiver ativo
    if (typeof PesquisarProduto !== 'undefined') {
        PesquisarProduto.updateProductLocationDisplay(productId, novaLocalizacao);
    }

    // Feedback de Sucesso
    _productLocationEditLoading.classList.add('hidden');
    _productLocationEditSuccess.classList.remove('hidden');

    // Fecha o modal após um pequeno delay
    setTimeout(() => {
        _productLocationEditModal.classList.add('hidden');
        // O WebSocket ou a atualização global cuidará do resto
    }, 1500);

} catch (error) {
    console.error("[App] Erro ao editar localização:", error);
    _productLocationEditLoading.classList.add('hidden');
    _confirmProductLocationEditBtn.disabled = false;
    _showMessageModal("Erro na Atualização", `Falha ao atualizar localização: ${error.message}`);
}
}

/**
* NOVO: Salva a alteração da imagem do produto no backend.
*/
async function _saveProductImageEdit() {
    const productId = _productImageEditModal.dataset.productId;
    const codigo = _productImageEditModal.dataset.codigo;
    const novaImagemUrl = _productImageEditInput.value.trim();

    const product = _allProducts.find(p => String(p.id) === String(productId));
    const atualUrl = (product.url_imagens_externas && product.url_imagens_externas.length > 0) ? product.url_imagens_externas[0] : (product.url_imagens_externas || product.imagem || "");
    
    if (novaImagemUrl === atualUrl) {
        _productImageEditModal.classList.add('hidden');
        return;
    }

    // UI Feedback
    _confirmProductImageEditBtn.disabled = true;
    _productImageEditLoading.classList.remove('hidden');

    // Validação básica da imagem antes de enviar
    if (novaImagemUrl) {
        try {
            await new Promise((resolve, reject) => {
                const img = new Image();
                img.onload = () => resolve(true);
                img.onerror = () => reject(new Error("A URL informada não contém uma imagem válida ou o acesso foi negado (AccessDenied)."));
                img.src = novaImagemUrl;
            });
        } catch (e) {
            _productImageEditLoading.classList.add('hidden');
            _confirmProductImageEditBtn.disabled = false;
            _showMessageModal("Erro de Imagem", e.message);
            return;
        }
    }

    try {
        const payload = {
            imagem_url: novaImagemUrl,
            codigo: codigo
        };

        const response = await fetch(`${API_BASE_URL}/produtos/${productId}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });

        if (!response.ok) {
            const errorData = await response.json();
            throw new Error(errorData.message || errorData.error || "Erro ao atualizar imagem do produto.");
        }

        // Atualiza localmente o objeto _allProducts
        if (product) {
            product.url_imagens_externas = novaImagemUrl ? [novaImagemUrl] : [];
        }

        // Feedback de Sucesso
        _productImageEditLoading.classList.add('hidden');
        _productImageEditSuccess.classList.remove('hidden');

        // Fecha o modal após um pequeno delay
        setTimeout(() => {
            _productImageEditModal.classList.add('hidden');
            // Re-render the UI
            if (typeof PesquisarProduto !== 'undefined' && String(PesquisarProduto.getSelectedProductId()) === String(productId)) {
                PesquisarProduto.renderDetails(product);
            }
            
            // Re-renderiza a lista da esquerda (miniatura da imagem) aplicando o filtro atual
            _applyGlobalFilters();
        }, 1500);

    } catch (error) {
        console.error("[App] Erro ao editar imagem:", error);
        _productImageEditLoading.classList.add('hidden');
        _confirmProductImageEditBtn.disabled = false;
        _showMessageModal("Erro na Atualização", `Falha ao atualizar imagem: ${error.message}`);
    }
}

/**
* NOVO: Abre o modal para editar o preço de custo do produto.
*/
function _openProductCostPriceEditModal(productId) {
const product = _allProducts.find(p => String(p.id) === String(productId));
if (!product) {
    _showMessageModal("Erro", "Produto não encontrado para editar o preço de custo.");
    return;
}

if (_productCostPriceEditModal) {
    _productCostPriceEditModal.dataset.productId = product.id;
    if (_productCostPriceEditInfo) _productCostPriceEditInfo.innerHTML = `Editando preço de custo do produto: <b>${product.descricao}</b>`;
    if (_productCostPriceEditInput) _productCostPriceEditInput.value = product.preco_de_custo || 0;

    // Reseta estados de feedback
    if (_productCostPriceEditLoading) _productCostPriceEditLoading.classList.add('hidden');
    if (_productCostPriceEditSuccess) _productCostPriceEditSuccess.classList.add('hidden');
    if (_confirmProductCostPriceEditBtn) _confirmProductCostPriceEditBtn.disabled = false;

    _productCostPriceEditModal.classList.remove('hidden');
    if (_productCostPriceEditInput) _productCostPriceEditInput.focus();
}
}

/**
* NOVO: Salva a alteração do preço de custo do produto no backend.
*/
async function _saveProductCostPriceEdit() {
const productId = _productCostPriceEditModal.dataset.productId;
const novoPreco = parseFloat(_productCostPriceEditInput.value);

if (isNaN(novoPreco)) {
    _showMessageModal("Valor Inválido", "Por favor, digite um valor numérico válido para o preço de custo.");
    return;
}

const product = _allProducts.find(p => String(p.id) === String(productId));
if (novoPreco === (product.preco_de_custo || 0)) {
    _productCostPriceEditModal.classList.add('hidden');
    return;
}

// UI Feedback
_confirmProductCostPriceEditBtn.disabled = true;
_productCostPriceEditLoading.classList.remove('hidden');

try {
    const payload = {
        preco_de_custo: novoPreco,
        codigo: product.codigo // Mantém o código atual para satisfazer a validação do backend antigo
    };

    const response = await fetch(`${API_BASE_URL}/produtos/${productId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
    });

    if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.message || errorData.error || "Erro ao atualizar preço de custo do produto.");
    }

    // Atualiza localmente o objeto _allProducts
    if (product) product.preco_de_custo = novoPreco;

    // Atualiza a interface se o módulo PesquisarProduto estiver ativo
    if (typeof PesquisarProduto !== 'undefined') {
        PesquisarProduto.updateProductCostPriceDisplay(productId, novoPreco);
    }

    // Feedback de Sucesso
    _productCostPriceEditLoading.classList.add('hidden');
    _productCostPriceEditSuccess.classList.remove('hidden');

    // Fecha o modal após um pequeno delay
    setTimeout(() => {
        _productCostPriceEditModal.classList.add('hidden');
    }, 1500);

} catch (error) {
    console.error("[App] Erro ao editar preço de custo:", error);
    _productCostPriceEditLoading.classList.add('hidden');
    _confirmProductCostPriceEditBtn.disabled = false;
    _showMessageModal("Erro na Atualização", `Falha ao atualizar preço de custo: ${error.message}`);
}
}

/**
* NOVO: Abre o modal para editar o preço de venda do produto.
*/
function _openProductPriceEditModal(productId) {
const product = _allProducts.find(p => String(p.id) === String(productId));
if (!product) {
    _showMessageModal("Erro", "Produto não encontrado para editar o preço de venda.");
    return;
}

if (_productPriceEditModal) {
    _productPriceEditModal.dataset.productId = product.id;
    if (_productPriceEditInfo) _productPriceEditInfo.innerHTML = `Editando preço do produto: <b>${product.descricao}</b>`;
    if (_productPriceEditInput) _productPriceEditInput.value = product.preco || 0;

    // Reseta estados de feedback
    if (_productPriceEditLoading) _productPriceEditLoading.classList.add('hidden');
    if (_productPriceEditSuccess) _productPriceEditSuccess.classList.add('hidden');
    if (_confirmProductPriceEditBtn) _confirmProductPriceEditBtn.disabled = false;

    _productPriceEditModal.classList.remove('hidden');
    if (_productPriceEditInput) _productPriceEditInput.focus();
}
}

/**
* NOVO: Salva a alteração do preço de venda do produto no backend.
*/
async function _saveProductPriceEdit() {
const productId = _productPriceEditModal.dataset.productId;
const novoPreco = parseFloat(_productPriceEditInput.value);

if (isNaN(novoPreco)) {
    _showMessageModal("Valor Inválido", "Por favor, digite um valor numérico válido para o preço.");
    return;
}

const product = _allProducts.find(p => String(p.id) === String(productId));
if (novoPreco === (product.preco || 0)) {
    _productPriceEditModal.classList.add('hidden');
    return;
}

// UI Feedback
_confirmProductPriceEditBtn.disabled = true;
_productPriceEditLoading.classList.remove('hidden');

try {
    const payload = {
        preco: novoPreco,
        codigo: product.codigo // Mantém o código atual para satisfazer a validação do backend antigo
    };

    const response = await fetch(`${API_BASE_URL}/produtos/${productId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
    });

    if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.message || errorData.error || "Erro ao atualizar preço do produto.");
    }

    // Atualiza localmente o objeto _allProducts
    if (product) product.preco = novoPreco;

    // Atualiza a interface se o módulo PesquisarProduto estiver ativo
    if (typeof PesquisarProduto !== 'undefined') {
        PesquisarProduto.updateProductPriceDisplay(productId, novoPreco);
    }

    // Feedback de Sucesso
    _productPriceEditLoading.classList.add('hidden');
    _productPriceEditSuccess.classList.remove('hidden');

    // Fecha o modal após um pequeno delay
    setTimeout(() => {
        _productPriceEditModal.classList.add('hidden');
    }, 1500);

} catch (error) {
    console.error("[App] Erro ao editar preço de venda:", error);
    _productPriceEditLoading.classList.add('hidden');
    _confirmProductPriceEditBtn.disabled = false;
    _showMessageModal("Erro na Atualização", `Falha ao atualizar preço: ${error.message}`);
}
}



// Mapa fixo dos IDs reais dos campos customizados do Bling e do Sheets
const _TAG_GROUP_OPTIONS = [
    { id: 296703145, descricao: 'Estoque - Consumo' },
    { id: 295570389, descricao: 'Estoque - Fábrica' },
    { id: 295570388, descricao: 'Estoque - Terceiros' },
    { id: 295570391, descricao: 'Serviço' },
    { id: 295570390, descricao: 'Sob Demanda - Fábrica' },
];

function _bindProductTagGroupEditModalEvents() {
    if (_closeProductTagGroupEditModalBtn) {
        _closeProductTagGroupEditModalBtn.addEventListener('click', () => _productTagGroupEditModal.classList.add('hidden'));
    }
    if (_cancelProductTagGroupEditBtn) {
        _cancelProductTagGroupEditBtn.addEventListener('click', () => _productTagGroupEditModal.classList.add('hidden'));
    }
    if (_confirmProductTagGroupEditBtn) {
        _confirmProductTagGroupEditBtn.addEventListener('click', _saveProductTagGroupEdit);
    }
}

function _openProductTagGroupEditModal(productId) {
    const product = _allProducts.find(p => String(p.id) === String(productId));
    if (!product) {
        _showMessageModal('Erro', 'Produto não encontrado para editar o grupo de tags.');
        return;
    }

    if (!_productTagGroupEditModal) return;

    _productTagGroupEditModal.dataset.productId = product.id;

    if (_productTagGroupEditInfo) {
        _productTagGroupEditInfo.innerHTML = `Editando grupo de tags do produto: <b>${product.descricao}</b>`;
    }

    // Popular o select com as opções disponíveis
    if (_productTagGroupEditSelect) {
        const currentTag = (product.grupo_de_tags_tags || [])[0] || '';
        _productTagGroupEditSelect.innerHTML = `<option value="">— Sem grupo —</option>` +
            _TAG_GROUP_OPTIONS.map(opt => {
                const selected = opt.descricao.toLowerCase() === currentTag.toLowerCase() ? 'selected' : '';
                return `<option value="${opt.id}" ${selected}>${opt.descricao}</option>`;
            }).join('');
    }

    // Reseta estados de feedback
    if (_productTagGroupEditLoading) _productTagGroupEditLoading.classList.add('hidden');
    if (_productTagGroupEditSuccess) _productTagGroupEditSuccess.classList.add('hidden');
    if (_confirmProductTagGroupEditBtn) _confirmProductTagGroupEditBtn.disabled = false;

    _productTagGroupEditModal.classList.remove('hidden');
    if (_productTagGroupEditSelect) _productTagGroupEditSelect.focus();
}

async function _saveProductTagGroupEdit() {
    const productId = _productTagGroupEditModal.dataset.productId;
    const selectedId = _productTagGroupEditSelect.value;
    const selectedLabel = selectedId
        ? (_TAG_GROUP_OPTIONS.find(o => String(o.id) === String(selectedId))?.descricao || '')
        : '';

    const product = _allProducts.find(p => String(p.id) === String(productId));
    const currentTag = (product?.grupo_de_tags_tags || [])[0] || '';

    // Verifica se mudou algo
    if (selectedLabel.toLowerCase() === currentTag.toLowerCase()) {
        _productTagGroupEditModal.classList.add('hidden');
        return;
    }

    // UI Feedback
    _confirmProductTagGroupEditBtn.disabled = true;
    _productTagGroupEditLoading.classList.remove('hidden');

    try {
        const payload = {
            grupo_tag_id: selectedId ? parseInt(selectedId) : null,
            codigo: product.codigo
        };

        const API_BASE_URL = "https://bling-proxy-api-255108547424.southamerica-east1.run.app";
        const response = await fetch(`${API_BASE_URL}/produtos/${productId}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });

        if (!response.ok) {
            const errorData = await response.json();
            throw new Error(errorData.message || errorData.error || 'Erro ao atualizar grupo de tags.');
        }

        // Atualiza localmente
        if (product) {
            product.grupo_de_tags_tags = selectedLabel ? [selectedLabel] : [];
        }

        // Atualiza o display no módulo PesquisarProduto
        if (typeof PesquisarProduto !== 'undefined' && PesquisarProduto.updateProductTagGroupDisplay) {
            PesquisarProduto.updateProductTagGroupDisplay(productId, selectedLabel || 'N/A');
        }

        // Re-renderiza contadores de categorias e re-aplica os filtros globais imediatamente
        _renderCategoryFilters();
        _applyGlobalFilters();

        // Feedback de Sucesso
        _productTagGroupEditLoading.classList.add('hidden');
        _productTagGroupEditSuccess.classList.remove('hidden');

        setTimeout(() => {
            _productTagGroupEditModal.classList.add('hidden');
        }, 1500);

    } catch (error) {
        console.error('[App] Erro ao editar grupo de tags:', error);
        _productTagGroupEditLoading.classList.add('hidden');
        _confirmProductTagGroupEditBtn.disabled = false;
        _showMessageModal('Erro na Atualização', `Falha ao atualizar grupo de tags: ${error.message}`);
    }
}

            return {
                /**
                 * Inicializa a aplicação.
                 */
                init: function () {
                    if (_isInitialized) {
                        console.log('[App] init: Aplicação já inicializada. Ignorando.');
                        return;
                    }
                    console.log('[App] init: Aplicação inicializando...');
                    _initFirestoreSync(); // NOVO: Inicia a sincronização via Firestore Sync
                    _initNotifications(); // NOVO: Inicializa sino de notificações
                    if (typeof UpdateChecker !== 'undefined' && UpdateChecker.init) {
                        UpdateChecker.init();
                    }
                    _cacheDomElements();
                    _setupClearableInputs();
                    _bindEvents();
                    _isInitialized = true;
                    // NOVO: Inicializa o módulo de Atendimento com as configurações necessárias
                    if (typeof Atendimento !== 'undefined') {
                        Atendimento.init({
                            apiUrls: API_URLS,
                            showMessageModal: _showMessageModal
                        });
                    }

                    // NOVO: Inicializa o módulo de Dashboard


                    // NOVO: Inicializa o módulo da Loja Integrada
                    if (typeof LojaIntegradaApp !== 'undefined') {
                        LojaIntegradaApp.init({ apiUrls: API_URLS });
                    }


                    _bindStockAdjustmentModalEvents(); // NOVO
                    _bindProductNameEditModalEvents(); // NOVO
                    _bindProductLocationEditModalEvents(); // NOVO
                    _bindProductWeightEditModalEvents(); // NOVO
                    _bindProductImageEditModalEvents(); // NOVO
                    _bindProductCodeEditModalEvents(); // NOVO
                    _bindProductCostPriceEditModalEvents(); // NOVO
                    _bindProductPriceEditModalEvents(); // NOVO
                    _bindProductTagGroupEditModalEvents(); // NOVO
                    if (typeof SaidaItens !== 'undefined') {
                        SaidaItens.init({
                            allProducts: _allProducts,
                            allSaidasGarantia: _allSaidasGarantia,
                            allSaidasFabrica: _allSaidasFabrica,
                            allSaidasSanai: _allSaidasSanai,
                            selectedSaidaItems: _selectedSaidaItems,
                            saidaReportQuantities: _saidaReportQuantities,
                            apiUrls: API_URLS,
                            dom: {
                                pageGerenciarSaida: _pageGerenciarSaida,
                                pageSaidaReport: _pageSaidaReportContent,
                                selectedSaidaItemsCount: _selectedSaidaItemsCount,
                                createSaidaBtn: _createSaidaBtn,
                                clearSaidaSelectionBtn: _clearSaidaSelectionBtn,
                                launchSaidaGarantiaBtn: _launchSaidaGarantiaBtn,
                                launchSaidaFabricaBtn: _launchSaidaFabricaBtn,
                                launchSaidaSanaiBtn: _launchSaidaSanaiBtn,
                            },
                            utils: {
                                applyGlobalFilters: _applyGlobalFilters,
                                showProductTooltip: _showProductTooltip,
                                hideProductTooltip: _hideProductTooltip,
                                showMessageModal: _showMessageModal,
                                showConfirmationModal: _showConfirmationModal,
                                showPage: _showPage,
                                parsePtBrDate: _parsePtBrDate,
                                toggleLoading: (isLoading, message = 'Aguarde...') => {
                                    _loadingOverlay.classList.toggle('hidden', !isLoading);
                                    if (isLoading) {
                                        const p = _loadingOverlay.querySelector('p');
                                        if (p) p.textContent = message;
                                        const detailsBox = _loadingOverlay.querySelector('.bg-gray-900');
                                        if (detailsBox) detailsBox.classList.toggle('hidden', message !== 'Atualizando dados...');
                                    }
                                },
                                renderSaidaOverviewPage: _renderSaidaOverviewPage
                            }
                        });
                    }
                    if (typeof SanaiPedidosApp !== 'undefined') {
                        SanaiPedidosApp.init({
                            allProducts: _allProducts,
                            allSaidasSanai: _allSaidasSanai
                        });
                    }


                    if (typeof EstoqueApp !== 'undefined') {
                        EstoqueApp.init({
                            allProducts: _allProducts,
                            allOrdersTerceiros: _allOrdersTerceiros,
                            allOrdersFabrica: _allOrdersFabrica,
                            selectedStockItems: _selectedStockItems, // Importante: compartilhe o Set de itens selecionados
                            dom: {
                                pageEstoque: _pageEstoque,
                                selectedItemsCountDisplay: _selectedItemsCountDisplay,
                                generateReportButton: _generateReportButton,
                                clearSelectionBtn: _clearSelectionBtn
                            },
                            utils: {
                                showProductTooltip: _showProductTooltip,
                                hideProductTooltip: _hideProductTooltip,
                                applyGlobalFilters: _applyGlobalFilters,
                                showPage: _showPage
                            }
                        });
                    }


                    const API_BASE_URL = "https://bling-proxy-api-255108547424.southamerica-east1.run.app";
                    if (typeof PesquisarProduto !== 'undefined') {
                        PesquisarProduto.init({
                            API_BASE_URL: API_BASE_URL,
                            domElements: {
                                product_list_container: _product_list_container,
                                product_details_container: _product_details_container,
                                details_placeholder: _details_placeholder,
                                product_details: _product_details,
                            },
                            utilities: {
                                createDetailItem,
                                showProductTooltip: _showProductTooltip,
                                hideProductTooltip: _hideProductTooltip
                            },
                            openStockAdjustmentModal: _openStockAdjustmentModal,
                            openProductNameEditModal: _openProductNameEditModal,
                            openProductLocationEditModal: _openProductLocationEditModal,
                            openProductWeightEditModal: _openProductWeightEditModal,
                            openProductCodeEditModal: _openProductCodeEditModal,
                            openProductCostPriceEditModal: _openProductCostPriceEditModal,
                            openProductPriceEditModal: _openProductPriceEditModal,
                            openProductTagGroupEditModal: _openProductTagGroupEditModal,
                            openProductImageEditModal: _openProductImageEditModal
                        });
                    }
                    else {
                        console.error("Erro: Módulo PesquisarProduto não foi carregado corretamente.");
                        _showMessageModal("Erro de Carregamento", "Não foi possível carregar o módulo de pesquisa de produtos.");
                    }
                    let defaultPage = 'pesquisar';
                    const userInfoString = localStorage.getItem('userInfo');
                    if (userInfoString) {
                        try {
                            const userInfo = JSON.parse(userInfoString);
                            const dashAccess = String(userInfo['acesso (dashboards)'] || '0');
                            if (userInfo['acesso (pesquisar produto)'] === '1') defaultPage = 'pesquisar';
                            else if (dashAccess === '1' || dashAccess.startsWith('1-')) defaultPage = 'dashboards';
                            else if (userInfo['acesso (gerenciar pedidos)'] === '1') defaultPage = 'gerenciar-pedidos';
                            else if (userInfo['acesso (gerenciar garantia)'] === '1') defaultPage = 'gerenciar-garantia';
                            else if (userInfo['acesso (gerenciar entrada)'] === '1' || userInfo['acesso (gerenciar saida)'] === '1') defaultPage = 'gerenciar-produtos';
                            else if (userInfo['acesso (whatsapp)'] === '1') defaultPage = 'atendimento';
                        } catch (e) {}
                    }
                    _showPage(defaultPage);
                    if (typeof AjusteEstoque !== 'undefined') {
                        AjusteEstoque.init({
                            allProducts: _allProducts,
                            apiUrls: API_URLS,
                            utils: {
                                showMessageModal: _showMessageModal,
                                toggleLoading: (isLoading, message = 'Aguarde...') => {
                                    _loadingOverlay.classList.toggle('hidden', !isLoading);
                                    if (isLoading) {
                                        const p = _loadingOverlay.querySelector('p');
                                        if (p) p.textContent = message;
                                        const detailsBox = _loadingOverlay.querySelector('.bg-gray-900');
                                        if (detailsBox) detailsBox.classList.toggle('hidden', message !== 'Atualizando dados...');
                                    }
                                },
                                fetchData: _fetchData
                            }
                        });
                    }
                    _fetchData();
                }
            };
        })();

        // CORREÇÃO: Expõe a função de inicialização diretamente no escopo global
        // para que o auth.js possa encontrá-la assim que o script for parseado.
        window.startApp = App.init;
        try {
            UpdateChecker.init();
        } catch (e) {
            console.warn('[main.js] Erro ao iniciar UpdateChecker na carga:', e);
        } 
