import { useState, useEffect, useCallback } from 'react';
import type { AuditLog } from '../../shared/types/ticket';
import { fetchAuditLogs } from '../../shared/services/api';

interface AuditLogViewProps {
  filterTicketId?: number | null;
  onSelectTicket?: (id: number) => void;
}

type ActionFilter = 'all' | 'ticket_created' | 'ai_classified' | 'status_changed' | 'owner_assigned' | 'comment_added' | 'field_updated';

interface TicketGroup {
  ticket_id: number | null;
  customer_name: string | null;
  events: AuditLog[];
}

const ACTION_META: Record<string, { label: string; color: string; dotColor: string; lineColor: string }> = {
  ticket_created:   { label: 'Ticket creado',        color: '#15803d', dotColor: '#22c55e', lineColor: '#dcfce7' },
  ai_classified:    { label: 'Clasificado por IA',   color: '#6d28d9', dotColor: '#8b5cf6', lineColor: '#ede9fe' },
  status_changed:   { label: 'Estado cambiado',      color: '#b45309', dotColor: '#f59e0b', lineColor: '#fef3c7' },
  owner_assigned:   { label: 'Responsable asignado', color: '#075985', dotColor: '#0ea5e9', lineColor: '#e0f2fe' },
  comment_added:    { label: 'Comentario agregado',  color: '#0e7490', dotColor: '#06b6d4', lineColor: '#cffafe' },
  category_changed: { label: 'Categoría cambiada',   color: '#7e22ce', dotColor: '#a855f7', lineColor: '#f3e8ff' },
  priority_changed: { label: 'Prioridad cambiada',   color: '#b91c1c', dotColor: '#ef4444', lineColor: '#fee2e2' },
  field_updated:    { label: 'Campo actualizado',    color: '#475569', dotColor: '#94a3b8', lineColor: '#f1f5f9' },
};

const FILTER_OPTIONS: { value: ActionFilter; label: string }[] = [
  { value: 'all',            label: 'Todos' },
  { value: 'ticket_created', label: 'Creación' },
  { value: 'ai_classified',  label: 'IA' },
  { value: 'status_changed', label: 'Estado' },
  { value: 'owner_assigned', label: 'Responsable' },
  { value: 'comment_added',  label: 'Comentarios' },
  { value: 'field_updated',  label: 'Otros cambios' },
];

function formatDateFull(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleDateString('es-CO', { weekday: 'long', day: '2-digit', month: 'long', year: 'numeric' })
    + ' a las '
    + d.toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
}

function formatDateShort(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleDateString('es-CO', { day: '2-digit', month: 'short' })
    + ' · '
    + d.toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit' });
}

function matchesFilter(log: AuditLog, filter: ActionFilter): boolean {
  if (filter === 'all') return true;
  if (filter === 'field_updated') return ['category_changed', 'priority_changed', 'field_updated'].includes(log.action);
  return log.action === filter;
}

function groupByTicket(logs: AuditLog[]): TicketGroup[] {
  const map = new Map<string, TicketGroup>();
  for (const log of logs) {
    const key = log.ticket_id != null ? String(log.ticket_id) : '__none__';
    if (!map.has(key)) {
      map.set(key, { ticket_id: log.ticket_id, customer_name: log.customer_name, events: [] });
    }
    map.get(key)!.events.push(log);
  }
  return Array.from(map.values());
}

function EventRow({ log, isLast }: { log: AuditLog; isLast: boolean }) {
  const [expanded, setExpanded] = useState(false);
  const meta = ACTION_META[log.action] ?? ACTION_META['field_updated'];

  return (
    <div className="relative">
      {!isLast && (
        <div
          className="absolute left-[7px] top-[28px] bottom-0 w-px"
          style={{ backgroundColor: '#e2e8f0' }}
        />
      )}

      <div className={`relative flex gap-3 ${!isLast ? 'pb-1' : ''}`}>
        <div className="flex-shrink-0 flex flex-col items-center pt-[6px]">
          <div
            className="w-3.5 h-3.5 rounded-full border-2 border-white shadow-sm flex-shrink-0"
            style={{ backgroundColor: meta.dotColor }}
          />
        </div>

        <div
          className={`flex-1 min-w-0 mb-3 rounded-lg border transition-all duration-200 cursor-pointer select-none ${
            expanded
              ? 'border-gray-300 shadow-md bg-white'
              : 'border-gray-100 shadow-sm bg-white hover:border-gray-200 hover:shadow'
          }`}
          onClick={() => setExpanded(e => !e)}
          id={`audit-event-${log.id}`}
          role="button"
          aria-expanded={expanded}
        >
          <div className="flex items-center gap-3 px-3.5 py-2.5">
            <span
              className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-bold uppercase tracking-wide flex-shrink-0"
              style={{ color: meta.color, backgroundColor: meta.lineColor }}
            >
              {meta.label}
            </span>

            <span className="text-xs text-gray-600 truncate flex-1 min-w-0">
              por <span className="font-semibold text-gray-800">{log.actor}</span>
            </span>

            <div className="flex items-center gap-2 flex-shrink-0">
              <span className="text-[11px] text-gray-400 hidden sm:block">{formatDateShort(log.created_at)}</span>
              <svg
                xmlns="http://www.w3.org/2000/svg"
                width="13"
                height="13"
                viewBox="0 0 24 24"
                fill="none"
                stroke="#9ca3af"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                className={`transition-transform duration-200 flex-shrink-0 ${expanded ? 'rotate-180' : ''}`}
              >
                <polyline points="6 9 12 15 18 9" />
              </svg>
            </div>
          </div>

          {expanded && (
            <div className="border-t border-gray-100 px-3.5 py-3 space-y-3 animate-[fadeIn_0.15s_ease]">
              <div className="flex items-start gap-2">
                <div className="w-20 text-[10px] font-bold uppercase tracking-wider text-gray-400 pt-0.5 flex-shrink-0">
                  Fecha
                </div>
                <div className="text-xs text-gray-700 capitalize">
                  {formatDateFull(log.created_at)}
                </div>
              </div>

              <div className="flex items-start gap-2">
                <div className="w-20 text-[10px] font-bold uppercase tracking-wider text-gray-400 pt-0.5 flex-shrink-0">
                  Realizó
                </div>
                <div className="text-xs font-semibold text-gray-800">{log.actor}</div>
              </div>

              {log.field_changed && (
                <div className="flex items-start gap-2">
                  <div className="w-20 text-[10px] font-bold uppercase tracking-wider text-gray-400 pt-0.5 flex-shrink-0">
                    Campo
                  </div>
                  <div className="text-xs font-mono text-gray-700 bg-gray-50 px-2 py-0.5 rounded border border-gray-100">
                    {log.field_changed}
                  </div>
                </div>
              )}

              {(log.old_value || log.new_value) && (
                <div className="flex items-start gap-2">
                  <div className="w-20 text-[10px] font-bold uppercase tracking-wider text-gray-400 pt-0.5 flex-shrink-0">
                    Cambio
                  </div>
                  <div className="flex flex-wrap items-center gap-2 flex-1 min-w-0">
                    {log.old_value ? (
                      <span className="px-2 py-0.5 rounded text-[11px] bg-red-50 text-red-600 font-mono border border-red-100 line-through max-w-[160px] truncate">
                        {log.old_value}
                      </span>
                    ) : (
                      <span className="text-[11px] text-gray-400 italic">—</span>
                    )}
                    {log.old_value && log.new_value && (
                      <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#9ca3af" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                        <line x1="5" y1="12" x2="19" y2="12" /><polyline points="12 5 19 12 12 19" />
                      </svg>
                    )}
                    {log.new_value && (
                      <span className="px-2 py-0.5 rounded text-[11px] bg-green-50 text-green-700 font-mono border border-green-100 max-w-[160px] truncate">
                        {log.new_value}
                      </span>
                    )}
                  </div>
                </div>
              )}

              {!log.field_changed && log.new_value && (
                <div className="flex items-start gap-2">
                  <div className="w-20 text-[10px] font-bold uppercase tracking-wider text-gray-400 pt-0.5 flex-shrink-0">
                    Detalle
                  </div>
                  <p className="text-xs text-gray-600 leading-relaxed italic flex-1">
                    "{log.new_value}"
                  </p>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function TicketCard({
  group,
  onSelectTicket,
}: {
  group: TicketGroup;
  onSelectTicket?: (id: number) => void;
}) {
  const [collapsed, setCollapsed] = useState(false);

  return (
    <div className="rounded-xl border border-gray-200 shadow-sm bg-white overflow-hidden">
      <div className="flex items-center gap-3 px-5 py-3.5 border-b border-gray-100 bg-gray-50/60">
        <div className="w-1 h-8 rounded-full flex-shrink-0" style={{ backgroundColor: '#F35B04' }} />

        <div className="flex-1 min-w-0">
          <div className="flex items-baseline gap-2 flex-wrap">
            <span className="text-sm font-extrabold text-gray-900 tracking-tight">
              {group.ticket_id != null ? `Ticket #${group.ticket_id}` : 'Sin ticket asociado'}
            </span>
            {group.customer_name && (
              <span className="text-xs text-gray-500 truncate">· {group.customer_name}</span>
            )}
          </div>
          <span className="text-[11px] text-gray-400">
            {group.events.length} evento{group.events.length !== 1 ? 's' : ''} registrado{group.events.length !== 1 ? 's' : ''}
          </span>
        </div>

        <div className="flex items-center gap-2 flex-shrink-0">
          {group.ticket_id != null && onSelectTicket && (
            <button
              id={`audit-view-ticket-${group.ticket_id}`}
              onClick={e => {
                e.stopPropagation();
                onSelectTicket(group.ticket_id!);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border border-[#F35B04]/30 text-[#F35B04] bg-[#F35B04]/5 hover:bg-[#F35B04]/10 transition-colors"
            >
              <svg xmlns="http://www.w3.org/2000/svg" width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>
                <polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/>
              </svg>
              Ver ticket
            </button>
          )}

          <button
            id={`audit-collapse-${group.ticket_id ?? 'none'}`}
            onClick={() => setCollapsed(c => !c)}
            className="p-1.5 rounded-lg text-gray-400 hover:text-gray-600 hover:bg-gray-100 transition-colors"
            title={collapsed ? 'Expandir' : 'Colapsar'}
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="14"
              height="14"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              className={`transition-transform duration-200 ${collapsed ? 'rotate-180' : ''}`}
            >
              <polyline points="18 15 12 9 6 15" />
            </svg>
          </button>
        </div>
      </div>

      {!collapsed && (
        <div className="px-5 pt-4 pb-2">
          {group.events.map((log, idx) => (
            <EventRow key={log.id} log={log} isLast={idx === group.events.length - 1} />
          ))}
        </div>
      )}

      {collapsed && (
        <div className="px-5 py-2.5 flex items-center gap-2">
          <div className="flex gap-1">
            {group.events.slice(0, 5).map(log => {
              const meta = ACTION_META[log.action] ?? ACTION_META['field_updated'];
              return (
                <div
                  key={log.id}
                  className="w-2 h-2 rounded-full"
                  style={{ backgroundColor: meta.dotColor }}
                  title={meta.label}
                />
              );
            })}
            {group.events.length > 5 && (
              <span className="text-[10px] text-gray-400 ml-1">+{group.events.length - 5}</span>
            )}
          </div>
          <span className="text-xs text-gray-400">Haz clic en</span>
          <svg xmlns="http://www.w3.org/2000/svg" width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="#9ca3af" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <polyline points="18 15 12 9 6 15" />
          </svg>
          <span className="text-xs text-gray-400">para expandir</span>
        </div>
      )}
    </div>
  );
}

export default function AuditLogView({ filterTicketId, onSelectTicket }: AuditLogViewProps) {
  const [logs, setLogs]       = useState<AuditLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError]     = useState<string | null>(null);
  const [filter, setFilter]   = useState<ActionFilter>('all');
  const [search, setSearch]   = useState('');

  const loadLogs = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await fetchAuditLogs(filterTicketId ?? undefined);
      setLogs(data);
    } catch (error: unknown) {
      setError(error instanceof Error ? error.message : 'Error al cargar registros de auditoría');
    } finally {
      setLoading(false);
    }
  }, [filterTicketId]);

  useEffect(() => {
    let active = true;
    fetchAuditLogs(filterTicketId ?? undefined)
      .then(data => {
        if (active) {
          setError(null);
          setLogs(data);
        }
      })
      .catch((error: unknown) => {
        if (active) {
          setError(error instanceof Error ? error.message : 'Error al cargar registros de auditoría');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [filterTicketId]);

  const filtered = logs.filter(log => {
    if (!matchesFilter(log, filter)) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      return (
        log.actor.toLowerCase().includes(q) ||
        (log.new_value ?? '').toLowerCase().includes(q) ||
        (log.old_value ?? '').toLowerCase().includes(q) ||
        (log.field_changed ?? '').toLowerCase().includes(q) ||
        (log.customer_name ?? '').toLowerCase().includes(q) ||
        String(log.ticket_id ?? '').includes(q)
      );
    }
    return true;
  });

  const groups = groupByTicket(filtered);

  return (
    <div className="w-full space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-base font-bold text-gray-800">Registro de Auditoría</h3>
          <p className="text-xs text-gray-400 mt-0.5">
            {filtered.length} evento{filtered.length !== 1 ? 's' : ''} en {groups.length} ticket{groups.length !== 1 ? 's' : ''}
          </p>
        </div>
        <button
          id="audit-refresh-btn"
          onClick={loadLogs}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-gray-200 bg-white text-xs font-semibold text-gray-600 hover:bg-gray-50 transition-colors"
        >
          <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <polyline points="23 4 23 10 17 10" />
            <path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10" />
          </svg>
          Actualizar
        </button>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {FILTER_OPTIONS.map(opt => (
          <button
            key={opt.value}
            id={`audit-filter-${opt.value}`}
            onClick={() => setFilter(opt.value)}
            className={`px-3 py-1 rounded-full text-xs font-semibold border transition-all ${
              filter === opt.value
                ? 'bg-[#F35B04] text-white border-[#F35B04]'
                : 'bg-white text-gray-500 border-gray-200 hover:border-[#F35B04] hover:text-[#F35B04]'
            }`}
          >
            {opt.label}
          </button>
        ))}
      </div>

      <div className="relative">
        <svg
          className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
          xmlns="http://www.w3.org/2000/svg"
          width="13"
          height="13"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <circle cx="11" cy="11" r="8" />
          <line x1="21" y1="21" x2="16.65" y2="16.65" />
        </svg>
        <input
          id="audit-search-input"
          type="text"
          value={search}
          onChange={e => setSearch(e.target.value)}
          placeholder="Buscar por actor, ticket, valor..."
          className="w-full pl-9 pr-4 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#F35B04]/30 focus:border-[#F35B04] bg-white"
        />
        {search && (
          <button
            onClick={() => setSearch('')}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 transition-colors"
          >
            <svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
            </svg>
          </button>
        )}
      </div>

      {loading && (
        <div className="flex items-center justify-center py-16 text-gray-400 text-sm gap-2">
          <div className="w-4 h-4 border-2 border-gray-200 border-t-[#F35B04] rounded-full animate-spin" />
          Cargando registros...
        </div>
      )}

      {!loading && error && (
        <div className="py-10 text-center text-red-600 text-sm bg-red-50 rounded-xl border border-red-100">
          {error}
        </div>
      )}

      {!loading && !error && groups.length === 0 && (
        <div className="py-16 text-center">
          <div className="w-10 h-10 rounded-full bg-gray-100 mx-auto mb-3 flex items-center justify-center">
            <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#9ca3af" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
              <polyline points="14 2 14 8 20 8"/>
            </svg>
          </div>
          <p className="text-gray-500 text-sm font-medium">Sin registros de auditoría</p>
          <p className="text-gray-400 text-xs mt-1">Los eventos aparecerán aquí al crear o modificar tickets.</p>
        </div>
      )}

      {!loading && !error && groups.length > 0 && (
        <div id="audit-timeline" className="space-y-4">
          {groups.map(group => (
            <TicketCard
              key={group.ticket_id ?? '__none__'}
              group={group}
              onSelectTicket={onSelectTicket}
            />
          ))}
        </div>
      )}
    </div>
  );
}
