import { useState, useRef } from 'react';
import type { AuthUser } from '../auth/types';

interface TicketFormProps {
  user: AuthUser;
  onSubmit: (data: FormData) => Promise<void>;
  onCancel?: () => void;
}

export default function TicketForm({ user, onSubmit, onCancel }: TicketFormProps) {
  const isCustomer = user.role === 'customer';
  const [title, setTitle] = useState('');
  const [customerName, setCustomerName] = useState(isCustomer ? user.name : '');
  const [requestText, setRequestText] = useState('');
  const [attachmentUrl, setAttachmentUrl] = useState('');
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileSelect = (file: File | null) => {
    if (!file) return;
    if (attachmentUrl.trim()) {
      setError('Usa una URL o sube una imagen, no ambas.');
      return;
    }
    const allowed = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'];
    const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
    const allowedExt = ['jpg', 'jpeg', 'jfif', 'jif', 'png', 'gif', 'webp', 'bmp', 'avif'];
    if (!allowed.includes(file.type) && !allowedExt.includes(ext)) {
      setError('Solo se permiten imágenes (JPEG, PNG, GIF, WEBP)');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setError('La imagen no puede superar los 10 MB');
      return;
    }
    setError(null);
    setImageFile(file);
    const reader = new FileReader();
    reader.onload = (e) => setImagePreview(e.target?.result as string);
    reader.readAsDataURL(file);
  };

  const removeImage = () => {
    setImageFile(null);
    setImagePreview(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const onDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const onDragLeave = () => setIsDragging(false);

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (attachmentUrl.trim()) return;
    const file = e.dataTransfer.files[0] ?? null;
    handleFileSelect(file);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const finalCustomerName = isCustomer ? user.name : customerName.trim();
    if (!title.trim() || !finalCustomerName || !requestText.trim()) return;

    setIsSubmitting(true);
    setError(null);

    try {
      const formData = new FormData();
      formData.append('title', title.trim());
      formData.append('customer_name', finalCustomerName);
      formData.append('request_text', requestText.trim());
      if (attachmentUrl.trim()) {
        formData.append('attachment_url', attachmentUrl.trim());
      }
      if (imageFile) {
        formData.append('image', imageFile);
      }
      await onSubmit(formData);
      setTitle('');
      setCustomerName(isCustomer ? user.name : '');
      setRequestText('');
      setAttachmentUrl('');
      removeImage();
    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : 'No fue posible crear el ticket. Inténtalo nuevamente.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="text-left space-y-4">
      {error && (
        <div className="p-3 bg-red-50 text-red-700 border border-red-200 rounded-lg text-sm mb-4">
          {error}
        </div>
      )}

      <div>
        <label className="block text-sm font-semibold text-gray-700 mb-1.5">Titulo *</label>
        <input
          type="text"
          value={title}
          onChange={e => setTitle(e.target.value)}
          placeholder="Ej. No puedo acceder a mi cuenta"
          className="w-full h-10 px-3 py-2 border border-slate-300 rounded-md bg-[#f8f9fa] text-sm focus:border-[#F35B04] focus:ring-4 focus:ring-[#F35B04]/10 focus:bg-white focus:outline-none transition"
          required
          disabled={isSubmitting}
        />
      </div>

      <div>
        <label className="block text-sm font-semibold text-gray-700 mb-1.5">Nombre del Cliente *</label>
        <input
          type="text"
          value={isCustomer ? user.name : customerName}
          onChange={e => setCustomerName(e.target.value)}
          readOnly={isCustomer}
          placeholder="ej. Juan Pérez"
          className="w-full h-10 px-3 py-2 border border-slate-300 rounded-md bg-[#f8f9fa] text-sm focus:border-[#F35B04] focus:ring-4 focus:ring-[#F35B04]/10 focus:bg-white focus:outline-none transition"
          required
          disabled={isSubmitting}
        />
      </div>

      <div>
        <label className="block text-sm font-semibold text-gray-700 mb-1.5">Descripción de la Solicitud *</label>
        <textarea
          value={requestText}
          onChange={e => setRequestText(e.target.value)}
          placeholder="Describe el problema detalladamente..."
          className="w-full h-24 px-3 py-2 border border-slate-300 rounded-md bg-[#f8f9fa] text-sm focus:border-[#F35B04] focus:ring-4 focus:ring-[#F35B04]/10 focus:bg-white focus:outline-none transition resize-none"
          required
          disabled={isSubmitting}
        />
      </div>

      <div>
        <label className="block text-sm font-semibold text-gray-700 mb-1.5">
          URL del Adjunto
          <span className="ml-1 text-xs font-normal text-gray-400">(Opcional)</span>
        </label>
        <input
          type="url"
          value={attachmentUrl}
          onChange={e => {
            setAttachmentUrl(e.target.value);
            setError(null);
          }}
          placeholder="https://ejemplo.com/documento.pdf"
          className="w-full h-10 px-3 py-2 border border-slate-300 rounded-md bg-[#f8f9fa] text-sm focus:border-[#F35B04] focus:ring-4 focus:ring-[#F35B04]/10 focus:bg-white focus:outline-none transition disabled:cursor-not-allowed disabled:text-gray-500 disabled:bg-gray-100"
          disabled={isSubmitting || !!imageFile}
        />
        <p className="text-xs text-gray-400 mt-1.5">
          Enlace HTTP o HTTPS a un documento, imagen u otro recurso.
        </p>

        <div className="flex items-center gap-3 my-4" aria-hidden="true">
          <div className="h-px flex-1 bg-gray-200" />
          <span className="text-[11px] font-semibold uppercase tracking-wider text-gray-400">o sube una imagen</span>
          <div className="h-px flex-1 bg-gray-200" />
        </div>

        {imagePreview ? (
          <div className="relative rounded-xl border-2 border-[#F35B04]/30 bg-orange-50 overflow-hidden">
            <img
              src={imagePreview}
              alt="Vista previa"
              className="w-full max-h-48 object-contain py-2"
            />
            <div className="flex items-center justify-between px-3 py-2 bg-white border-t border-orange-100">
              <div className="flex items-center gap-2 min-w-0">
                <svg className="w-4 h-4 text-[#F35B04] flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                </svg>
                <span className="text-xs text-gray-600 font-medium truncate">{imageFile?.name}</span>
                <span className="text-xs text-gray-400 flex-shrink-0">
                  ({imageFile ? (imageFile.size / 1024).toFixed(1) : 0} KB)
                </span>
              </div>
              <button
                type="button"
                onClick={removeImage}
                disabled={isSubmitting}
                className="flex-shrink-0 ml-2 text-xs text-red-500 hover:text-red-700 font-semibold transition"
              >
                Eliminar
              </button>
            </div>
          </div>
        ) : (
          <div
            onDragOver={onDragOver}
            onDragLeave={onDragLeave}
            onDrop={onDrop}
            onClick={() => !isSubmitting && !attachmentUrl.trim() && fileInputRef.current?.click()}
            className={`
              relative flex flex-col items-center justify-center gap-2 h-28 rounded-xl border-2 border-dashed cursor-pointer transition-all
              ${isDragging
                ? 'border-[#F35B04] bg-orange-50 scale-[1.01]'
                : 'border-slate-300 bg-[#f8f9fa] hover:border-[#F35B04]/60 hover:bg-orange-50/30'
              }
              ${isSubmitting || attachmentUrl.trim() ? 'pointer-events-none opacity-50' : ''}
            `}
          >
            <svg className={`w-8 h-8 transition-colors ${isDragging ? 'text-[#F35B04]' : 'text-slate-400'}`} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M2.25 15.75l5.159-5.159a2.25 2.25 0 013.182 0l5.159 5.159m-1.5-1.5l1.409-1.409a2.25 2.25 0 013.182 0l2.909 2.909M13.5 12h.008v.008H13.5V12zm0 0a2.25 2.25 0 11-4.5 0 2.25 2.25 0 014.5 0z" />
            </svg>
            <div className="text-center">
              <p className="text-sm font-semibold text-gray-600">
                {isDragging ? 'Suelta la imagen aquí' : 'Arrastra una imagen o haz clic'}
              </p>
              <p className="text-xs text-gray-400 mt-0.5">JPEG, JFIF, PNG, GIF, WEBP — máx. 10 MB</p>
            </div>
          </div>
        )}

        <input
          ref={fileInputRef}
          type="file"
          accept="image/jpeg,image/png,image/gif,image/webp,image/bmp,image/avif,.jfif,.jif"
          className="hidden"
          onChange={e => handleFileSelect(e.target.files?.[0] ?? null)}
          disabled={isSubmitting || !!attachmentUrl.trim()}
        />
      </div>

      <div className="flex justify-end gap-3 pt-5 border-t border-gray-100 mt-6">
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            className="px-5 py-2.5 rounded-lg border border-gray-200 text-gray-600 font-semibold hover:bg-gray-50 transition cursor-pointer text-sm"
            disabled={isSubmitting}
          >
            Cancelar
          </button>
        )}
        <button
          type="submit"
          className="px-5 py-2.5 rounded-lg bg-[#F35B04] hover:bg-[#c2410c] text-white font-semibold shadow-sm hover:shadow-lg transition cursor-pointer text-sm disabled:opacity-50"
          disabled={isSubmitting}
        >
          {isSubmitting ? 'Procesando...' : 'Crear Ticket'}
        </button>
      </div>
    </form>
  );
}
