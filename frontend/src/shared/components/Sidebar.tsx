import { useState } from 'react';
import type { Ticket } from '../types/ticket';
import type { AuthUser } from '../../features/auth/types';
import { canViewAudit } from '../../features/auth/service';

interface SidebarProps {
  user: AuthUser;
  activeMenu: string;
  onSelectMenu: (menuId: string, label: string) => void;
  tickets?: Ticket[];
  isCollapsed: boolean;
  onToggleCollapse: () => void;
}

interface SubItem {
  id: string;
  label: string;
  filter: { field: 'status' | 'priority'; value: string } | null;
  badge?: number;
  badgeColor?: string;
  dot?: string;
}

export default function Sidebar({
  user,
  activeMenu,
  onSelectMenu,
  tickets = [],
  isCollapsed,
  onToggleCollapse,
}: SidebarProps) {
  const [myTicketsOpen, setMyTicketsOpen] = useState(
    activeMenu === 'mis-tickets' || activeMenu.startsWith('mis-tickets/')
  );

  const userEmail = user.email;
  const lastAccess = (() => {
    const d = new Date();
    return `${d.getDate()}/${d.getMonth() + 1}/${d.getFullYear()}`;
  })();

  const myTickets = tickets.filter(t =>
    user.role === 'customer'
      ? t.customer_name === user.name
      : t.owner === user.name
  );
  const counts = {
    all: myTickets.length,
    open: myTickets.filter(t => t.status === 'open').length,
    in_progress: myTickets.filter(t => t.status === 'in_progress').length,
    resolved: myTickets.filter(t => t.status === 'resolved').length,
    high: myTickets.filter(t => t.priority === 'High').length,
    medium: myTickets.filter(t => t.priority === 'Medium').length,
    low: myTickets.filter(t => t.priority === 'Low').length,
  };

  const subItems: SubItem[] = [
    { id: 'mis-tickets',          label: 'Todos',       filter: null,                                    badge: counts.all,        badgeColor: 'bg-gray-200 text-gray-600',     dot: 'bg-gray-400' },
    { id: 'mis-tickets/open',       label: 'Abiertos',    filter: { field: 'status',   value: 'open' },       badge: counts.open,       badgeColor: 'bg-amber-100 text-amber-700',   dot: 'bg-amber-400' },
    { id: 'mis-tickets/in_progress',label: 'En Progreso', filter: { field: 'status',   value: 'in_progress' }, badge: counts.in_progress,badgeColor: 'bg-violet-100 text-violet-700', dot: 'bg-violet-500' },
    { id: 'mis-tickets/resolved',   label: 'Resueltos',   filter: { field: 'status',   value: 'resolved' },    badge: counts.resolved,   badgeColor: 'bg-emerald-100 text-emerald-700',dot: 'bg-emerald-500' },
    { id: 'mis-tickets/high',   label: 'Alta',   filter: { field: 'priority', value: 'High' },   badge: counts.high,   badgeColor: 'bg-orange-100 text-orange-700', dot: 'bg-orange-400' },
    { id: 'mis-tickets/medium', label: 'Media',  filter: { field: 'priority', value: 'Medium' }, badge: counts.medium, badgeColor: 'bg-yellow-100 text-yellow-700', dot: 'bg-yellow-400' },
    { id: 'mis-tickets/low',    label: 'Baja',   filter: { field: 'priority', value: 'Low' },    badge: counts.low,    badgeColor: 'bg-sky-100 text-sky-600',       dot: 'bg-sky-400' },
  ];

  const isMisTicketsSection = activeMenu === 'mis-tickets' || activeMenu.startsWith('mis-tickets/');

  const menuSections = [
    {
      group: null,
      items: [
        { id: 'dashboard', label: 'Panel Resumen' },
        { id: 'tickets', label: 'Ver Tickets' },
      ]
    },
    {
      group: 'Personal',
      items: []
    },
    {
      group: null,
      items: [
        { id: 'auditoria', label: 'Auditoría' },
        { id: 'mis-datos', label: 'Mis Datos' },
      ]
    }
  ];

  void menuSections;

  const renderIcon = (id: string, isActive: boolean) => {
    const stroke = isActive ? '#ffffff' : '#334155';
    switch (id) {
      case 'dashboard':
        return (
          <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke={stroke} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <rect x="3" y="3" width="7" height="9" />
            <rect x="14" y="3" width="7" height="5" />
            <rect x="14" y="12" width="7" height="9" />
            <rect x="3" y="16" width="7" height="5" />
          </svg>
        );
      case 'tickets':
        return (
          <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke={stroke} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <rect x="1" y="4" width="22" height="16" rx="2" ry="2"/>
            <line x1="1" y1="10" x2="23" y2="10"/>
          </svg>
        );
      case 'ai-assistant':
        return (
          <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke={stroke} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M12 8V4H8" />
            <rect width="16" height="12" x="4" y="8" rx="2" />
            <path d="M2 14h2" />
            <path d="M20 14h2" />
            <path d="M15 13v2" />
            <path d="M9 13v2" />
          </svg>
        );
      case 'mis-tickets':
        return (
          <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke={stroke} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/>
            <circle cx="12" cy="7" r="4"/>
          </svg>
        );
      case 'auditoria':
        return (
          <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke={stroke} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
            <polyline points="14 2 14 8 20 8"/>
            <line x1="16" y1="13" x2="8" y2="13"/>
            <line x1="16" y1="17" x2="8" y2="17"/>
          </svg>
        );
      case 'mis-datos':
        return (
          <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke={stroke} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="12" cy="8" r="4"/>
            <path d="M6 20v-2a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v2"/>
          </svg>
        );
      default:
        return (
          <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={stroke} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="12" cy="12" r="10"/>
          </svg>
        );
    }
  };

  const renderNavItem = (id: string, label: string) => {
    const isActive = activeMenu === id;
    return (
      <li>
        <div
          onClick={() => onSelectMenu(id, label)}
          title={isCollapsed ? label : undefined}
          aria-current={isActive ? 'page' : undefined}
          className={`flex items-center rounded-lg py-2.5 text-sm font-medium cursor-pointer transition-all duration-150 ${
            isCollapsed ? 'justify-center px-2' : 'gap-3 px-3'
          } ${
            isActive
              ? 'bg-[#F35B04] text-white shadow-sm'
              : 'text-gray-700 hover:bg-orange-50 hover:text-[#c2410c]'
          }`}
        >
          <span className="flex-shrink-0">{renderIcon(id, isActive)}</span>
          {!isCollapsed && <span className="flex-1">{label}</span>}
        </div>
      </li>
    );
  };

  return (
    <aside
      className={`h-[calc(100vh-70px)] bg-white border-r border-gray-200 shadow-md flex flex-col fixed left-0 top-[70px] z-40 overflow-visible select-none transition-[width] duration-300 ${
        isCollapsed ? 'w-[72px]' : 'w-[260px]'
      }`}
    >
      <button
        type="button"
        onClick={onToggleCollapse}
        className="absolute top-4 -right-4 z-50 flex h-8 w-8 items-center justify-center rounded-full border border-orange-200 bg-white text-[#c2410c] shadow-md hover:bg-[#F35B04] hover:text-white focus:outline-none focus:ring-2 focus:ring-orange-300 transition-colors"
        aria-label={isCollapsed ? 'Expandir menú lateral' : 'Contraer menú lateral'}
        title={isCollapsed ? 'Expandir menú' : 'Contraer menú'}
      >
        <svg
          xmlns="http://www.w3.org/2000/svg"
          width="16"
          height="16"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={`transition-transform duration-300 ${isCollapsed ? 'rotate-180' : ''}`}
          aria-hidden="true"
        >
          <polyline points="15 18 9 12 15 6" />
        </svg>
      </button>

      <nav className="flex-1 px-3 pt-14 pb-24 overflow-y-auto">
        <ul className="flex flex-col gap-1">

          {renderNavItem('dashboard', 'Panel Resumen')}
          {renderNavItem('tickets', 'Ver Tickets')}
          {renderNavItem('ai-assistant', 'Asistente IA')}

          <li className="mt-1">
            {!isCollapsed && (
              <p className="px-3 pt-3 pb-1 text-[10px] font-bold uppercase tracking-widest text-gray-400">Mi Espacio</p>
            )}

            <div
              onClick={() => {
                if (isCollapsed) {
                  onSelectMenu('mis-tickets', 'Mis Tickets');
                  return;
                }
                const next = !myTicketsOpen;
                setMyTicketsOpen(next);
                if (!next && isMisTicketsSection) onSelectMenu('mis-tickets', 'Mis Tickets');
              }}
              title={isCollapsed ? 'Mis Tickets' : undefined}
              aria-current={isMisTicketsSection ? 'page' : undefined}
              className={`flex items-center rounded-lg py-2.5 text-sm font-medium cursor-pointer transition-all duration-150 ${
                isCollapsed ? 'justify-center px-2' : 'gap-3 px-3'
              } ${
                isMisTicketsSection
                  ? 'bg-[#F35B04] text-white shadow-sm'
                  : 'text-gray-700 hover:bg-orange-50 hover:text-[#c2410c]'
              }`}
            >
              <span className="flex-shrink-0">{renderIcon('mis-tickets', isMisTicketsSection)}</span>
              {!isCollapsed && <span className="flex-1">Mis Tickets</span>}
              {!isCollapsed && counts.all > 0 && !myTicketsOpen && (
                <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full leading-none ${isMisTicketsSection ? 'bg-white/30 text-white' : 'bg-orange-100 text-[#c2410c]'}`}>
                  {counts.all}
                </span>
              )}
              {!isCollapsed && <svg
                xmlns="http://www.w3.org/2000/svg"
                width="14" height="14"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                className={`flex-shrink-0 transition-transform duration-200 ${myTicketsOpen ? 'rotate-180' : ''} ${isMisTicketsSection ? 'text-white' : 'text-gray-400'}`}
              >
                <polyline points="6 9 12 15 18 9"/>
              </svg>}
            </div>

            {!isCollapsed && (
              <div
                className="overflow-hidden transition-all duration-250 ease-in-out"
                style={{ maxHeight: myTicketsOpen ? '500px' : '0px', opacity: myTicketsOpen ? 1 : 0 }}
              >
                <ul className="mt-1 ml-3 border-l-2 border-gray-100 pl-3 flex flex-col gap-0.5 py-1">
                <li>
                  <p className="text-[9px] font-bold uppercase tracking-widest text-gray-400 px-1 pt-2 pb-1">Por Estado</p>
                </li>
                {subItems.slice(0, 4).map(sub => {
                  const isSubActive = activeMenu === sub.id;
                  return (
                    <li key={sub.id}>
                      <button
                        type="button"
                        onClick={() => onSelectMenu(sub.id, sub.id === 'mis-tickets' ? 'Mis Tickets' : `Mis Tickets — ${sub.label}`)}
                        className={`flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-xs font-medium cursor-pointer transition-all duration-100 ${
                          isSubActive
                            ? 'bg-orange-50 text-[#c2410c] font-semibold'
                            : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900'
                        }`}
                      >
                        <span className={`w-1.5 h-1.5 rounded-full flex-shrink-0 ${sub.dot}`} />
                        <span className="flex-1">{sub.label}</span>
                        {(sub.badge ?? 0) > 0 && (
                          <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded-full leading-none ${sub.badgeColor}`}>
                            {sub.badge}
                          </span>
                        )}
                      </button>
                    </li>
                  );
                })}

                <li>
                  <p className="text-[9px] font-bold uppercase tracking-widest text-gray-400 px-1 pt-3 pb-1">Por Prioridad</p>
                </li>
                {subItems.slice(4).map(sub => {
                  const isSubActive = activeMenu === sub.id;
                  return (
                    <li key={sub.id}>
                      <button
                        type="button"
                        onClick={() => onSelectMenu(sub.id, `Mis Tickets — ${sub.label}`)}
                        className={`flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-xs font-medium cursor-pointer transition-all duration-100 ${
                          isSubActive
                            ? 'bg-orange-50 text-[#c2410c] font-semibold'
                            : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900'
                        }`}
                      >
                        <span className={`w-1.5 h-1.5 rounded-full flex-shrink-0 ${sub.dot}`} />
                        <span className="flex-1">{sub.label}</span>
                        {(sub.badge ?? 0) > 0 && (
                          <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded-full leading-none ${sub.badgeColor}`}>
                            {sub.badge}
                          </span>
                        )}
                      </button>
                    </li>
                  );
                })}
                </ul>
              </div>
            )}
          </li>

          <li className="my-1">
            {!isCollapsed && (
              <p className="px-3 pt-3 pb-1 text-[10px] font-bold uppercase tracking-widest text-gray-400">Sistema</p>
            )}
          </li>

          {canViewAudit(user) && renderNavItem('auditoria', 'Auditoría')}
          {renderNavItem('mis-datos', 'Mis Datos')}
        </ul>
      </nav>

      <div className={`absolute bottom-0 left-0 right-0 border-t border-gray-100 bg-gray-50 text-xs text-gray-500 z-50 ${isCollapsed ? 'p-3' : 'p-4 text-left'}`}>
        {isCollapsed ? (
          <div
            className="mx-auto flex h-9 w-9 items-center justify-center rounded-full bg-orange-100 text-[#c2410c] font-bold"
            title={userEmail}
            aria-label={`Sesión iniciada como ${userEmail}`}
          >
            {user.name.trim().charAt(0).toUpperCase()}
          </div>
        ) : (
          <>
            <p className="font-semibold text-gray-400 uppercase tracking-wider mb-1">Sesión iniciada como:</p>
            <p className="font-bold text-gray-700 truncate">{userEmail}</p>
            <p className="text-[10px] text-gray-400 mt-1">Último acceso: {lastAccess}</p>
          </>
        )}
      </div>
    </aside>
  );
}
