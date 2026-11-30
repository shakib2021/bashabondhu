import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, House } from 'lucide-react';
import Navbar from '../../components/common/Navbar';
import Footer from '../../components/common/Footer';
import '../../components/common/footer.css';
import { getStoredUser } from '../../utils/authStorage';
import ChatComposer from '../../components/common/ChatComposer';
import {
  createMarketplaceOrder,
  createMarketplaceComment,
  createMarketplaceCommentReply,
  createMarketplaceOffer,
  getMyMarketplaceOrder,
  getMarketplaceItem,
} from '../../utils/marketplaceApi';
import { startChat } from '../../utils/chatApi';
import './Marketplace.css';

const formatPrice = (value) => `৳${Number(value).toLocaleString('en-BD')}`;

function MarketplaceItemDetails() {
  const { itemId } = useParams();
  const navigate = useNavigate();
  const session = getStoredUser();
  const [item, setItem] = useState(null);
  const [status, setStatus] = useState('loading');
  const [errorMessage, setErrorMessage] = useState('');
  const [offerAmount, setOfferAmount] = useState('');
  const [notice, setNotice] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [myOrder, setMyOrder] = useState(null);
  const [orderNotice, setOrderNotice] = useState('');
  const [orderConversation, setOrderConversation] = useState('');
  const [isPlacingOrder, setIsPlacingOrder] = useState(false);
  const [commentText, setCommentText] = useState('');
  const [commentError, setCommentError] = useState('');
  const [isPostingComment, setIsPostingComment] = useState(false);
  const [replyToCommentId, setReplyToCommentId] = useState(null);
  const [replyText, setReplyText] = useState('');
  const [replyError, setReplyError] = useState('');
  const [isPostingReply, setIsPostingReply] = useState(false);

  useEffect(() => {
    let isMounted = true;
    getMarketplaceItem(itemId)
      .then(async (result) => {
        if (session?.token && session.id !== result.sellerId) {
          try {
            const order = await getMyMarketplaceOrder(itemId);
            if (isMounted) setMyOrder(order);
          } catch (error) {
            if (isMounted) setOrderNotice(error.message || 'Could not load your order status.');
          }
        }
        if (isMounted) {
          setItem(result);
          setStatus('ready');
        }
      })
      .catch((error) => {
        if (isMounted) {
          setErrorMessage(error.message || 'Could not load this item.');
          setStatus('error');
        }
      });
    return () => {
      isMounted = false;
    };
  }, [itemId, session?.id, session?.token]);

  const handlePlaceOrder = async () => {
    setOrderNotice('');
    setIsPlacingOrder(true);
    try {
      const order = await createMarketplaceOrder(itemId);
      setMyOrder(order);
      setOrderNotice('Your order request was sent. The seller will confirm it; payment and pickup are arranged offline.');
      try {
        const conversation = await startChat(
          'marketplace',
          itemId,
          `I placed an order request for ${item.title}. Can we arrange payment and pickup?`,
        );
        setOrderConversation(conversation.id);
      } catch (error) {
        setOrderNotice(`Your order request was sent, but a chat could not be started: ${error.message || 'Please try messaging the seller.'}`);
      }
    } catch (error) {
      setOrderNotice(error.message || 'Could not place your order.');
    } finally {
      setIsPlacingOrder(false);
    }
  };

  const handleOffer = async (event) => {
    event.preventDefault();
    setNotice('');
    setIsSubmitting(true);
    try {
      await createMarketplaceOffer(itemId, { amount: Number(offerAmount) });
    } catch (error) {
      setNotice(error.message || 'Could not send your offer.');
      setIsSubmitting(false);
      return;
    }

    try {
      const conversation = await startChat(
        'marketplace',
        itemId,
        `I'd like to offer ${formatPrice(Number(offerAmount))} for ${item.title}.`,
      );
      setOfferAmount('');
      navigate(`/messages?conversation=${encodeURIComponent(conversation.id)}`);
    } catch (error) {
      setNotice(`Your offer was sent, but a conversation could not be started: ${error.message || 'Please try messaging the seller.'}`);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCommentSubmit = async (event) => {
    event.preventDefault();
    const text = commentText.trim();
    if (!text) {
      setCommentError('Write a comment before posting.');
      return;
    }

    setIsPostingComment(true);
    setCommentError('');
    try {
      const comment = await createMarketplaceComment(itemId, text);
      setItem((current) => ({ ...current, comments: [...current.comments, comment] }));
      setCommentText('');
    } catch (error) {
      setCommentError(error.message || 'Could not post your comment.');
    } finally {
      setIsPostingComment(false);
    }
  };

  const handleReplySubmit = async (event, commentId) => {
    event.preventDefault();
    const text = replyText.trim();
    if (!text) {
      setReplyError('Write a reply before posting.');
      return;
    }

    setIsPostingReply(true);
    setReplyError('');
    try {
      const reply = await createMarketplaceCommentReply(itemId, commentId, text);
      setItem((current) => ({
        ...current,
        comments: current.comments.map((comment) => (
          comment._id === commentId
            ? { ...comment, replies: [...(comment.replies || []), reply] }
            : comment
        )),
      }));
      setReplyText('');
      setReplyToCommentId(null);
    } catch (error) {
      setReplyError(error.message || 'Could not post your reply.');
    } finally {
      setIsPostingReply(false);
    }
  };

  return (
    <>
      <Navbar />
      <main className="marketplace-page marketplace-detail-page">
        <Link className="marketplace-back-link" to="/marketplace"><ArrowLeft aria-hidden="true" /> Back to marketplace</Link>
        {status === 'loading' && <p className="marketplace-state">Loading item…</p>}
        {status === 'error' && <p className="marketplace-state marketplace-error" role="alert">{errorMessage}</p>}
        {status === 'ready' && item && (
          <div className="marketplace-detail-layout">
            <section className="marketplace-detail-gallery" aria-label="Item photos">
              {item.images?.length
                ? item.images.map((image, index) => <img src={image} alt={`${item.title}, view ${index + 1}`} key={image} />)
                : <div className="marketplace-detail-placeholder" aria-hidden="true"><House /></div>}
            </section>
            <div className="marketplace-detail-copy">
              <span className={`marketplace-status ${item.status === 'sold' ? 'is-sold' : myOrder?.status === 'pending' ? 'is-pending' : ''}`}>
                {item.status === 'sold' ? 'Sold' : myOrder?.status === 'pending' ? 'Order pending' : 'Available'}
              </span>
              <h1>{item.title}</h1>
              <p className="marketplace-detail-price">{formatPrice(item.price)}</p>
              <div className="marketplace-detail-facts">
                <span><small>Condition</small><strong>{item.condition}</strong></span>
                <span><small>Location</small><strong>{item.location}</strong></span>
                <span><small>Seller</small><strong>{item.sellerName}</strong></span>
              </div>
              {item.description && (
                <div className="marketplace-description">
                  <h2>About this item</h2>
                  <p>{item.description}</p>
                </div>
              )}
              {item.status === 'available' && session?.token && session.id !== item.sellerId && (
                <section className="marketplace-order-panel" aria-labelledby="marketplace-order-heading">
                  <h2 id="marketplace-order-heading">Place an order</h2>
                  <p>
                    Request this item for <strong>{formatPrice(item.price)}</strong>. The seller must accept before it is sold.
                    Payment and pickup are arranged directly with the seller.
                  </p>
                  {myOrder?.status === 'pending' && (
                    <p className="marketplace-form-notice" role="status">Your order request is awaiting the seller’s response.</p>
                  )}
                  {myOrder?.status === 'rejected' && (
                    <p className="marketplace-form-error" role="status">Your previous order request was declined. You can try again.</p>
                  )}
                  <button
                    className="marketplace-primary-button"
                    type="button"
                    onClick={handlePlaceOrder}
                    disabled={isPlacingOrder || myOrder?.status === 'pending'}
                  >
                    {isPlacingOrder
                      ? 'Placing order…'
                      : myOrder?.status === 'pending'
                        ? 'Order request sent'
                        : myOrder?.status === 'rejected'
                          ? 'Place order again'
                          : 'Place order'}
                  </button>
                  {orderNotice && <p className="marketplace-form-notice" role="status">{orderNotice}</p>}
                  {orderConversation && (
                    <Link className="marketplace-text-link" to={`/messages?conversation=${encodeURIComponent(orderConversation)}`}>
                      Message the seller
                    </Link>
                  )}
                </section>
              )}
              {item.status === 'sold' && myOrder?.status === 'accepted' && (
                <div className="marketplace-owner-note" role="status">
                  <p>Your order was accepted. Contact the seller to arrange payment and pickup.</p>
                  <Link to="/marketplace/my-listings#my-orders">View your order</Link>
                  <Link to="/messages">Open messages</Link>
                </div>
              )}
              {item.status === 'available'
                && myOrder?.status !== 'pending'
                && session?.token
                && session.id !== item.sellerId && (
                <form className="marketplace-offer-form" onSubmit={handleOffer}>
                  <h2>Make an offer</h2>
                  <label htmlFor="offer-amount">Your offer (৳)</label>
                  <input
                    id="offer-amount"
                    type="number"
                    min="1"
                    step="1"
                    required
                    value={offerAmount}
                    onChange={(event) => setOfferAmount(event.target.value)}
                  />
                  <button className="marketplace-primary-button" type="submit" disabled={isSubmitting}>
                    {isSubmitting ? 'Sending…' : 'Send offer'}
                  </button>
                  {notice && <p className="marketplace-form-notice" role="status">{notice}</p>}
                </form>
              )}
              {item.status === 'available' && !session?.token && (
                <div className="marketplace-sign-in-note">
                  <p>Sign in to place an order or make an offer.</p>
                  <Link className="marketplace-primary-button" to="/login" state={{ from: `/marketplace/items/${itemId}` }}>Sign in to continue</Link>
                </div>
              )}
              {session?.id === item.sellerId && (
                <div className="marketplace-owner-note">
                  <p>This is your listing. Respond to buyer offers from your messages.</p>
                  <Link to="/messages">Open messages</Link>
                </div>
              )}
              {item.status === 'available' && session?.id !== item.sellerId && (
                <ChatComposer
                  listingType="marketplace"
                  listingId={itemId}
                  listingTitle={item.title}
                  recipientName={item.sellerName || 'the seller'}
                  returnTo={`/marketplace/items/${itemId}`}
                />
              )}
                <section className="marketplace-comments" aria-labelledby="marketplace-comments-heading">
                  <div className="marketplace-comments-heading">
                    <span className="marketplace-eyebrow">COMMUNITY</span>
                    <h2 id="marketplace-comments-heading">Comments <span>{item.comments?.length || 0}</span></h2>
                  </div>
                  {item.status === 'available' && (session?.token ? (
                    <form className="marketplace-comment-form" onSubmit={handleCommentSubmit}>
                      <label htmlFor="marketplace-comment">Share a question or comment</label>
                      <textarea
                        id="marketplace-comment"
                        value={commentText}
                        onChange={(event) => setCommentText(event.target.value)}
                        maxLength={1000}
                        rows={3}
                        placeholder="Ask about the item, condition, or pickup…"
                        required
                      />
                      {commentError && <p className="marketplace-comment-error" role="alert">{commentError}</p>}
                      <div className="marketplace-comment-actions">
                        <span>{commentText.length}/1000</span>
                        <button type="submit" disabled={isPostingComment || !commentText.trim()}>
                          {isPostingComment ? 'Posting…' : 'Post comment'}
                        </button>
                      </div>
                    </form>
                  ) : (
                    <p className="marketplace-signin-prompt">
                      <Link to="/login" state={{ from: `/marketplace/items/${itemId}` }}>Sign in</Link> to join the conversation.
                    </p>
                  ))}
                  {item.comments?.length > 0 ? (
                    <div className="marketplace-comment-list">
                      {item.comments.map((comment, index) => (
                        <article
                          className="marketplace-comment-thread"
                          id={comment._id ? `comment-${comment._id}` : undefined}
                          key={comment._id || `${comment.createdAt}-${index}`}
                        >
                          <div className="marketplace-comment-meta">
                            <strong>{comment.author}</strong>
                            <time dateTime={comment.createdAt}>{comment.createdAt ? new Date(comment.createdAt).toLocaleDateString() : 'Recently'}</time>
                          </div>
                          <p>{comment.text}</p>
                          {comment.replies?.length > 0 && (
                            <div className="marketplace-replies" aria-label={`Replies to ${comment.author}`}>
                              {comment.replies.map((reply, replyIndex) => (
                                <article
                                  className="marketplace-reply"
                                  id={reply._id ? `reply-${reply._id}` : undefined}
                                  key={reply._id || `${reply.createdAt}-${replyIndex}`}
                                >
                                  <div className="marketplace-comment-meta">
                                    <strong>{reply.author}</strong>
                                    <time dateTime={reply.createdAt}>{reply.createdAt ? new Date(reply.createdAt).toLocaleDateString() : 'Recently'}</time>
                                  </div>
                                  <p>{reply.text}</p>
                                </article>
                              ))}
                            </div>
                          )}
                          {session?.token && item.status === 'available' && replyToCommentId !== comment._id && (
                            <button
                              className="marketplace-reply-trigger"
                              type="button"
                              onClick={() => {
                                setReplyToCommentId(comment._id);
                                setReplyText('');
                                setReplyError('');
                              }}
                            >
                              Reply
                            </button>
                          )}
                          {replyToCommentId === comment._id && (
                            <form className="marketplace-reply-form" onSubmit={(event) => handleReplySubmit(event, comment._id)}>
                              <label htmlFor={`marketplace-reply-${comment._id}`}>Reply to {comment.author}</label>
                              <textarea
                                id={`marketplace-reply-${comment._id}`}
                                value={replyText}
                                onChange={(event) => setReplyText(event.target.value)}
                                maxLength={1000}
                                rows={2}
                                required
                              />
                              {replyError && <p className="marketplace-comment-error" role="alert">{replyError}</p>}
                              <div className="marketplace-comment-actions">
                                <button type="button" disabled={isPostingReply} onClick={() => setReplyToCommentId(null)}>Cancel</button>
                                <button type="submit" disabled={isPostingReply || !replyText.trim()}>
                                  {isPostingReply ? 'Posting…' : 'Post reply'}
                                </button>
                              </div>
                            </form>
                          )}
                        </article>
                      ))}
                    </div>
                  ) : (
                    <p className="marketplace-no-comments">No comments yet. Start the conversation.</p>
                  )}
                </section>
                <p className="marketplace-offline-note">Transactions and payment take place offline between the buyer and seller.</p>
            </div>
          </div>
        )}
      </main>
      <Footer />
    </>
  );
}

export default MarketplaceItemDetails;
