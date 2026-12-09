import { useEffect, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { ArrowLeft, ChevronLeft, ChevronRight, MapPin, Star } from 'lucide-react';
import Navbar from '../../components/common/Navbar';
import Footer from '../../components/common/Footer';
import '../../components/common/footer.css';
import {
  createPropertyComment,
  createPropertyCommentReply,
  getPublicProperty,
} from '../../utils/propertyApi';
import { getStoredUser } from '../../utils/authStorage';
import ChatComposer from '../../components/common/ChatComposer';
import './PropertyDetails.css';

/** Format a listing date, using a friendly fallback for invalid timestamps. */
function formatDate(value) {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? 'Recently'
    : new Intl.DateTimeFormat('en', { dateStyle: 'medium' }).format(date);
}

/** Present a property listing, its gallery, community discussion, and owner contact. */
function PropertyDetails() {
  const { propertyId } = useParams();
  const location = useLocation();
  const [property, setProperty] = useState(null);
  const [activeImageIndex, setActiveImageIndex] = useState(0);
  const [loadStatus, setLoadStatus] = useState('loading');
  const [errorMessage, setErrorMessage] = useState('');
  const [commentText, setCommentText] = useState('');
  const [commentError, setCommentError] = useState('');
  const [isPosting, setIsPosting] = useState(false);
  const [replyToCommentId, setReplyToCommentId] = useState(null);
  const [replyText, setReplyText] = useState('');
  const [replyError, setReplyError] = useState('');
  const [isPostingReply, setIsPostingReply] = useState(false);
  const session = getStoredUser();

  useEffect(() => {
    let isMounted = true;
    setLoadStatus('loading');

    // Ignore stale listing responses if the route changes before the request completes.
    getPublicProperty(propertyId)
      .then((listing) => {
        if (isMounted) {
          setProperty(listing);
          setActiveImageIndex(0);
          setLoadStatus('ready');
        }
      })
      .catch((error) => {
        if (isMounted) {
          setErrorMessage(error.message || 'Could not load this property.');
          setLoadStatus('error');
        }
      });

    return () => {
      isMounted = false;
    };
  }, [propertyId]);

  /** Publish a property comment and append the returned thread to the listing. */
  const handleCommentSubmit = async (event) => {
    event.preventDefault();
    const text = commentText.trim();
    if (!text) {
      setCommentError('Write a comment before posting.');
      return;
    }

    setIsPosting(true);
    setCommentError('');
    try {
      const comment = await createPropertyComment(propertyId, text);
      setProperty((currentProperty) => ({
        ...currentProperty,
        comments: [...currentProperty.comments, comment],
      }));
      setCommentText('');
    } catch (error) {
      setCommentError(error.message || 'Could not post your comment.');
    } finally {
      setIsPosting(false);
    }
  };

  /** Publish a reply and attach it to the matching comment or latest available thread. */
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
      const reply = await createPropertyCommentReply(propertyId, commentId, text);
      const normalizedReply = { ...reply, text: reply?.text || text };
      setProperty((currentProperty) => ({
        ...currentProperty,
        comments: (() => {
          const comments = [...(currentProperty.comments || [])];
          const commentIndex = comments.findIndex((comment) => comment._id === commentId);
          // If the server omits the requested comment from local state, attach to the latest thread.
          const targetIndex = commentIndex >= 0 ? commentIndex : comments.length - 1;
          if (targetIndex >= 0) {
            comments[targetIndex] = {
              ...comments[targetIndex],
              replies: [...(comments[targetIndex].replies || []), normalizedReply],
            };
          }
          return comments;
        })(),
      }));
      setReplyText('');
      setReplyToCommentId(null);
    } catch (error) {
      setReplyError(error.message || 'Could not post your reply.');
    } finally {
      setIsPostingReply(false);
    }
  };

  const propertyImages = (property?.images || []).filter(
    (image) => typeof image === 'string' && image.length > 0,
  );
  // Wrap gallery navigation so users can move continuously between the first and last photos.
  /** Move the photo gallery backward, wrapping from the first image to the last. */
  const showPreviousImage = () => {
    setActiveImageIndex((index) => (index - 1 + propertyImages.length) % propertyImages.length);
  };
  /** Move the photo gallery forward, wrapping from the last image to the first. */
  const showNextImage = () => {
    setActiveImageIndex((index) => (index + 1) % propertyImages.length);
  };

  return (
    <>
      <Navbar />
      <main className="property-detail-page section-wrap">
        <Link className="property-back-link" to="/#homes"><ArrowLeft aria-hidden="true" /> Back to homes</Link>
        {loadStatus === 'loading' && <p className="property-page-state" role="status">Loading property…</p>}
        {loadStatus === 'error' && (
          <section className="property-page-state" role="alert">
            <h1>Property unavailable</h1>
            <p>{errorMessage}</p>
            <Link className="property-action-link" to="/#homes">Browse available homes</Link>
          </section>
        )}
        {loadStatus === 'ready' && property && (
          <>
            <section className="property-detail-layout" aria-labelledby="property-title">
              <div className="property-detail-main">
                <div className="property-detail-gallery">
                  <div
                    className="property-detail-image"
                    aria-label="Property photo gallery"
                    onKeyDown={(event) => {
                      if (propertyImages.length < 2) return;
                      if (event.key === 'ArrowLeft') showPreviousImage();
                      if (event.key === 'ArrowRight') showNextImage();
                    }}
                    tabIndex={propertyImages.length > 1 ? 0 : undefined}
                  >
                    {propertyImages.length > 0 ? (
                      <img
                        key={propertyImages[activeImageIndex]}
                        src={propertyImages[activeImageIndex]}
                        alt={`${property.title}, ${activeImageIndex + 1} of ${propertyImages.length}`}
                      />
                    ) : (
                      <div className="property-image-placeholder" aria-label="No property photo available">
                        <div className="card-building">
                          <span className="building-roof" />
                          <span className="building-face"><i /><i /><i /><i /></span>
                        </div>
                        <span className="card-plant" />
                      </div>
                    )}
                    {propertyImages.length > 1 && (
                      <>
                        <button
                          className="property-gallery-arrow property-gallery-previous"
                          type="button"
                          aria-label="Previous property photo"
                          onClick={showPreviousImage}
                        >
                          <ChevronLeft aria-hidden="true" />
                        </button>
                        <button
                          className="property-gallery-arrow property-gallery-next"
                          type="button"
                          aria-label="Next property photo"
                          onClick={showNextImage}
                        >
                          <ChevronRight aria-hidden="true" />
                        </button>
                        <span className="property-gallery-count" aria-live="polite">
                          {activeImageIndex + 1} / {propertyImages.length}
                        </span>
                      </>
                    )}
                  </div>
                  {propertyImages.length > 1 && (
                    <div className="property-gallery-thumbnails" aria-label="Choose a property photo">
                      {propertyImages.map((image, index) => (
                        <button
                          className={`property-gallery-thumbnail${index === activeImageIndex ? ' is-active' : ''}`}
                          type="button"
                          key={`${image}-${index}`}
                          aria-label={`Show property photo ${index + 1}`}
                          aria-pressed={index === activeImageIndex}
                          onClick={() => setActiveImageIndex(index)}
                        >
                          <img src={image} alt="" />
                        </button>
                      ))}
                    </div>
                  )}
                </div>
                <div className="property-detail-heading">
                  <p className="property-detail-location"><MapPin aria-hidden="true" /> {property.location}, {property.city}</p>
                  <h1 id="property-title">{property.title}</h1>
                  <p className="property-detail-type">{property.accommodation_type}</p>
                  <div className="property-detail-badges">
                    <span className={`detail-badge detail-badge-status is-${(property.status || 'Available').toLowerCase()}`}>
                      {property.status || 'Available'}
                    </span>
                    {property.owner?.isVerified && <span className="detail-badge detail-badge-verified">Verified owner</span>}
                    {Number(property.rating) >= 4.5 && <span className="detail-badge detail-badge-popular">Popular · <Star aria-hidden="true" /> {property.rating}</span>}
                    <span className="detail-posted">Posted {formatDate(property.createdAt)}</span>
                  </div>
                </div>

                <dl className="property-facts">
                  <div><dt>Monthly rent</dt><dd>৳ {Number(property.monthly_rent).toLocaleString()}</dd></div>
                  <div><dt>Bedrooms</dt><dd>{property.bedrooms}</dd></div>
                  <div><dt>Bathrooms</dt><dd>{property.bathrooms}</dd></div>
                  <div><dt>Rooms</dt><dd>{property.number_of_rooms}</dd></div>
                  <div><dt>Suitable for</dt><dd>{property.gender === 'any' ? 'Any gender' : property.gender === 'men' ? 'Men' : 'Women'}</dd></div>
                </dl>

                <section className="property-description">
                  <h2>About this place</h2>
                  <p>{property.description || 'The owner has not added a description yet.'}</p>
                  {property.address && <p className="property-street-address">{property.address}</p>}
                </section>

                {property.facilities?.length > 0 && (
                  <section className="property-facilities">
                    <h2>Facilities</h2>
                    <ul>{property.facilities.map((facility) => <li key={facility}>{facility}</li>)}</ul>
                  </section>
                )}

                <section className="property-comments" aria-labelledby="comments-heading">
                  <div className="property-comments-heading">
                    <div>
                      <span className="property-detail-eyebrow">COMMUNITY</span>
                      <h2 id="comments-heading">Comments <span>{property.comments.length}</span></h2>
                    </div>
                  </div>
                  {session?.token ? (
                    <form className="property-comment-form" onSubmit={handleCommentSubmit}>
                      <label htmlFor="property-comment">Share a question or comment</label>
                      <textarea
                        id="property-comment"
                        value={commentText}
                        onChange={(event) => setCommentText(event.target.value)}
                        maxLength={1000}
                        rows={3}
                        placeholder="Ask about the home, location, or availability…"
                        required
                      />
                      {commentError && <p className="property-comment-error" role="alert">{commentError}</p>}
                      <div className="property-comment-actions">
                        <span>{commentText.length}/1000</span>
                        <button className="property-action-button" type="submit" disabled={isPosting || !commentText.trim()}>
                          {isPosting ? 'Posting…' : 'Post comment'}
                        </button>
                      </div>
                    </form>
                  ) : (
                    <p className="property-signin-prompt">
                      <Link to="/login" state={{ from: `${location.pathname}${location.search}` }}>Sign in</Link> to join the conversation.
                    </p>
                  )}
                  {property.comments.length > 0 ? (
                    <div className="property-comment-list">
                      {property.comments.map((comment, index) => (
                        <article
                          className="property-comment-thread"
                          id={comment._id ? `comment-${comment._id}` : undefined}
                          key={comment._id || `${comment.createdAt}-${index}`}
                        >
                          <div className="property-comment">
                            <div className="property-comment-meta">
                              <strong>{comment.author}</strong>
                              <time dateTime={comment.createdAt}>{formatDate(comment.createdAt)}</time>
                            </div>
                            <p>{comment.text}</p>
                          </div>
                          {comment.replies?.length > 0 && (
                            <div className="property-replies" aria-label={`Replies to ${comment.author}`}>
                              {comment.replies.map((reply, replyIndex) => (
                                <article
                                  className="property-reply"
                                  id={reply._id ? `reply-${reply._id}` : undefined}
                                  key={reply._id || `${reply.createdAt}-${replyIndex}`}
                                >
                                  <div className="property-comment-meta">
                                    <strong>{reply.author}</strong>
                                    <time dateTime={reply.createdAt}>{formatDate(reply.createdAt)}</time>
                                  </div>
                                  <p>{reply.text}</p>
                                </article>
                              ))}
                            </div>
                          )}
                          {session?.token && replyToCommentId !== comment._id && (
                            <button
                              className="property-reply-trigger"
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
                            <form className="property-reply-form" onSubmit={(event) => handleReplySubmit(event, comment._id)}>
                              <label htmlFor={`reply-${comment._id}`}>Reply to {comment.author}</label>
                              <textarea
                                id={`reply-${comment._id}`}
                                value={replyText}
                                onChange={(event) => setReplyText(event.target.value)}
                                maxLength={1000}
                                rows={2}
                                required
                              />
                              {replyError && <p className="property-comment-error" role="alert">{replyError}</p>}
                              <div className="property-reply-actions">
                                <button
                                  className="property-reply-cancel"
                                  type="button"
                                  disabled={isPostingReply}
                                  onClick={() => {
                                    setReplyToCommentId(null);
                                    setReplyText('');
                                    setReplyError('');
                                  }}
                                >
                                  Cancel
                                </button>
                                <button className="property-action-button" type="submit" disabled={isPostingReply || !replyText.trim()}>
                                  {isPostingReply ? 'Posting…' : 'Post reply'}
                                </button>
                              </div>
                            </form>
                          )}
                        </article>
                      ))}
                    </div>
                  ) : (
                    <p className="property-no-comments">No comments yet. Start the conversation.</p>
                  )}
                </section>
              </div>

              <aside className="property-owner-panel">
                <span className="property-detail-eyebrow">LISTED BY</span>
                <strong>{property.owner?.fullName || 'Property owner'}</strong>
                {property.owner?.isVerified && <span className="detail-badge detail-badge-verified">Verified owner</span>}
                {property.status === 'Available'
                  && (!session?.id || String(session.id) !== String(property.owner?.id))
                  && (
                    <ChatComposer
                      listingType="property"
                      listingId={propertyId}
                      listingTitle={property.title}
                      recipientName={property.owner?.fullName || 'the owner'}
                      returnTo={`${location.pathname}${location.search}`}
                    />
                  )}
              </aside>
            </section>
          </>
        )}
      </main>
      <Footer />
    </>
  );
}

export default PropertyDetails;