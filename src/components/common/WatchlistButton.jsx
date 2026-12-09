import { useState } from 'react';
import { Heart } from 'lucide-react';
import { getStoredUser } from '../../utils/authStorage';
import { setPropertyWatched } from '../../utils/watchlistApi';

/** Toggle a property's saved state and report successful changes to the parent. */
function WatchlistButton({
  propertyId,
  watched,
  onChange,
  onSignInRequired,
  showRemoveLabel = false,
  disabled = false,
}) {
  const [isSaving, setIsSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  /** Toggle watch state without triggering a containing listing link. */
  const handleClick = async (event) => {
    // The control can sit inside a listing link; keep its click from opening that listing.
    event.preventDefault();
    event.stopPropagation();

    if (!getStoredUser()?.token) {
      onSignInRequired?.();
      return;
    }

    setIsSaving(true);
    setErrorMessage('');
    try {
      const updatedValue = await setPropertyWatched(propertyId, !watched);
      // Notify the parent only after the server confirms the new saved state.
      onChange(updatedValue);
    } catch (error) {
      setErrorMessage(error.message || 'Could not update your watchlist.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <span className={`watchlist-control${showRemoveLabel ? ' watchlist-control-labeled' : ''}`}>
      <button
        className={`save-home${watched ? ' is-saved' : ''}`}
        type="button"
        aria-label={watched ? 'Remove from watchlist' : 'Add to watchlist'}
        aria-pressed={watched}
        disabled={disabled || isSaving}
        onClick={handleClick}
      >
        <Heart aria-hidden="true" className={watched ? 'is-filled' : ''} />
        {showRemoveLabel && <span>{watched ? 'Remove' : 'Save'}</span>}
      </button>
      {errorMessage && <span className="watchlist-control-error" role="alert">{errorMessage}</span>}
    </span>
  );
}

export default WatchlistButton;
