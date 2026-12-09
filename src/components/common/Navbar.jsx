import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { MessageSquare, Search } from 'lucide-react';
import { getStoredUser } from '../../utils/authStorage';
import './Navbar.css';

/** Render primary navigation, synchronized search, and the current account actions. */
function Navbar() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [user, setUser] = useState(() => getStoredUser());
  const [avatarFailed, setAvatarFailed] = useState(false);
  const [searchParams] = useSearchParams();
  const [searchTerm, setSearchTerm] = useState(() => searchParams.get('search') || '');
  const location = useLocation();
  const navigate = useNavigate();
  const isHomePage = location.pathname === '/';
  const isHomeSection = isHomePage && location.hash !== '#homes';
  const isListingsSection = isHomePage && location.hash === '#homes';

  /** Close the mobile navigation after a route or search action. */
  const closeMenu = () => setMenuOpen(false);
  const returnTo = `${location.pathname}${location.search}${location.hash}`;
  const currentSearch = searchParams.get('search') || '';

  useEffect(() => {
    // Keep the input aligned with browser navigation and searches initiated elsewhere.
    setSearchTerm(currentSearch);
  }, [currentSearch]);

  /** Navigate to the home listing section with the search term in the URL. */
  const handleSearch = (event) => {
    event.preventDefault();
    const query = searchTerm.trim();
    // Store the search in the URL so the home listing section can restore it on navigation.
    navigate({
      pathname: '/',
      search: query ? `?search=${encodeURIComponent(query)}` : '',
      hash: '#homes',
    });
    closeMenu();
  };

  useEffect(() => {
    /** Refresh the displayed account when authentication changes in any tab. */
    const syncUser = () => {
      setUser(getStoredUser());
      setAvatarFailed(false);
    };
    // storage fires in other tabs, while the app event handles same-tab sign-in and sign-out.
    window.addEventListener('bashabondhu:auth-change', syncUser);
    window.addEventListener('storage', syncUser);
    return () => {
      window.removeEventListener('bashabondhu:auth-change', syncUser);
      window.removeEventListener('storage', syncUser);
    };
  }, []);

  const avatarUrl = user?.picture;
  const userName = user?.name
    || user?.email
    || 'Your account';
  const accountRole = user?.role || user?.accountType;
  const dashboardPath = accountRole === 'admin'
    ? '/admin'
    : accountRole === 'owner' ? '/owner' : '/tenant/dashboard';
  const initials = userName.split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase();

  return (
    <header className="site-header">
      <nav className="navbar" aria-label="Main navigation">
        <Link className="brand" to="/" onClick={closeMenu} aria-label="BashaBondhu home">
          <span className="brand-mark" aria-hidden="true">
            <svg viewBox="0 0 40 40" fill="none">
              <path d="M5 18.2 20 6l15 12.2v15.3a2.5 2.5 0 0 1-2.5 2.5h-25A2.5 2.5 0 0 1 5 33.5V18.2Z" fill="currentColor" />
              <path d="M16 36V23h8v13" stroke="#fff" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
              <path d="m2.5 18.5 17.5-14 17.5 14" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </span>
          <span className="brand-name">Basha<span>Bondhu</span></span>
        </Link>

        <button
          className={`menu-toggle${menuOpen ? ' is-open' : ''}`}
          type="button"
          aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
          aria-expanded={menuOpen}
          aria-controls="primary-navigation"
          onClick={() => setMenuOpen(!menuOpen)}
        >
          <span />
          <span />
          <span />
        </button>

        <div
          className={`nav-content${menuOpen ? ' is-open' : ''}`}
          id="primary-navigation"
        >
          <div className="nav-links">
            <Link className={`nav-link${isHomeSection ? ' active' : ''}`} to="/#home" onClick={closeMenu}>Home</Link>
            <Link className={`nav-link${isListingsSection ? ' active' : ''}`} to="/#homes" onClick={closeMenu}>Find a home</Link>
            <Link className={`nav-link${location.pathname.startsWith('/marketplace') ? ' active' : ''}`} to="/marketplace" onClick={closeMenu}>Buy &amp; sell</Link>
            <Link className={`nav-link${location.pathname === '/how-to-use' ? ' active' : ''}`} to="/how-to-use" onClick={closeMenu}>How to use</Link>
          </div>
          <form className="nav-search-form" role="search" onSubmit={handleSearch}>
            <input
              aria-label="Search homes"
              type="search"
              placeholder="Address, city, men or women"
              value={searchTerm}
              onChange={(event) => setSearchTerm(event.target.value)}
            />
            <button className="nav-search-button" type="submit">
              <Search aria-hidden="true" />
              <span>Search</span>
            </button>
          </form>
          <div className="nav-actions">
            {user ? (
              <>
                <Link className="nav-messages" to="/messages" onClick={closeMenu} aria-label="Open messages">
                  <MessageSquare aria-hidden="true" />
                  <span>Messages</span>
                </Link>
                <Link className="nav-dashboard" to={dashboardPath} onClick={closeMenu} aria-label="Open your dashboard">
                  {avatarUrl && !avatarFailed ? (
                    <img
                      className="nav-avatar"
                      src={avatarUrl}
                      alt=""
                      onError={() => setAvatarFailed(true)}
                    />
                  ) : (
                    <span className="nav-avatar nav-avatar-fallback" aria-hidden="true">{initials}</span>
                  )}
                  <span>Dashboard</span>
                </Link>
              </>
            ) : (
              <>
                <Link className="nav-login" to="/login" state={{ from: returnTo }} onClick={closeMenu}>Log in</Link>
                <Link className="button button-small" to="/register" state={{ from: returnTo }} onClick={closeMenu}>Register</Link>
              </>
            )}
          </div>
        </div>
      </nav>
    </header>
  );
}

export default Navbar;