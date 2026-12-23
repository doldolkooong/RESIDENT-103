import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { GameButton, GameInput, GamePanel, GameTooltip, GameLoader } from '@/components/ui';

describe('GameButton', () => {
  it('handles click events', async () => {
    const onClick = vi.fn();

    render(<GameButton onClick={onClick}>새 게임</GameButton>);

    await userEvent.click(screen.getByRole('button', { name: '새 게임' }));

    expect(onClick).toHaveBeenCalledOnce();
  });

  it('disables interaction while loading', async () => {
    const onClick = vi.fn();

    render(
      <GameButton loading onClick={onClick}>
        저장
      </GameButton>,
    );

    const button = screen.getByRole('button');

    expect(button).toBeDisabled();
    expect(button).toHaveAttribute('aria-busy', 'true');

    await userEvent.click(button);

    expect(onClick).not.toHaveBeenCalled();
  });

  it('supports variants and block layout', () => {
    render(
      <GameButton variant="danger" block>
        종료
      </GameButton>,
    );

    expect(screen.getByRole('button')).toHaveClass('r103-button--danger', 'r103-button--block');
  });
});

describe('GameInput', () => {
  it('connects the label and input', async () => {
    render(<GameInput label="입주민 이름" />);

    const input = screen.getByLabelText('입주민 이름');

    await userEvent.type(input, '테스트');

    expect(input).toHaveValue('테스트');
  });

  it('exposes validation errors', () => {
    render(<GameInput label="이름" hint="가상 이름" error="입력값 오류" />);

    expect(screen.getByRole('textbox')).toHaveAttribute('aria-invalid', 'true');

    expect(screen.getByRole('alert')).toHaveTextContent('입력값 오류');
  });
});

describe('GamePanel', () => {
  it('renders an accessible named section', () => {
    render(<GamePanel heading="조사 노트">증거 목록</GamePanel>);

    expect(screen.getByRole('region', { name: '조사 노트' })).toHaveTextContent('증거 목록');
  });
});

describe('GameTooltip', () => {
  it('shows a tooltip on hover and dismisses it on escape', async () => {
    const user = userEvent.setup();

    render(
      <GameTooltip content="관계도를 엽니다.">
        <GameButton>관계도</GameButton>
      </GameTooltip>,
    );

    const button = screen.getByRole('button');

    await user.tab();
    await user.hover(button);

    expect(screen.getByRole('tooltip')).toBeVisible();

    await user.keyboard('{Escape}');

    expect(screen.queryByRole('tooltip')).toBeNull();
  });
});

describe('GameLoader', () => {
  it('announces the loading state', () => {
    render(<GameLoader message="조사 중" />);

    expect(screen.getByRole('status')).toHaveTextContent('조사 중');
  });
});
