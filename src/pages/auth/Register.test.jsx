import { vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import {
  createUserWithEmailAndPassword,
  reload,
  sendEmailVerification,
  signInWithEmailAndPassword,
} from 'firebase/auth';
import { useGoogleLogin } from '@react-oauth/google';
import { getFirebaseAuth } from '../../firebase';
import { registerFirebaseUser } from '../../utils/firebaseAuth';
import { registerGoogleUser } from '../../utils/googleOAuth';
import { clearUserProfile } from '../../utils/authStorage';
import Register from './Register';

const mocks = vi.hoisted(() => ({
  googleLogin: vi.fn(),
  googleOptions: null,
}));

vi.mock('firebase/auth', () => ({
  createUserWithEmailAndPassword: vi.fn(),
  reload: vi.fn(),
  sendEmailVerification: vi.fn(),
  signInWithEmailAndPassword: vi.fn(),
}));

vi.mock('@react-oauth/google', () => ({
  useGoogleLogin: vi.fn((options) => {
    mocks.googleOptions = options;
    return mocks.googleLogin;
  }),
}));

vi.mock('../../firebase', () => ({
  getFirebaseAuth: vi.fn(),
}));

vi.mock('../../utils/firebaseAuth', () => ({
  registerFirebaseUser: vi.fn(),
}));

vi.mock('../../utils/googleOAuth', () => ({
  registerGoogleUser: vi.fn(),
}));

vi.mock('../../utils/authStorage', () => ({
  clearUserProfile: vi.fn(),
}));

function renderRegister() {
  return render(
    <MemoryRouter initialEntries={['/register']}>
      <Routes>
        <Route path="/register" element={<Register />} />
        <Route path="/owner" element={<h1>Owner workspace</h1>} />
        <Route path="/tenant/dashboard" element={<h1>Tenant dashboard</h1>} />
      </Routes>
    </MemoryRouter>,
  );
}

function fillRegistration({ accountType = 'owner', email = 'owner@example.com' } = {}) {
  fireEvent.click(screen.getByRole('radio', { name: /owner/i }));
  fireEvent.change(screen.getByLabelText('Full name'), { target: { value: 'Rina Owner' } });
  fireEvent.change(screen.getByLabelText('Email'), { target: { value: email } });
  fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'secret123' } });
  fireEvent.change(screen.getByLabelText('Confirm password'), { target: { value: 'secret123' } });
  if (accountType === 'tenant') {
    fireEvent.click(screen.getByRole('radio', { name: /tenant/i }));
  }
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.googleOptions = null;
  process.env.REACT_APP_GOOGLE_CLIENT_ID = 'test-client-id';
  getFirebaseAuth.mockReturnValue({ currentUser: null });
});

test('rejects mismatched passwords before creating an account', async () => {
  renderRegister();
  fireEvent.click(screen.getByRole('radio', { name: /owner/i }));
  fireEvent.change(screen.getByLabelText('Full name'), { target: { value: 'Rina Owner' } });
  fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'owner@example.com' } });
  fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'secret123' } });
  fireEvent.change(screen.getByLabelText('Confirm password'), { target: { value: 'different123' } });
  fireEvent.click(screen.getByRole('button', { name: 'Create account with email' }));

  expect(await screen.findByRole('alert')).toHaveTextContent('Passwords do not match.');
  expect(createUserWithEmailAndPassword).not.toHaveBeenCalled();
});

test('resends verification and completes registration after the email is verified', async () => {
  const user = {
    email: 'owner@example.com',
    emailVerified: false,
    getIdToken: vi.fn().mockResolvedValue('firebase-token'),
  };
  getFirebaseAuth.mockReturnValue({ currentUser: user });
  createUserWithEmailAndPassword.mockResolvedValue({ user });
  sendEmailVerification.mockResolvedValue();
  reload.mockImplementation(async () => {
    user.emailVerified = true;
  });
  registerFirebaseUser.mockResolvedValue({ role: 'owner' });

  renderRegister();
  fillRegistration();
  fireEvent.click(screen.getByRole('button', { name: 'Create account with email' }));

  expect(await screen.findByRole('heading', { name: 'Verify your email' })).toBeInTheDocument();
  expect(clearUserProfile).toHaveBeenCalledOnce();
  expect(sendEmailVerification).toHaveBeenCalledWith(user);
  fireEvent.click(screen.getByRole('button', { name: 'Resend verification email' }));
  expect(await screen.findByRole('status')).toHaveTextContent(/new verification link has been sent/i);

  fireEvent.click(screen.getByRole('button', { name: 'I’ve verified my email' }));

  expect(await screen.findByRole('heading', { name: 'Owner workspace' })).toBeInTheDocument();
  expect(reload).toHaveBeenCalledWith(user);
  expect(registerFirebaseUser).toHaveBeenCalledWith('owner', 'firebase-token', { fullName: 'Rina Owner' });
});

test('resends verification for an existing unverified account without logging in', async () => {
  const user = {
    email: 'owner@example.com',
    emailVerified: false,
  };
  const existingCredential = {
    user: {
      email: user.email,
      emailVerified: false,
    },
  };
  getFirebaseAuth.mockReturnValue({ currentUser: user });
  createUserWithEmailAndPassword.mockRejectedValue({ code: 'auth/email-already-in-use' });
  signInWithEmailAndPassword.mockResolvedValue(existingCredential);
  sendEmailVerification.mockResolvedValue();

  renderRegister();
  fillRegistration({ accountType: 'tenant' });
  fireEvent.click(screen.getByRole('button', { name: 'Create account with email' }));

  expect(await screen.findByRole('heading', { name: 'Verify your email' })).toBeInTheDocument();
  expect(signInWithEmailAndPassword).toHaveBeenCalledWith(
    { currentUser: user },
    'owner@example.com',
    'secret123',
  );
  expect(reload).toHaveBeenCalledWith(existingCredential.user);
  expect(sendEmailVerification).toHaveBeenCalledWith(existingCredential.user);
  expect(registerFirebaseUser).not.toHaveBeenCalled();
});

test('does not silently sign in an existing verified account from registration', async () => {
  createUserWithEmailAndPassword.mockRejectedValue({ code: 'auth/email-already-in-use' });
  signInWithEmailAndPassword.mockResolvedValue({
    user: { email: 'owner@example.com', emailVerified: true },
  });

  renderRegister();
  fillRegistration();
  fireEvent.click(screen.getByRole('button', { name: 'Create account with email' }));

  expect(await screen.findByRole('alert')).toHaveTextContent(/already has a verified account/i);
  expect(registerFirebaseUser).not.toHaveBeenCalled();
  expect(sendEmailVerification).not.toHaveBeenCalled();
});

test.each([
  ['Firebase registration', { code: 'auth/invalid-credential' }, null],
  ['existing-account sign-in', { code: 'auth/email-already-in-use' }, { code: 'auth/invalid-credential' }],
])('shows a friendly message when %s reports an existing email', async (_flow, registrationError, signInError) => {
  createUserWithEmailAndPassword.mockRejectedValue(registrationError);
  if (signInError) signInWithEmailAndPassword.mockRejectedValue(signInError);

  renderRegister();
  fillRegistration();
  fireEvent.click(screen.getByRole('button', { name: 'Create account with email' }));

  expect(await screen.findByRole('alert')).toHaveTextContent(
    'This email may already be registered. Try logging in or resetting your password.',
  );
  expect(screen.queryByText(/Firebase: Error|auth\/invalid-credential/)).not.toBeInTheDocument();
});

test('registers a selected account with Google and reports registration errors', async () => {
  registerGoogleUser.mockRejectedValueOnce(new Error('Account already exists.'));

  renderRegister();
  fireEvent.click(screen.getByRole('radio', { name: /owner/i }));
  fireEvent.click(screen.getByRole('button', { name: 'Sign up with Google' }));
  await mocks.googleOptions.onSuccess({ access_token: 'google-token' });

  expect(registerGoogleUser).toHaveBeenCalledWith('owner', 'google-token');
  expect(await screen.findByRole('alert')).toHaveTextContent('Account already exists.');
  expect(useGoogleLogin).toHaveBeenCalledWith(expect.objectContaining({ scope: 'openid email profile' }));
});

test('rejects verification actions for a different signed-in email', async () => {
  const registeredUser = { email: 'owner@example.com', emailVerified: false };
  getFirebaseAuth.mockReturnValue({ currentUser: { email: 'other@example.com' } });
  createUserWithEmailAndPassword.mockResolvedValue({ user: registeredUser });
  sendEmailVerification.mockResolvedValue();

  renderRegister();
  fillRegistration();
  fireEvent.click(screen.getByRole('button', { name: 'Create account with email' }));

  expect(await screen.findByRole('heading', { name: 'Verify your email' })).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'I’ve verified my email' }));
  expect(await screen.findByRole('alert')).toHaveTextContent(/sign in with the email address you registered/i);
});
