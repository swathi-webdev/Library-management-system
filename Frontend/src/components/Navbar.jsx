import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Bell,
  Calendar,
  ChevronDown,
  KeyRound,
  LogOut,
  Menu,
  Search,
  ShieldCheck,
  UserCircle2,
  X,
} from 'lucide-react';
import { fetchOverdueIssues } from '../services/issueService';
import { formatCurrency, formatDate } from '../utils/formatters';

function getFullFormattedToday() {
  return new Intl.DateTimeFormat('en-IN', {
    weekday: 'long',
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  }).format(new Date());
}

function getCompactFormattedToday() {
  return new Intl.DateTimeFormat('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(new Date());
}

/**
 * Sticky top navigation bar displaying the current page title, full header date,
 * quick book search, live overdue alerts dropdown, and a Profile menu containing
 * Library Admin details, Change Password, and Logout.
 */
export function Navbar({ pageTitle, user, onOpenSidebar, onLogout }) {
  const navigate = useNavigate();
  const [fullDate] = useState(getFullFormattedToday);
  const [compactDate] = useState(getCompactFormattedToday);
  const [quickSearch, setQuickSearch] = useState('');
  const [overdueItems, setOverdueItems] = useState([]);
  const [overdueTotal, setOverdueTotal] = useState(0);
  const [isNotifOpen, setIsNotifOpen] = useState(false);
  const [isProfileOpen, setIsProfileOpen] = useState(false);

  const notifRef = useRef(null);
  const profileRef = useRef(null);

  useEffect(() => {
    let isCancelled = false;

    async function loadOverdueNotifications() {
      try {
        const data = await fetchOverdueIssues({ page: 1, page_size: 5 });
        if (!isCancelled) {
          setOverdueItems(data.items || []);
          setOverdueTotal(data.total || 0);
        }
      } catch {
        // Ignore transient errors in header notification badge
      }
    }

    loadOverdueNotifications();
    return () => {
      isCancelled = true;
    };
  }, []);

  useEffect(() => {
    function handleOutsideClick(event) {
      if (notifRef.current && !notifRef.current.contains(event.target)) {
        setIsNotifOpen(false);
      }
      if (profileRef.current && !profileRef.current.contains(event.target)) {
        setIsProfileOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  const handleQuickSearchSubmit = (event) => {
    event.preventDefault();
    const query = quickSearch.trim();
    if (query) {
      navigate(`/books?search=${encodeURIComponent(query)}`);
    } else {
      navigate('/books');
    }
  };

  return (
    <header className="sticky top-0 z-20 bg-white/95 backdrop-blur-xs border-b border-[#E5E7EB] px-4 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-3 shrink-0">
      {/* Left: Hamburger + Page Title + Full Header Date */}
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenSidebar}
          aria-label="Open navigation menu"
          className="p-2 rounded-lg text-[#1F2937] hover:bg-[#F8F7F2] lg:hidden cursor-pointer"
        >
          <Menu className="w-5 h-5" />
        </button>

        <div className="min-w-0">
          <h1 className="text-base sm:text-lg font-semibold text-[#1F2937] tracking-tight truncate leading-tight">
            {pageTitle}
          </h1>
          <div className="flex items-center gap-1.5 text-xs text-[#6B7280] mt-0.5">
            <Calendar className="w-3.5 h-3.5 text-[#047857] shrink-0" />
            <span className="hidden sm:inline whitespace-nowrap font-medium text-[#064E3B]">
              {fullDate}
            </span>
            <span className="sm:hidden whitespace-nowrap font-medium text-[#064E3B]">
              {compactDate}
            </span>
          </div>
        </div>
      </div>

      {/* Right: Quick Search, Overdue Alerts, Profile Dropdown (Library Admin + Logout) */}
      <div className="flex items-center gap-2 sm:gap-3">
        <form
          onSubmit={handleQuickSearchSubmit}
          className="hidden md:flex items-center relative w-52 lg:w-64"
        >
          <Search className="w-4 h-4 text-[#6B7280] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={quickSearch}
            onChange={(e) => setQuickSearch(e.target.value)}
            placeholder="Search books or ISBN..."
            aria-label="Quick search books"
            className="w-full pl-9 pr-8 py-2 rounded-lg border border-[#E5E7EB] bg-[#F8F7F2] text-xs text-[#1F2937] focus:bg-white focus:outline-none focus:border-[#047857] focus:ring-2 focus:ring-[#D1FAE5] transition-all"
          />
          {quickSearch && (
            <button
              type="button"
              onClick={() => setQuickSearch('')}
              aria-label="Clear quick search"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#6B7280] hover:text-[#1F2937] cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </form>

        {/* Live Overdue Notifications */}
        <div className="relative" ref={notifRef}>
          <button
            type="button"
            onClick={() => {
              setIsNotifOpen((prev) => !prev);
              setIsProfileOpen(false);
            }}
            aria-label="Overdue book notifications"
            className="relative p-2 rounded-lg border border-[#E5E7EB] bg-[#F8F7F2] hover:bg-[#D1FAE5]/40 text-[#1F2937] transition-colors cursor-pointer"
          >
            <Bell className="w-4 h-4 text-[#047857]" />
            {overdueTotal > 0 && (
              <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[#DC2626] text-white text-[10px] font-bold flex items-center justify-center">
                {overdueTotal > 9 ? '9+' : overdueTotal}
              </span>
            )}
          </button>

          {isNotifOpen && (
            <div className="absolute right-0 mt-2 w-80 bg-white rounded-xl border border-[#E5E7EB] shadow-lg z-50 overflow-hidden animate-dropdown-enter">
              <div className="px-4 py-3 border-b border-[#E5E7EB] flex items-center justify-between bg-[#F8F7F2]">
                <span className="text-xs font-semibold text-[#1F2937]">
                  Overdue Alerts ({overdueTotal})
                </span>
                <Link
                  to="/returns"
                  onClick={() => setIsNotifOpen(false)}
                  className="text-xs font-medium text-[#047857] hover:text-[#064E3B]"
                >
                  View all
                </Link>
              </div>

              {overdueItems.length === 0 ? (
                <div className="px-4 py-6 text-center text-xs text-[#6B7280]">
                  No overdue books right now.
                </div>
              ) : (
                <ul className="divide-y divide-[#E5E7EB] max-h-72 overflow-y-auto">
                  {overdueItems.map((item) => (
                    <li key={item.issue_id}>
                      <Link
                        to={`/returns?issueId=${item.issue_id}`}
                        onClick={() => setIsNotifOpen(false)}
                        className="block px-4 py-3 hover:bg-[#F8F7F2] transition-colors"
                      >
                        <p className="text-xs font-semibold text-[#1F2937] truncate">
                          {item.book_title}
                        </p>
                        <p className="text-[11px] text-[#6B7280] mt-0.5">
                          {item.member_name} • Due {formatDate(item.return_due_date)}
                        </p>
                        <p className="text-[11px] font-medium text-[#DC2626] mt-0.5">
                          {item.overdue_days}d overdue • {formatCurrency(item.fine_amount)}
                        </p>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>

        <span className="hidden sm:block h-6 w-px bg-[#E5E7EB]" aria-hidden="true" />

        {/* Profile Icon Dropdown (Library Admin + Change Password + Logout) */}
        <div className="relative" ref={profileRef}>
          <button
            type="button"
            onClick={() => {
              setIsProfileOpen((prev) => !prev);
              setIsNotifOpen(false);
            }}
            aria-label="Open profile menu"
            aria-expanded={isProfileOpen}
            className="inline-flex items-center gap-2 p-1.5 pr-2.5 rounded-full border border-[#E5E7EB] bg-[#F8F7F2] hover:bg-[#D1FAE5]/40 transition-colors cursor-pointer"
          >
            <div className="w-8 h-8 rounded-full bg-[#047857] text-white flex items-center justify-center shrink-0">
              <UserCircle2 className="w-5 h-5" />
            </div>
            <ChevronDown
              className={`w-3.5 h-3.5 text-[#6B7280] transition-transform duration-150 ${
                isProfileOpen ? 'rotate-180' : ''
              }`}
            />
          </button>

          {isProfileOpen && (
            <div className="absolute right-0 mt-2 w-60 bg-white rounded-xl border border-[#E5E7EB] shadow-lg z-50 overflow-hidden animate-dropdown-enter">
              <div className="px-4 py-3.5 border-b border-[#E5E7EB] bg-[#F8F7F2]">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-full bg-[#D1FAE5] text-[#064E3B] flex items-center justify-center shrink-0">
                    <ShieldCheck className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-[#1F2937] truncate">
                      {user?.full_name || 'Library Admin'}
                    </p>
                    <p className="text-[11px] text-[#047857] font-medium">
                      Library Admin {user?.username ? `(@${user.username})` : ''}
                    </p>
                  </div>
                </div>
              </div>

              <div className="p-1.5 space-y-0.5">
                <Link
                  to="/settings/change-password"
                  onClick={() => setIsProfileOpen(false)}
                  className="flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium text-[#1F2937] hover:bg-[#F8F7F2] transition-colors"
                >
                  <KeyRound className="w-4 h-4 text-[#047857]" />
                  <span>Change Password</span>
                </Link>

                <button
                  type="button"
                  onClick={() => {
                    setIsProfileOpen(false);
                    onLogout();
                  }}
                  className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium text-[#DC2626] hover:bg-red-50 transition-colors cursor-pointer"
                >
                  <LogOut className="w-4 h-4" />
                  <span>Logout</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
