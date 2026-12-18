import { NavLink } from 'react-router-dom';
import {
  BarChart3,
  BookCheck,
  BookOpen,
  ClipboardList,
  CornerDownLeft,
  IndianRupee,
  Layers,
  LayoutDashboard,
  Library,
  LogOut,
  Settings,
  Users,
  X,
} from 'lucide-react';

const navItems = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/books', label: 'Books', icon: Library, end: false },
  { to: '/members', label: 'Members', icon: Users, end: false },
  { to: '/issues/new', label: 'Issue Books', icon: BookCheck, end: true },
  { to: '/issues', label: 'Issued Books', icon: ClipboardList, end: true },
  { to: '/returns', label: 'Return Books', icon: CornerDownLeft, end: true },
  { to: '/fines', label: 'Fine Management', icon: IndianRupee, end: false },
  { to: '/reports', label: 'Reports', icon: BarChart3, end: false },
  { to: '/masters', label: 'Masters', icon: Layers, end: false },
];

/**
 * Responsive Emerald Green sidebar navigation (sticky on desktop, slide-over drawer on mobile).
 */
export function Sidebar({ isOpen, onClose, onLogout }) {

  return (
    <>
      {isOpen && (
        <div
          className="fixed inset-0 z-30 bg-black/40 lg:hidden"
          onClick={onClose}
          aria-hidden="true"
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-40 w-64 bg-[#064E3B] text-white flex flex-col transition-transform duration-200 lg:sticky lg:top-0 lg:h-screen lg:translate-x-0 shrink-0 ${
          isOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="h-16 px-5 flex items-center justify-between border-b border-[#047857]/60">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-[#047857] text-[#D1FAE5]">
              <BookOpen className="w-5 h-5" />
            </div>
            <div>
              <span className="block text-sm font-bold tracking-tight text-white">
                LibraryDesk
              </span>
              <span className="block text-[11px] font-semibold text-[#6EE7B7]">
                Admin Portal
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close sidebar"
            className="p-1.5 rounded-lg text-[#D1FAE5] hover:bg-[#047857] lg:hidden cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="flex-1 px-3 py-5 space-y-1 overflow-y-auto" aria-label="Main navigation">
          {navItems.map((item) => {
            const IconComponent = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                onClick={onClose}
                className={({ isActive }) =>
                  `flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-semibold transition-all duration-150 ${
                    isActive
                      ? 'bg-[#047857] text-white font-bold shadow-xs translate-x-0.5'
                      : 'text-[#ECFDF5] hover:bg-[#047857]/60 hover:text-white hover:translate-x-0.5'
                  }`
                }
              >
                <IconComponent className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </NavLink>
            );
          })}

          <NavLink
            to="/settings"
            onClick={onClose}
            className={({ isActive }) =>
              `flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-semibold transition-all duration-150 ${
                isActive
                  ? 'bg-[#047857] text-white font-bold shadow-xs translate-x-0.5'
                  : 'text-[#ECFDF5] hover:bg-[#047857]/60 hover:text-white hover:translate-x-0.5'
              }`
            }
          >
            <Settings className="w-4 h-4 shrink-0" />
            <span>Settings</span>
          </NavLink>
        </nav>

        <div className="p-3 border-t border-[#047857]/60">
          <button
            type="button"
            onClick={onLogout}
            className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-semibold text-[#ECFDF5] hover:bg-[#047857]/60 hover:text-white transition-colors cursor-pointer"
          >
            <LogOut className="w-4 h-4 shrink-0" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>
    </>
  );
}
