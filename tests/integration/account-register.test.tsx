import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { repositories } from '@/data/adapters';
import { RepositoryError } from '@/data/contracts';
import { AccountAccessPage } from '@/features/student';
import '@/i18n';

afterEach(() => vi.restoreAllMocks());

function renderRegister() {
  return render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <RouterProvider
        router={createMemoryRouter(
          [{ path: '/register', element: <AccountAccessPage register /> }],
          { initialEntries: ['/register'] },
        )}
      />
    </QueryClientProvider>,
  );
}

describe('create account', () => {
  it('requires the password to be typed twice', async () => {
    vi.spyOn(repositories.auth, 'getSession').mockResolvedValue(null);
    const signUp = vi
      .spyOn(repositories.auth, 'signUp')
      .mockResolvedValue({ state: 'confirmation_required' });
    renderRegister();

    fireEvent.change(await screen.findByLabelText('Email'), {
      target: { value: 'new@example.invalid' },
    });
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'longpassword1' } });
    const confirm = screen.getByLabelText('Confirm password');
    fireEvent.change(confirm, { target: { value: 'longpassword2' } });
    expect(screen.queryByText('Passwords do not match.')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Create account' }));
    expect(await screen.findByText('Passwords do not match.')).toBeInTheDocument();
    expect(confirm).toHaveAttribute('aria-invalid', 'true');
    expect(confirm).toHaveFocus();
    expect(signUp).not.toHaveBeenCalled();

    fireEvent.change(confirm, { target: { value: 'longpassword1' } });
    expect(screen.queryByText('Passwords do not match.')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Create account' }));
    await waitFor(() =>
      expect(signUp).toHaveBeenCalledWith({
        email: 'new@example.invalid',
        password: 'longpassword1',
      }),
    );
  });

  it('explains the email rate limit when signing up again before confirming', async () => {
    vi.spyOn(repositories.auth, 'getSession').mockResolvedValue(null);
    vi.spyOn(repositories.auth, 'signUp').mockRejectedValue(new RepositoryError('CONFLICT'));
    renderRegister();

    fireEvent.change(await screen.findByLabelText('Email'), {
      target: { value: 'new@example.invalid' },
    });
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'longpassword1' } });
    fireEvent.change(screen.getByLabelText('Confirm password'), {
      target: { value: 'longpassword1' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Create account' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Too many confirmation emails have been requested.',
    );
    expect(screen.getByRole('button', { name: 'Create account' })).toBeEnabled();
  });
});
