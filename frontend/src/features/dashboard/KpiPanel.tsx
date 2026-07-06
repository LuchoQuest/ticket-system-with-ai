import { useState } from 'react';
import type { Ticket } from '../../shared/types/ticket';
import type { AuthUser } from '../auth/types';

interface KpiPanelProps {
  user: AuthUser;
  canManageTickets: boolean;
  tickets: Ticket[];
  isLoading: boolean;
  onFilterByStatus: (status: string, scope: 'global' | 'mine') => void;
  onCreateTicket: () => void;
  onSelectTicket: (id: number) => void;
  onAssignTicket: (id: number, owner: string) => void;
  onRefresh: () => void;
}

export default function KpiPanel({
  user,
  canManageTickets,
  tickets,
  isLoading,
  onFilterByStatus,
  onCreateTicket,
  onSelectTicket,
  onAssignTicket,
  onRefresh
}: KpiPanelProps) {
  const isCustomer = user.role === 'customer';
  const [activeTab, setActiveTab] = useState<'global' | 'mine'>(
    isCustomer ? 'mine' : 'global'
  );

  const total = tickets.length;
  const open = tickets.filter(t => t.status === 'open').length;
  const inProgress = tickets.filter(t => t.status === 'in_progress').length;
  const resolved = tickets.filter(t => t.status === 'resolved').length;

  const myTickets = tickets.filter(t =>
    user.role === 'customer'
      ? t.customer_name === user.name
      : t.owner === user.name
  );
  const myTotal = myTickets.length;
  const myOpen = myTickets.filter(t => t.status === 'open').length;
  const myInProgress = myTickets.filter(t => t.status === 'in_progress').length;
  const myResolved = myTickets.filter(t => t.status === 'resolved').length;

  const latestTickets = [...tickets]
    .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
    .slice(0, 5);

  const priorityBadge = (priority: string) => {
    const styles: Record<string, string> = {
      High: 'bg-red-100 text-red-800',
      Medium: 'bg-yellow-100 text-yellow-800',
      Low: 'bg-green-100 text-green-800'
    };
    return styles[priority] || 'bg-gray-100 text-gray-800';
  };

  const kpis = [
    {
      label: 'Total Tickets',
      value: total,
      status: 'All',
      color: 'from-blue-500 to-blue-600',
      bgLight: 'bg-blue-50',
      textColor: 'text-blue-700',
      icon: (
        <svg xmlns="http://www.w3.org/2000/svg" width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2" />
          <rect x="8" y="2" width="8" height="4" rx="1" ry="1" />
        </svg>
      )
    },
    {
      label: 'Abiertos',
      value: open,
      status: 'open',
      color: 'from-amber-400 to-amber-500',
      bgLight: 'bg-amber-50',
      textColor: 'text-amber-700',
      icon: (
        <svg xmlns="http://www.w3.org/2000/svg" width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="12" cy="12" r="10" />
          <line x1="12" y1="8" x2="12" y2="12" />
          <line x1="12" y1="16" x2="12.01" y2="16" />
        </svg>
      )
    },
    {
      label: 'En Progreso',
      value: inProgress,
      status: 'in_progress',
      color: 'from-violet-500 to-violet-600',
      bgLight: 'bg-violet-50',
      textColor: 'text-violet-700',
      icon: (
        <svg xmlns="http://www.w3.org/2000/svg" width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <polyline points="22 12 18 12 15 21 9 3 6 12 2 12" />
        </svg>
      )
    },
    {
      label: 'Resueltos',
      value: resolved,
      status: 'resolved',
      color: 'from-emerald-500 to-emerald-600',
      bgLight: 'bg-emerald-50',
      textColor: 'text-emerald-700',
      icon: (
        <svg xmlns="http://www.w3.org/2000/svg" width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
          <polyline points="22 4 12 14.01 9 11.01" />
        </svg>
      )
    }
  ];

  const displayKpis = activeTab === 'global'
    ? [
        { label: 'Total', value: total, status: 'All', bgLight: 'bg-blue-50', textColor: 'text-blue-700', icon: kpis[0].icon },
        { label: 'Abiertos', value: open, status: 'open', bgLight: 'bg-amber-50', textColor: 'text-amber-700', icon: kpis[1].icon },
        { label: 'En Progreso', value: inProgress, status: 'in_progress', bgLight: 'bg-violet-50', textColor: 'text-violet-700', icon: kpis[2].icon },
        { label: 'Resueltos', value: resolved, status: 'resolved', bgLight: 'bg-emerald-50', textColor: 'text-emerald-700', icon: kpis[3].icon },
      ]
    : [
        { label: 'Mis Tickets', value: myTotal, status: 'All', bgLight: 'bg-blue-50', textColor: 'text-blue-700', icon: kpis[0].icon },
        { label: 'Abiertos', value: myOpen, status: 'open', bgLight: 'bg-amber-50', textColor: 'text-amber-700', icon: kpis[1].icon },
        { label: 'En Progreso', value: myInProgress, status: 'in_progress', bgLight: 'bg-violet-50', textColor: 'text-violet-700', icon: kpis[2].icon },
        { label: 'Resueltos', value: myResolved, status: 'resolved', bgLight: 'bg-emerald-50', textColor: 'text-emerald-700', icon: kpis[3].icon },
      ];

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
        <div className="flex items-center justify-between px-5 pt-4 pb-0 border-b border-gray-100">
          <div className="flex gap-1">
            {!isCustomer && (
              <button
                onClick={() => setActiveTab('global')}
                className={`text-xs font-semibold px-4 py-2 rounded-t-lg transition border-b-2 ${
                  activeTab === 'global'
                    ? 'border-[#F35B04] text-[#F35B04] bg-orange-50/50'
                    : 'border-transparent text-gray-500 hover:text-gray-700 hover:bg-gray-50'
                } cursor-pointer`}
              >
                Global
              </button>
            )}
            <button
              onClick={() => setActiveTab('mine')}
              className={`text-xs font-semibold px-4 py-2 rounded-t-lg transition border-b-2 flex items-center gap-1.5 ${
                activeTab === 'mine'
                  ? 'border-[#F35B04] text-[#F35B04] bg-orange-50/50'
                  : 'border-transparent text-gray-500 hover:text-gray-700 hover:bg-gray-50'
              } cursor-pointer`}
            >
              <svg xmlns="http://www.w3.org/2000/svg" width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/>
                <circle cx="12" cy="7" r="4"/>
              </svg>
              Mis Tickets
              {myTotal > 0 && (
                <span className="bg-[#F35B04] text-white text-[10px] font-bold px-1.5 py-0.5 rounded-full leading-none">
                  {myTotal}
                </span>
              )}
            </button>
          </div>
          {activeTab === 'mine' && (
            <p className="text-[11px] text-gray-400 pb-2">
              {user.role === 'customer' ? 'Creados por' : 'Asignados a'} <span className="font-semibold text-gray-600">{user.name}</span>
            </p>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-0 divide-x divide-gray-100">
          {displayKpis.map((kpi, idx) => (
            <div
              key={`${activeTab}-${idx}`}
              onClick={() => onFilterByStatus(kpi.status, activeTab)}
              className="relative p-5 cursor-pointer transition-all duration-200 hover:bg-gray-50/70 group"
            >
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider">{kpi.label}</p>
                  <p className="text-3xl font-extrabold text-gray-900 mt-2">{kpi.value}</p>
                </div>
                <div className={`${kpi.bgLight} ${kpi.textColor} p-2.5 rounded-lg transition-transform group-hover:scale-110`}>
                  {kpi.icon}
                </div>
              </div>
              <div className="mt-3 text-[11px] font-medium text-gray-400 group-hover:text-[#EC5D01] transition-colors">
                {activeTab === 'global'
                  ? 'Click para filtrar →'
                  : isCustomer
                    ? 'Ver mis tickets →'
                    : 'Tickets asignados a mí →'}
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden text-left">
        <div className="flex items-center justify-between p-5 border-b border-gray-100">
          <div>
            <h3 className="text-base font-bold text-gray-900">
              {isCustomer ? 'Mis Tickets Recientes' : 'Tickets Recientes'}
            </h3>
            <p className="text-xs text-gray-400 mt-0.5">
              {isCustomer
                ? 'Tus últimos 5 tickets registrados'
                : 'Últimos 5 tickets registrados en el sistema'}
            </p>
          </div>
          <div className="flex gap-2">
            <button
              onClick={onRefresh}
              className="text-xs bg-gray-50 hover:bg-gray-100 text-gray-600 py-2 px-3 rounded-lg border border-gray-200 transition flex items-center gap-1.5 cursor-pointer h-[32px]"
            >
              <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <polyline points="23 4 23 10 17 10" /><polyline points="1 20 1 14 7 14" />
                <path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15" />
              </svg>
              Refrescar
            </button>
            <button
              onClick={onCreateTicket}
              className="text-xs bg-[#F35B04] hover:bg-[#c2410c] text-white font-semibold py-2 px-3 rounded-lg transition flex items-center gap-1.5 cursor-pointer h-[32px]"
            >
              <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <line x1="12" y1="5" x2="12" y2="19" />
                <line x1="5" y1="12" x2="19" y2="12" />
              </svg>
              Nuevo Ticket
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="text-[10px] text-gray-400 uppercase tracking-wider bg-gray-50/80 border-b border-gray-100">
              <tr>
                <th className="px-5 py-2.5 font-semibold">ID</th>
                <th className="px-5 py-2.5 font-semibold">Cliente</th>
                <th className="px-5 py-2.5 font-semibold">Ticket</th>
                <th className="px-5 py-2.5 font-semibold">Prioridad</th>
                <th className="px-5 py-2.5 font-semibold">Responsable</th>
                <th className="px-5 py-2.5 font-semibold text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {isLoading ? (
                Array.from({ length: 5 }).map((_, idx) => (
                  <tr key={`skeleton-${idx}`} className="animate-pulse">
                    <td className="px-5 py-4"><div className="h-3 bg-gray-200 rounded-md w-8"></div></td>
                    <td className="px-5 py-4"><div className="h-3 bg-gray-200 rounded-md w-24"></div></td>
                    <td className="px-5 py-4"><div className="h-3 bg-gray-200 rounded-md w-48"></div></td>
                    <td className="px-5 py-4"><div className="h-3 bg-gray-200 rounded-md w-12"></div></td>
                    <td className="px-5 py-4"><div className="h-3 bg-gray-200 rounded-md w-16"></div></td>
                    <td className="px-5 py-4 text-right"><div className="h-6 bg-gray-200 rounded-md w-12 ml-auto"></div></td>
                  </tr>
                ))
              ) : latestTickets.length === 0 ? (
                <tr>
                  <td colSpan={6} className="text-center py-8 text-gray-400 text-sm">
                    {isCustomer
                      ? 'Aún no tienes tickets registrados.'
                      : 'No hay tickets registrados en el sistema.'}
                  </td>
                </tr>
              ) : (
                latestTickets.map(t => (
                  <tr 
                    key={t.id} 
                    onClick={() => onSelectTicket(t.id)}
                    className="hover:bg-gray-50/80 cursor-pointer transition"
                  >
                    <td className="px-5 py-3 text-xs text-gray-400 font-mono">{t.id}</td>
                    <td className="px-5 py-3 font-semibold text-gray-800">{t.customer_name}</td>
                    <td className="px-5 py-3 max-w-[240px]">
                      <p className="font-semibold text-gray-800 truncate">{t.title}</p>
                      {user.role !== 'customer' && (
                        <p className="text-xs text-gray-500 truncate mt-0.5">{t.summary}</p>
                      )}
                    </td>
                    <td className="px-5 py-3">
                      <span className={`text-[10px] px-2 py-0.5 rounded-full font-semibold ${priorityBadge(t.priority)}`}>
                        {t.priority}
                      </span>
                    </td>
                    <td className="px-5 py-3 whitespace-nowrap">
                      {t.owner ? (
                        <span className="text-xs font-semibold text-gray-700 bg-gray-100 px-2 py-0.5 rounded-md">
                          {t.owner}
                        </span>
                      ) : (
                        <span className="text-xs text-gray-400 italic">Sin asignar</span>
                      )}
                    </td>
                    <td className="px-5 py-3 text-right space-x-1.5 whitespace-nowrap" onClick={e => e.stopPropagation()}>
                      {canManageTickets && t.owner !== user.name && (
                        <button
                          onClick={() => onAssignTicket(t.id, user.name)}
                          className="text-xs font-semibold text-white bg-gray-800 hover:bg-gray-900 px-2.5 py-1 rounded-md transition cursor-pointer"
                          title={t.owner ? `Reasignar ticket de ${t.owner} a ${user.name}` : `Asignar ticket a ${user.name}`}
                        >
                          Asignarme
                        </button>
                      )}
                      <button
                        onClick={() => onSelectTicket(t.id)}
                        className="text-xs font-semibold text-gray-600 hover:text-[#F35B04] bg-gray-100 hover:bg-orange-50 px-2.5 py-1 rounded-md transition cursor-pointer"
                      >
                        Detalles
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
