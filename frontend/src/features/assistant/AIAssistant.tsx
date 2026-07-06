import { useEffect, useRef, useState } from 'react';
import type { AuthUser } from '../auth/types';
import {
  confirmAssistantAction,
  fetchAssistantHistory,
  sendAssistantMessage,
  type AssistantMessageContext,
  type AssistantResponse
} from '../../shared/services/api';

export interface AssistantPreparedDraft {
  text: string;
  ticketId: number;
}

interface Props {
  user: AuthUser;
  onRefreshTickets: () => Promise<void>;
  onSelectTicket: (id: number) => void;
  initialDraft?: AssistantPreparedDraft | null;
  onDraftConsumed?: () => void;
}

interface ChatMessage {
  id: string;
  role: 'assistant' | 'user';
  text: string;
  confirmation?: { id: string; description: string };
}

const getStarterMessages = (user: AuthUser): ChatMessage[] => [{
  id: 'starter',
  role: 'assistant',
  text: user.role === 'customer'
    ? `Hola, ${user.name}. Puedo ayudarte a crear un ticket, consultar el estado o los detalles de tus tickets y orientarte con tu solicitud. Solo tengo acceso a tus tickets y no puedo cambiar su prioridad, estado ni responsable.`
    : 'Hola. Puedo crear y resumir tickets, revisar carga de trabajo y actualizar prioridad, estado o responsable.'
}];

const suggestions = [
  'Dame un resumen de la carga actual',
  'Crea un ticket para Acme: el portal de pagos no funciona',
  'Resume el ticket 1',
  'Cambia la prioridad del ticket 1 a alta'
];

export default function AIAssistant({
  user,
  onRefreshTickets,
  onSelectTicket,
  initialDraft,
  onDraftConsumed
}: Props) {
  const isCustomer = user.role === 'customer';
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [pendingDraft, setPendingDraft] = useState(initialDraft?.text || '');
  const [pendingTicketId, setPendingTicketId] = useState<number | null>(
    initialDraft?.ticketId || null
  );
  const [isEditingDraft, setIsEditingDraft] = useState(false);
  const [busy, setBusy] = useState(false);
  const [loadingHistory, setLoadingHistory] = useState(true);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!initialDraft?.text.trim()) return;
    onDraftConsumed?.();
  }, [initialDraft, onDraftConsumed]);

  useEffect(() => {
    let active = true;
    const starterMessages = getStarterMessages(user);
    fetchAssistantHistory(user.email)
      .then(history => {
        if (!active) return;
        setMessages(history.length
          ? history.map(item => ({
              id: `history-${item.id}`,
              role: item.role,
              text: item.message,
              confirmation: item.confirmation_id && item.confirmation_description
                ? {
                    id: item.confirmation_id,
                    description: item.confirmation_description
                  }
                : undefined
            }))
          : starterMessages);
      })
      .catch(() => {
        if (active) setMessages(starterMessages);
      })
      .finally(() => {
        if (active) setLoadingHistory(false);
      });
    return () => { active = false; };
  }, [user]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, busy]);

  const appendResponse = async (response: AssistantResponse) => {
    setMessages(current => [...current, {
      id: `assistant-${Date.now()}`,
      role: 'assistant',
      text: response.reply,
      confirmation: response.confirmation
    }]);
    if (
      response.action?.type === 'ticket_updated'
      || response.action?.type === 'tickets_updated'
      || response.action?.type === 'ticket_created'
    ) {
      await onRefreshTickets();
    }
  };

  const appendError = (error: unknown) => {
    const message = error instanceof Error ? error.message : 'No pude procesar la solicitud.';
    setMessages(current => [...current, {
      id: `error-${Date.now()}`,
      role: 'assistant',
      text: message
    }]);
  };

  const submitMessage = async (text: string, context?: AssistantMessageContext) => {
    const value = text.trim();
    if (!value || busy) return;
    setMessages(current => [...current, {
      id: `user-${Date.now()}`,
      role: 'user',
      text: value
    }]);
    setInput('');
    setBusy(true);
    try {
      await appendResponse(await sendAssistantMessage(value, user, context));
    } catch (error) {
      appendError(error);
    } finally {
      setBusy(false);
    }
  };

  const handleComposerSubmit = () => {
    const preparedMessage = pendingDraft.trim();
    const userInstruction = input.trim();
    const value = [preparedMessage, userInstruction].filter(Boolean).join('\n\n');
    if (!value || busy) return;
    const context: AssistantMessageContext | undefined =
      preparedMessage && pendingTicketId
        ? {
            source: 'recommended_step',
            ticketId: pendingTicketId,
            preparedMessage,
            userInstruction: userInstruction || undefined
          }
        : undefined;
    setPendingDraft('');
    setPendingTicketId(null);
    setIsEditingDraft(false);
    submitMessage(value, context);
  };

  const handleConfirmation = async (
    messageId: string,
    confirmationId: string,
    approved: boolean
  ) => {
    if (busy) return;
    setBusy(true);
    setMessages(current => current.map(message =>
      message.id === messageId ? { ...message, confirmation: undefined } : message
    ));
    try {
      await appendResponse(await confirmAssistantAction(confirmationId, approved, user));
    } catch (error) {
      appendError(error);
    } finally {
      setBusy(false);
    }
  };

  const ticketIds = messages
    .flatMap(message => Array.from(message.text.matchAll(/#(\d+)/g), match => Number(match[1])))
    .filter((id, index, ids) => Number.isFinite(id) && ids.indexOf(id) === index)
    .slice(-4);

  return (
    <section className={`grid grid-cols-1 gap-6 ${
      isCustomer ? '' : 'xl:grid-cols-[minmax(0,1fr)_320px]'
    }`}>
      <div className="bg-white border border-gray-200 rounded-xl shadow-sm overflow-hidden min-h-[620px] flex flex-col">
        <div className="p-5 border-b border-gray-100 flex items-center justify-between gap-4">
          <div className="text-left">
            <p className="text-xs font-bold uppercase tracking-wider text-[#EC5D01]">Asistente IA</p>
            <h3 className="text-lg font-extrabold text-gray-900 mt-0.5">Operaciones con tickets</h3>
          </div>
          <div className="text-right">
            <span className="block text-xs font-semibold text-gray-600 bg-gray-50 border border-gray-200 rounded-lg px-3 py-1.5">
              {user.role}
            </span>
            <span className="block text-[11px] text-gray-400 mt-1.5">Historial guardado</span>
          </div>
        </div>

        <div className="flex-1 p-5 overflow-y-auto space-y-3 bg-gray-50/60 max-h-[560px]">
          {loadingHistory && (
            <div className="text-left text-xs font-semibold text-gray-400 px-2">
              Cargando historial...
            </div>
          )}
          {!loadingHistory && messages.map(message => (
            <div
              key={message.id}
              className={`flex ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              <div className={`max-w-[82%] rounded-lg px-4 py-3 text-sm whitespace-pre-wrap text-left border ${
                message.role === 'user'
                  ? 'bg-[#F35B04] text-white border-[#F35B04]'
                  : 'bg-white text-gray-800 border-gray-200 shadow-sm'
              }`}>
                {message.text}
                {message.confirmation && (
                  <div className="flex flex-wrap gap-2 mt-3 pt-3 border-t border-gray-100">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleConfirmation(message.id, message.confirmation!.id, true)}
                      className="text-xs font-bold text-white bg-[#F35B04] hover:bg-[#c2410c] disabled:bg-gray-300 rounded-lg px-3 py-2 transition cursor-pointer"
                    >
                      Confirmar
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleConfirmation(message.id, message.confirmation!.id, false)}
                      className="text-xs font-bold text-gray-700 bg-gray-100 hover:bg-gray-200 disabled:text-gray-400 rounded-lg px-3 py-2 transition cursor-pointer"
                    >
                      Cancelar
                    </button>
                  </div>
                )}
              </div>
            </div>
          ))}
          {busy && (
            <div className="text-left text-xs font-semibold text-gray-400 px-2">
              Pensando y revisando tickets...
            </div>
          )}
          <div ref={endRef} />
        </div>

        <form
          onSubmit={event => {
            event.preventDefault();
            handleComposerSubmit();
          }}
          className="p-4 border-t border-gray-100 bg-white"
        >
          {pendingDraft && (
            <div className="mb-3 rounded-xl border border-orange-200 bg-orange-50 p-3 text-left">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-orange-800 mb-1.5">
                    Mensaje preparado
                  </p>
                  {isEditingDraft ? (
                    <textarea
                      value={pendingDraft}
                      onChange={event => setPendingDraft(event.target.value)}
                      rows={Math.max(
                        3,
                        pendingDraft.split('\n').length + Math.ceil(pendingDraft.length / 85)
                      )}
                      disabled={busy || loadingHistory}
                      className="w-full resize-none rounded-lg border border-orange-200 bg-white px-3 py-2 text-sm leading-6 text-gray-800 focus:border-[#F35B04] focus:outline-none focus:ring-2 focus:ring-orange-200"
                      aria-label="Editar mensaje preparado"
                    />
                  ) : (
                    <p className="whitespace-pre-wrap break-words text-sm leading-6 text-gray-800">
                      {pendingDraft}
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => setIsEditingDraft(current => !current)}
                  disabled={busy || loadingHistory}
                  className="w-8 h-8 flex-shrink-0 inline-flex items-center justify-center rounded-lg border border-orange-200 bg-white text-[#F35B04] hover:bg-orange-100 transition cursor-pointer disabled:text-gray-300 disabled:cursor-not-allowed"
                  aria-label={isEditingDraft ? 'Terminar edición' : 'Editar mensaje preparado'}
                  title={isEditingDraft ? 'Terminar edición' : 'Editar mensaje preparado'}
                >
                  {isEditingDraft ? (
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="m5 12 4 4L19 6" />
                    </svg>
                  ) : (
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="M12 20h9" />
                      <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" />
                    </svg>
                  )}
                </button>
              </div>
            </div>
          )}
          <div className="flex gap-2">
            <input
              value={input}
              onChange={event => setInput(event.target.value)}
              placeholder={pendingDraft
                ? 'Añade una instrucción opcional...'
                : isCustomer
                  ? 'Ej: crea un ticket porque no puedo ingresar al portal'
                  : 'Ej: cambia la prioridad del ticket 3 a alta'}
              disabled={busy || loadingHistory}
              className="flex-1 border border-gray-200 rounded-lg px-3 py-2.5 text-sm focus:ring-2 focus:ring-[#F35B04]/20 focus:border-[#F35B04] focus:outline-none"
            />
            <button
              type="submit"
              disabled={busy || loadingHistory || (!pendingDraft.trim() && !input.trim())}
              className="h-[42px] w-[42px] rounded-lg bg-[#F35B04] hover:bg-[#c2410c] disabled:bg-gray-200 disabled:text-gray-400 text-white flex items-center justify-center transition cursor-pointer"
              title="Enviar"
            >
              <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="m22 2-7 20-4-9-9-4Z" />
                <path d="M22 2 11 13" />
              </svg>
            </button>
          </div>
        </form>
      </div>

      {!isCustomer && (
        <aside className="space-y-4">
          <div className="bg-white border border-gray-200 rounded-xl shadow-sm p-4 text-left">
            <h4 className="text-sm font-bold text-gray-900 mb-3">Comandos rápidos</h4>
            <div className="space-y-2">
              {suggestions.map(suggestion => (
                <button
                  type="button"
                  key={suggestion}
                  disabled={busy || loadingHistory}
                  onClick={() => submitMessage(suggestion)}
                  className="w-full text-left text-xs font-semibold text-gray-600 bg-gray-50 hover:bg-orange-50 hover:text-[#c2410c] disabled:text-gray-300 border border-gray-200 hover:border-orange-100 rounded-lg px-3 py-2 transition cursor-pointer"
                >
                  {suggestion}
                </button>
              ))}
            </div>
          </div>

          {ticketIds.length > 0 && (
            <div className="bg-white border border-gray-200 rounded-xl shadow-sm p-4 text-left">
              <h4 className="text-sm font-bold text-gray-900 mb-3">Tickets mencionados</h4>
              <div className="flex flex-wrap gap-2">
                {ticketIds.map(id => (
                  <button
                    type="button"
                    key={id}
                    onClick={() => onSelectTicket(id)}
                    className="text-xs font-bold text-[#F35B04] bg-orange-50 hover:bg-orange-100 border border-orange-100 rounded-lg px-3 py-1.5 transition cursor-pointer"
                  >
                    #{id}
                  </button>
                ))}
              </div>
            </div>
          )}
        </aside>
      )}
    </section>
  );
}
