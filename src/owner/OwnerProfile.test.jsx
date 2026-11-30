import { vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { MemoryRouter, Outlet, Route, Routes } from 'react-router-dom';
import { getOwnerVerification, submitOwnerVerification } from '../utils/ownerVerificationApi';
import { updateUserInfo } from '../utils/userApi';
import OwnerProfile from './OwnerProfile';

vi.mock('../utils/ownerVerificationApi', () => ({
  getOwnerVerification: vi.fn(),
  submitOwnerVerification: vi.fn(),
}));

vi.mock('../utils/userApi', () => ({
  updateUserInfo: vi.fn(),
}));

const profile = {
  id: 'owner-id',
  fullName: 'Mina Owner',
  email: 'owner@example.com',
  profileImage: '',
  phone: '',
  occupation: '',
  address: '',
  isVerified: false,
};

function OwnerProfileHarness({ onProfileUpdate }) {
  const [currentProfile, setCurrentProfile] = useState(profile);
  const handleProfileUpdate = (updatedProfile) => {
    setCurrentProfile(updatedProfile);
    onProfileUpdate(updatedProfile);
  };

  return <Outlet context={{ profile: currentProfile, onProfileUpdate: handleProfileUpdate }} />;
}

function renderOwnerProfile(onProfileUpdate = vi.fn()) {
  return render(
    <MemoryRouter initialEntries={['/owner/profile']}>
      <Routes>
        <Route path="/owner" element={<OwnerProfileHarness onProfileUpdate={onProfileUpdate} />}>
          <Route path="profile" element={<OwnerProfile />} />
        </Route>
      </Routes>
    </MemoryRouter>,
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  getOwnerVerification.mockResolvedValue({ status: 'unverified' });
});

test('lets an owner edit profile details and updates the dashboard profile', async () => {
  const updatedProfile = {
    ...profile,
    fullName: 'Mina Rahman',
    phone: '01712345678',
    occupation: 'Landlord',
    address: 'Dhaka',
    profileImage: 'https://example.com/mina.jpg',
  };
  updateUserInfo.mockResolvedValue(updatedProfile);
  const onProfileUpdate = vi.fn();

  renderOwnerProfile(onProfileUpdate);
  await screen.findByRole('heading', { name: 'My profile' });
  expect(screen.getByRole('region', { name: 'Owner profile summary' })).toHaveTextContent('Mina Owner');
  expect(screen.getByText('Owner account')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Edit profile' }));

  fireEvent.change(screen.getByLabelText('Full name'), { target: { value: 'Mina Rahman' } });
  fireEvent.change(screen.getByLabelText('Phone'), { target: { value: '01712345678' } });
  fireEvent.change(screen.getByLabelText('Occupation'), { target: { value: 'Landlord' } });
  fireEvent.change(screen.getByLabelText('Address'), { target: { value: 'Dhaka' } });
  fireEvent.change(screen.getByLabelText('Profile image URL'), { target: { value: 'https://example.com/mina.jpg' } });
  fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));

  expect(await screen.findByRole('status')).toHaveTextContent('Your profile has been updated.');
  expect(updateUserInfo).toHaveBeenCalledWith({
    fullName: 'Mina Rahman',
    phone: '01712345678',
    occupation: 'Landlord',
    address: 'Dhaka',
    profileImage: 'https://example.com/mina.jpg',
  });
  expect(onProfileUpdate).toHaveBeenCalledWith(updatedProfile);
  expect(screen.getByRole('region', { name: 'Owner profile summary' })).toHaveTextContent('Mina Rahman');
  expect(screen.queryByRole('button', { name: 'Save changes' })).not.toBeInTheDocument();
});

test('keeps the profile form open and shows an error when saving fails', async () => {
  updateUserInfo.mockRejectedValue(new Error('Could not save your profile.'));

  renderOwnerProfile();
  await screen.findByRole('heading', { name: 'My profile' });
  fireEvent.click(screen.getByRole('button', { name: 'Edit profile' }));
  fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));

  expect(await screen.findByRole('alert')).toHaveTextContent('Could not save your profile.');
  expect(screen.getByRole('button', { name: 'Save changes' })).toBeInTheDocument();
});

test('requires a valid web URL before saving an owner profile image', async () => {
  renderOwnerProfile();
  await screen.findByRole('heading', { name: 'My profile' });
  fireEvent.click(screen.getByRole('button', { name: 'Edit profile' }));
  const imageInput = screen.getByPlaceholderText('https://example.com/profile.jpg');
  fireEvent.change(imageInput, { target: { value: 'not a URL' } });
  fireEvent.submit(imageInput.closest('form'));

  expect(await screen.findByRole('alert')).toHaveTextContent('Enter a valid profile image URL.');
  expect(updateUserInfo).not.toHaveBeenCalled();
});

test('submits a rejected owner verification and then shows its pending status', async () => {
  getOwnerVerification.mockResolvedValue({
    status: 'rejected',
    rejectionReason: 'The image is blurry.',
  });
  submitOwnerVerification.mockResolvedValue({ status: 'pending' });

  renderOwnerProfile();
  expect(await screen.findByRole('status')).toHaveTextContent(/The image is blurry/i);
  fireEvent.change(screen.getByLabelText('Name printed on NID'), {
    target: { value: 'Mina Rahman' },
  });
  fireEvent.change(screen.getByLabelText(/NID number/), { target: { value: '1234567890' } });
  fireEvent.change(screen.getByLabelText(/NID front side/), {
    target: { files: [new File(['front'], 'front.png', { type: 'image/png' })] },
  });
  fireEvent.change(screen.getByLabelText(/NID back side/), {
    target: { files: [new File(['back'], 'back.png', { type: 'image/png' })] },
  });
  fireEvent.submit(screen.getByRole('button', { name: 'Submit for review' }).closest('form'));

  expect(submitOwnerVerification).toHaveBeenCalled();
  expect(await screen.findByText(/Your NID is being reviewed/i)).toBeInTheDocument();
  expect(submitOwnerVerification).toHaveBeenCalledWith(expect.objectContaining({
    nidName: 'Mina Rahman',
    nidNumber: '1234567890',
    frontImage: expect.any(File),
    backImage: expect.any(File),
  }));
  expect(screen.queryByRole('button', { name: 'Submit for review' })).not.toBeInTheDocument();
});

test('shows an already verified owner and handles verification load and submit failures', async () => {
  getOwnerVerification.mockResolvedValueOnce({ status: 'approved' });
  const { unmount } = renderOwnerProfile();
  expect(await screen.findByText(/Your identity has been verified/i)).toBeInTheDocument();
  expect(screen.getAllByText('Verified owner')).toHaveLength(2);
  unmount();

  getOwnerVerification.mockRejectedValueOnce(new Error('Verification service is unavailable.'));
  renderOwnerProfile();
  expect(await screen.findByRole('alert')).toHaveTextContent('Verification service is unavailable.');
});
