import { render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import HowToUse from './HowToUse';

test('explains the four home-finding steps and links to account actions', () => {
  render(
    <MemoryRouter>
      <HowToUse />
    </MemoryRouter>,
  );

  expect(screen.getByRole('heading', { name: 'How to use BashaBondhu' })).toBeInTheDocument();
  const steps = screen.getByRole('region', { name: 'Using BashaBondhu' });
  expect(within(steps).getAllByRole('article')).toHaveLength(4);
  expect(within(steps).getByRole('heading', { name: 'Search for a home' })).toBeInTheDocument();
  expect(within(steps).getByRole('heading', { name: 'Explore the details' })).toBeInTheDocument();
  expect(within(steps).getByRole('heading', { name: 'Save what you like' })).toBeInTheDocument();
  expect(within(steps).getByRole('heading', { name: 'Contact and visit' })).toBeInTheDocument();
  const main = screen.getByRole('main');
  expect(within(main).getByRole('link', { name: 'Find a home' })).toHaveAttribute('href', '/#homes');
  expect(within(main).getByRole('link', { name: 'Log in' })).toHaveAttribute('href', '/login');
  expect(within(main).getByRole('link', { name: 'Create account' })).toHaveAttribute('href', '/register');
});
