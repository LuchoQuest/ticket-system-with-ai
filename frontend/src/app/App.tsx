import { useState, useEffect, useRef, useCallback } from 'react';
import type { Ticket } from '../shared/types/ticket';
import type { AuthUser } from '../features/auth/types';
import {
  fetchTickets,
  fetchTicketDetails,
  createTicket as apiCreateTicket,
  updateTicket as apiUpdateTicket,
  addComment as apiAddComment
} from '../shared/services/api';
import {
  canManageTickets,
  canViewAudit,
  assignableUsers,
  getStoredUser,
  logout as clearSession,
  roleLabels
} from '../features/auth/service';
import Login from '../features/auth/Login';
import TicketTable from '../features/tickets/TicketTable';
import TicketDetail from '../features/tickets/TicketDetail';
import TicketDetailSkeleton from '../features/tickets/TicketDetailSkeleton';
import KpiPanel from '../features/dashboard/KpiPanel';
import CreateTicketModal from '../features/tickets/CreateTicketModal';
import AuditLogView from '../features/audit/AuditLogView';
import AIAssistant from '../features/assistant/AIAssistant';
import type { AssistantPreparedDraft } from '../features/assistant/AIAssistant';
import Header from '../shared/components/Header';
import Sidebar from '../shared/components/Sidebar';
import Footer from '../shared/components/Footer';
import Toast from '../shared/components/Toast';
import type { ToastType } from '../shared/components/Toast';

const errorMessage = (error: unknown, fallback: string) =>
  error instanceof Error ? error.message : fallback;

export default function App() {
  const [user, setUser] = useState<AuthUser | null>(() => getStoredUser());
  const [activeMenu, setActiveMenu] = useState('dashboard');
  const [activeMenuLabel, setActiveMenuLabel] = useState('Panel Resumen');
  const [statusFilterForTable, setStatusFilterForTable] = useState('All');
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);

  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [selectedTicket, setSelectedTicket] = useState<Ticket | null>(null);
  const [isTicketDetailOpen, setIsTicketDetailOpen] = useState(false);
  const [isTicketDetailLoading, setIsTicketDetailLoading] = useState(false);
  const ticketDetailRequestRef = useRef(0);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [assistantDraft, setAssistantDraft] = useState<AssistantPreparedDraft | null>(null);
  const [assistantDraftVersion, setAssistantDraftVersion] = useState(0);

  const [toastVisible, setToastVisible] = useState(false);
  const [toastMessage, setToastMessage] = useState('');
  const [toastType, setToastType] = useState<ToastType>('success');

  const showToast = useCallback((message: string, type: ToastType = 'success') => {
    setToastMessage(message);
    setToastType(type);
    setToastVisible(true);
  }, []);

  const userCanManageTickets = user ? canManageTickets(user) : false;
  const userCanViewAudit = user ? canViewAudit(user) : false;

  const visibleTickets = user
    ? user.role === 'customer'
      ? tickets.filter(t => t.customer_name === user.name)
      : tickets
    : [];

  const loadTickets = useCallback(async () => {
    try {
      setError(null);
      const data = await fetchTickets();
      setTickets(data);
    } catch (error: unknown) {
      const message = errorMessage(error, 'Error al conectar con el servidor');
      setError(message);
      showToast(message, 'error');
    } finally {
      setIsLoading(false);
    }
  }, [showToast]);

  const loadTicketDetails = async (id: number) => {
    const requestId = ++ticketDetailRequestRef.current;
    setIsTicketDetailOpen(true);
    setIsTicketDetailLoading(true);
    setSelectedTicket(null);

    try {
      const data = await fetchTicketDetails(id);
      if (ticketDetailRequestRef.current === requestId) {
        setSelectedTicket(data);
      }
    } catch {
      if (ticketDetailRequestRef.current === requestId) {
        setIsTicketDetailOpen(false);
        showToast('Error al cargar detalles del ticket', 'error');
      }
    } finally {
      if (ticketDetailRequestRef.current === requestId) {
        setIsTicketDetailLoading(false);
      }
    }
  };

  const closeTicketDetail = () => {
    ticketDetailRequestRef.current += 1;
    setIsTicketDetailOpen(false);
    setIsTicketDetailLoading(false);
    setSelectedTicket(null);
  };

  const handleSendTicketToAssistant = (ticket: Ticket) => {
    if (!ticket.next_step) return;
    setAssistantDraft({
      ticketId: ticket.id,
      text: [
        `Contexto del ticket #${ticket.id} (“${ticket.title}”).`,
        `Paso recomendado: ${ticket.next_step}`,
        'Necesito orientación técnica sobre este paso. No realices cambios administrativos al ticket salvo que te lo pida explícitamente.'
      ].join('\n')
    });
    setAssistantDraftVersion(version => version + 1);
    closeTicketDetail();
    setActiveMenu('ai-assistant');
    setActiveMenuLabel('Asistente IA');
  };

  const handleAssistantDraftConsumed = useCallback(() => {
    setAssistantDraft(null);
  }, []);

  useEffect(() => {
    if (!user) return;
    let active = true;
    fetchTickets()
      .then(data => {
        if (active) {
          setError(null);
          setTickets(data);
        }
      })
      .catch((error: unknown) => {
        if (active) {
          const message = errorMessage(error, 'Error al conectar con el servidor');
          setError(message);
          showToast(message, 'error');
        }
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [user, showToast]);

  const handleLogin = (loggedUser: AuthUser) => {
    setIsLoading(true);
    setUser(loggedUser);
    setActiveMenu('dashboard');
    setActiveMenuLabel('Panel Resumen');
  };

  const handleLogout = () => {
    clearSession();
    setUser(null);
    setTickets([]);
    closeTicketDetail();
    setActiveMenu('dashboard');
    setActiveMenuLabel('Panel Resumen');
  };

  const handleCreateTicketSubmit = async (data: FormData) => {
    const newTicket = await apiCreateTicket(data);
    await loadTickets();
    await loadTicketDetails(newTicket.id);
    showToast('Ticket creado con exito.', 'success');
    return newTicket;
  };

  const handleUpdateTicketFields = async (fields: Partial<Ticket>) => {
    if (!selectedTicket || !userCanManageTickets) return;

    try {
      const updated = await apiUpdateTicket(selectedTicket.id, fields);
      setSelectedTicket(prev => prev ? { ...prev, ...updated } : null);
      await loadTickets();
      showToast('Ticket actualizado correctamente.', 'success');
    } catch {
      showToast('Error al actualizar el ticket', 'error');
    }
  };

  const handleAssignTicket = async (id: number, owner: string) => {
    if (!userCanManageTickets) return;

    try {
      await apiUpdateTicket(id, { owner });
      await loadTickets();
      showToast('Ticket asignado correctamente.', 'success');
    } catch {
      showToast('Error al asignar el ticket', 'error');
    }
  };

  const handleAddCommentSubmit = async (author: string, text: string) => {
    if (!selectedTicket) return;

    try {
      const newComment = await apiAddComment(selectedTicket.id, { author, text });
      setSelectedTicket(prev => {
        if (!prev) return null;
        return {
          ...prev,
          comments: [...(prev.comments || []), newComment]
        };
      });
      showToast('Comentario publicado con exito.', 'success');
    } catch {
      showToast('Error al publicar comentario', 'error');
    }
  };

  const handleSelectMenu = (menuId: string, label: string) => {
    if (menuId === 'auditoria' && !userCanViewAudit) {
      showToast('Solo el administrador puede ver auditoria.', 'info');
      return;
    }

    setActiveMenu(menuId);
    setActiveMenuLabel(label);
    if (menuId === 'tickets') {
      setStatusFilterForTable('All');
    }
  };

  const handleKpiCardClick = (status: string, scope: 'global' | 'mine') => {
    if (scope === 'mine') {
      const menuId = status === 'All' ? 'mis-tickets' : `mis-tickets/${status}`;
      const statusLabels: Record<string, string> = {
        open: 'Abiertos',
        in_progress: 'En Progreso',
        resolved: 'Resueltos'
      };

      setActiveMenu(menuId);
      setActiveMenuLabel(
        status === 'All' ? 'Mis Tickets' : `Mis Tickets — ${statusLabels[status]}`
      );
      return;
    }

    setStatusFilterForTable(status);
    setActiveMenu('tickets');
    setActiveMenuLabel('Ver Tickets');
  };

  if (!user) {
    return <Login onLogin={handleLogin} />;
  }

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col font-sans">
      <Header
        user={user}
        onLogout={handleLogout}
        onNavigateToConfig={() => handleSelectMenu('mis-datos', 'Mis Datos')}
      />

      <Sidebar
        key={activeMenu === 'mis-tickets' || activeMenu.startsWith('mis-tickets/') ? 'my-tickets' : 'main'}
        user={user}
        activeMenu={activeMenu}
        onSelectMenu={handleSelectMenu}
        tickets={visibleTickets}
        isCollapsed={isSidebarCollapsed}
        onToggleCollapse={() => setIsSidebarCollapsed(current => !current)}
      />

      <div
        className={`flex-1 pt-[70px] flex flex-col min-h-screen transition-[padding] duration-300 ${isSidebarCollapsed ? 'pl-[72px]' : 'pl-[260px]'
          }`}
      >
        <main className="flex-1 p-8">
          <header className="mb-6 flex justify-between items-center">
            <div className="text-left">
              <span className="text-xs text-[#EC5D01] font-bold uppercase tracking-wider">Sysdatec Mesa de Ayuda</span>
              <h2 className="text-2xl font-extrabold tracking-tight text-gray-900 mt-0.5">
                {activeMenuLabel}
              </h2>
            </div>
            {error && (
              <span className="text-xs text-red-600 bg-red-50 px-3 py-1.5 rounded border border-red-100 font-semibold">
                {error}
              </span>
            )}
          </header>

          {isLoading ? (
            <div className="flex items-center justify-center h-64">
              <div className="text-gray-500 font-medium">Cargando aplicacion...</div>
            </div>
          ) : (
            <div className="w-full">
              {activeMenu === 'dashboard' && (
                <KpiPanel
                  user={user}
                  canManageTickets={userCanManageTickets}
                  tickets={visibleTickets}
                  isLoading={isLoading}
                  onFilterByStatus={handleKpiCardClick}
                  onCreateTicket={() => setIsCreateModalOpen(true)}
                  onSelectTicket={loadTicketDetails}
                  onAssignTicket={handleAssignTicket}
                  onRefresh={loadTickets}
                />
              )}

              {activeMenu === 'tickets' && (
                <TicketTable
                  userName={user.name}
                  canCreateTicket
                  tickets={visibleTickets}
                  isLoading={isLoading}
                  onSelectTicket={loadTicketDetails}
                  onRefresh={loadTickets}
                  onCreateTicket={() => setIsCreateModalOpen(true)}
                  defaultStatusFilter={statusFilterForTable}
                  showAiSummary={user.role !== 'customer'}
                />
              )}

              {(() => {
                const myBase = visibleTickets.filter(t =>
                  user.role === 'customer'
                    ? t.customer_name === user.name
                    : t.owner === user.name
                );
                const subRoute = activeMenu.replace('mis-tickets', '').replace('/', '');
                const preFilter: { field: 'status' | 'priority'; value: string } | undefined =
                  subRoute === 'open' ? { field: 'status', value: 'open' }
                    : subRoute === 'in_progress' ? { field: 'status', value: 'in_progress' }
                      : subRoute === 'resolved' ? { field: 'status', value: 'resolved' }
                        : subRoute === 'high' ? { field: 'priority', value: 'High' }
                          : subRoute === 'medium' ? { field: 'priority', value: 'Medium' }
                            : subRoute === 'low' ? { field: 'priority', value: 'Low' }
                              : undefined;

                return activeMenu === 'mis-tickets' || activeMenu.startsWith('mis-tickets/') ? (
                  <TicketTable
                    userName={user.name}
                    canCreateTicket
                    tickets={myBase}
                    isLoading={isLoading}
                    onSelectTicket={loadTicketDetails}
                    onRefresh={loadTickets}
                    onCreateTicket={() => setIsCreateModalOpen(true)}
                    defaultStatusFilter="All"
                    myTicketsMode
                    showAiSummary={user.role !== 'customer'}
                    preFilter={preFilter}
                  />
                ) : null;
              })()}

              {activeMenu === 'auditoria' && userCanViewAudit && (
                <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-6">
                  <AuditLogView onSelectTicket={loadTicketDetails} />
                </div>
              )}

              {activeMenu === 'ai-assistant' && (
                <AIAssistant
                  key={assistantDraftVersion}
                  user={user}
                  onRefreshTickets={loadTickets}
                  onSelectTicket={loadTicketDetails}
                  initialDraft={assistantDraft}
                  onDraftConsumed={handleAssistantDraftConsumed}
                />
              )}

              {activeMenu === 'mis-datos' && (
                <div className="bg-white p-8 rounded-lg shadow-sm border border-gray-200 text-left max-w-xl">
                  <h3 className="text-xl font-bold text-gray-800 mb-6 pb-2 border-b border-gray-100">Mis Datos de Sesion</h3>
                  <div className="space-y-4">
                    <div>
                      <label className="block text-xs font-semibold text-gray-400 uppercase tracking-wider">Nombre Completo</label>
                      <p className="text-sm font-bold text-gray-800 mt-1">{user.name}</p>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-gray-400 uppercase tracking-wider">Correo Electronico</label>
                      <p className="text-sm font-bold text-[#F35B04] mt-1">{user.email}</p>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-gray-400 uppercase tracking-wider">Rol de Sistema</label>
                      <p className="text-sm font-bold text-gray-800 mt-1">{roleLabels[user.role]}</p>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-gray-400 uppercase tracking-wider">Estado de Conexion</label>
                      <p className="text-xs font-semibold text-green-700 bg-green-50 px-2 py-0.5 rounded border border-green-200 inline-block mt-1">
                        Conectado - Sesion demo activa
                      </p>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </main>

        <Footer />
      </div>

      <CreateTicketModal
        user={user}
        isOpen={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
        onSubmit={handleCreateTicketSubmit}
      />

      <Toast
        message={toastMessage}
        type={toastType}
        visible={toastVisible}
        onClose={() => setToastVisible(false)}
      />

      {isTicketDetailOpen && (
        <div
          className="fixed inset-0 z-50 overflow-hidden"
          role="dialog"
          aria-modal="true"
          aria-labelledby={selectedTicket ? 'ticket-detail-title' : undefined}
          aria-label={selectedTicket ? undefined : 'Cargando detalles del ticket'}
        >
          <div
            className="absolute inset-0 bg-gray-950/45 backdrop-blur-[2px] transition-opacity cursor-pointer"
            onClick={closeTicketDetail}
          />

          <div className="absolute inset-y-0 right-0 max-w-full flex sm:pl-10">
            <div className="w-screen max-w-[720px] transform transition-all duration-300 ease-out">
              <div className="h-full flex flex-col bg-white shadow-2xl overflow-hidden border-l border-gray-200">
                {isTicketDetailLoading || !selectedTicket ? (
                  <TicketDetailSkeleton onClose={closeTicketDetail} />
                ) : (
                  <TicketDetail
                    user={user}
                    canManageTickets={userCanManageTickets}
                    assignableOwners={assignableUsers.map(assignableUser => assignableUser.name)}
                    ticket={selectedTicket}
                    onUpdateTicket={handleUpdateTicketFields}
                    onAddComment={handleAddCommentSubmit}
                    onSendToAssistant={handleSendTicketToAssistant}
                    onBack={closeTicketDetail}
                  />
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
