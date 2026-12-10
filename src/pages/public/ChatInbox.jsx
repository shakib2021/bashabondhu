import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, Navigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft, MessageSquare, Send } from 'lucide-react';
import { io } from 'socket.io-client';
import Navbar from '../../components/common/Navbar';
import Footer from '../../components/common/Footer';
import { getStoredUser } from '../../utils/authStorage';
import { getChatMessages, getMyChats, sendChatMessage } from '../../utils/chatApi';
import {
  createContactRequest,
  getMyContactRequest,
  getOwnerContactDetails,
} from '../../utils/propertyApi';
import { getOwnerContactRequests, updateContactRequest } from '../../utils/contactRequestApi';
import {
  createVisitRequest,
  getMyVisitRequest,
  getOwnerVisitRequests,
  updateVisitRequest,
} from '../../utils/visitRequestApi';
import { getMyMarketplaceItems, respondToMarketplaceOffer } from '../../utils/marketplaceApi';
import '../../components/common/Chat.css';

const SOCKET_ORIGIN = (process.env.REACT_APP_API_URL || 'http://localhost:5000').replace(/\/+$/, '');

/** Format a message timestamp, with a fallback for missing or invalid dates. */
function formatChatTime(value) {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? 'Recently'
    : new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(date);
}

/** Format a visit timestamp, preserving an explicit invalid-date fallback. */
function formatVisitTime(value) {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? 'Invalid date'
    : new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(date);
}

/** Format marketplace amounts using Bangladeshi taka conventions. */
function formatPrice(value) {
  return `৳${Number(value).toLocaleString('en-BD')}`;
}

/** Display conversations and coordinate messaging, property requests, and offers. */
function ChatInbox() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [chats, setChats] = useState([]);
  const [messages, setMessages] = useState([]);
  const [status, setStatus] = useState('loading');
  const [realtimeStatus, setRealtimeStatus] = useState('connecting');
  const [error, setError] = useState('');
  const [draft, setDraft] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [contactRequest, setContactRequest] = useState(null);
  const [contactRequestError, setContactRequestError] = useState('');
  const [isRequestingContact, setIsRequestingContact] = useState(false);
  const [updatingContactRequestId, setUpdatingContactRequestId] = useState('');
  const [ownerContact, setOwnerContact] = useState(null);
  const [ownerContactError, setOwnerContactError] = useState('');
  const [isLoadingOwnerContact, setIsLoadingOwnerContact] = useState(false);
  const [visitRequest, setVisitRequest] = useState(null);
  const [visitDateTime, setVisitDateTime] = useState('');
  const [visitRequestError, setVisitRequestError] = useState('');
  const [isRequestingVisit, setIsRequestingVisit] = useState(false);
  const [updatingVisitRequestId, setUpdatingVisitRequestId] = useState('');
  const [marketplaceOffers, setMarketplaceOffers] = useState([]);
  const [marketplaceOffersLoading, setMarketplaceOffersLoading] = useState(false);
  const [marketplaceOffersError, setMarketplaceOffersError] = useState('');
  const [marketplaceItemStatus, setMarketplaceItemStatus] = useState('');
  const [respondingOfferId, setRespondingOfferId] = useState('');
  const [offerActionError, setOfferActionError] = useState('');
  const endOfMessagesRef = useRef(null);
  const contactRequestVersionRef = useRef(0);
  const visitRequestVersionRef = useRef(0);
  const session = getStoredUser();
  const isTenant = (session?.role || session?.accountType) === 'tenant';
  const isOwner = (session?.role || session?.accountType) === 'owner';
  // The URL is the source of truth for the selected thread, so notifications can deep-link here.
  const requestedConversationId = searchParams.get('conversation');
  const activeChat = chats.find((chat) => chat.id === requestedConversationId) || null;
  const activeChatId = activeChat?.id;
  const activeChatIdRef = useRef(activeChatId);
  activeChatIdRef.current = activeChatId;
  const isRealtimeConnected = realtimeStatus === 'connected';

  /** Reload the inbox and clear any prior inbox error. */
  const refreshChats = useCallback(async () => {
    const results = await getMyChats();
    setChats(results);
    setStatus('ready');
    setError('');
    return results;
  }, []);

  useEffect(() => {
    let isMounted = true;
    /** Fetch conversations and choose a URL-addressed or default thread. */
    const loadChats = async () => {
      try {
        const results = await getMyChats();
        if (!isMounted) return;
        setChats(results);
        setStatus('ready');
        setError('');
        const selectedId = searchParams.get('conversation');
        const requestedPropertyId = searchParams.get('property');
        if (!selectedId && requestedPropertyId) {
          const matchingChat = results.find((chat) => (
            chat.listingType === 'property'
            && String(chat.listingId) === requestedPropertyId
          ));
          if (matchingChat) {
            setSearchParams({ conversation: matchingChat.id }, { replace: true });
          }
        } else if (!selectedId && results.length) {
          setSearchParams({ conversation: results[0].id }, { replace: true });
        }
      } catch (loadError) {
        if (isMounted) {
          setStatus('error');
          setError(loadError.message || 'Could not load your messages.');
        }
      }
    };
    loadChats();
    // REST polling keeps the inbox usable when the realtime socket is unavailable.
    const intervalId = isRealtimeConnected ? null : window.setInterval(loadChats, 15000);
    return () => {
      isMounted = false;
      if (intervalId !== null) window.clearInterval(intervalId);
    };
  }, [isRealtimeConnected, searchParams, setSearchParams]);

  useEffect(() => {
    if (!activeChatId) {
      setMessages([]);
      return undefined;
    }
    let isMounted = true;
    /** Load persisted messages and clear the selected thread's unread count. */
    const loadMessages = async () => {
      try {
        const result = await getChatMessages(activeChatId);
        if (isMounted) {
          setMessages(result);
          setChats((current) => current.map((chat) => (
            chat.id === activeChatId ? { ...chat, unreadCount: 0 } : chat
          )));
          setError('');
        }
      } catch (loadError) {
        if (isMounted) setError(loadError.message || 'Could not load this conversation.');
      }
    };
    loadMessages();
    // Refresh persisted messages on fallback so message order and unread state stay authoritative.
    const intervalId = isRealtimeConnected ? null : window.setInterval(loadMessages, 5000);
    return () => {
      isMounted = false;
      if (intervalId !== null) window.clearInterval(intervalId);
    };
  }, [activeChatId, isRealtimeConnected]);

  useEffect(() => {
    if (!session?.token) return undefined;

    let isMounted = true;
    const socket = io(SOCKET_ORIGIN, { auth: { token: session.token } });
    socket.on('connect', () => {
      if (isMounted) setRealtimeStatus('connected');
    });
    socket.on('disconnect', () => {
      if (isMounted) setRealtimeStatus('fallback');
    });
    socket.on('connect_error', () => {
      if (isMounted) setRealtimeStatus('fallback');
    });
    socket.on('chat:new-message', (event) => {
      if (!isMounted) return;
      const { conversationId, message } = event || {};
      if (typeof conversationId !== 'string' || typeof message?.id !== 'string') return;

      if (activeChatIdRef.current === conversationId) {
        // Socket delivery can race with REST refreshes; append only messages not already present.
        setMessages((current) => (
          current.some((existing) => String(existing.id) === message.id)
            ? current
            : [...current, message]
        ));
        getChatMessages(conversationId)
          .then((result) => {
            if (!isMounted) return undefined;
            if (activeChatIdRef.current === conversationId) setMessages(result);
            return refreshChats();
          })
          .catch((loadError) => {
            if (isMounted) setError(loadError.message || 'Could not refresh this conversation.');
          });
        return;
      }

      refreshChats().catch((loadError) => {
        if (isMounted) setError(loadError.message || 'The inbox could not be refreshed yet.');
      });
    });

    return () => {
      isMounted = false;
      socket.disconnect();
    };
  }, [refreshChats, session?.token]);

  useEffect(() => {
    if (
      !activeChatId
      || activeChat?.listingType !== 'property'
      || (!isTenant && !isOwner)
    ) {
      contactRequestVersionRef.current += 1;
      setContactRequest(null);
      setContactRequestError('');
      setOwnerContact(null);
      setOwnerContactError('');
      setUpdatingContactRequestId('');
      return undefined;
    }

    let isMounted = true;
    const contactRequestVersion = contactRequestVersionRef.current + 1;
    // Version checks prevent a slower response for the previous chat from replacing the current one.
    contactRequestVersionRef.current = contactRequestVersion;
    setContactRequest(null);
    setContactRequestError('');
    setOwnerContact(null);
    setOwnerContactError('');
    const loadContactRequest = async () => {
      const requestVersion = contactRequestVersionRef.current;
      try {
        let request;
        if (isTenant) {
          request = await getMyContactRequest(activeChat.listingId);
        } else {
          const requests = await getOwnerContactRequests();
          request = requests.find((item) => (
            String(item.property?._id) === String(activeChat.listingId)
            && String(item.requesterId) === String(activeChat.otherParticipant.id)
          )) || null;
        }
        if (isMounted && contactRequestVersionRef.current === requestVersion) {
          setContactRequest(request);
          setContactRequestError('');
        }
      } catch (loadError) {
        if (isMounted && contactRequestVersionRef.current === requestVersion) {
          setContactRequestError(loadError.message || 'Could not load your contact request.');
        }
      }
    };

    loadContactRequest();
    const intervalId = window.setInterval(loadContactRequest, 15000);
    return () => {
      isMounted = false;
      contactRequestVersionRef.current += 1;
      window.clearInterval(intervalId);
    };
  }, [
    activeChatId,
    activeChat?.listingId,
    activeChat?.listingType,
    activeChat?.otherParticipant.id,
    isOwner,
    isTenant,
  ]);

  useEffect(() => {
    if (!activeChatId
    || activeChat?.listingType !== 'property'
    || (!isTenant && !isOwner)) {
    visitRequestVersionRef.current += 1;
    setVisitRequest(null);
    setVisitRequestError('');
    setUpdatingVisitRequestId('');
    return undefined;
    }

    let isMounted = true;
    visitRequestVersionRef.current += 1;
    setVisitRequest(null);
    setVisitRequestError('');

    const loadVisitRequest = async () => {
    const requestVersion = visitRequestVersionRef.current;
    try {
      let request;
      if (isTenant) {
        request = await getMyVisitRequest(activeChat.listingId);
      } else {
        const requests = await getOwnerVisitRequests();
        request = requests.find((item) => (
          String(item.property?._id) === String(activeChat.listingId)
          && String(item.requesterId) === String(activeChat.otherParticipant.id)
        )) || null;
      }
      if (isMounted && visitRequestVersionRef.current === requestVersion) {
        setVisitRequest(request);
        setVisitRequestError('');
      }
    } catch (loadError) {
      if (isMounted && visitRequestVersionRef.current === requestVersion) {
        setVisitRequestError(loadError.message || 'Could not load this visit request.');
      }
    }
    };

    loadVisitRequest();
    const intervalId = window.setInterval(loadVisitRequest, 15000);
    return () => {
      isMounted = false;
    visitRequestVersionRef.current += 1;
    window.clearInterval(intervalId);
    };
  }, [
    activeChatId,
    activeChat?.listingId,
    activeChat?.listingType,
    activeChat?.otherParticipant.id,
    isOwner,
    isTenant,
  ]);

  useEffect(() => {
    if (!activeChatId
      || activeChat?.listingType !== 'property'
      || !isTenant
      || contactRequest?.status !== 'accepted') {
      setOwnerContact(null);
      setOwnerContactError('');
      setIsLoadingOwnerContact(false);
      return undefined;
    }

    let isMounted = true;
    setIsLoadingOwnerContact(true);
    getOwnerContactDetails(activeChat.listingId)
      .then((details) => {
        if (isMounted) setOwnerContact(details);
      })
      .catch((loadError) => {
        if (isMounted) {
          setOwnerContactError(loadError.message || 'Could not load owner contact details.');
        }
      })
      .finally(() => {
        if (isMounted) setIsLoadingOwnerContact(false);
      });
    return () => {
      isMounted = false;
    };
  }, [
    activeChatId,
    activeChat?.listingId,
    activeChat?.listingType,
    contactRequest?.status,
    isTenant,
  ]);

  useEffect(() => {
    if (!activeChatId || activeChat?.listingType !== 'marketplace') {
      setMarketplaceOffers([]);
      setMarketplaceOffersError('');
      setOfferActionError('');
      setMarketplaceItemStatus('');
      setMarketplaceOffersLoading(false);
      return undefined;
    }

    let isMounted = true;
    setMarketplaceOffers([]);
    setMarketplaceOffersError('');
    setOfferActionError('');
    setMarketplaceItemStatus('');
    setMarketplaceOffersLoading(true);
    getMyMarketplaceItems()
      .then((items) => {
        if (!isMounted) return;
        const item = items.find((entry) => String(entry._id) === String(activeChat.listingId));
        if (!item) return;
        setMarketplaceItemStatus(item.status);
        // Sellers can see all offers, but this thread should expose only its buyer's offer.
        setMarketplaceOffers((item.offers || []).filter(
          (offer) => String(offer.buyerId) === String(activeChat.otherParticipant.id),
        ));
      })
      .catch((loadError) => {
        if (isMounted) {
          setMarketplaceOffersError(loadError.message || 'Could not load offers for this conversation.');
        }
      })
      .finally(() => {
        if (isMounted) setMarketplaceOffersLoading(false);
      });
    return () => {
      isMounted = false;
    };
  }, [
    activeChatId,
    activeChat?.listingId,
    activeChat?.listingType,
    activeChat?.otherParticipant.id,
  ]);

  useEffect(() => {
    endOfMessagesRef.current?.scrollIntoView?.({ behavior: 'smooth', block: 'end' });
  }, [messages]);

  /** Send the current draft and reconcile the thread with the server response. */
  const handleSend = async (event) => {
    event.preventDefault();
    const text = draft.trim();
    if (!activeChat || !text) return;
    setIsSending(true);
    setError('');
    try {
      const message = await sendChatMessage(activeChat.id, text);
      setMessages((current) => (
        current.some((existing) => String(existing.id) === String(message.id))
          ? current
          : [...current, message]
      ));
      setDraft('');
      setChats((current) => current.map((chat) => (
        chat.id === activeChat.id
          ? { ...chat, lastMessage: message.text, updatedAt: message.createdAt }
          : chat
      )));
      refreshChats().catch((refreshError) => {
        setError(`Message sent. ${refreshError.message || 'The inbox could not be refreshed yet.'}`);
      });
    } catch (sendError) {
      setError(sendError.message || 'Could not send your message.');
    } finally {
      setIsSending(false);
    }
  };

  /** Submit a visit request and ignore results for a superseded request. */
  const handleVisitRequest = async (event) => {
    event.preventDefault();
    if (!activeChat || !visitDateTime) return;

    const requestVersion = visitRequestVersionRef.current + 1;
    visitRequestVersionRef.current = requestVersion;
    setIsRequestingVisit(true);
    setVisitRequestError('');
    try {
      const request = await createVisitRequest(
        activeChat.listingId,
        new Date(visitDateTime).toISOString(),
      );
      if (visitRequestVersionRef.current === requestVersion) setVisitRequest(request);
    } catch (requestError) {
      if (visitRequestVersionRef.current === requestVersion) {
        setVisitRequestError(requestError.message || 'Could not request a property visit.');
      }
    } finally {
      setIsRequestingVisit(false);
    }
  };

  /** Save the owner's decision for the request tied to this conversation. */
  const handleVisitDecision = async (status) => {
    if (!activeChat || !visitRequest) return;

    const conversationId = activeChat.id;
    const requestVersion = visitRequestVersionRef.current + 1;
    visitRequestVersionRef.current = requestVersion;
    setUpdatingVisitRequestId(visitRequest._id);
    setVisitRequestError('');
    try {
      const updatedRequest = await updateVisitRequest(visitRequest._id, status);
      if (
        activeChatIdRef.current === conversationId
        && visitRequestVersionRef.current === requestVersion
      ) {
        setVisitRequest((current) => ({ ...current, ...updatedRequest }));
      }
    } catch (requestError) {
      if (activeChatIdRef.current === conversationId) {
        setVisitRequestError(requestError.message || 'Could not update this visit request.');
      }
    } finally {
      if (activeChatIdRef.current === conversationId) setUpdatingVisitRequestId('');
    }
  };

  /** Ask the owner for contact details and apply only the latest response. */
  const handleContactRequest = async () => {
    if (!activeChat) return;
    const requestVersion = contactRequestVersionRef.current + 1;
    contactRequestVersionRef.current = requestVersion;
    setIsRequestingContact(true);
    setContactRequestError('');
    try {
      const request = await createContactRequest(activeChat.listingId);
      if (contactRequestVersionRef.current === requestVersion) setContactRequest(request);
    } catch (requestError) {
      if (contactRequestVersionRef.current === requestVersion) {
        setContactRequestError(requestError.message || 'Could not request owner contact.');
      }
    } finally {
      setIsRequestingContact(false);
    }
  };

  /** Save the owner's decision for the request tied to this conversation. */
  const handleContactDecision = async (status) => {
    if (!activeChat || !contactRequest) return;
    const conversationId = activeChat.id;
    const requestVersion = contactRequestVersionRef.current + 1;
    contactRequestVersionRef.current = requestVersion;
    setUpdatingContactRequestId(contactRequest._id);
    setContactRequestError('');
    try {
      const updatedRequest = await updateContactRequest(contactRequest._id, status);
      if (
        activeChatIdRef.current === conversationId
        && contactRequestVersionRef.current === requestVersion
      ) {
        setContactRequest((current) => ({ ...current, ...updatedRequest }));
      }
    } catch (requestError) {
      if (activeChatIdRef.current === conversationId) {
        setContactRequestError(requestError.message || 'Could not update this contact request.');
      }
    } finally {
      if (activeChatIdRef.current === conversationId) setUpdatingContactRequestId('');
    }
  };

  /** Record a seller decision and update offers only if this thread is still active. */
  const handleMarketplaceOfferResponse = async (offerId, responseStatus) => {
    if (!activeChat) return;
    const conversationId = activeChat.id;
    setRespondingOfferId(offerId);
    setOfferActionError('');
    try {
      const updatedOffer = await respondToMarketplaceOffer(
        activeChat.listingId,
        offerId,
        { status: responseStatus },
      );
      if (activeChatIdRef.current === conversationId) {
        setMarketplaceOffers((current) => current.map((offer) => {
          if (String(offer._id) === String(offerId)) return updatedOffer;
          if (responseStatus === 'accepted' && offer.status === 'pending') {
            return { ...offer, status: 'rejected' };
          }
          return offer;
        }));
        if (responseStatus === 'accepted') setMarketplaceItemStatus('sold');
      }
    } catch (responseError) {
      if (activeChatIdRef.current === conversationId) {
        setOfferActionError(responseError.message || 'Could not respond to this offer.');
      }
    } finally {
      setRespondingOfferId('');
    }
  };

  // datetime-local uses local wall time, so offset the UTC value before slicing it.
  const minVisitDateTime = new Date(
    Date.now() + 60000 - new Date().getTimezoneOffset() * 60000,
  ).toISOString().slice(0, 16);

  /** Select a conversation by updating the URL's source-of-truth query parameter. */
  const selectChat = (chat) => {
    setSearchParams({ conversation: chat.id });
  };

  if (!session?.token) {
    return <Navigate to="/login" replace state={{ from: '/messages' }} />;
  }

  return (
    <>
      <Navbar />
      <main className="chat-page">
        <Link className="chat-back-link" to="/"><ArrowLeft aria-hidden="true" /> Back to browsing</Link>
        <header className="chat-page-heading">
          <span className="chat-eyebrow">YOUR INBOX</span>
          <h1>Messages</h1>
          <p>Chat privately with renters, owners, buyers, and sellers about their listings.</p>
        </header>
        {status === 'ready' && realtimeStatus === 'fallback' && (
          <p className="chat-realtime-status" role="status">
            Live updates are reconnecting. Messages will refresh periodically.
          </p>
        )}
        {status === 'loading' && <p className="chat-state" role="status">Loading your inbox…</p>}
        {status === 'error' && <p className="chat-error" role="alert">{error}</p>}
        {status === 'ready' && (
          <div className="chat-inbox">
            <aside className="chat-list" aria-label="Your conversations">
              <h2>Conversations <span>{chats.length}</span></h2>
              {chats.length ? chats.map((chat) => (
                <button
                  className={`chat-list-item${activeChat?.id === chat.id ? ' is-active' : ''}`}
                  type="button"
                  key={chat.id}
                  onClick={() => selectChat(chat)}
                >
                  <span className="chat-list-avatar" aria-hidden="true">
                    {(chat.otherParticipant.fullName || 'B').trim().charAt(0).toUpperCase()}
                  </span>
                  <span className="chat-list-copy">
                    <strong>{chat.otherParticipant.fullName}</strong>
                    <small>{chat.listingTitle}</small>
                    <span>{chat.lastMessage || 'Start the conversation'}</span>
                  </span>
                  {chat.unreadCount > 0 && <span className="chat-unread">{chat.unreadCount}</span>}
                </button>
              )) : (
                <div className="chat-empty-list">
                  <MessageSquare aria-hidden="true" />
                  <strong>No messages yet</strong>
                  <p>Start a private chat from any home or marketplace listing.</p>
                </div>
              )}
            </aside>
            <section className="chat-thread" aria-label="Conversation">
              {activeChat ? (
                <>
                  <header className="chat-thread-heading">
                    <span className="chat-list-avatar" aria-hidden="true">
                      {(activeChat.otherParticipant.fullName || 'B').trim().charAt(0).toUpperCase()}
                    </span>
                    <div>
                      <strong>{activeChat.otherParticipant.fullName}</strong>
                      <Link to={activeChat.listingType === 'property'
                        ? `/properties/${activeChat.listingId}`
                        : `/marketplace/items/${activeChat.listingId}`}
                      >
                        About: {activeChat.listingTitle}
                      </Link>
                    </div>
                  </header>
                  {activeChat.listingType === 'property' && (isTenant || isOwner) && (
                    <section className="chat-contact-request" aria-labelledby="chat-contact-request-title">
                      <div>
                        <strong id="chat-contact-request-title">
                          {isTenant ? 'Request owner contact details' : 'Contact request'}
                        </strong>
                        <p>
                          {isTenant
                            ? 'Ask the owner to share their contact information.'
                            : contactRequest
                              ? `${contactRequest.requesterName} requested your contact details.`
                              : 'Contact requests from this renter will appear here.'}
                        </p>
                      </div>
                      {isTenant && (contactRequest?.status === 'pending' ? (
                        <span className="chat-contact-state">Request sent · awaiting response</span>
                      ) : contactRequest?.status === 'accepted' ? (
                        <div className="chat-owner-contact">
                          <span className="chat-contact-state is-accepted">Request accepted</span>
                          {isLoadingOwnerContact && <span>Loading owner details…</span>}
                          {ownerContactError && <p className="chat-error" role="alert">{ownerContactError}</p>}
                          {ownerContact && (
                            <>
                              <strong>{ownerContact.fullName}</strong>
                              <span>{ownerContact.occupation || 'Occupation not provided'}</span>
                              {ownerContact.phone
                                ? <a href={`tel:${ownerContact.phone}`}>{ownerContact.phone}</a>
                                : <span>Phone not provided</span>}
                              {ownerContact.email
                                ? <a href={`mailto:${ownerContact.email}`}>{ownerContact.email}</a>
                                : <span>Email not provided</span>}
                            </>
                          )}
                        </div>
                      ) : (
                        <>
                          {contactRequest?.status === 'rejected' && (
                            <span className="chat-contact-state">Request rejected</span>
                          )}
                          <button
                            type="button"
                            disabled={isRequestingContact}
                            onClick={handleContactRequest}
                          >
                            {isRequestingContact
                              ? 'Sending…'
                              : contactRequest?.status === 'rejected'
                                ? 'Request contact again'
                                : 'Request contact'}
                          </button>
                        </>
                      ))}
                      {isOwner && contactRequest && (
                        <>
                          <span className={`chat-contact-state${contactRequest.status === 'accepted' ? ' is-accepted' : ''}`}>
                            Contact request {contactRequest.status}
                          </span>
                          {contactRequest.status === 'pending' && (
                            <div className="chat-contact-actions">
                              <button
                                type="button"
                                disabled={updatingContactRequestId === contactRequest._id}
                                onClick={() => handleContactDecision('accepted')}
                              >
                                {updatingContactRequestId === contactRequest._id ? 'Updating…' : 'Accept'}
                              </button>
                              <button
                                className="is-secondary"
                                type="button"
                                disabled={updatingContactRequestId === contactRequest._id}
                                onClick={() => handleContactDecision('rejected')}
                              >
                                Reject
                              </button>
                            </div>
                          )}
                        </>
                      )}
                      {contactRequestError && <p className="chat-error" role="alert">{contactRequestError}</p>}
                    </section>
                  )}
                  {activeChat.listingType === 'property' && (isTenant || isOwner) && (
                    <section className="chat-visit-request" aria-labelledby="chat-visit-request-title">
                      <div>
                        <strong id="chat-visit-request-title">
                          {isTenant ? 'Request a property visit' : 'Property visit request'}
                        </strong>
                        <p>
                          {isTenant
                            ? 'Choose a date and time to ask the owner about a visit.'
                            : visitRequest
                              ? `${visitRequest.requesterName} requested a visit.`
                              : 'Visit requests from this renter will appear here.'}
                        </p>
                      </div>
                      {visitRequest && (
                        <div className={`chat-visit-state${visitRequest.status === 'accepted' ? ' is-accepted' : ''}`}>
                          <span>Visit {visitRequest.status}</span>
                          <time dateTime={visitRequest.visitAt}>{formatVisitTime(visitRequest.visitAt)}</time>
                        </div>
                      )}
                      {isTenant && (!visitRequest || visitRequest.status === 'rejected') && (
                        <form onSubmit={handleVisitRequest}>
                          <label htmlFor="chat-visit-date-time">Requested date and time</label>
                          <input
                            id="chat-visit-date-time"
                            type="datetime-local"
                            min={minVisitDateTime}
                            value={visitDateTime}
                            onChange={(event) => setVisitDateTime(event.target.value)}
                            required
                          />
                          <button type="submit" disabled={isRequestingVisit}>
                            {isRequestingVisit
                              ? 'Sending…'
                              : visitRequest?.status === 'rejected'
                                ? 'Request another visit'
                                : 'Request visit'}
                          </button>
                        </form>
                      )}
                      {isOwner && visitRequest?.status === 'pending' && (
                        <div className="chat-visit-actions">
                          <button
                            type="button"
                            disabled={updatingVisitRequestId === visitRequest._id}
                            onClick={() => handleVisitDecision('accepted')}
                          >
                            {updatingVisitRequestId === visitRequest._id ? 'Updating…' : 'Accept'}
                          </button>
                          <button
                            className="is-secondary"
                            type="button"
                            disabled={updatingVisitRequestId === visitRequest._id}
                            onClick={() => handleVisitDecision('rejected')}
                          >
                            Reject
                          </button>
                        </div>
                      )}
                      {visitRequestError && <p className="chat-error" role="alert">{visitRequestError}</p>}
                    </section>
                  )}
                  {activeChat.listingType === 'marketplace' && (
                    (marketplaceOffersLoading
                      || marketplaceOffersError
                      || marketplaceOffers.length > 0
                      || marketplaceItemStatus === 'sold') && (
                      <section className="chat-marketplace-offers" aria-labelledby="chat-marketplace-offers-title">
                        <div className="chat-marketplace-offers-heading">
                          <strong id="chat-marketplace-offers-title">Offers for this item</strong>
                          {marketplaceItemStatus === 'sold' && <span className="chat-marketplace-sold">Sold</span>}
                        </div>
                        {marketplaceOffersLoading && <p>Loading offers…</p>}
                        {marketplaceOffersError && <p className="chat-error" role="alert">{marketplaceOffersError}</p>}
                        {offerActionError && <p className="chat-error" role="alert">{offerActionError}</p>}
                        {marketplaceOffers.map((offer) => (
                          <article className="chat-marketplace-offer" key={offer._id}>
                            <div>
                              <strong>{formatPrice(offer.amount)}</strong>
                              <span className={`chat-marketplace-offer-status is-${offer.status}`}>{offer.status}</span>
                            </div>
                            {offer.status === 'pending' && marketplaceItemStatus !== 'sold' && (
                              <div className="chat-marketplace-offer-actions">
                                <button
                                  type="button"
                                  disabled={Boolean(respondingOfferId)}
                                  onClick={() => handleMarketplaceOfferResponse(offer._id, 'accepted')}
                                >
                                  {respondingOfferId === offer._id ? 'Responding…' : 'Accept offer'}
                                </button>
                                <button
                                  className="is-reject"
                                  type="button"
                                  disabled={Boolean(respondingOfferId)}
                                  onClick={() => handleMarketplaceOfferResponse(offer._id, 'rejected')}
                                >
                                  Reject offer
                                </button>
                              </div>
                            )}
                          </article>
                        ))}
                      </section>
                    )
                  )}
                  <div className="chat-message-list" aria-live="polite">
                    {messages.length ? messages.map((message) => {
                      const isOwnMessage = String(message.senderId) === String(session?.id);
                      return (
                        <article className={`chat-message${isOwnMessage ? ' is-own' : ''}`} key={message.id}>
                          <p>{message.text}</p>
                          <time dateTime={message.createdAt}>{formatChatTime(message.createdAt)}</time>
                        </article>
                      );
                    }) : (
                      <p className="chat-thread-empty">Messages about this listing will show here.</p>
                    )}
                    <div ref={endOfMessagesRef} />
                  </div>
                  {error && <p className="chat-error" role="alert">{error}</p>}
                  <form className="chat-send-form" onSubmit={handleSend}>
                    <label className="chat-visually-hidden" htmlFor="chat-reply">Your message</label>
                    <textarea
                      id="chat-reply"
                      rows={2}
                      maxLength={2000}
                      value={draft}
                      onChange={(event) => setDraft(event.target.value)}
                      placeholder="Write a message…"
                      required
                    />
                    <button type="submit" disabled={isSending || !draft.trim()}>
                      <Send aria-hidden="true" />
                      {isSending ? 'Sending…' : 'Send'}
                    </button>
                  </form>
                </>
              ) : (
                <div className="chat-no-selection">
                  <MessageSquare aria-hidden="true" />
                  <h2>{chats.length ? 'Choose a conversation' : 'Your inbox is ready'}</h2>
                  <p>{chats.length
                    ? 'Select a chat to read messages and reply.'
                    : 'Open a home or marketplace listing and send a private message to get started.'}</p>
                </div>
              )}
            </section>
          </div>
        )}
      </main>
      <Footer />
    </>
  );
}

export default ChatInbox;
