import { useState } from 'react';
import type { Ticket } from '../../shared/types/ticket';

interface TicketTableProps {
  userName: string;
  canCreateTicket: boolean;
  tickets: Ticket[];
  isLoading: boolean;
  onSelectTicket: (id: number) => void;
  onRefresh: () => void;
  onCreateTicket: () => void;
  defaultStatusFilter?: string;
  myTicketsMode?: boolean;
  showAiSummary?: boolean;
  preFilter?: { field: 'status' | 'priority'; value: string };
}

export default function TicketTable({
  userName,
  canCreateTicket,
  tickets,
  isLoading,
  onSelectTicket,
  onRefresh,
  onCreateTicket,
  defaultStatusFilter,
  myTicketsMode = false,
  showAiSummary = true,
  preFilter
}: TicketTableProps) {
  const [filterCategory, setFilterCategory] = useState('All');
  const [filterPriority, setFilterPriority] = useState('All');
  const [filterStatus, setFilterStatus] = useState(defaultStatusFilter || 'All');
  const [searchTerm, setSearchTerm] = useState('');

  const filteredTickets = tickets.filter(t => {
    if (preFilter) {
      if (preFilter.field === 'status' && t.status !== preFilter.value) return false;
      if (preFilter.field === 'priority' && t.priority !== preFilter.value) return false;
    }
    if (!preFilter || preFilter.field !== 'status') {
      if (filterStatus !== 'All' && t.status !== filterStatus) return false;
    }
    if (!preFilter || preFilter.field !== 'priority') {
      if (filterPriority !== 'All' && t.priority !== filterPriority) return false;
    }
    if (filterCategory !== 'All' && t.category !== filterCategory) return false;

    if (searchTerm.trim() !== '') {
      const term = searchTerm.toLowerCase();
      const matchName = t.customer_name.toLowerCase().includes(term);
      const matchTitle = t.title.toLowerCase().includes(term);
      const matchSummary = showAiSummary && t.summary
        ? t.summary.toLowerCase().includes(term)
        : false;
      const matchId = String(t.id).includes(term);
      if (!matchName && !matchTitle && !matchSummary && !matchId) return false;
    }
    return true;
  });

  const priorityBadge = (priority: string) => {
    const styles: Record<string, string> = {
      High: 'bg-red-100 text-red-800',
      Medium: 'bg-yellow-100 text-yellow-800',
      Low: 'bg-green-100 text-green-800'
    };
    return styles[priority] || 'bg-gray-100 text-gray-800';
  };

  const statusBadge = (status: string) => {
    const styles: Record<string, string> = {
      open: 'bg-amber-100 text-amber-800',
      in_progress: 'bg-violet-100 text-violet-800',
      resolved: 'bg-emerald-100 text-emerald-800'
    };
    return styles[status] || 'bg-gray-100 text-gray-800';
  };

  const statusLabel = (status: string) => {
    const labels: Record<string, string> = {
      open: 'Abierto',
      in_progress: 'En Progreso',
      resolved: 'Resuelto'
    };
    return labels[status] || status;
  };

  return (
    <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between p-5 border-b border-gray-100 gap-3">
        <div>
          <h2 className="text-lg font-bold text-gray-900 flex items-center gap-2">
            {myTicketsMode ? (
              <>
                Mis Tickets
                <span className="text-xs font-semibold text-[#F35B04] bg-orange-50 border border-orange-100 px-2 py-0.5 rounded-full">
                  {userName}
                </span>
              </>
            ) : 'Bandeja de Tickets'}
          </h2>
          <div className="flex items-center gap-2 mt-0.5 flex-wrap">
            <p className="text-xs text-gray-400">{filteredTickets.length} de {tickets.length} tickets</p>
            {preFilter && (
              <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full border bg-violet-50 text-violet-700 border-violet-100">
                <svg xmlns="http://www.w3.org/2000/svg" width="9" height="9" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
                {preFilter.field === 'status' ? 'Estado' : 'Prioridad'}:&nbsp;
                <span className="font-bold capitalize">{preFilter.value.replace('_', ' ')}</span>
              </span>
            )}
          </div>
        </div>
        <div className="flex gap-2">
          <button
            onClick={onRefresh}
            className="text-sm bg-gray-50 hover:bg-gray-100 text-gray-600 py-2 px-3 rounded-lg border border-gray-200 transition flex items-center gap-1.5 cursor-pointer"
          >
            <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="23 4 23 10 17 10" /><polyline points="1 20 1 14 7 14" />
              <path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15" />
            </svg>
            Refrescar
          </button>
          {canCreateTicket && (
            <button
              onClick={onCreateTicket}
              className="text-sm bg-[#F35B04] hover:bg-[#c2410c] text-white font-semibold py-2 px-4 rounded-lg transition flex items-center gap-1.5 cursor-pointer"
            >
              <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" />
              </svg>
              Nuevo Ticket
            </button>
          )}
        </div>
      </div>

      <div
        className={`grid grid-cols-1 gap-3 px-5 py-3 bg-gray-50/50 border-b border-gray-100 ${
          preFilter ? 'md:grid-cols-3' : 'md:grid-cols-4'
        }`}
      >
        <div>
          <label className="block text-[10px] font-semibold text-gray-400 uppercase tracking-wider mb-1">Buscar</label>
          <div className="relative">
            <input
              type="text"
              placeholder="Cliente, resumen o ID..."
              value={searchTerm}
              onChange={e => setSearchTerm(e.target.value)}
              className="w-full text-sm border border-gray-200 rounded-lg pl-8 pr-3 py-1.5 bg-white focus:ring-1 focus:ring-[#F35B04] focus:border-[#F35B04] focus:outline-none"
            />
            <svg
              className="absolute left-2.5 top-2.5 text-gray-400"
              xmlns="http://www.w3.org/2000/svg"
              width="14"
              height="14"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <circle cx="11" cy="11" r="8"></circle>
              <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
            </svg>
          </div>
        </div>
        <div>
          <label className="block text-[10px] font-semibold text-gray-400 uppercase tracking-wider mb-1">Categoría</label>
          <select
            value={filterCategory}
            onChange={e => setFilterCategory(e.target.value)}
            className="w-full text-sm border border-gray-200 rounded-lg p-1.5 bg-white focus:ring-1 focus:ring-[#F35B04] focus:outline-none h-[34px]"
          >
            <option value="All">Todas</option>
            <option value="Finance">Finance</option>
            <option value="Legal">Legal</option>
            <option value="Procurement">Procurement</option>
            <option value="Operations">Operations</option>
          </select>
        </div>
        {preFilter?.field !== 'priority' && (
          <div>
            <label className="block text-[10px] font-semibold text-gray-400 uppercase tracking-wider mb-1">Prioridad</label>
            <select
              value={filterPriority}
              onChange={e => setFilterPriority(e.target.value)}
              className="w-full text-sm border border-gray-200 rounded-lg p-1.5 bg-white focus:ring-1 focus:ring-[#F35B04] focus:outline-none h-[34px]"
            >
              <option value="All">Todas</option>
              <option value="High">High</option>
              <option value="Medium">Medium</option>
              <option value="Low">Low</option>
            </select>
          </div>
        )}
        {preFilter?.field !== 'status' && (
          <div>
            <label className="block text-[10px] font-semibold text-gray-400 uppercase tracking-wider mb-1">Estado</label>
            <select
              value={filterStatus}
              onChange={e => setFilterStatus(e.target.value)}
              className="w-full text-sm border border-gray-200 rounded-lg p-1.5 bg-white focus:ring-1 focus:ring-[#F35B04] focus:outline-none h-[34px]"
            >
              <option value="All">Todos</option>
              <option value="open">Abierto</option>
              <option value="in_progress">En Progreso</option>
              <option value="resolved">Resuelto</option>
            </select>
          </div>
        )}
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-sm text-left">
          <thead className="text-[10px] text-gray-400 uppercase tracking-wider bg-gray-50/80 border-b border-gray-100">
            <tr>
              <th className="px-5 py-3 font-semibold">ID</th>
              <th className="px-5 py-3 font-semibold">Cliente</th>
              <th className="px-5 py-3 font-semibold">Ticket</th>
              <th className="px-5 py-3 font-semibold">Categoría</th>
              <th className="px-5 py-3 font-semibold">Prioridad</th>
              <th className="px-5 py-3 font-semibold">Estado</th>
              <th className="px-5 py-3 font-semibold">Responsable</th>
              <th className="px-5 py-3 font-semibold">Creado</th>
              <th className="px-5 py-3 font-semibold text-right">Acciones</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-50">
            {isLoading ? (
              Array.from({ length: 5 }).map((_, idx) => (
                <tr key={`skeleton-table-${idx}`} className="animate-pulse">
                  <td className="px-5 py-4"><div className="h-3.5 bg-gray-200 rounded-md w-8"></div></td>
                  <td className="px-5 py-4"><div className="h-3.5 bg-gray-200 rounded-md w-24"></div></td>
                  <td className="px-5 py-4"><div className="h-3.5 bg-gray-200 rounded-md w-48"></div></td>
                  <td className="px-5 py-4"><div className="h-3.5 bg-gray-200 rounded-md w-16"></div></td>
                  <td className="px-5 py-4"><div className="h-3.5 bg-gray-200 rounded-md w-12"></div></td>
                  <td className="px-5 py-4"><div className="h-3.5 bg-gray-200 rounded-md w-16"></div></td>
                  <td className="px-5 py-4"><div className="h-3.5 bg-gray-200 rounded-md w-20"></div></td>
                  <td className="px-5 py-4"><div className="h-3.5 bg-gray-200 rounded-md w-20"></div></td>
                  <td className="px-5 py-4 text-right"><div className="h-7 bg-gray-200 rounded-lg w-20 ml-auto"></div></td>
                </tr>
              ))
            ) : filteredTickets.length === 0 ? (
              <tr>
                <td colSpan={9} className="text-center py-12 text-gray-400 text-sm">
                  No se encontraron tickets con los filtros seleccionados.
                </td>
              </tr>
            ) : (
              filteredTickets.map(t => (
                <tr
                  key={t.id}
                  onClick={() => onSelectTicket(t.id)}
                  className="hover:bg-gray-50/80 transition cursor-pointer"
                >
                  <td className="px-5 py-3.5 text-xs text-gray-400 font-mono whitespace-nowrap">
                    {t.id}
                  </td>
                  <td className="px-5 py-3.5 font-semibold text-gray-800 whitespace-nowrap">{t.customer_name}</td>
                  <td className="px-5 py-3.5 max-w-[260px]">
                    <p className="font-semibold text-gray-800 truncate">{t.title}</p>
                    {showAiSummary && (
                      <p className="text-xs text-gray-500 truncate mt-0.5">{t.summary}</p>
                    )}
                  </td>
                  <td className="px-5 py-3.5">
                    <span className="text-xs font-medium text-gray-600">{t.category}</span>
                  </td>
                  <td className="px-5 py-3.5">
                    <span className={`text-[11px] px-2 py-0.5 rounded-full font-semibold ${priorityBadge(t.priority)}`}>
                      {t.priority}
                    </span>
                  </td>
                  <td className="px-5 py-3.5">
                    <span className={`text-[11px] px-2 py-0.5 rounded-full font-semibold ${statusBadge(t.status)}`}>
                      {statusLabel(t.status)}
                    </span>
                  </td>
                  <td className="px-5 py-3.5 whitespace-nowrap">
                    {t.owner ? (
                      <span className="text-xs font-semibold text-gray-700 bg-gray-100 px-2 py-0.5 rounded-md">
                        {t.owner}
                      </span>
                    ) : (
                      <span className="text-xs text-gray-400 italic">
                        Sin asignar
                      </span>
                    )}
                  </td>
                  <td className="px-5 py-3.5 text-xs text-gray-400 whitespace-nowrap">
                    {new Date(t.created_at).toLocaleDateString()}
                  </td>
                  <td className="px-5 py-3.5 text-right" onClick={e => e.stopPropagation()}>
                    <button
                      onClick={() => onSelectTicket(t.id)}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-gray-600 hover:text-[#F35B04] hover:bg-orange-50/50 px-2.5 py-1.5 rounded-lg border border-gray-200 hover:border-orange-200 transition cursor-pointer"
                    >
                      <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                        <circle cx="12" cy="12" r="3" />
                      </svg>
                      Ver detalles
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
