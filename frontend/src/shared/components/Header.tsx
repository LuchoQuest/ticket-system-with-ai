import type { AuthUser } from '../../features/auth/types';
import { roleLabels } from '../../features/auth/service';

interface HeaderProps {
  user: AuthUser;
  onLogout?: () => void;
  onNavigateToConfig?: () => void;
}

export default function Header({ user, onLogout, onNavigateToConfig }: HeaderProps) {
  const userInitials = user.name
    .split(' ')
    .map(part => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <header className="fixed top-0 left-0 right-0 h-[70px] bg-white border-b border-gray-200 flex items-center justify-between px-8 z-50 shadow-sm">
      <div className="flex items-center gap-4">
        <div className="flex items-center">
          <div className="flex items-center gap-2">
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="32"
              height="32"
              viewBox="0 0 24 24"
              fill="none"
              stroke="#EC5D01"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="text-[#EC5D01]"
            >
              <polyline points="22 12 18 12 15 21 9 3 6 12 2 12" />
            </svg>
            
            <span className="font-extrabold text-lg text-gray-800 tracking-tight flex items-center">
              Sysdatec<span className="text-[#EC5D01]">Corp</span>
            </span>
          </div>
        </div>

        <div className="w-[4px] h-[30px] bg-[#EC5D01] mx-3 rounded-full"></div>

        <div className="flex flex-col text-left">
          <h1 className="text-md font-bold text-gray-800 leading-tight">AI Ticket Workspace</h1>
          <p className="text-xs text-gray-500 leading-none mt-0.5">Mesa de Ayuda Inteligente</p>
        </div>
      </div>

      <div className="flex items-center gap-4">
        <div className="flex items-center gap-3">
          <div className="text-right flex flex-col justify-center">
            <p className="text-sm font-semibold text-gray-800 leading-tight">{user.name}</p>
            <p className="text-xs text-gray-500 leading-none mt-0.5">{roleLabels[user.role]}</p>
          </div>

          <button
            onClick={onNavigateToConfig}
            className="w-10 h-10 rounded-full bg-[#EC5D01]/10 text-[#EC5D01] hover:bg-[#EC5D01]/20 border border-[#EC5D01]/20 font-bold flex items-center justify-center transition cursor-pointer"
            title="Mis Datos"
          >
            {userInitials}
          </button>

          <button
            onClick={onLogout}
            className="p-2 text-gray-400 hover:text-red-600 rounded-full hover:bg-gray-100 transition cursor-pointer"
            title="Cerrar sesión"
          >
            <svg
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
              <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"></path>
              <polyline points="16 17 21 12 16 7"></polyline>
              <line x1="21" y1="12" x2="9" y2="12"></line>
            </svg>
          </button>
        </div>
      </div>
    </header>
  );
}
