import { vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { reload, sendEmailVerification, signInWithEmailAndPassword } from 'firebase/auth';
import { useGoogleLogin } from '@react-oauth/google';
import { getFirebaseAuth } from '../../firebase';
import { loginFirebaseUser, requestPasswordReset } from '../../utils/firebaseAuth';
import { loginGoogleUser } from '../../utils/googleOAuth';
import { clearUserProfile } from '../../utils/authStorage';
import Login from './Login';

const mocks = vi.hoisted(() => ({
  googleLogin: vi.fn(),
  googleOptions: null,
}));

vi.mock('firebase/auth', () => ({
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
  getFirebaseAuthErrorMessage: vi.fn((_error, fallback) => fallback),
  loginFirebaseUser: vi.fn(),
  requestPasswordReset: vi.fn(),
}));

vi.mock('../../utils/googleOAuth', () => ({
  loginGoogleUser: vi.fn(),
}));

vi.mock('../../utils/authStorage', () => ({
  clearUserProfile: vi.fn(),
}));

function renderLogin(initialEntries = [{ pathname: '/login', state: { from: '/owner' } }]) {
  return render(
    <MemoryRouter initialEntries={initialEntries}>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/owner" element={<h1>Owner workspace</h1>} />
        <Route path="/tenant/dashboard" element={<h1>Tenant dashboard</h1>} />
      </Routes>
    </MemoryRouter>,
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.googleOptions = null;
  getFirebaseAuth.mockReturnValue({ auth: 'firebase' });
  reload.mockResolvedValue();
  process.env.REACT_APP_GOOGLE_CLIENT_ID = 'test-client-id';
});

test('signs in verified email users and returns them to their requested page', async () => {
  signInWithEmailAndPassword.mockResolvedValue({
    user: { emailVerified: true, getIdToken: vi.fn().mockResolvedValue('firebase-token') },
  });
  loginFirebaseUser.mockResolvedValue({ role: 'tenant' });

  renderLogin();
  fireEvent.change(screen.getByLabelText('Email'), { target: { value: ' tenant@example.com ' } });
  fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'secret123' } });
  fireEvent.click(screen.getByRole('button', { name: 'Sign in with email' }));

  expect(await screen.findByRole('heading', { name: 'Owner workspace' })).toBeInTheDocument();
  expect(signInWithEmailAndPassword).toHaveBeenCalledWith(
    { auth: 'firebase' },
    'tenant@example.com',
    'secret123',
  );
  expect(loginFirebaseUser).toHaveBeenCalledWith('firebase-token');
});

test('blocks unverified email accounts before logging in to the app', async () => {
  const user = { emailVerified: false };
  signInWithEmailAndPassword.mockResolvedValue({ user });
  sendEmailVerification.mockResolvedValue();

  renderLogin();
  fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'tenant@example.com' } });
  fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'secret123' } });
  fireEvent.click(screen.getByRole('button', { name: 'Sign in with email' }));

  expect(await screen.findByRole('status')).toHaveTextContent(/we sent a verification link/i);
  expect(loginFirebaseUser).not.toHaveBeenCalled();
  expect(reload).toHaveBeenCalledWith(user);
  expect(clearUserProfile).toHaveBeenCalledOnce();
  expect(sendEmailVerification).toHaveBeenCalledWith(user);

  fireEvent.click(screen.getByRole('button', { name: 'Resend verification email' }));
  expect(await screen.findByRole('status')).toHaveTextContent(/new verification link has been sent/i);
  expect(sendEmailVerification).toHaveBeenCalledTimes(2);
});

test('sends a password reset to the normalized email and returns to login', async () => {
  requestPasswordReset.mockResolvedValue({ success: true });

  renderLogin();
  fireEvent.change(screen.getByLabelText('Email'), { target: { value: ' tenant@example.com ' } });
  fireEvent.click(screen.getByRole('button', { name: 'Forgot password?' }));
  expect(screen.getByRole('heading', { name: 'Reset password' })).toBeInTheDocument();
  expect(screen.getByLabelText('Email')).toHaveValue('tenant@example.com');
  fireEvent.click(screen.getByRole('button', { name: 'Send reset link' }));

  expect(await screen.findByRole('status')).toHaveTextContent(/password reset link has been sent/i);
  expect(requestPasswordReset).toHaveBeenCalledWith('tenant@example.com');
  fireEvent.click(screen.getByRole('button', { name: 'Back to login' }));
  expect(screen.getByRole('heading', { name: 'Log in' })).toBeInTheDocument();
});

test('reports Google OAuth configuration errors without starting sign-in', () => {
  process.env.REACT_APP_GOOGLE_CLIENT_ID = '';

  renderLogin();
  fireEvent.click(screen.getByRole('button', { name: 'Continue with Google' }));

  expect(screen.getByRole('alert')).toHaveTextContent(/Google OAuth is not configured/i);
  expect(mocks.googleLogin).not.toHaveBeenCalled();
});

test('handles a successful Google sign-in using the role dashboard', async () => {
  loginGoogleUser.mockResolvedValue({ role: 'owner' });

  renderLogin([{ pathname: '/login' }]);
  fireEvent.click(screen.getByRole('button', { name: 'Continue with Google' }));
  await mocks.googleOptions.onSuccess({ access_token: 'google-token' });

  expect(loginGoogleUser).toHaveBeenCalledWith('google-token');
  expect(await screen.findByRole('heading', { name: 'Owner workspace' })).toBeInTheDocument();
  expect(useGoogleLogin).toHaveBeenCalledWith(expect.objectContaining({ scope: 'openid email profile' }));
});
