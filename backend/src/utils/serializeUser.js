// Expose the client-safe profile shape while deriving owner verification from its review status.
function serializeUser(user) {
  return {
    id: String(user._id),
    fullName: user.fullName,
    email: user.email,
    profileImage: user.profileImage || '',
    phone: user.phone || '',
    address: user.address || '',
    occupation: user.occupation || '',
    // Owner verification is authoritative for owners; other roles retain the profile flag.
    isVerified: user.role === 'owner'
      ? user.ownerVerificationStatus === 'approved'
      : user.isVerified === true,
    role: user.role,
    authProvider: user.authProvider,
  };
}

module.exports = { serializeUser };
