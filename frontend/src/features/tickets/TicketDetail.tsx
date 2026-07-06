import { useEffect, useState } from 'react';
import type { Ticket } from '../../shared/types/ticket';
import type { AuthUser } from '../auth/types';
import AuditLogView from '../audit/AuditLogView';

interface TicketDetailProps {
  user: AuthUser;
  canManageTickets: boolean;
  assignableOwners: string[];
  ticket: Ticket;
  onUpdateTicket: (fields: Partial<Ticket>) => Promise<void>;
  onAddComment: (author: string, text: string) => Promise<void>;
  onSendToAssistant: (ticket: Ticket) => void;
  onBack: () => void;
}

const fieldClass =
  'w-full h-10 px-3 border border-slate-300 rounded-lg bg-[#f8f9fa] text-sm text-gray-800 focus:border-[#F35B04] focus:ring-4 focus:ring-[#F35B04]/10 focus:bg-white focus:outline-none transition disabled:cursor-not-allowed disabled:text-gray-500 disabled:bg-gray-100';

const statusLabels: Record<string, string> = {
  open: 'Abierto',
  in_progress: 'En progreso',
  resolved: 'Resuelto'
};

const statusStyles: Record<string, string> = {
  open: 'bg-amber-50 text-amber-700 border-amber-200',
  in_progress: 'bg-violet-50 text-violet-700 border-violet-200',
  resolved: 'bg-emerald-50 text-emerald-700 border-emerald-200'
};

const priorityStyles: Record<string, string> = {
  High: 'bg-red-50 text-red-700 border-red-200',
  Medium: 'bg-amber-50 text-amber-700 border-amber-200',
  Low: 'bg-emerald-50 text-emerald-700 border-emerald-200'
};

function formatDate(value: string, includeTime = false) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Fecha no disponible';

  return new Intl.DateTimeFormat('es-CO', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    ...(includeTime ? { hour: 'numeric', minute: '2-digit' } : {})
  }).format(date);
}

export default function TicketDetail({
  user,
  canManageTickets,
  assignableOwners,
  ticket,
  onUpdateTicket,
  onAddComment,
  onSendToAssistant,
  onBack
}: TicketDetailProps) {
  const [commentText, setCommentText] = useState('');
  const [isUpdating, setIsUpdating] = useState(false);
  const [isCommenting, setIsCommenting] = useState(false);
  const [activeTab, setActiveTab] = useState<'detail' | 'history'>('detail');

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onBack();
    };
    window.addEventListener('keydown', handleEscape);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleEscape);
    };
  }, [onBack]);

  const handleFieldChange = async (fields: Partial<Ticket>) => {
    setIsUpdating(true);
    try {
      await onUpdateTicket(fields);
    } catch (err) {
      console.error('Failed to update ticket:', err);
    } finally {
      setIsUpdating(false);
    }
  };

  const handleSubmitComment = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!commentText.trim()) return;

    setIsCommenting(true);
    try {
      await onAddComment(user.name, commentText.trim());
      setCommentText('');
    } catch (err) {
      console.error('Failed to post comment:', err);
    } finally {
      setIsCommenting(false);
    }
  };

  const isImageAttachment =
    !!ticket.attachment_url &&
    /\.(jpe?g|jfif|jif|png|gif|webp|bmp|avif|svg)(\?.*)?$/i.test(ticket.attachment_url);
  const ownerOptions = ticket.owner && !assignableOwners.includes(ticket.owner)
    ? [ticket.owner, ...assignableOwners]
    : assignableOwners;

  return (
    <div className="h-full flex flex-col bg-white text-left">
      <header className="flex-shrink-0 px-5 sm:px-6 py-4 border-b border-gray-100 bg-white">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2 mb-1.5">
              <p className="text-xs font-bold uppercase tracking-wider text-[#ea580c]">Ticket #{ticket.id}</p>
              <span className={`text-[11px] leading-5 px-2 rounded-full border font-semibold ${statusStyles[ticket.status] || 'bg-gray-50 text-gray-600 border-gray-200'}`}>
                {statusLabels[ticket.status] || ticket.status}
              </span>
              <span className="text-xs text-gray-400">• {formatDate(ticket.created_at)}</span>
            </div>
            <h2 id="ticket-detail-title" className="text-lg font-bold text-gray-900 leading-snug">
              {ticket.title}
            </h2>
          </div>

          <div className="flex items-center gap-2 flex-shrink-0">
            {isUpdating && (
              <span className="hidden sm:inline-flex items-center gap-1.5 text-xs text-orange-700 bg-orange-50 px-2.5 py-1 rounded-full" role="status">
                <span className="w-1.5 h-1.5 rounded-full bg-[#F35B04] animate-pulse" />
                Guardando
              </span>
            )}
            <button
              type="button"
              onClick={onBack}
              autoFocus
              className="w-9 h-9 inline-flex items-center justify-center text-gray-400 hover:text-gray-800 hover:bg-gray-100 rounded-lg transition cursor-pointer focus:outline-none focus:ring-2 focus:ring-[#F35B04]/30"
              aria-label="Cerrar detalles del ticket"
              title="Cerrar"
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                <path d="m18 6-12 12M6 6l12 12" />
              </svg>
            </button>
          </div>
        </div>
      </header>

      <nav className="flex-shrink-0 flex gap-6 px-5 sm:px-6 border-b border-gray-200 bg-white" aria-label="Secciones del ticket">
        <button
          type="button"
          onClick={() => setActiveTab('detail')}
          className={`py-3 text-sm font-semibold border-b-2 transition-colors ${
            activeTab === 'detail'
              ? 'border-[#F35B04] text-[#F35B04]'
              : 'border-transparent text-gray-500 hover:text-gray-800'
          }`}
          aria-current={activeTab === 'detail' ? 'page' : undefined}
        >
          Detalle
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('history')}
          className={`py-3 text-sm font-semibold border-b-2 transition-colors ${
            activeTab === 'history'
              ? 'border-[#F35B04] text-[#F35B04]'
              : 'border-transparent text-gray-500 hover:text-gray-800'
          }`}
          aria-current={activeTab === 'history' ? 'page' : undefined}
        >
          Historial
        </button>
      </nav>

      <div className="flex-1 overflow-y-auto bg-slate-50/60">
        {activeTab === 'history' ? (
          <div className="p-5 sm:p-6">
            <AuditLogView filterTicketId={ticket.id} />
          </div>
        ) : (
        <div className="p-5 sm:p-6 space-y-5">
          {user.role !== 'customer' && (
            <>
              <section className="rounded-xl border border-orange-100 bg-orange-50 p-4">
                <div className="flex items-start gap-3">
                  <span className="w-8 h-8 rounded-lg bg-white border border-orange-100 text-[#F35B04] flex items-center justify-center flex-shrink-0 shadow-sm">
                    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="m12 3-1.9 5.8a2 2 0 0 1-1.3 1.3L3 12l5.8 1.9a2 2 0 0 1 1.3 1.3L12 21l1.9-5.8a2 2 0 0 1 1.3-1.3L21 12l-5.8-1.9a2 2 0 0 1-1.3-1.3L12 3Z" />
                    </svg>
                  </span>
                  <div>
                    <h3 className="text-xs font-bold text-orange-800 uppercase tracking-wider">Resumen generado por IA</h3>
                    <p className="text-sm leading-6 text-gray-700 mt-1">{ticket.summary || 'No hay un resumen disponible.'}</p>
                  </div>
                </div>
              </section>

              <section className="rounded-xl border border-orange-100 bg-orange-50 p-4">
                <div className="flex items-start gap-3">
                  <span className="w-8 h-8 rounded-lg bg-white border border-orange-100 text-[#F35B04] flex items-center justify-center flex-shrink-0 shadow-sm">
                    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="M9 18h6" />
                      <path d="M10 22h4" />
                      <path d="M15.09 14c.18-.72.66-1.28 1.2-1.82A6 6 0 1 0 7.71 12.2c.53.52 1 1.08 1.18 1.8" />
                    </svg>
                  </span>
                  <div className="min-w-0 flex-1">
                    <h3 className="text-xs font-bold text-orange-800 uppercase tracking-wider">
                      Paso a seguir recomendado por IA
                    </h3>
                    <p className="text-sm leading-6 text-gray-700 mt-1">
                      {ticket.next_step || 'No disponible para este ticket.'}
                    </p>
                    <button
                      type="button"
                      onClick={() => onSendToAssistant(ticket)}
                      disabled={!ticket.next_step}
                      className="mt-3 inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded-lg bg-[#F35B04] hover:bg-[#c2410c] text-white font-semibold text-xs transition cursor-pointer disabled:bg-gray-200 disabled:text-gray-400 disabled:cursor-not-allowed"
                    >
                      Enviar al asistente IA
                    </button>
                  </div>
                </div>
              </section>
            </>
          )}

          <section className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
            <div className="flex items-center justify-between gap-3 mb-4">
              <div>
                <h3 className="text-sm font-bold text-gray-900">Solicitud</h3>
                <p className="text-xs text-gray-400 mt-0.5">Información enviada por el cliente</p>
              </div>
              <div className="text-right">
                <p className="text-[10px] uppercase tracking-wider font-semibold text-gray-400">Cliente</p>
                <p className="text-sm font-semibold text-gray-800">{ticket.customer_name}</p>
              </div>
            </div>
            <div className="rounded-lg border border-gray-100 bg-[#f8f9fa] p-4">
              <p className="text-sm leading-6 text-gray-700 whitespace-pre-wrap">{ticket.request_text}</p>
            </div>

            {ticket.attachment_url && (
              <div className="mt-4">
                <div className="flex items-center gap-1.5 mb-2">
                  <svg className="w-4 h-4 text-[#F35B04]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} aria-hidden="true">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M15.172 7l-6.586 6.586a2 2 0 102.828 2.828l6.414-6.586a4 4 0 00-5.656-5.656l-6.415 6.585a6 6 0 108.486 8.486L20.5 13" />
                  </svg>
                  <span className="text-xs font-semibold text-gray-600">Archivo adjunto</span>
                </div>
                {isImageAttachment ? (
                  <a
                    href={ticket.attachment_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="group block rounded-xl overflow-hidden border border-gray-200 bg-gray-50 focus:outline-none focus:ring-4 focus:ring-[#F35B04]/10"
                    aria-label="Abrir imagen adjunta en una pestaña nueva"
                  >
                    <img
                      src={ticket.attachment_url}
                      alt="Imagen adjunta al ticket"
                      className="w-full max-h-64 object-contain group-hover:opacity-90 transition-opacity"
                    />
                    <span className="flex items-center justify-between gap-3 px-3 py-2 bg-white border-t border-gray-100">
                      <span className="text-xs text-gray-500 truncate">{ticket.attachment_url.split('/').pop()}</span>
                      <span className="text-xs font-semibold text-[#F35B04] whitespace-nowrap">Ver original ↗</span>
                    </span>
                  </a>
                ) : (
                  <a
                    href={ticket.attachment_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex max-w-full items-center gap-2 text-sm font-semibold text-[#F35B04] hover:text-[#c2410c]"
                  >
                    <span className="truncate">{ticket.attachment_url.split('/').pop() || 'Abrir archivo'}</span>
                    <span aria-hidden="true">↗</span>
                  </a>
                )}
              </div>
            )}
          </section>

          <section className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
            <div className="flex items-start justify-between gap-4 mb-4">
              <div>
                <h3 className="text-sm font-bold text-gray-900">Gestión del ticket</h3>
                <p className="text-xs text-gray-400 mt-0.5">
                  {canManageTickets ? 'Los cambios de selección se guardan automáticamente.' : 'Información de clasificación y asignación.'}
                </p>
              </div>
              <span className={`text-[11px] px-2 py-1 rounded-full border font-semibold ${priorityStyles[ticket.priority] || 'bg-gray-50 text-gray-600 border-gray-200'}`}>
                Prioridad {ticket.priority}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="ticket-category" className="block text-sm font-semibold text-gray-700 mb-1.5">Categoría</label>
                <select
                  id="ticket-category"
                  value={ticket.category}
                  onChange={event => handleFieldChange({ category: event.target.value })}
                  className={fieldClass}
                  disabled={isUpdating || !canManageTickets}
                >
                  <option value="Finance">Finanzas</option>
                  <option value="Legal">Legal</option>
                  <option value="Procurement">Compras</option>
                  <option value="Operations">Operaciones</option>
                </select>
              </div>
              <div>
                <label htmlFor="ticket-priority" className="block text-sm font-semibold text-gray-700 mb-1.5">Prioridad</label>
                <select
                  id="ticket-priority"
                  value={ticket.priority}
                  onChange={event => handleFieldChange({ priority: event.target.value })}
                  className={fieldClass}
                  disabled={isUpdating || !canManageTickets}
                >
                  <option value="High">Alta</option>
                  <option value="Medium">Media</option>
                  <option value="Low">Baja</option>
                </select>
              </div>
              <div>
                <label htmlFor="ticket-status" className="block text-sm font-semibold text-gray-700 mb-1.5">Estado</label>
                <select
                  id="ticket-status"
                  value={ticket.status}
                  onChange={event => handleFieldChange({ status: event.target.value })}
                  className={fieldClass}
                  disabled={isUpdating || !canManageTickets}
                >
                  <option value="open">Abierto</option>
                  <option value="in_progress">En progreso</option>
                  <option value="resolved">Resuelto</option>
                </select>
              </div>
              <div>
                <label htmlFor="ticket-owner" className="block text-sm font-semibold text-gray-700 mb-1.5">Responsable</label>
                <select
                  id="ticket-owner"
                  value={ticket.owner || ''}
                  onChange={event => handleFieldChange({ owner: event.target.value || null })}
                  className={fieldClass}
                  disabled={isUpdating || !canManageTickets}
                >
                  <option value="">Sin asignar</option>
                  {ownerOptions.map(owner => (
                    <option key={owner} value={owner}>{owner}</option>
                  ))}
                </select>
              </div>
            </div>
          </section>

          <section className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-sm font-bold text-gray-900">Conversación</h3>
                <p className="text-xs text-gray-400 mt-0.5">Seguimiento y contexto del ticket</p>
              </div>
              <span className="text-xs font-semibold text-gray-500 bg-gray-100 px-2 py-1 rounded-full">
                {ticket.comments?.length || 0}
              </span>
            </div>

            <div className="space-y-4">
              {ticket.comments?.map(comment => (
                <article key={comment.id} className="flex items-start gap-3">
                  <div className="w-8 h-8 rounded-full bg-orange-50 text-[#F35B04] flex items-center justify-center text-xs font-bold flex-shrink-0" aria-hidden="true">
                    {comment.author.trim().charAt(0).toUpperCase() || '?'}
                  </div>
                  <div className="min-w-0 flex-1 rounded-xl rounded-tl-sm bg-gray-50 border border-gray-100 px-3.5 py-3">
                    <div className="flex flex-wrap items-center justify-between gap-1 mb-1">
                      <span className="text-xs font-bold text-gray-800">{comment.author}</span>
                      <time className="text-[10px] text-gray-400" dateTime={comment.created_at}>
                        {formatDate(comment.created_at, true)}
                      </time>
                    </div>
                    <p className="text-sm text-gray-700 leading-5 whitespace-pre-wrap">{comment.text}</p>
                  </div>
                </article>
              ))}
              {(!ticket.comments || ticket.comments.length === 0) && (
                <div className="text-center py-6 rounded-xl border border-dashed border-gray-200 bg-gray-50/50">
                  <p className="text-sm font-semibold text-gray-500">Aún no hay comentarios</p>
                  <p className="text-xs text-gray-400 mt-1">Inicia la conversación para dar seguimiento.</p>
                </div>
              )}
            </div>

            <form onSubmit={handleSubmitComment} className="mt-5 pt-5 border-t border-gray-100">
              <label htmlFor="ticket-comment" className="block text-sm font-semibold text-gray-700 mb-1.5">
                Agregar comentario
              </label>
              <textarea
                id="ticket-comment"
                placeholder={`Escribe como ${user.name}...`}
                value={commentText}
                onChange={event => setCommentText(event.target.value)}
                className={`${fieldClass} h-24 py-2.5 resize-none`}
                required
                disabled={isCommenting}
              />
              <div className="flex items-center justify-between gap-3 mt-3">
                <p className="text-xs text-gray-400">El comentario será visible en el historial.</p>
                <button
                  type="submit"
                  className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#F35B04] hover:bg-[#c2410c] text-white font-semibold shadow-sm transition text-sm disabled:opacity-50 disabled:cursor-not-allowed"
                  disabled={isCommenting || !commentText.trim()}
                >
                  {isCommenting ? 'Publicando...' : 'Publicar comentario'}
                </button>
              </div>
            </form>
          </section>

          <p className="text-center text-[11px] text-gray-400 pb-1">
            Última actualización: {formatDate(ticket.updated_at, true)}
          </p>
        </div>
        )}
      </div>
    </div>
  );
}
