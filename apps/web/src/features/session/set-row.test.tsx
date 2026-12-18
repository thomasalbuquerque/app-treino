import type { SessionItemDto } from '@treino/contracts';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { SetRow } from './set-row';
import type { LocalSet } from './types';

function item(overrides: Partial<SessionItemDto['exercise']> = {}): SessionItemDto {
  return {
    exerciseLogId: 'l1',
    position: 0,
    status: 'PENDING',
    notes: null,
    completedAt: null,
    exercise: {
      id: 'e1',
      slug: 'supino-reto-halteres',
      name: 'Supino reto com halteres',
      muscleGroup: 'Peito',
      loadType: 'DUMBBELL_PAIR',
      isUnilateral: false,
      imagePath: '/exercises/supino-reto-halteres.webp',
      cue: '',
      ...overrides,
    },
    target: { sets: 4, type: 'REPS_RANGE', min: 6, max: 10, restSeconds: 150 },
    sets: [],
    lastPerformance: null,
    progressionHint: null,
  };
}

const emptySet: LocalSet = {
  setNumber: 1,
  loadKg: null,
  reps: null,
  durationSeconds: null,
  completed: false,
};

function setup(
  it: SessionItemDto,
  set = emptySet,
  extra: { suggestedLoad?: number | null; placeholder?: number | null } = {},
) {
  const onChange = vi.fn();
  const onComplete = vi.fn();
  render(
    <SetRow
      item={it}
      set={set}
      suggestedLoad={extra.suggestedLoad ?? null}
      placeholder={extra.placeholder ?? null}
      onChange={onChange}
      onComplete={onComplete}
    />,
  );
  return { onChange, onComplete };
}

describe('SetRow', () => {
  it('uses the load label of the exercise type', () => {
    setup(item());
    expect(screen.getByLabelText('kg por halter')).toBeInTheDocument();
    expect(screen.getByLabelText('reps')).toBeInTheDocument();
  });

  it('shows cable, ankle and bodyweight labels; unilateral and lunge reps labels', () => {
    const { unmount } = render(
      <SetRow
        item={item({ loadType: 'CABLE', isUnilateral: true })}
        set={emptySet}
        suggestedLoad={null}
        placeholder={null}
        onChange={() => {}}
        onComplete={() => {}}
      />,
    );
    expect(screen.getByLabelText('kg na polia')).toBeInTheDocument();
    expect(screen.getByLabelText('reps (cada lado)')).toBeInTheDocument();
    unmount();
    render(
      <SetRow
        item={item({ slug: 'avanco-caminhando', isUnilateral: true })}
        set={emptySet}
        suggestedLoad={null}
        placeholder={null}
        onChange={() => {}}
        onComplete={() => {}}
      />,
    );
    expect(screen.getByLabelText('passos por perna')).toBeInTheDocument();
  });

  it('TIME exercises have no load field and log seconds', () => {
    setup(item({ loadType: 'TIME', slug: 'prancha' }));
    expect(screen.queryByLabelText(/kg/)).toBeNull();
    expect(screen.getByLabelText('segundos')).toHaveAttribute('inputmode', 'numeric');
    expect(screen.getByText('⏱ Iniciar')).toBeInTheDocument();
  });

  it('prefills the load and uses last reps as placeholder when completing', () => {
    const { onComplete } = setup(item(), emptySet, { suggestedLoad: 16, placeholder: 10 });
    expect(screen.getByLabelText('kg por halter')).toHaveValue('16');
    expect(screen.getByLabelText('reps')).toHaveAttribute('placeholder', '10');
    fireEvent.click(screen.getByRole('button', { name: 'Concluir série 1' }));
    expect(onComplete).toHaveBeenCalledWith(true, { reps: 10, loadKg: 16 });
  });

  it('accepts decimal comma loads and +/- steps', () => {
    const { onChange } = setup(item());
    fireEvent.change(screen.getByLabelText('kg por halter'), { target: { value: '2,5' } });
    expect(onChange).toHaveBeenLastCalledWith({ loadKg: 2.5 });
    fireEvent.click(screen.getByRole('button', { name: 'Aumentar reps' }));
    expect(onChange).toHaveBeenLastCalledWith({ reps: 1 });
  });

  it('requires reps before completing when there is no history', () => {
    const { onComplete } = setup(item());
    fireEvent.click(screen.getByRole('button', { name: 'Concluir série 1' }));
    expect(onComplete).not.toHaveBeenCalled();
  });

  it('can uncheck a completed set', () => {
    const { onComplete } = setup(item(), { ...emptySet, loadKg: 16, reps: 8, completed: true });
    fireEvent.click(screen.getByRole('button', { name: 'Desmarcar série 1' }));
    expect(onComplete).toHaveBeenCalledWith(false, {});
  });
});

describe('SetRow read-only (workout preview)', () => {
  it('locks inputs, steppers and the check button', () => {
    const onChange = vi.fn();
    const onComplete = vi.fn();
    render(
      <SetRow
        item={item()}
        set={emptySet}
        suggestedLoad={16}
        placeholder={6}
        onChange={onChange}
        onComplete={onComplete}
        readOnly
      />,
    );
    for (const el of screen.getAllByRole('textbox')) expect(el).toBeDisabled();
    for (const el of screen.getAllByRole('button')) expect(el).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: /Concluir série 1/ }));
    expect(onComplete).not.toHaveBeenCalled();
    expect(onChange).not.toHaveBeenCalled();
  });
});
