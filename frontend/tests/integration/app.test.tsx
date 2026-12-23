import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import App from '@/App';
import { AppProviders } from '@/app/AppProviders';
import { useGameStore } from '@/stores/gameStore';
import { getHealth } from '@/services/api/health';

vi.mock('@/services/api/health', () => ({
  getHealth: vi.fn(),
}));

beforeEach(() => {
  useGameStore.getState().reset();

  window.history.replaceState({}, '', '/dev/health');

  vi.mocked(getHealth).mockReset();
  vi.mocked(getHealth).mockResolvedValue({
    status: 'healthy',
    service: 'resident-103-mock',
  });
});

function renderAt(path: string) {
  const client = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
    },
  });

  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[path]}>
        <App />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('Application Integration', () => {
  it('renders the development health page with application providers', async () => {
    render(
      <AppProviders>
        <App />
      </AppProviders>,
    );

    expect(screen.getByRole('heading', { name: 'RESIDENT-103' })).toBeInTheDocument();

    expect(await screen.findByText('API Status: healthy')).toBeInTheDocument();
  });

  it('opens and closes the relationship overlay', async () => {
    const user = userEvent.setup();

    renderAt('/dev/health');

    await user.click(screen.getByRole('button', { name: '관계도 열기 테스트' }));

    expect(screen.getByText('Overlay: relationship')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: '닫기 테스트' }));

    expect(screen.getByText('Overlay: none')).toBeInTheDocument();
  });

  it('navigates between development test pages', async () => {
    const user = userEvent.setup();

    renderAt('/dev/health');

    await user.click(screen.getByRole('link', { name: '게임 화면 이동 테스트' }));

    await user.click(screen.getByRole('link', { name: '타이틀로 돌아가기' }));

    expect(screen.getByRole('heading', { name: 'RESIDENT-103' })).toBeInTheDocument();
  });

  it('handles unknown routes', () => {
    renderAt('/unknown');

    expect(
      screen.getByRole('link', {
        name: '잘못된 경로입니다. 돌아가기',
      }),
    ).toBeInTheDocument();
  });

  it('displays loading and API error states', async () => {
    vi.mocked(getHealth).mockRejectedValue(new Error('API unavailable'));

    renderAt('/dev/health');

    expect(screen.getByText('API Status: Loading')).toBeInTheDocument();

    expect(
      await screen.findByText('API Status: 예기치 않은 오류가 발생했습니다.'),
    ).toBeInTheDocument();
  });
});
