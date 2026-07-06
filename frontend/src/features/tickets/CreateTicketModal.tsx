import { useState } from 'react';
import TicketForm from './TicketForm';
import type { Ticket } from '../../shared/types/ticket';
import type { AuthUser } from '../auth/types';

interface CreateTicketModalProps {
  user: AuthUser;
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (data: FormData) => Promise<Ticket>;
}

type StepStatus = 'pending' | 'loading' | 'success' | 'hidden';

export default function CreateTicketModal({ user, isOpen, onClose, onSubmit }: CreateTicketModalProps) {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [hasImage, setHasImage] = useState(false);

  const [stepSaving, setStepSaving] = useState<StepStatus>('pending');
  const [stepImage, setStepImage] = useState<StepStatus>('hidden');
  const [stepClassifying, setStepClassifying] = useState<StepStatus>('pending');
  const [stepCategory, setStepCategory] = useState<StepStatus>('pending');
  const [stepPriority, setStepPriority] = useState<StepStatus>('pending');
  const [stepSummary, setStepSummary] = useState<StepStatus>('pending');

  const [classifiedCategory, setClassifiedCategory] = useState('');
  const [classifiedPriority, setClassifiedPriority] = useState('');

  if (!isOpen) return null;

  const delay = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

  const resetSteps = (withImage: boolean) => {
    setStepSaving('loading');
    setStepImage(withImage ? 'pending' : 'hidden');
    setStepClassifying('pending');
    setStepCategory('pending');
    setStepPriority('pending');
    setStepSummary('pending');
  };

  const handleSubmit = async (formData: FormData) => {
    const imageFile = formData.get('image') as File | null;
    const withImage = !!(imageFile && imageFile.size > 0);
    setHasImage(withImage);

    setIsSubmitting(true);
    resetSteps(withImage);

    try {
      if (withImage) {
        setStepSaving('loading');
      }

      const newTicket = await onSubmit(formData);

      setClassifiedCategory(newTicket.category);
      setClassifiedPriority(newTicket.priority);

      setStepSaving('success');

      if (withImage) {
        setStepImage('loading');
        await delay(900);
        setStepImage('success');
      }

      setStepClassifying('loading');
      await delay(900);
      setStepClassifying('success');

      setStepCategory('loading');
      await delay(600);
      setStepCategory('success');

      setStepPriority('loading');
      await delay(600);
      setStepPriority('success');

      setStepSummary('loading');
      await delay(600);
      setStepSummary('success');

      await delay(700);
      setIsSubmitting(false);
      onClose();
    } catch (error) {
      setIsSubmitting(false);
      throw error instanceof Error
        ? error
        : new Error('No fue posible procesar el ticket. Inténtalo nuevamente.');
    }
  };

  const renderStepIcon = (status: StepStatus) => {
    if (status === 'loading') {
      return (
        <div className="w-5 h-5 rounded-full border-2 border-orange-500 border-t-transparent animate-spin flex-shrink-0" />
      );
    }
    if (status === 'success') {
      return (
        <span className="w-5 h-5 flex items-center justify-center text-green-600 font-bold flex-shrink-0 text-base">✓</span>
      );
    }
    return (
      <div className="w-5 h-5 rounded-full border-2 border-gray-200 flex-shrink-0" />
    );
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
      <div
        className="absolute inset-0 bg-black/50 backdrop-blur-sm transition-opacity"
        onClick={() => !isSubmitting && onClose()}
      />

      <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-[560px] max-h-[90vh] overflow-hidden flex flex-col animate-slide-in">

        <div className="flex justify-between items-start p-6 pb-4 border-b border-gray-150">
          <div className="text-left flex-1">
            <div className="flex items-center gap-2">
              <svg
                className="text-[#ea580c] flex-shrink-0"
                xmlns="http://www.w3.org/2000/svg"
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M2 9a3 3 0 0 1 0-6h20a3 3 0 0 1 0 6V5a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v4z" />
                <path d="M22 15a3 3 0 0 1 0 6H2c-.1 0 0 0 0 0a3 3 0 0 1 0-6v4a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-4z" />
                <line x1="2" y1="12" x2="22" y2="12" />
              </svg>
              <h3 className="text-xl font-bold text-gray-800 leading-tight">Crear Ticket</h3>
            </div>
            <p className="text-sm text-gray-500 mt-1">Ingresa los datos</p>
          </div>
          {!isSubmitting && (
            <button
              onClick={onClose}
              className="text-gray-400 hover:text-gray-800 p-1 transition cursor-pointer"
            >
              <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <line x1="18" y1="6" x2="6" y2="18" />
                <line x1="6" y1="6" x2="18" y2="18" />
              </svg>
            </button>
          )}
        </div>

        <div className="p-6 overflow-y-auto flex-1">
          {isSubmitting && (
            <div className="flex flex-col items-center justify-center py-6">
              <div className="w-36 h-36 flex items-center justify-center mb-6">
                <div className="w-16 h-16 rounded-full border-4 border-[#F35B04] border-t-transparent animate-spin" />
              </div>

              <h3 className="text-lg font-bold text-gray-800 mb-6">Procesando solicitud...</h3>

              <div className="w-full max-w-xs space-y-3.5 text-left">

                <div className="flex items-center gap-3">
                  {renderStepIcon(stepSaving)}
                  <span className={`text-sm font-semibold ${stepSaving === 'loading' ? 'text-orange-600 animate-pulse'
                    : stepSaving === 'success' ? 'text-green-700'
                      : 'text-gray-400'
                    }`}>
                    {stepSaving === 'loading' && hasImage
                      ? 'Enviando imagen al servidor...'
                      : stepSaving === 'success'
                        ? 'Ticket guardado'
                        : 'Guardando ticket...'}
                  </span>
                </div>

                {stepImage !== 'hidden' && (
                  <div className="flex items-center gap-3">
                    {renderStepIcon(stepImage)}
                    <span className={`text-sm font-semibold ${stepImage === 'loading' ? 'text-orange-600 animate-pulse'
                      : stepImage === 'success' ? 'text-green-700'
                        : 'text-gray-400'
                      }`}>
                      {stepImage === 'loading'
                        ? 'Analizando imagen...'
                        : stepImage === 'success'
                          ? 'Imagen analizada'
                          : 'Preparando análisis de imagen...'}
                    </span>
                  </div>
                )}

                <div className="flex items-center gap-3">
                  {renderStepIcon(stepClassifying)}
                  <span className={`text-sm font-semibold ${stepClassifying === 'loading' ? 'text-orange-600 animate-pulse'
                    : stepClassifying === 'success' ? 'text-green-700'
                      : 'text-gray-400'
                    }`}>
                    {stepClassifying === 'loading'
                      ? 'Clasificando...'
                      : stepClassifying === 'success'
                        ? 'Clasificación completada'
                        : 'Clasificando...'
                    }
                  </span>
                </div>

                <div className="flex items-center gap-3">
                  {renderStepIcon(stepCategory)}
                  <span className={`text-sm font-semibold ${stepCategory === 'loading' ? 'text-orange-600'
                    : stepCategory === 'success' ? 'text-green-700'
                      : 'text-gray-400'
                    }`}>
                    {stepCategory === 'success'
                      ? `Categoría: ${classifiedCategory}`
                      : 'Determinando categoría...'}
                  </span>
                </div>

                <div className="flex items-center gap-3">
                  {renderStepIcon(stepPriority)}
                  <span className={`text-sm font-semibold ${stepPriority === 'loading' ? 'text-orange-600'
                    : stepPriority === 'success' ? 'text-green-700'
                      : 'text-gray-400'
                    }`}>
                    {stepPriority === 'success'
                      ? `Prioridad: ${classifiedPriority}`
                      : 'Determinando prioridad...'}
                  </span>
                </div>

                <div className="flex items-center gap-3">
                  {renderStepIcon(stepSummary)}
                  <span className={`text-sm font-semibold ${stepSummary === 'loading' ? 'text-orange-600'
                    : stepSummary === 'success' ? 'text-green-700'
                      : 'text-gray-400'
                    }`}>
                    {stepSummary === 'success' ? 'Resumen generado' : 'Generando resumen...'}
                  </span>
                </div>

              </div>
            </div>
          )}
          <div className={isSubmitting ? 'hidden' : ''}>
            <TicketForm user={user} onSubmit={handleSubmit} onCancel={onClose} />
          </div>
        </div>

      </div>
    </div>
  );
}
